// node scripts/check-packs.mjs [pack ...] [--why]
//
// Two checks for every question pack:
//   1. the format, the notes and the house rules (pack-format.mjs)
//   2. giveaways: how well does somebody do who sees only the answers, never the situation? A small program learns from the other
//      questions how a right answer tends to look, and simple tricks ("pick the longest one") get tried too. If any of it works, it fails.
// --why lists the words that give it away and the questions that are easiest to guess.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { PACKS, parsePack } from './pack-format.mjs';

const here = fileURLToPath(import.meta.url), dir = process.env.PACKS_DIR || path.join(path.dirname(here), '../content/packs');
const args = process.argv.slice(2), why = args.includes('--why'), want = args.filter(a => !a.startsWith('--'));

/** The most that guessing may get right, in percent. Luck is 25, or 50 for true or false. */
const LIMIT = {
  cues:     { guesser: 45, trick: 35 },
  better:   { guesser: 45, trick: 35 },
  reframe:  { guesser: 45, trick: 35 },
  under:    { guesser: 45, trick: 35 },
  minds:    { guesser: 45, trick: 35 },
  exact:    { guesser: 35, trick: 35 },
  argument: { guesser: 45, trick: 35 },
  tools:    { guesser: 45, trick: 40 },
  reading:  { guesser: 45, trick: 40 },
};
/** An opening, a word or a shape that's used this often has to be right sometimes, and not nearly always. */
const OFTEN = 12, RARELY = 0.08, ALWAYS = 0.6;
/** With hundreds of words, some look lopsided by luck. It only counts if luck would do it less than once in 500 times. */
const LUCK = 0.002;

