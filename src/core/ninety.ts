/**
 * Lays out ninety days. It knows nothing about the screen or the save: cards go in, a list for every day comes out.
 *
 * What has to be true (see `rules()`): everything is played once, no day is empty, stories are told in order with a few
 * days between the parts, nothing heavy comes in the first two weeks, and no week has two versions of the same person's
 * life in it (Dad dead on Wednesday and calling on Saturday).
 *
 * What it tries for: what the player picked comes first, easier before harder, days of about the same length, one
 * simulation a week that doesn't fit the week's theme, so the theme doesn't give the answer away, and what a script
 * looks back at has been played by then.
 *
 * How: every wish and every rule has a price. It makes a sensible first guess, then swaps and moves cards for a while,
 * keeping what makes the whole thing cheaper, and in the end it goes over what's still wrong one by one. Same input,
 * same plan.
 */
import { rng } from './dom';

/** Everything the planner needs to know about one simulation. */
export interface Card {
  id: string;
  min: number;
  level: number;
  quick: boolean;
  /** Who it's with: partner, kids, family, friends, work, strangers, self. */
  group: string;
  /** Themes it belongs to. */
  fits: string[];
  /** Whose life it shows, and which version of it. The usual one is ''. */
  lives: Record<string, string>;
  /**
   * The same for things that are only better kept apart, like being single in one and living with somebody in the
   * other.
   */
  soft?: Record<string, string>;
  /** Regulars who are in it, so the same person doesn't turn up twice in a day. */
  cast: string[];
  story?: { name: string; part: number };
  /**
   * Others that should have been played by then, and how much it matters. It mentions them, or things are still the old
   * way in them.
   */
  wants?: [string, number][];
  /** The day it was written for, or 0 for new ones. */
  home: number;
  /** About something the player picked. */
  mine: boolean;
  /** Practice for later: about a partner or kids the player doesn't have. */
  last: boolean;
}

export const DAYS = 90;
export const WEEKS_LONG = 13;
export const weekOfDay = (d: number) => Math.min(WEEKS_LONG - 1, Math.floor((d - 1) / 7));
/** Every seventh day has nothing new. */
export const restDay = (d: number) => d % 7 === 0 && d < DAYS;
/** Nothing heavy before this day. */
export const HEAVY_FROM = 15;
/**
 * Days between two parts of a story: never fewer than `min`, `like` or more if it can be, and not many more than `max`.
 */
export const GAP = { min: 2, like: 3, max: 9 };
/** The price of breaking a rule. */
const BROKEN = 1000;
/** From this price on, an order between two simulations is a rule and not only a wish. */
const MUST = 500;

/** Do these two show different versions of the same person's life? Two parts of one story never do. */
export function twoLives(a: Card, b: Card): boolean {
  return !(a.story && b.story && a.story.name === b.story.name) && differ(a.lives, b.lives);
}
function differ(a: Record<string, string> = {}, b: Record<string, string> = {}): boolean {
  for (const k in a) if (k in b && a[k] !== b[k]) return true;
  return false;
}

export class Board {
  n: number;
  /** Which day each card is on. 0 means it isn't on the calendar. */
  day: Int16Array;
  on: number[][] = Array.from({ length: DAYS + 1 }, () => []);
  /** Cards that can't be moved: days that are over. */
  fixed: Uint8Array;
  /** Minutes of simulations a day should have. */
  target = 12;
  /** Days with something long on them already, like the baseline test. They get about half. */
  light = new Set<number>();
  /** Days that are being filled. */
  open: number[] = [];
  /** The price of breaking a rule. It goes up when that's still cheaper than doing it right. */
  broken = BROKEN;

  // The cards again, as plain numbers, because these get looked at millions of times.
  private min: Float32Array;
  private level: Uint8Array;
  private quick: Uint8Array;
  private group: Uint8Array;
  private cast: Int32Array;
  /**
   * Cards are only compared with their own kind: picked ones with picked ones, practice for later with practice for
   * later.
   */
  private kind: Uint8Array;
  private home: Int16Array;
  private groups: Int16Array[];
  /** 1: two versions of somebody's life, so never in the same week. 2: better kept apart. */
  private clash: Uint8Array;
  private off: Uint8Array;
  private before: Int16Array;
  private after: Int16Array;
  /**
   * For each card, three numbers for everyone it has an order with: who, whether they come earlier (-1) or later (1),
   * and what the wrong order costs.
   */
  private order: Int16Array[];
  /**
   * People with several versions of their life, like you and Remy, one bit each. Who's in a card the way they usually
   * are, and who isn't.
   */
  private usual: Uint8Array;
  private strange: Uint8Array;
  /** The week a card has to stay in, because of who's in it, or -1. */
  private lock: Int8Array;
  private pile = new Int16Array(400);

