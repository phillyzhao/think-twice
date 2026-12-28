/**
 * The parts of the baseline test: what each one asks, how hard its questions can get, and when it has heard enough.
 *
 * The `model` numbers are an educated guess (from the reviewer's made-up players in .work/review/science), because nobody has collected real answers
 * yet. They only decide which question comes next and how the 0 to 100 is stretched. Once a few dozen real tests exist, redo them with those.
 */
import { Answer, Belief, Fit, Group, Model, Score, score, tells } from '../core/measure';

export interface Part {
  id: string;
  /** Its name everywhere. These names are only used for the test, so they never clash with a skill or a drill that has its own number. */
  name: string;
  line: string;
  /** The drills that practice the same thing. Empty: the program never touches it, so it shows whether anything carries over. */
  drills: string[];
  model: Model;
  /**
   * How hard the questions can be, and how often guessing gets one right. The part with the replies has no levels: nobody has measured which ones
   * are hard.
   */
  levels: number[];
  guess: number;
  /** At least this many questions, at most that many, and never longer than this (seconds, warm-up included). */
  min: number;
  max: number;
  secs: number;
  /** Heard enough once the number is this sure (in points). */
  sure: number;
}

const range = (from: number, to: number, step = 1) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

export const PARTS: Part[] = [
  {
    id: 'face',
    name: 'Reading faces',
    line: 'What was that look?',
    drills: ['faces'],
    model: { mid: 3.2, spread: 1, slope: 0.75, zero: -1.5, full: 9, open: 4 },
    levels: range(1, 7, 0.5),
    guess: 1 / 4,
    min: 14,
    max: 22,
    secs: 125,
    sure: 5.3,
  },
  {
    id: 'next',
    name: 'Next number',
    line: 'What comes next in the row?',
    drills: ['series'],
    model: { mid: 8, spread: 2.6, slope: 1.3, zero: -4.5, full: 20, open: 4 },
    levels: range(1, 12),
    guess: 0,
    min: 7,
    max: 11,
    secs: 190,
    sure: 4.7,
  },
  {
    id: 'say',
    name: 'What you\u2019d say',
    line: 'What helps, what hurts, and what they really mean',
    drills: ['cues', 'under'],
    model: { mid: 0, spread: 0.4, slope: 0, zero: -3.95, full: 3.5, open: 10.5 },
    levels: [],
    guess: 0,
    min: 20,
    max: 20,
    secs: 350,
    sure: 0,
  },
  {
    id: 'lights',
    name: 'Lights in order',
    line: 'Do it back in the same order',
    drills: ['spans'],
    model: { mid: 6, spread: 1.1, slope: 0.5, zero: 0.8, full: 11.5, open: 4 },
    levels: range(3, 9),
    guess: 0,
    min: 6,
    max: 9,
    secs: 90,
    sure: 4,
  },
  {
    id: 'scales',
    name: 'What balances',
    line: 'Work out what weighs the same',
    drills: [],
    model: { mid: 4, spread: 1.4, slope: 1, zero: -2.5, full: 11.3, open: 4 },
    levels: range(1, 8),
    guess: 1 / 4,
    min: 9,
    max: 13,
    secs: 190,
    sure: 6,
  },
  {
    id: 'seat',
    name: 'From the other side',
    line: 'What do they see from over there?',
    drills: [],
    model: { mid: 4, spread: 1.4, slope: 1, zero: -2.5, full: 11.3, open: 4 },
    levels: range(1, 8),
    guess: 1 / 4,
    min: 10,
    max: 16,
    secs: 120,
    sure: 5.5,
  },
];
/** What they really mean: how much more the right one is worth than a wrong one, next to replies that are worth 0 to 3. */
export const NEED = 2.4;
/** A question somebody wrote, as far as dealing it matters. */
export interface Card {
  id: string;
  tag: string;
  test?: boolean;
}
/**
 * The next question for the test, always one the player hasn't seen: first the ones set aside for the test, then ones no drill has dealt yet.
 * When all
 * of those are gone, the one from the longest ago that was only ever in a test (nobody was told the answer to those). Among equals, the kind that has
 * come up the least today.
 */
export function nextCard<T extends Card>(all: T[], used: T[], asked: (c: T) => number | undefined, dealt: (c: T) => boolean, luck = Math.random): T {
  const order = (c: T) => (dealt(c) ? 4e15 : asked(c) || (c.test ? 0 : 1)),
    often: Record<string, number> = {};
  for (const c of used) often[c.tag] = (often[c.tag] || 0) + 1;
  let best = all[0],
    first = Infinity,
    few = Infinity,
    chance = Infinity;
  for (const c of all) {
    const o = order(c);
    if (o > first || used.includes(c)) continue;
    const n = often[c.tag] || 0,
      l = luck();
    if (o < first || n < few || (n === few && l < chance)) {
      best = c;
      first = o;
      few = n;
      chance = l;
    }
  }
  return best;
}
export const partOf = (id: string) => PARTS.find(p => p.id === id)!;
/** Two groups: what the program practices, and what it never does. */
export const TRAINED = PARTS.filter(p => p.drills.length).map(p => p.id),
  NEVER = PARTS.filter(p => !p.drills.length).map(p => p.id);
/** Getting better at something you never practiced is a much bigger claim, and there are only two parts behind it, so it takes more. */
export const GROUPS: Group[] = [
  { ids: TRAINED, up: 1.5 },
  { ids: NEVER, up: 2.1 },
];
/** The longest the whole test can take, in minutes. */
export const LONGEST = PARTS.reduce((a, p) => a + p.secs, 0) / 60;

/** One go at one part. It decides how hard the next question is, and when to stop. The screen (or a made-up player) does the rest. */
export class Run {
  asked = 0;
  private belief: Belief;
  private from: number;
  /** `start` is where the last test ended. Somebody new starts a little below the middle. */
  constructor(
    public part: Part,
    start?: number,
  ) {
    const { mid, spread } = part.model;
    this.belief = new Belief(part.model);
    this.from = start ?? mid - 0.8 * spread;
  }
  /** Where they seem to be right now. The first few questions lean on where the last test ended. */
  private get now(): number {
    const n = this.asked,
      at = this.belief.fit.at;
    return n >= 4 ? at : (at * n + this.from * (4 - n)) / 4;
  }
  /** The level to ask next: the one that tells us the most about somebody who's there. A little luck keeps two tests from being the same. */
  level(luck = Math.random): number {
    const { levels, guess, model } = this.part,
      at = this.now - (this.asked ? 0 : model.slope);
    let best = levels[0],
      top = -1;
    for (const l of levels) {
      const t = tells(at, l, guess, model.slope) * (0.94 + 0.06 * luck());
      if (t > top) {
        top = t;
        best = l;
      }
    }
    return best;
  }
  /** One question answered. A question can have more than one answer in it: the best reply and the worst one. */
  add(...answers: Answer[]) {
    this.asked++;
    answers.forEach(a => this.belief.add(a));
  }
  /** Heard enough? `secs` is how long this part has been going. */
  done(secs: number): boolean {
    const { min, max, sure } = this.part,
      n = this.asked;
    return n >= max || (n > 0 && secs >= this.part.secs) || (n >= min && this.score.sd <= sure);
  }
  get fit(): Fit {
    return this.belief.fit;
  }
  get score(): Score {
    return score(this.fit, this.part.model);
  }
}
