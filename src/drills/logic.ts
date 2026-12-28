/**
 * Logic puzzles: who sits where, who brought what, who's lying, which box, what balances. Only makes them, never
 * touches the page.
 * Every puzzle is checked by trying everything it could be: exactly one answer fits all the clues.
 */
import { pick, shuffle } from '../core/dom';

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const PEOPLE = ['Ines', 'Kofi', 'Bao', 'Ruth', 'Omar', 'Lena', 'Petra', 'Yusuf', 'Hana', 'Mateus'];

/** Puts things in places. `at` says which place each thing has, starting with 0. */
export type At = Record<string, number>;
export interface Clue {
  t: string;
  f: (at: At) => boolean;
}
export interface Arrange {
  kind: 'arrange';
  level: number;
  intro: string;
  slots: string[];
  /** One row of things for every kind of thing that has to be placed. */ rows: string[][];
  clues: Clue[];
  answer: At;
  /** How many ways are left after each clue. */ left: number[];
}
export interface PickOne {
  kind: 'pick';
  level: number;
  look: 'boxes' | 'talk' | 'scales';
  intro: string;
  /** Who says it (or which box), and what. */ lines: [string, string][];
  scales?: Scale[];
  ask: string;
  options: string[];
  right: number;
  why: string;
  /** For every option, which of the lines would be true. */ table: boolean[][] | null;
  weights?: Record<string, number>;
}
export interface Scale {
  l: string[];
  r: string[];
}
export type Logic = Arrange | PickOne;

function perms<T>(l: T[]): T[][] {
  if (l.length < 2) return [l];
  return l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r]));
}
/** Every way to put each row of things into the places. */
export function ways(rows: string[][]): At[] {
  let out: At[] = [{}];
  for (const r of rows) {
    const P = perms(r);
    out = out.flatMap(a =>
      P.map(p => {
        const b = { ...a };
        p.forEach((x, i) => (b[x] = i));
        return b;
      }),
    );
  }
  return out;
}

// ---------- putting things in order ----------
/** The same few relations, in the words of each story. `a` and `b` are names the way they read in the sentence. */
interface Story {
  intro: string;
  slots: (n: number) => string[];
  before: (a: string, b: string) => string;
  next: (a: string, b: string) => string;
  apart: (a: string, b: string) => string;
  after: (a: string, b: string) => string;
  between: (a: string, b: string) => string;
  end: (a: string) => string;
  inside: (a: string) => string;
}
const STORIES: Story[] = [
  {
    intro: 'They\u2019re sitting side by side. Who sits where?',
    slots: n => Array.from({ length: n }, (_, i) => `Seat ${i + 1}`),
    before: (a, b) => `${a} is somewhere to the left of ${b}.`,
    next: (a, b) => `${a} and ${b} are next to each other.`,
    apart: (a, b) => `${a} is not next to ${b}.`,
    after: (a, b) => `${b} is right next to ${a}, on the right.`,
    between: (a, b) => `There\u2019s exactly one seat between ${a} and ${b}.`,
    end: a => `${a} is at one end.`,
    inside: a => `${a} is not at either end.`,
  },
  {
    intro: 'Everybody lives on a different floor. Who lives where?',
    slots: n => Array.from({ length: n }, (_, i) => `Floor ${i + 1}`),
    before: (a, b) => `${b} lives higher up than ${a}.`,
    next: (a, b) => `${a} and ${b} live one floor apart.`,
    apart: (a, b) => `${a} and ${b} have at least one floor between them.`,
    after: (a, b) => `${b} lives right above ${a}.`,
    between: (a, b) => `There\u2019s exactly one floor between ${a} and ${b}.`,
    end: a => `${a} lives at the very top or the very bottom.`,
    inside: a => `${a} has somebody above and somebody below.`,
  },
  {
    intro: 'They all ran the same race. Who finished when?',
    slots: n => ['1st', '2nd', '3rd', '4th', '5th', '6th'].slice(0, n),
    before: (a, b) => `${a} was faster than ${b}.`,
    next: (a, b) => `${a} and ${b} finished one after the other.`,
    apart: (a, b) => `At least one person finished between ${a} and ${b}.`,
    after: (a, b) => `${b} finished right after ${a}.`,
    between: (a, b) => `Exactly one person finished between ${a} and ${b}.`,
    end: a => `${a} was either first or last.`,
    inside: a => `${a} wasn\u2019t first and wasn\u2019t last.`,
  },
  {
    intro: 'Each of them has one shift this week. Who works which day?',
    slots: n => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].slice(0, n),
    before: (a, b) => `${a} works earlier in the week than ${b}.`,
    next: (a, b) => `${a} and ${b} work on days right next to each other.`,
    apart: (a, b) => `${a} and ${b} don\u2019t work on days right next to each other.`,
    after: (a, b) => `${b} works the day after ${a}.`,
    between: (a, b) => `There\u2019s exactly one day between ${a}\u2019s shift and ${b}\u2019s.`,
    end: a => `${a} has the first shift or the last one.`,
    inside: a => `${a} doesn\u2019t have the first shift or the last one.`,
  },
];
/** Everything true you could say about this answer. `w` is how much it gives away: 1 a little, 3 a lot. */
function facts(at: At, things: string[], n: number, s: Story, name: (x: string) => string): (Clue & { w: number })[] {
  const L: (Clue & { w: number })[] = [];
  for (const a of things) {
    const p = at[a],
      N = name(a);
    if (p === 0 || p === n - 1) L.push({ w: 2, t: s.end(N), f: q => q[a] === 0 || q[a] === n - 1 });
    else if (n > 3) L.push({ w: 1, t: s.inside(N), f: q => q[a] > 0 && q[a] < n - 1 });
  }
  for (const a of things)
    for (const b of things) {
      if (a === b) continue;
      const d = at[b] - at[a],
        A = name(a),
        B = name(b);
      if (d > 0) L.push({ w: 1, t: s.before(A, B), f: q => q[a] < q[b] });
      if (d === 1) L.push({ w: 3, t: s.after(A, B), f: q => q[b] - q[a] === 1 });
      if (a < b) {
        if (Math.abs(d) === 1) L.push({ w: 2, t: s.next(A, B), f: q => Math.abs(q[a] - q[b]) === 1 });
        else if (d) L.push({ w: 1, t: s.apart(A, B), f: q => Math.abs(q[a] - q[b]) > 1 });
        if (Math.abs(d) === 2) L.push({ w: 2, t: s.between(A, B), f: q => Math.abs(q[a] - q[b]) === 2 });
      }
    }
  return L;
}
/**
 * Picks clues until only one way is left, then throws out every clue that wasn't needed. Easy puzzles prefer clues that
 * say a lot.
 */