  constructor(
    public cards: Card[],
    public themes: string[][],
    public picks = false,
  ) {
    const n = (this.n = cards.length);
    const names = (f: (c: Card) => string[]) => [...new Set(cards.flatMap(f))];
    const groups = names(c => [c.group]),
      people = names(c => c.cast);
    this.day = new Int16Array(n);
    this.fixed = new Uint8Array(n);
    this.min = Float32Array.from(cards, c => c.min);
    this.level = Uint8Array.from(cards, c => c.level);
    this.quick = Uint8Array.from(cards, c => +c.quick);
    this.group = Uint8Array.from(cards, c => groups.indexOf(c.group));
    this.cast = Int32Array.from(cards, c => c.cast.reduce((a, p) => a | (1 << (people.indexOf(p) % 31)), 0));
    this.kind = Uint8Array.from(cards, c => (c.last ? 2 : c.mine ? 1 : 0));
    this.home = Int16Array.from(cards, c => c.home);
    this.lock = new Int8Array(n).fill(-1);
    // Stories go in their own order, so they aren't part of "easier before harder".
    const others = (c: Card) =>
      cards.map((_, j) => j).filter(j => cards[j].group === c.group && !cards[j].story && cards[j].level !== c.level);
    this.groups = cards.map(c => Int16Array.from(others(c)));
    this.clash = new Uint8Array(n * n);
    cards.forEach((a, i) =>
      cards.forEach((b, j) => {
        if (i !== j) this.clash[i * n + j] = twoLives(a, b) ? 1 : differ(a.soft, b.soft) ? 2 : 0;
      }),
    );
    this.off = new Uint8Array(n * WEEKS_LONG);
    this.markThemes();

    this.before = new Int16Array(n).fill(-1);
    this.after = new Int16Array(n).fill(-1);
    for (const parts of this.stories()) {
      for (let k = 1; k < parts.length; k++) {
        this.before[parts[k]] = parts[k - 1];
        this.after[parts[k - 1]] = parts[k];
      }
    }

    const at = new Map(cards.map((c, i) => [c.id, i])),
      order: number[][] = cards.map(() => []);
    cards.forEach((c, i) => {
      for (const [id, price] of c.wants || []) {
        const j = at.get(id);
        // Practice for later comes last, so nothing that isn't can wait for it.
        if (j === undefined || j === i || (cards[j].last && !c.last)) continue;
        order[i].push(j, -1, price);
        order[j].push(i, 1, price);
      }
    });
    this.order = order.map(L => Int16Array.from(L));

    const other: Record<string, Set<string>> = {};
    for (const c of cards) for (const p in c.lives) if (c.lives[p]) (other[p] ||= new Set()).add(c.lives[p]);
    const busy = Object.keys(other)
      .filter(p => other[p].size > 2 && cards.filter(c => c.lives[p] === '').length > 12)
      .slice(0, 8);
    const bits = (c: Card, usual: boolean) =>
      busy.reduce((a, p, k) => a | (p in c.lives && (c.lives[p] === '') === usual ? 1 << k : 0), 0);
    this.usual = Uint8Array.from(cards, c => bits(c, true));
    this.strange = Uint8Array.from(cards, c => bits(c, false));
  }

  private markThemes() {
    for (let i = 0; i < this.n; i++)
      for (let w = 0; w < WEEKS_LONG; w++) this.off[i * WEEKS_LONG + w] = this.fitsWeek(this.cards[i], w) ? 0 : 1;
  }
  /** Every story, as lists of cards in order. */
  private stories(): number[][] {
    const by: Record<string, number[]> = {};
    this.cards.forEach((c, i) => {
      if (c.story) (by[c.story.name] ||= []).push(i);
    });
    return Object.values(by).map(L => L.sort((a, b) => this.cards[a].story!.part - this.cards[b].story!.part));
  }
  fitsWeek(c: Card, w: number) {
    const t = this.themes[w];
    return !t || t.includes('all') || t.some(k => c.fits.includes(k));
  }
  put(i: number, d: number) {
    const o = this.day[i];
    if (o) this.on[o].splice(this.on[o].indexOf(i), 1);
    this.day[i] = d;
    if (d) this.on[d].push(i);
  }
  minutes(d: number) {
    let m = 0;
    for (const i of this.on[d]) m += this.min[i];
    return m;
  }
  weekCards(w: number): number[] {
    const L: number[] = [];
    for (let d = w * 7 + 1; d < w * 7 + 7 && d < DAYS; d++) L.push(...this.on[d]);
    return L;
  }

