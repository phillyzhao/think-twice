// node scripts/puzzles.mjs [how many per level] [one part: patterns, series, logic, numbers, space or words]
//
// Makes thousands of every kind of puzzle and checks that each one can be solved, by one answer only, and never by
// looking at the answers alone. It doesn't trust the generators: patterns, clues, folds, cubes, sums and word problems
// are all solved again here, in a different way. No browser needed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import esbuild from 'esbuild';
import { parsePack } from './pack-format.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const N = +(process.argv[2] || 1500);
const PARTS = ['patterns', 'series', 'logic', 'numbers', 'space', 'words'],
  part = process.argv[3];
if (!part) {
  // all parts side by side, each in a process of its own
  const runs = PARTS.map(
    p =>
      new Promise(done => {
        let out = '';
        const c = spawn(process.execPath, [fileURLToPath(import.meta.url), String(N), p]);
        c.stdout.on('data', d => (out += d));
        c.stderr.on('data', d => (out += d));
        c.on('close', code => done([p, code, out]));
      }),
  );
  let failed = 0;
  for (const r of runs) {
    const [p, code, out] = await r;
    console.log(
      `${p}\n${out
        .trim()
        .split('\n')
        .map(l => '  ' + l)
        .join('\n')}`,
    );
    if (code) failed++;
  }
  console.log(failed ? 'WRONG' : 'all good');
  process.exit(failed ? 1 : 0);
}
/** Comparing the choices may beat luck by this much, and no more. */
const EDGE = 0.05;

const built = await esbuild.build({
  stdin: {
    contents:
      "export * as Patterns from './src/drills/patterns.ts'; export * as Series from './src/drills/series.ts'; export * as Logic from './src/drills/logic.ts'; export * as Space from './src/drills/space.ts'; export * as Amounts from './src/drills/amounts.ts'; export * as Words from './src/data/words.ts';",
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  logLevel: 'error',
});
const { Patterns, Series, Logic, Space, Amounts, Words } = await import(
  'data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64')
);

let bad = 0;
const seen = new Set();
/** One line in the report. Something wrong is printed only the first time it happens. */
const wrong = (what, example = '') => {
  bad++;
  if (!seen.has(what)) {
    seen.add(what);
    console.log(`WRONG  ${what}${example ? `   for example: ${example}` : ''}`);
  }
};
const ok = t => console.log('ok     ' + t);
const pct = x => (100 * x).toFixed(1) + '%';
const mod = (a, n) => ((a % n) + n) % n;
const count = (l, f) => l.reduce((a, x) => a + (f(x) ? 1 : 0), 0);

// ---------- a guesser that never sees the puzzle ----------
/**
 * Learns from half of the puzzles which of the choices tends to be right, using nothing but the choices, and is tested
 * on the other half.
 * Each choice is a list of numbers; the guesser also gets how each one compares with the other choices.
 */
function guesser(puzzles) {
  const rows = puzzles.map(({ options, right }) => {
    const k = options[0].length,
      X = options.map(() => []);
    for (let j = 0; j < k; j++) {
      const v = options.map(o => o[j]),
        mean = v.reduce((a, b) => a + b, 0) / v.length,
        sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) || 1,
        hi = Math.max(...v),
        lo = Math.min(...v);
      v.forEach((x, i) =>
        X[i].push(
          (x - mean) / sd,
          Math.abs(x - mean) / sd,
          hi > lo && x === hi ? 1 : 0,
          hi > lo && x === lo ? 1 : 0,
          count(v, y => y === x) / v.length,
        ),
      );
    }
    const near = options.map((a, i) =>
        options.reduce((s, b, j) => s + (i === j ? 0 : a.reduce((t, x, q) => t + (x === b[q] ? 1 : 0), 0)), 0),
      ),
      top = Math.max(...near),
      low = Math.min(...near);
    near.forEach((x, i) => X[i].push(top > low && x === top ? 1 : 0, top > low && x === low ? 1 : 0));
    return { X, right };
  });
  const half = Math.floor(rows.length / 2),
    n = rows[0].X[0].length,
    w = new Float64Array(n);
  const score = x => x.reduce((a, v, i) => a + v * w[i], 0);
  for (let e = 0; e < 24; e++)
    for (let r = 0; r < half; r++) {
      const { X, right } = rows[r],
        s = X.map(score),
        m = Math.max(...s),
        p = s.map(v => Math.exp(v - m)),
        t = p.reduce((a, b) => a + b, 0);
      X.forEach((x, i) => {
        const g = (i === right ? 1 : 0) - p[i] / t;
        for (let j = 0; j < n; j++) w[j] += (0.03 / (1 + e)) * g * x[j];
      });
    }
  let hit = 0;
  for (const { X, right } of rows.slice(half)) {
    const s = X.map(score),
      m = Math.max(...s),
      tie = s.map((v, i) => (Math.abs(v - m) < 1e-9 ? i : -1)).filter(i => i >= 0);
    hit += tie.includes(right) ? 1 / tie.length : 0;
  }
  return hit / (rows.length - half);
}
function lazy(name, puzzles, luck) {
  if (puzzles.length < 200) return;
  const g = guesser(puzzles),
    fine = g <= luck + EDGE + (1.6 / Math.sqrt(puzzles.length / 2)) * Math.sqrt(luck * (1 - luck));
  (fine ? ok : wrong)(
    `${name}: looking only at the choices finds the answer ${pct(g)} of the time (luck is ${pct(luck)})`,
  );
}

