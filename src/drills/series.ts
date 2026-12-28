/**
 * What comes next: rows of numbers or letters that follow a rule. Only makes them, never touches the page.
 * `guesses` tries every rule this file knows on the part you can see. A row is only used when all the rules that fit
 * agree on what's next.
 */
import { pick, shuffle } from '../core/dom';

export interface Series {
  level: number;
  kind: string;
  letters: boolean;
  /** What you see, and what comes next. */
  shown: string[];
  answer: string;
  why: string;
  /** What happens between each two neighbors, for showing the rule on the row itself. */
  gaps: string[];
  /** Two rows taking turns: what happens from one to the next but one. */
  turns: string[] | null;
}
interface Draft {
  v: number[];
  kind: string;
  why: string;
  gaps?: string[];
  turns?: string[];
  letters?: boolean;
}

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const plus = (d: number) => (d < 0 ? `\u2212${-d}` : `+${d}`);
const diffs = (v: number[]) => v.slice(1).map((x, i) => x - v[i]);
const every = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
const grow = (first: number[], n: number, f: (v: number[], i: number) => number) => {
  const v = first.slice();
  while (v.length < n) v.push(f(v, v.length));
  return v;
};
const digits = (x: number) =>
  String(Math.abs(x))
    .split('')
    .reduce((a, d) => a + +d, 0);
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61];
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CONSONANTS = [...ABC].filter(c => !'AEIOU'.includes(c)).map(c => ABC.indexOf(c));

