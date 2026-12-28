/**
 * How the numbers are worked out: which level fits a set of answers best, how sure that is, and when a change is more than luck.
 *
 * Nothing in here knows about the screen or the save, so `scripts/scores.mjs` can run exactly this code with thousands of made-up players.
 */

/** One answer. */
export type Answer =
  /**
   * Right or wrong: how hard the question was, how often guessing gets it right, and whether they did (1 or 0, or something in between when an
   * answer is half right).
   */
  | { hard: number; guess: number; got: number }
  /** Picked one of several replies: what each of them is worth, which one they took, and whether they were asked for the worst one. */
  | { worth: number[]; took: number; worst?: boolean };

/** What we assume about a kind of question before anybody has answered one. All of it is in the same units as `hard`. */
export interface Model {
  /** A typical adult, and how far people spread around that. */
  mid: number;
  spread: number;
  /** How fast somebody goes from "almost never" to "almost always" as questions get easier. Bigger means slower. 0: this kind has no levels. */
  slope: number;
  /** Which level is 0 on the screen (clicking at random) and which one is 100 (every single answer right). */
  zero: number;
  full: number;
  /** Before the first answer almost anything is possible: this many times as far apart as people really are. */
  open: number;
}

/** Where somebody is, and how far off that could easily be (one standard deviation). */
export interface Fit {
  at: number;
  sd: number;
}

const curve = (x: number) => 1 / (1 + Math.exp(-x));
/** Even the best player slips now and then. Without this, one careless click would sink a strong player. */
const SLIP = 0.03;

/** How much one question tells you about somebody at this level. Too easy or too hard tells you little. */
export function tells(at: number, hard: number, guess: number, slope: number): number {
  const c = curve((at - hard) / slope),
    p = guess + (1 - SLIP - guess) * c,
    steep = ((1 - SLIP - guess) * c * (1 - c)) / slope;
  return (steep * steep) / (p * (1 - p));
}

/** How likely somebody at level `at` is to give this answer (as a logarithm). */
function likely(at: number, a: Answer, slope: number): number {
  if ('hard' in a) {
    const p = a.guess + (1 - SLIP - a.guess) * curve((at - a.hard) / slope);
    return a.got >= 1 ? Math.log(p) : a.got <= 0 ? Math.log(1 - p) : a.got * Math.log(p) + (1 - a.got) * Math.log(1 - p);
  }
  // For replies, the level is how clearly they see which ones are worth more. At the bottom every reply looks the same, at the top the best one
  // always wins.
  const clear = Math.exp(at) * (a.worst ? -1 : 1),
    took = a.worth[a.took];
  let sum = 0;
  for (const w of a.worth) sum += Math.exp(clear * (w - took));
  return -Math.log(sum);
}

const STEPS = 64;
/** A level that's a trillion times less likely than the best one doesn't come back, so it isn't looked at anymore. */
const GONE = -Infinity;
/**
 * Some people are steady: they get everything up to their level and nothing above it. Others miss easy ones and then get a hard one. We don't know
 * which kind this is, so all of these are possible, each with a different slope. A shaky set of answers ends up with a wider "how sure".
 */
const STEADY = [
  [0.6, 0.2],
  [1, 0.4],
  [1.6, 0.3],
  [2.4, 0.1],
];
/**
 * The level that fits all the answers best, not the level somebody happened to end on. It keeps a list of possible levels, asks how likely each
 * answer would be at every one of them, and takes the average, weighted by that.
 */
