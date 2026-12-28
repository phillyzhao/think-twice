/**
 * What's on each day, what comes back, what's open, and how the weeks add up. The layout of the ninety days itself is
 * done by ninety.ts.
 */
import { clamp, hash } from './dom';
import { content } from './assets';
import { Board, Card, DAYS, layOut, restDay, WEEKS_LONG, weekOfDay } from './ninety';
import {
  AIMS,
  cardsOf,
  dayOf,
  FINALE,
  Home,
  isDark,
  oldDay,
  OPENER,
  scenesOf,
  TEST_DAYS,
  themesFor,
  THEMES,
  UNGRADED,
  weekOf,
} from '../data/program';
import { OWN } from '../data/parenting';
import { skillNow } from './score';
import { daysFromNow, dkey, HEART, hidden, MIND, S, save, sceneBy } from './state';

/** The save, with the fields that older saves don't have yet. */
const sv = () => S as any;
const DAY = 864e5;
export const played = (id: string) => !!S.scenes[id];

// ---------- the ninety days ----------
/**
 * The plan as it sits in the save. `d[0]` is day 1, `w` has the themes of each week, and `later` is what didn't fit
 * anymore.
 */
interface Stored {
  sig: string;
  d: string[][];
  w: string[][];
  later: string[];
  /** Goes with exactly these days. When two windows put their saves together, the plan can come out scrambled. */
  sum?: number;
}
export interface Ninety {
  days: string[][];
  themes: string[][];
  later: string[];
  at: Record<string, number>;
}

/** What the player said they want to work on, in the order they picked it. */
export const aims = (): string[] => (sv().focus || []).filter((a: string) => AIMS.some(x => x.id === a));
/** Is there a partner, and are there kids? Yes, unless the player said no. */
export const home = (): Home => ({ partner: sv().player?.partner !== 'no', kids: sv().player?.kids !== 'no' });

let lastContent: any = null,
  contentKey = '';
/** Changes when simulations are added, taken out or relabeled, so the plan knows it has to be looked at again. */
function keyOf(scenes: any[]): string {
  if (lastContent !== scenes) {
    lastContent = scenes;
    contentKey =
      scenes.length +
      '.' +
      hash(
        scenes.map(s => [s.id, s.level, s.minutes, s.story?.name, s.story?.part, s.whatif].join()).join(';'),
      ).toString(36);
  }
  return contentKey;
}
const wishes = () => aims().join(',') + '/' + +home().partner + +home().kids;
const signature = () => [keyOf(content.scenes), S.set.skip.slice().sort().join(','), wishes()].join('|');

let lastCards: { sig: string; cards: Card[] } | null = null;
/** One card for every simulation, except the ones about something the player left out. */
function cards(): Card[] {
  const sig = signature();
  if (lastCards?.sig !== sig)
    lastCards = {
      sig,
      cards: cardsOf(
        content.scenes.filter((s: any) => !hidden(s)),
        aims(),
        home(),
      ),
    };
  return lastCards.cards;
}

/** Every theme these simulations belong to. */
export const aboutOf = (ids: string[]): string[] => [
  ...new Set(
    cards()
      .filter(c => ids.includes(c.id))
      .flatMap(c => c.fits),
  ),
];

let view: { of: Stored; plan: Ninety } | null = null;
/**
 * The ninety days as they are right now. Made when somebody first asks, and looked at again when what it's made from
 * has changed.
 */
export function ninety(): Ninety {
  let p = sv().prog as Stored | undefined;
  if (p && view?.of !== p && (p.d?.length !== DAYS || !p.w || p.sum !== sumOf(p.d))) p = sv().prog = undefined;
  if (!p) p = lay(true);
  else if (p.sig !== signature()) p = lay(p.sig.split('|')[2] !== wishes());
  if (view?.of !== p) {
    const at: Record<string, number> = {};
    p!.d.forEach((L, i) => L.forEach(id => (at[id] = i + 1)));
    view = { of: p!, plan: { days: [[], ...p!.d], themes: p!.w, later: p!.later, at } };
  }
  return view!.plan;
}
const sumOf = (d: string[][]) => hash(d.map(L => L.join()).join(';'));
/** Writes a changed plan. It's always a new object, so everybody notices. */
function keep(p: Stored): Stored {
  sv().prog = { ...p, d: p.d.map(L => L.slice()), sum: sumOf(p.d) };
  view = null;
  save();
  return sv().prog;
}
const scenesIn = (items: string[] = []) =>
  items
    .filter(i => i.startsWith('scene:'))
    .map(i => i.slice(6))
    .filter(sceneBy);
/** No day gets more than this many minutes of simulations. What doesn't fit comes after day 90. */
const FULL = 19;
/** The same for a day with a baseline test on it. */
const FULL_WITH_TEST = 10;

/**
 * Lays out the days that haven't been played yet. `fresh` starts over, because what the player wants has changed, and
 * it only touches today and what comes after. Otherwise something was added or taken out, and things stay where they
 * are as far as they can. Days that are over keep what was played on them, and nothing that's been played gets planned
 * again. `from`: leave everything before that day alone. `optional`: the plan as it is would be fine, too, so only take
 * a new one if it keeps every rule.
 */
