/**
 * Pattern puzzles: nine squares, one missing. This file only makes them (nothing here touches the page), so
 * scripts/puzzles.mjs can make thousands and check every one.
 *
 * A square is a handful of traits (its shape, which lines are lit, where the dot is). A rule says how one trait goes on
 * across a row.
 * Three promises:
 * - One right answer. `predictions` tries every rule this file knows, across and down, and all the ones that fit have
 * to agree.
 * - The answers don't give anything away. Each wrong detail shows up as often as the right one (see `choices`).
 * - Harder means a harder rule, not more stuff in the square.
 */
import { pick, shuffle } from '../core/dom';

export type State = Record<string, number>;
export type Kind =
  | 'steady'
  | 'three'
  | 'add'
  | 'take'
  | 'odd'
  | 'both'
  | 'grow'
  | 'slide'
  | 'walk'
  | 'turn'
  | 'count'
  | 'less'
  | 'sides'
  | 'nest'
  | 'flip';
export interface Rule {
  kind: Kind;
  trait: string;
  /** How far it moves or turns each time. */ step?: number;
}
export type Look =
  'figure' | 'strokes' | 'spokes' | 'lamps' | 'hands' | 'poly' | 'tally' | 'nest' | 'glyph' | 'walk' | 'edge';
export interface Pattern {
  level: number;
  look: Look;
  /** A small figure in the middle, when the rule happens around the edge. */ inside: Look | null;
  rules: Rule[];
  /** The rule runs down the columns instead of across the rows. */ down: boolean;
  squares: State[];
  options: State[];
  right: number;
}

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const chance = (p: number) => Math.random() < p;
const mod = (a: number, n: number) => ((a % n) + n) % n;
export const bitsOf = (b: number) => [...Array(9).keys()].filter(i => b & (1 << i));
const mask = (l: number[]) => l.reduce((a, i) => a | (1 << i), 0);

// ---------- what kind of thing each trait is ----------
/**
 * ring: eight places in a circle. bits: a set of parts. num: a number of things. cat: one of a few, in no order. turn4:
 * a figure turned or mirrored. order: three shapes inside each other. arc: a run of spokes.
 */
type Type = 'ring' | 'bits' | 'num' | 'cat' | 'turn4' | 'order' | 'arc';
export const TYPE: Record<string, Type> = {
  sh: 'cat',
  f: 'cat',
  h: 'cat',
  gl: 'cat',
  n: 'num',
  z: 'num',
  d: 'num',
  s: 'num',
  a: 'ring',
  b: 'ring',
  p: 'ring',
  q: 'ring',
  k: 'bits',
  l: 'bits',
  e: 'bits',
  g: 'turn4',
  o: 'order',
  c: 'arc',
};
const RANGE: Record<string, number[]> = {
  sh: [0, 1, 2, 3, 4],
  f: [0, 1, 2, 3],
  /* the color of hands and of dots you count, which can't be empty */ h: [1, 2, 3],
  gl: [0, 1, 2],
  n: [1, 2, 3, 4],
  z: [0, 1, 2],
  d: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  s: [3, 4, 5, 6, 7, 8],
};

// ---------- turned and mirrored figures: 0 to 3 are quarter turns, 4 to 7 the same ones seen in a mirror ----------
const flipX = (g: number) => (g < 4 ? 4 + mod(-g, 4) : mod(-(g - 4), 4));
const flipY = (g: number) => (g < 4 ? 4 + mod(2 - g, 4) : mod(2 - (g - 4), 4));
/** Which change turns one position into another, and what it does to a third. */
const M4 = [...Array(8).keys()].map(g => {
  const m = g >= 4 ? [-1, 0, 0, 1] : [1, 0, 0, 1],
    a = ((g % 4) * Math.PI) / 2,
    c = Math.round(Math.cos(a)),
    s = Math.round(Math.sin(a));
  return [c * m[0] - s * m[2], c * m[1] - s * m[3], s * m[0] + c * m[2], s * m[1] + c * m[3]];
});
const mul = (a: number[], b: number[]) => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
];
const id4 = (m: number[]) => M4.findIndex(x => x.every((v, i) => v === m[i]));
const inv4 = (g: number) => M4.findIndex(x => id4(mul(x, M4[g])) === 0);
/** The change that leads from a to b. */
const change = (a: number, b: number) => id4(mul(M4[b], M4[inv4(a)]));
const apply = (c: number, a: number) => id4(mul(M4[c], M4[a]));
// ---------- three shapes inside each other, written as outer*25 + middle*5 + inner ----------
export const shapes3 = (o: number): [number, number, number] => [Math.floor(o / 25), Math.floor(o / 5) % 5, o % 5];
const order = (a: number, b: number, c: number) => a * 25 + b * 5 + c;
/** Everything moves out one step. The outside one goes to the middle. */
const outward = (o: number) => {
  const [a, b, c] = shapes3(o);
  return order(b, c, a);
};
// ---------- a run of spokes, written as start*10 + how many ----------
export const spokes = (c: number) => Array.from({ length: c % 10 }, (_, i) => (Math.floor(c / 10) + i) % 8);
/** The lamps, moved over. What falls off one side comes back on the other. */
export const slide = (l: number, dx: number, dy: number) =>
  mask(bitsOf(l).map(i => mod((i % 3) + dx, 3) + 3 * mod(Math.floor(i / 3) + dy, 3)));

// ---------- one right answer ----------
/**
 * Everything the last square could be, going by any rule this file knows. `v` has the eight squares that are there, row
 * by row, for one trait.
 * A rule counts when the first two rows follow it all the way and the third row doesn't break it. The puzzle is only
 * good if everybody agrees.
 */
