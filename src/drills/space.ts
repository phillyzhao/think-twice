/**
 * Shapes made of cubes, and paper that gets folded and punched. Makes the puzzles and draws them. Never touches the
 * page.
 */
import { pick, shuffle } from '../core/dom';

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

// ---------- cubes ----------
export type Cube = [number, number, number];
/** A turn in space, as three rows of three numbers. */
export type Turn = number[][];
const DIRS: Cube[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const step = (a: Cube, d: Cube): Cube => [a[0] + d[0], a[1] + d[1], a[2] + d[2]];
/** A chain of `n` cubes that bends now and then. */
function chain(n: number): Cube[] {
  const s: Cube[] = [[0, 0, 0]],
    has = new Set(['0,0,0']);
  let cur = s[0],
    d = pick(DIRS);
  while (s.length < n) {
    if (Math.random() < 0.42) d = pick(DIRS.filter(x => !(x[0] === -d[0] && x[1] === -d[1] && x[2] === -d[2])));
    const q = step(cur, d);
    if (has.has(q.join())) {
      d = pick(DIRS);
      cur = pick(s);
      continue;
    }
    s.push(q);
    has.add(q.join());
    cur = q;
  }
  return s;
}
/** The same text for the same shape, wherever it is. */
export const canon = (s: Cube[]) => {
  const m = [0, 1, 2].map(i => Math.min(...s.map(q => q[i])));
  return s
    .map(q => q.map((x, i) => x - m[i]).join())
    .sort()
    .join('|');
};
const X = (q: Cube): Cube => [q[0], -q[2], q[1]],
  Y = (q: Cube): Cube => [q[2], q[1], -q[0]];
/** All 24 ways to turn a cube. */
export const TURNS: ((q: Cube) => Cube)[] = (() => {
  const o: ((q: Cube) => Cube)[] = [],
    seen = new Set<string>();
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < 4; b++)
      for (let c = 0; c < 4; c++) {
        const f = (q: Cube) => {
          for (let i = 0; i < a; i++) q = X(q);
          for (let i = 0; i < b; i++) q = Y(q);
          for (let i = 0; i < c; i++) q = X(q);
          return q;
        };
        const k = f([1, 2, 3]).join();
        if (!seen.has(k)) {
          seen.add(k);
          o.push(f);
        }
      }
  return o;
})();
export const flip = (x: Cube[]) => x.map(q => [-q[0], q[1], q[2]] as Cube);
/** Does its mirror image differ from it, however you turn it? */
export const twisted = (s: Cube[]) => {
  const m = canon(flip(s));
  return !TURNS.some(r => canon(s.map(r)) === m);
};
/** Four cubes are too few: apart from its mirror image, there's nothing else that could be mistaken for it. */
const FEWEST = 5;
/** The right shape first, then its mirror image, a near miss with one cube somewhere else, and the mirror image of that. No odd one out:
    which of the two shapes is the right one is a coin toss, so the four choices alone don't give anything away. */
