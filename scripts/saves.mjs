// node scripts/saves.mjs
// Breaks a made-up save in every way that came up, and in a few hundred that didn't, and checks that nothing gets lost (src/core/save.ts). No browser,
// two seconds. Run it after changing what's in the save. What the player sees when a save is broken is in `flows.mjs saves` and `flows.mjs files`.
import esbuild from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'saves-'));
await esbuild.build({
  entryPoints: ['src/core/save.ts'],
  bundle: true,
  format: 'esm',
  outfile: path.join(dir, 'save.mjs'),
  logLevel: 'error',
});
const { readSave, salvage, repair, setAside, merge, sumUp, pack, unpack } = await import(
  'file://' + path.join(dir, 'save.mjs')
);
fs.rmSync(dir, { recursive: true, force: true });

const J = JSON.stringify,
  clone = x => JSON.parse(J(x));
let bad = 0,
  checks = 0;
const ok = (name, fine, got = '') => {
  checks++;
  if (!fine) bad++;
  console.log(`${fine ? 'ok    ' : 'WRONG '}${name}${got === '' ? '' : `  (${got})`}`);
};
/** Many small checks that only say something when they go wrong. */
const all = (name, list) => {
  checks += list.length;
  const wrong = list.filter(x => !x[1]);
  bad += wrong.length;
  console.log(`${wrong.length ? 'WRONG ' : 'ok    '}${name}  (${list.length - wrong.length} of ${list.length})`);
  for (const [what] of wrong.slice(0, 8)) console.log('          ' + what);
};
/** The same numbers every time, so a problem can be found again. Another number tries other places: node scripts/saves.mjs 8 */
let seed = +process.argv[2] || 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = l => l[Math.floor(random() * l.length)];

// ---------- a save from day 41 ----------
const T = 1_798_000_000_000,
  DAY = 864e5;
const HEART = ['notice', 'empathy', 'calm', 'candor', 'limits', 'repair', 'perspective', 'courage'],
  MIND = ['reasoning', 'memory', 'number', 'language', 'space', 'speed', 'focus', 'judgment'];
const files = fs
    .readdirSync('content/scenes')
    .filter(f => /^[a-z].*\.txt$/.test(f))
    .map(f => f.slice(0, -4)),
  SCENES = new Set(files);
const DRILLS = new Set(
  'maths line problems series matrices relations deduce codebreaker nback spans palace names turn fold quick symbols ink hold switch bandit faces cues under minds better exact reframe vocab reading argument confidence tools breath'.split(
    ' ',
  ),
);
const blank = {
  v: 1,
  born: T,
  player: { name: '', skin: 2, hair: 1, pskin: 3, pron: 'he', parent: 'Dad' },
  seen: { tips: {} },
  set: {
    answer: 'both',
    voice: true,
    vol: 0.9,
    music: 0.5,
    sfx: 0.7,
    quality: 'auto',
    notes: 'quiet',
    talk: 1,
    captions: false,
    unlock: false,
    zoom: 0.42,
    size: 1,
    text: 1,
    skip: [],
    auto: false,
    motion: true,
    narr: false,
    limits: false,
    clock: true,
    colors: true,
    bzoom: 0,
  },
  day: 1,
  stamp: '',
  done: {},
  today: null,
  skill: Object.fromEntries([...HEART, ...MIND].map(k => [k, { v: 40, n: 0 }])),
  scenes: {},
  drills: {},
  cards: {},
  back: [],
  plans: [],
  missions: [],
  pins: {},
  xp: 0,
  days: [],
  tests: {},
  gut: [],
  bond: {},
  mem: {},
  journal: [],
  mins: 0,
  log: [],
  par: { quiz: null, at: 0, seen: [] },
  fixed: 2,
  focus: [],
  stars: {},
  moved: [],
};
const save = clone(blank);
Object.assign(save, {
  day: 41,
  stamp: '2026-12-01',
  xp: 5120,
  mins: 611,
  at: T,
  focus: ['work', 'kids'],
  stars: { 'scene:the-call': T },
  moved: [{ t: T, k: 'calm', d: 1.4, by: 'scene:the-call' }],
});
files
  .slice(0, 64)
  .forEach(
    (id, i) =>
      (save.scenes[id] = {
        plays: [{ t: T - i * DAY, score: 0.4 + (i % 6) / 10, end: 'good', mode: i % 3, bond: { remy: 0.2 } }],
        best: 0.4 + (i % 6) / 10,
        runs: [1, 0, 0],
      }),
  );
