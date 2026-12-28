// node scripts/ninety.mjs   checks what the program promises, on the game's own planning, saving and scoring code (about a minute on a quiet Mac):
//   lives   made-up players live through ninety days, some of them through 120: is anything left out, out of order or late, and how long is a day?
//   picks   what somebody could say they want to work on: every single one, and sixty random mixes. Does every plan keep every rule?
//   weeks   midnight, missed days, a new goal, and the clocks changing, in three time zones
// node scripts/ninety.mjs picks, or lives kids    runs only that one.
// Run it after changing plan.ts, ninety.ts or program.ts, and whenever simulations are added, or get another level, story or whatif line.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { parseScene, test } from './scene-format.mjs';

const here = fileURLToPath(import.meta.url),
  root = path.join(path.dirname(here), '..'),
  SECTIONS = {
    lives: ['steady', 'lost', 'strong', 'four', 'kids', 'alone', 'changes', 'away', 'picky'],
    picks: ['0', '1'],
    weeks: [''],
  };

// ---------- run the parts next to each other ----------
if (!process.env.SHARED) {
  const [, , only, who] = process.argv,
    jobs = Object.entries(SECTIONS).flatMap(([name, parts]) =>
      !only || only === name ? parts.filter(p => !who || p === who).map(p => [name, p]) : [],
    );
  if (!jobs.length) throw new Error(`There is no part called ${only} ${who || ''}`);
  // The scripts and the game's code are read once, and every part gets the same copy.
  const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'ninety-')),
    dir = path.join(root, 'content/scenes');
  const scenes = fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.txt') && f[0] !== '.')
    .sort()
    .map(f => parseScene(fs.readFileSync(path.join(dir, f), 'utf8'), f).scene);
  fs.writeFileSync(path.join(shared, 'scenes.json'), JSON.stringify(scenes));
  await esbuild.build({
    stdin: {
      contents: ['core/state', 'core/plan', 'core/ninety', 'data/program', 'data/questions']
        .map(f => `export * as ${f.split('/')[1]} from './${f}';`)
        .join('\n'),
      resolveDir: path.join(root, 'src'),
      loader: 'ts',
    },
    bundle: true,
    outfile: path.join(shared, 'game.mjs'),
    format: 'esm',
    target: 'es2022',
    logLevel: 'error',
    define: { __DEV__: 'false', __NAME__: '"Think Twice"' },
    plugins: [
      {
        name: 'stand-ins',
        setup(b) {
          const instead = (filter, contents) => {
            b.onResolve({ filter }, a => ({ path: a.path, namespace: contents }));
            b.onLoad({ filter: /.*/, namespace: contents }, () => ({ contents, loader: 'js' }));
          };
          instead(/\/assets$/, 'export const content = globalThis.__content;');
          instead(/three\/(face|puppet|looks)$/, 'export const mixc = a => a;');
        },
      },
    ],
  });
  const done = [];
  let bad = 0;
  const run = ([name, part]) =>
    new Promise(res => {
      const p = spawn(process.execPath, [here, name, part || '-'], { env: { ...process.env, SHARED: shared } });
      let out = '';
      p.stdout.on('data', d => (out += d));
      p.stderr.on('data', d => (out += d));
      p.on('close', code => {
        done.push([name, part, out]);
        bad += code ? 1 : 0;
        res();
      });
    });
  const queue = jobs.slice();
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (queue.length) await run(queue.shift());
    }),
  );
  fs.rmSync(shared, { recursive: true, force: true });
  for (const [name, part] of jobs) console.log(done.find(x => x[0] === name && x[1] === part)[2].trimEnd());
  console.log(bad ? `\n${bad} parts with something WRONG` : '\nall good');
  process.exit(bad ? 1 : 0);
}

// ---------- the game's code, without a screen ----------
const { SHARED } = process.env,
  scenes = JSON.parse(fs.readFileSync(path.join(SHARED, 'scenes.json'), 'utf8')),
  by = Object.fromEntries(scenes.map(s => [s.id, s]));

/** A clock that can be moved. Everything in the game asks this one. */
const RealDate = Date,
  clock = { now: new RealDate(2027, 0, 4, 19).getTime() },
  DAY = 864e5;