function clues(all: At[], L: (Clue & { w: number })[], want: number): Clue[] | null {
  let left = all;
  const out: Clue[] = [];
  for (const c of shuffle(L).sort(
    (a, b) => Math.abs(a.w - want) - Math.abs(b.w - want) + (Math.random() - 0.5) * 1.6,
  )) {
    const n = left.filter(c.f);
    if (n.length < left.length) {
      left = n;
      out.push(c);
    }
    if (left.length === 1) break;
  }
  if (left.length !== 1) return null;
  for (let i = out.length - 1; i >= 0; i--) {
    const o = out.filter((_, k) => k !== i);
    if (all.filter(a => o.every(c => c.f(a))).length === 1) out.splice(i, 1);
  }
  return out;
}
/** The clue that rules out the most comes first. That's the order the explanation goes in. */
function sorted(all: At[], cl: Clue[]): [Clue[], number[]] {
  let left = all;
  const rest = cl.slice(),
    out: Clue[] = [],
    n: number[] = [];
  while (rest.length) {
    rest.sort((a, b) => left.filter(a.f).length - left.filter(b.f).length);
    const c = rest.shift()!;
    left = left.filter(c.f);
    out.push(c);
    n.push(left.length);
  }
  return [out, n];
}
function finish(
  level: number,
  intro: string,
  slots: string[],
  rows: string[][],
  at: At,
  L: (Clue & { w: number })[],
  want: number,
  most: number,
): Arrange | null {
  const all = ways(rows),
    c = clues(all, L, want);
  if (!c || c.length > most) return null;
  const [o, left] = sorted(all, c);
  return { kind: 'arrange', level, intro, slots, rows, clues: o, answer: at, left };
}
const place = (rows: string[][]): At => {
  const at: At = {};
  for (const r of rows) shuffle(r).forEach((x, i) => (at[x] = i));
  return at;
};