export function turnChoices(n: number): Cube[][] {
  for (;;) {
    const s = chain(Math.max(FEWEST, n));
    if (!twisted(s)) continue;
    const keys = new Set([canon(s), canon(flip(s))]);
    for (let t = 0; t < 300; t++) {
      const b = s.slice(0, -1),
        q = step(pick(b), pick(DIRS));
      if (b.some(x => x.join() === q.join())) continue;
      const near = [...b, q];
      if (twisted(near) && !TURNS.some(r => keys.has(canon(near.map(r)))))
        return Math.random() < 0.5 ? [s, flip(s), near, flip(near)] : [near, flip(near), s, flip(s)];
    }
  }
}
/** How well you can see every cube from here: the smallest distance between two cube centers in the picture. */
export function clear(s: Cube[], t: Turn): number {
  const P = s.map(q => [0, 1].map(i => t[i][0] * q[0] + t[i][1] * q[1] + t[i][2] * q[2]));
  let m = 9;
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) m = Math.min(m, Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]));
  return m;
}
export const spin = (rx: number, ry: number, rz: number): Turn => {
  const [a, b, c] = [rx, ry, rz],
    [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  return times(
    [
      [1, 0, 0],
      [0, ca, -sa],
      [0, sa, ca],
    ],
    times(
      [
        [cb, 0, sb],
        [0, 1, 0],
        [-sb, 0, cb],
      ],
      [
        [cc, -sc, 0],
        [sc, cc, 0],
        [0, 0, 1],
      ],
    ),
  );
};
export const times = (a: Turn, b: Turn): Turn =>
  a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
/** One of the 24 turns as numbers. */
export const asTurn = (f: (q: Cube) => Cube): Turn => {
  const c = (
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ] as Cube[]
  ).map(f);
  return [0, 1, 2].map(i => [c[0][i], c[1][i], c[2][i]]);
};
/** Part of the way from one turn to another, around the shortest axis. */
export function between(a: Turn, b: Turn, k: number): Turn {
  const T = (m: Turn) => [0, 1, 2].map(i => [0, 1, 2].map(j => m[j][i])),
    d = times(b, T(a)),
    c = Math.max(-1, Math.min(1, (d[0][0] + d[1][1] + d[2][2] - 1) / 2)),
    w = Math.acos(c);
  if (w < 1e-4) return b;
  let u = [d[2][1] - d[1][2], d[0][2] - d[2][0], d[1][0] - d[0][1]];
  let L = Math.hypot(...u);
  if (L < 1e-3) {
    const i = [0, 1, 2].reduce((p, q) => (d[q][q] > d[p][p] ? q : p), 0);
    u = [0, 1, 2].map(j => (i === j ? d[i][i] + 1 : d[i][j]));
    L = Math.hypot(...u);
  }
  u = u.map(x => x / L);
  const t = w * k,
    s = Math.sin(t),
    C = Math.cos(t),
    v = 1 - C,
    [x, y, z] = u;
  return times(
    [
      [C + x * x * v, x * y * v - z * s, x * z * v + y * s],
      [y * x * v + z * s, C + y * y * v, y * z * v - x * s],
      [z * x * v - y * s, z * y * v + x * s, C + z * z * v],
    ],
    a,
  );
}
const FACES: [Cube, Cube, Cube][] = [
  [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
];
const mixTo = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16),
    f = (v: number) => Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
/** Draws the shape as seen from the front, in a 200 by 200 box. Far cubes first. Light comes from the upper left. */
export function drawCubes(s: Cube[], t: Turn, color: string): string {
  const mid = [0, 1, 2].map(i => (Math.min(...s.map(q => q[i])) + Math.max(...s.map(q => q[i]))) / 2);
  const at = (q: number[]) => t.map(r => r[0] * q[0] + r[1] * q[1] + r[2] * q[2]);
  const R = Math.max(...s.map(q => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]))) + 0.87,
    D = 7.5 + R * 2,
    F = ((100 * Math.sqrt(D * D - R * R)) / R) * 0.97;
  const has = new Set(s.map(q => q.join())),
    out: { z: number; svg: string }[] = [];
  const P = (q: number[]) => {
    const [x, y, z] = at(q),
      k = F / (D - z);
    return [100 + x * k, 100 - y * k];
  };
  for (const q of s)
    for (const [n, u, v] of FACES)
      for (const sg of [1, -1]) {
        if (has.has([q[0] + n[0] * sg, q[1] + n[1] * sg, q[2] + n[2] * sg].join())) continue;
        const c = q.map((x, i) => x - mid[i] + n[i] * 0.5 * sg),
          N = at(n.map(x => x * sg)),
          V = at(c);
        if (N[0] * -V[0] + N[1] * -V[1] + N[2] * (D - V[2]) <= 0) continue;
        const corner = (a: number, b: number) => P(c.map((x, i) => x + u[i] * a * 0.5 + v[i] * b * 0.5));
        const pts = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
        const light = Math.max(0, N[0] * -0.42 + N[1] * 0.72 + N[2] * 0.55);
        const k = 0.4 + 0.86 * light;
        out.push({
          z: V[2],
          svg: `<path d="M${pts.map(p => p.map(x => x.toFixed(1)).join(' ')).join('L')}z" fill="${mixTo(color, k)}" stroke="#0a121a" stroke-width="2" stroke-linejoin="round"/>`,
        });
      }
  return out
    .sort((a, b) => a.z - b.z)
    .map(f => f.svg)
    .join('');
}