// ---------- 1. pattern puzzles ----------
if (part === 'patterns') {
  const P = Patterns,
    T = P.TYPE,
    D = { sh: 5, f: 4, gl: 3 };
  /**
   * Does this whole trait, with the ninth square filled in, follow any rule at all? Works on finished grids, so it
   * shares nothing with the generator.
   */
  const turnOf = {
    0: [1, 0, 0, 1],
    1: [0, -1, 1, 0],
    2: [-1, 0, 0, -1],
    3: [0, 1, -1, 0],
    4: [-1, 0, 0, 1],
    5: [0, -1, -1, 0],
    6: [1, 0, 0, -1],
    7: [0, 1, 1, 0],
  };
  const mul = (a, b) => [
      a[0] * b[0] + a[1] * b[2],
      a[0] * b[1] + a[1] * b[3],
      a[2] * b[0] + a[3] * b[2],
      a[2] * b[1] + a[3] * b[3],
    ],
    T2 = a => [a[0], a[2], a[1], a[3]];
  const follows = (t, g) =>
    [g, [0, 1, 2].map(c => [0, 1, 2].map(r => g[r][c]))].some(G => {
      const all = f => G.every(([a, b, c]) => f(a, b, c));
      if (all((a, b, c) => a === b && b === c)) return true;
      const set = r =>
        r
          .slice()
          .sort((a, b) => a - b)
          .join();
      if (new Set(G[0]).size === 3 && G.every(r => set(r) === set(G[0]))) return true;
      if (T[t] === 'num') {
        const d = G[0][1] - G[0][0];
        return (
          (d && all((a, b, c) => b - a === d && c - b === d)) ||
          all((a, b, c) => a + b === c) ||
          all((a, b, c) => a - b === c)
        );
      }
      if (T[t] === 'ring') {
        const d = mod(G[0][1] - G[0][0], 8);
        return d && all((a, b, c) => mod(b - a, 8) === d && mod(c - b, 8) === d);
      }
      if (T[t] === 'bits') {
        if (
          [(a, b) => a | b, (a, b) => a & ~b, (a, b) => b & ~a, (a, b) => a ^ b, (a, b) => a & b].some(f =>
            all((a, b, c) => f(a, b) === c),
          )
        )
          return true;
        return (
          t === 'l' &&
          [1, 2, 3, 4, 5, 6, 7, 8].some(q =>
            all((a, b, c) => P.slide(a, q % 3, Math.floor(q / 3)) === b && P.slide(b, q % 3, Math.floor(q / 3)) === c),
          )
        );
      }
      if (T[t] === 'turn4') {
        const step = (a, b) => mul(turnOf[b], T2(turnOf[a])).join();
        const p = step(G[0][0], G[0][1]),
          q = step(G[0][1], G[0][2]);
        return all((a, b, c) => step(a, b) === p && step(b, c) === q);
      }
      if (T[t] === 'order') {
        const out = o => {
          const [a, b, c] = [Math.floor(o / 25), Math.floor(o / 5) % 5, o % 5];
          return b * 25 + c * 5 + a;
        };
        return all((a, b, c) => out(a) === b && out(b) === c) || all((a, b, c) => out(b) === a && out(c) === b);
      }
      if (T[t] === 'arc')
        return [
          [0, 1],
          [0, -1],
          [7, 1],
          [1, 0],
          [2, 0],
          [7, 0],
          [1, 1],
          [1, -1],
        ].some(([s, n]) => {
          const nx = c => mod(Math.floor(c / 10) + s, 8) * 10 + (c % 10) + n;
          return all((a, b, c) => nx(a) === b && nx(b) === c);
        });
      return false;
    });
  const domain = t =>
    T[t] === 'bits'
      ? 1 << (t === 'l' ? 9 : 8)
      : T[t] === 'turn4' || T[t] === 'ring'
        ? 8
        : T[t] === 'order'
          ? 125
          : T[t] === 'arc'
            ? 88
            : D[t] || 12;
  const bits = x => {
    let n = 0;
    while (x) {
      n += x & 1;
      x >>= 1;
    }
    return n;
  };
  const kinds = {},
    why = {},
    luck = {},
    marks = [];
  /** A choice as numbers: every trait, how many parts it has, how much is drawn. */
  const numbers = (p, s) => [
    ...Object.keys(s)
      .sort()
      .map(k => s[k]),
    ...Object.keys(s)
      .filter(k => T[k] === 'bits')
      .map(k => bits(s[k])),
    (P.drawSquare(p, s).match(/</g) || []).length,
    ...Object.keys(s)
      .filter(k => T[k] === 'ring')
      .flatMap(k => [Math.cos((s[k] * Math.PI) / 4), Math.sin((s[k] * Math.PI) / 4)].map(x => +x.toFixed(2))),
  ];
  for (let l = 1; l <= 14; l++) {
    let drawn = 0;
    for (let i = 0; i < N; i++) {
      const p = P.pattern(l),
        a = p.options[p.right],
        name = p.rules
          .map(r => r.kind)
          .sort()
          .join(' + ');
      for (const r of p.rules) kinds[r.kind] = (kinds[r.kind] || 0) + 1;
      (luck[name] ||= []).push({ options: p.options.map(o => numbers(p, o)), right: p.right });
      if (!a || P.keyOf(a) !== P.keyOf(p.squares[8])) wrong('a pattern without its right answer', name);
      if (p.options.length !== 6 || new Set(p.options.map(o => P.drawSquare(p, o))).size !== 6)
        wrong('a pattern with two choices that look the same', name);
      // every choice, and every other value there could be: only one may follow a rule
      const grid = (t, x) => [0, 1, 2].map(r => [0, 1, 2].map(c => (r === 2 && c === 2 ? x : p.squares[r * 3 + c][t])));
      const fits = p.options.filter(o => Object.keys(o).every(t => follows(t, grid(t, o[t]))));
      if (fits.length !== 1 || fits[0] !== a)
        wrong(`a pattern where ${fits.length} choices fit`, `${name}, level ${l}`);
      if (i < N / 10)
        for (const t in a) {
          const L = [...Array(domain(t)).keys()].filter(x => follows(t, grid(t, x)));
          if (L.length !== 1 || L[0] !== a[t])
            wrong('a pattern that also makes sense with something else', `${name}: ${t} could be ${L.join(' or ')}`);
        }
      const e = P.explain(p),
        text = P.because(p);
      if (
        e.length !== 9 ||
        !text ||
        /undefined|NaN/.test(text + e.map((x, k) => P.drawSquare(p, p.squares[k], x.hint)).join(''))
      )
        wrong('a pattern without a proper explanation', name);
      (why[name] ||= new Set()).add(text);
      if (!P.describe(p, a) || /undefined/.test(P.describe(p, a)))
        wrong('a square a screen reader can\u2019t describe', name);
      drawn +=
        p.squares.reduce((s, q) => s + (P.drawSquare(p, q).match(/<(line|circle|path|rect)/g) || []).length, 0) / 9;
    }
    marks.push(drawn / N);
  }
  const K = Object.keys(kinds);
  (K.length >= 10 ? ok : wrong)(
    `${14 * N} patterns, ${K.length} kinds of rules: ${K.sort((a, b) => kinds[b] - kinds[a])
      .map(k => `${k} ${kinds[k]}`)
      .join(', ')}`,
  );
  ok(`things drawn in a square, level 1 to 14: ${marks.map(m => m.toFixed(0)).join(' ')}`);
  for (const [k, L] of Object.entries(luck)) lazy('  ' + k, L, 1 / 6);
  lazy(
    'all patterns',
    Object.values(luck)
      .flatMap(L =>
        L.map(q => ({
          right: q.right,
          options: q.options.map(o => [...o, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 12)),
        })),
      )
      .sort(() => Math.random() - 0.5),
    1 / 6,
  );
  // no mark that's hard to see: every color against the square behind it
  const lum = c => {
    const v = c.startsWith('#')
      ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
      : c
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map(Number);
    const f = x => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2]);
  };
  const back = lum('#131d27');
  const used = new Set();
  for (let i = 0; i < 400; i++) {
    const p = P.pattern(1 + (i % 14));
    for (const s of p.squares)
      for (const m of P.drawSquare(p, s).matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/g)) used.add(m[1]);
  }
  used.delete('#0d151d');
  for (const c of used) {
    const r = (lum(c) + 0.05) / (back + 0.05);
    if (r < 4.5) wrong(`the color ${c} is hard to see`, r.toFixed(1) + ' to 1');
  }
  ok(`every color stands out from the square behind it (${[...used].join(' ')})`);
}