  // ---------- prices ----------
  /** One day: its length, not too much that's heavy, and not twice about the same thing or with the same person. */
  private costDay(d: number): number {
    if (restDay(d) || d === DAYS) return 0;
    const L = this.on[d],
      k = L.length;
    if (!k) return 1500;
    let m = 0,
      heavy = 0,
      quick = 0,
      c = 0;
    for (let a = 0; a < k; a++) {
      const x = L[a];
      m += this.min[x];
      if (this.level[x] > 2) heavy++;
      quick += this.quick[x];
      for (let b = a + 1; b < k; b++) {
        if (this.group[x] === this.group[L[b]]) c += 5;
        if (this.cast[x] & this.cast[L[b]]) c += 12;
      }
    }
    const over = m - (this.light.has(d) ? this.target * 0.45 : this.target);
    c += over * over * 3;
    if (over > 4) c += (over - 4) * 80 + (over > 6 ? (over - 6) * 320 : 0);
    if (heavy > 1) c += 350 * (heavy - 1);
    if (quick > 1) c += 45 * (quick - 1);
    if (k - quick > 3) c += 400;
    return c;
  }
  /**
   * One week: one version of everybody, exactly one card that doesn't fit the theme, and not everything heavy at once.
   */
  private costWeek(w: number): number {
    const from = w * 7 + 1,
      to = Math.min(DAYS - 1, from + 5),
      n = this.n,
      L = this.pile;
    let off = 0,
      heavy = 0,
      c = 0,
      k = 0;
    for (let d = from; d <= to; d++) {
      const D = this.on[d];
      for (let q = 0; q < D.length; q++) {
        const i = D[q];
        L[k++] = i;
        off += this.off[i * WEEKS_LONG + w];
        if (this.level[i] > 2) heavy++;
      }
    }
    for (let a = 0; a < k; a++)
      for (let b = a + 1, row = L[a] * n; b < k; b++) {
        const v = this.clash[row + L[b]];
        if (v) c += v === 1 ? this.broken : 22;
      }
    if (k && w < WEEKS_LONG - 1) c += off === 0 ? 200 : off > 1 ? 200 * (off - 1) + 110 * (off - 1) * (off - 1) : 0;
    if (heavy > 5) c += 60 * (heavy - 5);
    return c;
  }
  /**
   * The end of one week and the start of the next. Not a rule, but it's odd if somebody is dead on Saturday and calls
   * on Monday.
   */
  private costEdge(w: number): number {
    if (w < 0 || w > WEEKS_LONG - 2) return 0;
    let c = 0;
    for (let d = w * 7 + 5; d < w * 7 + 7; d++)
      for (const i of this.on[d]) {
        for (let e = w * 7 + 8; e < w * 7 + 10; e++)
          for (const j of this.on[e]) if (this.clash[i * this.n + j] === 1) c += 140;
      }
    return c;
  }
  /**
   * One card: picked ones early, practice for later late, the rest near the day it was written for, and easier before
   * harder with the same people.
   */
  private costCard(i: number): number {
    const d = this.day[i],
      lv = this.level[i],
      kind = this.kind[i];
    if (!d) return 0;
    let c = 0;
    if (lv > 2 && d < HEAVY_FROM) c += this.broken;
    if (lv === 2 && d < 8) c += d < 4 ? 60 : 25;
    if (kind === 2)
      c += (DAYS - d) * 7 + (d < HEAVY_FROM ? 400 : 0); // the first two weeks are for what's true now
    else {
      if (kind === 1) c += d * 3.2;
      if (this.home[i]) c += Math.abs(d - this.home[i]) * (this.picks ? 0.05 : 0.9);
    }
    if (this.before[i] < 0 && this.after[i] < 0) {
      const G = this.groups[i];
      for (let q = 0; q < G.length; q++) {
        const j = G[q],
          e = this.day[j];
        if (!e || this.kind[j] !== kind) continue;
        const late = this.level[j] < lv ? e - d : d - e;
        if (late > 6) c += 9 + late * 0.5;
      }
    }
    c += this.costOrder(i, 0);
    return c + this.costStory(this.before[i], i) + this.costStory(i, this.after[i]);
  }
  /**
   * What it costs that others should have been played before this one, or after it, and aren't. Only looks at those
   * that matter more than `least`.
   */
  private costOrder(i: number, least: number): number {
    const K = this.order[i],
      d = this.day[i];
    let c = 0;
    for (let q = 0; q < K.length; q += 3) {
      const e = this.day[K[q]];
      if (e && K[q + 2] > least && (e - d) * K[q + 1] <= 0) c += K[q + 2] < MUST ? K[q + 2] : this.broken * 0.9;
    }
    return c;
  }
  private costStory(a: number, b: number): number {
    if (a < 0 || b < 0) return 0;
    const p = this.day[a],
      q = this.day[b];
    return p && q ? this.gapCost(q - p) : 0;
  }
  /** So many days between two parts of a story. */
  private gapCost(g: number): number {
    if (g < GAP.min) return this.broken * 1.5 + (GAP.min - g) * 12;
    return g < GAP.like ? 40 : g > GAP.max ? (g - GAP.max) * 30 : 0;
  }
  /**
   * What one or two cards and the days they're on cost right now. Only the difference before and after a move matters.
   */
  private near(i: number, j: number, a: number, b: number): number {
    let c = a ? this.costDay(a) : 0;
    if (b && b !== a) c += this.costDay(b);
    const v = a ? weekOfDay(a) : -1,
      w = b ? weekOfDay(b) : -1;
    if (v >= 0) c += this.costWeek(v) + this.costEdge(v) + this.costEdge(v - 1);
    if (w >= 0 && w !== v) {
      c += this.costWeek(w);
      if (w !== v - 1) c += this.costEdge(w);
      if (w !== v + 1) c += this.costEdge(w - 1);
    }
    if (i >= 0) c += this.costCard(i);
    if (j >= 0) c += this.costCard(j);
    return c;
  }
  total(): number {
    let c = 0;
    for (let d = 1; d <= DAYS; d++) c += this.costDay(d);
    for (let w = 0; w < WEEKS_LONG; w++) c += this.costWeek(w) + this.costEdge(w);
    for (let i = 0; i < this.n; i++) c += this.costCard(i);
    return c;
  }

