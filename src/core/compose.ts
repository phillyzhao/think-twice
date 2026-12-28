/** Writes the music: chords that lead into each other, a short tune that comes back changed, a left hand, held strings, and rests.
 *  There's no sound in here, only notes, so it can be tested without a speaker (scripts/music.mjs). music.ts plays them.
 *
 *  Nothing is drawn note by note out of a hat. The chord rows, the tunes and the hand patterns are written down in scores.ts. What changes from
 *  play to play is which ones, how fast, how the voices move from chord to chord, and how the tune comes back. Every simulation has its own key
 *  and its own tune, so you can recognize it when it turns up in another mood, but it's never played the same way twice. */
import { clamp, rng } from './dom';
import { CHORDS, MAJOR, Mood, MOODS, Player, SHAPES, TUNES, TURNS } from './scores';

export interface Note {
  /** When it starts, in seconds from the start of the passage, and for how long the key is held down. */
  t: number; d: number;
  /** Which key (60 is middle C), and how hard it's pressed, from 0 to 1. */
  m: number; v: number;
  on: Player; part: 'tune' | 'chords' | 'bass' | 'held';
}
/** Four bars, and the silence before them. `bars` says when each bar starts, so a change can wait for one. `chords` is only there to be checked:
 *  the name, when it starts, and the four keys it's made of. */
export interface Passage { notes: Note[]; secs: number; bars: number[]; chords: { name: string; t: number; keys: number[] }[]; }