export function predictions(trait: string, v: number[]): Set<number> {
  const out = new Set<number>(),
    type = TYPE[trait];
  const across = [
      [v[0], v[1], v[2]],
      [v[3], v[4], v[5]],
      [v[6], v[7]],
    ],
    downward = [
      [v[0], v[3], v[6]],
      [v[1], v[4], v[7]],
      [v[2], v[5]],
    ];
  for (const [A, B, C] of [across, downward]) {
    const two = [A, B];
    const rule = (
      fits: (x: number, y: number, z: number) => boolean,
      next: (x: number, y: number) => number | null,
    ) => {
      if (two.every(([x, y, z]) => fits(x, y, z))) {
        const n = next(C[0], C[1]);
        if (n !== null) out.add(n);
      }
    };
    rule(
      (x, y, z) => x === y && y === z,
      (x, y) => (x === y ? x : null),
    );
    // the same three things in every row
    const set = new Set(A);
    if (
      set.size === 3 &&
      B.every(x => set.has(x)) &&
      new Set(B).size === 3 &&
      C[0] !== C[1] &&
      set.has(C[0]) &&
      set.has(C[1])
    )
      out.add(A.find(x => !C.includes(x))!);
    if (type === 'num') {
      const d = A[1] - A[0];
      if (d)
        rule(
          (x, y, z) => y - x === d && z - y === d,
          (x, y) => (y - x === d ? y + d : null),
        );
      rule(
        (x, y, z) => z === x + y,
        (x, y) => x + y,
      );
      rule(
        (x, y, z) => z === x - y,
        (x, y) => (x - y > 0 ? x - y : null),
      );
    }
    if (type === 'ring') {
      const d = mod(A[1] - A[0], 8);
      if (d)
        rule(
          (x, y, z) => mod(y - x, 8) === d && mod(z - y, 8) === d,
          (x, y) => (mod(y - x, 8) === d ? mod(y + d, 8) : null),
        );
    }
    if (type === 'bits') {
      rule(
        (x, y, z) => z === (x | y),
        (x, y) => x | y,
      );
      rule(
        (x, y, z) => z === (x & ~y),
        (x, y) => x & ~y,
      );
      rule(
        (x, y, z) => z === (y & ~x),
        (x, y) => y & ~x,
      );
      rule(
        (x, y, z) => z === (x ^ y),
        (x, y) => x ^ y,
      );
      rule(
        (x, y, z) => z === (x & y),
        (x, y) => x & y,
      );
      if (trait === 'l')
        for (const [dx, dy] of [
          [1, 0],
          [2, 0],
          [0, 1],
          [0, 2],
          [1, 1],
          [2, 2],
          [1, 2],
          [2, 1],
        ])
          rule(
            (x, y, z) => y === slide(x, dx, dy) && z === slide(y, dx, dy),
            (x, y) => (y === slide(x, dx, dy) ? slide(y, dx, dy) : null),
          );
    }
    if (type === 'turn4') {
      const p = change(A[0], A[1]),
        q = change(A[1], A[2]);
      rule(
        (x, y, z) => change(x, y) === p && change(y, z) === q,
        (x, y) => (change(x, y) === p ? apply(q, y) : null),
      );
    }
    if (type === 'order') {
      rule(
        (x, y, z) => y === outward(x) && z === outward(y),
        (x, y) => (y === outward(x) ? outward(y) : null),
      );
      const back = (o: number) => outward(outward(o));
      rule(
        (x, y, z) => y === back(x) && z === back(y),
        (x, y) => (y === back(x) ? back(y) : null),
      );
    }
    if (type === 'arc')
      for (const [ds, dn] of [
        [0, 1],
        [0, -1],
        [7, 1],
        [1, 0],
        [2, 0],
        [7, 0],
        [1, 1],
        [1, -1],
      ]) {
        const nx = (c: number) => mod(Math.floor(c / 10) + ds, 8) * 10 + (c % 10) + dn;
        rule(
          (x, y, z) => y === nx(x) && z === nx(y),
          (x, y) => (y === nx(x) ? nx(y) : null),
        );
      }
  }
  return out;
}

// ---------- the rules ----------
/** Three rows of three values. */
type Grid = number[][];
interface Draft {
  look: Look;
  inside?: Look;
  /** The value of every trait in every square. */ t: Record<string, Grid>;
  rules: Rule[];
  /** Traits that can be wrong in the answers, most telling first. */ test: string[];
}
const rows = (f: (r: number, c: number) => number): Grid => [0, 1, 2].map(r => [0, 1, 2].map(c => f(r, c)));
const same = (v: number) => rows(() => v);
const latin = (t: number[], step = ri(1, 2), off = ri(0, 2)) => rows((r, c) => t[(r * step + c + off) % 3]);
const three = (trait: string) => shuffle(RANGE[trait]).slice(0, 3);
const starts = (n: number) => shuffle([...Array(n).keys()]).slice(0, 3);
/**
 * Two sets that follow the rule, with three to five parts left in the third square: that many are needed to build fair
 * wrong answers.
 */
function pair(kind: 'add' | 'take' | 'odd' | 'both', parts: number, overlap: boolean): number[] {
  for (let i = 0; i < 400; i++) {
    const all = shuffle([...Array(parts).keys()]);
    let a: number[], b: number[];
    if (kind === 'add') {
      const n = ri(1, 3),
        m = ri(1, 3),
        o = overlap ? 1 : 0;
      a = all.slice(0, n + o);
      b = all.slice(n, n + o + m);
    } else if (kind === 'take') {
      const keep = ri(3, 4),
        gone = ri(1, 2),
        extra = overlap ? 1 : 0;
      a = all.slice(0, keep + gone);
      b = all.slice(keep, keep + gone + extra);
    } else if (kind === 'odd') {
      const n = ri(1, 3),
        m = ri(1, 3),
        o = ri(1, 2);
      a = all.slice(0, n + o);
      b = all.slice(n, n + o + m);
    } else {
      const n = ri(1, 2),
        m = ri(1, 2),
        o = 3;
      a = all.slice(0, n + o);
      b = all.slice(n, n + o + m);
    }
    const x = mask(a),
      y = mask(b),
      z = kind === 'add' ? x | y : kind === 'take' ? x & ~y : kind === 'odd' ? x ^ y : x & y;
    const n = bitsOf(z).length;
    if (n < 3 || n > Math.min(5, parts - 3) || z === x || z === y || x === y) continue;
    return [x, y, z];
  }
  return pair('add', parts, false);
}
const sets = (kind: 'add' | 'take' | 'odd' | 'both', parts: number, overlap = false): Grid =>
  [0, 1, 2].map(() => pair(kind, parts, overlap));
const lamps = () => {
  for (;;) {
    const l = mask(shuffle([...Array(9).keys()]).slice(0, ri(3, 4)));
    if (l !== slide(l, 1, 0) && l !== slide(l, 0, 1) && l !== slide(l, 1, 1)) return l;
  }
};
const ring = (step: number): Grid => {
  const s = starts(8);
  return rows((r, c) => mod(s[r] + c * step, 8));
};
const sign = () => pick([1, -1]);
/** A small figure for the middle, with one of each in every row. */
const figureIn = (t: Draft['t'], rules: Rule[], traits: string[]) => {
  t.z = same(1);
  t.n = same(1);
  t.sh = same(ri(0, 4));
  t.f = same(ri(1, 3));
  for (const x of traits) {
    t[x] = latin(three(x));
    rules.push({ kind: 'three', trait: x });
  }
};

