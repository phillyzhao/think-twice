/** Sums, numbers for the line, and problems out of real life. Only makes them, never touches the page. */
import { pick } from '../core/dom';

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const N = (x: number) => x.toLocaleString('en-US');
/** At most two digits after the point. */
export const two = (x: number) => N(Math.round(x * 100) / 100);
export const $ = (x: number) => (x < 0 ? '\u2212$' : '$') + two(Math.abs(x));
/** A share like 3/8 that can't be made any simpler. */
function share(bottoms: number[], least = 1): [number, number] {
  const d = pick(bottoms),
    gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const tops = Array.from({ length: d - least }, (_, i) => i + least).filter(k => gcd(k, d) === 1);
  return [pick(tops), d];
}

// ---------- sums ----------
export interface Sum {
  q: string;
  a: number;
  tip: string;
}
export const SUMS: Record<string, (l: number) => Sum> = {
  add: l => {
    const m = l < 3 ? 20 : l < 6 ? 60 : 99,
      a = ri(4, m),
      b = ri(3, m);
    return {
      q: `${a} + ${b}`,
      a: a + b,
      tip:
        a < 10 && b < 10
          ? `Fill up to ten first: ${Math.max(a, b)} needs ${10 - Math.max(a, b)}.`
          : `Tens first: ${Math.floor(a / 10) * 10 + Math.floor(b / 10) * 10}, then ${(a % 10) + (b % 10)}.`,
    };
  },
  sub: l => {
    const m = l < 3 ? 20 : l < 6 ? 70 : l < 9 ? 140 : 400,
      b = ri(3, m),
      a = b + ri(4, m);
    return { q: `${a} \u2212 ${b}`, a: a - b, tip: `Count up from ${b} to ${a}.` };
  },
  mul: l => {
    const a = ri(3, l < 5 ? 9 : 12),
      b = ri(3, l < 5 ? 9 : Math.floor(l) + 8);
    return {
      q: `${a} \u00d7 ${b}`,
      a: a * b,
      tip:
        b > 10
          ? `${a} \u00d7 10 is ${a * 10}, plus ${a} \u00d7 ${b - 10}.`
          : b === 10
            ? `Put a zero on the ${a}.`
            : b % 2
              ? `${a} \u00d7 ${b - 1} is ${a * (b - 1)}. Add one more ${a}.`
              : `${a} \u00d7 ${b / 2} is ${(a * b) / 2}. Double it.`,
    };
  },
  div: l => {
    const b = ri(3, 12),
      a = b * ri(4, 12 + Math.floor(l));
    return { q: `${a} \u00f7 ${b}`, a: a / b, tip: `What times ${b} gets you to ${a}?` };
  },
  pct: () => {
    const p = pick([10, 20, 25, 50, 5]),
      n = ri(2, 24) * 20;
    return {
      q: `${p}% of ${n}`,
      a: (p * n) / 100,
      tip:
        p === 50
          ? 'Fifty percent is half.'
          : p === 25
            ? 'Take half, and then half again.'
            : `Ten percent is ${n / 10}.${p === 20 ? ' Double it.' : p === 5 ? ' Take half of that.' : ''}`,
    };
  },
  mul2: l => {
    const z = Math.floor(l),
      a = ri(11, 14 + z),
      b = ri(11, 10 + z),
      r = Math.round(b / 10) * 10,
      d = Math.abs(b - r);
    return {
      q: `${a} \u00d7 ${b}`,
      a: a * b,
      tip: d
        ? `${a} \u00d7 ${r} is ${a * r}, then ${b < r ? 'take away' : 'add'} ${a} \u00d7 ${d}.`
        : `${a} \u00d7 ${r / 10} is ${(a * r) / 10}. Put a zero on it.`,
    };
  },
  frac: () => {
    const [k, d] = share([3, 4, 5, 6, 8], 2),
      n = d * ri(5, 18);
    return {
      q: `${k}/${d} of ${n}`,
      a: (k * n) / d,
      tip: `One ${['', '', '', 'third', 'quarter', 'fifth', 'sixth', '', 'eighth'][d]} is ${n / d}. Times ${k}.`,
    };
  },
  add3: () => {
    const a = ri(120, 480),
      b = ri(120, 480);
    return {
      q: `${a} + ${b}`,
      a: a + b,
      tip: `Hundreds, tens, ones: ${Math.floor(a / 100) * 100 + Math.floor(b / 100) * 100}, then the rest.`,
    };
  },
  sq: () => {
    const a = ri(12, 35);
    return { q: `${a}\u00b2`, a: a * a, tip: `${a - 1} \u00d7 ${a + 1}, plus 1, is the same number.` };
  },
  pct2: () => {
    const p = pick([15, 35, 45, 12, 18, 65, 85]),
      n = ri(3, 24) * (p % 5 ? 50 : 20);
    return {
      q: `${p}% of ${n}`,
      a: (p * n) / 100,
      tip: `${p}% of ${n} is the same as ${n}% of ${p}. Take the easier one.`,
    };
  },
  chg: () => {
    const a = ri(2, 20) * 20,
      p = pick([10, 20, 25, 30, 40, 50]),
      up = Math.random() > 0.5;
    return {
      q: `${a} ${up ? 'up' : 'down'} ${p}%`,
      a: a + ((up ? 1 : -1) * p * a) / 100,
      tip: `${p}% of ${a} is ${(a * p) / 100}.`,
    };
  },
  div2: () => {
    const b = ri(12, 25),
      a = b * ri(6, 24);
    return { q: `${a} \u00f7 ${b}`, a: a / b, tip: `${b} \u00d7 10 is ${b * 10}. How far is ${a} from that?` };
  },
};
export const sum = (l: number) =>
  SUMS[
    pick(
      l < 3
        ? ['add', 'sub']
        : l < 6
          ? ['add', 'sub', 'mul']
          : l < 9
            ? ['add', 'sub', 'mul', 'div', 'pct']
            : l < 13
              ? ['sub', 'mul2', 'div', 'pct', 'frac', 'add3']
              : ['mul2', 'sq', 'pct2', 'frac', 'add3', 'chg', 'div2'],
    )
  ](l);