function lay(fresh: boolean, from = 1, optional = false): Stored {
  const old = sv().prog as Stored | undefined,
    have = old?.d?.length === DAYS && old.w ? old : null;
  const all = cards(),
    known = new Set(all.map(c => c.id)),
    now: Record<string, number> = {},
    stay = new Set<string>();
  const begun = S.today?.day === S.day && S.today.complete.length ? S.day : 0; // a day somebody is in the middle of stays the way it is
  const over = (d: number) => !!S.done[d] || d === begun || d < from || (!!have && fresh && d < S.day);
  const was = (d: number) =>
    have ? have.d[d - 1] : S.done[d]?.items?.length ? scenesIn(S.done[d].items) : oldDay(d).filter(played);
  const weekdays = Array.from({ length: DAYS - 1 }, (_, i) => i + 1).filter(d => !restDay(d)),
    open = weekdays.filter(d => !over(d));
  for (const d of weekdays)
    if (over(d))
      for (const id of was(d))
        if (known.has(id) && !now[id]) {
          now[id] = d;
          stay.add(id);
        }

  // More than fits? Practice for later goes first, then what was written for the end.
  let pool = all.filter(c => !stay.has(c.id) && c.id !== FINALE && !played(c.id)),
    minutes = pool.reduce((a, c) => a + c.min, 0);
  const later: string[] = [];
  for (const c of pool.slice().sort((a, b) => +b.last - +a.last || +a.mine - +b.mine || b.home - a.home)) {
    if (minutes <= open.length * FULL) break;
    if (c.story) continue;
    minutes -= c.min;
    later.push(c.id);
  }
  pool = pool.filter(c => !later.includes(c.id));
  if (have && !fresh)
    for (const d of open) for (const id of have.d[d - 1]) if (!now[id] && pool.some(c => c.id === id)) now[id] = d;

  // Weeks that are over keep their theme. If there are only a few days left in this one, it gets the first theme too,
  // and the next week starts with it.
  let themes = have?.w?.slice() || Array.from({ length: WEEKS_LONG }, () => ['all']);
  const w0 = open.length ? weekOfDay(open[0]) : WEEKS_LONG,
    stub = w0 > 0 && open.filter(d => weekOfDay(d) === w0).length < 4;
  if ((fresh || !have) && w0 < WEEKS_LONG) {
    const next = themesFor(aims(), pool, home(), WEEKS_LONG - w0 - +stub, w0 === 0);
    themes = [...themes.slice(0, w0), ...(stub ? [next[0] || ['all']] : []), ...next].slice(0, WEEKS_LONG);
  }
  const pin: Record<string, number> = { [FINALE]: DAYS };
  const first = open[0] === 1 && (fresh || !have) ? opener(pool) : '';
  if (first) pin[first] = 1;

  const L = [...pool, ...all.filter(c => stay.has(c.id) || c.id === FINALE)];
  const ask = {
    cards: L,
    themes,
    picks: aims().length > 0,
    now,
    keep: stay,
    days: open,
    pin,
    light: testDays(),
    seed: hash(wishes() + keyOf(content.scenes)) || 1,
    gentle: !!have && !fresh,
  };
  let b = layOut(ask);
  if (ask.gentle && b.rules().length) {
    // Moving things a little didn't work out, so the days ahead start from nothing, with the same themes.
    const only = Object.fromEntries(Object.entries(now).filter(([id]) => stay.has(id))),
      again = layOut({ ...ask, now: only, gentle: false });
    if (again.rules().length < b.rules().length) b = again;
  }
  if (optional && have && b.rules().length) return have;
  if (fresh || !have)
    b.rename(
      Object.keys(THEMES).filter(k => k !== 'all' && k !== 'later'),
      aims().length ? w0 + 2 : 0,
    );
  // On each day the easy one comes first. Day one starts with the one it was picked for.
  const order = (a: number, c: number) =>
    +(L[c].id === first) - +(L[a].id === first) || L[a].level - L[c].level || +L[a].quick - +L[c].quick;
  return keep({
    sig: signature(),
    d: Array.from({ length: DAYS }, (_, i) =>
      b.on[i + 1]
        .slice()
        .sort(order)
        .map(k => L[k].id),
    ),
    w: b.themes,
    later,
  });
}
/** Days with a baseline test on them, if it hasn't been taken yet. */
const testDays = () => [2, ...TEST_DAYS.slice(1)].filter((d, i) => d < DAYS && !S.tests[TEST_DAYS[i]]);
/** The very first simulation: made for what the player picked first, or something easy that is. */
function opener(pool: Card[]): string {
  const h = home(),
    a = aims().find(x => (x !== 'partner' || h.partner) && (x !== 'kids' || h.kids)) || '',
    set = pool.find(c => c.id === OPENER[a] && !c.last);
  const starts = (c?: Card) =>
    !!c && (!c.story || !pool.some(x => x.story?.name === c.story!.name && x.story.part < c.story!.part));
  if (starts(set)) return set!.id;
  return (
    pool
      .filter(c => c.level === 1 && !c.last && !c.quick && starts(c))
      .sort((x, y) => +y.mine - +x.mine || (x.home || 99) - (y.home || 99))[0]?.id || ''
  );
}
/** What the player wants to work on. The days that haven't been played yet get laid out again. */
export function setAims(a: string[]) {
  sv().focus = a.slice();
  ninety();
  save();
}

// ---------- small changes to the plan ----------
/** Days that haven't been played yet, from `d` on. */
const openDays = (d: number) =>
  Array.from({ length: DAYS - 1 }, (_, i) => i + 1).filter(x => x >= d && !restDay(x) && !S.done[x]);
/** The plan on a board, to try things out on. */
function board(): { b: Board; at: Map<string, number> } {
  const p = ninety(),
    C = cards(),
    b = new Board(C, p.themes, aims().length > 0),
    at = new Map(C.map((c, i) => [c.id, i]));
  p.days.forEach((L, d) =>
    L.forEach(id => {
      const i = at.get(id);
      if (d && i !== undefined) b.put(i, d);
    }),
  );
  const open = openDays(1);
  b.target = open.length ? open.reduce((a, d) => a + b.minutes(d), 0) / open.length : 12;
  return { b, at };
}
/** Writes a board back into the plan. Days that didn't change keep their order. */
function keepBoard(b: Board, lost: string[] = []) {
  const p = sv().prog as Stored;
  const d = p.d.map((L, i) => {
    const ids = b.on[i + 1].map(k => b.cards[k].id);
    return [...L.filter(x => ids.includes(x)), ...ids.filter(x => !L.includes(x))];
  });
  keep({ ...p, d, later: [...new Set([...p.later, ...lost])] });
}
/**
 * Moves simulations off a day, to later days where they fit best. A story keeps its order: if one part moves, the parts
 * after it may have to move along. If there's no good day for one of them, the rest of the plan makes room. What still
 * doesn't fit comes after day 90. Returns the day the first one went to, or 0.
 */