// ---------- 2. number and letter series ----------
if (part === 'series') {
  const kinds = {},
    num = s => +s.replace(/,/g, '').replace('\u2212', '-'),
    ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let letters = 0;
  for (let l = 1; l <= 12; l++)
    for (let i = 0; i < N / 2; i++) {
      const q = Series.series(l);
      kinds[q.kind] = (kinds[q.kind] || 0) + 1;
      if (q.letters) letters++;
      const v = q.shown.map(x => (q.letters ? ABC.indexOf(x) : num(x))),
        a = q.letters ? ABC.indexOf(q.answer) : num(q.answer);
      if (v.some(x => !Number.isFinite(x) || x < 0) || !Number.isFinite(a) || a < 0)
        wrong('a broken series', q.shown.join(' '));
      if (!q.why || (q.gaps.length !== v.length && !q.turns)) wrong('a series without an explanation', q.kind);
      const g = q.letters ? Series.letterGuesses(v) : Series.guesses(v);
      if (g.size !== 1 || !g.has(a))
        wrong('a series that could go on another way', `${q.shown.join(' ')}: ${[...g].join(' or ')}`);
      // do the steps that get shown really lead from one to the next?
      if (!q.turns) {
        let x = v[0];
        const all = [...v, a];
        q.gaps.slice(0, all.length - 1).forEach((s, k) => {
          x = all[k];
          for (const o of s.split(' ')) {
            const n = num(o.slice(1));
            x = o[0] === '+' ? x + n : o[0] === '\u2212' ? x - n : o[0] === '\u00d7' ? x * n : x / n;
          }
          if ((q.letters ? mod(x, 26) : x) !== all[k + 1])
            wrong('a series where the steps shown are wrong', `${q.kind}: ${all.join(' ')} with ${q.gaps.join(' ')}`);
        });
      }
    }
  (Object.keys(kinds).length >= 24 ? ok : wrong)(
    `${6 * N} series, ${Object.keys(kinds).length} kinds, ${letters} with letters, and one way to go on in each`,
  );
}