  // ---------- a first guess ----------
  /**
   * The day somebody would put a card on, going by nothing but the card. Part four of a story needs time for three
   * others first.
   */
  private wish(i: number): number {
    const c = this.cards[i];
    return c.last
      ? DAYS - 8
      : c.mine
        ? 4 + c.level * 6 + (c.story ? (c.story.part - 1) * 5 : 0)
        : c.home || c.level * 28;
  }
  /**
   * First of all, a week for everybody who shows up with another life. The simulation where you and Remy never had kids
   * needs a week without Dot, Cal and the usual Remy in it. There are only thirteen weeks, so this gets worked out
   * before anything else: which weeks these take, so that everything with the usual people still fits in the others.
   */
  strangeWeeks(rest: number[], days: number[], seed: number) {
    const odd = rest.filter(i => this.strange[i]),
      n = this.n,
      W = WEEKS_LONG,
      r = rng(seed ^ 0x5bd1);
    if (!odd.length) return;
    const size = Array.from({ length: W }, (_, w) => days.filter(d => weekOfDay(d) === w).length);
    const open = size.map((k, w) => (k ? w : -1)).filter(w => w >= 0);
    const may = odd.map(i => open.filter(w => this.level[i] < 3 || w * 7 + 6 >= HEAVY_FROM)); // not in the first two weeks
    if (may.some(L => !L.length)) return;
    const weight = (i: number) => (this.cards[i].last ? 6 : this.cards[i].mine ? 1.6 : 0.4);
    const price = (i: number, w: number) =>
      Math.abs(w * 7 + 3 - this.wish(i)) * weight(i) + (this.cards[i].last && w * 7 + 1 < HEAVY_FROM ? 400 : 0);
    // Everybody with the usual people in it, the ones that care the most about their week first.
    const others = rest
      .filter(i => !this.strange[i] && this.usual[i])
      .sort((a, b) => weight(b) - weight(a) || this.wish(a) - this.wish(b));
    const early = (i: number, w: number) => this.level[i] > 2 && w * 7 + 6 < HEAVY_FROM;
    const seat = Float32Array.from(
      others.flatMap(i =>
        Array.from({ length: W }, (_, w) => (early(i, w) ? 1e6 : price(i, w) + this.off[i * W + w] * 45)),
      ),
    );
    const over = open.map(w => this.weekCards(w)); // days that are over have people in them too
    const taken = new Int32Array(W),
      miss = new Int32Array(W),
      load = new Float32Array(W);
    const start = (i: number, w: number) => price(i, w) + this.off[i * W + w] * 40;
    const at = odd.map((i, k) => may[k].reduce((a, w) => (start(i, w) < start(i, a) ? w : a), may[k][0]));
    const late = (g: number) => (g < 0 ? BROKEN : g > 1 ? (g - 1) * 60 : 0);
    const cost = () => {
      let c = 0;
      taken.fill(0);
      miss.fill(0);
      load.fill(0);
      for (let a = 0; a < odd.length; a++) {
        const i = odd[a],
          w = at[a];
        taken[w] |= this.strange[i];
        miss[w] += this.off[i * W + w];
        load[w] += this.min[i];
        c += price(i, w);
        for (let b = a + 1; b < odd.length; b++) {
          if (at[b] === w && this.clash[i * n + odd[b]] === 1) c += BROKEN;
          if (this.after[i] === odd[b]) c += late(at[b] - w);
          else if (this.after[odd[b]] === i) c += late(w - at[b]);
        }
        const been = over[open.indexOf(w)];
        for (let q = 0; q < been.length; q++) if (this.clash[i * n + been[q]] === 1) c += BROKEN;
      }
      for (const w of open) {
        if (miss[w] > 1) c += 170 * (miss[w] - 1);
        if (load[w] > size[w] * this.target) c += (load[w] - size[w] * this.target) * 30;
      }
      // Can everybody else still go about where they want to, in the weeks that are left for them?
      for (let q = 0; q < others.length; q++) {
        const i = others[q],
          who = this.usual[i];
        let low = 260,
          to = -1;
        for (const w of open)
          if (!(taken[w] & who) && load[w] + this.min[i] <= size[w] * this.target * 0.92 && seat[q * W + w] < low) {
            low = seat[q * W + w];
            to = w;
          }
        c += low;
        if (to >= 0) load[to] += this.min[i];
      }
      return c;
    };
    let now = cost(),
      best = now,
      keep = at.slice();
    for (let k = 0, rounds = 2600; k < rounds; k++) {
      const T = 220 * Math.pow(0.01, k / rounds),
        a = Math.floor(r() * odd.length),
        was = at[a];
      at[a] = may[a][Math.floor(r() * may[a].length)];
      if (at[a] === was) continue;
      const c = cost();
      if (c > now && r() >= Math.exp((now - c) / T)) {
        at[a] = was;
        continue;
      }
      now = c;
      if (c < best) {
        best = c;
        keep = at.slice();
      }
    }
    odd.forEach((i, a) => (this.lock[i] = keep[a]));
  }
  /** Puts every card somewhere sensible. The ones that clash with the most others go first, and stories go in order. */
  firstGuess(rest: number[], days: number[]) {
    const n = this.n,
      C = this.cards,
      left = new Set(rest);
    const many = new Map(
      rest.map(i => {
        let k = 0;
        for (let j = 0; j < n; j++) k += +(this.clash[i * n + j] === 1);
        return [i, k];
      }),
    );
    const odd = (i: number) => this.lock[i] >= 0 || many.get(i)! > n * 0.12;
    const wish = (i: number) =>
      this.wish(i) + (this.picks && !C[i].mine ? 45 : 0) + (C[i].story ? C[i].story!.part * 4 : 0);
    const order = rest
      .slice()
      .sort(
        (x, y) =>
          +odd(y) - +odd(x) ||
          +C[y].last - +C[x].last ||
          (odd(x) ? many.get(y)! - many.get(x)! : wish(x) - wish(y)) ||
          x - y,
      );
    const weeks = Array.from({ length: WEEKS_LONG }, (_, w) => days.filter(d => weekOfDay(d) === w));
    const room = weeks.map(L => L.length * this.target + 3 - L.reduce((a, d) => a + this.minutes(d), 0));
    for (const i of order) {
      left.delete(i);
      const prev = this.before[i] >= 0 ? this.day[this.before[i]] : 0;
      let best = -1,
        low = Infinity;
      for (let w = 0; w < WEEKS_LONG; w++) {
        const L = weeks[w];
        if (
          !L.length ||
          (this.lock[i] >= 0 && this.lock[i] !== w) ||
          (this.level[i] > 2 && L[L.length - 1] < HEAVY_FROM)
        )
          continue;
        let c = Math.abs(w * 7 + 3 - this.wish(i)) * (C[i].last ? 6 : C[i].mine ? 2 : 0.6),
          misfits = 0;
        for (const j of this.weekCards(w)) {
          if (this.clash[i * n + j] === 1) c += BROKEN;
          misfits += this.off[j * WEEKS_LONG + w];
        }
        if (this.off[i * WEEKS_LONG + w]) c += misfits ? 220 : 40;
        if (room[w] < this.min[i]) c += 260 + (this.min[i] - room[w]) * 12;
        if (odd(i)) for (const j of left) if (this.clash[i * n + j] === 1 && !this.off[j * WEEKS_LONG + w]) c += 4;
        if (prev) {
          const gap = w * 7 + 6 - prev;
          c += gap < GAP.min ? 600 : gap > 14 ? (gap - 14) * 5 : 0;
        }
        if (c < low) {
          low = c;
          best = w;
        }
      }
      const L = (weeks[best] || days).filter(d => this.level[i] < 3 || d >= HEAVY_FROM);
      const next = L.filter(d => d >= prev + GAP.like),
        from = next.length ? next : L;
      this.put(
        i,
        from.length
          ? from.reduce((a, d) => (this.minutes(d) < this.minutes(a) ? d : a), from[0])
          : days[days.length - 1],
      );
      if (best >= 0) room[best] -= this.min[i];
    }
  }