globalThis.Date = class extends RealDate {
  constructor(...a) {
    a.length ? super(...a) : super(clock.now);
  }
  static now() {
    return clock.now;
  }
};
const store = {},
  nothing = () => {},
  classes = { add: nothing, remove: nothing, toggle: nothing, contains: () => false };
Object.assign(globalThis, {
  __content: { scenes, packs: {} },
  localStorage: {
    getItem: k => store[k] ?? null,
    setItem: (k, v) => void (store[k] = v),
    removeItem: k => void delete store[k],
  },
  addEventListener: nothing,
  removeEventListener: nothing,
  dispatchEvent: () => true,
  document: {
    addEventListener: nothing,
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    hidden: false,
    body: { classList: classes },
    documentElement: { classList: classes, style: { setProperty: nothing } },
  },
  window: globalThis,
});
const later = globalThis.setTimeout; // saving waits a moment in the game. Here nobody waits for it
globalThis.setTimeout = (f, ms) => {
  const t = later(nothing, 0);
  t.unref?.();
  return t;
};
const { state, plan, ninety, program, questions } = await import(pathToFileURL(path.join(SHARED, 'game.mjs')).href);
const S = () => state.S,
  say = t => console.log(t);
let wrong = 0;
const ok = (name, fine, got = '') => {
  if (!fine) wrong++;
  say(`${fine ? 'ok    ' : 'WRONG '}${name}${got !== '' ? `   (${got})` : ''}`);
};