export function putOff(ids: string[], day: number): number {
  const { b, at } = board(),
    days = openDays(day + 1),
    lost: string[] = [];
  b.light = new Set(testDays());
  const parts = (id: string) => {
    // this one, and the parts of its story after it that haven't been played
    const i = at.get(id)!,
      s = b.cards[i].story;
    if (!s) return [i];
    return [
      i,
      ...b.cards
        .map((_, k) => k)
        .filter(
          k =>
            b.cards[k].story?.name === s.name && b.cards[k].story!.part > s.part && b.day[k] && !played(b.cards[k].id),
        )
        .sort((x, y) => b.cards[x].story!.part - b.cards[y].story!.part),
    ];
  };
  for (const id of ids) {
    if (!at.has(id)) continue;
    let last = day,
      gone = false;
    for (const [n, k] of parts(id).entries()) {
      if (n && !gone && b.day[k] - last >= 2) break;
      b.put(k, 0);
      const room = gone
          ? []
          : days.filter(
              d =>
                d >= last + (n ? 2 : 1) &&
                b.minutes(d) + b.cards[k].min <= (b.light.has(d) ? FULL_WITH_TEST : FULL) &&
                b.on[d].length < 4 &&
                b.weekFree(k, d),
            ),
        best = b.bestDay(k, room.slice(0, 16));
      if (!best.d) {
        lost.push(b.cards[k].id);
        gone = true;
        continue;
      }
      b.put(k, best.d);
      last = best.d;
    }
  }
  keepBoard(b, lost);
  // If there's room left somewhere, the rest of the plan can move up a little for it.
  if (lost.length && days.reduce((a, d) => a + b.minutes(d), 0) < days.length * 15.5) lay(false, day + 1, true);
  return ninety().at[ids[0]] || 0;
}
/**
 * Gives a day something new to do when what was planned has been played already: the best fit from the days after it.
 */
function pullUp(day: number, least: number) {
  const { b, at } = board();
  for (const id of ninety().days[day] || []) {
    const i = at.get(id);
    if (played(id) && i !== undefined) b.put(i, 0);
  }
  /** Not before the parts of its story that come first, or right after them. */
  const early = (i: number) => {
    const s = b.cards[i].story;
    return (
      !!s &&
      b.cards.some((x, k) => x.story?.name === s.name && x.story.part < s.part && !played(x.id) && b.day[k] > day - 2)
    );
  };
  for (let n = 0; b.minutes(day) < least && n < 3; n++) {
    let best = -1,
      low = 900;
    for (let i = 0; i < b.n; i++) {
      const d = b.day[i];
      if (d <= day || d === DAYS || played(b.cards[i].id) || early(i) || !b.weekFree(i, day)) continue;
      const c = b.bestDay(i, [day]).cost + (d - day) * 2 + (b.cards[i].last ? 400 : 0);
      if (c < low) {
        low = c;
        best = i;
      }
    }
    if (best < 0) break;
    b.put(best, day);
  }
  keepBoard(b);
}
/**
 * Other simulations that could be on this day instead, best first. They trade places, so nothing gets lost. Stories
 * aren't touched.
 */
export function insteadOf(
  id: string,
  day: number,
  not: string[] = [],
  ok: (id: string) => boolean = () => true,
): string[] {
  const { b, at } = board(),
    i = at.get(id),
    out: [string, number][] = [];
  if (i === undefined || b.cards[i].story) return [];
  if (b.day[i] !== day) b.put(i, day);
  for (let j = 0; j < b.n; j++) {
    const c = b.cards[j],
      d = b.day[j];
    if (
      d <= day ||
      d === DAYS ||
      c.story ||
      c.quick !== b.cards[i].quick ||
      played(c.id) ||
      S.done[d] ||
      not.includes(c.id) ||
      !ok(c.id) ||
      !b.allowed(i, d, j) ||
      !b.allowed(j, day, i)
    )
      continue;
    const cost = b.trade(i, j);
    if (cost < 700) out.push([c.id, cost + (d - day) * 0.5 + (c.level - b.cards[i].level) * 20]);
  }
  return out
    .sort((x, y) => x[1] - y[1])
    .slice(0, 12)
    .map(x => x[0]);
}
/** Two simulations trade days. */
export function trade(a: string, c: string) {
  const { b, at } = board(),
    i = at.get(a)!,
    j = at.get(c)!,
    x = b.day[i],
    y = b.day[j];
  b.put(i, y);
  b.put(j, x);
  keepBoard(b);
}

// ---------- what comes back ----------
/** A simulation that went badly, on its way back. Old saves only have the first four. */
export interface Back {
  id: string;
  due: number;
  step: number;
  day?: number;
  /** What went wrong the most. */
  skill?: string;
  /**
   * How to get to the moment that went wrong: every choice before it, which one it is, and which edition of the script
   * this was.
   */
  tape?: any[];
  ti?: number;
  v?: number;
  style?: any;
  /** What the player said at that moment. */
  was?: string;
}
/** Real days between one time and the next. */
export const STEPS = [2, 7, 21];
/** Good enough to move on. */
const GOOD = 0.72;
export const edition = (id: string) => hash(JSON.stringify(sceneBy(id)?.beats || ''));
const backs = () => S.back as Back[];
const isHeart = (k: string) => (HEART as readonly string[]).includes(k);
/** Everything on its way back, the soonest first. */
export const scheduled = (): Back[] =>
  backs()
    .filter(b => sceneBy(b.id) && !hidden(sceneBy(b.id)))
    .sort((a, b) => a.due - b.due);
/**
 * What's ready to come back now. Always real days, also when there are no limits: the waiting is what makes it work.
 */
export const dueBacks = (now = Date.now()): Back[] =>
  backs()
    .filter(b => b.due <= now && sceneBy(b.id) && !hidden(sceneBy(b.id)))
    .sort((a, b) => a.due - b.due);