// ---------- a number and the line it goes on ----------
export interface Spot {
  q: string;
  v: number;
  max: number;
}
export function spot(l: number): Spot {
  if (l < 4) {
    const max = pick([100, 200, 50]),
      v = ri(3, max - 3);
    return { max, v, q: N(v) };
  }
  if (l < 7) {
    const [k, d] = share([3, 5, 6, 7, 8, 9]);
    return { max: 1, v: k / d, q: `${k}/${d}` };
  }
  if (l < 10) {
    const max = pick([1000, 5000, 100]),
      a = ri(11, Math.min(60, max * 0.3)),
      b = Math.max(2, Math.floor((max * (0.03 + Math.random() * 0.94)) / a));
    return { max, v: a * b, q: `${a} \u00d7 ${b}` };
  }
  if (l < 13) {
    const max = pick([200, 500]),
      p = pick([18, 37, 62, 7, 43, 81]),
      n = Math.round((max * (0.04 + Math.random() * 0.92) * 100) / p);
    return { max, v: (n * p) / 100, q: `${p}% of ${N(n)}` };
  }
  const max = pick([10, 30, 1000]);
  if (max === 1000) {
    const b = ri(2, 3),
      a = b === 2 ? ri(9, 30) : ri(4, 9),
      t = Math.random() < 0.5 && 2 * a ** b < 1000 ? 2 : 1;
    return { max, v: t * a ** b, q: `${t === 2 ? '2 \u00d7 ' : ''}${a}${b === 2 ? '\u00b2' : '\u00b3'}` };
  }
  const r = ri(5, max * max - 5);
  return { max, v: Math.sqrt(r), q: `\u221a${N(r)}` };
}