/** Random numbers that are the same every time. */
function dice(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- playing one simulation ----------
const total = s => Object.values(s || {}).reduce((a, b) => a + b, 0);
/**
 * Somebody who finds the best answer `know` of the time (0 to 1) plays a simulation, with the same scoring as the real player. `from` is a recording
 * to start from, and `one` stops after the first decision that isn't on it.
 */
function play(sc, know, roll, from = null, one = false) {
  const st = { flags: {}, bond: Object.fromEntries(sc.cast.map(c => [c.id, 0])) },
    skills = {},
    picks = [],
    tape = [],
    back = from ? from.slice() : [];
  const add = (k, got, max) => {
    const r = (skills[k] ||= { got: 0, max: 0 });
    r.got += got;
    r.max += max;
  };
  const does = o => {
    for (const b in o.bond || {}) st.bond[b] = (st.bond[b] || 0) + o.bond[b];
    (o.set || []).forEach(f => (st.flags[f] = true));
    (o.unset || []).forEach(f => delete st.flags[f]);
  };
  /** Looking, staying quiet and doing the math only count a little here. */
  const simple = (s, mv, good, bad, points) => {
    const live = !back.length,
      fine = live ? roll() < 0.45 + know / 2 : back.shift() === 0;
    does(fine ? good : bad);
    for (const [k, v] of Object.entries(points)) add(k, fine ? v : 0, v);
    picks.push({ q: fine ? 1 : 0.3, mv, ti: tape.length });
    tape.push(fine ? 0 : 1);
    return steps((fine ? good : bad).steps);
  };
  const choice = s => {
    const all = s.opts.filter(o => !o.if || test(o.if, st)),
      best = all.reduce((b, x) => (total(x.score) > total(b.score) ? x : b), all[0]),
      others = all.filter(x => x !== best),
      live = !back.length;
    const o = live
      ? roll() < know
        ? best
        : others[Math.floor(roll() * others.length)] || best
      : s.opts[back.shift()] || best;
    for (const k of new Set([...Object.keys(o.score || {}), ...Object.keys(best.score || {})])) {
      const most = Math.max(...all.map(x => x.score?.[k] || 0));
      if (most) add(k, o.score?.[k] || 0, most);
    }
    picks.push({
      q: total(best.score) ? Math.min(1, total(o.score) / total(best.score)) : 1,
      mv: o.move,
      ti: tape.length,
      c: o.text,
    });
    tape.push(s.opts.indexOf(o));
    does(o);
    return one && live ? 'end' : steps(o.steps);
  };
  let guard = 0;
  function steps(list) {
    for (const s of list || []) {
      if (guard++ > 4000) return 'end';
      if (s.if && !test(s.if, st)) continue;
      const out =
        s.k === 'go'
          ? { to: s.to }
          : s.k === 'end'
            ? 'end'
            : s.k === 'choice'
              ? choice(s)
              : s.k === 'look'
                ? simple(s, 'look', {}, {}, { notice: 3 })
                : s.k === 'hold'
                  ? simple(s, 'stay', s.held, s.left, s.held.score || {})
                  : s.k === 'calc'
                    ? simple(s, 'calc', s.right, s.wrong, {})
                    : null;
      if (out) return out;
    }
    return null;
  }
  for (let b = sc.order[0], n = 0; b && n < 80; n++) {
    const out = steps(sc.beats[b]);
    if (out === 'end') break;
    b = out?.to || sc.order[sc.order.indexOf(b) + 1];
  }
  const score = picks.length ? picks.reduce((a, p) => a + p.q, 0) / picks.length : 1;
  return { id: sc.id, score, picks, skills, tape, mode: 0 };
}

// ---------- a plan, looked at from the outside ----------
/** Everything that's wrong with the ninety days as they are now. An empty list is what we want. */
function problems(P, cards) {
  const C = Object.fromEntries(cards.map(c => [c.id, c])),
    all = P.days.slice(1).flat(),
    out = [];
  if (all.length !== scenes.length || new Set(all).size !== all.length)
    out.push(
      `${new Set(all).size} of ${scenes.length} simulations are planned, and ${all.length - new Set(all).size} twice`,
    );
  for (let d = 1; d <= 90; d++)
    if (!!P.days[d].length !== (d % 7 !== 0 || d === 90)) out.push(`${P.days[d].length} simulations on day ${d}`);
  if (P.days[90].join() !== program.FINALE) out.push('day 90 is ' + P.days[90]);
  for (const id of all) {
    const c = C[id],
      d = P.at[id];
    if (c.level > 2 && d < 15) out.push(`${id} is heavy, and it's on day ${d}`);
    const next = c.story && all.find(o => C[o].story?.name === c.story.name && C[o].story.part === c.story.part + 1);
    if (next && P.at[next] - d < 2) out.push(`${next} on day ${P.at[next]}, and the part before it on day ${d}`);
    for (const [x, much] of c.wants || [])
      if (much > 500 && P.at[x] >= d && C[x].last <= c.last) out.push(`${x} has to come before ${id}`);
  }
  return [...out, ...twoLives(cards, P.at)];
}
/** Two versions of the same person's life in one week. */
function twoLives(cards, at) {
  const out = [],
    week = d => Math.min(12, Math.floor((d - 1) / 7));
  for (const [i, a] of cards.entries())
    for (const b of cards.slice(i + 1))
      if (at[a.id] < 90 && at[b.id] < 90 && week(at[a.id]) === week(at[b.id]) && ninety.twoLives(a, b))
        out.push(`week ${week(at[a.id]) + 1} has two versions of somebody: ${a.id} and ${b.id}`);
  return out;
}

// ---------- picks ----------
const AIMS = program.AIMS.map(a => a.id);
function pickAll(aims, home) {
  state.reset();
  S().focus = aims;
  S().player.partner = home.partner ? 'yes' : 'no';
  S().player.kids = home.kids ? 'yes' : 'no';
  const P = plan.ninety(),
    cards = program.cardsOf(scenes, aims, home);
  return { P, cards, bad: problems(P, cards), first: P.days.slice(1, 15).flat() };
}
function picks(part) {
  const both = { partner: true, kids: true };
  if (part === '0') {
    const usual = pickAll([], both).first;
    say('--- what every pick does to the first two weeks');
    for (const a of AIMS) {
      const { cards, bad, first } = pickAll([a], both),
        about = L => Math.round((100 * L.filter(id => cards.find(c => c.id === id).mine).length) / L.length);
      ok(
        `${a}: ${about(first)}% of the first two weeks are about it`,
        !bad.length && about(first) > about(usual),
        bad[0] || `${about(usual)}% without it`,
      );
    }
    return;
  }
  const roll = dice(7),
    bad = [];
  let slow = 0,
    long = 0;
  for (let n = 0; n < 60; n++) {
    const aims = AIMS.filter(() => roll() < 0.3).sort(() => roll() - 0.5),
      home = { partner: roll() > 0.3, kids: roll() > 0.35 },
      t = performance.now(),
      r = pickAll(aims, home);
    slow = Math.max(slow, performance.now() - t);
    long = Math.max(long, ...r.P.days.slice(1, 90).map(L => L.reduce((a, id) => a + by[id].minutes, 0)));
    if (r.bad.length)
      bad.push(
        `${aims.join('+') || 'nothing'}${home.partner ? '' : ', no partner'}${home.kids ? '' : ', no kids'}: ${r.bad[0]}`,
      );
  }
  say('--- sixty random picks');
  ok(
    'every rule is kept in all of them',
    !bad.length,
    bad.slice(0, 5).join(' | ') || `${(slow / 1000).toFixed(1)} seconds at most to plan`,
  );
  ok('no day has more than 28 minutes of simulations', long <= 28, `${long} at most`);
}

// ---------- lives ----------
const WHO = {
  steady: { text: 'finds the best answer 65% of the time, plays every day', know: 0.65, until: 120 },
  lost: { text: '40%, every day', know: 0.4, until: 120 },
  strong: { text: '85%, every day', know: 0.85, until: 120 },
  four: {
    text: '60%, four or five evenings a week',
    know: 0.6,
    plays: d => [0, 1, 3, 5].includes(d % 7) || d % 21 === 6,
  },
  kids: { text: '60%, picked kids and temper', know: 0.6, aims: ['kids', 'temper'] },
  alone: {
    text: '60%, no partner, no kids, picked friends',
    know: 0.6,
    aims: ['friends'],
    home: { partner: false, kids: false },
  },
  changes: {
    text: '60%, picks partner, on day 20 work, on day 50 bias and grief',
    know: 0.6,
    aims: ['partner'],
    then: { 20: ['work'], 50: ['bias', 'grief'] },
  },
  away: { text: '55%, takes two weeks off after day 30', know: 0.55, plays: d => d < 30 || d > 43 },
  picky: { text: '60%, swaps and skips all the time, and has ten minutes twice a week', know: 0.6, picky: true },
};
/** The drills, with their skill and about how long they take. Only the names matter here. */
const DRILLS = Object.fromEntries(
  `maths number 2, line number 2, problems number 5, series reasoning 3, matrices reasoning 5, relations reasoning 3, deduce reasoning 5,
  codebreaker reasoning 4, nback memory 3, spans memory 3, palace memory 4, names memory 4, turn space 4, fold space 4, quick speed 3, symbols speed 2,
  ink focus 2, hold focus 3, switch focus 3, bandit judgment 3, exact notice 4, under empathy 4, minds perspective 4, better candor 4, reframe calm 4,
  cues empathy 4, vocab language 4, reading language 6, argument language 4, tools judgment 4, confidence judgment 3, faces notice 3`
    .split(',')
    .map(x => x.trim().split(' '))
    .map(([id, skill, min]) => [id, { skill, min: +min }]),
);
const drillMinutes = id => DRILLS[id]?.min || 4;

function lives(name) {
  const w = WHO[name],
    until = w.until || 90,
    roll = dice(name.length * 977 + name.charCodeAt(0)),
    ids = Object.keys(DRILLS);
  state.reset();
  clock.now = new RealDate(2027, 0, 4, 19).getTime();
  Object.assign(S(), { born: clock.now, focus: w.aims || [] });
  if (w.home) Object.assign(S().player, { partner: w.home.partner ? 'yes' : 'no', kids: w.home.kids ? 'yes' : 'no' });
  for (const id of ids) plan.DRILL_SKILL[id] = DRILLS[id].skill;

  const at = {},
    order = [],
    minutes = [],
    waiting = new Map(), // what's due, and on which played day it came up
    late = [],
    came = { other: 0, same: 0 },
    asked = [];
  let played = 0,
    longest = 0;
  const served = (id, how) => {
    if (!waiting.has(id)) return;
    late.push(played - waiting.get(id));
    came[how]++;
    waiting.delete(id);
  };
  const whole = (id, know) => {
    const r = play(by[id], know, roll),
      rec = (S().scenes[id] ||= { plays: [], best: 0, runs: [0, 0, 0] });
    rec.plays.push({ t: clock.now, score: r.score, end: '', mode: 0, bond: {} });
    rec.best = Math.max(rec.best, r.score);
    if (!at[id]) {
      at[id] = S().day;
      order.push(id);
    }
    state.ratePlay({ id, skills: r.skills }, by[id], rec.plays.length);
    state.touchDay();
    plan.scheduleBack(id, r.score, r);
    if (roll() < 0.3) S().plans.push({ id: id + clock.now, t: clock.now, when: 'x', will: 'y', src: '', done: 0 });
  };
  const doItem = (item, t) => {
    const [kind, id] = item.split(':'),
      better = w.know + (1 - w.know) / 2; // the second time is easier
    if (kind === 'scene' || kind === 'again' || kind === 'back') {
      for (const x of t.for?.[id] || []) served(x, 'other');
      if (kind === 'back') served(id, 'same');
      whole(id, kind === 'scene' ? w.know : better);
    } else if (kind === 'moment') {
      served(id, 'same');
      const b = S().back.find(x => x.id === id),
        r = b?.tape && play(by[id], better, roll, b.tape, true);
      if (r) plan.momentDone(id, r.picks[r.picks.length - 1].q >= 0.7);
    } else if (kind === 'drill') {
      const d = (S().drills[id] ||= { lvl: 3, best: 0, plays: 0, hist: [] });
      d.plays++;
      d.hist.push({ t: clock.now, s: 0.78, l: 3 });
      state.touchDay();
    } else if (kind === 'test') S().tests[+id] = { t: clock.now, parts: {} };
    t.complete.push(item);
  };

  for (let date = 0; S().day <= until && date < 400; date++) {
    clock.now = new RealDate(2027, 0, 4 + date, 19, 10).getTime();
    if (w.plays && !w.plays(date)) continue;
    played++;
    const d = S().day;
    if (w.then?.[d]) plan.setAims(w.then[d]);
    for (const b of plan.dueBacks()) if (!waiting.has(b.id)) waiting.set(b.id, played);
    let t = plan.todayList(ids);
    if (w.picky && (d % 7 === 3 || d % 7 === 5)) plan.shortDay(ids, drillMinutes);
    else if (w.picky) {
      for (const i of t.items.slice()) if (roll() < 0.2 && plan.canSwap(i)) plan.swap(i, ids);
      for (const i of t.items.slice()) if (roll() < 0.12 && !/^(notes|week)$/.test(i)) plan.skip(i);
    }
    t = S().today;
    if (d < 91) minutes.push(t.items.reduce((a, i) => a + plan.itemMinutes(i, drillMinutes), 0));
    for (const item of t.items.slice()) doItem(item, t);
    // the end of the day: one question, and what's still open in real life
    if (d % 7) {
      const q = questions.questionFor(plan.aboutOf(Object.keys(at).filter(id => at[id] === d)));
      questions.asked(q);
      asked.push(q.id);
    }
    const open = plan.openPlans();
    for (const x of d % 7 ? open.ask.slice(0, 3) : [...open.plans, ...open.missions]) {
      longest = Math.max(longest, (clock.now - (x.asked || x.t)) / DAY);
      x.asked = clock.now;
      if (roll() < 0.6) x.checked = clock.now;
    }
    plan.finishDay();
  }

  // ---- what came of it
  const cards = program.cardsOf(scenes, [], { partner: true, kids: true }),
    bad = twoLives(cards, at),
    left = scenes.filter(s => !at[s.id]).map(s => s.id),
    n = came.other + came.same,
    fresh = Math.round((100 * came.other) / (n || 1));
  for (const a of cards)
    for (const b of cards)
      if (a.story && b.story?.name === a.story.name && b.story.part === a.story.part + 1 && at[b.id])
        if (!at[a.id] || order.indexOf(a.id) > order.indexOf(b.id)) bad.push(`${b.id} came before ${a.id}`);
  for (const c of cards) if (c.level > 2 && at[c.id] < 15) bad.push(`${c.id} is heavy, and it came on day ${at[c.id]}`);
  minutes.sort((a, b) => a - b);
  say(`--- ${name}: ${w.text}`);
  if (w.picky)
    ok(
      'what they put off is still there, for after day 90',
      left.every(id => plan.nextLeft() && !at[id]),
      `${left.length} of ${scenes.length}`,
    );
  else ok(`all ${scenes.length} simulations in ninety days`, !left.length, left.slice(0, 8).join(' '));
  ok(
    'stories in order, nobody has two lives in one week, nothing heavy in the first two weeks',
    !bad.length,
    bad.slice(0, 4).join(' | '),
  );
  const least = w.picky ? 5 : 10; // a ten-minute day where they skipped something, too
  ok(
    `a day takes ${least} to 40 minutes`,
    minutes[0] >= least && minutes[minutes.length - 1] <= 40,
    `${minutes[0]} to ${minutes[minutes.length - 1]}, usually ${minutes[Math.floor(minutes.length / 10)]} to ${minutes[Math.floor(minutes.length * 0.9)]}`,
  );
  // Somebody who skips what's due has it a day longer. That's what skipping is for.
  ok(
    `what comes back is never more than ${w.picky ? 'three' : 'two'} played days late`,
    Math.max(0, ...late) <= (w.picky ? 3 : 2),
    `${n} came back, ${Math.max(0, ...late)} days late at most`,
  );
  ok('at least half of it is a new situation', fresh >= 50, fresh + '%');
  ok('no question comes twice', new Set(asked).size === asked.length, asked.length + ' questions');
  if (!w.plays) ok('no plan waits more than four days to be asked about', longest <= 4, longest.toFixed(1) + ' days');
}

// ---------- weeks ----------
function weeks() {
  const go = (y, m, d, h = 19, min = 0) => {
    clock.now = new RealDate(y, m - 1, d, h, min).getTime();
  };
  const evening = (...a) => {
    go(...a);
    state.touchDay();
  };
  for (const zone of ['America/New_York', 'Europe/Berlin', 'Australia/Sydney']) {
    process.env.TZ = zone;
    say('--- weeks, in ' + zone);
    state.reset();
    evening(2027, 1, 4, 23, 40);
    evening(2027, 1, 6, 0, 10);
    evening(2027, 1, 6, 23, 30);
    ok(
      'Monday 11:40 pm, Tuesday until 12:10 am, Wednesday 11:30 pm: three days',
      S().days.join() === '2027-01-04,2027-01-05,2027-01-06',
    );
    go(2027, 1, 7, 3, 59);
    const before = state.dkey();
    go(2027, 1, 7, 4, 0);
    ok('a day ends at four in the morning', before === '2027-01-06' && state.dkey() === '2027-01-07');

    state.reset();
    plan.setPerWeek(3);
    for (const d of [4, 6, 9, 11, 13, 16, 18, 20, 24]) evening(2027, 1, d);
    let w = plan.weeks();
    ok('three days a week, with days off in between: three weeks in a row', w.row === 3 && w.good === 3);
    go(2027, 1, 25, 9);
    ok('a new week doesn\u2019t break anything before it\u2019s over', plan.weeks().row === 3);
    evening(2027, 1, 26);
    ok('days without missing a week keep adding up', plan.streak() === 10);
    go(2027, 2, 2);
    w = plan.weeks();
    ok('after a missed week a new row starts, and what was there stays', w.row === 0 && w.best === 3 && w.good === 3);

    state.reset();
    evening(2027, 1, 9);
    evening(2027, 1, 10);
    w = plan.weeks();
    ok('starting on a Saturday: that week only needs the two days it had left', w.need === 2 && w.row === 1);

    for (const [name, m, d] of [
      ['spring', 3, 12],
      ['fall', 11, 5],
    ]) {
      state.reset();
      go(2027, m, d, 21);
      const two = new RealDate(state.daysFromNow(2)),
        dates = [];
      for (let k = 0; k < 5; k++)
        for (const h of [0, 1, 2, 3, 5, 12, 23]) {
          go(2027, m, d + k, h, 30);
          dates.push(state.dkey());
        }
      ok(
        `the clocks change in ${name}: no date is skipped, and "in two days" is two days`,
        two.getDate() === d + 2 &&
          two.getHours() === 4 &&
          new Set(dates).size === 6 &&
          dates.every((k, i) => !i || k >= dates[i - 1]),
      );
    }
  }
}

const [, , section, part] = process.argv;
({ lives, picks, weeks })[section](part);
process.exit(wrong ? 1 : 0);
