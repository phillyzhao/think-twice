/**
 * Questions for the baseline test that make themselves up: rows of numbers, scales, and a table seen from the other side.
 *
 * In all of them the choices come in pairs that get half of it right, so the right one never stands out. `scripts/scores.mjs` checks that:
 * somebody who only sees the choices has to do no better than luck.
 */
import { pick, shuffle } from '../core/dom';

const between = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

// ---------- what comes next ----------
/** Starts at `a` and adds a gap each time. */
const steps = (a: number, gap: (i: number) => number, n = 6) => {
  const s = [a];
  for (let i = 0; i < n - 1; i++) s.push(s[i] + gap(i));
  return s;
};
/** Each number is made out of the one before it. */
const chain = (a: number, next: (x: number, i: number) => number, n = 6) => {
  const s = [a];
  for (let i = 0; i < n - 1; i++) s.push(next(s[i], i));
  return s;
};
/** Two rows taking turns. */
const turns = (a: number[], b: number[]) => a.flatMap((x, i) => (i < b.length ? [x, b[i]] : [x]));
/** Each number is made out of the two before it. */
const family = (a: number, b: number, next: (x: number, y: number) => number, n = 7) => {
  const s = [a, b];
  while (s.length < n) s.push(next(s[s.length - 2], s[s.length - 1]));
  return s;
};

/** Twelve levels, three kinds of rule on each, so the same trick doesn't come up twice in a row. The last number is the answer. */
const ROWS: (() => number[])[][] = [
  [
    () => {
      const d = between(1, 5);
      return steps(between(1, 9), () => d);
    },
    () => {
      const d = between(1, 3);
      return steps(between(20, 40), () => -d);
    },
    () => steps(between(1, 9), () => 10),
  ],
  [
    () => {
      const d = between(6, 12);
      return steps(between(2, 20), () => d);
    },
    () => {
      const d = between(4, 9);
      return steps(between(60, 99), () => -d);
    },
    () => {
      const d = pick([15, 20, 25]);
      return steps(between(1, 8) * 5, () => d);
    },
  ],
  [
    () => chain(between(1, 5), x => x * 2),
    () => {
      const p = between(1, 3),
        q = p + between(1, 4);
      return steps(between(1, 9), i => (i % 2 ? q : p), 7);
    },
    () => chain(between(1, 6) * 32, x => x / 2),
  ],
  [
    () => {
      const g = between(1, 3);
      return steps(between(1, 9), i => g + i);
    },
    () => {
      const p = between(4, 8),
        q = between(1, 3);
      return steps(between(4, 15), i => (i % 2 ? -q : p), 7);
    },
    () => chain(between(1, 4), x => x * 3, 5),
  ],
  [
    () => {
      const d = between(1, 3),
        e = between(4, 6);
      return turns(
        steps(between(1, 6), () => d, 4),
        steps(between(20, 40), () => e, 4),
      );
    },
    () => {
      const g = between(1, 4);
      return steps(between(1, 9), i => g + 2 * i);
    },
    () => {
      const g = between(9, 13);
      return steps(between(1, 9), i => g - i);
    },
  ],
  [
    () => family(between(1, 4), between(2, 6), (x, y) => x + y),
    () => {
      const d = between(2, 5),
        e = between(2, 5);
      return turns(
        steps(between(1, 6), () => d, 4),
        steps(between(25, 40), () => -e, 4),
      );
    },
    () => {
      const g = between(3, 5);
      return steps(between(1, 6), i => g + 3 * i);
    },
  ],
  [
    () => {
      const k = pick([-1, 1]);
      return chain(between(2, 5), x => x * 2 + k);
    },
    () => {
      const o = between(1, 4);
      return Array.from({ length: 6 }, (_, i) => (i + o) ** 2);
    },
    () => chain(between(1, 4), (x, i) => (i % 2 ? x + 3 : x * 2), 7),
  ],
  [
    () => {
      const o = between(1, 3),
        k = pick([-1, 1, 2, 3]);
      return Array.from({ length: 6 }, (_, i) => (i + o) ** 2 + k);
    },
    () => chain(between(1, 3), (x, i) => x * (i + 1)),
    () => {
      const g = between(1, 3);
      return steps(between(1, 9), i => g * 2 ** i);
    },
  ],
  [
    () => {
      const k = between(1, 3);
      return family(between(1, 3), between(2, 5), (x, y) => x + y + k);
    },
    () => {
      const k = pick([-2, -1, 1, 2]);
      return chain(between(2, 4), x => x * 3 + k, 5);
    },
    () => {
      const k = between(1, 2);
      return chain(between(3, 6), (x, i) => (i % 2 ? x - k : x * 2), 7);
    },
  ],
  [
    () => {
      const d = between(2, 6);
      return turns(
        chain(between(1, 3), x => x * 2, 4),
        steps(between(5, 20), () => d, 4),
      );
    },
    () => {
      const o = between(1, 3);
      return Array.from({ length: 6 }, (_, i) => (i + o) * (i + o + 1));
    },
    () => {
      const g = family(between(1, 2), between(2, 3), (x, y) => x + y, 5);
      return steps(between(1, 9), i => g[i]);
    },
  ],
  [
    () => {
      const k = pick([-1, 0, 1]);
      return Array.from({ length: 5 }, (_, i) => (i + 1) ** 3 + k);
    },
    () => {
      const g = between(1, 3);
      return steps(between(1, 6), i => g + (i * (i + 1)) / 2, 7);
    },
    () => chain(between(1, 3), (x, i) => x * 2 + i + 1),
  ],
  [
    () => family(between(1, 2), between(2, 3), (x, y) => 2 * x + y),
    () => chain(between(1, 3), (x, i) => (i % 2 ? x + i + 1 : x * (i + 2)), 6),
    () => family(between(1, 2), between(2, 3), (x, y) => x * y + 1, 5),
  ],
];
let lastKind = -1;
/** A row of numbers with a rule. Level 1 to 12. */
export function numberRow(level: number): { shown: number[]; next: number } {
  const kinds = ROWS[Math.max(0, Math.min(11, Math.round(level) - 1))];
  let k = between(0, 2);
  if (k === lastKind) k = (k + 1) % 3;
  lastKind = k;
  const s = kinds[k]();
  return { shown: s.slice(0, -1), next: s[s.length - 1] };
}