// ---------- paper ----------
/** What's left of the sheet after a fold, in quarters of the sheet, and which side was folded over. */
export interface Fold {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  f: '' | 'L' | 'R' | 'T' | 'B';
}
export interface FoldPuzzle {
  steps: Fold[];
  holes: [number, number][];
  ans: string[];
  opts: string[][];
}
/** Where the holes are after the last `open` folds have been undone. */
export function unfold(steps: Fold[], holes: [number, number][], open: number): string[] {
  let H = holes.slice();
  for (let k = steps.length - 1; k > 0 && open > 0; k--, open--) {
    const s = steps[k - 1],
      f = steps[k].f,
      mx = s.x0 + s.x1 - 1,
      my = s.y0 + s.y1 - 1;
    H = H.concat(H.map(([a, b]) => (f === 'L' || f === 'R' ? [mx - a, b] : [a, my - b]) as [number, number]));
  }
  return [...new Set(H.map(q => q.join()))].sort();
}
/**
 * Four hole patterns: the right one and three made by mistakes people really make (mirrored the wrong way, the wrong
 * distance from the fold, folded the other way). No pattern looks more like the others than the rest do. Fewer than
 * four if this pattern can't be confused with anything.
 */
export function foldChoices(ans: string[]): string[][] {
  type P = [number, number];
  const near = (v: number) => (v < 2 ? 1 - v : 5 - v),
    M: ((p: P) => P)[] = [
      ([a, b]) => [3 - a, b],
      ([a, b]) => [a, 3 - b],
      ([a, b]) => [near(a), b],
      ([a, b]) => [a, near(b)],
      ([a, b]) => [b, a],
    ];
  const key = (x: string[]) => x.join(';'),
    L = new Map([[key(ans), ans]]);
  for (const x of L.values())
    for (const f of M) {
      const y = x.map(q => f(q.split(',').map(Number) as P).join()).sort();
      if (!L.has(key(y))) L.set(key(y), y);
    }
  const O = [...L.values()],
    like = O.map(x => O.map(y => x.filter(q => y.includes(q)).length)),
    ok: number[][] = [];
  for (let i = 1; i < O.length; i++)
    for (let j = i + 1; j < O.length; j++)
      for (let k = j + 1; k < O.length; k++) {
        const q = [0, i, j, k],
          t = q.map(m => q.reduce((v, n) => v + like[m][n], 0));
        if (t.every(v => v === t[0])) ok.push(q);
      }
  return ok.length ? pick(ok).map(i => O[i]) : [ans];
}
/**
 * One puzzle at this level (1 to 8): how it's folded, where the holes go, what it looks like open, and four choices.
 */
export function foldPuzzle(l: number): FoldPuzzle {
  const folds = Math.min(3, Math.max(1, 1 + Math.floor(l / 2.6))),
    punches = l > 4 ? ri(1, 2) : 1;
  let x0 = 0,
    x1 = 4,
    y0 = 0,
    y1 = 4;
  const steps: Fold[] = [{ x0, x1, y0, y1, f: '' }];
  for (let k = 0; k < folds; k++) {
    const can: Fold['f'][] = [];
    if (x1 - x0 > 1) can.push('L', 'R');
    if (y1 - y0 > 1) can.push('T', 'B');
    const f = pick(can);
    if (f === 'L') x0 = (x0 + x1) / 2;
    if (f === 'R') x1 = (x0 + x1) / 2;
    if (f === 'T') y0 = (y0 + y1) / 2;
    if (f === 'B') y1 = (y0 + y1) / 2;
    steps.push({ x0, x1, y0, y1, f });
  }
  const cells: [number, number][] = [];
  for (let a = x0; a < x1; a++) for (let b = y0; b < y1; b++) cells.push([a, b]);
  const holes = shuffle(cells).slice(0, Math.min(punches, cells.length)),
    ans = unfold(steps, holes, folds),
    opts = foldChoices(ans);
  return opts.length < 4 ? foldPuzzle(l) : { steps, holes, ans, opts: shuffle(opts) };
}
export const sameHoles = (a: string[], b: string[]) => a.join(';') === b.join(';');
const U = 44,
  at = (v: number) => 12 + v * U;
const SHEET = '#dbe8f0',
  UNDER = '#9fc3d8',
  CUT = '#0b1118';