/** Every kind of puzzle, with the levels it belongs to. */
const RECIPES: [number, number, () => Draft][] = [
  // one thing changes
  [
    1,
    2,
    () => {
      const x = pick(['sh', 'f', 'n', 'z']),
        v = three(x),
        t: Draft['t'] = { sh: same(ri(0, 4)), n: same(1), f: same(ri(0, 3)), z: same(1) };
      t[x] = rows((_, c) => v[c]);
      const y = pick(['sh', 'f'].filter(q => q !== x)),
        w = three(y);
      t[y] = rows(r => w[r]);
      return { look: 'figure', t, rules: [{ kind: 'steady', trait: x }], test: [x, y] };
    },
  ],
  [
    1,
    3,
    () => {
      const x = pick(['sh', 'f']),
        y = x === 'sh' ? 'f' : 'sh',
        t: Draft['t'] = { sh: same(ri(0, 4)), n: same(pick([1, 1, 2])), f: same(ri(0, 3)), z: same(1) };
      t[x] = latin(three(x));
      return { look: 'figure', t, rules: [{ kind: 'three', trait: x }], test: [x, y] };
    },
  ],
  [
    2,
    4,
    () => {
      const step = 2 * sign();
      return {
        look: 'hands',
        t: { a: ring(step), h: latin(three('h')) },
        rules: [{ kind: 'turn', trait: 'a', step }],
        test: ['a', 'h'],
      };
    },
  ],
  [
    2,
    4,
    () => {
      const step = sign();
      return {
        look: 'walk',
        inside: 'figure',
        t: {
          p: ring(step),
          sh: (() => {
            const v = three('sh');
            return rows(r => v[r]);
          })(),
          f: same(3),
          n: same(1),
          z: same(1),
        },
        rules: [{ kind: 'walk', trait: 'p', step }],
        test: ['p', 'sh'],
      };
    },
  ],
  [3, 5, () => ({ look: 'strokes', t: { k: sets('add', 8) }, rules: [{ kind: 'add', trait: 'k' }], test: ['k'] })],
  [
    3,
    5,
    () => {
      const up = chance(0.5),
        step = up ? 1 : -1,
        s = [0, 1, 2].map(() => (up ? ri(3, 4) : ri(7, 8)));
      return {
        look: 'poly',
        t: { s: rows((r, c) => s[r] + c * step), f: latin(three('f')) },
        rules: [{ kind: 'sides', trait: 's', step }],
        test: ['s', 'f'],
      };
    },
  ],
  [
    3,
    6,
    () => {
      const v = three('sh'),
        w = three('f');
      return {
        look: 'figure',
        t: { sh: latin(v, 1), f: latin(w, 2), n: same(1), z: same(2) },
        rules: [
          { kind: 'three', trait: 'sh' },
          { kind: 'three', trait: 'f' },
        ],
        test: ['sh', 'f'],
      };
    },
  ],
  [
    4,
    6,
    () => {
      const s = starts(8),
        n = shuffle([1, 2, 3]);
      return {
        look: 'spokes',
        t: { c: rows((r, c) => s[r] * 10 + n[r] + c) },
        rules: [{ kind: 'grow', trait: 'c' }],
        test: ['c'],
      };
    },
  ],
  [
    4,
    6,
    () => {
      const step = 2 * sign();
      return {
        look: 'walk',
        inside: 'figure',
        t: { p: ring(step), sh: latin(three('sh')), f: same(3), n: same(1), z: same(1) },
        rules: [
          { kind: 'walk', trait: 'p', step },
          { kind: 'three', trait: 'sh' },
        ],
        test: ['p', 'sh'],
      };
    },
  ],
  [5, 7, () => ({ look: 'strokes', t: { k: sets('take', 8) }, rules: [{ kind: 'take', trait: 'k' }], test: ['k'] })],
  [
    5,
    7,
    () => {
      const v = [0, 1, 2].map(() => {
        const sum = ri(3, 7),
          a = ri(1, sum - 1);
        return [a, sum - a, sum];
      });
      return {
        look: 'tally',
        t: { d: v, h: latin(three('h')) },
        rules: [{ kind: 'count', trait: 'd' }],
        test: ['d', 'h'],
      };
    },
  ],
  [
    5,
    8,
    () => {
      const step = sign();
      return {
        look: 'hands',
        t: { a: ring(step), h: latin(three('h')) },
        rules: [
          { kind: 'turn', trait: 'a', step },
          { kind: 'three', trait: 'h' },
        ],
        test: ['a', 'h'],
      };
    },
  ],
  [
    6,
    8,
    () => {
      const g = starts(3);
      const o = [0, 1, 2].map(() => ri(0, 7));
      return {
        look: 'glyph',
        t: { gl: rows(r => g[r]), g: rows((r, c) => (c === 0 ? o[r] : c === 1 ? flipX(o[r]) : flipY(flipX(o[r])))) },
        rules: [{ kind: 'flip', trait: 'g' }],
        test: ['g'],
      };
    },
  ],
  [
    6,
    8,
    () => {
      const v = [0, 1, 2].map(() => {
        const c = ri(3, 7),
          b = ri(1, 9 - c);
        return [b + c, b, c];
      });
      return {
        look: 'tally',
        t: { d: v, h: latin(three('h')) },
        rules: [{ kind: 'less', trait: 'd' }],
        test: ['d', 'h'],
      };
    },
  ],
  [6, 9, () => ({ look: 'lamps', t: { l: sets('add', 9, true) }, rules: [{ kind: 'add', trait: 'l' }], test: ['l'] })],
  [
    7,
    9,
    () => {
      const [dx, dy] = pick([
        [1, 0],
        [0, 1],
        [2, 0],
        [0, 2],
      ]);
      return {
        look: 'lamps',
        t: {
          l: [0, 1, 2].map(() => {
            const l = lamps();
            return [l, slide(l, dx, dy), slide(l, 2 * dx, 2 * dy)];
          }),
        },
        rules: [{ kind: 'slide', trait: 'l', step: dx + 3 * dy }],
        test: ['l'],
      };
    },
  ],
  [
    7,
    9,
    () => {
      const b = [0, 1, 2].map(() => {
        const s = shuffle([0, 1, 2, 3, 4]).slice(0, 3);
        return order(s[0], s[1], s[2]);
      });
      return {
        look: 'nest',
        t: { o: b.map(x => [x, outward(x), outward(outward(x))]) },
        rules: [{ kind: 'nest', trait: 'o' }],
        test: ['o'],
      };
    },
  ],
  [7, 10, () => ({ look: 'strokes', t: { k: sets('odd', 8) }, rules: [{ kind: 'odd', trait: 'k' }], test: ['k'] })],
  [
    8,
    11,
    () => {
      const step = 3 * sign();
      return {
        look: 'walk',
        inside: 'figure',
        t: { p: ring(step), sh: latin(three('sh')), f: same(3), n: same(1), z: same(1) },
        rules: [
          { kind: 'walk', trait: 'p', step },
          { kind: 'three', trait: 'sh' },
        ],
        test: ['p', 'sh'],
      };
    },
  ],
  [
    8,
    11,
    () => {
      const step = 3 * sign(),
        two = 2 * sign();
      return {
        look: 'hands',
        t: { a: ring(step), b: ring(two), h: same(3) },
        rules: [
          { kind: 'turn', trait: 'a', step },
          { kind: 'turn', trait: 'b', step: two },
        ],
        test: ['a', 'b'],
      };
    },
  ],
  [9, 12, () => ({ look: 'strokes', t: { k: sets('both', 8) }, rules: [{ kind: 'both', trait: 'k' }], test: ['k'] })],
  [9, 12, () => ({ look: 'lamps', t: { l: sets('odd', 9) }, rules: [{ kind: 'odd', trait: 'l' }], test: ['l'] })],
  [
    9,
    12,
    () => {
      const a = pick([1, 2, 3]) * sign(),
        b = -a;
      return {
        look: 'walk',
        inside: 'figure',
        t: { p: ring(a), q: ring(b), sh: latin(three('sh')), f: same(3), n: same(1), z: same(1) },
        rules: [
          { kind: 'walk', trait: 'p', step: a },
          { kind: 'walk', trait: 'q', step: b },
          { kind: 'three', trait: 'sh' },
        ],
        test: ['p', 'q', 'sh'],
      };
    },
  ],
  // two at once: one around the edge, one in the middle
  [
    10,
    13,
    () => {
      const kind = pick(['add', 'take'] as const),
        t: Draft['t'] = { e: sets(kind, 8) },
        rules: Rule[] = [{ kind, trait: 'e' }];
      figureIn(t, rules, [pick(['sh', 'f'])]);
      return { look: 'edge', inside: 'figure', t, rules, test: ['e', rules[1].trait] };
    },
  ],
  [
    11,
    14,
    () => {
      const s = 3 * sign(),
        a = pick([1, 3]) * sign();
      return {
        look: 'walk',
        inside: 'hands',
        t: { p: ring(s), a: ring(a), h: latin(three('h')) },
        rules: [
          { kind: 'walk', trait: 'p', step: s },
          { kind: 'turn', trait: 'a', step: a },
        ],
        test: ['p', 'a'],
      };
    },
  ],
  [
    12,
    14,
    () => {
      const kind = pick(['odd', 'both'] as const),
        t: Draft['t'] = { e: sets(kind, 8) },
        rules: Rule[] = [{ kind, trait: 'e' }];
      figureIn(t, rules, ['sh']);
      return { look: 'edge', inside: 'figure', t, rules, test: ['e', 'sh'] };
    },
  ],
  [
    12,
    14,
    () => {
      const kind = pick(['odd', 'both'] as const),
        a = pick([1, 3]) * sign();
      return {
        look: 'edge',
        inside: 'hands',
        t: { e: sets(kind, 8), a: ring(a), h: same(3) },
        rules: [
          { kind, trait: 'e' },
          { kind: 'turn', trait: 'a', step: a },
        ],
        test: ['e', 'a'],
      };
    },
  ],
  [13, 14, () => ({ look: 'lamps', t: { l: sets('both', 9) }, rules: [{ kind: 'both', trait: 'l' }], test: ['l'] })],
];
/** From this level on, some rules run down the columns. */
const DOWN_FROM = 6;