const skillOf = (b: Back): string => b.skill || (sceneBy(b.id)?.skills || []).find(isHeart) || 'empathy';
/** The heart skill that went the worst in a result. */
const worst = (r: any): string | undefined =>
  Object.entries(r?.skills || ({} as Record<string, { got: number; max: number }>))
    .filter(([k, v]: any) => v.max >= 1.5 && isHeart(k))
    .sort(([, a]: any, [, b]: any) => a.got / a.max - b.got / b.max)[0]?.[0];
export const canReplay = (b: Back) => !!b.tape && b.ti !== undefined && b.v === edition(b.id);
/** One step closer to done, or back to the start. */
function step(b: Back, good: boolean) {
  b.day = S.day;
  if (!good) {
    b.step = 0;
    b.due = daysFromNow(STEPS[0]);
    return;
  }
  b.step++;
  if (b.step >= STEPS.length) S.back.splice(backs().indexOf(b), 1);
  else b.due = daysFromNow(STEPS[b.step]);
}
/** How often it came back as something new, and how often as the same thing. At least half should be new. */
const tally = (): { other: number; same: number } => (sv().came ||= { other: 0, same: 0 });

/**
 * Called after every simulation, with how it went. `r` is the whole result. It says which skill was the problem and
 * which moment it was, so next time it can be just that moment, or a different simulation about the same thing.
 */
export function scheduleBack(id: string, q: number, r?: any) {
  if (r) remember(id, r);
  if (UNGRADED.has(id)) return;
  // This one stood in for others that went badly. How did the same skill go this time?
  const t = S.today as Today | null;
  for (const x of t?.for?.[id] || []) {
    const b = backs().find(y => y.id === x),
      k = b && r?.skills?.[skillOf(b)];
    if (!b || x === id) continue;
    tally().other++;
    const good = (k?.max ? k.got / k.max : q) >= GOOD;
    if (!good && q < GOOD) S.back.splice(backs().indexOf(b), 1);
    else step(b, good); // if all of it went badly, this one comes back from now on, and not both
  }
  if (t?.for) delete t.for[id];

  const b = backs().find(x => x.id === id),
    bad = q < GOOD,
    spot = bad ? lowPoint(id, r) : {};
  if (!b) {
    if (bad) S.back.push({ id, due: daysFromNow(STEPS[0]), step: 0, day: S.day, skill: worst(r), ...spot } as any);
    return;
  }
  const due = b.due <= Date.now();
  if (due) tally().same++;
  if (bad) {
    Object.assign(b, { skill: worst(r) || b.skill }, spot);
    step(b, false);
  } else if (due) step(b, true); // doing it again right away is fine, but it isn't remembering
}
/** The way back to the moment that went the worst. */
function lowPoint(id: string, r: any): Partial<Back> {
  const p = (r?.picks || [])
    .filter((x: any) => x.ti !== undefined && x.mv && !['look', 'calc', 'stay'].includes(x.mv))
    .sort((a: any, c: any) => a.q - c.q)[0];
  return r?.tape && p && p.q < 0.7
    ? { v: edition(id), ti: p.ti, tape: r.tape.slice(0, p.ti), style: r.style, was: p.typed || p.c }
    : {};
}
/** The one moment that went wrong was played again. */
export function momentDone(id: string, good: boolean) {
  const b = backs().find(x => x.id === id);
  if (!b) return;
  if (b.due <= Date.now()) tally().same++;
  step(b, good);
  save();
}
/** What you typed, and how your first answers went. For the weekly page, so only the last few weeks. */
function remember(id: string, r: any) {
  const said = (sv().said ||= []),
    first = (sv().firsts ||= []),
    P = r.picks || [];
  for (const p of P) if (p.typed) said.push({ t: Date.now(), s: id, w: p.typed, q: +p.q.toFixed(2), p: p.p });
  first.push({
    t: Date.now(),
    s: id,
    n: P.length,
    ok: P.filter((p: any) => p.q >= 0.85).length,
    typed: P.filter((p: any) => p.typed).length,
  });
  if (said.length > 160) said.splice(0, said.length - 160);
  if (first.length > 400) first.shift();
}
/**
 * How a day deals with everything that's due. Half of the time or more, one of the day's new simulations stands in: a
 * different situation about the same skill. The rest comes back as the one moment that went wrong, or as the whole
 * thing if there's no way to jump there.
 */
function comeBack(
  d: number,
  scenes: string[],
  most: { moments: number; whole: number; swap: boolean },
): { scenes: string[]; extra: string[]; for: Record<string, string[]> } {
  const L = scenes.slice(),
    extra: string[] = [],
    For: Record<string, string[]> = {},
    T = { ...tally() };
  const trains = (id: string, k: string) => !UNGRADED.has(id) && (sceneBy(id)?.skills || []).includes(k);
  const standIn = (b: Back): boolean => {
    const k = skillOf(b);
    let to = L.find(id => id !== b.id && trains(id, k) && (For[id]?.length || 0) < 3);
    if (!to && most.swap && d < DAYS) {
      // nothing today is about that, so something from a later day trades places
      const out = L.slice()
          .reverse()
          .find(id => !For[id] && !sceneBy(id).story),
        into = out && insteadOf(out, d, L, id => trains(id, k))[0];
      if (out && into) {
        trade(out, into);
        L[L.indexOf(out)] = to = into;
      }
    }
    if (!to) return false;
    (For[to] ||= []).push(b.id);
    T.other++;
    return true;
  };
  const count = (kind: string) => extra.filter(x => x.startsWith(kind)).length;
  const bring = (b: Back): boolean => {
    const kind =
      canReplay(b) && count('moment') < most.moments
        ? 'moment:'
        : !canReplay(b) && count('back') < most.whole
          ? 'back:'
          : '';
    if (!kind) return false;
    extra.push(kind + b.id);
    T.same++;
    return true;
  };
  for (const b of dueBacks())
    if (!L.includes(b.id)) (T.other < T.same * 1.5 + 3 && standIn(b)) || bring(b) || standIn(b);
  return { scenes: L, extra, for: For };
}