// ---------- what balances ----------
/** How many of each shape: [big, middle, extra, small]. The small one is what everything is counted in at the end. */
export type Pan = [number, number, number, number];
export interface Balance {
  clues: [Pan, Pan][];
  ask: Pan;
  options: number[];
  right: number;
  /** What each shape weighs, for the checks. */ weigh: Pan;
}
const pan = (big = 0, middle = 0, extra = 0, small = 0): Pan => [big, middle, extra, small];

/** One kind of puzzle: what the scales show, what it asks about, and what everything weighs. */
type Kind = () => { clues: [Pan, Pan][]; ask: Pan; weigh: Pan };
const A = pan(1),
  B = pan(0, 1),
  C = pan(0, 0, 1),
  o = (n: number) => pan(0, 0, 0, n);
const plus = (...p: Pan[]): Pan => p.reduce((x, y) => x.map((n, i) => n + y[i]) as Pan, pan());
const two = (p: Pan) => plus(p, p);
/** Eight levels: one scale, then two that lead to each other, then two or three that only make sense together. */
const BALANCES: Kind[][] = [
  [
    () => {
      const a = between(2, 4);
      return { clues: [[A, o(a)]], ask: two(A), weigh: [a, 0, 0, 1] };
    },
    () => {
      const a = between(2, 5);
      return { clues: [[A, o(a)]], ask: plus(A, o(between(1, 2))), weigh: [a, 0, 0, 1] };
    },
  ],
  [
    () => {
      const a = between(2, 3);
      return { clues: [[two(A), o(2 * a)]], ask: pick([A, plus(A, o(1)), plus(A, o(2))]), weigh: [a, 0, 0, 1] };
    },
    () => {
      const a = between(2, 4);
      return { clues: [[plus(A, o(1)), o(a + 1)]], ask: pick([two(A), plus(A, o(2))]), weigh: [a, 0, 0, 1] };
    },
    () => {
      const a = between(1, 2);
      return { clues: [[plus(A, A, A), o(3 * a)]], ask: two(A), weigh: [a, 0, 0, 1] };
    },
  ],
  [
    () => {
      const b = between(2, 4),
        a = b + between(1, 3);
      return {
        clues: [
          [B, o(b)],
          [A, plus(B, o(a - b))],
        ],
        ask: A,
        weigh: [a, b, 0, 1],
      };
    },
    () => {
      const b = between(2, 4),
        a = between(2, 4);
      return {
        clues: [
          [B, o(b)],
          [A, o(a)],
        ],
        ask: plus(A, B),
        weigh: [a, b, 0, 1],
      };
    },
    () => {
      const b = between(2, 4);
      return {
        clues: [
          [B, o(b)],
          [A, two(B)],
        ],
        ask: A,
        weigh: [2 * b, b, 0, 1],
      };
    },
  ],
  [
    () => {
      const b = between(2, 4);
      return {
        clues: [
          [A, two(B)],
          [B, o(b)],
        ],
        ask: b === 2 ? plus(A, B) : plus(A, o(1)),
        weigh: [2 * b, b, 0, 1],
      };
    },
    () => {
      const b = between(2, 3),
        a = between(2, 5);
      return {
        clues: [
          [plus(A, B), o(a + b)],
          [B, o(b)],
        ],
        ask: a < 4 ? two(A) : A,
        weigh: [a, b, 0, 1],
      };
    },
    () => {
      const b = between(3, 5),
        a = b - 1;
      return {
        clues: [
          [plus(A, o(1)), B],
          [B, o(b)],
        ],
        ask: b < 5 ? pick([two(A), plus(A, B)]) : A,
        weigh: [a, b, 0, 1],
      };
    },
    () => {
      const a = between(2, 3);
      return {
        clues: [
          [two(A), B],
          [B, o(2 * a)],
        ],
        ask: pick([plus(A, o(1)), plus(A, o(2))]),
        weigh: [a, 2 * a, 0, 1],
      };
    },
  ],
  [
    () => {
      const a = between(2, 4),
        b = pick([2, 4].filter(x => x < 2 * a));
      return {
        clues: [
          [two(A), plus(B, o(2 * a - b))],
          [B, o(b)],
        ],
        ask: pick([plus(A, B), A]),
        weigh: [a, b, 0, 1],
      };
    },
    () => {
      const b = between(2, 4);
      return {
        clues: [
          [plus(A, o(1)), two(B)],
          [B, o(b)],
        ],
        ask: A,
        weigh: [2 * b - 1, b, 0, 1],
      };
    },
    () => {
      const b = between(2, 4),
        a = between(2, 4);
      return {
        clues: [
          [plus(A, B), o(a + b)],
          [plus(B, o(1)), o(b + 1)],
        ],
        ask: a < 4 ? two(A) : A,
        weigh: [a, b, 0, 1],
      };
    },
    () => {
      const b = between(2, 3),
        k = between(1, 2);
      return {
        clues: [
          [A, plus(B, o(k))],
          [two(B), o(2 * b)],
        ],
        ask: plus(A, B),
        weigh: [b + k, b, 0, 1],
      };
    },
  ],
  [
    () => {
      const b = between(1, 3),
        a = b + between(1, 2);
      return {
        clues: [
          [plus(A, B), o(a + b)],
          [A, plus(B, o(a - b))],
        ],
        ask: pick([A, two(B)]),
        weigh: [a, b, 0, 1],
      };
    },
    () => {
      const c = between(1, 2);
      return {
        clues: [
          [A, plus(B, o(c))],
          [plus(A, o(c)), two(B)],
        ],
        ask: c === 1 ? plus(A, B) : A,
        weigh: [3 * c, 2 * c, 0, 1],
      };
    },
    () => {
      const b = between(1, 2);
      return {
        clues: [
          [plus(A, B), o(3 * b)],
          [A, two(B)],
        ],
        ask: pick([A, plus(A, o(1)), two(B)]),
        weigh: [2 * b, b, 0, 1],
      };
    },
    () => {
      const b = between(1, 3);
      return {
        clues: [
          [two(A), plus(B, B, o(2))],
          [plus(A, B), o(2 * b + 1)],
        ],
        ask: b < 3 ? two(A) : A,
        weigh: [b + 1, b, 0, 1],
      };
    },
  ],
  [
    () => {
      const b = between(2, 3);
      return {
        clues: [
          [A, two(B)],
          [plus(B, o(1)), C],
          [C, o(b + 1)],
        ],
        ask: pick([A, plus(B, C)]),
        weigh: [2 * b, b, b + 1, 1],
      };
    },
    () => {
      const b = between(2, 3),
        c = b + 1;
      return {
        clues: [
          [plus(B, C), o(b + c)],
          [C, plus(B, o(1))],
          [A, plus(C, o(1))],
        ],
        ask: pick([A, plus(A, B)]),
        weigh: [c + 1, b, c, 1],
      };
    },
    () => {
      const c = between(2, 3);
      return {
        clues: [
          [A, plus(B, o(1))],
          [B, plus(C, o(1))],
          [two(C), o(2 * c)],
        ],
        ask: pick([A, plus(A, C)]),
        weigh: [c + 2, c + 1, c, 1],
      };
    },
    () => {
      const c = between(3, 4),
        b = between(2, 3);
      return {
        clues: [
          [plus(A, B), two(C)],
          [C, o(c)],
          [B, o(b)],
        ],
        ask: pick([A, plus(A, o(1))]),
        weigh: [2 * c - b, b, c, 1],
      };
    },
  ],
  [
    () => {
      const a = between(3, 5),
        b = a - 1;
      return {
        clues: [
          [plus(A, B), plus(C, o(1))],
          [C, two(B)],
          [A, o(a)],
        ],
        ask: a < 5 ? C : plus(B, o(1)),
        weigh: [a, b, 2 * b, 1],
      };
    },
    () => {
      const b = between(2, 3),
        a = b + 1,
        c = a + b - 2;
      return {
        clues: [
          [plus(A, B), plus(C, o(2))],
          [A, plus(B, o(1))],
          [plus(C, o(1)), o(c + 1)],
        ],
        ask: pick([plus(A, B), two(A)]),
        weigh: [a, b, c, 1],
      };
    },
    () => {
      const [a, b, c] = shuffle([between(1, 2), 3, between(4, 5)]);
      return {
        clues: [
          [plus(A, B), o(a + b)],
          [plus(B, C), o(b + c)],
          [plus(A, C), o(a + c)],
        ],
        ask: pick([plus(A, o(1)), plus(B, o(2)), plus(A, B, C)]),
        weigh: [a, b, c, 1],
      };
    },
    () => {
      const b = between(2, 3);
      return {
        clues: [
          [two(A), plus(C, o(2))],
          [C, two(B)],
          [plus(B, o(1)), o(b + 1)],
        ],
        ask: b === 2 ? plus(A, C) : pick([two(A), plus(A, B)]),
        weigh: [b + 1, b, 2 * b, 1],
      };
    },
  ],
];
const weight = (p: Pan, w: Pan) => p.reduce((sum, n, i) => sum + n * w[i], 0);
/**
 * Something balances something else. What balances this? Level 1 to 8. The choices are four numbers in a row, and the right one is just as likely
 * to be any of them.
 */
