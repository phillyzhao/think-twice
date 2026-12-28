// node scripts/scores.mjs   checks every promise the game's numbers make, with thousands of made-up players and the game's own code (about a minute):
//   puzzles  the questions the test makes up have one right answer, and nobody finds it by only looking at the choices
//   retakes  2,000 people take the test again and nothing about them changed: hardly anybody is told "better" or "lower", and a perfect run gets
// at least 97
//   steady   the same for shaky people, steady people, and people with good and bad days
//   real     people who really got better: how often the test notices
//   cards    ninety days of drills and four tests: no question in a test was ever seen before
//   heart    ninety days of simulations with people who don't change: everybody stays flat, and better players end higher
//   learning the same with people who rewind (nothing changes), who really learn (it goes up) and who stop trying (it goes down), and what happens
// to a save from before the numbers were redone
//   mind     the same for drills, and for every single skill
// node scripts/scores.mjs heart   runs only that one. The players are made up (from .work/review/science). Once real tests exist, put real
// numbers in PLAYERS and in src/data/parts.ts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { parseScene } from './scene-format.mjs';
import { parsePack } from './pack-format.mjs';

const here = fileURLToPath(import.meta.url),
  root = path.join(path.dirname(here), '..'),
  SECTIONS = ['retakes', 'steady', 'real', 'heart', 'learning', 'mind', 'cards', 'puzzles'];
const only = process.argv[2];