// ---------- the six answers ----------
/** Two wrong values for a trait, so that the right one is the lowest, the middle or the highest equally often. */
function near(trait: string, v: number): number[] {
  if (TYPE[trait] === 'ring')
    return pick([
      [1, 2],
      [-1, 1],
      [-1, -2],
    ]).map(d => mod(v + d, 8));
  const all = RANGE[trait];
  if (trait === 'd' || trait === 's') {
    const o = shuffle([
      [1, 2],
      [-1, 1],
      [-1, -2],
    ]).find(l => l.every(d => all.includes(v + d)));
    if (o) return o.map(d => v + d);
  }
  return shuffle(all.filter(x => x !== v)).slice(0, 2);
}
/**
 * Trades one part for another, so every answer has equally many. The parts that come in are ones the rule throws out,
 * when there are any.
 */
function trades(v: number, parts: number, tempting: number, n: number): [number, number][] {
  const inside = shuffle(bitsOf(v)),
    outside = [...Array(parts).keys()].filter(i => !(v & (1 << i)));
  const first = shuffle(outside.filter(i => tempting & (1 << i))),
    rest = shuffle(outside.filter(i => !(tempting & (1 << i))));
  const comes = [...first, ...rest];
  return Array.from(
    { length: Math.min(n, inside.length, comes.length) },
    (_, i) => [inside[i], comes[i]] as [number, number],
  );
}
/**
 * Every detail is right in as many answers as any other value of it. So nothing stands out, and nobody can find the
 * answer by comparing the choices.
 * - Three things that can each be right or wrong: right-right-right, its exact opposite, and two more such pairs.
 * - One thing with three values and one with two: all six combinations.
 * - Three shapes inside each other: all six orders.
 */