// ---------- a day ----------
/** Today, in the save. The first three are as old as the game. */
export interface Today {
  day: number;
  items: string[];
  complete: string[];
  /** The date the list was made on, and what the player wanted at that time. */
  made?: string;
  wish?: string;
  /** Which simulations stand in for which ones that went badly. */
  for?: Record<string, string[]>;
  /** Ten minutes only. */
  short?: boolean;
  /** Offered already when the player asked for something else. */
  not?: string[];
}
export const DRILL_SKILL: Record<string, string> = {};
/**
 * Some come around sooner than others: there's a new page or a new lesson to read every time. Vocabulary can wait
 * longer, because "Due today" asks for words every day.
 */
const PACE_OF: Record<string, number> = { reading: 2, tools: 2, vocab: 0.6 };
/**
 * How much a skill needs it, around 1: more if it's weaker than the others in its half. Heart and Mind are counted in
 * different ways, so they can't be compared with each other.
 */
function needs(k: string): number {
  const now = skillNow(k),
    half = [HEART, MIND].find(L => (L as readonly string[]).includes(k)) || [],
    known = (half as readonly string[]).map(x => skillNow(x)).filter(v => v !== null) as number[];
  if (now === null || !known.length) return 1.2;
  return clamp(1 + (known.reduce((a, v) => a + v, 0) / known.length - now) / 40, 0.6, 1.7);
}
/**
 * The drills that have waited the longest. For a weak skill the waiting counts more than for a strong one, so those
 * come up more often, but every drill gets its turn. Never two for the same skill on one day.
 */
export function chooseDrills(ids: string[], n: number, day: number): string[] {
  if (day === 1 && n === 1 && ids.includes('faces')) return ['faces']; // the first one is easy to get into
  const now = Date.now(),
    out: string[] = [],
    used = new Set<string>();
  const score = (id: string) => {
    const L = S.drills[id]?.hist || [],
      pace = PACE_OF[id] || 1,
      waited = L.length ? Math.min(60, (now - L[L.length - 1].t) / DAY) : 26 / Math.max(1, pace);
    return waited * needs(DRILL_SKILL[id]) * pace + (hash(id + day) % 100) / 20;
  };
  for (const id of ids.slice().sort((a, b) => score(b) - score(a))) {
    if (out.length >= n) break;
    if (used.has(DRILL_SKILL[id])) continue;
    used.add(DRILL_SKILL[id]);
    out.push(id);
  }
  return out;
}
/**
 * The baseline test that's waiting, or 0. The first one is offered on day two and stays on the list for a week. It's
 * always open on the Tests page.
 */
export function testFor(d: number): number {
  if (d > 1 && d < 9 && !S.tests[1] && !isDark(d) && (sv().noTest || 0) < 3) return 1;
  return TEST_DAYS.slice(1).find(t => d >= t && d < t + 4 && !S.tests[t]) || 0;
}
/** About how long something on the list takes, in minutes. */
export function itemMinutes(i: string, drillMins: (id: string) => number = () => 4): number {
  const [k, id] = i.split(':');
  if (k === 'scene' || k === 'back' || k === 'again') return sceneBy(id)?.minutes || 5;
  if (k === 'drill') return drillMins(id);
  if (k === 'notes') return (S.today as Today | null)?.short ? 2 : 3; // on a short day it's only the question
  return ({ test: 16, due: 3, moment: 1, week: 5 } as Record<string, number>)[k] ?? 2;
}
/**
 * Played simulations worth doing again: the ones that went the worst and have waited the longest, and that are about
 * one of these skills or themes if there are any.
 */
export function pickAgain(n: number, not: string[] = [], theme: string[] = [], skills: string[] = []): string[] {
  const fits = new Map(cards().map(c => [c.id, c.fits]));
  const score = (id: string) => {
    const p = S.scenes[id].plays,
      wait = (Date.now() - p[p.length - 1].t) / DAY;
    return (
      (1 - S.scenes[id].best) * 60 +
      Math.min(40, wait) -
      (wait < 7 ? 60 : 0) -
      (UNGRADED.has(id) ? 30 : 0) +
      (theme.some(k => fits.get(id)!.includes(k)) ? 12 : 0) +
      (skills.some(k => sceneBy(id).skills.includes(k)) ? 40 : 0)
    );
  };
  return Object.keys(S.scenes)
    .filter(id => fits.has(id) && id !== FINALE && !not.includes(id) && !backs().some(b => b.id === id))
    .sort((a, b) => score(b) - score(a))
    .slice(0, n);
}
/** What was never played, for the days after ninety. */
export function nextLeft(): string | undefined {
  const n = ninety(),
    C = new Map(cards().map(c => [c.id, c])),
    left = [...n.days.slice(1).flat(), ...n.later].filter(id => C.has(id) && !played(id));
  const waits = (id: string) => {
    const s = C.get(id)!.story;
    return (
      (!!s && left.some(x => C.get(x)!.story?.name === s.name && C.get(x)!.story!.part < s.part)) ||
      !!C.get(id)!.wants?.some(([x, much]) => much > 100 && left.includes(x))
    );
  };
  return left.find(id => !waits(id));
}