function line(level: number, n: number, want: number): Arrange | null {
  const s = pick(STORIES),
    P = shuffle(PEOPLE).slice(0, n),
    at = place([P]);
  return finish(
    level,
    s.intro,
    s.slots(n),
    [P],
    at,
    facts(at, P, n, s, x => x),
    want,
    6,
  );
}
/** Who brought what. The places are people here. */
const BRING = [
  {
    intro: 'Everybody brought something different. Who brought what?',
    did: 'brought',
    didnt: 'didn\u2019t bring',
    the: 'the ',
    things: ['soup', 'salad', 'bread', 'pie', 'cheese', 'olives'],
  },
  {
    intro: 'Everybody has a different pet. Who has which one?',
    did: 'has',
    didnt: 'doesn\u2019t have',
    the: 'the ',
    things: ['dog', 'cat', 'parrot', 'turtle', 'rabbit', 'snake'],
  },
  {
    intro: 'They took different ways to get here. Who came how?',
    did: 'came by',
    didnt: 'didn\u2019t come by',
    the: '',
    things: ['bus', 'bike', 'train', 'car', 'taxi', 'boat'],
  },
];
function match(level: number, n: number, ifs: boolean): Arrange | null {
  const B = pick(BRING),
    P = shuffle(PEOPLE).slice(0, n),
    T = shuffle(B.things).slice(0, n),
    at = place([T]);
  const L: (Clue & { w: number })[] = [],
    has = (i: number) => T.find(t => at[t] === i)!;
  P.forEach((p, i) => {
    const mine = has(i);
    for (const t of T)
      if (t !== mine) {
        L.push({ w: 1, t: `${p} ${B.didnt} ${B.the}${t}.`, f: q => q[t] !== i });
        L.push({
          w: 2,
          t: `${p} ${B.did} ${B.the}${[mine, t].sort().join(` or ${B.the}`)}.`,
          f: q => q[t] === i || q[mine] === i,
        });
        for (const u of T)
          if (u > t && u !== mine)
            L.push({ w: 2, t: `${p} ${B.didnt} ${B.the}${t} or ${B.the}${u}.`, f: q => q[t] !== i && q[u] !== i });
      }
    if (ifs)
      for (let j = 0; j < n; j++)
        if (j !== i) {
          const theirs = has(j);
          for (const t of T) {
            const holds = t !== mine;
            if (holds)
              for (const u of T)
                if (u !== t)
                  L.push({
                    w: 1,
                    t: `If ${p} ${B.did} ${B.the}${t}, then ${P[j]} ${B.did} ${B.the}${u}.`,
                    f: q => q[t] !== i || q[u] === j,
                  });
            if (!holds)
              L.push({
                w: 2,
                t: `If ${p} ${B.did} ${B.the}${t}, then ${P[j]} ${B.did} ${B.the}${theirs}.`,
                f: q => q[t] !== i || q[theirs] === j,
              });
          }
        }
  });
  const a = finish(level, B.intro, P, [T], at, L, ifs ? 1 : 2, 6);
  return a && (!ifs || a.clues.some(c => c.t.startsWith('If '))) ? a : null;
}
/** Two things to work out at once: who sits where, and who has which drink. */
function both(level: number, n: number): Arrange | null {
  const s = STORIES[0],
    P = shuffle(PEOPLE).slice(0, n),
    D = shuffle(['tea', 'coffee', 'soda', 'juice', 'water']).slice(0, n),
    at = place([P, D]);
  const who = (x: string) => (D.includes(x) ? `whoever has the ${x}` : x),
    cap = (t: string) => t[0].toUpperCase() + t.slice(1);
  const L = facts(at, [...P, ...D], n, s, who)
    .filter(c => /whoever/.test(c.t))
    .map(c => ({ ...c, t: cap(c.t) }));
  for (const p of P)
    for (const d of D)
      L.push(
        at[p] === at[d]
          ? { w: 3, t: `${p} has the ${d}.`, f: q => q[p] === q[d] }
          : { w: 1, t: `${p} doesn\u2019t have the ${d}.`, f: q => q[p] !== q[d] },
      );
  L.push(...facts(at, P, n, s, x => x));
  return finish(
    level,
    'They\u2019re sitting side by side, and everybody has a different drink. Who sits where, and with what?',
    s.slots(n),
    [P, D],
    at,
    L,
    2,
    7,
  );
}

// ---------- signs, and people who say things ----------
/**
 * `f` tells if it's true when the key is in box `p`, or when person `p` did it. `about` is another line this one talks
 * about.
 */
interface Said {
  t: string;
  f: (p: number) => boolean;
  about?: number;
}
const truth = (S: Said[], p: number) => {
  const base = S.map(s => (s.about === undefined ? s.f(p) : false));
  return S.map((s, i) => (s.about === undefined ? base[i] : !base[s.about]));
};
const COUNT = ['None', 'Only one', 'Exactly two', 'Exactly three'],
  WORD = ['none', 'one', 'two', 'three', 'all four'];
/** "one or three", from how many lines would be true (or lies) for all the other answers. */
const others = (table: boolean[][], right: number, want: boolean) =>
  [...new Set(table.filter((_, i) => i !== right).map(t => t.filter(x => x === want).length))]
    .sort()
    .map(n => WORD[n])
    .join(' or ');