export class Belief {
  private at: Float64Array;
  private slope: Float64Array;
  private log: Float64Array;
  private known: Fit | null = null;
  constructor(
    public model: Model,
    answers: Answer[] = [],
  ) {
    const { mid, spread, open, slope } = model,
      wide = open * spread,
      reach = 1.75 * wide,
      kinds = slope ? STEADY : [[1, 1]],
      n = kinds.length * (STEPS + 1);
    this.at = new Float64Array(n);
    this.slope = new Float64Array(n);
    this.log = new Float64Array(n);
    kinds.forEach(([k, share], row) => {
      for (let i = 0; i <= STEPS; i++) {
        const at = mid - reach + (2 * reach * i) / STEPS,
          j = row * (STEPS + 1) + i;
        this.at[j] = at;
        this.slope[j] = slope * k;
        this.log[j] = Math.log(share) - (at - mid) ** 2 / (2 * wide * wide);
      }
    });
    answers.forEach(a => this.add(a));
  }
  add(a: Answer) {
    this.known = null;
    for (let i = 0; i < this.at.length; i++) if (this.log[i] !== GONE) this.log[i] += likely(this.at[i], a, this.slope[i]);
  }
  get fit(): Fit {
    if (this.known) return this.known;
    let top = -Infinity,
      sum = 0,
      one = 0,
      two = 0;
    for (const l of this.log) if (l > top) top = l;
    for (let i = 0; i < this.at.length; i++) {
      const gap = this.log[i] - top;
      if (gap < -30) {
        this.log[i] = GONE;
        continue;
      }
      const w = Math.exp(gap),
        at = this.at[i];
      sum += w;
      one += w * at;
      two += w * at * at;
    }
    const at = one / sum;
    return (this.known = { at, sd: Math.sqrt(Math.max(1e-9, two / sum - at * at)) });
  }
}

/** One number on the results, 0 to 100, and how far off it could easily be. */
export interface Score {
  v: number;
  sd: number;
}
export const score = (f: Fit, m: Model): Score => ({
  v: Math.min(100, Math.max(0, (100 * (f.at - m.zero)) / (m.full - m.zero))),
  sd: (100 * f.sd) / (m.full - m.zero),
});

// ---------- is it a real change? ----------

export type Verdict = 'up' | 'down' | 'same';
/** What to say about one line of a retake. Anything between `low` and `high` could just be luck. */
export interface Change {
  then: Score;
  now: Score;
  low: number;
  high: number;
  verdict: Verdict;
}

/**
 * How big a change has to be, compared with luck. Somebody who didn't change at all should see "better" or "lower" anywhere on the page less than
 * once in twenty retakes, so every single line has to clear a higher bar than usual. The average of a group is the surest number, so it gets the
 * lowest one (every group brings its own `up`). A part inside a group that moved needs less than a part that moved all by itself. And it takes more
 * to say "lower" than "better", because hearing that by mistake does more harm.
 */
export const BAR = { down: 2.3, inside: 1.5, alone: 2.8 };
/** Parts that belong together, and how far above luck their average has to be before it counts as better. */
export interface Group {
  ids: string[];
  up: number;
}
/** The second time is a little easier because you know what's coming, and the third time a little more. Nobody gets credit for that many points. */
export const KNOWING = { first: 2, later: 1 };

/** The average of a few parts. It's surer than any one of them, because their luck mostly cancels out. */
export const average = (s: Score[]): Score => ({
  v: s.reduce((a, x) => a + x.v, 0) / s.length,
  sd: Math.sqrt(s.reduce((a, x) => a + x.sd * x.sd, 0)) / s.length,
});

function change(then: Score, now: Score, up: number, down: number, known: number): Change {
  const luck = Math.hypot(then.sd, now.sd),
    low = then.v - down * luck,
    high = then.v + known + up * luck;
  return { then, now, low, high, verdict: now.v >= high ? 'up' : now.v <= low ? 'down' : 'same' };
}

/** What to say about a retake. `first` is true when the older test was the first one ever. */
export function compare(
  then: Record<string, Score>,
  now: Record<string, Score>,
  groups: Group[],
  first: boolean,
): { parts: Record<string, Change>; groups: (Change | null)[] } {
  const known = first ? KNOWING.first : KNOWING.later,
    parts: Record<string, Change> = {};
  const all = groups.map(({ ids, up }) => {
    const both = ids.filter(id => then[id] && now[id]);
    if (!both.length) return null;
    const whole = change(average(both.map(id => then[id])), average(both.map(id => now[id])), up, BAR.down, known),
      moved = both.length > 1 ? whole.verdict : 'same';
    for (const id of both)
      parts[id] = change(then[id], now[id], moved === 'up' ? BAR.inside : BAR.alone, moved === 'down' ? BAR.inside : BAR.alone, known);
    return both.length > 1 ? whole : null;
  });
  return { parts, groups: all };
}