const hole = (a: number, b: number, c = CUT, more = '') =>
  `<circle cx="${at(a) + U / 2}" cy="${at(b) + U / 2}" r="12.500" fill="${c}" ${more}/>`;
const rect = (x0: number, y0: number, x1: number, y1: number, c: string, more = '') =>
  `<rect x="${at(x0)}" y="${at(y0)}" width="${(x1 - x0) * U}" height="${(y1 - y0) * U}" fill="${c}" stroke="#6f97ad" stroke-width="2" ${more}/>`;
const outline = `<rect x="${at(0)}" y="${at(0)}" width="${4 * U}" height="${4 * U}" fill="none" stroke="rgba(163,203,222,.4)" stroke-width="1.500" stroke-dasharray="5 6"/>`;
/** The open sheet with its holes, in a 200 by 200 box. `lit` holes are the ones that just appeared. */
export const drawSheet = (H: string[], lit: string[] = []) =>
  rect(0, 0, 4, 4, SHEET) +
  H.map(q => {
    const [a, b] = q.split(',').map(Number);
    return (
      hole(a, b) +
      (lit.includes(q)
        ? `<circle cx="${at(a) + U / 2}" cy="${at(b) + U / 2}" r="17" fill="none" stroke="#e8903a" stroke-width="3.500"/>`
        : '')
    );
  }).join('');
/** The paper after fold `k`, with a dashed line where the sheet used to be. */
export function drawFolded(p: FoldPuzzle, k: number, punched = false, H?: string[]): string {
  const s = p.steps[k];
  return (
    outline +
    rect(s.x0, s.y0, s.x1, s.y1, k ? UNDER : SHEET) +
    (H
      ? H.map(q => {
          const [a, b] = q.split(',').map(Number);
          return hole(a, b);
        }).join('')
      : punched
        ? p.holes.map(([a, b]) => hole(a, b)).join('')
        : '')
  );
}
/** In the middle of fold `k`: the moving half swings over. `t` goes from 0 (flat) to 1 (folded). */
export function drawFolding(p: FoldPuzzle, k: number, t: number): string {
  const a = p.steps[k - 1],
    b = p.steps[k],
    f = b.f,
    c = Math.cos(t * Math.PI),
    base = outline + rect(b.x0, b.y0, b.x1, b.y1, k > 1 ? UNDER : SHEET);
  const wide = f === 'L' || f === 'R';
  const hinge = f === 'L' ? b.x0 : f === 'R' ? b.x1 : f === 'T' ? b.y0 : b.y1,
    len = (wide ? a.x1 - a.x0 : a.y1 - a.y0) / 2;
  const out = f === 'L' || f === 'T' ? -1 : 1,
    end = hinge + out * len * c,
    lift = Math.sin(t * Math.PI) * 12;
  const h = at(hinge),
    e = at(end),
    fill = c > 0 ? (k > 1 ? UNDER : SHEET) : '#b4d0df';
  return (
    base +
    (wide
      ? `<path d="M${h} ${at(a.y0)}L${e} ${at(a.y0) - lift}L${e} ${at(a.y1) + lift}L${h} ${at(a.y1)}z" fill="${fill}" stroke="#6f97ad" stroke-width="2"/>`
      : `<path d="M${at(a.x0)} ${h}L${at(a.x0) - lift} ${e}L${at(a.x1) + lift} ${e}L${at(a.x1)} ${h}z" fill="${fill}" stroke="#6f97ad" stroke-width="2"/>`)
  );
}
const SIDE = { L: 'the left side over', R: 'the right side over', T: 'the top down', B: 'the bottom up', '': '' };
/** What happens to the paper, in words. */
export const tellFolds = (p: FoldPuzzle) =>
  p.steps
    .slice(1)
    .map((s, i) => `${i ? 'then' : 'Fold'} ${SIDE[s.f]}`)
    .join(', ') +
  `. Then ${p.holes.length > 1 ? 'two holes' : 'a hole'} at ${p.holes.map(([a, b]) => `column ${a + 1}, row ${b + 1}`).join(' and ')}.`;
export const tellHoles = (H: string[]) =>
  'holes at ' +
  H.map(q => {
    const [a, b] = q.split(',').map(Number);
    return `column ${a + 1} row ${b + 1}`;
  }).join(', ');