// ---------- one right answer ----------
/** Every value that some rule in this file would put next. */
export function guesses(v: number[]): Set<number> {
  const out = new Set<number>(),
    n = v.length,
    d = diffs(v),
    all = (l: number[]) => l.every(x => x === l[0]);
  const say = (ok: boolean, x: number) => {
    if (ok && Number.isFinite(x) && Number.isInteger(x)) out.add(x);
  };
  say(all(d), v[n - 1] + d[0]);
  const dd = diffs(d);
  say(dd.length >= 2 && all(dd), v[n - 1] + d[n - 2] + dd[0]);
  const d3 = diffs(dd);
  say(d3.length >= 2 && all(d3), v[n - 1] + d[n - 2] + dd[dd.length - 1] + d3[0]);
  // each one is some number of times the last, plus something. The same for the gaps.
  const linear = (l: number[]): number | null => {
    if (l.length < 4 || l[1] === l[0]) return null;
    const k = (l[2] - l[1]) / (l[1] - l[0]),
      c = l[1] - k * l[0];
    return Math.abs(k) >= 0.2 && l.slice(1).every((x, i) => Math.abs(x - (k * l[i] + c)) < 1e-9)
      ? k * l[l.length - 1] + c
      : null;
  };
  const a = linear(v);
  if (a !== null) say(true, Math.round(a * 1e6) / 1e6);
  const g = linear(d);
  if (g !== null) say(true, v[n - 1] + Math.round(g * 1e6) / 1e6);
  // taking turns: two gaps, two rows, or two different steps
  if (n >= 5)
    say(
      d.every((x, i) => x === d[i % 2]),
      v[n - 1] + d[(n - 1) % 2],
    );
  const own = v.filter((_, i) => i % 2 === n % 2),
    other = v.filter((_, i) => i % 2 !== n % 2);
  if (own.length >= 3 && other.length >= 3) {
    const steady = (l: number[]) =>
      all(diffs(l)) || (l[0] !== 0 && l.slice(1).every((x, i) => x === l[i] * (l[1] / l[0])));
    if (steady(own) && steady(other)) {
      const o = diffs(own);
      say(true, all(o) ? own[own.length - 1] + o[0] : own[own.length - 1] * (own[1] / own[0]));
    }
  }
  if (n >= 5)
    for (const odd of [0, 1]) {
      const M = v
          .slice(1)
          .map((x, i) => [v[i], x])
          .filter((_, i) => i % 2 === odd),
        A = v
          .slice(1)
          .map((x, i) => [v[i], x])
          .filter((_, i) => i % 2 !== odd);
      if (M.length < 2 || A.length < 2 || M[0][0] === 0) continue;
      const k = M[0][1] / M[0][0],
        c = A[0][1] - A[0][0];
      if (k !== 1 && M.every(([x, y]) => y === x * k) && A.every(([x, y]) => y - x === c))
        say(true, (n - 1) % 2 === odd ? v[n - 1] * k : v[n - 1] + c);
    }
  // out of the ones before
  if (n >= 5) {
    const k = v[2] - v[1] - v[0];
    say(
      v.every((x, i) => i < 2 || x === v[i - 1] + v[i - 2] + k),
      v[n - 1] + v[n - 2] + k,
    );
    say(
      v.every((x, i) => i < 2 || x === v[i - 1] * v[i - 2]),
      v[n - 1] * v[n - 2],
    );
    say(
      v.every((x, i) => i < 3 || x === v[i - 1] + v[i - 2] + v[i - 3]),
      v[n - 1] + v[n - 2] + v[n - 3],
    );
  }
  if (n >= 4 && v.every(x => x > 0)) {
    const q = v[1] / v[0];
    say(
      v.every((x, i) => i < 1 || x === v[i - 1] * (q + i - 1)),
      v[n - 1] * (q + n - 1),
    );
    say(
      v.every((x, i) => i < 1 || x === v[i - 1] + digits(v[i - 1])),
      v[n - 1] + digits(v[n - 1]),
    );
    const p = PRIMES.indexOf(v[0]);
    say(p >= 0 && v.every((x, i) => x === PRIMES[p + i]), PRIMES[p + n]);
  }
  say(
    n >= 5 &&
      d.every((x, i) => Math.abs(x) === Math.abs(d[0]) + i && Math.sign(x) === Math.sign(d[0]) * (i % 2 ? -1 : 1)),
    v[n - 1] + (Math.abs(d[0]) + n - 1) * Math.sign(d[0]) * ((n - 1) % 2 ? -1 : 1),
  );
  return out;
}
/** The same for letters, as places in the alphabet. After Z comes A again. */
export function letterGuesses(v: number[]): Set<number> {
  const out = new Set<number>(),
    n = v.length,
    m = (x: number) => ((x % 26) + 26) % 26,
    d = diffs(v).map(m),
    all = (l: number[]) => l.every(x => x === l[0]);
  const last = v[n - 1];
  if (all(d)) out.add(m(last + d[0]));
  const dd = diffs(d).map(m);
  if (dd.length >= 2 && all(dd)) out.add(m(last + d[n - 2] + dd[0]));
  if (n >= 5 && d.every((x, i) => x === d[i % 2])) out.add(m(last + d[(n - 1) % 2]));
  const own = v.filter((_, i) => i % 2 === n % 2),
    other = v.filter((_, i) => i % 2 !== n % 2);
  if (own.length >= 3 && other.length >= 2) {
    const o = diffs(own).map(m),
      q = diffs(other).map(m);
    if (all(o) && all(q)) out.add(m(own[own.length - 1] + o[0]));
  }
  const c = v.map(x => CONSONANTS.indexOf(x));
  if (c.every(x => x >= 0)) {
    const e = diffs(c);
    if (all(e) && c[n - 1] + e[0] < CONSONANTS.length) out.add(CONSONANTS[c[n - 1] + e[0]]);
  }
  return out;
}