// ---------- chords ----------
export interface Chord {
  name: string; root: number; tones: number[]; bass: number;
  /** The notes that make it what it is. They can't be left out. */
  must: number[];
  /** Notes that want to move down afterwards. -1 if there is none. */
  seventh: number; fourth: number;
}
const STEPS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const bent = (sign?: string) => (sign === 'b' ? -1 : sign === '#' ? 1 : 0);
const parsed = new Map<string, Chord>();
/** "vi7", "IVmaj7", "V7sus", "bVI", "I/3". Big letters are major and small ones minor. After the slash comes the step of the scale the bass plays. */
export function chord(name: string): Chord {
  const old = parsed.get(name);
  if (old) return old;
  const m = name.match(/^([b#]?)([IViv]+)([^/]*)(?:\/([b#]?)([1-7]))?$/), step = m ? STEPS.indexOf(m[2].toUpperCase()) : -1;
  const minor = !!m && m[2] === m[2].toLowerCase() && !/^(5|sus|7sus|dim)/.test(m[3]);
  const kind = m && CHORDS[(minor ? 'm' : '') + m[3]];
  if (!m || step < 0 || !kind) throw new Error('not a chord: ' + name);
  const root = (MAJOR[step] + bent(m[1]) + 12) % 12, above = (i: number) => (root + i) % 12;
  const c: Chord = {
    name, root, tones: kind.map(above), bass: m[5] ? (MAJOR[+m[5] - 1] + bent(m[4]) + 12) % 12 : root,
    must: kind.filter(i => i !== 0 && i !== 7).map(above), seventh: kind.includes(10) ? above(10) : -1, fourth: kind.includes(5) ? above(5) : -1,
  };
  parsed.set(name, c);
  return c;
}
const pitch = (key: number) => ((key % 12) + 12) % 12;
/** The scale while a chord sounds: its own notes push their neighbors out. */
function scaleFor(scale: number[], c: Chord): number[] {
  const odd = c.tones.filter(t => !scale.includes(t));
  const kept = scale.filter(s => c.tones.includes(s) || !odd.some(t => (t + 1) % 12 === s || (t + 11) % 12 === s));
  return [...kept, ...odd].sort((a, b) => a - b);
}

// ---------- tunes ----------
type Bar = { step: number | null; beats: number }[];
const readBar = (s: string): Bar => s.split(' ').map(x => { const [step, beats] = x.split(':'); return { step: step === 'r' ? null : +step, beats: +beats }; });
const beatsIn = (b: Bar) => b.reduce((sum, n) => sum + n.beats, 0);
/** The ways a bar of the tune can come back. */
const CHANGE: Record<string, (b: Bar) => Bar> = {
  /** Upside down. */
  flip: b => b.map(n => ({ ...n, step: n.step === null ? null : -n.step })),
  /** Only the beginning, and then nothing. */
  head: b => {
    const out: Bar = [];
    for (const n of b) { if (beatsIn(out) >= beatsIn(b) / 2) break; out.push(n); }
    const left = beatsIn(b) - beatsIn(out);
    return left > 0 ? [...out, { step: null, beats: left }] : out;
  },
  /** Its first and last note, half a bar each. */
  slow: b => { const s = b.filter(n => n.step !== null), half = beatsIn(b) / 2; return [{ step: s[0].step, beats: half }, { step: s[s.length - 1].step, beats: half }]; },
  /** Another last note. */
  tail: b => b.map((n, i) => (i === b.length - 1 && n.step !== null ? { ...n, step: n.step + (n.step > 1 ? -1 : 1) } : n)),
  /** Long notes get a neighbor at the end. */
  split: b => b.flatMap(n => (n.beats >= 2 && n.step !== null ? [{ step: n.step, beats: n.beats - 1 }, { step: n.step - 1, beats: 1 }] : [n])),
};

/** How a chord is played: the bass, and three notes above it. */
interface Voicing { bass: number; top: [number, number, number]; }
/** One chord, and the beats it lasts. */
interface Span { c: Chord; from: number; to: number; }
/** Everything the parts of a verse need to know. */
interface Verse {
  mood: Mood; spans: Span[]; voicings: Voicing[]; home: number; heat: number; closing: boolean; beats: number; total: number;
  /** Seconds from the start for any beat. */
  time: (beat: number) => number; beat: number; loud: number; notes: Note[];
}

export class Composer {
  private r: () => number;
  private key: number;
  private tune: { 4: [Bar, Bar]; 3: [Bar, Bar] };
  private name = 'hub'; private bpm = 50;
  /** Four-bar halves since the mood began. The first half of a verse goes somewhere, the second one arrives. */
  private count = 0;
  /** How far the key has wandered, in the hub. */
  private moved = 0;
  private lastChord: Voicing | null = null; private lastNote = 0;
  private hand: string[] = []; private pluck = false; private shape: string[] | null = null;
  private recent: string[] = [];

  /** `theme` decides the key and the tune, and it's always the same for a simulation. `chance` is different every time. */
  constructor(theme: number, chance: number) {
    const f = rng(theme); f();
    this.r = rng(chance);
    this.key = [0, 2, 3, 5, 7, 8, 10, 1][Math.floor(f() * 8)]; // C, D, E flat, F, G, A flat, B flat, D flat
    const t = TUNES[Math.floor(f() * TUNES.length)].map(readBar);
    this.tune = { 4: [t[0], t[1]], 3: [t[2], t[3]] };
  }
  /** The home note, 0 to 11, where C is 0. */
  home(): number { return pitch(this.key + this.moved + MOODS[this.name].home); }

  private pick<T>(L: T[]): T { return L[Math.floor(this.r() * L.length)]; }
  private between(a: number, b: number) { return a + (b - a) * this.r(); }
  /** One of these, but none of the last few. */
  private fresh(L: string[]): string {
    const left = L.filter(x => !this.recent.includes(x)), x = this.pick(left.length ? left : L);
    this.recent.push(x);
    if (this.recent.length > 5) this.recent.shift();
    return x;
  }

  /** Another mood. The last chord is remembered, so the new mood is reached by small steps. */
  mood(name: string) {
    this.name = name; this.count = 0; this.hand = []; this.shape = null; this.lastNote = 0;
    this.bpm = this.between(...MOODS[name].bpm);
  }

  /** The next four bars. `heat` is how the talk is going, -1 to 1. `busy` is how much of the last while somebody was talking, 0 to 1. `soon` leaves out the silence. */
  next(heat = 0, busy = 0, soon = false): Passage {
    const mood = MOODS[this.name], n = this.count++, closing = n % 2 === 1, opening = !closing;
    if (opening) {
      this.hand = this.fresh(mood.hands).split(' '); this.pluck = !!mood.pluck && this.r() < mood.pluck; this.shape = null;
      // In the hub the key wanders off now and then, to one that shares most of its notes, so an hour doesn't sit on one chord.
      if (this.name === 'hub' && n && n % 6 === 0) { this.moved = (this.moved + this.pick([5, 7, 7, 9])) % 12; this.lastChord = null; }
    }
    // Silence before every verse but the first. Longer under a conversation, and longer the longer somebody sits in the hub.
    const patience = this.name === 'hub' ? Math.min(1.8, 1 + n / 30) : 1;
    const wait = opening && n && !soon ? this.between(...mood.rest) * (1 + busy * 0.8 - heat * 0.25) * patience : 0;

    // When it's going badly, a verse doesn't always come home.
    const lost = heat < -0.35 && mood.cool.length > 0, found = heat > 0.35 && mood.warm.length > 0;
    const row = this.fresh(closing && !(lost && this.r() < 0.4) ? mood.ends : lost ? mood.cool : found ? mood.warm : mood.rows);
    const bars = row.split('|').map(b => b.trim().split(/\s+/).map(chord)), beats = mood.beats, total = bars.length * beats;
    const spans = bars.flatMap((b, i) => b.map((c, k) => ({ c, from: (i + k / b.length) * beats, to: (i + (k + 1) / b.length) * beats })));

    const beat = 60 / (this.bpm * (1 + heat * 0.04)), at = this.beatTimes(beat, total, wait, mood.sway * (closing ? 1.7 : 1));
    const time = (b: number) => { const i = clamp(Math.floor(b), 0, total - 1); return at[i] + (at[i + 1] - at[i]) * (b - i); };
    const voicings = this.lead(spans.map(s => s.c), this.home(), mood, heat);
    const v: Verse = { mood, spans, voicings, home: this.home(), heat, closing, beats, total, time, beat, loud: mood.touch * (1 + heat * 0.12), notes: [] };

    const chance = mood.tune.often * (1 - busy * 0.75) + (heat > 0.3 ? 0.1 : 0);
    const sings = closing ? !!this.shape || this.r() < chance * 0.3 : this.r() < (n ? chance : chance - 0.35);
    this.playHand(v, clamp(0.12 - heat * 0.16 + busy * 0.12, 0, 0.5));
    if (mood.strings) this.holdStrings(v, n === 0);
    if (sings) this.sing(v, n);
    this.ringChimes(v, sings);
    v.notes.sort((a, b) => a.t - b.t);
    const chords = spans.map((s, i) => ({ name: s.c.name, t: time(s.from), keys: [voicings[i].bass, ...voicings[i].top] }));
    return { notes: v.notes, secs: at[total] + (closing ? beat * 0.8 : beat * 0.12), bars: bars.map((_, i) => time(i * beats)), chords };
  }

  /** When every beat falls. Nobody plays like a clock: it leans forward a little in the middle and slows down toward the end. */
  private beatTimes(beat: number, total: number, wait: number, sway: number): number[] {
    const at = [wait];
    for (let i = 0; i < total; i++) {
      const x = i / total, slower = x > 0.72 ? ((x - 0.72) / 0.28) ** 1.5 * sway : -0.012 * Math.sin(x * Math.PI * 1.4);
      at.push(at[i] + beat * (1 + slower + (this.r() - 0.5) * 0.012));
    }
    return at;
  }
  private touch(v: number) { return clamp(v * (0.9 + this.r() * 0.2), 0.05, 1); }
  /** Four bars swell a little and come back down. */
  private swell(v: Verse, beat: number) { return 0.86 + 0.24 * Math.sin(Math.PI * clamp(beat / v.total)); }

  // ---------- left hand ----------
  /** The written pattern, on the notes of each chord. `thin` leaves some of them out. */
  private playHand(v: Verse, thin: number) {
    const { mood, notes, beat } = v, slots = v.beats * 2, short = this.pluck || mood.short;
    v.spans.forEach((s, i) => {
      const { bass, top } = v.voicings[i], who: Record<string, number> = { b: bass, t: top[0], a: top[1], s: top[2] }, off = v.time(s.to), start = s.from * 2;
      for (let k = start; k < s.to * 2; k++) {
        // A chord that comes in the middle of a bar gets its bass, whatever the pattern says.
        const here = k === start && start % slots ? 'bt' : this.hand[k % slots];
        if (here === '-' || (k !== start && this.r() < thin)) continue;
        const accent = k % slots === 0 ? 1 : k % 2 === 0 ? 0.84 : 0.74;
        const keys = [...new Set([...here].map(x => who[x]))].sort((a, b) => a - b);
        keys.forEach((m, j) => {
          const t = Math.max(0, v.time(k / 2) + j * mood.roll * (0.7 + this.r() * 0.6) + (this.r() - 0.5) * 0.018), low = m === bass;
          notes.push({
            t, d: short ? beat * 0.42 : Math.max(beat * 0.5, off - t + 0.06), m, v: this.touch(v.loud * accent * this.swell(v, k / 2) * (low ? 0.92 : 0.78)),
            on: this.pluck ? 'plucked' : 'piano', part: low ? 'bass' : 'chords',
          });
        });
      }
    });
  }

  // ---------- strings ----------
  /** Up to three held lines. A voice that stays on its note keeps bowing instead of starting over. */
  private holdStrings(v: Verse, first: boolean) {
    const { mood, spans, voicings, heat } = v;
    const lines = clamp(mood.lines + (heat > 0.5 ? 1 : 0) - (heat < -0.5 && mood.lines < 3 ? 1 : 0), 1, 3);
    for (let k = 3 - lines; k < 3; k++) {
      for (let i = first && !mood.short && mood.lines < 3 ? 1 : 0; i < spans.length;) {
        const m = voicings[i].top[k];
        let j = i;
        while (j + 1 < spans.length && voicings[j + 1].top[k] === m) j++;
        // The last chord hangs over the silence for a moment.
        const last = j === spans.length - 1, t = Math.max(0, v.time(spans[i].from) - (i ? 0.12 : 0) + this.r() * 0.05), end = v.time(spans[j].to) + (last && v.closing ? 1.6 : 0.35);
        const loud = mood.strings * this.swell(v, (spans[i].from + spans[j].to) / 2) * (1 + heat * 0.15) * (k === 2 ? 1 : 0.86);
        v.notes.push({ t, d: end - t, m, v: this.touch(loud), on: 3 - k <= (mood.tremble || 0) ? 'trembling' : 'strings', part: 'held' });
        i = j + 1;
      }
    }
  }

  // ---------- chimes ----------
  /** Now and then one answers, off the beat, on a note of the chord. */
  private ringChimes(v: Verse, sings: boolean) {
    for (let bar = 0; bar * v.beats < v.total; bar++) {
      if (this.r() >= v.mood.chimes * (0.7 + v.heat * 0.4) * (sings ? 0.5 : 1)) continue;
      const at = bar * v.beats + this.pick([0.5, 1.5, 2, v.beats - 0.5]), c = v.spans.find(s => at < s.to)!.c, tones = c.tones.filter(t => t !== c.seventh);
      let m = 72 + pitch(this.pick(tones) + v.home);
      if (m > 86) m -= 12;
      v.notes.push({ t: v.time(at), d: 3.2, m, v: this.touch(0.3 + v.heat * 0.05), on: 'chimes', part: 'tune' });
      const other = m + this.pick([-5, -3, 4, 5, 7]);
      if (this.r() < 0.5 && other < 90 && tones.includes(pitch(other - v.home))) v.notes.push({ t: v.time(at + 0.5), d: 3, m: other, v: this.touch(0.24), on: 'chimes', part: 'tune' });
    }
  }

  // ---------- voice leading ----------
  /** Every chord can be played in dozens of ways. This finds the row of them that costs the least, where a cost is anything a teacher would circle in red. */
  private lead(chords: Chord[], home: number, mood: Mood, heat: number): Voicing[] {
    const ways = chords.map((c, i) => this.ways(c, home, mood, heat, (i + 0.5) / chords.length));
    let best = ways[0].map(w => ({ cost: w.cost + (this.lastChord ? 0.8 * this.step(this.lastChord, w.v, null, chords[0], home) : 0), path: [w.v] }));
    for (let i = 1; i < ways.length; i++) {
      best = ways[i].map(w => {
        let from = best[0], cost = Infinity;
        for (const b of best) { const k = b.cost + this.step(b.path[i - 1], w.v, chords[i - 1], chords[i], home); if (k < cost) { cost = k; from = b; } }
        return { cost: cost + w.cost, path: [...from.path, w.v] };
      });
    }
    const path = best.reduce((a, b) => (b.cost < a.cost ? b : a)).path;
    this.lastChord = path[path.length - 1];
    return path;
  }
  /** The ways to play one chord, the best 36. `x` is how far into the four bars it is: the top line climbs and comes back down. */
  private ways(c: Chord, home: number, mood: Mood, heat: number, x: number) {
    const [b0, b1, low, high] = mood.span, up = Math.round(heat * 2), out: { v: Voicing; cost: number }[] = [];
    const range = (from: number, to: number, ok: (m: number) => boolean) => { const L: number[] = []; for (let m = from; m <= to; m++) if (ok(m)) L.push(m); return L; };
    const isBass = (m: number) => pitch(m - home) === c.bass, basses = range(b0, b1, isBass);
    if (!basses.length) basses.push(...range(b0 - 4, b1 + 4, isBass));
    const isTone = (m: number) => c.tones.includes(pitch(m - home)), keys = range(low, high + Math.max(0, up), isTone);
    if (keys.length < 4) keys.push(...range(high + Math.max(0, up) + 1, high + 8, isTone)); // a bare fifth has only two notes to choose from
    const aim = (low + high) / 2 + 5 + up + 2.5 * Math.sin(Math.PI * x);
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) for (let k = j + 1; k < keys.length; k++) {
      const top: [number, number, number] = [keys[i], keys[j], keys[k]], gaps = [top[1] - top[0], top[2] - top[1], top[2] - top[0]];
      if (gaps[2] > 19 || gaps[0] > 12 || gaps[1] > 12) continue;
      const has = top.map(m => pitch(m - home));
      let cost = Math.abs(top[2] - aim) * 0.14 + Math.abs(gaps[0] - gaps[1]) * 0.05 + Math.max(0, gaps[2] - 15) * 0.8;
      for (const t of c.must) if (!has.includes(t) && t !== c.bass) cost += 3.5;          // the note that makes the chord is missing
      if (new Set(has).size < Math.min(3, c.tones.length)) cost += 2.2;                    // the same note twice
      gaps.forEach((g, p) => {
        const under = p === 1 ? top[1] : top[0];
        if (g === 1) cost += mood.edge ? 0.8 : 4;                                            // two neighbors rubbing
        if (g === 13) cost += 4;
        if (g < 4 && under < 55) cost += 2;                                                  // close together and low is mud
        if (g === 2 && under < 60) cost += 1;
      });
      for (const bass of basses) {
        const gap = top[0] - bass, rub = top.some(m => (m - bass) % 12 === 1);
        const k2 = Math.abs(bass - (b0 + b1) / 2) * 0.05 + (gap < 5 ? 2.5 : gap > 19 ? 1 : 0) + (rub ? (mood.edge ? 1 : 4) : 0);
        out.push({ v: { bass, top }, cost: cost + k2 + this.r() * 0.5 });
      }
    }
    return out.sort((a, b) => a.cost - b.cost).slice(0, 36);
  }
  /** Getting from one chord to the next. */
  private step(p: Voicing, q: Voicing, from: Chord | null, to: Chord, home: number): number {
    const A = [p.bass, ...p.top], B = [q.bass, ...q.top], leap = Math.abs(q.bass - p.bass);
    let cost = leap * 0.1 + (leap > 7 ? 1.2 : 0);
    for (let i = 1; i < 4; i++) { const d = Math.abs(B[i] - A[i]); cost += d === 0 ? -0.5 : d * 0.42 + Math.max(0, d - 4) * 0.5; }
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const x = (A[j] - A[i]) % 12, y = (B[j] - B[i]) % 12, mi = B[i] - A[i], mj = B[j] - A[j];
      if (x === y && (x === 0 || x === 7) && mi * mj > 0) cost += x ? 4 : 6;                 // parallel fifths and octaves
    }
    if (from) for (let i = 1; i < 4; i++) {
      const was = pitch(A[i] - home), d = B[i] - A[i], down = d <= 0 && d >= -2;
      if (was === from.fourth && !down) cost += from.root === to.root ? 3 : 1.6;             // fourths and sevenths want to sink
      if (was === from.seventh && !down) cost += 1.6;
      if (i === 3 && was === 11 && to.root === 0 && d !== 1 && d !== 0) cost += 1.2;         // and the seventh step wants to rise
    }
    return cost;
  }

  // ---------- the tune ----------
  /** Lays the simulation's two ideas over these chords. They keep their rhythm and their shape, and bend their notes until they fit. */
  private sing(v: Verse, n: number) {
    const { mood, spans, home, closing } = v, { low, high, on } = mood.tune, middle = (low + high) / 2 + v.heat * 2.5, [a, b] = this.tune[mood.beats];
    // The second half answers the first: the same plan, another ending.
    const plan = closing && this.shape ? [...this.shape.slice(0, 3), '.'] : this.pick(n > 2 && this.r() < 0.4 ? TURNS : SHAPES);
    this.shape = plan;
    interface Want { at: number; beats: number; step: number | null; starts: boolean; aim: number; last: boolean; }
    const wants: Want[] = [];
    plan.forEach((word, bar) => {
      const at = bar * v.beats, rise = 3 * Math.sin((Math.PI * (bar + 0.6)) / 4);
      if (word === '-') return;
      if (word === '.') { wants.push({ at: at + (this.r() < 0.3 ? 1 : 0), beats: v.beats - 1, step: null, starts: true, aim: middle + rise - 2, last: true }); return; }
      const [idea, ...how] = word.split(' ');
      let part = idea === 'a' ? a : b, shift = 0, t = at, starts = true;
      for (const h of how) if (h === 'up') shift += 3; else if (h === 'down') shift -= 3; else part = CHANGE[h](part);
      for (const x of part) { if (x.step !== null) { wants.push({ at: t, beats: x.beats, step: x.step, starts, aim: middle + rise + shift, last: false }); starts = false; } t += x.beats; }
    });
    if (!wants.length) return;

    const under = (beat: number) => { const i = spans.findIndex(s => beat < s.to - 1e-6); return i < 0 ? spans.length - 1 : i; };
    const strength = (x: Want) => Math.max(x.beats >= 1.5 ? 0.8 : 0, x.at % v.beats === 0 ? 1 : x.at % 2 === 0 ? 0.7 : x.at % 1 === 0 ? 0.4 : 0.15);
    /** What each key would cost for one note of the tune, on its own. */
    const choices = wants.map((x, i) => {
      const s = under(x.at), c = spans[s].c, scale = scaleFor(mood.scale, c), top = v.voicings[s].top[2], strong = strength(x), keys: { m: number; cost: number }[] = [];
      for (let m = low; m <= high; m++) {
        const p = pitch(m - home), inside = c.tones.includes(p);
        if (!scale.includes(p)) continue;
        const pretty = p === (c.root + 2) % 12 || p === (c.root + 9) % 12;
        let cost = (inside ? 0 : pretty ? 1.1 : 2.8) * strong + (x.starts ? 0.12 : 0.05) * Math.abs(m - x.aim) + this.r() * 0.3;
        if (!inside && c.tones.includes((p + 11) % 12)) cost += 3.5 * strong + 0.4;          // rubs against a note of the chord
        if (Math.abs(m - top) === 1) cost += 1.2;
        if (m <= top + 1) cost += 0.9;                                                         // hides in the left hand
        if (x.last || i === wants.length - 1) {
          cost += (inside ? 0 : 3) + ((closing ? [0, 3, 4, 7] : [2, 3, 4, 7, 10, 11]).includes(p) ? 0 : 1.2) - (closing && p === 0 ? 0.5 : 0);
        }
        keys.push({ m, cost });
      }
      return { scale, keys, strong };
    });
    const steps = (from: number, to: number, scale: number[]) => {
      const s = Math.sign(to - from); let k = 0;
      for (let m = from + s; s && m !== to + s; m += s) if (scale.includes(pitch(m - home))) k += s;
      return k;
    };
    let best = choices[0].keys.map(o => ({ cost: o.cost + (this.lastNote ? Math.max(0, Math.abs(o.m - this.lastNote) - 5) * 0.12 : 0), path: [o.m] }));
    for (let i = 1; i < wants.length; i++) {
      const x = wants[i], prev = wants[i - 1], here = choices[i], before = choices[i - 1], chordBefore = spans[under(prev.at)].c;
      best = here.keys.map(o => {
        let from = best[0], cost = Infinity;
        for (const b2 of best) {
          const was = b2.path[i - 1], jump = Math.abs(o.m - was);
          let k = b2.cost + Math.max(0, jump - 7) * 0.35 + (jump === 6 ? 1 : 0);
          if (!x.starts && x.step !== null && prev.step !== null) k += 1.3 * Math.abs(steps(was, o.m, here.scale) - (x.step - prev.step)); // keeps its shape
          if (x.starts) k += Math.max(0, jump - 5) * 0.18;
          if (before.strong >= 0.4 && !chordBefore.tones.includes(pitch(was - home)) && jump > 2) k += 1.8;                                    // a note outside the chord has to be led back in
          if (k < cost) { cost = k; from = b2; }
        }
        return { cost: cost + o.cost, path: [...from.path, o.m] };
      });
    }
    const line = best.reduce((p, q) => (q.cost < p.cost ? q : p)).path, bowed = on === 'strings';
    this.lastNote = line[line.length - 1];
    wants.forEach((x, i) => {
      const t = v.time(x.at) + (this.r() - 0.5) * 0.02 - (bowed ? 0.07 : 0.012), d = v.time(Math.min(v.total, x.at + x.beats)) - v.time(x.at);
      const loud = (v.loud + 0.1) * (0.88 + 0.16 * choices[i].strong) * (x.last ? 0.88 : 1) * (0.93 + this.r() * 0.14) * (bowed ? 1.25 : 1);
      let long = on === 'piano' ? d + (x.last ? 1.7 : 0.12) : bowed ? d + 0.1 : 0.7;
      if (mood.short && !x.last && on === 'piano') long = Math.min(d * 0.55, 0.4);
      v.notes.push({ t: Math.max(0, t), d: long, m: line[i], v: clamp(loud, 0.08, 0.95), on, part: 'tune' });
    });
  }
}