let standIns: Record<string, string[]> = {};
/** Everything on one day, in order. */
export function sessionFor(d: number, drills: string[]): string[] {
  const dark = isDark(d),
    after = d > DAYS,
    redo = !!S.done[d],
    last = d === DAYS;
  let scenes: string[] = [];
  if (!dark && !after) {
    if (!redo && !last && scenesOf(d).some(played)) pullUp(d, 8);
    scenes = scenesOf(d).filter(id => sceneBy(id) && !hidden(sceneBy(id)) && (redo || last || !played(id)));
  } else if (!dark) {
    const due = dueBacks(),
      left = nextLeft();
    scenes = left
      ? [left]
      : pickAgain(
          1,
          due.map(b => b.id),
          ninety().themes[weekOf(d)] || [],
          due.slice(0, 2).map(skillOf),
        );
  }

  const most = dark
    ? { moments: 6, whole: 2, swap: false }
    : after
      ? { moments: 4, whole: 1, swap: false }
      : { moments: 4, whole: 1, swap: !redo };
  const back = comeBack(d, scenes, most);
  scenes = back.scenes;
  standIns = back.for;
  const waiting = () => {
    const has = new Set([...back.extra.map(x => x.split(':')[1]), ...Object.values(standIns).flat(), ...scenes]);
    return dueBacks().filter(b => !has.has(b.id));
  };
  // When it piles up, something new makes room. Not in the last days, because there's nowhere left to move it to.
  if (!dark && !redo && d < DAYS - 8 && waiting().length && scenes.length > 1) {
    const out = scenes
      .slice()
      .reverse()
      .find(id => !standIns[id] && !sceneBy(id).story);
    if (out) {
      putOff([out], d);
      scenes = scenes.filter(x => x !== out);
      back.extra.push(
        ...waiting()
          .slice(0, 5)
          .map(b => (canReplay(b) ? 'moment:' : 'back:') + b.id),
      );
    }
  }
  if (!scenes.length && !dark && !back.extra.some(x => x.startsWith('back:')))
    scenes = pickAgain(
      1,
      back.extra.map(x => x.split(':')[1]),
      ninety().themes[weekOf(d)] || [],
    );

  const one = scenes.map(id => (played(id) && !redo && !last ? 'again:' : 'scene:') + id);
  // A day should take about half an hour, so on a full one there's only one drill, and on a very full one there's none.
  const rest = [...one, ...back.extra].reduce((a, i) => a + itemMinutes(i), 0) + (dark ? 10 : 8),
    full = rest > (dark ? 17 : 23.5);
  // The baseline test only comes on a day that has room for it. It's always open on the Tests page.
  const waits = redo || dark ? 0 : testFor(d),
    test = waits && rest + itemMinutes('test') <= 38 ? waits : 0;
  const howMany = test || rest > 31 ? 0 : d === 1 || after || full ? 1 : 2,
    D = chooseDrills(drills, howMany, d).map(x => 'drill:' + x);
  if (dark) return [...(after ? [] : ['breath']), 'due', D[0], ...back.extra, D[1], 'week'].filter(Boolean);
  if (after) return ['due', ...one, ...back.extra, ...D, ...(test ? ['test:' + test] : []), 'notes'];
  if (d === 1) return [one[0], D[0], ...one.slice(1), 'notes'].filter(Boolean); // the very first thing is a conversation
  return [
    ...(last ? [] : ['breath']),
    'due',
    one[0],
    D[0],
    ...back.extra,
    one[1],
    D[1],
    ...one.slice(2),
    ...(test ? ['test:' + test] : []),
    'notes',
  ].filter(Boolean);
}
/**
 * Today's list. Made when somebody first looks at it. If nothing's been done yet and it's another date by now, it gets
 * made again, because by now something may be ready to come back. The same if the player wants to work on something
 * else now. If the day was already going, what's ready gets added.
 */
export function todayList(drills: string[]): Today {
  const t = S.today as Today | null,
    k = dkey();
  const stale =
    !!t && !t.complete.length && !t.short && ((!!t.made && t.made !== k) || (!!t.wish && t.wish !== wishes()));
  if (!t || t.day !== S.day || stale) {
    S.today = {
      day: S.day,
      items: sessionFor(S.day, drills),
      complete: [],
      made: k,
      wish: wishes(),
      for: standIns,
    } as Today;
    save();
    return S.today as Today;
  }
  if (t.made !== k) {
    const has = new Set([...t.items.map(i => i.split(':')[1]), ...Object.values(t.for || {}).flat()]),
      more = t.made
        ? dueBacks()
            .filter(b => !has.has(b.id))
            .slice(0, 4)
            .map(b => (canReplay(b) ? 'moment:' : 'back:') + b.id)
        : [];
    t.items.splice(Math.max(0, t.items.length - 1), 0, ...more);
    t.made = k;
    save();
  }
  return t;
}
/** Ten minutes: something quick, one short drill, and what's due. Everything else moves to other days. */
export function shortDay(drills: string[], mins: (id: string) => number) {
  const t = todayList(drills),
    d = S.day,
    quick = (id: string) => !!sceneBy(id)?.quick,
    planned = t.items.filter(i => i.startsWith('scene:') && !t.complete.includes(i)).map(i => i.slice(6)),
    n = ninety();
  let one = planned.find(quick);
  if (!one && d < DAYS && !isDark(d)) {
    // the next quick one that can be here moves to today
    const { b, at } = board();
    one = Object.keys(n.at)
      .filter(id => quick(id) && !played(id) && n.at[id] > d && !S.done[n.at[id]] && b.allowed(at.get(id)!, d))
      .sort((a, c) => n.at[a] - n.at[c])[0];
    if (one) {
      b.put(at.get(one)!, d);
      keepBoard(b);
    }
  }
  const fast = !!one;
  one ||= planned.slice().sort((a, b) => sceneBy(a).minutes - sceneBy(b).minutes)[0];
  const rest = planned.filter(id => id !== one);
  if (rest.length && d < DAYS) putOff(rest, d);
  const stands = one ? t.for?.[one] || [] : [],
    M = dueBacks()
      .filter(b => canReplay(b) && !stands.includes(b.id))
      .slice(0, fast ? 3 : 1)
      .map(b => 'moment:' + b.id);
  const D =
    fast && M.length < 2
      ? chooseDrills(
          drills.filter(x => mins(x) <= 3),
          1,
          d,
        ).map(x => 'drill:' + x)
      : [];
  const left = [
    ...(one ? ['scene:' + one] : t.items.filter(i => /^(again|back)/.test(i)).slice(0, 1)),
    ...D,
    'due',
    ...M,
    isDark(d) ? 'week' : 'notes',
  ];
  t.items = [...t.items.filter(i => t.complete.includes(i)), ...left.filter(i => !t.complete.includes(i))];
  t.short = true;
  t.for = one && t.for?.[one] ? { [one]: t.for[one] } : {};
  save();
}
/**
 * Takes something off today's list. A new simulation moves to a later day (that day is returned), the first test waits
 * for tomorrow, and the rest can be left out once.
 */