function boxes(level: number, n: number, k: number, meta: boolean): PickOne | null {
  const B = ['A', 'B', 'C', 'D'].slice(0, n);
  const all: (i: number) => Said[] = i => {
    const L: Said[] = [
      { t: 'It\u2019s in here.', f: p => p === i },
      { t: 'It\u2019s not in here.', f: p => p !== i },
    ];
    B.forEach((b, j) => {
      if (j !== i) {
        L.push({ t: `It\u2019s in ${b}.`, f: p => p === j }, { t: `It\u2019s not in ${b}.`, f: p => p !== j });
        if (meta) L.push({ t: `The sign on ${b} is wrong.`, f: () => false, about: j });
        for (let m = j + 1; m < n; m++)
          if (m !== i && n > 3) L.push({ t: `It\u2019s in ${b} or ${B[m]}.`, f: p => p === j || p === m });
      }
    });
    return L;
  };
  const S = B.map((_, i) => pick(all(i)));
  if (
    new Set(S.map(s => s.t)).size < n ||
    (meta && S.filter(s => s.about !== undefined).length !== 1) ||
    S.some(s => s.about !== undefined && S[s.about].about !== undefined)
  )
    return null;
  const table = B.map((_, p) => truth(S, p)),
    ok = table.map(t => t.filter(Boolean).length === k);
  if (ok.filter(Boolean).length !== 1) return null;
  const right = ok.indexOf(true);
  if (table.every((t, i) => i === right || t.every((v, j) => v === table[right][j]))) return null;
  return {
    kind: 'pick',
    level,
    look: 'boxes',
    intro: `There\u2019s a key in one of these boxes. ${COUNT[k]} of the signs ${k === 1 ? 'is' : 'are'} true.`,
    lines: B.map((b, i) => [b, S[i].t]),
    ask: 'Where\u2019s the key?',
    options: B.map(b => `Box ${b}`),
    right,
    table,
    why: `With the key in ${B[right]}, ${k === 1 ? 'one sign is' : `${WORD[k]} signs are`} true, like it says. Anywhere else, it\u2019s ${others(table, right, true)}.`,
  };
}
const DEED = [
  ['broke the window', 'It was {x}.', 'It wasn\u2019t me.', 'It wasn\u2019t {x}.'],
  ['ate the last piece of cake', '{x} ate it.', 'I didn\u2019t eat it.', '{x} didn\u2019t eat it.'],
  ['left the door open', 'It was {x}.', 'It wasn\u2019t me.', 'It wasn\u2019t {x}.'],
];
function talk(level: number, n: number, lies: number, meta: boolean): PickOne | null {
  const P = shuffle(PEOPLE).slice(0, n),
    D = pick(DEED);
  const S = P.map((_, i): Said => {
    const o = shuffle([...P.keys()].filter(j => j !== i))[0],
      r = Math.random();
    if (meta && r < 0.3) return { t: `${P[o]} is lying.`, f: () => false, about: o };
    return r < 0.55
      ? { t: D[1].replace('{x}', P[o]), f: p => p === o }
      : r < 0.78
        ? { t: D[2], f: p => p !== i }
        : { t: D[3].replace('{x}', P[o]), f: p => p !== o };
  });
  if (
    S.some(s => s.about !== undefined && S[s.about].about !== undefined) ||
    (meta && !S.some(s => s.about !== undefined))
  )
    return null;
  const table = P.map((_, p) => truth(S, p)),
    ok = table.map(t => t.filter(x => !x).length === lies);
  if (ok.filter(Boolean).length !== 1) return null;
  const right = ok.indexOf(true);
  return {
    kind: 'pick',
    level,
    look: 'talk',
    intro: `One of them ${D[0]}. ${COUNT[lies]} of them ${lies === 1 ? 'is' : 'are'} lying.`,
    lines: P.map((p, i) => [p, S[i].t]),
    ask: `Who ${D[0]}?`,
    options: P,
    right,
    table,
    why: `If it was ${P[right]}, ${lies === 1 ? 'one person is' : `${WORD[lies]} people are`} lying, like it says. With anybody else, it\u2019s ${others(table, right, false)}.`,
  };
}