function choices(d: Draft, ans: State, temptation: (trait: string) => number): State[] | null {
  const tr = d.test,
    one = tr.length === 1,
    x = tr[0],
    T = TYPE[x];
  if (T === 'order') {
    const s = shapes3(ans[x]);
    return [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ].map(p => ({ ...ans, [x]: order(s[p[0]], s[p[1]], s[p[2]]) }));
  }
  if (T === 'arc') {
    const s = Math.floor(ans[x] / 10),
      n = ans[x] % 10;
    const o = pick([
        [1, 2],
        [-1, 1],
        [-1, -2],
      ]),
      m = pick([n - 1, n + 1].filter(q => q >= 2 && q <= 6));
    return [0, ...o].flatMap(ds => [n, m].map(q => ({ ...ans, [x]: mod(s + ds, 8) * 10 + q })));
  }
  if (T === 'turn4') {
    const g = ans[x],
      q = pick([
        [1, 2],
        [1, 3],
        [2, 3],
      ]);
    return [0, ...q].flatMap(k =>
      [0, 1].map(m => {
        const h = g < 4 ? (g + k) % 4 : 4 + ((g - 4 + k) % 4);
        return { ...ans, [x]: m ? flipX(h) : h };
      }),
    );
  }
  type Toggle = (s: State) => void;
  const put =
    (t: string, v: number): Toggle =>
    s => {
      s[t] = v;
    };
  const trade =
    (t: string, [a, b]: [number, number]): Toggle =>
    s => {
      s[t] = (s[t] & ~(1 << a)) | (1 << b);
    };
  const pairs = (T: Toggle[]) =>
    [[], [0, 1, 2], [0], [1, 2], [1], [0, 2]].map(l => {
      const s = { ...ans };
      l.forEach(i => T[i](s));
      return s;
    });
  if (T === 'bits') {
    const parts = x === 'l' ? 9 : 8,
      n = one ? 3 : 2,
      t = trades(ans[x], parts, temptation(x), n).map(p => trade(x, p));
    if (t.length < n) return null;
    if (!one) t.push(put(tr[1], pick(near(tr[1], ans[tr[1]]))));
    return pairs(shuffle(t));
  }
  if (tr.length >= 3) return pairs(shuffle(tr.slice(0, 3).map(t => put(t, pick(near(t, ans[t]))))));
  const [a, b] = chance(0.5) || TYPE[tr[1]] === 'cat' ? [tr[0], tr[1]] : [tr[1], tr[0]];
  const va = near(a, ans[a]),
    vb = pick(near(b, ans[b]));
  return [ans[a], ...va].flatMap(p => [ans[b], vb].map(q => ({ ...ans, [a]: p, [b]: q })));
}

export const keyOf = (s: State) =>
  Object.keys(s)
    .sort()
    .map(k => k + s[k])
    .join();
/** One puzzle at this level (1 to 14). */
export function pattern(level: number): Pattern {
  const l = Math.min(14, Math.max(1, level));
  const fit = RECIPES.filter(([a, b]) => l >= a - 0.3 && l < b + 1);
  for (let i = 0; i < 500; i++) {
    const d = pick(fit)[2](),
      down = l >= DOWN_FROM && chance(0.35);
    const at = (r: number, c: number): State => {
      const s: State = {};
      for (const k in d.t) s[k] = down ? d.t[k][c][r] : d.t[k][r][c];
      return s;
    };
    const squares = [...Array(9)].map((_, j) => at(Math.floor(j / 3), j % 3)),
      ans = squares[8];
    if (new Set(squares.map(keyOf)).size < 3) continue;
    // all the rules that fit have to give the same answer, for every trait
    if (
      !Object.keys(ans).every(k => {
        const p = predictions(
          k,
          squares.map(s => s[k]),
        );
        return p.size === 1 && p.has(ans[k]);
      })
    )
      continue;
    const bits = (t: string) => (d.t[t][2][0] | d.t[t][2][1]) & ~d.t[t][2][2];
    const o = choices(d, ans, bits);
    if (
      !o ||
      o.length !== 6 ||
      new Set(o.map(keyOf)).size !== 6 ||
      o.some(s => Object.entries(s).some(([k, v]) => RANGE[k] && !RANGE[k].includes(v)))
    )
      continue;
    const mixed = shuffle(o);
    return {
      level: l,
      look: d.look,
      inside: d.inside || null,
      rules: d.rules,
      down,
      squares,
      options: mixed,
      right: mixed.findIndex(s => keyOf(s) === keyOf(ans)),
    };
  }
  return pattern(1);
}

// ---------- why ----------
const NAME: Record<string, string> = { sh: 'shape', f: 'color', h: 'color', n: 'number', z: 'size' };
const far = (s: number) => {
  const n = Math.abs(s),
    w = s > 0 ? 'clockwise' : 'counterclockwise';
  return [n === 1 ? 'one spot' : n === 2 ? 'two spots' : 'three spots', w];
};
const angle = (s: number) => {
  const n = Math.abs(s);
  return `${n === 1 ? 'an eighth of a turn' : n === 2 ? 'a quarter turn' : 'three eighths of a turn'} ${s > 0 ? 'clockwise' : 'counterclockwise'}`;
};
/** The rule in plain words. */
export function because(p: Pattern): string {
  const line = p.down ? 'column' : 'row',
    thing = (t: string) => (t === 'l' ? 'dots' : t === 'e' ? 'marks' : 'lines');
  const out: string[] = [];
  const threes = p.rules.filter(r => r.kind === 'three').map(r => NAME[r.trait]);
  for (const r of p.rules)
    switch (r.kind) {
      case 'steady':
        out.push(
          p.down
            ? `The ${NAME[r.trait]} changes down each column, the same way every time.`
            : `The ${NAME[r.trait]} changes across each row, the same way every time.`,
        );
        break;
      case 'add':
        out.push(`In each ${line}, put the first two squares on top of each other. That\u2019s the third.`);
        break;
      case 'take':
        out.push(
          `In each ${line}, take the second square\u2019s ${thing(r.trait)} out of the first. What\u2019s left is the third.`,
        );
        break;
      case 'odd':
        out.push(
          `In each ${line}, put the first two on top of each other. ${thing(r.trait)[0].toUpperCase() + thing(r.trait).slice(1)} that are in both cancel out.`,
        );
        break;
      case 'both':
        out.push(`In each ${line}, only the ${thing(r.trait)} that are in both of the first two squares stay.`);
        break;
      case 'grow':
        out.push(`In each ${line}, there\u2019s one more line every time, going clockwise.`);
        break;
      case 'slide': {
        const s = r.step!,
          way = s === 1 ? 'right' : s === 2 ? 'left' : s === 3 ? 'down' : 'up';
        out.push(`In each ${line}, all the dots move one step ${way}. What falls off comes back on the other side.`);
        break;
      }
      case 'walk': {
        const [n, w] = far(r.step!);
        out.push(`The ${r.trait === 'q' ? 'open square' : 'dot'} goes ${n} ${w} each time.`);
        break;
      }
      case 'turn':
        out.push(
          `The ${r.trait === 'b' ? 'short hand' : p.rules.some(x => x.trait === 'b') ? 'long hand' : 'hand'} turns ${angle(r.step!)} each time.`,
        );
        break;
      case 'count':
        out.push(`Count the dots. In each ${line}, the first two add up to the third.`);
        break;
      case 'less':
        out.push(`Count the dots. In each ${line}, the first minus the second is the third.`);
        break;
      case 'sides':
        out.push(`In each ${line}, the shape ${r.step! > 0 ? 'gets one more corner' : 'loses one corner'} every time.`);
        break;
      case 'nest':
        out.push(`In each ${line}, every shape moves out one step, and the outside one goes to the middle.`);
        break;
      case 'flip':
        out.push(`In each ${line}, it flips over: first left to right, then top to bottom.`);
        break;
    }
  if (p.down && p.rules.some(r => r.kind === 'walk' || r.kind === 'turn'))
    out.unshift('This one runs down the columns.');
  if (threes.length)
    out.push(
      `${out.length ? 'And every' : 'Every'} row and every column has one of each ${threes.join(' and one of each ')}.`,
    );
  return out.join(' ');
}