export function skip(item: string): number {
  const t = S.today as Today,
    [k, id] = item.split(':');
  t.items = t.items.filter(i => i !== item);
  if (t.for) delete t.for[id];
  if (k === 'test') sv().noTest = (sv().noTest || 0) + 1; // offered on three days, and after that only on the Tests page
  save();
  return k === 'scene' && S.day < DAYS && !S.done[S.day] ? putOff([id], S.day) : 0;
}
/** Something else instead of this. Returns the new item, or null if there's nothing else. */
export function swap(item: string, drills: string[]): string | null {
  const t = S.today as Today,
    [k, id] = item.split(':'),
    i = t.items.indexOf(item),
    not = (t.not ||= []);
  const here = t.items.map(x => x.split(':')[1]).filter(Boolean);
  let to = '';
  not.push(id);
  if (k === 'scene' && S.day < DAYS) {
    const L = insteadOf(id, S.day, here),
      next = L.find(x => !not.includes(x)) || L[0];
    if (next) {
      trade(id, next);
      to = 'scene:' + next;
      const f = t.for?.[id];
      if (f) {
        delete t.for![id];
        const fit = f.filter(b => (sceneBy(next).skills || []).includes(skillOf(backs().find(y => y.id === b)!)));
        if (fit.length) t.for![next] = fit;
      }
    }
  } else if (k === 'drill') {
    const next =
      chooseDrills(
        drills.filter(x => !here.includes(x) && !not.includes(x)),
        1,
        S.day,
      )[0] ||
      chooseDrills(
        drills.filter(x => !here.includes(x)),
        1,
        S.day,
      )[0];
    if (next) to = 'drill:' + next;
  } else {
    const b = backs().find(x => x.id === id),
      next = pickAgain(4, [...here, ...not])[0];
    if (b && k === 'moment') to = 'back:' + id;
    else if (next) to = 'again:' + next;
  }
  if (!to || i < 0) return null;
  t.items[i] = to;
  save();
  return to;
}
/** Which of today's things can be traded for something else. */
export const canSwap = (item: string) => {
  const [k, id] = item.split(':');
  return (
    k === 'drill' ||
    k === 'moment' ||
    k === 'back' ||
    k === 'again' ||
    (k === 'scene' && S.day < DAYS && !S.done[S.day] && !sceneBy(id)?.story)
  );
};

/**
 * The day is over. What was planned but not played goes to other days, and the next day that isn't done yet becomes
 * today. Returns false if this day had been done before.
 */
export function finishDay(): boolean {
  const d = S.day,
    before = !!S.done[d],
    t = S.today as Today | null;
  if (!before) {
    const left = d < DAYS ? scenesOf(d).filter(id => !played(id)) : [];
    S.done[d] = { t: Date.now(), items: (t?.day === d ? t.complete : []).slice(), mins: Math.round(S.mins) };
    S.stamp = dkey();
    if (left.length) putOff(left, d);
  }
  S.day = nextDay(d);
  S.today = null;
  save(true);
  return !before;
}
export const canAdvance = () => !S.set.limits || S.stamp !== dkey();
/**
 * The next day after `d` that isn't done. After the ninetieth it's one that was missed, and once there are none, the
 * days after ninety.
 */
export function nextDay(d: number): number {
  for (let x = d + 1; x <= DAYS; x++) if (!S.done[x]) return x;
  for (let x = 1; x <= DAYS; x++) if (!S.done[x]) return x;
  let x = Math.max(d, DAYS) + 1;
  while (S.done[x]) x++;
  return x;
}

// ---------- help fades ----------
/**
 * How far along somebody is: month one, two or three. Jumping to day 80 on the first evening doesn't count, and neither
 * does staying on day 1 for a hundred simulations.
 */
export function month(day = S.day): 0 | 1 | 2 {
  const far = Math.max(Math.min(day, Object.keys(S.done).length + 10), Object.keys(S.scenes).length / 2);
  return far <= 30 ? 0 : far <= 60 ? 1 : 2;
}
/**
 * Which choices ask for the player's own words before showing any. 'none': only where the script says so (month one).
 * 'big': at the big moments too (month two). 'all': everywhere (month three). Settings > Your answers still has the
 * last word.
 */
export const typeFirst = (day = S.day): 'none' | 'big' | 'all' => (['none', 'big', 'all'] as const)[month(day)];
/** Is this one of the big moments of its simulation? */
export const isBig = (choice: any, scene: any): boolean => bigMoments(scene).has(choice);
const bigOnes = new WeakMap<any, Set<any>>();
/**
 * The half of a simulation's choices where it matters the most what you say: the key one, and the ones with the most
 * riding on them.
 */
function bigMoments(scene: any): Set<any> {
  const known = bigOnes.get(scene);
  if (known) return known;
  const L: { step: any; much: number }[] = [],
    sum = (x: any): number => Object.values(x || {}).reduce((a: number, y: any) => a + y, 0) as number;
  const spread = (a: number[]) => Math.max(...a) - Math.min(...a);
  const walk = (steps: any[] = []) => {
    for (const s of steps) {
      if (s.k === 'choice')
        L.push({
          step: s,
          much:
            (s.key ? 100 : 0) +
            (s.typed ? 50 : 0) +
            spread(s.opts.map((o: any) => sum(o.score))) +
            spread(s.opts.map((o: any) => sum(o.bond))) * 0.7 +
            s.opts.filter((o: any) => o.set).length * 0.5,
        });
      for (const o of s.opts || []) walk(o.steps);
      for (const k of ['held', 'left', 'right', 'wrong']) walk(s[k]?.steps);
    }
  };
  for (const b of scene.order) walk(scene.beats[b]);
  const big = new Set(
    L.sort((a, b) => b.much - a.much)
      .slice(0, Math.ceil(L.length * 0.55))
      .map(x => x.step),
  );
  bigOnes.set(scene, big);
  return big;
}