// ---------- the rules ----------
/** Where a row of `n` letters with this reach can start without falling off the end. */
const from = (reach: number) => ri(0, Math.max(0, 25 - reach));
const RECIPES: [number, number, () => Draft][] = [
  [
    1,
    2,
    () => {
      const d = ri(2, 9),
        a = ri(1, 20);
      return { v: every(6, i => a + d * i), kind: 'plus', why: `Add ${d} each time.` };
    },
  ],
  [
    1,
    3,
    () => {
      const d = ri(3, 9),
        a = ri(60, 99);
      return { v: every(6, i => a - d * i), kind: 'minus', why: `Take away ${d} each time.` };
    },
  ],
  [
    1,
    3,
    () => {
      const d = ri(2, 4),
        a = from(5 * d);
      return {
        v: every(6, i => a + d * i),
        kind: 'letter step',
        letters: true,
        why: d === 2 ? 'Every second letter.' : `Go ${d} letters further each time.`,
      };
    },
  ],
  [
    2,
    4,
    () => {
      const k = pick([2, 2, 3]),
        a = ri(1, 5);
      return {
        v: every(k === 3 ? 5 : 6, i => a * k ** i),
        kind: 'times',
        why: `Multiply by ${k} each time.`,
        gaps: every(k === 3 ? 4 : 5, () => `\u00d7${k}`),
      };
    },
  ],
  [
    3,
    4,
    () => {
      const a = ri(1, 5) * 2 + 1;
      return {
        v: every(6, i => a * 2 ** (5 - i)),
        kind: 'half',
        why: 'Cut it in half each time.',
        gaps: every(5, () => '\u00f72'),
      };
    },
  ],
  [
    3,
    5,
    () => {
      const a = ri(1, 9),
        d = ri(1, 3),
        s = ri(1, 4);
      return {
        v: grow([a], 6, (v, i) => v[i - 1] + s + d * (i - 1)),
        kind: 'growing gaps',
        why: `The gaps grow by ${d} each time.`,
      };
    },
  ],
  [
    4,
    6,
    () => {
      const a = from(15);
      return {
        v: grow([a], 6, (v, i) => v[i - 1] + i),
        kind: 'letter gaps',
        letters: true,
        why: 'The steps get one bigger each time: 1, 2, 3, 4, 5.',
      };
    },
  ],
  [
    4,
    6,
    () => {
      const p = ri(3, 8),
        q = ri(1, p - 1),
        a = ri(5, 20);
      return {
        v: grow([a], 7, (v, i) => v[i - 1] + (i % 2 ? p : -q)),
        kind: 'back and forth',
        why: `Add ${p}, then take away ${q}, over and over.`,
      };
    },
  ],
  [
    5,
    6,
    () => {
      const p = ri(3, 6),
        q = ri(1, 2),
        a = from(3 * p);
      return {
        v: grow([a], 7, (v, i) => v[i - 1] + (i % 2 ? p : -q)),
        kind: 'letters back and forth',
        letters: true,
        why: `Go ${p} letters forward, then ${q} back, over and over.`,
      };
    },
  ],
  [
    5,
    7,
    () => {
      const a = ri(60, 95),
        s = ri(9, 13);
      return {
        v: grow([a], 6, (v, i) => v[i - 1] - (s - i)),
        kind: 'shrinking gaps',
        why: 'It goes down, and each step is one smaller than the last.',
      };
    },
  ],
  [
    5,
    7,
    () => {
      const a = ri(1, 6),
        b = ri(20, 40),
        d = ri(2, 5),
        e = ri(2, 5);
      return {
        v: every(8, i => (i % 2 ? b - e * ((i - 1) / 2) : a + d * (i / 2))),
        kind: 'two rows',
        why: `Two rows take turns. One goes up by ${d}, the other goes down by ${e}.`,
        turns: every(6, i => plus(i % 2 ? -e : d)),
      };
    },
  ],
  [
    5,
    7,
    () => {
      const a = ri(0, 4),
        z = 25 - ri(0, 4);
      return {
        v: every(7, i => (i % 2 ? z - (i - 1) / 2 : a + i / 2)),
        kind: 'two letter rows',
        letters: true,
        why: 'Two rows take turns. One goes forward through the alphabet, the other goes backward.',
        turns: every(5, i => (i % 2 ? '\u22121' : '+1')),
      };
    },
  ],
  [
    6,
    8,
    () => {
      const a = ri(1, 9),
        s = ri(1, 3);
      return {
        v: grow([a], 6, (v, i) => v[i - 1] + s * 2 ** (i - 1)),
        kind: 'doubling gaps',
        why: 'The gaps double each time.',
      };
    },
  ],
  [
    6,
    8,
    () => {
      const a = ri(0, 13);
      return {
        v: every(7, i => CONSONANTS[a + i]),
        kind: 'no vowels',
        letters: true,
        why: 'It\u2019s the alphabet with the vowels left out.',
      };
    },
  ],
  [
    6,
    8,
    () => {
      const a = ri(1, 5),
        b = ri(2, 7);
      return {
        v: grow([a, b], 7, v => v[v.length - 1] + v[v.length - 2]),
        kind: 'two before',
        why: 'Each number is the two before it added together.',
      };
    },
  ],
  [
    7,
    9,
    () => {
      const o = ri(1, 4),
        k = pick([-1, 1, 2, 3]);
      return {
        v: every(6, i => (i + o) ** 2 + k),
        kind: 'squares',
        why: `Square numbers, ${k > 0 ? 'plus ' + k : 'minus 1'}: ${o} \u00d7 ${o}, ${o + 1} \u00d7 ${o + 1}, and so on.`,
      };
    },
  ],
  [
    7,
    9,
    () => {
      const p = ri(2, 4),
        q = p + ri(1, 2),
        a = ri(0, 25);
      return {
        v: grow([a], 7, (v, i) => (v[i - 1] + (i % 2 ? p : q)) % 26),
        kind: 'letters, two steps',
        letters: true,
        why: `Go ${p} letters further, then ${q}, over and over. After Z it starts again at A.`,
      };
    },
  ],
  [
    8,
    10,
    () => {
      const k = pick([2, 2, 3]),
        d = pick([-1, 1, 2, 3]),
        a = ri(2, 5);
      return {
        v: grow([a], k === 3 ? 5 : 6, v => v[v.length - 1] * k + d),
        kind: 'times and plus',
        why: `Times ${k}, then ${d > 0 ? 'plus ' + d : 'minus ' + -d}.`,
        gaps: every(k === 3 ? 4 : 5, () => `\u00d7${k} ${plus(d)}`),
      };
    },
  ],
  [
    8,
    10,
    () => {
      const a = ri(1, 4),
        k = ri(2, 5);
      return {
        v: grow([a], 7, (v, i) => (i % 2 ? v[i - 1] * 2 : v[i - 1] + k)),
        kind: 'double, add',
        why: `Double it, then add ${k}, over and over.`,
        gaps: every(6, i => (i % 2 ? `+${k}` : '\u00d72')),
      };
    },
  ],
  [
    8,
    10,
    () => {
      const a = ri(20, 40),
        s = ri(1, 3),
        way = pick([1, -1]);
      return {
        v: grow([a], 7, (v, i) => v[i - 1] + (s + i - 1) * (i % 2 ? way : -way)),
        kind: 'swinging',
        why: `Up and down, and each step is one bigger than the last.`,
      };
    },
  ],
  [
    9,
    11,
    () => {
      const a = ri(11, 40);
      return {
        v: grow([a], 6, v => v[v.length - 1] + digits(v[v.length - 1])),
        kind: 'digits',
        why: 'Add the digits of the number to the number itself.',
        gaps: undefined,
      };
    },
  ],
  [
    9,
    11,
    () => {
      const a = ri(1, 3),
        b = ri(2, 5),
        k = pick([1, 2, 3, -1]);
      return {
        v: grow([a, b], 7, v => v[v.length - 1] + v[v.length - 2] + k),
        kind: 'two before and more',
        why: `Add the two before, then ${k > 0 ? k + ' more' : 'take away 1'}.`,
      };
    },
  ],
  [
    9,
    11,
    () => {
      const o = ri(1, 4);
      return {
        v: every(6, i => (i + o) * (i + o + 1)),
        kind: 'neighbors',
        why: `A number times the next one: ${o} \u00d7 ${o + 1}, ${o + 1} \u00d7 ${o + 2}, and so on.`,
      };
    },
  ],
  [
    10,
    12,
    () => {
      const a = ri(1, 4),
        s = pick([1, 2]);
      return {
        v: grow([a], 6, (v, i) => v[i - 1] * (s + i - 1)),
        kind: 'growing factor',
        why: `Times ${s}, times ${s + 1}, times ${s + 2}, and so on.`,
        gaps: every(5, i => `\u00d7${s + i}`),
      };
    },
  ],
  [
    10,
    12,
    () => {
      const a = [ri(1, 3), ri(1, 4), ri(2, 5)];
      return {
        v: grow(a, 8, v => v[v.length - 1] + v[v.length - 2] + v[v.length - 3]),
        kind: 'three before',
        why: 'Each number is the three before it added together.',
      };
    },
  ],
  [
    10,
    12,
    () => {
      const o = ri(1, 2),
        k = pick([0, 1, -1, 2]);
      return {
        v: every(6, i => (i + o) ** 3 + k),
        kind: 'cubes',
        why: `${o} \u00d7 ${o} \u00d7 ${o}, then ${o + 1} \u00d7 ${o + 1} \u00d7 ${o + 1}, and so on${k ? `, ${k > 0 ? 'plus ' + k : 'minus 1'}` : ''}.`,
      };
    },
  ],
  [
    11,
    12,
    () => {
      const a = ri(1, 3),
        b = ri(30, 60),
        d = ri(4, 9);
      return {
        v: every(8, i => (i % 2 ? b - d * ((i - 1) / 2) : a * 2 ** (i / 2))),
        kind: 'two different rows',
        why: `Two rows take turns. One doubles, the other goes down by ${d}.`,
        turns: every(6, i => (i % 2 ? plus(-d) : '\u00d72')),
      };
    },
  ],
  [
    11,
    12,
    () => {
      const p = ri(1, 7);
      return {
        v: every(7, i => PRIMES[p + i]),
        kind: 'primes',
        why: 'Prime numbers: nothing divides them except 1 and themselves.',
      };
    },
  ],
  [
    11,
    12,
    () => ({
      v: grow([ri(1, 2), ri(2, 3)], 6, v => v[v.length - 1] * v[v.length - 2]),
      kind: 'product',
      why: 'Each number is the two before it multiplied.',
    }),
  ],
];
/** One row at this level (1 to 12). */
export function series(level: number, letters = true): Series {
  const l = Math.min(12, Math.max(1, level));
  const fit = shuffle(RECIPES.filter(([a, b]) => l >= a - 0.4 && l < b + 1));
  for (let i = 0; i < 400; i++) {
    const d = fit[i % fit.length][2]();
    if (d.letters && !letters) continue;
    const v = d.v,
      seen = v.slice(0, -1),
      next = v[v.length - 1];
    if (v.some(x => !Number.isInteger(x) || Math.abs(x) > 99999 || x < 0) || new Set(v).size < v.length - 1) continue;
    if (d.letters && v.some(x => x > 25)) continue;
    const g = d.letters ? letterGuesses(seen) : guesses(seen);
    if (g.size !== 1 || !g.has(next)) continue;
    const write = (x: number) => (d.letters ? ABC[x] : x.toLocaleString('en-US'));
    return {
      level: l,
      kind: d.kind,
      letters: !!d.letters,
      shown: seen.map(write),
      answer: write(next),
      why: d.why,
      gaps: d.gaps || diffs(v).map(x => plus(d.letters && x < -12 ? x + 26 : x)),
      turns: d.turns || null,
    };
  }
  return series(1, letters);
}