[...DRILLS].slice(0, 20).forEach(
  (id, i) =>
    (save.drills[id] = {
      lvl: 2 + (i % 5),
      best: 7,
      plays: 2,
      hist: [
        { t: T - i * DAY, s: 0.7, l: 3 },
        { t: T, s: 0.8, l: 4 },
      ],
    }),
);
for (let d = 1; d < 41; d++) {
  save.done[d] = { t: T - (41 - d) * DAY, items: ['scene:' + files[d], 'drill:maths'], mins: 15 };
  save.days.push(`2026-11-${d}`);
  save.log.push({ d: `2026-11-${d}`, h: d > 6 ? 30 + d / 2 : null, m: 40 });
}
for (let i = 0; i < 12; i++) save.journal.push({ t: T + i, q: 'What was hard?', a: 'Note ' + i });
HEART.forEach((k, i) => (save.skill[k] = { v: 50, n: 5 + i, got: 20, best: 40, seen: 44 }));
MIND.forEach((k, i) => (save.skill[k] = { v: 45 + i, n: 6 }));
Object.assign(save, {
  today: { day: 41, items: ['breath', 'scene:' + files[70], 'drill:maths', 'notes'], complete: ['breath'] },
  cards: { 'c:12': { due: T, iv: 3, ease: 2.4, n: 2 } },
  back: [{ id: files[3], due: T + DAY, step: 1 }],
  plans: [{ id: 'p1', t: T, when: 'Mom calls', will: 'say it once', src: files[1], done: 0 }],
  missions: [{ t: T, text: 'Ask one question', src: files[2], done: false }],
  pins: { first: T },
  tests: { 1: { t: T - 40 * DAY, parts: { faces: 55, series: 48 }, way: 2, sure: { faces: 4 } } },
  gut: [{ t: T, s: files[1], g: 'calm', m: 'ask', q: 0.8 }],
  bond: { remy: 1.2, mom: -0.4 },
  mem: { remy: [{ t: T, s: files[1], e: 'You listened.', b: 1 }] },
  par: { quiz: { steady: 4, strict: 2, easy: 1, away: 0 }, at: T, seen: [{ t: T, k: 'steady' }] },
  way: 2,
  run: { t: T, parts: { face: { v: 50 } } },
  asked: { 'c:4': T },
  knows: { people: [{ id: 'a', name: 'Sam', asked: T, rounds: [] }], me: [] },
  cal: [
    [2, 3],
    [1, 4],
  ],
  cq: { 'q:x': 1 },
  quick: [{ id: 'faces', t: T, v: 51 }],
  prog: { sig: 'x', d: [['a'], ['b']], w: [['work']], later: [] },
  pace: [['2026-11-30', 5]],
  real: [{ t: T, had: true, who: 'Mom' }],
  said: [{ t: T, s: files[1], w: 'I hear you', q: 0.8, p: 'x' }],
  firsts: [{ t: T, s: files[1], n: 5, ok: 3, typed: 1 }],
  shown: { tip: { a: T } },
  cnt: { words: 10 },
  aims: ['work'],
  own: [{ setup: { who: 'Sam' }, runs: [] }],
});
const text = J(save),
  kept = s => {
    const a = sumUp(s),
      b = sumUp(save);
    return a.scenes === b.scenes && a.notes === b.notes && a.drills === b.drills;
  };
/** What load() in state.ts does, without the browser. `spares` are the copies next to the save. */
function open(t, spares) {
  const r = readSave(t);
  if (r.save) {
    const m = repair(r.save, blank, spares);
    setAside(m.save, SCENES, DRILLS);
    return { s: m.save, how: m.broken.length ? 'mended: ' + m.broken.join(', ') : 'nothing to mend' };
  }
  const s = repair(clone(spares[0] || salvage(t) || {}), blank).save;
  setAside(s, SCENES, DRILLS);
  return { s, how: `went back to a copy, because it's ${r.why}` };
}
/** Everything the pages count on. */
const sound = s => {
  const type = x => (Array.isArray(x) ? 'list' : x === null ? 'null' : typeof x);
  for (const k of Object.keys(blank))
    if (k !== 'today' && type(s[k]) !== type(blank[k])) return `${k} is ${type(s[k])}`;
  for (const k of Object.keys(blank.set))
    if (type(s.set[k]) !== type(blank.set[k])) return `set.${k} is ${type(s.set[k])}`;
  for (const k of [...HEART, ...MIND])
    if (typeof s.skill[k]?.v !== 'number' || !Number.isFinite(s.skill[k].n)) return 'skill.' + k;
  for (const r of Object.values(s.scenes))
    if (!r.plays?.length || !r.plays.every(p => Number.isFinite(p.t) && Number.isFinite(p.score)) || !r.runs)
      return 'a simulation without plays';
  for (const r of Object.values(s.drills)) if (!Array.isArray(r.hist) || !(r.lvl >= 1)) return 'a drill without rounds';
  if (!(Number.isInteger(s.day) && s.day >= 1)) return 'day is ' + s.day;
  if (s.today && !(Array.isArray(s.today.items) && s.today.items.length && Array.isArray(s.today.complete)))
    return 'today';
  return '';
};