// ---------- scales ----------
/** Two scales that balance. How many circles weigh as much as a triangle? */
function scales(level: number, hard: boolean): PickOne | null {
  const s = ri(2, 4),
    t = ri(2, 7);
  if (s === t) return null;
  const W: Record<string, number> = { circle: 1, square: s, triangle: t };
  const rep = (x: string, n: number) => Array(n).fill(x) as string[];
  const weigh = (l: string[]) => l.reduce((a, x) => a + W[x], 0);
  const all: Scale[] = [];
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < 3; b++)
      for (let c = 0; c < 4; c++)
        for (let d = 0; d < 3; d++)
          for (let e = 0; e < 3; e++) {
            const l = [...rep('square', b), ...rep('circle', a)],
              r = [...rep('triangle', e), ...rep('square', d), ...rep('circle', c)];
            if (!l.length || !r.length || l.length + r.length > (hard ? 7 : 5) || weigh(l) !== weigh(r)) continue;
            if ((b && d) || (a && c && !hard)) continue;
            if (!b && !d && !e) continue;
            all.push({ l, r });
          }
  const two = shuffle(all).slice(0, 2);
  if (two.length < 2) return null;
  if (
    hard &&
    two.some(
      q => [q.l, q.r].some(x => x.length === 1 && x[0] === 'triangle') && [...q.l, ...q.r].every(x => x !== 'square'),
    )
  )
    return null;
  // the two scales have to pin the weights down: try every other pair of weights
  let n = 0;
  for (let x = 0.5; x <= 12; x += 0.5)
    for (let y = 0.5; y <= 12; y += 0.5) {
      const V: Record<string, number> = { circle: 1, square: x, triangle: y },
        w = (l: string[]) => l.reduce((a, q) => a + V[q], 0);
      if (two.every(q => Math.abs(w(q.l) - w(q.r)) < 1e-9)) n++;
    }
  if (n !== 1) return null;
  if (!two.some(q => [...q.l, ...q.r].includes('triangle')) || !two.some(q => [...q.l, ...q.r].includes('square')))
    return null;
  if (two.some(q => !q.r.includes('square') && !q.l.includes('square'))) return null;
  const lo = pick([0, 1, 2, 3]),
    o = Array.from({ length: 4 }, (_, i) => t - lo + i);
  if (o[0] < 1) return null;
  return {
    kind: 'pick',
    level,
    look: 'scales',
    intro: 'Both scales balance.',
    lines: [],
    scales: two,
    ask: 'How many circles weigh the same as one triangle?',
    options: o.map(String),
    right: o.indexOf(t),
    table: null,
    weights: W,
    why: `If a circle weighs 1, a square weighs ${s} and a triangle weighs ${t}. Then both scales come out even.`,
  };
}

const RECIPES: [number, number, string, () => Logic | null][] = [
  [1, 2.4, 'line', () => line(1, 3, 3)],
  [1, 2.4, 'match', () => match(1, 3, false)],
  [1.6, 3.2, 'boxes', () => boxes(2, 3, 1, false)],
  [1.6, 3.2, 'line', () => line(2, 4, 2)],
  [2, 3.6, 'match', () => match(2, 4, false)],
  [2, 4, 'scales', () => scales(3, false)],
  [2.4, 4.4, 'talk', () => talk(3, 3, 1, false)],
  [3, 4.6, 'line', () => line(3, 5, 2)],
  [3.4, 5.4, 'match', () => match(4, 4, true)],
  [3.4, 5.4, 'boxes', () => boxes(4, 4, 1, false)],
  [3.6, 5.6, 'both', () => both(4, 3)],
  [3.8, 6.1, 'talk', () => talk(4, 4, 1, true)],
  [4.2, 6.1, 'scales', () => scales(5, true)],
  [4.4, 6.1, 'line', () => line(5, 5, 1)],
  [5, 6.1, 'both', () => both(6, 4)],
  [5, 6.1, 'line', () => line(6, 6, 1)],
  [5, 6.1, 'boxes', () => boxes(6, 4, 2, true)],
  [5, 6.1, 'talk', () => talk(6, 4, 2, true)],
  [5, 6.1, 'match', () => match(6, 5, true)],
];
export const LOGIC_KINDS = [...new Set(RECIPES.map(r => r[2]))];
/** One puzzle at this level (1 to 6), of a kind that isn't in `not` if there is one. */
export function logic(level: number, not: string[] = []): Logic & { type: string } {
  const l = Math.min(6, Math.max(1, level)),
    fit = RECIPES.filter(([a, b]) => l >= a && l < b),
    other = fit.filter(r => !not.includes(r[2]));
  const from = shuffle(other.length ? other : fit);
  for (let i = 0; i < 4000; i++) {
    const r = from[Math.floor(i / 300) % from.length],
      p = r[3]();
    if (p) return { ...p, type: r[2] };
  }
  return logic(1);
}