// ---------- run the sections next to each other ----------
if (!only) {
  const run = name =>
    new Promise(res => {
      const p = spawn(process.execPath, [here, name]);
      let out = '';
      p.stdout.on('data', d => (out += d));
      p.stderr.on('data', d => (out += d));
      p.on('close', code => res({ name, out, code }));
    });
  const queue = SECTIONS.slice(),
    results = {};
  const worker = async () => {
    while (queue.length) {
      const r = await run(queue.shift());
      results[r.name] = r;
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  let bad = 0;
  for (const n of SECTIONS) {
    console.log(`\n${n.toUpperCase()}\n${results[n].out.trimEnd()}`);
    if (results[n].code) bad++;
  }
  console.log(bad ? `\n${bad} WRONG` : '\nall good');
  process.exit(bad ? 1 : 0);
}

// ---------- the game's own code, without the screen ----------
const wrong = [];
const promise = (text, ok, got) => {
  if (!ok) wrong.push(text);
  console.log(`${ok ? 'ok   ' : 'WRONG'} ${text}   (${got})`);
};
const DAY = 864e5,
  RealDate = Date;
let now = new RealDate(2027, 0, 4, 19).getTime();
globalThis.Date = class extends RealDate {
  constructor(...a) {
    a.length ? super(...a) : super(now);
  }
  static now() {
    return now;
  }
};
const kept = {};
globalThis.localStorage = {
  getItem: k => kept[k] ?? null,
  setItem: (k, v) => {
    kept[k] = v;
  },
};
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.document ??= {};
globalThis.CustomEvent ??= class {};
const texts = (dir, f) => fs.readFileSync(path.join(root, 'content', dir, f), 'utf8'),
  list = dir =>
    fs
      .readdirSync(path.join(root, 'content', dir))
      .filter(f => f.endsWith('.txt') && f[0] !== '.')
      .sort();
const scenes = ['heart', 'learning', 'mind'].includes(only) ? list('scenes').map(f => parseScene(texts('scenes', f), f).scene) : [],
  packs = Object.fromEntries(['cues', 'under'].map(n => [n, parsePack(n, texts('packs', n + '.txt')).items]));
globalThis.__content = { scenes, packs };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-')),
  file = path.join(tmp, 'game.mjs');
await esbuild.build({
  stdin: {
    contents: `export * from './src/core/measure'; export * from './src/data/parts'; export * as puzzles from './src/data/puzzles'; export * as state from './src/core/state'; export * as program from './src/data/program'; export { roundFit } from './src/core/score';`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  outfile: file,
  logLevel: 'error',
  define: { __DEV__: 'false', __NAME__: '"Think Twice"' },
  plugins: [
    {
      name: 'content',
      setup(b) {
        b.onResolve({ filter: /assets$/ }, () => ({ path: 'assets', namespace: 'x' }));
        b.onLoad({ filter: /.*/, namespace: 'x' }, () => ({ contents: 'export const content = globalThis.__content;', loader: 'js' }));
      },
    },
  ],
});
const G = await import(pathToFileURL(file).href);
fs.rmSync(tmp, { recursive: true, force: true });

// ---------- numbers ----------
const mean = a => a.reduce((x, y) => x + y, 0) / a.length,
  sd = a => {
    const m = mean(a);
    return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1));
  },
  middle = (a, p = 0.5) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
const together = (a, b) => {
  const x = mean(a),
    y = mean(b);
  let n = 0,
    u = 0,
    v = 0;
  a.forEach((_, i) => {
    n += (a[i] - x) * (b[i] - y);
    u += (a[i] - x) ** 2;
    v += (b[i] - y) ** 2;
  });
  return n / Math.sqrt(u * v);
};
const curve = x => 1 / (1 + Math.exp(-x)),
  bell = () => {
    let u = 0;
    while (!u) u = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
  };
const pick = a => a[Math.floor(Math.random() * a.length)],
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  one = x => x.toFixed(1),
  pct = x => (100 * x).toFixed(1) + '%';

// ---------- the made-up players ----------
/**
 * How good people are at each thing [average, how far they spread], and how often somebody that good gets a question of a certain level right.
 * `k` makes them steadier (below 1) or shakier.
 */
const PLAYERS = {
  face: { who: [3.2, 1], right: (a, level, k) => 0.25 + 0.72 * curve((a - level) / (0.7 * k)), secs: 4.8 },
  next: { who: [8, 2.6], right: (a, level, k) => 0.97 * curve((a - level) / (1.2 * k)), secs: 14 },
  lights: { who: [6, 1.1], right: (a, level, k) => 0.98 * curve((a - level) / (0.45 * k)), secs: 8.5 },
  scales: { who: [4, 1.4], right: (a, level, k) => 0.25 + 0.72 * curve((a - level) / (0.9 * k)), secs: 13 },
  seat: { who: [4, 1.4], right: (a, level, k) => 0.25 + 0.72 * curve((a - level) / (0.9 * k)), secs: 7 },
  cues: { who: [1.05, 0.8], secs: 16.5 },
  under: { who: [1.15, 0.8], secs: 13.5 },
};
/**
 * Before the test was rebuilt: how far luck moved a part, in points, and how well two tests of the same person agreed
 * (.work/review/science/findings.md).
 */
const BEFORE = { face: [10.9, 0.55], next: [9.8, 0.68], say: [12.1, 0.51], lights: [8.6, 0.56] };
const person = () => {
  const all = bell();
  return Object.fromEntries(
    Object.entries(PLAYERS).map(
      ([
        id,
        {
          who: [m, s],
        },
      ]) => [id, m + s * (0.5 * all + Math.sqrt(0.75) * bell())],
    ),
  );
};
/** How blurry somebody sees four replies who finds the best one as often as this (as log-odds). */
const BLUR = [
  [4.98, 0.4],
  [2.8, 0.7],
  [1.74, 1],
  [1.01, 1.4],
  [0.55, 1.8],
  [0.17, 2.4],
  [-0.14, 3.2],
  [-0.48, 5],
  [-0.75, 9],
];
const blur = a => {
  if (a >= BLUR[0][0]) return BLUR[0][1];
  for (let i = 1; i < BLUR.length; i++)
    if (a >= BLUR[i][0]) {
      const [x1, y1] = BLUR[i],
        [x0, y0] = BLUR[i - 1];
      return Math.exp(Math.log(y1) + ((a - x1) / (x0 - x1)) * Math.log(y0 / y1));
    }
  return 9;
};
const cards = Object.fromEntries(
  Object.entries(packs).map(([n, L]) => [
    n,
    L.map((x, i) => ({
      id: x.id,
      tag: x.tag,
      worth: x.q[0].o.map(o => o.s ?? (o.ok ? G.NEED : 0)),
      test: L.some(y => y.test) ? !!x.test : i % Math.max(2, Math.floor(L.length / 40)) === 0,
    })),
  ]),
);
/**
 * Takes the whole test. `how` is 'person', 'perfect' or 'random', `from` is where the last test ended, `asked` which questions were in a test
 * already, `wobble` is a good or a bad day.
 */
function take(who, { how = 'person', k = 1, from = {}, asked = {}, dealt = () => false, wobble = 0 } = {}) {
  const out = {};
  let secs = 0;
  for (const part of G.PARTS) {
    const run = new G.Run(part, from[part.id]),
      day = wobble * bell(),
      used = [];
    let t = 13;
    do {
      const time = id => (t += PLAYERS[id].secs * Math.exp(0.35 * bell() - 0.06));
      if (part.id === 'say') {
        const pack = run.asked % 6 === 5 ? 'under' : 'cues',
          c = G.nextCard(cards[pack], used, x => asked[x.id], dealt);
        if (asked[c.id] || dealt(c)) out.seen = (out.seen || 0) + 1;
        used.push(c);
        asked[c.id] = now;
        time(pack);
        const w = c.worth,
          a = who?.[pack] + day * PLAYERS[pack].who[1];
        if (pack === 'under') {
          const best = w.indexOf(Math.max(...w));
          run.add({
            worth: w,
            took: how === 'perfect' || (how === 'person' && Math.random() < curve(a / k)) ? best : Math.floor(Math.random() * w.length),
          });
          continue;
        }
        const seen = w.map(x => (how === 'random' ? 0 : x) + Math.random() * 1e-6 + (how === 'person' ? blur(a) * k * bell() : 0));
        const best = seen.indexOf(Math.max(...seen)),
          rest = w.filter((_, i) => i !== best),
          left = seen.filter((_, i) => i !== best);
        run.add({ worth: w, took: best }, { worth: rest, took: left.indexOf(Math.min(...left)), worst: true });
        continue;
      }
      const P = PLAYERS[part.id],
        hard = run.level(),
        p = how === 'perfect' ? 1 : how === 'random' ? part.guess : P.right(who[part.id] + day * P.who[1], hard, k);
      run.add({ hard, guess: part.guess, got: Math.random() < p ? 1 : 0 });
      time(part.id);
    } while (!run.done(t));
    out[part.id] = { ...run.score, at: run.fit.at };
    secs += t;
  }
  out.minutes = secs / 60;
  return out;
}
const ended = r => Object.fromEntries(G.PARTS.map(p => [p.id, r[p.id].at]));
const said = (a, b, first) => {
  const c = G.compare(a, b, G.GROUPS, first),
    L = [...Object.values(c.parts), ...c.groups];
  return {
    any: L.some(x => x && x.verdict !== 'same'),
    up: c.groups[0]?.verdict === 'up',
    part: G.TRAINED.filter(id => c.parts[id].verdict === 'up').length / G.TRAINED.length,
    wrong: c.groups[1]?.verdict !== 'same' || L.some(x => x?.verdict === 'down') || G.NEVER.some(id => c.parts[id].verdict !== 'same'),
  };
};

// ---------- puzzles ----------
if (only === 'puzzles') {
  const P = G.puzzles,
    sum = (p, w) => p.reduce((a, n, i) => a + n * w[i], 0);
  let broken = 0,
    unsolvable = 0;
  for (let level = 1; level <= 12; level++)
    for (let i = 0; i < 1500; i++) {
      const { shown, next } = P.numberRow(level);
      if ([...shown, next].some(x => !Number.isInteger(x) || x < 0 || x > 999) || shown.length < 4) broken++;
    }
  const place = [0, 0, 0, 0],
    alike = [0, 0];
  let n = 0;
  for (let level = 1; level <= 8; level++)
    for (let i = 0; i < 900; i++) {
      const q = P.balance(level),
        t = sum(q.ask, q.weigh);
      n++;
      place[
        q.options
          .slice()
          .sort((a, b) => a - b)
          .indexOf(t)
      ]++;
      if (q.options[q.right] !== t || new Set(q.options).size !== 4 || q.clues.some(([a, b]) => sum(a, q.weigh) !== sum(b, q.weigh))) broken++;
      if (i < 25) {
        const fits = new Set();
        for (let a = 1; a <= 12; a++)
          for (let b = 1; b <= 12; b++)
            for (let c = 1; c <= 12; c++)
              if (q.clues.every(([x, y]) => sum(x, [a, b, c, 1]) === sum(y, [a, b, c, 1]))) fits.add(sum(q.ask, [a, b, c, 1]));
        if (fits.size !== 1) unsolvable++;
      }
      const s = P.seat(level);
      if (P.seenFrom(s.table, s.turn).join() !== s.options[s.right].join() || new Set(s.options.map(String)).size !== 4) broken++;
      const like = s.options.map((x, i) => s.options.reduce((a, y, j) => a + (i === j ? 0 : x.filter((v, k) => v >= 0 && v === y[k]).length), 0)),
        top = like.map((v, i) => (v === Math.max(...like) ? i : -1)).filter(i => i >= 0);
      alike[0] += top.includes(s.right) ? 1 / top.length : 0;
      alike[1]++;
    }
  promise('every row of numbers, scale and table has exactly one right answer', !broken, `${broken} broken`);
  promise('every scale puzzle can be solved from what it shows', !unsolvable, `${unsolvable} can\u2019t`);
  promise(
    'What balances: the right one isn\u2019t usually the smallest or the biggest',
    Math.max(...place) / n < 0.3,
    `best guess from the choices alone ${pct(Math.max(...place) / n)}, luck is 25%`,
  );
  promise(
    'From the other side: the right one isn\u2019t the one most like the others',
    alike[0] / alike[1] < 0.3,
    `${pct(alike[0] / alike[1])}, luck is 25%`,
  );
}

// ---------- people who didn't change ----------
if (only === 'retakes') {
  const N = 2000,
    A = [],
    B = [];
  let first = 0,
    later = 0;
  const minutes = [];
  for (let i = 0; i < N; i++) {
    const who = person(),
      asked = {},
      a = take(who, { asked }),
      b = take(who, { asked, from: ended(a) }),
      c = i < N / 2 ? take(who, { asked, from: ended(b) }) : null;
    A.push(a);
    B.push(b);
    minutes.push(a.minutes, b.minutes);
    if (said(a, b, true).any) first++;
    if (c && said(b, c, false).any) later++;
  }
  promise(
    `${N} retakes, nothing changed: fewer than 5% see anything called better or lower`,
    first / N < 0.05 && later / (N / 2) < 0.05,
    `${pct(first / N)} the second time, ${pct(later / (N / 2))} the third`,
  );
  for (const p of G.PARTS) {
    const a = A.map(x => x[p.id].v),
      b = B.map(x => x[p.id].v),
      luck = sd(a.map((x, i) => b[i] - x)) / Math.SQRT2,
      agree = together(a, b),
      people = sd(a) * Math.sqrt(agree),
      old = BEFORE[p.id];
    const line = `${p.name}: luck moves it \u00b1${one(luck)} points`,
      more = `people differ by \u00b1${one(people)}, two tests agree ${agree.toFixed(2)}`;
    if (old)
      promise(
        `${line}, at most half of the old \u00b1${old[0]}`,
        luck <= old[0] / 2 + 0.12, // 2,000 people still leave about ±0.1 of luck in this number
        `${(luck / old[0]).toFixed(2)} of it, or ${(luck / people / Math.sqrt((1 - old[1]) / old[1])).toFixed(2)} next to how much people differ; ${more}, used to be ${old[1]}`,
      );
    else console.log(`      ${line} (new part; ${more})`);
  }
  const perfect = Array.from({ length: 40 }, () => take(null, { how: 'perfect' })),
    random = Array.from({ length: 200 }, () => take(null, { how: 'random' }));
  const low = Math.min(...G.PARTS.flatMap(p => perfect.map(x => x[p.id].v)));
  promise('a perfect run gets at least 97 in every part', low >= 97, `the lowest is ${one(low)}`);
  promise(
    'clicking at random gets next to nothing',
    G.PARTS.every(p => mean(random.map(x => x[p.id].v)) < 6),
    G.PARTS.map(p => one(mean(random.map(x => x[p.id].v)))).join(', '),
  );
  promise(
    'the whole test stays under 18 minutes',
    G.LONGEST < 18 && middle(minutes) < 17,
    `usually ${one(middle(minutes))}, and it stops by itself at ${one(G.LONGEST)}`,
  );
}
if (only === 'steady') {
  for (const [name, o] of [
    ['shakier people (half again as much luck)', { k: 1.5 }],
    ['steadier people', { k: 0.6 }],
    ['good days and bad days', { wobble: 0.25 }],
  ]) {
    let hit = 0;
    const n = o.k > 1 ? 2000 : 900;
    for (let i = 0; i < n; i++) {
      const who = person(),
        asked = {},
        a = take(who, { ...o, asked }),
        b = take(who, { ...o, asked, from: ended(a) });
      if (said(a, b, true).any) hit++;
    }
    promise(`the same for ${name}`, hit / n < 0.055, pct(hit / n)); // this many people still leave about ±0.5% of luck in it
  }
}

// ---------- people who did ----------
if (only === 'real') {
  for (const [gain, text, least] of [
    [0.5, 'a little better at everything they practice', 0.1],
    [1, 'a lot better at everything they practice', 0.6],
    [1.5, 'much, much better at everything they practice', 0.9],
  ]) {
    const n = 500;
    let up = 0,
      part = 0,
      off = 0;
    for (let i = 0; i < n; i++) {
      const who = person(),
        asked = {},
        a = take(who, { asked }),
        better = { ...who };
      for (const id of ['face', 'next', 'cues', 'under', 'lights']) better[id] += gain * PLAYERS[id].who[1];
      const s = said(a, take(better, { asked, from: ended(a) }), true);
      if (s.up) up++;
      part += s.part;
      if (s.wrong) off++;
    }
    promise(
      `${text}: the test says so`,
      up / n >= least,
      `${pct(up / n)} of the time; a single part ${pct(part / n)}; something else wrong ${pct(off / n)}`,
    );
  }
}

// ---------- no question twice ----------
if (only === 'cards') {
  let seen = 0,
    tests = 0;
  for (let run = 0; run < 40; run++) {
    const asked = {},
      dealt = new Set();
    for (let d = 1; d <= 90; d++) {
      if ([1, 30, 60, 90].includes(d)) {
        const r = take(person(), { asked, dealt: c => dealt.has(c.id) });
        seen += r.seen || 0;
        tests++;
      }
      /* four times what the program does, and the drills never touch the set-aside ones */ if (d % 5 === 0)
        for (const [pack, n] of [
          ['cues', 9],
          ['under', 8],
        ]) {
          const open = cards[pack].filter(c => !c.test);
          for (let i = 0; i < n; i++) dealt.add(pick(open).id);
        }
      now += DAY;
    }
  }
  promise(
    'ninety days of drills and four tests: no question in a test was seen before',
    seen === 0,
    `${seen} in ${tests} tests, with ${cards.cues.filter(c => c.test).length} and ${cards.under.filter(c => c.test).length} set aside`,
  );
}

// ---------- ninety days of simulations ----------
const total = s => Object.values(s || {}).reduce((a, b) => a + b, 0),
  meets = (cond, st) =>
    cond.every(c => {
      const v = st.bond[c.v] !== undefined || c.op ? st.bond[c.v] || 0 : !!st.flags[c.v];
      const r = c.op ? ({ '>=': v >= c.n, '<=': v <= c.n, '>': v > c.n, '<': v < c.n, '=': v === c.n }[c.op] ?? v === c.n) : !!st.flags[c.v];
      return c.neg ? !r : r;
    });
/** What never changes about a choice, looked up once. */
const known = new Map(),
  facts = s => {
    let f = known.get(s);
    if (!f)
      known.set(
        s,
        (f = {
          keys: [...new Set(s.opts.flatMap(o => Object.keys(o.score || {})))],
          sums: new Map(s.opts.map(o => [o, total(o.score)])),
          plain: s.opts.every(o => !o.if),
        }),
      );
    return f;
  };
/** Plays a real simulation the way src/scene/player.ts scores it. `know` is how often they find the best answer. -1 clicks at random. */
function play(sc, know) {
  const st = { flags: {}, bond: Object.fromEntries(sc.cast.map(c => [c.id, 0])) },
    skills = {},
    went = [];
  let guard = 0;
  const add = (k, got, max, best, luck) => {
    const r = (skills[k] ||= { got: 0, max: 0, best: 0, luck: 0 });
    r.got += got;
    r.max += max;
    r.best += best;
    r.luck += luck;
  };
  const apply = o => {
    for (const b in o?.bond || {}) st.bond[b] = (st.bond[b] || 0) + o.bond[b];
    (o?.set || []).forEach(f => (st.flags[f] = true));
    (o?.unset || []).forEach(f => delete st.flags[f]);
  };
  const run = steps => {
    for (const s of steps || []) {
      if (guard++ > 4000) return 'end';
      if (s.if && !meets(s.if, st)) continue;
      if (s.k === 'go') return { to: s.to };
      if (s.k === 'end') return 'end';
      if (s.k === 'choice') {
        const { keys, sums, plain } = facts(s),
          all = plain ? s.opts : s.opts.filter(o => !o.if || meets(o.if, st));
        let best = all[0];
        for (const x of all) if (sums.get(x) > sums.get(best)) best = x;
        let o = know < 0 ? pick(all) : best;
        if (know >= 0 && all.length > 1 && Math.random() >= know)
          do o = pick(all);
          while (o === best);
        for (const k of keys) {
          let m = 0,
            luck = 0;
          for (const x of all) {
            const v = x.score?.[k] || 0;
            if (v > m) m = v;
            luck += v;
          }
          if (m) add(k, o.score?.[k] || 0, m, best.score?.[k] || 0, luck / all.length);
        }
        went.push(sums.get(best) ? Math.min(1, sums.get(o) / sums.get(best)) : 1);
        apply(o);
        const x = run(o.steps);
        if (x) return x;
      } else if (s.k === 'look') {
        const n = s.pick || 2,
          keys = s.opts.filter(o => o.key).length,
          pool = s.opts.slice();
        let hit = 0;
        for (let i = 0; i < n && pool.length; i++) {
          const good = pool.filter(o => o.key),
            rest = pool.filter(o => !o.key),
            o = pick(know < 0 ? pool : Math.random() < know && good.length ? good : rest.length ? rest : pool);
          pool.splice(pool.indexOf(o), 1);
          if (o.key) hit++;
          apply(o);
        }
        add('notice', hit * 1.5, Math.min(n, keys) * 1.5, Math.min(n, keys) * 1.5, ((n * keys) / s.opts.length) * 1.5);
        went.push(hit / Math.min(n, keys));
      } else if (s.k === 'hold') {
        const ok = Math.random() < (know < 0 ? 0.5 : 0.5 + know / 2),
          o = ok ? s.held : s.left;
        apply(o);
        for (const [k, m] of Object.entries(s.held?.score || {})) {
          const other = Math.min(m, s.left?.score?.[k] || 0);
          add(k, ok ? m : other, m, m, (m + other) / 2);
        }
        went.push(ok ? 1 : 0.35);
        const x = run(o?.steps);
        if (x) return x;
      } else if (s.k === 'calc') {
        const o = Math.random() < (know < 0 ? 0.3 : 0.4 + know / 2) ? s.right : s.wrong;
        apply(o);
        went.push(o === s.right ? 1 : 0.2);
        const x = run(o?.steps);
        if (x) return x;
      }
    }
    return null;
  };
  let b = sc.order[0];
  for (let g = 0; b && g < 80; g++) {
    const x = run(sc.beats[b]);
    if (x === 'end') break;
    b = x?.to || sc.order[sc.order.indexOf(b) + 1];
  }
  return { id: sc.id, score: went.length ? mean(went) : 1, skills, mode: 0 };
}
const S = G.state.S,
  blank = () => {
    for (const k of [...G.state.HEART, ...G.state.MIND]) S.skill[k] = { v: 40, n: 0 };
    Object.assign(S, { scenes: {}, drills: {}, back: [], cards: {}, log: [], tests: {}, today: null, day: 1, way: 2 });
  };
const MARKS = [7, 14, 30, 45, 60, 90];
/** Ninety days of the real program. Returns Heart (and the skills behind it) on a few of them. */
function ninety(know, { rewinds = 0, exact = false } = {}) {
  blank();
  const heart = {},
    skills = {},
    firsts = {};
  let shown = 0;
  for (let d = 1; d <= 90; d++) {
    S.day = d;
    const good = typeof know === 'function' ? know(d) : know,
      today = G.program.scenesOf(d).map(id => [id, true]),
      due = G.state
        .dueBacks()
        .slice(0, G.program.isDark(d) ? 3 : 1)
        .map(b => [b.id, false]);
    for (const [id, fresh] of [...today, ...due])
      for (let i = 0; i <= rewinds; i++) {
        const sc = G.state.sceneBy(id),
          r = play(sc, i ? 1 : good),
          rec = (S.scenes[id] ||= { plays: [], best: 0, runs: [0, 0, 0] });
        rec.plays.push({ t: now, score: r.score });
        if (!exact)
          for (const m of Object.values(r.skills)) {
            delete m.luck;
            delete m.best;
          }
        G.state.ratePlay({ ...r, first: fresh && !i }, sc, rec.plays.length);
        if (!i) G.state.scheduleBack(id, r.score);
        for (const k of G.state.HEART) firsts[k] ??= G.state.skillNow(k) ?? undefined;
      }
    if (!shown && G.state.heartScore() !== null) shown = d;
    if (MARKS.includes(d)) {
      heart[d] = G.state.heartScore();
      skills[d] = G.state.HEART.map(G.state.skillNow);
    }
    now += DAY;
  }
  return { heart, skills, shown, firsts: Object.values(firsts).filter(x => x !== undefined) };
}
const row = (L, f) => MARKS.map(d => `day ${d}: ${one(mean(L.map(x => f(x)[d]).filter(x => x !== null)))}`).join('   ');
const many = (n, know, o) => Array.from({ length: n }, () => ninety(know, o)),
  heartOn = (L, d) => mean(L.map(x => x.heart[d]));
if (only === 'heart') {
  const n = 24,
    random = many(n, -1),
    kinds = [0.4, 0.55, 0.75, 0.95].map(k => [k, many(n, k)]),
    at = heartOn;
  console.log(
    '      clicks at random        ',
    row(random, x => x.heart),
  );
  for (const [k, L] of kinds)
    console.log(
      `      right ${Math.round(k * 100)}% of the time   `,
      row(L, x => x.heart),
    );
  const drift = L => (at(L, 60) + at(L, 90) - at(L, 14) - at(L, 30)) / 2; // two days at each end, because the simulations themselves aren't all alike
  promise(
    'clicking at random stays flat, and close to nothing',
    Math.abs(drift(random)) < 3 && at(random, 90) < 8,
    `${one(at(random, 14))} on day 14, ${one(at(random, 90))} on day 90`,
  );
  promise(
    'nobody goes up without getting better',
    kinds.every(([, L]) => Math.abs(drift(L)) < 4.5),
    'from the second half of the first month to the last month, ' +
      kinds.map(([k, L]) => `${Math.round(k * 100)}%: ${drift(L) > 0 ? '+' : ''}${one(drift(L))}`).join(', ') +
      '. It used to be +12',
  );
  promise(
    'better players end higher',
    kinds.every(([, L], i) => at(L, 90) > (i ? at(kinds[i - 1][1], 90) : at(random, 90)) + 8),
    [at(random, 90), ...kinds.map(([, L]) => at(L, 90))].map(one).join(' < '),
  );
  promise(
    'there\u2019s no number on day one, and there is one within two weeks',
    [random, ...kinds.map(x => x[1])].flat().every(x => x.shown > 1 && x.shown <= 14),
    `first shown on day ${Math.min(...kinds[1][1].map(x => x.shown))} to ${Math.max(...kinds[1][1].map(x => x.shown))}`,
  );
  const spread = sd(kinds[1][1].map(x => x.heart[90])),
    single = mean(G.state.HEART.map((_, i) => sd(kinds[1][1].map(x => x.skills[90][i]))));
  promise('the same kind of player gets about the same number', spread < 6, `\u00b1${one(spread)} for Heart, \u00b1${one(single)} for one skill`);
  const early = kinds[1][1].flatMap(x => x.firsts),
    chance = random.flatMap(x => x.firsts);
  promise(
    'when a skill gets its first number, that number means something already',
    sd(early) < 17 && mean(chance) < 12,
    `\u00b1${one(sd(early))}. It was \u00b128 before skills leaned on each other. Clicking at random gets ${one(mean(chance))}`,
  );
}
if (only === 'learning') {
  // The first play on a brand-new save, the way commit() in src/scene/report.ts does it: into the save first, then into the skills.
  blank();
  delete S.way;
  const one1 = G.state.sceneBy('the-cartwheel'),
    first1 = play(one1, 0.6);
  S.scenes[one1.id] = { plays: [{ t: now, score: first1.score }], best: 0, runs: [1, 0, 0] };
  G.state.ratePlay({ ...first1, first: true }, one1, 1);
  const counts = G.state.HEART.map(k => S.skill[k].n);
  promise('the very first simulation counts once, not twice', Math.max(...counts) === 1, counts.join(' '));

  const n = 24,
    at = heartOn,
    plain = many(n, 0.5),
    rewinds = many(n, 0.5, { rewinds: 2 });
  promise(
    'rewinding every simulation until it\u2019s perfect changes nothing',
    Math.abs(at(rewinds, 90) - at(plain, 90)) < 4.5,
    `${one(at(rewinds, 90))} with rewinds, ${one(at(plain, 90))} without`,
  );
  const learner = many(n, d => 0.35 + 0.45 * (d / 90));
  console.log(
    '      learns, from 35% to 80%  ',
    row(learner, x => x.heart),
  );
  promise(
    'somebody who really learns goes up',
    at(learner, 90) - at(learner, 14) > 20 && learner.every(x => x.heart[90] > x.heart[14] + 5),
    `${one(at(learner, 14))} to ${one(at(learner, 90))}, and every single one of ${n} went up`,
  );
  const quits = many(n, d => (d < 45 ? 0.75 : 0.35));
  promise('and somebody who stops trying goes down', at(quits, 90) < at(quits, 45) - 12, `${one(at(quits, 45))} to ${one(at(quits, 90))}`);
  const exact = many(n, 0.5, { exact: true });
  promise(
    'it doesn\u2019t matter if the simulation says what guessing gets, or the game works it out',
    Math.abs(at(exact, 90) - at(plain, 90)) < 4.5,
    `${one(at(exact, 90))} and ${one(at(plain, 90))}`,
  );

  // A save from before: the same ninety days, but with skills that went up by themselves. The game works them out again, once.
  const off = [];
  let twice = 0,
    early = 0;
  for (let i = 0; i < 16; i++) {
    const know = [0.4, 0.55, 0.75, 0.9][i % 4],
      real = ninety(know).heart[90],
      day = n => G.state.dkey(new Date(now + (n - 90) * DAY));
    delete S.way;
    for (const k of G.state.HEART) S.skill[k] = { v: 82, n: 60 };
    S.log = [2, 30, 60, 90].map(n => ({ d: day(n), h: 82, m: 50 }));
    const again = G.state.heartScore();
    off.push(again - real);
    if (G.state.heartScore() !== again || S.log.at(-1).h !== G.state.tidy(again)) twice++;
    if (S.log[0].h !== null) early++;
  }
  promise(
    'a save from before gets the numbers it should have had, once, and its day-by-day line too',
    Math.abs(mean(off)) < 5 && Math.max(...off.map(Math.abs)) < 16 && !twice && !early,
    `off by ${one(mean(off.map(Math.abs)))} on average and ${one(Math.max(...off.map(Math.abs)))} at most. It only knows one score for each simulation`,
  );
}

// ---------- ninety days of drills ----------
if (only === 'mind') {
  // [skill, levels, questions, step up, how often guessing is right, how wide the step from never to always is]
  const D = {
    matrices: ['reasoning', 14, 9, 0.6, 1 / 6, 1.6],
    series: ['reasoning', 12, 10, 0.55, 0, 1.3],
    relations: ['reasoning', 10, 14, 0.45, 0.5, 1.2],
    deduce: ['reasoning', 6, 3, 0.8, 0.2, 0.7],
    spans: ['memory', 12, 9, 0.7, 0, 1],
    palace: ['memory', 12, 10, 0.3, 0.25, 1.4],
    names: ['memory', 10, 6, 0.45, 0.25, 1.2],
    nback: ['memory', 7, 2, 1, 0, 0.6],
    maths: ['number', 20, 22, 0.42, 0, 2],
    line: ['number', 16, 12, 0.5, 0.11, 2],
    problems: ['number', 8, 6, 0.7, 0, 1],
    turn: ['space', 10, 9, 0.6, 0.25, 1.2],
    fold: ['space', 8, 8, 0.6, 0.25, 1],
    quick: ['speed', 12, 16, 0.5, 1 / 16, 1.3],
    symbols: ['speed', 10, 0],
    ink: ['focus', 10, 36, 0.3, 0.25, 1.2],
    switch: ['focus', 10, 40, 0.32, 0.5, 1.2],
    hold: ['focus', 10, 0],
    reading: ['language', 5, 5, 0.1, 0.25, 2.9],
    vocab: ['language', 5, 10, 0.07, 0.25, 2.9],
    argument: ['language', 5, 6, 0.16, 0.25, 2.9],
    tools: ['judgment', 5, 3, 0.1, 0.25, 2.9],
    confidence: ['judgment', 5, 10, 0.05, 0.37, 2.9],
    bandit: ['judgment', 8, 10, 0.1, 0.42, 2.9],
  };
  for (const id in D) G.state.DRILL_SKILL[id] = D[id][0];
  const ids = Object.keys(D);
  /** Rounds from before the numbers were redone don't have their answers, only how many were right and the level they ended on. */
  let old = false;
  /** Somebody at `able` (0 to 1) plays one round, with the drill's own steps: a small one up, a big one down. */
  const round = (id, able) => {
    const [, max, n, up, guess, wide] = D[id],
      rec = (S.drills[id] ||= { lvl: Math.max(1, max * 0.18), best: 0, plays: 0, hist: [] }),
      card = max === 5 || id === 'bandit';
    let level = rec.lvl,
      right = 0,
      asked = n || 1;
    const items = [];
    if (!n) {
      level = able < 0 ? 1 : clamp(1 + able * (max - 1) + 0.6 * bell(), 1, max);
      right = clamp(level / max);
    } else
      for (let i = 0; i < n; i++) {
        const p = able < 0 ? guess : guess + (0.97 - guess) * curve(((card ? 3 + (able - 0.5) * 9 : 1 + able * (max - 1)) - level) / wide);
        const ok = Math.random() < p;
        items.push({ lvl: level, ok });
        if (ok) {
          right++;
          level = Math.min(max, level + up);
        } else level = Math.max(1, level - up * 3.6);
      }
    rec.lvl = level;
    rec.plays++;
    rec.hist.push({ t: now, s: right / asked, l: level, ...(old ? {} : G.roundFit(id, items)) });
    G.state.rate(D[id][0]);
  };
  const run = able => {
    blank();
    const mind = {},
      skills = {},
      since = {};
    let shown = 0,
      gone = 0;
    for (let d = 1; d <= 90; d++) {
      S.day = d;
      for (const it of G.state.sessionFor(d, ids)) if (it.startsWith('drill:')) round(it.slice(6), typeof able === 'function' ? able(d) : able);
      if (!shown && G.state.mindScore() !== null) shown = d;
      for (const k of G.state.MIND) {
        const v = G.state.skillNow(k);
        if (v !== null) since[k] ||= [d, v];
        else if (since[k]) gone++;
      }
      if (MARKS.includes(d)) {
        mind[d] = G.state.mindScore();
        skills[d] = G.state.MIND.map(k => G.state.skillNow(k));
      }
      now += DAY;
    }
    return { mind, skills, shown, since, gone };
  };
  const n = 24,
    lots = able => Array.from({ length: n }, () => run(able)),
    at = (L, d) => mean(L.map(x => x.mind[d]).filter(x => x !== null));
  const random = lots(-1),
    kinds = [0.25, 0.5, 0.75].map(a => [a, lots(a)]),
    each = (L, d, f) => G.state.MIND.map((_, i) => f(L.map(x => x.skills[d][i]).filter(x => x !== null)));
  console.log(
    '      clicks at random  ',
    row(random, x => x.mind),
  );
  for (const [a, L] of kinds)
    console.log(
      `      ability ${a}       `,
      row(L, x => x.mind),
    );
  promise(
    'clicking at random stays flat, and close to nothing',
    Math.abs(at(random, 90) - at(random, 30)) < 3 && at(random, 90) < 8,
    `${one(at(random, 30))} on day 30, ${one(at(random, 90))} on day 90`,
  );
  const alone = each(random, 90, a => (a.length ? mean(a) : null)),
    first = random.flatMap(x => Object.values(x.since).map(s => s[1]));
  promise(
    'and that goes for every skill by itself, from the first time it has a number',
    alone.every(x => x === null || x < 12) && mean(first) < 12 && middle(first, 0.95) < 25,
    `${G.state.MIND.map((k, i) => `${k} ${alone[i] === null ? '\u2013' : one(alone[i])}`).join(', ')}. When a number first shows up it's ${one(mean(first))} on average, and hardly ever over ${one(middle(first, 0.95))}`,
  );
  const days = kinds[1][1].map(x => G.state.MIND.map(k => x.since[k]?.[0] ?? 99));
  promise(
    'and somebody who plays along has all eight numbers after about a month',
    middle(days.map(d => Math.max(...d))) <= 36,
    `usually ${G.state.MIND.map((k, i) => `${k} on day ${middle(days.map(d => d[i]))}`).join(', ')}`,
  );
  const perfect = lots(1.5),
    best = each(perfect, 90, mean);
  promise(
    'somebody who gets everything right gets at least 90 in every skill, and no number ever goes away again',
    best.every(x => x >= 90) && [random, perfect, ...kinds.map(x => x[1])].flat().every(x => !x.gone),
    G.state.MIND.map((k, i) => `${k} ${one(best[i])}`).join(', '),
  );
  promise(
    'nobody goes up without getting better',
    kinds.every(([, L]) => Math.abs(at(L, 90) - at(L, 30)) < 4.5),
    kinds.map(([a, L]) => `${a}: ${one(at(L, 90) - at(L, 30))}`).join(', '),
  );
  promise(
    'better players end higher',
    kinds.every(([, L], i) => at(L, 90) > (i ? at(kinds[i - 1][1], 90) : at(random, 90)) + 8),
    [at(random, 90), ...kinds.map(([, L]) => at(L, 90))].map(one).join(' < '),
  );
  promise(
    'the same kind of player gets about the same number',
    mean(each(kinds[1][1], 90, sd)) < 8,
    `\u00b1${one(sd(kinds[1][1].map(x => x.mind[90])))} for Mind, \u00b1${one(mean(each(kinds[1][1], 90, sd)))} for one skill`,
  );
  old = true;
  const before = kinds.map(([a]) => at(lots(a), 90));
  old = false;
  promise(
    'rounds from an older save, without their answers, end up about the same',
    before.every((x, i) => Math.abs(x - at(kinds[i][1], 90)) < 9),
    before.map((x, i) => `${one(x)} and ${one(at(kinds[i][1], 90))}`).join(', '),
  );
  const learner = lots(d => 0.3 + 0.35 * (d / 90));
  promise('somebody who really learns goes up', at(learner, 90) - at(learner, 30) > 9, `${one(at(learner, 30))} to ${one(at(learner, 90))}`);
}
process.exit(wrong.length ? 1 : 0);
