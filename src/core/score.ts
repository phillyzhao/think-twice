/**
 * What the sixteen skills are made of, and what Heart and Mind are.
 *
 * Heart (eight skills) comes from simulations: how much of what there was to get right you got right, the first time you met each moment. Rewinds and
 * replays are for practice, so they never count. Guessing is worth nothing, and every simulation counts the same until somebody has measured which
 * ones are really harder.
 *
 * Mind (eight skills) comes from drills: how far up the levels you are, worked out from a whole round and not from the level it happened to end on.
 *
 * Nothing goes up by itself, and there's no number until there's enough to go on. `scripts/scores.mjs` plays ninety days with made-up players to
 * prove it.
 */
import { clamp } from './dom';
import { dkey, HEART, MIND, S, sceneBy } from './state';
import { UNGRADED } from '../data/program';
import { Belief, Fit } from './measure';

/**
 * What a skill remembers. `v` is the number (0 to 100) and `n` is how many simulations or rounds it comes from. For Heart, `got` is what you got,
 * `best` is what the best answers would have got, both without what guessing gets, and `seen` is how much there was. Older simulations slowly
 * fade out. For Mind, `own` (0 to 1) is how much of the number comes from your answers. The rest is what's typical for an adult.
 */
interface Skill {
  v: number;
  n: number;
  got?: number;
  best?: number;
  seen?: number;
  own?: number;
}
const skill = (k: string): Skill => ((S.skill as Record<string, Skill>)[k] ||= { v: 40, n: 0 });

/** After this many points' worth of new moments, an old one counts half as much. For most skills that's about two weeks of the program. */
const HALF = 80;
/** This many simulations, and this many points to get in them, before a Heart skill has a number. */
const ENOUGH = { plays: 4, points: 12 };
/**
 * Four simulations say little about a single skill: that number would be off by 28 points, easily. So until a skill has a lot more than this many
 * points of its own, it leans on how you do in the others.
 */
const LEAN = 30;
/**
 * This many rounds before a Mind skill has a number of its own, and in one of its drills this much has to come from your own answers. Where a round
 * is only a few questions, that takes more than two. One round is enough to count toward Mind.
 */
const ROUNDS = 2,
  OWN = 0.5;
/** This many of the eight skills before Heart or Mind has a number. With only a few, every new one would make it jump. */
const SKILLS = 6;