// ---------- drawing: a square is 100 by 100 ----------
export const INK = '#eaf2f6',
  ONE = '#6db3ff',
  TWO = '#ffcf6b',
  GONE = '#ff9b8a',
  FAINT = 'rgba(163,203,222,.34)';
const FILL = ['none', '#5ea9ff', '#ffc85c', INK];
type V = [number, number];
const at8: V[] = [
  [15, 15],
  [50, 15],
  [85, 15],
  [85, 50],
  [85, 85],
  [50, 85],
  [15, 85],
  [15, 50],
];
const n1 = (x: number) => +x.toFixed(1);
const P = (l: V[]) => l.map((q, i) => `${i ? 'L' : 'M'}${n1(q[0])} ${n1(q[1])}`).join('') + 'z';
const poly = (n: number, r: number, turn = -90): V[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((turn + (i * 360) / n) * Math.PI) / 180;
    return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
  });
/** The five shapes: circle, square, triangle, diamond, cross. Each about as big as the others. */
const shape = (k: number, r: number, attr: string) =>
  k === 0
    ? `<circle cx="50" cy="50" r="${n1(r)}" ${attr}/>`
    : `<path ${attr} d="${
        k === 1
          ? P([
              [50 - r * 0.89, 50 - r * 0.89],
              [50 + r * 0.89, 50 - r * 0.89],
              [50 + r * 0.89, 50 + r * 0.89],
              [50 - r * 0.89, 50 + r * 0.89],
            ])
          : k === 2
            ? P([
                [50, 50 - r * 1.12],
                [50 + r * 1.1, 50 + r * 0.84],
                [50 - r * 1.1, 50 + r * 0.84],
              ])
            : k === 3
              ? P([
                  [50, 50 - r * 1.25],
                  [50 + r * 0.86, 50],
                  [50, 50 + r * 1.25],
                  [50 - r * 0.86, 50],
                ])
              : P(
                  [
                    [-1.05, -0.36],
                    [-0.36, -0.36],
                    [-0.36, -1.05],
                    [0.36, -1.05],
                    [0.36, -0.36],
                    [1.05, -0.36],
                    [1.05, 0.36],
                    [0.36, 0.36],
                    [0.36, 1.05],
                    [-0.36, 1.05],
                    [-0.36, 0.36],
                    [-1.05, 0.36],
                  ].map(([x, y]) => [50 + x * r, 50 + y * r] as V),
                )
      }"/>`;
const STROKE: [V, V][] = [
  [
    [20, 20],
    [80, 20],
  ],
  [
    [80, 20],
    [80, 80],
  ],
  [
    [80, 80],
    [20, 80],
  ],
  [
    [20, 80],
    [20, 20],
  ],
  [
    [20, 20],
    [80, 80],
  ],
  [
    [80, 20],
    [20, 80],
  ],
  [
    [50, 20],
    [50, 80],
  ],
  [
    [20, 50],
    [80, 50],
  ],
];
const line = (a: V, b: V, c: string, w = 5, more = '') =>
  `<line x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(b[0])}" y2="${n1(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
const dot = (x: number, y: number, r: number, c: string, more = '') =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${c}" ${more}/>`;
const DICE: number[][] = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
  [0, 2, 3, 4, 5, 6, 8],
  [0, 1, 2, 3, 5, 6, 7, 8],
  [0, 1, 2, 3, 4, 5, 6, 7, 8],
];
/** Three figures without any symmetry, so a mirror image never looks like a turn. */
const GLYPH = [
  '<path d="M34 80V20h34v26H34" fill="none" stroke-linejoin="round"/><circle cx="60" cy="68" r="6" fill="#eaf2f6" stroke="none"/>',
  '<path d="M28 24h26l18 20-18 14H46v22H28z" fill="none" stroke-linejoin="round"/>',
  '<path d="M30 76V24M30 28c30-6 44 8 38 24H30" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M52 66h20" stroke-linecap="round"/>',
];
const place = (r: number, a: number): V => [
  50 + Math.cos(((a * 45 - 90) * Math.PI) / 180) * r,
  50 + Math.sin(((a * 45 - 90) * Math.PI) / 180) * r,
];
/** How to color the parts when the rule is being explained: for each part a color, or nothing to leave it out. */
export interface Hint {
  part?: (i: number) => { c: string; dash?: boolean; w?: number } | null;
  /** Where the dot or the hand was in the square before. */ from?: Record<string, number>;
  step?: Record<string, number>;
  shapes?: Record<number, string>;
}