  // ---------- making it better ----------
  private may(i: number, d: number) {
    return this.lock[i] < 0 || this.lock[i] === weekOfDay(d);
  }
  private loose(days: number[]) {
    const open = new Set(days);
    return this.cards.map((_, i) => i).filter(i => !this.fixed[i] && open.has(this.day[i]));
  }
  /** Swaps and moves, bolder at first and pickier later. `days` are the ones that may change. */
  improve(days: number[], rounds: number, seed: number, hot: number) {
    const r = rng(seed),
      open = new Set(days),
      free = this.loose(days);
    if (free.length < 2) return this;
    let T = hot;
    for (let k = 0; k < rounds; k++) {
      if (k % 128 === 0) T = hot * Math.pow(0.006, k / rounds);
      const i = free[Math.floor(r() * free.length)],
        a = this.day[i];
      if (r() < 0.62) {
        const j = free[Math.floor(r() * free.length)],
          b = this.day[j];
        if (a === b || !this.may(i, b) || !this.may(j, a)) continue;
        const was = this.near(i, j, a, b);
        this.put(i, b);
        this.put(j, a);
        const d = this.near(i, j, a, b) - was;
        if (d > 0 && r() >= Math.exp(-d / T)) {
          this.put(i, a);
          this.put(j, b);
        }
      } else {
        const b = this.lock[i] < 0 ? days[Math.floor(r() * days.length)] : this.lock[i] * 7 + 1 + Math.floor(r() * 6);
        if (a === b || !open.has(b)) continue;
        const was = this.near(i, -1, a, b);
        this.put(i, b);
        const d = this.near(i, -1, a, b) - was;
        if (d > 0 && r() >= Math.exp(-d / T)) this.put(i, a);
      }
    }
    return this;
  }
  /**
   * Goes over whatever is still wrong, one card at a time, and gives each the best way out there is. The first time
   * also what's only not so nice.
   */
  settle(days: number[], picky = true) {
    const free = this.loose(days);
    for (let k = 0; k < 4; k++) {
      let better = false;
      for (const i of free) {
        if (!this.wrong(i, picky && !k)) continue;
        const a = this.day[i];
        let low = -1,
          to = 0,
          swap = -1;
        for (const d of days) {
          if (d === a || !this.may(i, d)) continue;
          const c = this.moving(i, d);
          if (c < low) {
            low = c;
            to = d;
            swap = -1;
          }
        }
        for (const j of free) {
          if (this.day[j] === a || !this.may(i, this.day[j]) || !this.may(j, a)) continue;
          const c = this.trade(i, j);
          if (c < low) {
            low = c;
            to = this.day[j];
            swap = j;
          }
        }
        if (!to) continue;
        this.put(i, to);
        if (swap >= 0) this.put(swap, a);
        better = true;
      }
      if (this.tellInOrder(days)) better = true;
      if (this.makeRoom(free, days)) better = true;
      if (!better) break;
    }
    return this;
  }
  /** Is there another version of somebody's life in the same week? */
  private clashes(i: number): boolean {
    return !!this.day[i] && this.weekCards(weekOfDay(this.day[i])).some(j => this.clash[i * this.n + j] === 1);
  }
  /** Is this card part of a problem? `picky`: also if it's one too many that doesn't fit the week's theme. */
  private wrong(i: number, picky: boolean): boolean {
    const d = this.day[i],
      w = weekOfDay(d),
      L = this.weekCards(w);
    if (this.level[i] > 2 && d < HEAVY_FROM) return true;
    if (this.costStory(this.before[i], i) + this.costStory(i, this.after[i]) >= this.broken) return true;
    if (this.costOrder(i, MUST - 1)) return true;
    let off = 0;
    for (const j of L) {
      if (this.clash[i * this.n + j] === 1) return true;
      off += this.off[j * WEEKS_LONG + w];
    }
    return picky && w < WEEKS_LONG - 1 && off > 1 && !!this.off[i * WEEKS_LONG + w];
  }
  /**
   * A story that's out of order, or has a part in a week where it can't be, gets taken out and told again on the days
   * where the whole thing fits best.
   */
  private tellInOrder(days: number[]): boolean {
    let better = false;
    for (const parts of this.stories()) {
      const loose = parts.filter(i => !this.fixed[i] && this.day[i]);
      if (
        !loose.length ||
        !parts.some((i, k) => (k && this.costStory(parts[k - 1], i) >= this.broken) || this.clashes(i))
      )
        continue;
      const was = loose.map(i => this.day[i]),
        now = this.total();
      for (const i of loose) this.put(i, 0);
      const plan = this.bestDays(loose, days);
      if (plan) loose.forEach((i, k) => this.put(i, plan[k]));
      if (plan && this.total() < now) better = true;
      else {
        for (const i of loose) this.put(i, 0);
        loose.forEach((i, k) => this.put(i, was[k]));
      }
    }
    return better;
  }
  /**
   * The best days for all of these parts together, with everything else where it is. For every part and every day it
   * works out the cheapest way to tell the story up to there, so the last part doesn't end up in a corner because the
   * first ones took the nicest days.
   */
  private bestDays(parts: number[], days: number[]): number[] | null {
    const n = days.length,
      from: Int16Array[] = [];
    let reach = new Float64Array(n);
    parts.forEach((i, k) => {
      const next = new Float64Array(n).fill(Infinity),
        came = new Int16Array(n).fill(-1);
      for (let b = 0; b < n; b++) {
        if (!this.may(i, days[b])) continue;
        const here = this.bestDay(i, [days[b]]).cost;
        if (!k) next[b] = here;
        for (let a = 0; k && a < b; a++) {
          const c = reach[a] + here + this.gapCost(days[b] - days[a]);
          if (days[b] - days[a] >= GAP.min && c < next[b]) {
            next[b] = c;
            came[b] = a;
          }
        }
      }
      reach = next;
      from.push(came);
    });
    let end = reach.indexOf(Math.min(...reach));
    if (reach[end] === Infinity) return null;
    const out: number[] = [];
    for (let k = parts.length - 1; k >= 0; k--) {
      out.unshift(days[end]);
      end = from[k][end];
    }
    return out;
  }
  /**
   * Two lives in one week, and no simple way out: move one to another week, and whoever it clashes with there to
   * wherever they fit best.
   */
  private makeRoom(free: number[], days: number[]): boolean {
    const n = this.n,
      stuck = free.filter(i => this.lock[i] < 0 && this.clashes(i));
    if (!stuck.length) return false;
    let low = this.total(),
      plan: [number, number][] = [];
    for (const i of stuck) {
      const from = weekOfDay(this.day[i]);
      for (let w = 0; w < WEEKS_LONG; w++) {
        const there = days.filter(d => weekOfDay(d) === w),
          out = this.weekCards(w).filter(j => this.clash[i * n + j] === 1);
        if (w === from || !there.length || out.length > 3 || out.some(j => this.fixed[j])) continue;
        const was = [i, ...out].map(k => [k, this.day[k]] as [number, number]);
        for (const [k] of was) this.put(k, 0);
        this.put(i, this.bestDay(i, there).d);
        for (const j of out)
          this.put(
            j,
            this.bestDay(
              j,
              days.filter(d => this.may(j, d)),
            ).d,
          );
        const c = this.total();
        if (c < low) {
          low = c;
          plan = was.map(([k]) => [k, this.day[k]]);
        }
        for (const [k] of was) this.put(k, 0);
        for (const [k, d] of was) this.put(k, d);
      }
    }
    for (const [k] of plan) this.put(k, 0);
    for (const [k, d] of plan) this.put(k, d);
    return plan.length > 0;
  }
  /** Would this card break a rule on that day? Next to whoever is there now, except `gone`, who's about to leave. */
  allowed(i: number, d: number, gone = -1): boolean {
    if (this.level[i] > 2 && d < HEAVY_FROM) return false;
    const p = this.before[i],
      q = this.after[i];
    if ((p >= 0 && this.day[p] && d - this.day[p] < GAP.min) || (q >= 0 && this.day[q] && this.day[q] - d < GAP.min))
      return false;
    return !this.weekCards(weekOfDay(d)).some(j => j !== i && j !== gone && this.clash[i * this.n + j] === 1);
  }
  /** The same, but only about who's there and how heavy it is. For stories, which move part by part. */
  weekFree(i: number, d: number): boolean {
    return (
      (this.level[i] < 3 || d >= HEAVY_FROM) &&
      !this.weekCards(weekOfDay(d)).some(j => j !== i && this.clash[i * this.n + j] === 1)
    );
  }
  /** What moving a card to another day would cost. Below zero, it's better than now. */
  moving(i: number, d: number): number {
    const a = this.day[i],
      was = this.near(i, -1, a, d);
    this.put(i, d);
    const c = this.near(i, -1, a, d) - was;
    this.put(i, a);
    return c;
  }
  /** What trading places would cost. */
  trade(i: number, j: number): number {
    const a = this.day[i],
      b = this.day[j],
      was = this.near(i, j, a, b);
    this.put(i, b);
    this.put(j, a);
    const c = this.near(i, j, a, b) - was;
    this.put(i, a);
    this.put(j, b);
    return c;
  }
  /** The best of these days for one card, and what it would cost there. */
  bestDay(i: number, days: number[]): { d: number; cost: number } {
    const o = this.day[i];
    let best = { d: 0, cost: Infinity };
    if (o) this.put(i, 0);
    for (const d of days) {
      const was = this.near(-1, -1, d, 0);
      this.put(i, d);
      const cost = this.near(i, -1, d, 0) - was;
      this.put(i, 0);
      if (cost < best.cost) best = { d, cost };
    }
    if (o) this.put(i, o);
    return best;
  }
  /**
   * If too many in a week don't fit its theme (or all of them do), a different name for it may be the honest one. The
   * first `sure` weeks keep what they're mainly about. Two that don't fit are fine: one short name is better than two
   * that are exactly right.
   */
  rename(names: string[], sure: number) {
    const pairs = names.flatMap((k, i) => names.slice(i + 1).map(q => [k, q]));
    for (let w = 0; w < WEEKS_LONG - 1; w++) {
      const L = this.weekCards(w),
        T = this.themes[w];
      const off = (t: string[]) => L.filter(i => !t.some(k => this.cards[i].fits.includes(k))).length;
      if (!L.length || T.includes('all') || off(T) === 1 || off(T) === 2) continue;
      const anything = w < sure || L.some(i => this.fixed[i]) ? [] : [...names.map(k => [k]), ...pairs];
      const tries = [[T[0]], ...names.filter(k => k !== T[0]).map(k => [T[0], k]), ...anything];
      const cost = (t: string[]) =>
        (off(t) === 0 ? 2.5 : off(t)) * 10 + (t.length > 1 ? 9 : 0) + (t.includes(T[0]) ? 0 : 3);
      const best = tries.sort((a, b) => cost(a) - cost(b))[0];
      if (cost(best) < cost(T)) this.themes[w] = best;
    }
    this.markThemes();
  }
  /** Which rules are broken. An empty list is what we want. */
  rules(): string[] {
    const id = (i: number) => this.cards[i].id,
      out = this.n < this.open.length ? [] : this.open.filter(d => !this.on[d].length).map(d => `nothing on day ${d}`);
    for (let i = 0; i < this.n; i++) {
      const d = this.day[i],
        j = this.after[i];
      if (!d) {
        out.push(`${id(i)} isn\u2019t on any day`);
        continue;
      }
      if (this.fixed[i]) continue;
      if (this.level[i] > 2 && d < HEAVY_FROM) out.push(`${id(i)} is heavy, and it\u2019s on day ${d}`);
      if (j >= 0 && this.day[j] && this.day[j] - d < GAP.min)
        out.push(`${id(i)} on day ${d}, and the next part, ${id(j)}, on day ${this.day[j]}`);
      const K = this.order[i];
      for (let q = 0; q < K.length; q += 3)
        if (K[q + 1] > 0 && K[q + 2] >= MUST && !this.fixed[K[q]] && this.day[K[q]] && this.day[K[q]] <= d)
          out.push(`${id(i)} has to come before ${id(K[q])}`);
      for (const k of this.weekCards(weekOfDay(d)))
        if ((k > i || this.fixed[k]) && this.clash[i * this.n + k] === 1)
          out.push(`two lives in week ${weekOfDay(d) + 1}: ${id(i)} and ${id(k)}`);
    }
    return out;
  }
}