// ---------- 3. logic puzzles: the clues are read back as English and solved again ----------
if (part === 'logic') {
  const perms = l =>
    l.length < 2 ? [l] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r]));
  const A = '(whoever has the \\w+|\\w+)';
  const RULES = [
    [`^${A} is somewhere to the left of ${A}\\.$`, (a, b) => a < b],
    [`^${A} lives higher up than ${A}\\.$`, (a, b) => a > b],
    [`^${A} was faster than ${A}\\.$`, (a, b) => a < b],
    [`^${A} works earlier in the week than ${A}\\.$`, (a, b) => a < b],
    [
      `^${A} and ${A} (?:are next to each other|live one floor apart|finished one after the other|work on days right next to each other)\\.$`,
      (a, b) => Math.abs(a - b) === 1,
    ],
    [`^${A} is not next to ${A}\\.$`, (a, b) => Math.abs(a - b) !== 1],
    [
      `^${A} and ${A} (?:have at least one floor between them|don\u2019t work on days right next to each other)\\.$`,
      (a, b) => Math.abs(a - b) !== 1,
    ],
    [`^At least one person finished between ${A} and ${A}\\.$`, (a, b) => Math.abs(a - b) > 1],
    [`^${A} is right next to ${A}, on the right\\.$`, (a, b) => a === b + 1],
    [`^${A} (?:lives right above|finished right after|works the day after) ${A}\\.$`, (a, b) => a === b + 1],
    [
      `^(?:There\u2019s exactly one (?:seat|floor) between|Exactly one person finished between) ${A} and ${A}\\.$`,
      (a, b) => Math.abs(a - b) === 2,
    ],
    [`^There\u2019s exactly one day between ${A}\u2019s shift and ${A}\u2019s\\.$`, (a, b) => Math.abs(a - b) === 2],
    [
      `^${A} (?:is at one end|lives at the very top or the very bottom|was either first or last|has the first shift or the last one)\\.$`,
      (a, _b, n) => a === 0 || a === n - 1,
    ],
    [
      `^${A} (?:is not at either end|has somebody above and somebody below|wasn\u2019t first and wasn\u2019t last|doesn\u2019t have the first shift or the last one)\\.$`,
      (a, _b, n) => a > 0 && a < n - 1,
    ],
  ].map(([r, f]) => [new RegExp(r, 'i'), f]);
  const did = '(?:brought|has|came by)',
    didnt = '(?:didn\u2019t bring|doesn\u2019t have|didn\u2019t come by)',
    T = '(?:the )?(\\w+)';
  /** What a clue says, as a test on `at` (thing or person to place). */
  function read(t, p) {
    const n = p.slots.length,
      low = x => (/^whoever/i.test(x) ? x.split(' ').pop() : x);
    for (const [r, f] of RULES) {
      const m = t.match(r);
      if (m) return at => f(at[low(m[1])], m[2] ? at[low(m[2])] : 0, n);
    }
    const who = x => p.slots.indexOf(x);
    let m;
    if (p.rows.length === 2) {
      if ((m = t.match(/^(\w+) has the (\w+)\.$/))) return at => at[m[1]] === at[m[2]];
      if ((m = t.match(/^(\w+) doesn\u2019t have the (\w+)\.$/))) return at => at[m[1]] !== at[m[2]];
    }
    if ((m = t.match(new RegExp(`^If (\\w+) ${did} ${T}, then (\\w+) ${did} ${T}\\.$`))))
      return at => at[m[2]] !== who(m[1]) || at[m[4]] === who(m[3]);
    if ((m = t.match(new RegExp(`^(\\w+) ${didnt} ${T} or ${T}\\.$`))))
      return at => at[m[2]] !== who(m[1]) && at[m[3]] !== who(m[1]);
    if ((m = t.match(new RegExp(`^(\\w+) ${did} ${T} or ${T}\\.$`))))
      return at => at[m[2]] === who(m[1]) || at[m[3]] === who(m[1]);
    if ((m = t.match(new RegExp(`^(\\w+) ${didnt} ${T}\\.$`)))) return at => at[m[2]] !== who(m[1]);
    return null;
  }
  const said = (t, i, names, p) => {
    let m;
    const at = x => names.indexOf(x);
    if (/^(It\u2019s in here)\.$/.test(t)) return p === i;
    if (/^(It\u2019s not in here|It wasn\u2019t me|I didn\u2019t eat it)\.$/.test(t)) return p !== i;
    if ((m = t.match(/^(?:It\u2019s in|It was) (\w+)\.$/)) || (m = t.match(/^(\w+) ate it\.$/))) return p === at(m[1]);
    if ((m = t.match(/^(?:It\u2019s not in|It wasn\u2019t) (\w+)\.$/)) || (m = t.match(/^(\w+) didn\u2019t eat it\.$/)))
      return p !== at(m[1]);
    if ((m = t.match(/^It\u2019s in (\w+) or (\w+)\.$/))) return p === at(m[1]) || p === at(m[2]);
    if ((m = t.match(/^The sign on (\w+) is wrong\.$/)) || (m = t.match(/^(\w+) is lying\.$/)))
      return { not: at(m[1]) };
    return null;
  };
  const types = {},
    where = {};
  const n = Math.max(20, Math.round(N / 30));
  const cache = new Map();
  const all = rows => {
    const k = JSON.stringify(rows.map(r => r.length));
    let P = cache.get(k);
    if (!P) {
      P = rows.reduce((L, r, q) => L.flatMap(a => perms([...r.keys()]).map(p => [...a, p])), [[]]);
      cache.set(k, P);
    }
    return P.map(a => Object.fromEntries(rows.flatMap((r, q) => a[q].map((x, i) => [r[x], i]))));
  };
  for (let l = 1; l <= 6; l += 0.5)
    for (let i = 0; i < n; i++) {
      const p = Logic.logic(l);
      types[p.type] = (types[p.type] || 0) + 1;
      const show = p.kind === 'arrange' ? p.clues.map(c => c.t).join(' ') : p.lines.map(x => x.join(': ')).join(' ');
      if (p.kind === 'arrange') {
        const F = p.clues.map(c => read(c.t, p));
        if (F.some(f => !f)) {
          wrong('a clue the checker can\u2019t read', p.clues[F.findIndex(f => !f)].t);
          continue;
        }
        const W = all(p.rows),
          good = W.filter(a => F.every(f => f(a)));
        if (good.length !== 1) wrong(`a logic puzzle with ${good.length} answers`, show);
        else if (Object.keys(p.answer).some(k => good[0][k] !== p.answer[k]))
          wrong('a logic puzzle with the wrong answer', show);
        if (F.length > 1 && F.some((_, q) => W.filter(a => F.every((f, j) => j === q || f(a))).length === 1))
          wrong('a clue nobody needs', show);
        if (p.clues.length > 7) wrong('too many clues', show);
      } else {
        (where[p.type] ||= []).push(p.right / (p.options.length - 1));
        if (p.options.length < 3 || new Set(p.options).size !== p.options.length)
          wrong('two answers that are the same', show);
        if (p.look === 'scales') {
          let sum = 0;
          const V = [];
          for (let s = 1; s <= 60; s++)
            for (let t = 1; t <= 60; t++) {
              const w = { circle: 4, square: s, triangle: t },
                W = q => q.reduce((a, x) => a + w[x], 0);
              if (p.scales.every(q => W(q.l) === W(q.r))) {
                sum++;
                V.push(t / 4);
              }
            }
          if (sum !== 1 || String(V[0]) !== p.options[p.right])
            wrong('scales that don\u2019t work out', JSON.stringify(p.scales));
          continue;
        }
        const names = p.lines.map(x => x[0]),
          want = +p.intro
            .match(/(Only one|Exactly two|Exactly three)/)[0]
            .replace('Only one', 1)
            .replace('Exactly two', 2)
            .replace('Exactly three', 3),
          lies = /lying/.test(p.intro);
        const fit = names.map((_, q) => {
          const v = p.lines.map((x, j) => said(x[1], j, names, q));
          if (v.some(x => x === null)) wrong('a line the checker can\u2019t read', show);
          const t = v.map(x => (typeof x === 'object' && x ? !v[x.not] : x));
          return count(t, x => x === !lies) === want;
        });
        if (count(fit, x => x) !== 1 || !fit[p.right]) wrong('a "who did it" with no clear answer', show);
      }
    }
  (Object.keys(types).length >= 6 ? ok : wrong)(
    `${11 * n} logic puzzles, one answer each, no clue too many: ${Object.entries(types)
      .map(x => x.join(' '))
      .join(', ')}`,
  );
  for (const [k, L] of Object.entries(where)) {
    const m = L.reduce((a, b) => a + b, 0) / L.length;
    if (Math.abs(m - 0.5) > 0.12 + 0.6 / Math.sqrt(L.length))
      wrong(`${k}: the right answer sits in the same place too often`, m.toFixed(2));
  }
}

