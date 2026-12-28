/** Plays what compose.ts writes, on real notes (scripts/notes.py), a few seconds ahead of time. It follows the simulation: which mood, how the talk is
 *  going, and whether somebody is talking right now. */
import { chatter, decode, desk, gain, isHushed, track } from './mixer';
import { Composer, Note } from './compose';
import { MOODS, Player } from './scores';
import { notes as files } from './assets';
import { clamp, hash } from './dom';

// ---------- instruments ----------
interface Sample { key: number; at: number; secs: number; loop?: [number, number]; }
interface Instrument { buf: AudioBuffer; samples: Sample[]; }
const loaded = new Map<string, Promise<Instrument | null>>();

/** Packed files start a few milliseconds late, and every browser has its own idea of how many. A click near the start of each file says exactly. */
function lateness(buf: AudioBuffer, click: number): number {
  const d = buf.getChannelData(0), n = Math.min(d.length, Math.floor(buf.sampleRate * 0.2));
  let best = 0;
  for (let i = 1; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[best])) best = i;
  return Math.abs(d[best]) > 0.05 ? best / buf.sampleRate - click : 0;
}
function instrument(name: string): Promise<Instrument | null> {
  let p = loaded.get(name);
  if (!p) {
    p = track((async () => {
      const f = files[name], buf = f && await decode(f.audio);
      if (!buf) return null;
      const late = lateness(buf, f.click);
      return { buf, samples: f.notes.map(([key, at, secs, a, b]: number[]) => ({ key, at: at + late, secs, loop: b ? [a + late, b + late] : undefined })) };
    })());
    loaded.set(name, p);
  }
  return p;
}
const FILES: Record<Player, string[]> = { piano: ['soft', 'full'], strings: ['strings'], trembling: ['trembling'], plucked: ['plucked'], chimes: ['chimes'] };
const nearest = (i: Instrument, key: number) => i.samples.reduce((a, b) => (Math.abs(b.key - key) < Math.abs(a.key - key) ? b : a));
const hertz = (key: number) => 440 * Math.pow(2, (key - 69) / 12);

/** How much of each instrument goes into the hall, and how loud it is next to the others. */
const PLACE: Record<Player, { wet: number; level: number }> = {
  piano: { wet: 0.34, level: 1 }, strings: { wet: 0.5, level: 0.4 }, trembling: { wet: 0.55, level: 0.34 }, plucked: { wet: 0.42, level: 1.8 }, chimes: { wet: 0.7, level: 0.5 },
};

// ---------- one mood, from when it starts until it's gone ----------
interface Held { gain: AudioParam; src: AudioBufferSourceNode; until: number; }
interface Cue {
  mood: string; composer: Composer; have: Record<string, Instrument | null>;
  /** Fades the whole mood in and out: the sound itself, and what goes into the hall. */
  bus: GainNode[]; to: Record<Player, GainNode>;
  /** Where the players sit. Shared by the notes, because every extra piece costs a bit of the processor. */
  seats: Map<string, StereoPannerNode>;
  /** Written, but not played yet. */
  queue: Note[]; bars: number[]; end: number; held: Held[];
}
let cue: Cue | null = null, asked = '', timer: any = 0, warmth = 0, turned = 0;
/** The simulation (or the hub) the music belongs to. It decides the key and the tune. */
let place = 'hub', composer: Composer | null = null;

function startCue(mood: string, from: number): Cue {
  const { fader, c } = desk!, dry = gain(0, fader.music.dry), wet = gain(0, fader.music.wet), to = {} as Cue['to'];
  const trim = Math.pow(10, MOODS[mood].level / 20);
  for (const g of [dry, wet]) g.gain.setTargetAtTime(1, c.currentTime, 0.2);
  // Short notes sound mysterious in a big hall, and friendly in a small one.
  const far = MOODS[mood].short ? 0.45 : 1;
  for (const p of Object.keys(PLACE) as Player[]) { to[p] = gain(PLACE[p].level * trim, dry); to[p].connect(gain(PLACE[p].wet * far, wet)); }
  // The hub gets another tune every day. A simulation always has its own.
  composer ||= new Composer(hash(place === 'hub' ? new Date().toDateString() : place), Math.floor(Math.random() * 2 ** 31));
  composer.mood(mood);
  return { mood, composer, bus: [dry, wet], to, have: {}, seats: new Map(), queue: [], bars: [], end: from, held: [] };
}