export interface Ask {
  cards: Card[];
  themes: string[][];
  picks: boolean;
  /** Where cards are now: days that are over, or a plan that only needs a small change. */
  now?: Record<string, number>;
  /** Cards that stay where they are. */
  keep?: Set<string>;
  /** Days that can be filled. */
  days: number[];
  /** These have to be on this day. */
  pin?: Record<string, number>;
  seed: number;
  /** Days that should be about half as long. */
  light?: number[];
  /** Only touch up what's there, instead of starting over. */
  gentle?: boolean;
}

/** The whole layout. Hands back the board, so the caller can ask it things. */
export function layOut(q: Ask): Board {
  let best = once(q, q.seed),
    wrong = best.rules().length;
  // Once in a while a start leads into a dead end. Then it begins again from another one, and keeps the best.
  for (let k = 1; k <= 3 && wrong; k++) {
    const b = once(q, q.seed + k * 7919),
      w = b.rules().length;
    if (w < wrong) {
      best = b;
      wrong = w;
    }
  }
  return best;
}
function once(q: Ask, seed: number): Board {
  const b = new Board(
      q.cards,
      q.themes.map(t => t.slice()),
      q.picks,
    ),
    days = q.days.filter(d => !restDay(d) && d < DAYS),
    at = new Map(q.cards.map((c, i) => [c.id, i]));
  for (const [id, d] of Object.entries(q.now || {})) {
    const i = at.get(id);
    if (i === undefined || !d) continue;
    b.put(i, d);
    if (q.keep?.has(id)) b.fixed[i] = 1;
  }
  for (const [id, d] of Object.entries(q.pin || {})) {
    const i = at.get(id);
    if (i === undefined || b.fixed[i] || (d !== DAYS && !days.includes(d))) continue;
    b.put(i, d);
    b.fixed[i] = 1;
  }
  b.light = new Set(q.light);
  b.open = days;
  if (!days.length) return b;
  const rest = q.cards.map((_, i) => i).filter(i => !b.day[i]);
  b.target =
    (days.reduce((a, d) => a + b.minutes(d), 0) + rest.reduce((a, i) => a + q.cards[i].min, 0)) /
    (days.length - days.filter(d => b.light.has(d)).length * 0.55);
  if (!q.gentle) b.strangeWeeks(rest, days, seed);
  b.firstGuess(rest, days);
  if (q.gentle) b.improve(days, 9000, seed, 40).settle(days, false);
  else b.improve(days, 26000, seed, 170).settle(days);
  // One or two rules are often still broken here. Shaking it a little and looking again is quicker than starting over.
  for (let k = 1; k <= 6 && b.rules().length; k++) {
    b.broken = BROKEN * (1 + k);
    b.improve(days, 7000, seed + k * 101, 70 + k * 15).settle(days, false);
  }
  // Keeping the rules may have left a day too long or too short. A calm last round evens that out and leaves the rules
  // alone.
  b.broken = BROKEN * 8;
  b.improve(days, 6000, seed + 1009, 18);
  b.broken = BROKEN;
  return b;
}