function drawOne(look: Look, s: State, h: Hint, small: boolean): string {
  const col = (i: number, d: string) => h.part?.(i) ?? { c: d };
  switch (look) {
    case 'figure': {
      const r =
        [
          [0, 0, 0],
          [13, 21, 31],
          [9, 14, 19],
          [8, 12, 16],
          [8, 12, 16],
        ][s.n][s.z] * (small ? 0.82 : 1);
      const pos: V[] = [
        [],
        [[0, 0]],
        [
          [-23, 0],
          [23, 0],
        ],
        [
          [-22, 17],
          [22, 17],
          [0, -20],
        ],
        [
          [-21, -21],
          [21, -21],
          [-21, 21],
          [21, 21],
        ],
      ][s.n] as V[];
      return pos
        .map(
          ([x, y]) =>
            `<g transform="translate(${x} ${y})">${shape(s.sh, r, `fill="${FILL[s.f]}" stroke="${INK}" stroke-width="${small ? 3.4 : 3.6}" stroke-linejoin="round"`)}</g>`,
        )
        .join('');
    }
    case 'strokes':
      return bitsOf(h.part ? 255 : s.k)
        .map(i => {
          const c = h.part ? h.part(i) : { c: INK };
          return c
            ? line(STROKE[i][0], STROKE[i][1], c.c, (c as any).w || 5, (c as any).dash ? 'stroke-dasharray="1 9"' : '')
            : '';
        })
        .join('');
    case 'spokes': {
      const l = spokes(s.c);
      return (
        dot(50, 50, 4, FAINT) +
        l
          .map(i => {
            const c = col(i, INK);
            return line(place(9, i), place(38, i), c.c, 5.5);
          })
          .join('')
      );
    }
    case 'lamps':
      return [...Array(9).keys()]
        .map(i => {
          const x = 24 + (i % 3) * 26,
            y = 24 + Math.floor(i / 3) * 26;
          const c = h.part ? h.part(i) : s.l & (1 << i) ? { c: INK } : null;
          return c
            ? (c as any).dash
              ? `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${c.c}" stroke-width="2.600" stroke-dasharray="2 4"/>`
              : dot(x, y, 9, c.c)
            : dot(x, y, 2.4, FAINT);
        })
        .join('');
    case 'hands': {
      const k = small ? 0.62 : 1;
      const one = (a: number, len: number, w: number, c: string) => {
        const e = place(len, a),
          b = place(len * 0.62, a),
          side = place(1, a + 2),
          nx = (side[0] - 50) * 8 * k,
          ny = (side[1] - 50) * 8 * k;
        return (
          line([50, 50], place(len * 0.7, a), c, w) +
          `<path d="M${n1(e[0])} ${n1(e[1])}L${n1(b[0] + nx)} ${n1(b[1] + ny)}L${n1(b[0] - nx)} ${n1(b[1] - ny)}z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`
        );
      };
      const ghost = (t: string, len: number) =>
        h.from?.[t] !== undefined
          ? `<g opacity=".32">${one(h.from[t], len, 5 * k, INK)}</g>` +
            arc(h.from[t], h.step![t], len * 0.8, t === 'a' ? TWO : ONE)
          : '';
      const c = FILL[s.h];
      const R = 38 * k;
      return (
        `<circle cx="50" cy="50" r="${n1(R + (small ? 0 : 3))}" fill="none" stroke="${FAINT}" stroke-width="1.500"/>` +
        ghost('a', R) +
        ghost('b', R * 0.56) +
        (s.b !== undefined ? line([50, 50], place(R * 0.56, s.b), ONE, 9 * k) : '') +
        one(s.a, R, 5 * k, c) +
        dot(50, 50, 5 * k, c)
      );
    }
    case 'poly':
      return (
        `<path d="${P(poly(s.s, 34))}" fill="${FILL[s.f]}" fill-opacity="${s.f === 0 ? 1 : 0.9}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>` +
        poly(s.s, 34)
          .map(q => dot(q[0], q[1], 5.5, INK, 'stroke="#0d151d" stroke-width="2"'))
          .join('')
      );
    case 'tally':
      return DICE[s.d]
        .map(i =>
          dot(24 + (i % 3) * 26, 24 + Math.floor(i / 3) * 26, 9, FILL[s.h], `stroke="${INK}" stroke-width="1.500"`),
        )
        .join('');
    case 'nest': {
      const [a, b, c] = shapes3(s.o),
        k = (x: number) => h.shapes?.[x] || INK;
      const R = (x: number, r: number) => (x === 3 ? r * 0.93 : x === 2 ? r * 0.95 : x === 4 ? r * 0.98 : r);
      return (
        shape(a, R(a, 38), `fill="none" stroke="${k(a)}" stroke-width="3.400" stroke-linejoin="round"`) +
        shape(b, R(b, 21), `fill="#0d151d" stroke="${k(b)}" stroke-width="3.400" stroke-linejoin="round"`) +
        shape(c, R(c, 8.5), `fill="${k(c)}" stroke="${k(c)}" stroke-width="1.500" stroke-linejoin="round"`)
      );
    }
    case 'glyph': {
      const m = M4[s.g];
      return `<g transform="translate(50 50) matrix(${m[0]} ${m[2]} ${m[1]} ${m[3]} 0 0) translate(-50 -50)" stroke="${INK}" stroke-width="5" fill="none">${GLYPH[s.gl]}</g>`;
    }
    case 'walk': {
      let o = at8.map(([x, y]) => dot(x, y, 2.2, FAINT)).join('');
      for (const t of ['p', 'q'])
        if (h.from?.[t] !== undefined) {
          const st = h.step![t],
            n = Math.abs(st);
          for (let i = 0; i < n; i++) {
            const a = at8[mod(h.from[t] + i * Math.sign(st), 8)],
              b = at8[mod(h.from[t] + (i + 1) * Math.sign(st), 8)];
            o += line(a, b, t === 'p' ? TWO : ONE, 2.4, 'stroke-dasharray="1 5"');
          }
          const g = at8[h.from[t]];
          o += `<circle cx="${g[0]}" cy="${g[1]}" r="7" fill="none" stroke="${t === 'p' ? TWO : ONE}" stroke-width="2"/>`;
        }
      if (s.q !== undefined) {
        const [x, y] = at8[s.q];
        o += `<rect x="${x - 8}" y="${y - 8}" width="16" height="16" fill="#0d151d" stroke="${ONE}" stroke-width="3.600"/>`;
      }
      const [x, y] = at8[s.p];
      return o + dot(x, y, s.p === s.q ? 4.6 : 8.5, INK);
    }
    case 'edge': {
      const bar = (i: number, c: string, dash?: boolean) => {
        const d = dash ? 'stroke-dasharray="1 8"' : '';
        return i < 4
          ? line(
              [
                [34, 9],
                [91, 34],
                [66, 91],
                [9, 66],
              ][i] as V,
              [
                [66, 9],
                [91, 66],
                [34, 91],
                [9, 34],
              ][i] as V,
              c,
              7,
              d,
            )
          : dash
            ? `<circle cx="${[12, 88, 88, 12][i - 4]}" cy="${[12, 12, 88, 88][i - 4]}" r="6" fill="none" stroke="${c}" stroke-width="2.200" stroke-dasharray="2 3"/>`
            : dot([12, 88, 88, 12][i - 4], [12, 12, 88, 88][i - 4], 7, c);
      };
      return bitsOf(h.part ? 255 : s.e)
        .map(i => {
          const c = h.part ? h.part(i) : { c: INK };
          return c ? bar(i, c.c, (c as any).dash) : '';
        })
        .join('');
    }
  }
}
/** An arrow along a circle, from where it was to where it is. */
function arc(from: number, step: number, r: number, c: string) {
  const a = place(r, from),
    b = place(r, from + step),
    big = Math.abs(step) > 4 ? 1 : 0;
  return `<path d="M${n1(a[0])} ${n1(a[1])}A${n1(r)} ${n1(r)} 0 ${big} ${step > 0 ? 1 : 0} ${n1(b[0])} ${n1(b[1])}" fill="none" stroke="${c}" stroke-width="2.600" stroke-dasharray="2 4" stroke-linecap="round"/>`;
}
export const drawSquare = (p: Pick<Pattern, 'look' | 'inside'>, s: State, h: Hint = {}) =>
  drawOne(p.look, s, h, false) + (p.inside ? drawOne(p.inside, s, h, true) : '');

/**
 * How each of the nine squares is drawn while the rule is being explained, the signs between them, and a number under
 * each one.
 */