// ---------- problems out of real life ----------
/**
 * One bar in a picture: pieces with a length, a label and a kind (a and b are two colors, x is what's gone, o is the
 * rest).
 */
export type Piece = [number, string, 'a' | 'b' | 'x' | 'o'];
export interface Problem {
  q: string;
  a: number;
  u?: string;
  s: string;
  pic?: { t: string; p: Piece[] }[];
  art?: string;
}
const who = () =>
  pick(['Ines', 'Kofi', 'Marguerite', 'Bao', 'Lena', 'Yusuf', 'Petra', 'Omar', 'Hana', 'Desmond', 'Ruth', 'Mateus']);
const rep = (n: number, p: Piece): Piece[] => Array(n).fill(p);
export const PROBLEMS: [number, () => Problem][] = [
  [
    1,
    () => {
      const p = pick([10, 20, 25, 30, 40]),
        n = ri(3, 18) * 20,
        off = (n * p) / 100;
      return {
        q: `A coat costs ${$(n)}. It\u2019s marked down ${p}%. What does it cost now?`,
        a: n - off,
        u: 'dollars',
        s: `${p}% of ${n} is ${two(off)}. Take that off ${n}.`,
        pic: [
          { t: 'before', p: [[n, $(n), 'o']] },
          {
            t: 'now',
            p: [
              [n - off, $(n - off), 'a'],
              [off, `${p}% off`, 'x'],
            ],
          },
        ],
      };
    },
  ],
  [
    1,
    () => {
      const a = ri(3, 9),
        b = ri(2, 6),
        k = ri(3, 9);
      return {
        q: `${a} tickets cost ${$(a * b)}. How much do ${k} cost at the same price?`,
        a: k * b,
        u: 'dollars',
        s: `One ticket is ${$(b)}. ${k} of them is ${k * b}.`,
        pic: [
          { t: $(a * b), p: rep(a, [b, $(b), 'o']) },
          { t: `${k} tickets`, p: rep(k, [b, $(b), 'a']) },
        ],
      };
    },
  ],
  [
    1,
    () => {
      const a = pick([2, 4, 6]),
        k = pick([3, 5, 8, 10]),
        c = pick([1, 2, 3]) * a;
      return {
        q: `A recipe for ${a} people needs ${c} eggs. How many eggs do you need for ${k} people?`,
        a: (c / a) * k,
        u: 'eggs',
        s: `That\u2019s ${c / a} ${c / a === 1 ? 'egg' : 'eggs'} for each person. Times ${k}.`,
        pic: [
          { t: `${a} people`, p: rep(a, [1, String(c / a), 'o']) },
          { t: `${k} people`, p: rep(k, [1, String(c / a), 'a']) },
        ],
      };
    },
  ],
  [
    2,
    () => {
      let v = 0,
        m = 0;
      do {
        v = pick([30, 40, 50, 60]);
        m = pick([15, 20, 30, 45, 90]);
      } while ((v * m) % 30);
      const hrs: Record<number, string> = {
        15: 'a quarter of',
        20: 'a third of',
        30: 'half of',
        45: 'three quarters of',
        90: 'one and a half times',
      };
      return {
        q: `${who()} drives at ${v} miles an hour for ${m} minutes. How far is that?`,
        a: (v * m) / 60,
        u: 'miles',
        s: `${m} minutes is ${m === 90 ? 'an hour and a half, so it\u2019s one and a half times' : hrs[m] + ' an hour, so it\u2019s ' + hrs[m]} ${v}.`,
        pic: [
          { t: '60 minutes', p: [[60, `${v} miles`, 'o']] },
          { t: `${m} minutes`, p: [[m, `${two((v * m) / 60)} miles`, 'a']] },
        ],
      };
    },
  ],
  [
    2,
    () => {
      const a = ri(4, 9),
        b = a + ri(1, 5),
        c0 = b + ri(1, 6),
        s = a + b + c0,
        d = 3 - (s % 3 || 3),
        c = c0 + d,
        t = (s + d) / 3;
      return {
        q: `Three friends paid ${$(a)}, ${$(b)} and ${$(c)}. To split it evenly, what should each have paid?`,
        a: t,
        u: 'dollars',
        s: `The total is ${s + d}. Divide by three.`,
        pic: [
          {
            t: 'they paid',
            p: [
              [a, $(a), 'o'],
              [b, $(b), 'o'],
              [c, $(c), 'o'],
            ],
          },
          { t: 'even', p: rep(3, [t, $(t), 'a']) },
        ],
      };
    },
  ],
  [
    2,
    () => {
      const [n, p, k] = pick([
          [40, 15, 2],
          [40, 20, 4],
          [40, 25, 2],
          [50, 20, 4],
          [50, 15, 2],
          [60, 15, 4],
          [60, 20, 2],
          [60, 25, 4],
          [80, 15, 4],
          [80, 20, 2],
          [80, 25, 4],
        ]),
        t = n * (1 + p / 100);
      return {
        q: `Dinner is ${$(n)}. You add a ${p}% tip and split it ${k === 2 ? 'in half' : 'four ways'}. What does each person pay?`,
        a: t / k,
        u: 'dollars',
        s: `The tip is ${two((n * p) / 100)}, so it\u2019s ${two(t)} in all. Divide by ${k}.`,
        pic: [
          {
            t: 'in all',
            p: [
              [n, $(n), 'o'],
              [t - n, 'tip', 'b'],
            ],
          },
          { t: 'each', p: rep(k, [t / k, $(t / k), 'a']) },
        ],
      };
    },
  ],
  [
    3,
    () => {
      const r = ri(2, 5),
        q = ri(1, r - 1),
        k = ri(3, 9);
      return {
        q: `A paint is mixed ${r} parts blue to ${q} ${q === 1 ? 'part' : 'parts'} white. You have ${r * k} cups of blue. How many cups of white do you need?`,
        a: q * k,
        u: 'cups',
        s: `${r * k} cups are ${r} parts, so one part is ${k} cups. White is ${q} ${q === 1 ? 'part' : 'parts'}.`,
        pic: [
          { t: 'blue', p: rep(r, [k, String(k), 'a']) },
          { t: 'white', p: rep(q, [k, String(k), 'o']) },
        ],
      };
    },
  ],
  [
    3,
    () => {
      const n = ri(3, 9) * 100,
        p = pick([10, 20, 25, 50]),
        t = n * (1 + p / 100);
      return {
        q: `Rent goes up ${p}% to ${$(t)}. What was it before?`,
        a: n,
        u: 'dollars',
        s: `${N(t)} is ${100 + p}% of the old rent, so divide by ${1 + p / 100}. Taking ${p}% off the new rent gives the wrong answer.`,
        pic: [
          { t: 'before', p: [[n, $(n), 'a']] },
          {
            t: 'now',
            p: [
              [n, '100%', 'o'],
              [t - n, `${p}%`, 'b'],
            ],
          },
        ],
      };
    },
  ],
  [
    3,
    () => {
      const a = pick([20, 30, 50]),
        b = pick([10, 20]),
        n = 100,
        l = (n * (100 - a) * (100 - b)) / 10000;
      return {
        q: `Something is ${a}% off, and at the register you get another ${b}% off that. What percent did you save in all?`,
        a: n - l,
        u: 'percent',
        s: `Not ${a + b}. After the first cut you pay ${100 - a}. ${b}% of that is ${two(((100 - a) * b) / 100)}, so you pay ${two(l)}.`,
        pic: [
          {
            t: 'first',
            p: [
              [100 - a, String(100 - a), 'o'],
              [a, `${a}%`, 'x'],
            ],
          },
          {
            t: 'then',
            p: [
              [l, two(l), 'a'],
              [100 - a - l, `${b}%`, 'x'],
            ],
          },
        ],
      };
    },
  ],
  [
    4,
    () => {
      const [a, b] = pick([
          [3, 6],
          [4, 12],
          [6, 12],
          [10, 15],
          [20, 30],
          [6, 3],
          [12, 24],
        ]),
        t = (a * b) / (a + b),
        [p, q] = [who(), who()];
      return {
        q: `${p} can clear the kitchen in ${a} minutes. ${q === p ? 'A friend' : q} takes ${b}. How long together, if neither gets in the way?`,
        a: t,
        u: 'minutes',
        s: `In ${two(t)} minutes one does ${two(t)}/${a} of it and the other does ${two(t)}/${b}. Together that\u2019s all of it.`,
        pic: [
          {
            t: 'the kitchen',
            p: [
              [t / a, `${a} min alone`, 'a'],
              [t / b, `${b} min alone`, 'b'],
            ],
          },
        ],
      };
    },
  ],
  [
    4,
    () => {
      const m = ri(3, 6),
        av = ri(60, 80),
        x = av + ri(1, 4),
        need = x * (m + 1) - av * m;
      return {
        q: `After ${m} quizzes your average is ${av}. What do you need on the next one to bring it to ${x}?`,
        a: need,
        u: 'points',
        s: `You need ${x} \u00d7 ${m + 1} = ${x * (m + 1)} points in all, and you have ${av * m}. Averages move slowly.`,
        pic: [
          { t: 'so far', p: rep(m, [av, String(av), 'o']) },
          { t: 'you need', p: rep(m + 1, [x, String(x), 'a']) },
        ],
      };
    },
  ],
  [
    4,
    () => {
      const v = pick([40, 50, 60]),
        w = v + pick([10, 20]),
        t = v / (w - v);
      return {
        q: `A truck leaves at noon going ${v} miles an hour. An hour later a car follows at ${w}. How many hours does the car need to catch it?`,
        a: t,
        u: 'hours',
        s: `The truck has a ${v}-mile head start. The car gains ${w - v} miles every hour.`,
        pic: [
          { t: 'head start', p: [[v, `${v} miles`, 'o']] },
          {
            t: 'it gains',
            p: [
              ...rep(Math.floor(t), [w - v, String(w - v), 'a']),
              ...(t % 1 ? rep(1, [(w - v) * (t % 1), String((w - v) * (t % 1)), 'a']) : []),
            ],
          },
        ],
      };
    },
  ],
  [
    5,
    () => {
      const p = pick([100, 200, 500, 1000]),
        r = pick([10, 20, 50]),
        a = p * (1 + r / 100),
        b = a * (1 + r / 100);
      return {
        q: `${$(p)} grows ${r}% a year. What is it after two years?`,
        a: b,
        u: 'dollars',
        s: `After one year it\u2019s ${N(a)}. The second year adds ${r}% of that, not of the original.`,
        pic: [
          { t: 'now', p: [[p, $(p), 'o']] },
          {
            t: '1 year',
            p: [
              [p, '', 'o'],
              [a - p, '+' + N(a - p), 'a'],
            ],
          },
          {
            t: '2 years',
            p: [
              [p, '', 'o'],
              [a - p, '', 'a'],
              [b - a, '+' + N(b - a), 'b'],
            ],
          },
        ],
      };
    },
  ],
  [
    5,
    () => {
      const n = ri(4, 7),
        P = Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          return [110 + Math.cos(a) * 84, 100 + Math.sin(a) * 84];
        });
      let o = '';
      P.forEach((a, i) =>
        P.slice(i + 1).forEach(b => {
          o += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="hs"/>`;
        }),
      );
      return {
        q: `${n} people each shake hands with everyone else once. How many handshakes?`,
        a: (n * (n - 1)) / 2,
        s: `Each of ${n} shakes ${n - 1} hands, and every handshake was counted twice: ${n} \u00d7 ${n - 1} \u00f7 2.`,
        art: `<svg viewBox="0 0 220 200" aria-hidden="true">${o}${P.map(a => `<circle cx="${a[0]}" cy="${a[1]}" r="9" class="hp"/>`).join('')}</svg>`,
      };
    },
  ],
  [
    6,
    () => {
      const k = ri(3, 6),
        w = k - 1;
      let o = '';
      for (let a = 1; a < 7; a++)
        for (let b = 1; b < 7; b++)
          o += `<rect x="${a * 31}" y="${b * 31}" width="28" height="28" rx="3" class="bar ${a + b === k ? 'a' : 'o'}"/><text x="${a * 31 + 14}" y="${b * 31 + 20}" text-anchor="middle" class="bl ${a + b === k ? 'a' : 'o'}">${a + b}</text>`;
      return {
        q: `You roll two dice. Out of 36 equally likely rolls, how many add up to exactly ${k}?`,
        a: w,
        u: 'rolls',
        s: `The first die can be 1 to ${w}, and each time only one number on the second one fits.`,
        art: `<svg viewBox="24 24 200 200" aria-hidden="true">${o}</svg>`,
      };
    },
  ],
  [
    6,
    () => {
      const b = pick([10, 20]),
        hit = pick([80, 90]),
        fa = pick([10, 20]),
        s = b * 10,
        tp = (s * hit) / 100,
        fp = ((1000 - s) * fa) / 100;
      return {
        q: `Out of 1,000 people, ${s} have a condition. The test catches ${hit}% of them. It also flags ${fa}% of healthy people. How many people get flagged in all?`,
        a: tp + fp,
        u: 'people',
        s: `${tp} true alarms and ${fp} false ones. So only ${Math.round((100 * tp) / (tp + fp))}% of the people flagged really have it.`,
        pic: [
          {
            t: 'flagged',
            p: [
              [tp, `${tp} have it`, 'a'],
              [fp, `${fp} don\u2019t`, 'b'],
            ],
          },
        ],
      };
    },
  ],
  [
    6,
    () => {
      const n = pick([4, 9]),
        a = pick([40, 50, 60]),
        rich = pick([240, 340, 540]),
        t = (n * a + rich) / (n + 1);
      return {
        q: `${n} people at a table earn $${a},000 a year on average. Somebody who earns $${rich},000 sits down. What\u2019s the average now, in thousands?`,
        a: t,
        u: 'thousand',
        s: `Together they earned ${n * a}. Now it\u2019s ${n * a + rich}, shared by ${n + 1}. Nobody else got a raise.`,
        pic: [
          { t: 'before', p: rep(n, [a, String(a), 'o']) },
          { t: 'after', p: [...rep(n, [a, String(a), 'o']), [rich, String(rich), 'b']] },
        ],
      };
    },
  ],
  [
    7,
    () => {
      const [p, q] = pick([
          [60, 40],
          [70, 30],
          [50, 50],
        ]),
        b = ri(1, 4) * 10,
        a = b + ri(1, 6) * 10;
      return {
        q: `A bet wins ${$(a)} with a ${p}% chance and loses ${$(b)} the rest of the time. On average, what is one bet worth?`,
        a: (a * p - b * q) / 100,
        u: 'dollars',
        s: `${p}% of ${a} is ${two((a * p) / 100)}. ${q}% of ${b} is ${two((b * q) / 100)}. Take one from the other.`,
        pic: [
          { t: 'wins', p: [[(a * p) / 100, $((a * p) / 100), 'a']] },
          { t: 'loses', p: [[(b * q) / 100, $((b * q) / 100), 'x']] },
        ],
      };
    },
  ],
  [
    7,
    () => {
      const [v, w] = pick([
          [30, 60],
          [20, 60],
          [40, 60],
          [20, 30],
        ]),
        avg = (2 * v * w) / (v + w);
      return {
        q: `You drive to work at ${v} miles an hour and home at ${w}. What is your average speed for the round trip?`,
        a: avg,
        u: 'mph',
        s: `Not ${(v + w) / 2}. You spend more time at the slow speed: 2 \u00d7 ${v} \u00d7 ${w} \u00f7 ${v + w}.`,
        pic: [
          {
            t: 'time spent',
            p: [
              [1 / v, `at ${v}`, 'a'],
              [1 / w, `at ${w}`, 'b'],
            ],
          },
        ],
      };
    },
  ],
  [
    7,
    () => {
      const n = pick([3, 4]),
        all = 2 ** n;
      return {
        q: `You flip a coin ${n === 3 ? 'three' : 'four'} times. Out of ${all} equally likely ways it can go, how many have at least one heads?`,
        a: all - 1,
        u: 'ways',
        s: 'Look at it from the other side. The only way to get no heads is all tails, and that\u2019s one way.',
        pic: [{ t: 'all ways', p: [...rep(all - 1, [1, '', 'a']), [1, '', 'x']] }],
      };
    },
  ],
  [
    8,
    () => {
      const n = pick([48, 24, 30]);
      return {
        q: `Lily pads double every day. They cover a pond on day ${n}. On which day was it a quarter covered?`,
        a: n - 2,
        s: 'Go backward: half the day before, a quarter the day before that.',
        pic: [
          { t: `day ${n}`, p: [[4, 'full', 'o']] },
          { t: `day ${n - 1}`, p: [[2, 'half', 'o']] },
          { t: `day ${n - 2}`, p: [[1, 'quarter', 'a']] },
        ],
      };
    },
  ],
  [
    8,
    () => {
      const d = pick([100, 200]),
        x = pick([5, 10, 15, 20]),
        t = d + 2 * x;
      return {
        q: `A lamp and a shade cost ${$(t)} together. The lamp costs ${$(d)} more than the shade. What does the shade cost?`,
        a: x,
        u: 'dollars',
        s: `Take the extra ${d} off first. That leaves ${t - d} for two equal parts. The quick answer, ${t - d}, is a trap.`,
        pic: [
          { t: 'shade', p: [[x, '', 'a']] },
          {
            t: 'lamp',
            p: [
              [x, '', 'a'],
              [d, `${$(d)} more`, 'o'],
            ],
          },
        ],
      };
    },
  ],
  [
    8,
    () => {
      const n = pick([5, 8, 12]),
        k = pick([20, 60, 100]);
      return {
        q: `${n} printers print ${n} posters in ${n} minutes. How many minutes do ${k} printers need for ${k} posters?`,
        a: n,
        u: 'minutes',
        s: `Each printer makes one poster in ${n} minutes. With ${k} printers and ${k} posters, everybody still makes just one.`,
        pic: [{ t: 'one printer', p: [[n, `${n} minutes`, 'a']] }],
      };
    },
  ],
  [
    8,
    () => {
      const n = pick([100, 200, 400]),
        p = pick([20, 50, 25]),
        up = n * (1 + p / 100),
        a = up * (1 - p / 100);
      return {
        q: `A stock is at ${$(n)}. It goes up ${p}%, and then down ${p}%. Where is it now?`,
        a,
        u: 'dollars',
        s: `Up to ${two(up)}. But ${p}% of ${two(up)} is more than ${p}% of ${n}, so you end up lower than you started.`,
        pic: [
          { t: 'start', p: [[n, $(n), 'o']] },
          {
            t: 'up',
            p: [
              [n, '', 'o'],
              [up - n, `+${p}%`, 'b'],
            ],
          },
          {
            t: 'down',
            p: [
              [a, $(a), 'a'],
              [up - a, `\u2212${p}%`, 'x'],
            ],
          },
        ],
      };
    },
  ],
];