/** The number for one skill, or null when there isn't enough to go on yet. Pages show a dash for null. */
export function skillNow(k: string): number | null {
  catchUp();
  const s = skill(k);
  if ((HEART as readonly string[]).includes(k)) {
    heartSkills();
    return s.n >= ENOUGH.plays && (s.seen || 0) >= ENOUGH.points && (s.best || 0) > ENOUGH.points / 3 ? s.v : null;
  }
  return s.n >= ROUNDS && (s.own || 0) >= OWN ? s.v : null;
}
function overall(ks: readonly string[], known: (k: string) => number | null): number | null {
  const v = ks.map(known).filter((x): x is number => x !== null);
  return v.length >= SKILLS ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
/** 0 to 100, or null when there isn't enough to go on yet. */
export const heartScore = (): number | null => overall(HEART, skillNow);
export const mindScore = (): number | null => {
  catchUp();
  return overall(MIND, k => (skill(k).n ? skill(k).v : null));
};

/** The skills to work on: the lowest numbers, and the ones nobody has looked at yet. */
export const weakest = (ks: readonly string[], n = 3) =>
  ks
    .slice()
    .sort((a, b) => (skillNow(a) ?? 35) - (skillNow(b) ?? 35))
    .slice(0, n);

// ---------- Heart: simulations ----------
/**
 * What a simulation says about one skill: what you got, the most any answer had, what the best answers had, and what picking at random gets on
 * average. Results from before only have the first two.
 */
export interface Moments {
  got: number;
  max: number;
  best?: number;
  luck?: number;
}
/**
 * For each skill in a simulation: which share of the most there was goes to the best answers, and to somebody who guesses. Worked out once, from
 * everything in it.
 */
const shares = new Map<string, Record<string, { best: number; luck: number }>>();
const sum = (o: any) => Object.values((o?.score || {}) as Record<string, number>).reduce((a, b) => a + b, 0);
function shareOf(sc: any, k: string): { best: number; luck: number } {
  let all = shares.get(sc.id);
  if (!all) {
    const t: Record<string, { max: number; best: number; luck: number }> = {};
    const add = (q: string, max: number, best: number, luck: number) => {
      const x = (t[q] ||= { max: 0, best: 0, luck: 0 });
      x.max += max;
      x.best += best;
      x.luck += luck;
    };
    const walk = (steps: any[] | undefined): void => {
      for (const s of steps || []) {
        if (s.k === 'choice') {
          const best = s.opts.reduce((b: any, o: any) => (sum(o) > sum(b) ? o : b), s.opts[0]);
          for (const q of new Set(s.opts.flatMap((o: any) => Object.keys(o.score || {}))) as Set<string>) {
            const v = s.opts.map((o: any) => o.score?.[q] || 0);
            add(q, Math.max(...v), best.score?.[q] || 0, v.reduce((a: number, b: number) => a + b, 0) / v.length);
          }
          s.opts.forEach((o: any) => walk(o.steps));
        } else if (s.k === 'look') {
          const keys = s.opts.filter((o: any) => o.key).length,
            n = s.pick || 2,
            top = Math.min(n, keys) * 1.5;
          add('notice', top, top, ((n * keys) / s.opts.length) * 1.5);
        } else if (s.k === 'hold') {
          for (const [q, m] of Object.entries((s.held?.score || {}) as Record<string, number>))
            add(q, m, m, (m + Math.min(m, s.left?.score?.[q] || 0)) / 2);
          walk(s.held?.steps);
          walk(s.left?.steps);
        } else if (s.k === 'calc') {
          walk(s.right?.steps);
          walk(s.wrong?.steps);
        }
      }
    };
    for (const b of sc.order || []) walk(sc.beats[b]);
    all = Object.fromEntries(
      Object.entries(t)
        .filter(([, x]) => x.max > 0)
        .map(([q, x]) => [q, { best: x.best / x.max, luck: x.luck / x.max }]),
    );
    shares.set(sc.id, all);
  }
  return all[k] || { best: 0.9, luck: 0.4 };
}
/** Adds one simulation to a skill. */
function learn(k: string, m: Moments, sc: any) {
  const x = shareOf(sc, k),
    luck = m.luck ?? m.max * x.luck,
    best = m.best ?? m.max * x.best,
    seen = m.max - luck;
  if (seen <= 0.01) return;
  const s = skill(k),
    fade = 0.5 ** (seen / HALF);
  s.got = (s.got || 0) * fade + (m.got - luck);
  s.best = (s.best || 0) * fade + (best - luck);
  s.seen = (s.seen || 0) * fade + seen;
  s.n++;
}
/**
 * Works out the numbers of all eight Heart skills from what each one got. This runs whenever one is read, so they're also right after two saves were
 * put together.
 */
function heartSkills() {
  const tried = HEART.map(skill).filter(s => s.n);
  let got = 0,
    best = 0;
  for (const s of tried) {
    got += s.got || 0;
    best += s.best || 0;
  }
  const usual = got / Math.max(1, best);
  for (const s of tried) s.v = 100 * clamp(((s.got || 0) + LEAN * usual) / ((s.best || 0) + LEAN));
}
/**
 * What one play of a simulation does to the skills. Only a first play counts. `nth` is how often it's been played, this time included, for
 * results that don't say `first`. Returns the change for every skill that had a number before.
 */
export function ratePlay(r: { id: string; skills: Record<string, Moments>; first?: boolean }, sc: any, nth: number): Record<string, number> {
  catchUp(r.id);
  if (!(r.first ?? nth === 1) || UNGRADED.has(r.id)) return {};
  const seen = Object.entries(r.skills).filter(([k, m]) => (HEART as readonly string[]).includes(k) && m.max > 0),
    was = seen.map(([k]) => skillNow(k));
  for (const [k, m] of seen) learn(k, m, sc);
  return Object.fromEntries(
    seen.flatMap(([k], i) => {
      const is = skillNow(k);
      return was[i] === null || is === null ? [] : [[k, is - was[i]!]];
    }),
  );
}

// ---------- Mind: drills ----------
/**
 * The drills behind each Mind skill, and how often guessing gets an answer right. Card drills have levels nobody has measured, so in those the
 * share of right answers counts, and the level only a little.
 */
interface About {
  skill: string;
  max: number;
  guess?: number;
  cards?: boolean;
}
const DRILLS: Record<string, About> = {
  matrices: { skill: 'reasoning', max: 14, guess: 1 / 6 },
  series: { skill: 'reasoning', max: 12 },
  relations: { skill: 'reasoning', max: 10, guess: 1 / 2 },
  deduce: { skill: 'reasoning', max: 6, guess: 0.2 },
  codebreaker: { skill: 'reasoning', max: 5 },
  nback: { skill: 'memory', max: 7 },
  spans: { skill: 'memory', max: 12 },
  palace: { skill: 'memory', max: 12, guess: 1 / 4 },
  names: { skill: 'memory', max: 10, guess: 1 / 4 },
  maths: { skill: 'number', max: 20 },
  line: { skill: 'number', max: 16, guess: 0.11 },
  problems: { skill: 'number', max: 8 },
  reading: { skill: 'language', max: 5, guess: 1 / 4, cards: true },
  vocab: { skill: 'language', max: 5, guess: 1 / 4, cards: true },
  argument: { skill: 'language', max: 5, guess: 1 / 4, cards: true },
  turn: { skill: 'space', max: 10, guess: 1 / 4 },
  fold: { skill: 'space', max: 8, guess: 1 / 4 },
  quick: { skill: 'speed', max: 12, guess: 1 / 16 },
  symbols: { skill: 'speed', max: 10 },
  ink: { skill: 'focus', max: 10, guess: 1 / 4 },
  hold: { skill: 'focus', max: 10 },
  switch: { skill: 'focus', max: 10, guess: 1 / 2 },
  bandit: { skill: 'judgment', max: 8, guess: 0.42, cards: true },
  tools: { skill: 'judgment', max: 5, guess: 1 / 4, cards: true },
  confidence: { skill: 'judgment', max: 5, guess: 0.37, cards: true },
};
/** Drills whose level isn't about single questions: how many symbols a minute, how fast you can stop, how close your bets are. */
const WHOLE = new Set(['symbols', 'hold', 'nback', 'codebreaker', 'bandit', 'confidence']);
/**
 * A round in the save: the share of right answers, the level it ended on, and (since the numbers were redone) where all the answers so far put you,
 * in this drill's own levels, and how far off that could easily be.
 */
interface Round {
  t: number;
  s: number;
  l: number;
  f?: number;
  e?: number;
}
const odds = (p: number) => Math.log(p / (1 - p)),
  share = (x: number) => 1 / (1 + Math.exp(-x));
/** How much one level is worth in the card drills. Nobody has measured it, so it's small. */
const CARD = 2.9;
/** How many levels it takes to go from knowing three out of four to knowing half of them, about. */
const slope = (d: About) => (d.cards ? CARD : 0.1 * d.max);
/** How many levels it takes to go from 0 to 100, about. */
const wide = (d: About) => (d.cards ? 4 * CARD : d.max - 1);
/** 0 to 100. In the card drills it's how many questions of middle difficulty you'd really know. */
const points = (d: About, at: number) => 100 * (d.cards ? share((at - 3) / CARD) : clamp((at - 1) / (d.max - 1)));
/** Before the first round. */
const start = (d: About): Fit => (d.cards ? { at: 3, sd: 3.2 } : { at: 0.45 * d.max, sd: 0.28 * d.max });
/** People change, so every round leaves this much room (as a part of the way from 0 to 100), and old rounds slowly count less. */
const CHANGE = 0.05;
const later = (d: About, p: Fit): Fit => ({ at: p.at, sd: Math.min(start(d).sd, Math.hypot(p.sd, CHANGE * wide(d))) });
/** Nobody gets so far down, or up, that they couldn't come back within a few rounds. */
const within = (d: About, p: Fit): Fit => ({
  at: d.cards ? clamp(p.at, 3 - 3.4 * CARD, 3 + 3.4 * CARD) : clamp(p.at, 1 - 0.15 * d.max, 1.15 * d.max),
  sd: p.sd,
});
/** Puts one more measurement together with what's known already. The surer one counts more. */
function both(known: Fit, m: Fit): Fit {
  const a = 1 / known.sd ** 2,
    b = 1 / m.sd ** 2;
  return { at: (known.at * a + m.at * b) / (a + b), sd: Math.sqrt(1 / (a + b)) };
}
/** Where somebody is in one drill, and how much of that comes from their own answers (0 to 1). The rest is still what's typical for an adult. */
interface Place extends Fit {
  own: number;
}
/** Goes through the rounds of a drill. Each one starts from what the ones before it said. */
function placeIn(d: About, whole: boolean, rounds: Round[]): Place {
  let p = start(d),
    typical = 1,
    from = Math.max(1, d.max * 0.18);
  for (const r of rounds) {
    const before = later(d, p),
      m = r.f !== undefined && r.e !== undefined ? null : roughly(d, whole, r, from);
    if (m) p = within(d, both(before, m));
    else if (r.f !== undefined && r.e !== undefined) p = { at: r.f, sd: r.e };
    if (p.sd < before.sd) typical *= (p.sd / before.sd) ** 2;
    from = r.l;
  }
  return { ...p, own: 1 - typical };
}
/** What a round says when its single answers aren't known: only the share of right ones, and the levels it started and ended on. */
function roughly(d: About, whole: boolean, r: Round, from: number): Fit | null {
  if (whole && !d.cards) return { at: r.l, sd: 0.1 * wide(d) };
  if (!d.cards && r.s > 0.9 && r.l < d.max - 0.5) return null; // nearly everything right only says "at least this far"
  const g = d.guess || 0,
    knew = clamp((r.s - g) / (0.97 - g), 0.05, 0.95);
  return { at: (from + r.l) / 2 + slope(d) * odds(knew), sd: d.cards ? 1.4 * CARD : 0.14 * wide(d) };
}
/**
 * What `finish()` in drills/core.ts adds to the round it saves: where you are now, going by every answer of this round and everything from before. The
 * level a round ends on isn't good enough. In the first few rounds it's still on its way up, and that would look like getting better.
 */
export function roundFit(id: string, items?: { lvl: number; ok: number | boolean }[]): { f: number; e: number } | null {
  const d = DRILLS[id];
  if (!d || WHOLE.has(id) || !items || items.length < 2) return null;
  const { at, sd } = later(d, placeIn(d, false, (S.drills[id]?.hist || []) as Round[]));
  const now = new Belief(
    // `open` makes up for the ends of the scale that Belief leaves out
    { mid: at, spread: sd, slope: slope(d), zero: 1, full: d.max, open: 1.22 },
    items.map(i => ({ hard: i.lvl, guess: d.guess || 0, got: +i.ok })),
  ).fit;
  const p = within(d, now);
  return { f: +p.at.toFixed(2), e: +p.sd.toFixed(2) };
}
type Rounds = Record<string, Round[]>;
const allRounds = (): Rounds => Object.fromEntries(Object.entries(S.drills).map(([id, r]) => [id, r.hist as Round[]]));
/** A Mind skill is the average of the drills behind it. One you've played a lot counts more than one you've only tried. */
function mindSkill(k: string, all = allRounds()) {
  let sum = 0,
    weights = 0,
    own = 0,
    n = 0;
  for (const [id, d] of Object.entries(DRILLS)) {
    const rounds = all[id] || [];
    if (d.skill !== k || !rounds.length) continue;
    // A few answers don't say much, so the estimate still leans toward what's typical. We know by how much, so that's taken out again. Otherwise
    // everybody's first numbers would be too close to the middle, and then drift to where they belong.
    const p = placeIn(d, WHOLE.has(id), rounds),
      typical = start(d).at,
      at = within(d, { at: typical + (p.at - typical) / Math.max(OWN, p.own), sd: 0 }).at,
      sure = 1 / ((100 * p.sd) / wide(d) + 10) ** 2;
    sum += sure * points(d, at);
    weights += sure;
    own = Math.max(own, p.own);
    n += rounds.length;
  }
  if (n) Object.assign(skill(k), { v: sum / weights, own, n });
}
/**
 * Called after every drill, once its round is in the save. Heart drills don't move a Heart skill: that number only comes from simulations.
 * Returns the change.
 */
export function rate(k: string, _acc?: number, _hard?: number, _weight?: number): number {
  catchUp();
  if (!(MIND as readonly string[]).includes(k)) return 0;
  const was = skillNow(k);
  mindSkill(k);
  const is = skillNow(k);
  return was !== null && is !== null ? is - was : 0;
}

// ---------- saves from before ----------
const WAY = 2;
/**
 * Older saves have skills that went up by themselves. Everything needed to work them out again is still there (every first play and every round), so
 * this does the whole history over, in order, and corrects the day-by-day line too. It happens once per save. `just` is a simulation that was
 * finished a moment ago: it's in the save already, but it's about to be counted by itself.
 */
function catchUp(just?: string) {
  const s = S as any;
  if (s.way === WAY) return;
  s.way = WAY;
  for (const k of [...HEART, ...MIND]) S.skill[k] = { v: 40, n: 0 };
  const events: { t: number; go: () => void }[] = [],
    rounds: Rounds = {};
  for (const [id, rec] of Object.entries(S.scenes)) {
    const p = rec.plays[0],
      sc = sceneBy(id);
    if (!p || !sc || UNGRADED.has(id) || (id === just && rec.plays.length === 1)) continue;
    // The save only has one score for the whole simulation, so every skill in it gets that same share. Guessing used to get 51%.
    const share = clamp((p.score - 0.51) / 0.49, -1, 1);
    events.push({
      t: p.t,
      go: () => {
        for (const [k, m] of Object.entries(roughPoints(sc)))
          if ((HEART as readonly string[]).includes(k)) {
            const x = shareOf(sc, k);
            learn(k, { max: m, got: m * (x.luck + share * (x.best - x.luck)) }, sc);
          }
      },
    });
  }
  for (const [id, L] of Object.entries(allRounds()))
    if (DRILLS[id])
      for (const r of L)
        events.push({
          t: r.t,
          go: () => {
            (rounds[id] ||= []).push(r);
            mindSkill(DRILLS[id].skill, rounds);
          },
        });
  events.sort((a, b) => a.t - b.t);
  const log = S.log.slice().sort((a, b) => (a.d < b.d ? -1 : 1));
  let i = 0;
  for (const e of log) {
    while (i < events.length && dkey(new Date(events[i].t)) <= e.d) events[i++].go();
    (e as any).h = tidy(heartScore());
    (e as any).m = tidy(mindScore());
  }
  while (i < events.length) events[i++].go();
}
/** One decimal is plenty. */
export const tidy = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);
/** About how many points a run through a simulation has for each skill. Nobody takes every branch, so it's a part of what's there. */
function roughPoints(sc: any): Record<string, number> {
  const all: Record<string, number> = {};
  for (const k of sc.skills || []) all[k] = 5;
  return all;
}