// ---------- small helpers ----------
const percent = x => `${Math.round(100 * x)}%`;
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/** Shuffles the same way every time, so that the numbers don't jump around between two runs. */
function shuffled(list, key) {
  let x = hash(key) || 1; const random = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  for (let i = 0; i < 9; i++) random();
  const out = list.slice(); for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out;
}
const plain = t => t.replace(/"/g, '');
const wordsOf = t => plain(t).toLowerCase().match(/[a-z0-9']+/g) || [];
const sentences = t => (plain(t).match(/[.?!]+(\s|$)/g) || []).length;
const isBest = o => (o.s !== undefined ? o.s === 3 : !!o.ok);
/** Every question of a pack: the card's id and its answers. That's all a guesser gets to see. */
const questionsOf = items => items.flatMap(c => c.q.map((q, i) => ({ id: c.id, n: i + 1, many: c.q.length > 1, o: q.o })));

// ---------- the guesser ----------
/** What it looks at: words, pairs of words, how it starts, how long it is, and the punctuation. */
function features(text) {
  const s = plain(text), w = wordsOf(text), f = new Map(); const add = (k, v) => v && f.set(k, (f.get(k) || 0) + v);
  new Set(w).forEach(x => add('word ' + x, 1));
  for (let i = 0; i < w.length - 1; i++) add(`pair ${w[i]} ${w[i + 1]}`, 1);
  add('length', w.length / 10);
  add('two sentences', sentences(text) >= 2 ? 1 : 0);
  add('a question', /\?/.test(s) ? 1 : 0);
  add('ends in a question', /\?$/.test(s.trim()) ? 1 : 0);
  add('!', (s.match(/!/g) || []).length);
  add('...', /\.\.\./.test(s) ? 1 : 0);
  add('CAPITALS', /\b[A-Z]{3,}\b/.test(s) ? 1 : 0);
  add('commas', (s.match(/,/g) || []).length / 3);
  add('starts with ' + w[0], 1);
  return f;
}
/** Learns from nine tenths of the questions, guesses the rest, over and over. Says how often it finds a best answer, and which ones it finds every time. */
function guesser(questions, rounds) {
  const names = [], index = new Map(); const id = k => { if (!index.has(k)) { index.set(k, names.length); names.push(k); } return index.get(k); };
  const packed = o => { const f = features(o.t); return { k: Int32Array.from([...f.keys()].map(id)), v: Float64Array.from(f.values()) }; };
  const data = questions.map(q => {
    const best = q.o.map(o => (isBest(o) ? 1 : 0)), n = best.reduce((a, b) => a + b, 0);
    return { q, best, goal: best.map(x => x / n), f: q.o.map(packed), hits: 0, tries: 0 };
  });
  const rate = 0.12, forget = 1 - 0.12 * 0.004;
  const value = (W, f) => { let s = 0; for (let i = 0; i < f.k.length; i++) s += W[f.k[i]] * f.v[i]; return s; };
  const train = list => {
    const W = new Float64Array(names.length);
    for (let pass = 0; pass < 14; pass++) for (const x of shuffled(list, 'e' + pass)) {
      const z = x.f.map(f => value(W, f)), top = Math.max(...z), p = z.map(v => Math.exp(v - top)), sum = p.reduce((a, b) => a + b, 0);
      x.f.forEach((f, i) => {
        const push = rate * (x.goal[i] - p[i] / sum);
        for (let j = 0; j < f.k.length; j++) W[f.k[j]] = W[f.k[j]] * forget + push * f.v[j];
      });
    }
    return W;
  };
  const cards = [...new Set(questions.map(q => q.id))];
  for (let r = 0; r < rounds; r++) {
    const order = shuffled(cards, 'cv' + r);
    for (let part = 0; part < 10; part++) {
      const hidden = new Set(order.filter((_, i) => i % 10 === part)), W = train(data.filter(x => !hidden.has(x.q.id)));
      for (const x of data) {
        if (!hidden.has(x.q.id)) continue;
        const z = x.f.map(f => value(W, f)); x.hits += x.best[z.indexOf(Math.max(...z))]; x.tries++;
      }
    }
  }
  const W = train(data), order = names.map((k, i) => [k, W[i]]).filter(([k]) => !k.startsWith('pair')).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const sum = key => data.reduce((a, x) => a + x[key], 0);
  return {
    score: sum('hits') / sum('tries'), wins: order.slice(0, 18), loses: order.slice(-18).reverse(),
    easy: data.filter(x => x.hits / x.tries > 0.85).map(x => x.q.id + (x.q.many ? ' ' + x.q.n : '')),
  };
}

// ---------- tricks a person could use ----------
const has = re => t => (re.test(plain(t)) ? 1 : 0), not = f => t => 1 - f(t);
/** One of these, as a whole word. */
const anyOf = (...lists) => new RegExp(`\\b(${lists.join('|')})\\b`, 'i');
const DAY = anyOf(
  "\\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|eighty|hundred|monday|tuesday|wednesday|thursday",
  "friday|saturday|sunday|tonight|tomorrow|minutes?|noon",
);
const STEP = anyOf(
  "can (you|we|i)|could you|i'll|let's|monday|tuesday|thursday|saturday|sunday|tonight|tomorrow|next (time|week)",
  "by (six|noon|the)|minutes|show me",
);
const NEEDY = anyOf(
  "scared|miss(es|ed)?|hurts?|worried|nervous|feels?|needs?|matters?|remember(s|ed)?|noticed?|believe|company|somebody",
  "one (other|more)|wants? (you to|somebody|to (feel|know)|her name|there to be|something)|not careless|knows his",
  "can't afford|gets to decide|was the only one|had no idea|get surprised|losing|lose you|letting his|replaced|talk to",
  "isn't really ready|her time|a minute|go his way",
);
const DIG = anyOf(
  "thinks you|doesn't (trust|like|think|respect|care)|likes (being|catching)|annoyed|too proud|jealous|bored|controlling",
  "attention|hates|picky|stubborn|strict|cranky|get away with|trying to|you to feel (guilty|bad)|lazy|mad that|sick of",
  "embarrassed|too set",
);
const HEATED = /\b(never|always|everybody|nobody|so so|totally|literally|every single|should('ve| have)?)\b|!/i;
const SURE = /\b(only|all|never|always|any|every|nobody|no one|anyone|everyone|must|proves?|anything|nothing|entirely|sure)\b/i;
const ACCUSES = /^(it|he|she) (assumes|leaves out|is leaving out|doesn't say|hasn't said|doesn't tell|says nothing)\b/i;
const RUDE = /\b(rude|unkind|insult\w*|jealous|grudge|threatens|frighten\w*|polite|upset|hurts)\b/i;
const CONTRAST = /(, not |isn't the same|doesn't mean|, but )/;
/** Each trick scores an answer. The answers with the highest score get picked, and ties are split. */
const TRICKS = {
  'the longest one': t => t.length,
  'the shortest one': t => -t.length,
  'has a question mark': has(/\?/),
  'has no question mark': not(has(/\?/)),
  'ends in a question': has(/\?$/),
  'has no "!"': not(has(/!/)),
  'two or more sentences': t => (sentences(t) >= 2 ? 1 : 0),
  'only one sentence': t => (sentences(t) < 2 ? 1 : 0),
  'two sentences and calm': t => (sentences(t) >= 2 ? 1 : 0) - has(/!|\.\.\.|\b[A-Z]{3,}\b/)(t),
  'fewest commas': t => -(t.match(/,/g) || []).length,
  'has a number, a day or a time': has(DAY),
  'has a next step': t => has(STEP)(t) + (sentences(t) >= 2 ? 1 : 0),
  'the calm, factual one': not(has(HEATED)),
};
const MORE = {
  under: {
    'the kindest reading': t => has(NEEDY)(t) - has(DIG)(t),
    'the least kind one': t => has(DIG)(t) - has(NEEDY)(t),
    'never a dig': not(has(anyOf("thinks|doesn't|likes|hates|annoyed|proud|jealous|bored|controlling|trying to|picky|strict|lazy"))),
  },
  reframe: { '"I can", "I\'ll" or "ask"': has(/\b(i can|i'll|ask|i need to|i still|can (just )?(ask|call|tell|move))\b/i) },
  minds: { 'skips only, all, never, sure': not(has(SURE)), 'skips "because"': not(has(/\bbecause\b/i)) },
  reading: { 'skips only, all, never, sure': not(has(SURE)) },
  tools: { 'skips only, all, never, sure': not(has(SURE)) },
  argument: { 'a contrast ("this, not that")': has(CONTRAST), 'skips "it assumes" and manners': t => 1 - Math.max(has(ACCUSES)(t), has(RUDE)(t)) },
};
/** The reader who knows all the habits of Argument Doctor: skips "it assumes" and manners, takes a contrast, or else the shortest one left. */
function lazyReader(o) {
  let left = o.filter(x => !ACCUSES.test(x.t) && !RUDE.test(x.t)); if (!left.length) left = o;
  const contrasts = left.filter(x => CONTRAST.test(x.t)); if (contrasts.length) return contrasts;
  const shortest = Math.min(...left.map(x => x.t.length)); return left.filter(x => x.t.length === shortest);
}
/** How often each trick lands on a best answer, the best trick first. */
function trickScores(name, questions) {
  const highest = f => o => { const v = o.map(x => f(x.t)), m = Math.max(...v); return o.filter((_, i) => v[i] === m); };
  const pickers = Object.entries({ ...TRICKS, ...MORE[name] }).map(([label, f]) => [label, highest(f)]);
  pickers.push(['one of the two middle lengths', o => o.slice().sort((a, b) => a.t.length - b.t.length).slice(1, 3)]);
  if (name === 'argument') pickers.push(['all the habits together', lazyReader]);
  if (name === 'exact') {
    const seen = {}; questions.forEach(q => q.o.forEach(o => (seen[o.t] = (seen[o.t] || 0) + 1)));
    const rightElsewhere = (word, o) => questions.some(q => q.o !== o && q.o.some(y => isBest(y) && y.t === word));
    pickers.push(['crossing out words that were right before', o => { const left = o.filter(x => !rightElsewhere(x.t, o)); return left.length ? left : o; }]);
    pickers.push(['the word that comes up least', o => { const m = Math.min(...o.map(x => seen[x.t])); return o.filter(x => seen[x.t] === m); }]);
  }
  const score = picker => questions.reduce((a, q) => { const p = picker(q.o); return a + p.filter(isBest).length / p.length; }, 0) / questions.length;
  return pickers.map(([label, picker]) => [label, score(picker)]).sort((a, b) => b[1] - a[1]);
}
const SHAPES = {
  'has a "!"': has(/!/), 'has a "?"': has(/\?/), 'has "..."': has(/\.\.\./),
  'is one sentence': t => sentences(t) < 2, 'is two sentences': t => sentences(t) === 2, 'is three or more': t => sentences(t) > 2,
};
/** Openings, single words and shapes that are (almost) never or nearly always right. */
function lopsided(questions) {
  const count = new Map(); const add = (k, ok) => { const c = count.get(k) || [0, 0]; c[0]++; if (ok) c[1]++; count.set(k, c); };
  for (const o of questions.flatMap(q => q.o)) {
    const w = wordsOf(o.t), ok = isBest(o);
    add(`starts with "${w[0]}"`, ok); if (w.length > 1) add(`starts with "${w[0]} ${w[1]}"`, ok);
    new Set(w).forEach(x => add(`has the word "${x}"`, ok));
    for (const [k, f] of Object.entries(SHAPES)) if (f(o.t)) add(k, ok);
  }
  const base = questions.reduce((a, q) => a + q.o.filter(isBest).length / q.o.length, 0) / questions.length;
  return [...count].filter(([, [n]]) => n >= OFTEN).map(([k, [n, right]]) => ({ k, n, right, share: right / n }))
    .filter(x => (x.share < RARELY && chance(x.n, base, 0, x.right) < LUCK) || (x.share > ALWAYS && chance(x.n, base, x.right, x.n) < LUCK)).sort((a, b) => b.n - a.n);
}
/** How likely it is to be right between `from` and `to` times out of n, if each time is luck. */
function chance(n, p, from, to) {
  let term = Math.pow(1 - p, n), sum = from === 0 ? term : 0;
  for (let k = 1; k <= to; k++) { term *= ((n - k + 1) / k) * (p / (1 - p)); if (k >= from) sum += term; }
  return sum;
}

// ---------- packs with their own giveaways ----------
/** Exact Word: once a word has been right, you can cross it out, unless common words are right more than once. */
function exactWords(items, fail) {
  const offered = {}, right = {}; items.forEach(c => c.q[0].o.forEach(o => { offered[o.t] = (offered[o.t] || 0) + 1; if (o.ok) right[o.t] = (right[o.t] || 0) + 1; }));
  const once = Object.entries(offered).filter(([w, n]) => n >= 8 && (right[w] || 0) < 2).map(([w, n]) => `${w} (offered ${n} times, right ${right[w] || 0})`);
  if (once.length) fail(`common words that are right less than twice: ${once.join(', ')}`);
}
const COMPARES = /\b(than|before|closer|after|as (big|long|many|much|old|far|tall) as)\b/i;
const COUNTS = /\d|\b(two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|forty|hundred|half|percent)\b/i;
const SWEEPING = /\b(only|every|all|always|never|no|none|exactly|most|everyone|entirely|nothing|completely|mainly|mostly|ever)\b/i;
/** Confidence: true or false, so luck is half. Nothing about the wording or the level should tell you which. */
function confidence(items, fail, note) {
  const share = (list, what, low, high) => {
    const t = list.filter(x => x.t).length / list.length; note(`${what}: ${percent(t)} of ${list.length} are true`);
    if (t < low || t > high) fail(`${what}: ${percent(t)} are true, want ${percent(low)} to ${percent(high)}`);
  };
  share(items, 'all of them', 0.45, 0.55);
  for (let lv = 1; lv <= 5; lv++) share(items.filter(x => x.lv === lv), `level ${lv}`, 0.4, 0.6);
  share(items.filter(x => COMPARES.test(x.s)), 'comparisons', 0.4, 0.6);
  share(items.filter(x => COUNTS.test(x.s)), 'the ones with a number', 0.38, 0.62);
  share(items.filter(x => SWEEPING.test(x.s)), 'the ones with only, every, never...', 0.3, 0.6);
  const size = x => wordsOf(x.s).length, middle = items.map(size).sort((a, b) => a - b)[items.length >> 1];
  const long = items.filter(x => (size(x) > middle) === x.t).length / items.length; note(`"long ones are true" is right ${percent(long)} of the time`);
  if (long > 0.58 || long < 0.42) fail(`the length gives it away: "long ones are true" is right ${percent(long)} of the time`);
  const wording = truthGuesser(items); note(`a guesser that only knows the wording gets ${percent(wording)}`);
  if (wording > 0.62) fail(`the wording gives it away: a guesser gets ${percent(wording)}`);
}
/** A guesser for single sentences: it counts which words turn up in true ones and in false ones, always leaving out the one it's guessing. */
function truthGuesser(items) {
  const parts = items.map(x => { const w = wordsOf(x.s); return new Set([...w, ...w.slice(1).map((y, i) => `${w[i]} ${y}`)]); });
  const seen = { true: new Map(), false: new Map() }, size = { true: 0, false: 0 };
  items.forEach((x, i) => { size[x.t]++; parts[i].forEach(p => seen[x.t].set(p, (seen[x.t].get(p) || 0) + 1)); });
  let hits = 0;
  items.forEach((x, i) => {
    const T = size.true - (x.t ? 1 : 0), F = size.false - (x.t ? 0 : 1); let s = Math.log(T / F);
    for (const p of parts[i]) {
      const a = (seen.true.get(p) || 0) - (x.t ? 1 : 0), b = (seen.false.get(p) || 0) - (x.t ? 0 : 1);
      if (a + b) s += Math.log((a + 0.5) / (T + 1) / ((b + 0.5) / (F + 1)));
    }
    if (s > 0 === x.t) hits++;
  });
  return hits / items.length;
}

// ---------- one pack ----------
function check(name) {
  const file = path.join(dir, name + '.txt'); if (!fs.existsSync(file)) { console.log(`MISSING ${name}`); return false; }
  const { items, errors, warnings } = parsePack(name, fs.readFileSync(file, 'utf8')), info = [];
  const fail = e => errors.push(e), note = e => info.push(e);
  if (PACKS[name].kind === 'cards' && items.length) {
    const questions = questionsOf(items), limit = LIMIT[name], tricks = trickScores(name, questions), [trick, score] = tricks[0];
    const g = guesser(questions, questions.length > 180 ? 6 : 12);
    const luck = questions.reduce((a, q) => a + q.o.filter(isBest).length / q.o.length, 0) / questions.length;
    note(`guessing from the answers alone: ${percent(g.score)} right (luck ${percent(luck)}, limit ${limit.guesser}%). Best trick: "${trick}", ${percent(score)} (limit ${limit.trick}%)`);
    if (g.score * 100 >= limit.guesser) fail(`the answers give it away: a guesser that never sees the situation gets ${percent(g.score)}, limit ${limit.guesser}%`);
    tricks.filter(([, s]) => s * 100 >= limit.trick).forEach(([k, s]) => fail(`the trick "${k}" gets ${percent(s)}, limit ${limit.trick}%`));
    lopsided(questions).forEach(x => fail(`an answer that ${x.k} is right ${x.right} of ${x.n} times`));
    if (name === 'exact') exactWords(items, fail);
    if (why) {
      note('all the tricks: ' + tricks.map(([k, s]) => `${k} ${percent(s)}`).join(', '));
      note('words that win: ' + g.wins.join(', '));
      note('words that lose: ' + g.loses.join(', '));
      note(`guessed nearly every time (${g.easy.length}): ${g.easy.join(', ')}`);
    }
  }
  if (name === 'confidence') confidence(items, fail, note);
  const per = [1, 2, 3, 4, 5].map(lv => items.filter(x => x.lv === lv).length).join(' / '), set = items.filter(x => x.test).length;
  console.log(`${errors.length ? 'FAIL' : 'ok  '} ${name}: ${items.length} items, by level ${per}${set ? `, ${set} only for the test` : ''}`);
  info.forEach(e => console.log('        ' + e));
  errors.slice(0, 40).forEach(e => console.log('   ERROR ' + e)); if (errors.length > 40) console.log(`   ... and ${errors.length - 40} more`);
  warnings.slice(0, 15).forEach(e => console.log('   warn  ' + e));
  return !errors.length;
}

// One pack runs here. Several run side by side, each in its own process, and report in order.
if (want.length === 1) process.exit(check(want[0]) ? 0 : 1);
const one = name => new Promise(done => {
  let out = ''; const p = spawn(process.execPath, [here, name, ...(why ? ['--why'] : [])]);
  p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (out += d)); p.on('close', code => done({ out, code }));
});
const results = await Promise.all((want.length ? want : Object.keys(PACKS)).map(one));
results.forEach(r => process.stdout.write(r.out));
process.exit(results.some(r => r.code) ? 1 : 0);