/** Low notes on the left and high ones on the right, the way a pianist hears it. The strings sit the other way around. */
function seat(q: Cue, n: Note): AudioNode {
  const side = (n.m - 62) / 30, pan = clamp(n.on === 'strings' || n.on === 'trembling' ? -side * 0.45 : n.on === 'chimes' ? Math.sin(n.m * 2.4) * 0.5 : side * 0.3, -0.5, 0.5);
  const where = Math.round(pan * 6) / 6, key = n.on + where;
  let s = q.seats.get(key);
  if (!s) { s = desk!.c.createStereoPanner(); s.pan.value = where; s.connect(q.to[n.on]); q.seats.set(key, s); }
  return s;
}
/** One note. */
function play(q: Cue, n: Note) {
  const d = desk!, c = d.c, loud = clamp(n.v), full = n.on === 'piano' && n.v > 0.6 && n.m > 46 && n.m < 86;
  const inst = q.have[full ? 'full' : FILES[n.on][0]] || q.have[FILES[n.on][0]];
  if (!inst) return;
  const s = nearest(inst, n.m), t = Math.max(n.t, c.currentTime + 0.005), src = c.createBufferSource();
  const tone = c.createBiquadFilter(), g = c.createGain(), peak = Math.pow(loud, 1.5);
  src.buffer = inst.buf; src.playbackRate.value = Math.pow(2, (n.m - s.key) / 12);
  // Pressed softly, a real piano isn't only quieter, it's darker.
  tone.type = 'lowpass'; tone.Q.value = 0.4;
  tone.frequency.value = Math.max(hertz(n.m) * 3, n.on === 'piano' ? 900 + 6200 * Math.pow(loud, 1.3) : n.on === 'strings' || n.on === 'trembling' ? 1500 + 3600 * loud : 9000);
  src.connect(tone); tone.connect(g); g.connect(seat(q, n));
  if (s.loop) {
    // The tune starts with the bow. Chords fade in somewhere in the middle of a note, so they never start together.
    const tune = n.part === 'tune', rise = tune ? 0.09 : Math.min(1.5, n.d * 0.32), fall = tune ? 0.16 : 0.5, [a, b] = s.loop;
    src.loop = true; src.loopStart = a; src.loopEnd = b;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + rise);
    g.gain.setTargetAtTime(peak * 0.8, t + rise, Math.max(0.4, n.d * 0.3)); g.gain.setTargetAtTime(0, t + Math.max(rise, n.d), fall);
    src.start(t, tune ? s.at : a + Math.random() * (b - a)); src.stop(t + n.d + fall * 6);
    q.held.push({ gain: g.gain, src, until: t + n.d });
    return;
  }
  const rings = n.on !== 'piano' || n.m > 88;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.003);
  if (!rings) g.gain.setTargetAtTime(0, t + n.d, 0.11 + Math.max(0, 60 - n.m) * 0.003);
  src.start(t, s.at, s.secs); if (!rings) src.stop(t + n.d + 1.2);
}

const AHEAD = 0.7;
/** Keeps a little more than a second of music written, and hands the browser the next moments of it. */
function work() {
  const d = desk, q = cue;
  if (!d || !q || isHushed()) return;
  const now = d.c.currentTime, late = now - Math.min(q.queue[0]?.t ?? Infinity, q.end);
  // The game was busy with something else for a moment (building a room, for example). Everything moves back by that much, so nothing gets crammed together.
  if (late > 0.1) { q.end += late + 0.05; q.bars = q.bars.map(b => b + late + 0.05); for (const n of q.queue) n.t += late + 0.05; }
  while (q.end < now + AHEAD + 0.8) write(q);
  while (q.queue.length && q.queue[0].t < now + AHEAD) play(q, q.queue.shift()!);
  if (q.held.length > 24) q.held = q.held.filter(h => h.until > now);
}
function write(q: Cue, soon = false) {
  const p = q.composer.next(warmth, chatter(), soon), from = q.end;
  for (const n of p.notes) q.queue.push({ ...n, t: n.t + from });
  q.bars = p.bars.map(b => b + from); q.end = from + p.secs;
}