// ---------- one save ----------
{
  const m = repair(readSave(text).save, blank);
  ok("a save that's all right has nothing to mend", !m.broken.length, m.broken.join());
  ok('...and stays exactly the same', J(m.save) === text);
  const old = clone(save);
  for (const k of ['focus', 'stars', 'moved', 'fixed', 'at', 'par']) delete old[k];
  for (const k of ['talk', 'captions', 'colors', 'bzoom', 'limits']) delete old.set[k];
  const o = repair(old, blank);
  ok(
    "an older save gets what it doesn't have yet, without a message",
    !o.broken.length && !sound(o.save) && kept(o.save),
    o.broken.join() || sound(o.save),
  );
}
const JUNK = [null, 0, -3, '', 'x', true, [], {}, [null], [[]], { a: null }, 1e99];
/** Every place in the save, three levels down. */
const places = [];
(function walk(x, at) {
  if (at.length) places.push(at);
  if (at.length < 3 && x && typeof x === 'object') for (const k of Object.keys(x).slice(0, 26)) walk(x[k], [...at, k]);
})(save, []);
{
  // Everything at the top gets every kind of junk. Further down there are thousands of places, so it tries 1,500 of them.
  // (An empty list isn't broken. Players can delete their notes, for one.)
  const empty = (at, junk) => (Array.isArray(save[at[0]]) ? J(junk) === '[]' : J(junk) === '{}');
  const top = places
      .filter(at => at.length === 1 && !['v', 'born'].includes(at[0]))
      .flatMap(at => JUNK.filter(junk => !empty(at, junk)).map(junk => [at, junk])),
    deep = places.filter(at => at.length > 1);
  const run = (name, spares, fine) =>
    all(
      name,
      [...top, ...Array.from({ length: 1500 }, () => [pick(deep), pick(JUNK)])].map(([at, junk]) => {
        const o = clone(save);
        let q = o;
        for (const k of at.slice(0, -1)) q = q[k];
        q[at[at.length - 1]] = junk;
        let why;
        try {
          const { s } = open(J(o), spares.map(clone));
          why = sound(s) || (fine(s, at) ? '' : 'something is gone');
        } catch (e) {
          why = 'an error: ' + e.message;
        }
        return [`${at.join('.')} = ${J(junk)}: ${why}`, !why];
      }),
    );
  run('something wrong anywhere, with a copy next to it: it opens, and nothing is lost', [save], kept);
  // Without a copy, only what was broken may be gone.
  run(
    'the same without a copy: it opens, and only the broken part is gone',
    [],
    (s, at) =>
      (at[0] === 'scenes' || sumUp(s).scenes === 64) &&
      (at[0] === 'journal' || s.journal.length === 12) &&
      (at[0] === 'drills' || Object.keys(s.drills).length === 20),
  );
}
{
  const o = clone(save);
  o.scenes['an-old-one'] = { plays: [{ t: 1, score: 0.7, end: 'x', mode: 0, bond: {} }], best: 0.7, runs: [1, 0, 0] };
  o.today = { day: 41, items: ['breath', 'scene:an-old-one', 'notes'], complete: [] };
  o.stars['drill:gone'] = 5;
  const { s } = open(J(o), []);
  ok(
    "a simulation this version doesn't have is put aside, off the list, and not lost",
    !s.scenes['an-old-one'] &&
      s.aside.scenes['an-old-one'].plays.length === 1 &&
      !s.today &&
      s.aside.stars['drill:gone'] === 5,
  );
  setAside(s, new Set([...SCENES, 'an-old-one']), DRILLS);
  ok("...and it's back when a later version has it again", s.scenes['an-old-one']?.plays.length === 1);
}
all(
  'cut off anywhere, with a copy next to it',
  Array.from({ length: 60 }, (_, i) => {
    const { s } = open(text.slice(0, 40 + Math.floor(((text.length - 41) * i) / 60)), [clone(save)]);
    return ['at ' + i, kept(s) && !sound(s)];
  }),
);
all(
  'cut off anywhere without a copy: what was before the cut can be read',
  Array.from({ length: 40 }, (_, i) => {
    const n = Math.floor((text.length * (i + 8)) / 50),
      { s } = open(text.slice(0, n), []);
    return [`after ${n} letters: ${sound(s)}`, !sound(s) && (n < 20000 || Object.keys(s.scenes).length > 30)];
  }),
);
all(
  "files that aren't a save",
  [
    ['hello, this is text', 'other'],
    ['{"name":"x"}', 'other'],
    ['null', 'other'],
    ['[1,2]', 'other'],
    ['17', 'other'],
    ['', 'nothing'],
    ['   ', 'nothing'],
    ['{"v":2,"player":{}}', 'newer'],
    [text.slice(0, 900), 'damaged'],
  ].map(([t, why]) => [`${t.slice(0, 20)}: ${readSave(t).why}`, readSave(t).why === why]),
);