export function balance(level: number): Balance {
  for (;;) {
    const q = pick(BALANCES[Math.max(0, Math.min(7, Math.round(level) - 1))])(),
      t = weight(q.ask, q.weigh),
      low = t - between(0, 3);
    if (low < 1 || low + 3 > 10) continue;
    const options = shuffle([low, low + 1, low + 2, low + 3]);
    return { ...q, clues: q.clues.map(([a, b]) => (Math.random() < 0.5 ? [a, b] : [b, a])), options, right: options.indexOf(t) };
  }
}

// ---------- from the other side ----------
/** What's on the table: for each of the nine spots (eight around, one in the middle) which thing is there, or -1. */
export type Table = number[];
export interface Seat {
  table: Table;
  /** Where they sit, in eighths of a turn from you. */ turn: number;
  options: Table[];
  right: number;
}
/** The table as somebody sees it who sits `turn` eighths further around. */
export const seenFrom = (t: Table, turn: number): Table => {
  const o = t.slice();
  for (let i = 0; i < 8; i++) o[i] = t[(i + turn + 8) % 8];
  return o;
};
const mirror = (t: Table): Table => {
  const o = t.slice();
  for (let i = 0; i < 8; i++) o[i] = t[(8 - i) % 8];
  return o;
};
const swap = (t: Table, a: number, b: number): Table => t.map(x => (x === a ? b : x === b ? a : x));
/** [how many things, how far around they sit, the mistake the wrong pictures make] */
const SEATS: [number, number[], ('yours' | 'back' | 'mirror')[]][] = [
  [2, [2, 4, 6], ['yours']],
  [3, [2, 4, 6], ['yours']],
  [3, [2, 6], ['back', 'mirror']],
  [4, [2, 4, 6], ['mirror', 'yours']],
  [4, [1, 3, 5, 7], ['yours', 'back']],
  [5, [3, 5], ['back', 'mirror']],
  [6, [3, 5, 2, 6], ['back', 'mirror']],
  [6, [3, 5], ['mirror', 'back']],
];
/**
 * A table from above, with you at the bottom and somebody else further around. Which picture is what they see? Level 1 to 8.
 * Two of the four pictures are turned the right way, and two have everything in the right order. Only one has both.
 */