// ---------- 4. sums, numbers on a line, and word problems: read back as text and worked out again ----------
if (part === 'numbers') {
  const num = s => +String(s).replace(/[$,]/g, '');
  /** Works out what's written in a sum. */
  const work = q => {
    let m;
    const s = q
      .replace(/,/g, '')
      .replace(/\u00d7/g, '*')
      .replace(/\u00f7/g, '/')
      .replace(/\u2212/g, '-')
      .replace(/\u00b2/g, '**2')
      .replace(/\u00b3/g, '**3');
    if ((m = s.match(/^([\d.]+)% of ([\d.]+)$/))) return (m[1] * m[2]) / 100;
    if ((m = s.match(/^(\d+)\/(\d+) of (\d+)$/))) return (m[1] * m[3]) / m[2];
    if ((m = s.match(/^(\d+) (up|down) (\d+)%$/))) return +m[1] + ((m[2] === 'up' ? 1 : -1) * m[1] * m[3]) / 100;
    if ((m = s.match(/^\u221a(\d+)$/))) return Math.sqrt(m[1]);
    if (!/^[\d+\-*/. ]+$/.test(s)) return NaN;
    return Function('return ' + s)();
  };
  const same = (a, b) => Math.abs(a - b) < 1e-9;
  /** Everything a tip claims, like "7 \u00d7 10 is 70", has to be true. */
  const claims = t =>
    [...t.matchAll(/([\d.,]+) \u00d7 ([\d.,]+) (?:is|=) ([\d,]+(?:\.\d+)?)/g)].every(m =>
      same(num(m[1]) * num(m[2]), num(m[3])),
    );
  const kinds = {};
  for (let l = 1; l <= 20; l++)
    for (let i = 0; i < N; i++) {
      const q = Amounts.sum(l),
        v = work(q.q);
      kinds[q.q.replace(/[\d,.]+/g, 'n')] = 1;
      if (!same(v, q.a)) wrong('a sum with the wrong answer', `${q.q} = ${q.a}`);
      if (!Number.isInteger(q.a) || q.a < 1) wrong('a sum that doesn\u2019t come out even', `${q.q} = ${q.a}`);
      if (!claims(q.tip) || /NaN|undefined/.test(q.tip)) wrong('a tip that isn\u2019t true', `${q.q}: ${q.tip}`);
    }
  ok(`${20 * N} sums, ${Object.keys(kinds).length} kinds, all with a whole number for an answer`);
  const where = Array(10).fill(0);
  for (let l = 1; l <= 16; l++)
    for (let i = 0; i < N; i++) {
      const q = Amounts.spot(l),
        v = work(q.q);
      if (!same(v, q.v)) wrong('a number that belongs somewhere else on the line', `${q.q} is ${v}, not ${q.v}`);
      if (q.v <= 0 || q.v >= q.max) wrong('a number that isn\u2019t on the line at all', `${q.q} on 0 to ${q.max}`);
      else where[Math.floor((q.v / q.max) * 10)]++;
    }
  (Math.min(...where) > 0.03 * 16 * N ? ok : wrong)(
    `${16 * N} numbers for the line. How many land in each tenth of it: ${where.map(w => pct(w / (16 * N))).join(' ')}`,
  );
  // every word problem, solved a second time from its text
  const each = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const AGAIN = [
    [/coat costs (\S+)\. .*down (\d+)%/, (n, p) => n - (n * p) / 100],
    [/^(\d+) tickets cost (\S+)\. How much do (\d+)/, (a, b, k) => (b / a) * k],
    [/recipe for (\d+) people needs (\d+) eggs.* for (\d+) people/, (a, c, k) => (c / a) * k],
    [/drives at (\d+) miles an hour for (\d+) minutes/, (v, m) => (v * m) / 60],
    [/friends paid (\S+), (\S+) and (\S+)\./, (a, b, c) => (a + b + c) / 3],
    [
      /Dinner is (\S+)\. You add a (\d+)% tip and split it (in half|four ways)/,
      (n, p, k) => (n * (1 + p / 100)) / (k === 'in half' ? 2 : 4),
    ],
    [/(\d+) parts blue to (\d+) parts? white\. You have (\d+) cups/, (r, q, k) => (k / r) * q],
    [/goes up (\d+)% to (\S+)\. What was it/, (p, t) => t / (1 + p / 100)],
    [/is (\d+)% off, .* another (\d+)% off/, (a, b) => 100 - (100 - a) * (1 - b / 100)],
    [/kitchen in (\d+) minutes\. .* takes (\d+)\./, (a, b) => 1 / (1 / a + 1 / b)],
    [/After (\d+) quizzes your average is (\d+)\. .* to (\d+)\?/, (m, a, x) => x * (m + 1) - a * m],
    [
      /going (\d+) miles an hour\. An hour later a car follows at (\d+)/,
      (v, w) => {
        let t = 0;
        while (w * t < v * (t + 1) - 1e-9) t += 0.25;
        return t;
      },
    ],
    [/^(\S+) grows (\d+)% a year/, (p, r) => p * (1 + r / 100) ** 2],
    [
      /^(\d+) people each shake/,
      n => {
        let k = 0;
        for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) k++;
        return k;
      },
    ],
    [
      /two dice.* exactly (\d+)\?/,
      k => {
        let n = 0;
        for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) n += a + b === k;
        return n;
      },
    ],
    [
      /Out of ([\d,]+) people, (\d+) have .* catches (\d+)% .* flags (\d+)%/,
      (n, s, h, f) => (s * h + (n - s) * f) / 100,
    ],
    [/^(\d+) people at a table earn (\S+),000 .* earns (\S+),000/, (n, a, r) => (n * a + r) / (n + 1)],
    [/wins (\S+) with a (\d+)% .* loses (\S+) the rest/, (a, p, b) => (a * p - b * (100 - p)) / 100],
    [/work at (\d+) miles an hour and home at (\d+)/, (v, w) => 120 / (60 / v + 60 / w)],
    [
      /coin (three|four) times/,
      k => {
        const n = k === 'three' ? 3 : 4;
        return each(2 ** n, i => i).filter(i => i > 0).length;
      },
    ],
    [
      /pond on day (\d+)\./,
      n => {
        let c = 1,
          d = n;
        while (c > 0.25) {
          c /= 2;
          d--;
        }
        return d;
      },
    ],
    [
      /cost (\S+) together\. The lamp costs (\S+) more/,
      (t, d) => {
        let x = 0;
        while (x + (x + d) < t) x++;
        return x;
      },
    ],
    [
      /^(\d+) printers print (\d+) posters in (\d+) minutes.* do (\d+) printers need for (\d+)/,
      (a, b, m, k, j) => j / ((b / a / m) * k),
    ],
    [/stock is at (\S+)\. It goes up (\d+)%, and then down (\d+)%/, (n, p, q) => n * (1 + p / 100) * (1 - q / 100)],
  ];
  const T = Math.max(40, Math.round(N / 8)),
    used = new Set();
  Amounts.PROBLEMS.forEach(([, make], k) => {
    for (let i = 0; i < T; i++) {
      const p = make(),
        hits = AGAIN.filter(([r]) => r.test(p.q));
      if (hits.length !== 1) {
        wrong('a problem the checker can\u2019t read', p.q);
        break;
      }
      used.add(hits[0]);
      const m = p.q
          .match(hits[0][0])
          .slice(1)
          .map(x => (/^\$?[\d,.]+$/.test(x) ? num(x.replace(/[.,]$/, '')) : x)),
        v = hits[0][1](...m);
      if (Math.abs(v - p.a) > 1e-6) wrong('a problem with the wrong answer', `${p.q} ${p.a}, not ${v}`);
      if (p.a <= 0 || !same(Math.round(p.a * 100), p.a * 100)) wrong('a problem with an ugly answer', `${p.q} ${p.a}`);
      if (/NaN|undefined|Infinity|\d\.\d{3}/.test(p.q + p.s) || !claims(p.s)) wrong('a problem explained badly', p.s);
      if (!p.pic && !p.art) wrong('a problem without a picture', p.q);
      if (p.pic && p.pic.some(r => r.p.some(x => !(x[0] > 0)))) wrong('a picture with an empty bar', p.q);
    }
    if (k < 0) return;
  });
  (used.size === Amounts.PROBLEMS.length ? ok : wrong)(
    `${T * Amounts.PROBLEMS.length} word problems, ${used.size} kinds, each worked out a second time from its text`,
  );
}