// ---------- two windows ----------
/** Something a player could do in one window. */
const CHANGES = [
  (o, w) => o.journal.push({ t: T + random() * 1e6, q: 'q', a: 'note from ' + w + random() }),
  (o, w) => {
    const id = pick(files);
    const r = (o.scenes[id] ||= { plays: [], best: 0, runs: [0, 0, 0] });
    r.plays.push({ t: T + random() * 1e6, score: 0.5, end: w, mode: 0, bond: {} });
    r.best = Math.max(r.best, 0.5);
    r.runs[0]++;
    o.xp += 10;
  },
  o => {
    const id = pick([...DRILLS]);
    const r = (o.drills[id] ||= { lvl: 1, best: 1, plays: 0, hist: [] });
    r.hist.push({ t: T + random() * 1e6, s: 0.5, l: 2 });
    r.plays++;
  },
  o => {
    const s = o.skill[pick(HEART)];
    s.got += 2;
    s.best += 4;
    s.seen += 5;
    s.n++;
    s.v = (s.got / s.best) * 100;
  },
  o => {
    o.day++;
  },
  o => {
    o.set.size = pick([0.9, 1.15, 1.3]);
  },
  o => {
    o.back[0].step++;
    o.back[0].due += DAY;
  },
  o => {
    o.log[39].h = pick([41, 42, 43]);
  },
  o => {
    o.cnt.words += 3;
    o.cal[1][0]++;
    o.bond.remy += 0.5;
  },
  o => {
    o.stars['scene:' + pick(files)] = T;
  },
  o => {
    delete o.stars['scene:the-call'];
  },
  o => {
    o.plans.pop();
  },
];
all(
  'two windows at once: everything either one did is there',
  Array.from({ length: 300 }, (_, i) => {
    const a = clone(save),
      b = clone(save);
    for (let n = 0; n < 1 + random() * 5; n++) pick(CHANGES)(a, 'A');
    for (let n = 0; n < 1 + random() * 5; n++) pick(CHANGES)(b, 'B');
    const m = merge(save, a, b),
      has = (l, x) => l.some(y => J(y) === J(x));
    const wrong = [...a.journal, ...b.journal].some(x => !has(m.journal, x))
      ? 'a note is gone'
      : [a, b].some(o => Object.entries(o.scenes).some(([id, r]) => r.plays.some(p => !has(m.scenes[id].plays, p))))
        ? 'a simulation is gone'
        : [a, b].some(o => Object.entries(o.drills).some(([id, r]) => r.hist.some(p => !has(m.drills[id].hist, p))))
          ? 'a round is gone'
          : m.xp !== a.xp + b.xp - save.xp
            ? 'points'
            : m.day !== Math.max(a.day, b.day)
              ? 'the day'
              : m.cnt.words !== a.cnt.words + b.cnt.words - 10 ||
                  m.cal[1][0] !== a.cal[1][0] + b.cal[1][0] - 1 ||
                  Math.abs(m.bond.remy - (a.bond.remy + b.bond.remy - 1.2)) > 1e-9
                ? 'something that counts'
                : Object.keys(m.scenes).some(
                      id =>
                        [0, 1, 2].some(
                          i =>
                            m.scenes[id].runs[i] !==
                            (a.scenes[id]?.runs[i] || 0) +
                              (b.scenes[id]?.runs[i] || 0) -
                              (save.scenes[id]?.runs[i] || 0),
                        ) || m.scenes[id].runs.length !== 3,
                    )
                  ? 'how often it was played'
                  : ![a.set.size, b.set.size].includes(m.set.size)
                    ? 'a setting'
                    : m.log.length !== 40 || m.back.length !== 1
                      ? 'something is in there twice'
                      : HEART.some(
                            k =>
                              Math.abs(m.skill[k].v - (m.skill[k].got / m.skill[k].best) * 100) > 0.01 ||
                              m.skill[k].seen !== a.skill[k].seen + b.skill[k].seen - 44,
                          )
                        ? 'a skill'
                        : sound(m);
    return [`${i}: ${wrong}`, !wrong];
  }),
);
{
  const a = clone(save);
  CHANGES.forEach(f => f(a, 'A'));
  ok(
    "one window did nothing: the other one's save stays as it is",
    J(merge(save, a, save)) === J(a) && J(merge(save, save, a)) === J(a),
  );
}
const small = await pack(text);
ok(
  'packing and unpacking gives the same text',
  (await unpack(small)) === text,
  `${text.length} letters, packed ${small.length}`,
);
console.log(bad ? `\n${bad} of ${checks} are WRONG` : `\nall ${checks} good`);
process.exit(bad ? 1 : 0);
