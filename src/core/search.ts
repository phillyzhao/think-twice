/**
 * Finds the simulations and drills that fit what somebody typed. It works on three levels, and adds them up:
 * what they said and who it's about (data/topics.ts), the words themselves, and, for everything nobody thought of, how close the meaning is.
 * A simulation is known by its card (title, description, tags) and by its whole script, which counts for less: the card
 * can be a teaser, the script can't.
 */
import { DRILL_WORDS, Topic, TOPIC } from '../data/topics';

export interface Hit {
  kind: 'scene' | 'drill';
  id: string;
  score: number;
}
export interface DrillInfo {
  id: string;
  name: string;
  line: string;
  how: string;
  skill: string;
}

interface Card {
  kind: 'scene' | 'drill';
  id: string;
  /** What it's about, with its tags. */ main: string;
  /** Everything anybody says, does or could answer in it. Null until it's been read. */ script: string | null;
  scene?: any;
  words: Map<string, number>;
  meaning: Float32Array | null;
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\{(\w+)\}/g, (_, k) => (/^h/i.test(k) ? 'they' : k));
const SMALL = new Set(
  "i me my mine you your yours he him his she her hers it its we us our they them their a an the and or but so if then than that this these those is am are was were be been being do does did done have has had having will would can could should may might must not no yes to of in on at for from with about into over after before up down out off again just really very too also as by how what when where who whom why which there here all any some more most other such only own same im ive dont doesnt didnt wont cant isnt arent i'm i've don't doesn't didn't won't can't isn't aren't keep keeps get gets got go goes going make makes someone somebody something people person always never".split(
    ' ',
  ),
);
/** Cuts a word down to what its different forms have in common. */
const ODD: Record<string, string> = {
  lying: 'lie',
  lied: 'lie',
  lies: 'lie',
  died: 'die',
  dying: 'die',
  dies: 'die',
  fought: 'fight',
  broke: 'break',
  broken: 'break',
  drank: 'drink',
  drunk: 'drink',
  drove: 'drive',
  driving: 'drive',
  stole: 'steal',
  stolen: 'steal',
  said: 'say',
  told: 'tell',
  felt: 'feel',
  hid: 'hide',
  hiding: 'hide',
  left: 'leave',
  leaving: 'leave',
  lost: 'lose',
  losing: 'lose',
  paid: 'pay',
  kids: 'kid',
  dad: 'father',
  dads: 'father',
  mom: 'mother',
  moms: 'mother',
};
const stem = (w: string) =>
  ODD[w] || (w.length > 4 ? w.replace(/'s$/, '').replace(/(ingly|edly|ing|ies|ied|ed|ly|es|s)$/, '') : w);
const wordsOf = (s: string) => (plain(s).match(/[a-zé']+/g) || []).filter(w => w.length > 1 && !SMALL.has(w)).map(stem);

/** The card of a simulation: see data/topics.ts for how it's read. */
export function cardOf(s: any): string {
  const skills = (s.skills || []).map((k: string) => '@skill:' + k).join(' '),
    people = (s.cast || []).map((c: any) => '@with:' + c.id).join(' '),
    tags = `@role:${s.role} @region:${s.region} ${skills} @role:${s.role} ${people}`;
  return plain(`${s.title}. ${s.logline}. ${s.notes || ''} ${s.goal || ''} ${s.principle || ''}. ${tags}`);
}

/** All the text of a simulation in one piece, stories and answers included. */
export function scriptOf(s: any): string {
  const out: string[] = [s.before, s.whatif, s.why, s.takeaway, s.mission, ...(s.ifthen || [])],
    take = (l: any[]) => {
      for (const x of l || []) {
        out.push(x.text, x.prompt, x.note);
        for (const o of x.opts || [])
          if (typeof o === 'string') out.push(o);
          else {
            out.push(o.text, o.note, ...(o.alts || []));
            take(o.steps);
          }
        for (const k of ['held', 'left', 'right', 'wrong'])
          if (x[k]) {
            out.push(x[k].note);
            take(x[k].steps);
          }
      }
    };
  for (const b of s.order || []) take(s.beats[b]);
  return plain(out.filter(Boolean).join('. '));
}

export class Search {
  private cards: Card[] = [];
  private rare = new Map<string, number>();
  /** Topics that only a handful of simulations are about. There, the topic matters more than who it happens with. */
  private few = new Set<string>();

  /** `embed` turns a sentence into a direction in meaning. Without it, the first two levels do the work. */
  constructor(
    scenes: any[],
    drills: DrillInfo[],
    private embed?: (s: string) => Float32Array,
  ) {
    const count = (parts: [string, number][]) => {
      const m = new Map<string, number>();
      for (const [text, weight] of parts)
        for (const w of new Set(wordsOf(text))) m.set(w, Math.max(m.get(w) || 0, weight));
      return m;
    };
    for (const s of scenes) {
      const cast = (s.cast || []).map((c: any) => c.as || '').join(' '),
        rest = [s.before, s.whatif, s.principle, s.takeaway, s.mission, ...(s.ifthen || [])].filter(Boolean).join(' ');
      this.cards.push({
        kind: 'scene',
        id: s.id,
        main: cardOf(s),
        script: null,
        scene: s,
        words: count([
          [s.title, 1.3],
          [s.logline, 1],
          [s.notes || '', 1],
          [s.goal || '', 0.7],
          [cast, 0.6],
          [rest, 0.35],
        ]),
        meaning: embed ? embed(plain(`${s.title}. ${s.logline} ${s.notes || ''}`)) : null,
      });
    }
    for (const d of drills)
      this.cards.push({
        kind: 'drill',
        id: d.id,
        main: plain(`${d.name}. ${d.line}`),
        script: '',
        words: count([
          [d.name, 1.3],
          [d.line, 0.8],
          [d.how, 0.4],
          [d.skill, 1],
        ]),
        meaning: embed ? embed(plain(`${d.name}. ${d.line} ${d.skill}`)) : null,
      });
    for (const t of TOPIC)
      if (!t.who && this.cards.filter(c => c.kind === 'scene' && t.has.test(c.main)).length <= 5) this.few.add(t.id);
    for (const c of this.cards) for (const w of c.words.keys()) this.rare.set(w, (this.rare.get(w) || 0) + 1);
  }

  /**
   * Reads the next few scripts. There are a couple of hundred, so this happens a little at a time while nothing else is
   * going on. True when all of them are read.
   */
  read(most = Infinity): boolean {
    for (const c of this.cards) {
      if (c.script !== null) continue;
      if (most-- <= 0) return false;
      c.script = scriptOf(c.scene);
      for (const w of new Set(wordsOf(c.script)))
        if (!c.words.has(w)) {
          c.words.set(w, 0.2);
          this.rare.set(w, (this.rare.get(w) || 0) + 1);
        }
    }
    return true;
  }

  /** Whether a simulation's card says this. Used for the big areas on the search page. */
  about(id: string, has: RegExp): boolean {
    const c = this.cards.find(x => x.kind === 'scene' && x.id === id);
    return !!c && has.test(c.main);
  }

  private seen = new Map<string, number>();
  /** How much a script talks about something, when the card doesn't say so. Once can be a coincidence, three times isn't. */
  private inScript(t: Topic, c: Card): number {
    const key = t.id + '|' + c.id;
    let v = this.seen.get(key);
    if (v === undefined) {
      const n = c.script!.match(new RegExp(t.has.source, 'g'))?.length || 0;
      this.seen.set(key, (v = n > 3 ? 0.8 : n > 1 ? 0.6 : n ? 0.3 : 0));
    }
    return v;
  }

  find(query: string): Hit[] {
    const q = plain(query).trim();
    if (!q) return [];
    this.read();
    const topics = TOPIC.filter(t => t.say.test(q)),
      situations = topics.filter(t => !t.who);
    // Whoever gets named first is who it's about: "my wife lost her father" is about your wife.
    const people = topics.filter(t => t.who).sort((a, b) => q.search(a.say) - q.search(b.say));
    // A word a topic already understood ("boss") mostly did its job there.
    const heard = new Set((q.match(/[a-zé']+/g) || []).filter(w => topics.some(t => t.say.test(w))).map(stem));
    const words = [...new Set(wordsOf(q))],
      idf = (w: string) =>
        Math.log((this.cards.length + 1) / ((this.rare.get(w) || 0) + 0.5)) * (heard.has(w) ? 0.35 : 1);
    const all = words.reduce((a, w) => a + idf(w), 0) || 1,
      meaning = this.embed ? this.embed(q) : null;
    const fits = (t: Topic, c: Card) =>
      t.has.test(c.main) ? 1 : Math.max(this.inScript(t, c), t.near?.test(c.main) ? 0.35 : 0);

    const fit = this.cards.map(c =>
      c.kind === 'drill'
        ? { what: [], who: [] }
        : { what: situations.map(t => fits(t, c)), who: people.map((t, i) => fits(t, c) * (i ? 0.6 : 1)) },
    );
    /** Is there anything at all about this, with that person? If not, what's going on matters more than who it is. */
    const together = fit.some(f => f.what.includes(1) && f.who.some(x => x >= 0.6));

    const hits = this.cards.map((c, at) => {
      const literal = words.reduce((a, w) => a + (c.words.get(w) || 0) * idf(w), 0) / all;
      let close = 0;
      if (meaning && c.meaning) for (let i = 0; i < meaning.length; i++) close += meaning[i] * c.meaning[i];
      if (c.kind === 'drill')
        return { kind: c.kind, id: c.id, score: (DRILL_WORDS[c.id]?.test(q) ? (people.length ? 0.6 : 1.5) : 0) + 0.7 * literal + 0.25 * close };
      const { what, who } = fit[at];
      // The best match for what's going on counts in full. More of them help, but a long sentence doesn't win by touching everything a little.
      const top = (l: number[]) => {
        const s = l.slice().sort((a, b) => b - a);
        return (s[0] || 0) + 0.45 * (s[1] || 0) + 0.2 * (s[2] || 0);
      };
      const w = top(what),
        p = top(who),
        rare = situations.some((t, i) => what[i] === 1 && this.few.has(t.id)),
        floor = rare || !together ? 0.75 : 0.4;
      // Somebody who says "my boss" isn't looking for a stranger on a bus, however loud that gets. So the right topic
      // with the wrong person counts for less.
      let score =
        1.5 * w * (who.length ? floor + (1 - floor) * Math.min(1, p) : 1) + 1.1 * p + 0.9 * literal + 0.5 * close;
      if (w >= 1 && who[0] === 1) score += 0.8;
      // "In this one, your dad just died" isn't what somebody means who types "my dad". The ones about the player's own life come first.
      if (c.scene?.whatif) score -= 0.07;
      return { kind: c.kind, id: c.id, score };
    });
    return hits.sort((a, b) => b.score - a.score);
  }
}
