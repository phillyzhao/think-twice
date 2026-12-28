/** The questions somebody wrote (content/packs), and which one comes next. */
import { content } from '../core/assets';
import { shuffle } from '../core/dom';
import { S } from '../core/state';
import type { Ctx } from './core';

/**
 * One answer. `s` is 0 to 3 in the packs where several answers are fine, `ok` marks the right one in the others. `x` is
 * a note about this answer alone.
 */
export interface Answer {
  t: string;
  s?: number;
  ok?: boolean;
  x?: string;
}
export interface Question {
  q: string;
  x: string;
  o: Answer[];
}
export interface Card {
  id: string;
  lv: number;
  tag: string;
  title?: string;
  test?: boolean;
  text: string[];
  q: Question[];
}

/** How many other visits have to pass before something that went badly comes back. */
const VISITS = 2;
/** The most a round may be made of things you've seen before. */
const OLD = 0.4;

export const pack = (name: string) => (content.packs[name] || []) as Card[];
/** The questions the baseline test keeps for itself never show up anywhere else. */
export const open = (name: string) => pack(name).filter(x => !x.test);
const failed = (id: string) => S.cards[id]?.iv === 0;

/**
 * Deals one card at a time: what's due comes first (what went wrong before what went right), then new ones, as close as
 * possible to the level you're on right now.
 * In the baseline test it only deals questions that are set aside for the test, the ones you haven't had in a test yet
 * first.
 */
export class Deck {
  private due: Card[] = [];
  private used = new Set<string>();
  private all: Card[];
  private at: number[];
  constructor(
    private c: Ctx,
    name: string,
    private pre: string,
    private n: number,
  ) {
    const set = pack(name).filter(x => x.test);
    this.all = !c.test ? open(name) : set.length >= n ? set : [...set, ...open(name)];
    this.at = [];
    if (c.test) return;
    const now = Date.now(),
      old = this.all
        .filter(x => S.cards[pre + x.id]?.due <= now)
        .sort(
          (a, b) => +!failed(pre + a.id) - +!failed(pre + b.id) || S.cards[pre + a.id].due - S.cards[pre + b.id].due,
        );
    // Drills with one long page: only a page that went badly comes back, and not right away.
    if (n === 1) {
      const since = (x: Card) => c.rec.hist.filter(h => h.t > S.cards[pre + x.id].due - 9 * 6e4).length;
      this.due = old.filter(x => failed(pre + x.id) && since(x) >= VISITS).slice(0, 1);
      return;
    }
    this.due = shuffle(old.slice(0, Math.ceil(n * OLD)));
    const spread = shuffle([...Array(n).keys()]).slice(0, this.due.length);
    this.at = spread;
  }
  /** Test questions remember when they were asked, so the next test starts with others. */
  private get asked(): Record<string, number> {
    return ((S as any).asked ||= {});
  }
  next(): Card {
    const i = this.used.size;
    let x: Card | undefined;
    if (this.due.length && (this.n === 1 || this.at.includes(i))) x = this.due.shift();
    if (!x) {
      const left = this.all.filter(y => !this.used.has(y.id) && !this.due.includes(y)),
        key = (y: Card) => this.pre + y.id;
      const seen = (y: Card) => (this.c.test ? this.asked[key(y)] || 0 : S.cards[key(y)] ? 1 : 0);
      const near = (y: Card) => Math.abs(y.lv - this.c.lvl);
      const pool = left.length ? left : this.all;
      const first = Math.min(...pool.map(seen));
      const fresh = pool.filter(y => seen(y) === first || (!this.c.test && !seen(y)));
      x = shuffle(fresh).sort((a, b) => near(a) - near(b))[0];
    }
    this.used.add(x.id);
    if (this.c.test) this.asked[this.pre + x.id] = Date.now();
    return x;
  }
}
/** The best answer to a question, whichever way it's marked. */
export const best = (o: Answer[]) =>
  o[0].s !== undefined ? o.reduce((b, y, i) => (y.s! > o[b].s! ? i : b), 0) : o.findIndex(y => y.ok);
/** How good an answer is, from 0 to 1. */
export const worth = (a: Answer) => (a.s !== undefined ? a.s / 3 : a.ok ? 1 : 0);