// ---------- 5. folding and turning ----------
if (part === 'space') {
  const F = [],
    R = [];
  for (let l = 1; l <= 8; l++)
    for (let i = 0; i < N / 4; i++) {
      const p = Space.foldPuzzle(l),
        key = o => o.join(';'); // follow every spot of the sheet through the folds, and see which ones end up under a hole
      const open = [];
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 4; b++) {
          let x = a,
            y = b;
          for (let k = 1; k < p.steps.length; k++) {
            const s = p.steps[k],
              o = p.steps[k - 1];
            if (x < s.x0 || x >= s.x1) x = o.x0 + o.x1 - 1 - x;
            if (y < s.y0 || y >= s.y1) y = o.y0 + o.y1 - 1 - y;
          }
          if (p.holes.some(h => h[0] === x && h[1] === y)) open.push(`${a},${b}`);
        }
      if (key(open.sort()) !== key(p.ans)) wrong('a folding puzzle with the wrong answer', JSON.stringify(p.steps));
      if (
        p.opts.length !== 4 ||
        new Set(p.opts.map(key)).size !== 4 ||
        p.opts.filter(o => key(o) === key(p.ans)).length !== 1
      )
        wrong('a folding puzzle with bad choices', key(p.ans));
      const v = o => {
        const q = o.map(x => x.split(',').map(Number));
        let near = 0,
          d = 0;
        for (const a of q)
          for (const b of q) {
            const e = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
            d += e;
            if (e === 1) near++;
          }
        return [
          q.length,
          d,
          near,
          count(q, a => (a[0] === 0 || a[0] === 3) && (a[1] === 0 || a[1] === 3)),
          p.opts.reduce((s, z) => s + z.filter(x => o.includes(x)).length, 0),
        ];
      };
      F.push({ options: p.opts.map(v), right: p.opts.findIndex(o => key(o) === key(p.ans)) });
    }
  ok(`${2 * N} folding puzzles, checked by following every spot of the paper`);
  lazy('folding', F, 1 / 4);
  const best = (A, B) => {
    let m = 0;
    const S = new Set(A.map(q => q.join()));
    for (const f of Space.TURNS) {
      const Q = B.map(f);
      for (const a of A)
        for (const b of Q)
          m = Math.max(
            m,
            count(Q, q => S.has([q[0] + a[0] - b[0], q[1] + a[1] - b[1], q[2] + a[2] - b[2]].join())),
          );
    }
    return m;
  };
  const T = Math.max(60, Math.round(N / 5));
  for (let i = 0; i < T; i++) {
    const L = Space.turnChoices(4 + (i % 6)),
      n = L[0].length;
    const same = L.map(o => best(L[0], o) === n);
    if (count(same, x => x) !== 1) wrong('a rotation puzzle where two choices are the same shape', String(n));
    const like = L.map((a, x) => L.reduce((s, b, y) => s + (x === y ? 0 : best(a, b)), 0)),
      ext = s =>
        [0, 1, 2].map(k => Math.max(...s.map(q => q[k])) - Math.min(...s.map(q => q[k]))).sort((a, b) => a - b);
    const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    R.push({ options: order.map(k => [like[k], ...ext(L[k])]), right: order.indexOf(0) });
  }
  ok(`${T} rotation puzzles, one right shape in each`);
  lazy('rotation', R, 1 / 4);
}