export function explain(p: Pattern): { hint: Hint; label: string }[] & { signs?: [string, string] } {
  const val = (r: number, c: number, t: string) => p.squares[p.down ? c * 3 + r : r * 3 + c][t];
  const out: any = [];
  const main = p.rules[0];
  for (let i = 0; i < 9; i++) {
    const r = p.down ? i % 3 : Math.floor(i / 3),
      c = p.down ? Math.floor(i / 3) : i % 3;
    const h: Hint = {};
    let label = '';
    for (const q of p.rules) {
      if (['add', 'take', 'odd', 'both'].includes(q.kind)) {
        const a = val(r, 0, q.trait),
          b = val(r, 1, q.trait),
          z = val(r, 2, q.trait);
        const on = (m: number, k: number) => !!(m & (1 << k));
        h.part = k => {
          const A = on(a, k),
            B = on(b, k),
            Z = on(z, k),
            here = c === 0 ? A : c === 1 ? B : Z;
          if (q.kind === 'both') return here ? (Z ? { c: TWO, w: 6.5 } : { c: 'rgba(234,242,246,.32)' }) : null;
          if (q.kind === 'take')
            return c === 2
              ? Z
                ? { c: ONE }
                : null
              : c === 1
                ? B
                  ? { c: GONE }
                  : null
                : A
                  ? B
                    ? { c: GONE, dash: true }
                    : { c: ONE }
                  : null;
          if (q.kind === 'odd') {
            if (A && B) return c === 2 ? null : { c: GONE, dash: true };
            return here ? { c: A ? ONE : TWO } : null;
          }
          return here ? { c: A && B ? INK : A ? ONE : TWO } : null;
        };
      }
      if ((q.kind === 'walk' || q.kind === 'turn') && c > 0) {
        (h.from ||= {})[q.trait] = val(r, c - 1, q.trait);
        (h.step ||= {})[q.trait] = q.step!;
      }
      if (q.kind === 'grow' && c > 0) {
        const old = spokes(val(r, c - 1, q.trait));
        h.part = k => ({ c: old.includes(k) ? INK : TWO });
      }
      if (q.kind === 'slide') {
        const first = val(r, 0, 'l'),
          dx = q.step! % 3,
          dy = Math.floor(q.step! / 3),
          T = [ONE, TWO, INK, GONE, '#a5e3b4'];
        const now = new Map(bitsOf(first).map((k, j) => [bitsOf(slide(1 << k, dx * c, dy * c))[0], T[j]]));
        h.part = k => (now.has(k) ? { c: now.get(k)! } : null);
      }
      if (q.kind === 'nest') {
        const s = shapes3(val(r, 0, 'o'));
        h.shapes = { [s[0]]: ONE, [s[1]]: TWO, [s[2]]: INK };
      }
      if (q.kind === 'count' || q.kind === 'less') label = String(val(r, c, 'd'));
      if (q.kind === 'sides') label = String(val(r, c, 's'));
    }
    out.push({ hint: h, label });
  }
  const S: Partial<Record<Kind, [string, string]>> = {
    add: ['+', '='],
    take: ['\u2212', '='],
    odd: ['+', '='],
    both: ['&', '='],
    count: ['+', '='],
    less: ['\u2212', '='],
    flip: ['\u2194', '\u2195'],
    walk: ['\u203a', '\u203a'],
    turn: ['\u203a', '\u203a'],
    sides: main.step! > 0 ? ['+1', '+1'] : ['\u22121', '\u22121'],
    grow: ['+1', '+1'],
    slide: ['\u203a', '\u203a'],
    nest: ['\u203a', '\u203a'],
  };
  out.signs = S[main.kind];
  return out;
}
/** What a screen reader says about a square. */
const SAY_SHAPE = ['circle', 'square', 'triangle', 'diamond', 'cross'],
  SAY_FILL = ['empty', 'blue', 'yellow', 'white'],
  SAY_DIR = ['up', 'up right', 'right', 'down right', 'down', 'down left', 'left', 'up left'],
  SAY_AT = ['top left', 'top', 'top right', 'right', 'bottom right', 'bottom', 'bottom left', 'left'];
const SAY_LINE = [
    'top side',
    'right side',
    'bottom side',
    'left side',
    'one diagonal',
    'other diagonal',
    'middle line down',
    'middle line across',
  ],
  SAY_EDGE = [
    'top bar',
    'right bar',
    'bottom bar',
    'left bar',
    'top left dot',
    'top right dot',
    'bottom right dot',
    'bottom left dot',
  ],
  SAY_LAMP = ['top left', 'top', 'top right', 'left', 'middle', 'right', 'bottom left', 'bottom', 'bottom right'];
export function describe(p: Pick<Pattern, 'look' | 'inside'>, s: State): string {
  const one = (l: Look): string => {
    switch (l) {
      case 'figure':
        return `${s.n > 1 ? s.n + ' ' : ''}${['small', '', 'big'][s.z]} ${SAY_FILL[s.f]} ${SAY_SHAPE[s.sh]}${s.n > 1 ? 's' : ''}`.trim();
      case 'strokes':
        return bitsOf(s.k)
          .map(i => SAY_LINE[i])
          .join(', ');
      case 'spokes':
        return `${s.c % 10} spokes from ${SAY_DIR[Math.floor(s.c / 10)]}`;
      case 'lamps':
        return (
          'dots ' +
          bitsOf(s.l)
            .map(i => SAY_LAMP[i])
            .join(', ')
        );
      case 'hands':
        return `hand pointing ${SAY_DIR[s.a]}${s.b !== undefined ? `, short hand ${SAY_DIR[s.b]}` : ''}, ${SAY_FILL[s.h]}`;
      case 'poly':
        return `${s.s} corners, ${SAY_FILL[s.f]}`;
      case 'tally':
        return `${s.d} ${SAY_FILL[s.h]} dots`;
      case 'nest':
        return shapes3(s.o)
          .map(x => SAY_SHAPE[x])
          .join(' around ');
      case 'glyph':
        return `figure ${s.gl + 1}, ${s.g >= 4 ? 'mirrored, ' : ''}turned ${(s.g % 4) * 90} degrees`;
      case 'walk':
        return `dot ${SAY_AT[s.p]}${s.q !== undefined ? `, open square ${SAY_AT[s.q]}` : ''}`;
      case 'edge':
        return bitsOf(s.e)
          .map(i => SAY_EDGE[i])
          .join(', ');
      default:
        return '';
    }
  };
  return [one(p.look), p.inside ? 'inside: ' + one(p.inside) : ''].filter(Boolean).join('. ');
}