/** Starts a mood, or ends the music with null or 'none'. `who` is the simulation it's for: each one has its own key and its own tune. */
export function music(mood: string | null, who?: string) {
  const name = mood && MOODS[mood] ? mood : '';
  if (who && who !== place && name !== 'hub') { place = who; composer = null; }
  if (name === 'hub' && place !== 'hub') { place = 'hub'; composer = null; warmth = 0; }
  if (name === asked && (cue || !desk)) return;
  asked = name;
  if (!desk) return;
  const now = desk.c.currentTime, old = cue;
  cue = null; clearInterval(timer);
  if (old) {
    // What's already ringing is left to fade, the way a pianist lets go.
    for (const g of old.bus) { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, name ? 0.7 : 1.1); }
    setTimeout(() => old.bus.forEach(g => g.disconnect()), 7000);
  }
  if (!name) return;
  const q = (cue = startCue(name, now + (old ? 0.9 : 0.35)));
  void ready(q).then(() => { if (cue !== q) return; q.end = Math.max(q.end, desk!.c.currentTime + 0.1); work(); timer = setInterval(work, 220); });
}
/** The mood that was asked for last, even if there was no sound yet. */
export const wanted = () => asked;
/** Unpacks the instruments a mood needs. */
async function ready(q: Cue) {
  const m = MOODS[q.mood], need = new Set<string>(['soft']);
  if (m.touch > 0.4) need.add('full');
  if (m.strings || m.tune.on === 'strings') need.add('strings');
  if (m.tremble) need.add('trembling');
  if (m.tune.on === 'plucked' || m.pluck) need.add('plucked');
  if (m.chimes) need.add('chimes');
  await Promise.all([...need].map(async n => { q.have[n] = await instrument(n); }));
}

/** How the talk is going, from -1 (badly) to 1 (well). It colors the next four bars. After a big turn it doesn't wait that long: the music turns at the next bar. */
export function heat(x: number) {
  warmth = clamp(x, -1, 1);
  if (Math.abs(warmth - turned) < 0.55) return;
  turned = warmth;
  const q = cue, now = desk?.c.currentTime ?? 0;
  if (!q || !q.queue.length) return;
  const resting = q.queue[0].t > now + AHEAD + 1.5, bar = resting ? now + AHEAD + 0.1 : q.bars.find(b => b > now + AHEAD + 0.1);
  if (!bar || bar > q.end - 1) return;
  q.queue = q.queue.filter(n => n.t < bar - 0.05); q.end = bar;
  for (const h of q.held) if (h.until > bar + 0.4) { h.gain.cancelScheduledValues(bar); h.gain.setTargetAtTime(0, bar, 0.5); h.src.stop(bar + 3); }
  write(q, true);
}

/** What a simulation opens with, when its script doesn't say. It only sets the temperature: how heavy the subject is, whether it's late, whether there are kids. */
export function openingMood(sc: { id: string; level: number; role: string; notes?: string; set: { time: string }; cast: { id: string }[] }): string {
  const about = (sc.notes || '').toLowerCase(), late = sc.set.time === 'night' || sc.set.time === 'evening', kids = sc.cast.some(c => c.id === 'dot' || c.id === 'kid');
  const one = (...L: string[]) => L[hash(sc.id) % L.length];
  if (/\bdying\b|\bdied\b|\bdies\b|death|funeral|resuscitat|miscarr|pregnancy loss|wasn.t born/.test(about)) return one('grief', 'quiet');
  if (/suicid|dementia|depress|relapse|bruise|hurt by|end of their rope/.test(about)) return 'quiet';
  if (/police|let go of|unwanted|fraud|falsify|punished|afraid|frighten/.test(about)) return 'uneasy';
  if (sc.level === 3) return 'dark';
  if (sc.role === 'boss' || sc.role === 'colleague') return sc.level === 2 ? one('uneasy', 'light', 'quiet') : 'light';
  if (kids && !late) return sc.level === 1 ? 'playful' : one('light', 'warm');
  if (late) return one('tender', 'warm', 'quiet');
  return sc.level === 1 ? 'light' : one('light', 'warm', 'tender');
}

/** The home note of whatever is playing, so other sounds can agree with it. */
export const homeKey = (): number => (cue ? cue.composer.home() : 2);

/** For tests: writes `secs` of one mood into whatever is being recorded. */
export async function sketch(mood: string, secs: number, theme = 1, chance = 1, how = 0): Promise<Note[]> {
  const keep = { cue, composer }, all: Note[] = [];
  composer = new Composer(theme, chance);
  const q = startCue(mood, 0.2);
  for (const g of q.bus) { g.gain.cancelScheduledValues(0); g.gain.setValueAtTime(1, 0); }
  await ready(q); warmth = how;
  while (q.end < secs) write(q);
  for (const n of q.queue) if (n.t < secs) { play(q, n); all.push(n); }
  ({ cue, composer } = keep); warmth = 0;
  return all;
}