// ---------- 6. faces and words ----------
if (part === 'words') {
  const c = {};
  for (const g of Words.ALIKE) {
    if (new Set(g).size !== 4) wrong('a group of faces without four feelings', g.join());
    for (const m of g) {
      const k = g.slice().sort().join();
      (c[k] ||= {})[m] = (c[k][m] || 0) + 1;
    }
  }
  const x = Object.values(c).map(v => Math.max(...Object.values(v)) / Object.values(v).reduce((a, b) => a + b, 0));
  (Math.max(...x) <= 0.25 + EDGE ? ok : wrong)(
    `faces: the four choices alone find the feeling ${pct(Math.max(...x))} of the time (luck is 25%)`,
  );
  const V = parsePack('vocab', fs.readFileSync(path.join(root, 'content/packs/vocab.txt'), 'utf8')).items,
    twins = (a, b) => Words.APART.some(g => g.includes(a) && g.includes(b));
  let tight = 0;
  for (const w of V) {
    const L = Words.rivals(V, w);
    if (L.length < 3) wrong('a word with too few others next to it', w.w);
    if (L.some(o => twins(o.w, w.w) || o.pos !== w.pos)) wrong('two words with the same meaning side by side', w.w);
    for (let i = 0; i < 6; i++) {
      const q = Words.three(V, w).map(o => o.w);
      if (new Set([...q, w.w]).size !== 4 || q.some(a => twins(a, w.w)))
        wrong('a vocabulary question with two right answers', [w.w, ...q].join());
      tight++;
    }
  }
  ok(`${tight} vocabulary questions, never two words that mean the same`);
  const by = Object.fromEntries(V.map(v => [v.w, v]));
  let typed = 0;
  for (const [w, L] of Object.entries(Words.ALSO))
    for (const o of L)
      if (by[w]) {
        typed++;
        if (Words.judge(o, by[w], V) !== 'also') wrong('a good word that\u2019s turned down', `${o} for ${w}`);
      }
  for (const [a, w] of [
    ['invidious', 'insidious'],
    ['disparate', 'disparage'],
    ['ingenious', 'ingenuous'],
    ['voracity', 'veracity'],
  ])
    if (by[w] && Words.judge(a, by[w], V) !== 'no')
      wrong('a different word that\u2019s taken for a typo', `${a} for ${w}`);
  for (const w of V.filter(v => v.w.length > 7).slice(0, 80)) {
    const t = w.w.slice(0, 3) + w.w.slice(4);
    if (Words.judge(w.w, w, V) !== 'yes' || (!by[t] && Words.judge(t, w, V) !== 'typo'))
      wrong('spelling isn\u2019t forgiven', `${t} for ${w.w}`);
  }
  ok(`${typed} other good words get another try, and typos are forgiven`);
}
if (bad) console.log(`${bad} WRONG`);
process.exit(bad ? 1 : 0);