export function seat(level: number): Seat {
  const [n, turnsOf, mistakes] = SEATS[Math.max(0, Math.min(7, Math.round(level) - 1))];
  for (;;) {
    const spots = shuffle([0, 1, 2, 3, 4, 5, 6, 7, ...(n > 3 ? [8] : [])]).slice(0, n),
      table: Table = Array(9).fill(-1),
      things = shuffle([0, 1, 2, 3, 4, 5]).slice(0, n);
    spots.forEach((s, i) => (table[s] = things[i]));
    const turn = pick(turnsOf),
      kind = pick(mistakes),
      seen = seenFrom(table, turn),
      wrong = kind === 'yours' ? table : kind === 'back' ? seenFrom(table, 8 - turn) : mirror(seen);
    const [a, b] = shuffle(things),
      all = [seen, wrong, swap(seen, a, b), swap(wrong, a, b)];
    if (new Set(all.map(x => x.join())).size < 4) continue;
    const order = shuffle([0, 1, 2, 3]);
    return { table, turn, options: order.map(i => all[i]), right: order.indexOf(0) };
  }
}

// ---------- lights ----------
/** Which of the nine blocks light up, in order. No block twice. */
export function lights(n: number): number[] {
  return shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, Math.max(2, Math.min(9, n)));
}