// ---------- weeks ----------
const plain = (x: Date) =>
  `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const addDays = (k: string, n: number): string => {
  const [y, m, d] = k.split('-').map(Number);
  return plain(new Date(y, m - 1, d + n, 12));
};
/** 0 on a Monday, 6 on a Sunday. */
const weekday = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return (new Date(y, m - 1, d, 12).getDay() + 6) % 7;
};
/** Monday of the week a date is in. A day ends at four in the morning, and dkey knows that. */
export const mondayOf = (k: string): string => addDays(k, -weekday(k));
/** How many days a week, if nobody picked anything else. */
export const PACE = 4;
/** Every number the player picked, with the Monday it counts from. */
const paces = (): [string, number][] => sv().pace || [];
export const perWeek = (): number => paces()[paces().length - 1]?.[1] || PACE;
const paceIn = (monday: string): number => {
  let n = paces()[0]?.[1] || PACE;
  for (const [m, k] of paces()) if (m <= monday) n = k;
  return n;
};
/** Counts from this week on. Weeks that are over keep the number they had. */
export function setPerWeek(n: number) {
  const m = mondayOf(dkey());
  sv().pace = [...paces().filter(x => x[0] < m), [m, n]];
  save();
}
export interface Weeks {
  /** Days a week the player picked, how many it's been this week, and how many this week needs. */
  goal: number;
  now: number;
  need: number;
  /** Weeks in a row, the longest that ever was, and all the weeks that worked out. */
  row: number;
  best: number;
  good: number;
  /** Days played since the last week that didn't work out. */
  days: number;
}
/**
 * How the weeks add up. A week counts when it has as many days as the player picked. The first one only needs as many
 * as were left in it. The week that's still going can't break anything: it gets added as soon as it's there.
 */
export function weeks(date = dkey()): Weeks {
  const D = [...new Set(S.days)].filter(k => k <= date).sort(),
    start = D[0] || date,
    first = mondayOf(start),
    now = mondayOf(date),
    count: Record<string, number> = {};
  for (const k of D) count[mondayOf(k)] = (count[mondayOf(k)] || 0) + 1;
  const need = (m: string) => Math.min(paceIn(m), m === first ? 7 - weekday(start) : 7);
  let row = 0,
    best = 0,
    good = 0,
    days = 0;
  for (let m = first; m <= now; m = addDays(m, 7)) {
    const n = count[m] || 0;
    if (n >= need(m)) {
      row++;
      good++;
      days += n;
    } else if (m < now) {
      row = 0;
      days = 0;
    } else days += n;
    best = Math.max(best, row);
  }
  return { goal: perWeek(), now: count[now] || 0, need: need(now), row, best, good, days };
}
/** Days played without missing a week. Badges count this: a day off somebody planned isn't a miss. */
export const streak = (): number => weeks().days;

// ---------- nothing twice until everything's been seen ----------
/**
 * Picks something that hasn't been shown yet, the best fit first. Once everything has been seen, it starts over with
 * what was seen the longest ago.
 */
export function unseen(box: string, ids: string[], fit: (id: string) => number = () => 0): string {
  const seen: Record<string, number> = ((sv().shown ||= {})[box] ||= {}),
    fresh = ids.filter(i => !seen[i]);
  const L = fresh.length
    ? fresh
    : ids
        .slice()
        .sort((a, b) => seen[a] - seen[b])
        .slice(0, Math.max(1, Math.ceil(ids.length / 4)));
  const score = new Map(L.map(i => [i, fit(i) + (hash(i + S.born) % 97) / 1000]));
  return L.sort((a, b) => score.get(b)! - score.get(a)!)[0];
}
export const markSeen = (box: string, id: string) => {
  ((sv().shown ||= {})[box] ||= {})[id] = Date.now();
};

// ---------- real life ----------
/** "Did a real conversation happen this week?" One answer a week. `how` goes from 0, badly, to 4, really well. */
export interface Real {
  t: number;
  had: boolean;
  who?: string;
  how?: number;
  diff?: string;
}
export const reals = (): Real[] => sv().real || [];
export function answerReal(r: Real) {
  (sv().real ||= []).push(r);
  save();
}
/** Has it been a week since the last time? The first time comes after a few days. */
export function realDue(now = Date.now()): boolean {
  const L = reals(),
    days = Object.keys(S.done).length;
  return L.length ? now - L[L.length - 1].t > 6.4 * DAY : days >= 4 && now - S.born > 3.4 * DAY;
}
/**
 * Plans and missions stay open until they're answered. `ask` has the ones to ask about today: a day old or more, and
 * not asked about since the day before yesterday.
 */
export function openPlans(now = Date.now()) {
  const since = (x: any) => x.asked || x.t,
    open = (x: any) => !x.checked && !x.off && !x.done,
    sort = (L: any[]) => L.slice().sort((a, b) => since(a) - since(b));
  const plans = sort(S.plans.filter(open)),
    missions = sort(S.missions.filter(open));
  return {
    plans,
    missions,
    ask: sort([...plans, ...missions].filter(x => now - since(x) > (x.asked ? 1.6 : 0.4) * DAY)),
  };
}

// ---------- what's open ----------
/**
 * With limits on: three simulations open per area, then one more for each you finish. Anything the program has reached
 * is open.
 */
export function unlocked(id: string): boolean {
  if (!S.set.limits || S.set.unlock || S.scenes[id] || OWN[id]) return true;
  if (id === FINALE) return S.day >= DAYS;
  const d = dayOf(id);
  if (d && d <= S.day) return true;
  const sc = sceneBy(id),
    L = content.scenes.filter((s: any) => s.region === sc.region).sort(byOrder),
    done = L.filter((s: any) => S.scenes[s.id]).length;
  return L.indexOf(sc) < 3 + done;
}
export const byOrder = (a: any, b: any) => a.level - b.level || (dayOf(a.id) || 99) - (dayOf(b.id) || 99);
/** The last one is a surprise for day 90, unless there are no limits. */
export const listed = (s: any) => !hidden(s) && (s.id !== FINALE || !S.set.limits || !!S.done[DAYS]);
export const regionStats = (id: string) => {
  const l = content.scenes.filter((s: any) => s.region === id && listed(s));
  return { total: l.length, done: l.filter((s: any) => S.scenes[s.id]).length };
};
