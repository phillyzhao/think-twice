// Parser + validator for drill content packs (content/packs/*.txt). See docs/07-pack-format.md
//
// min:   with fewer items than this, somebody who does two extra drills a day runs out within ninety days
// notes: every answer that isn't the best one needs its own note
// test:  how many items are set aside for the baseline test ("| test" in the header). The drills never deal those
// back:  how many of a card's questions, the last ones, are kept for when the card comes back
export const PACKS = {
  reading:   { kind: 'cards', min: 55, options: 4, title: true, minWords: 190, maxWords: 360, qs: [4, 5], fixed: true },
  tools:     { kind: 'cards', min: 52, options: 4, title: true, minWords: 70, maxWords: 170, qs: [5, 5], back: 2, fixed: true },
  argument:  { kind: 'cards', min: 130, options: 4, minWords: 15, maxWords: 90, qs: [1, 1], fixed: true },
  exact:     { kind: 'cards', min: 118, options: 4, minWords: 20, maxWords: 75, qs: [1, 1], fixed: true },
  under:     { kind: 'cards', min: 146, options: 4, minWords: 12, maxWords: 70, qs: [1, 1], fixed: true, notes: true, test: 36 },
  minds:     { kind: 'cards', min: 82, options: 4, minWords: 25, maxWords: 130, qs: [1, 2], fixed: true },
  cues:      { kind: 'cards', min: 180, options: 4, minWords: 8, maxWords: 60, qs: [1, 1], scored: true, notes: true, test: 40 },
  better:    { kind: 'cards', min: 108, options: 4, minWords: 10, maxWords: 60, qs: [1, 1], scored: true, notes: true },
  reframe:   { kind: 'cards', min: 108, options: 4, minWords: 12, maxWords: 70, qs: [1, 1], scored: true, notes: true },
  vocab:     { kind: 'lines', min: 260, cols: 5 },
  confidence:{ kind: 'lines', min: 330, cols: 4 },
};
const HEART = ['notice','empathy','calm','candor','limits','repair','perspective','courage'];
const words = s => (s.match(/\S+/g) || []).length;

/** Rules for every sentence the player can read, whatever pack it's in. Each one gives a complaint, or nothing. */
const HOUSE = [
  [/[\u2013\u2014]/, 'long dash'],
  [/[\u2018\u2019\u201c\u201d]/, 'curly quote (the game makes them itself)'],
  [/\byour (ex-|new |first )?(husband|wife|boyfriend|girlfriend)\b/i, 'gives the player\'s partner a gender. Write "your partner"'],
  [/\byou(?:'re| are) (?:a|the) (?:\w+ )?(?:mom|dad|mother|father|stepmom|stepdad)\b|You're thinking: "[^"]*\bI'm (?:a|the) (?:\w+ )?(?:mom|dad|mother|father)\b/i, 'decides that the player is a mom or a dad'],
  [/\bI hear you\b|\byour feelings are valid\b|\bthat must be (so )?hard\b/i, 'counselor talk'],
];
const complaints = text => HOUSE.filter(([re]) => re.test(text)).map(([, what]) => what);

export function parsePack(name, src) {
  const def = PACKS[name]; const errors = [], warnings = [], items = []; const ids = new Set();
  const lines = src.replace(/\r/g, '').split('\n');
  if (def.kind === 'lines') {
    lines.forEach((L, i) => { L = L.trim(); if (!L || L.startsWith('//')) return; const c = L.split('|').map(s => s.trim()); const E = e => errors.push(`line ${i + 1}: ${e}`);
      if (c.length !== def.cols || c.some(x => !x)) return E(`wants ${def.cols} columns, has ${c.length}: ${L.slice(0, 50)}`);
      complaints(L).forEach(E);
      if (name === 'vocab') { const [w, pos, lv, mean, ex] = c; if (ids.has(w)) E(`duplicate "${w}"`); ids.add(w); if (!['n','v','adj','adv'].includes(pos)) E(`bad part of speech "${pos}"`); if (!/^[1-5]$/.test(lv)) E('level 1 to 5'); const stem = w.toLowerCase().slice(0, Math.max(4, w.length - 3)); if (!ex.toLowerCase().includes(stem)) E(`sentence does not use "${w}"`); if (mean.toLowerCase().includes(stem)) E(`meaning of "${w}" contains the word`); if (words(mean) > 12) warnings.push(`line ${i + 1}: meaning is long`); items.push({ w, pos, lv: +lv, mean, ex }); }
      else { const [tf, lv, st, ex] = c; if (!['T','F'].includes(tf)) E('starts with T or F'); if (!/^[1-5]$/.test(lv)) E('level 1 to 5'); if (ids.has(st)) E('duplicate'); ids.add(st); items.push({ t: tf === 'T', lv: +lv, s: st, ex }); } });
    // the game remembers a statement by its first 40 characters
    if (name === 'confidence') for (const x of items) if (items.some(y => y !== x && y.s.slice(0, 40) === x.s.slice(0, 40))) errors.push(`two statements start with the same 40 characters: "${x.s.slice(0, 40)}"`);
  } else {
    parseCards(name, def, lines, { errors, warnings, items, ids });
  }
  if (items.length < def.min) errors.push(`${items.length} items, want at least ${def.min}`);
  const set = items.filter(x => x.test).length;
  if (def.test && set < def.test) errors.push(`${set} items are marked "| test", want at least ${def.test}`);
  if (def.test) for (let lv = 1; lv <= 5; lv++) if (items.filter(x => x.test && x.lv === lv).length < 4) errors.push(`level ${lv} has fewer than 4 items marked "| test"`);
  if (!def.test && set) errors.push(`${set} items are marked "| test", but the baseline test doesn't use this pack`);
  return { items, errors, warnings };
}

/**
 * == id | level | tag | Title | test     Title only in packs that have titles. "test" only for items the baseline test keeps to itself
 * > Text
 * ? Question
 * * Answer !      or, in scored packs:   * Answer [0] to [3]
 *   # What that answer would do          two spaces in front: it belongs to the answer above it
 * # Explanation                          no spaces: it belongs to the question
 */
function parseCards(name, def, lines, { errors, warnings, items, ids }) {
  let card = null, question = null, longest = 0, total = 0;
  const best = o => (def.scored ? o.s === 3 : !!o.ok);

  const closeQuestion = () => {
    if (!question) return;
    const { o: answers } = question; const E = e => errors.push(`${card.id}: ${e}`);
    if (answers.length !== def.options) E(`wants ${def.options} options, has ${answers.length}`);
    if (!question.x) E('question needs a "#" explanation');
    if (def.scored) {
      const scores = answers.map(o => o.s);
      if (scores.some(s => s === undefined)) E('every option needs a [0] to [3]');
      if (Math.max(...scores) < 3) E('needs a [3]');
      if (Math.min(...scores) > 1) E('needs a [0] or [1]');
    } else if (answers.filter(o => o.ok).length !== 1) E('needs exactly one "!" answer');
    if (new Set(answers.map(o => o.t.toLowerCase())).size !== answers.length) E('two options are the same');
    for (const o of answers) {
      if (def.notes && !best(o) && !o.x) E(`"${o.t.slice(0, 40)}" needs its own note (a line under it that starts with two spaces and a #)`);
      if (o.x && words(o.x) > 34) E(`the note under "${o.t.slice(0, 30)}" is ${words(o.x)} words. One short line, please`);
    }
    for (const text of [question.q, question.x || '', ...answers.flatMap(o => [o.t, o.x || ''])]) complaints(text).forEach(c => E(`${c}: ${text.slice(0, 60)}`));
    const lengths = answers.map(o => o.t.length), top = Math.max(...lengths);
    if (lengths.filter(l => l === top).length === 1 && best(answers[lengths.indexOf(top)])) longest++;
    total++; question = null;
  };

  const closeCard = () => {
    closeQuestion(); if (!card) return;
    const E = e => errors.push(`${card.id}: ${e}`); const text = card.text.join(' '), n = words(text);
    if (n < def.minWords || n > def.maxWords) E(`text is ${n} words, wants ${def.minWords} to ${def.maxWords}`);
    if (card.q.length < def.qs[0] || card.q.length > def.qs[1]) E(`wants ${[...new Set(def.qs)].join(' to ')} questions, has ${card.q.length}`);
    if (def.scored && !HEART.includes(card.tag)) E(`tag must be a heart skill, is "${card.tag}"`);
    complaints(text).forEach(E); items.push(card); card = null;
  };

  const header = (line, E) => {
    const c = line.slice(2).split('|').map(s => s.trim()); const test = c.length > 3 && c[c.length - 1] === 'test'; if (test) c.pop();
    const want = def.title ? 4 : 3;
    if (c.length !== want) E(`header wants: == id | level | tag${def.title ? ' | Title' : ''}, and "| test" at the end if only the test uses it`);
    if (ids.has(c[0])) E(`duplicate id ${c[0]}`); ids.add(c[0]);
    if (!/^[1-5]$/.test(c[1])) E('level 1 to 5');
    card = { id: c[0], lv: +c[1], tag: c[2], title: c[3], text: [], q: [] }; if (test) card.test = true;
  };

  const answer = (line, E) => {
    let t = line.slice(1).trim(); const o = {};
    if (def.scored) {
      const m = t.match(/^(.*?)\s*\[([0-3])\]$/); if (!m) return E('option needs [0] to [3] at the end');
      o.t = m[1]; o.s = +m[2];
    } else { if (/\s!$/.test(t)) { o.ok = true; t = t.slice(0, -1).trim(); } o.t = t; }
    question.o.push(o);
  };

  lines.forEach((raw, i) => {
    const line = raw.trim(); if (!line || line.startsWith('//')) return;
    const E = e => errors.push(`line ${i + 1}: ${e}`);
    if (line.startsWith('==')) { closeCard(); return header(line, E); }
    if (!card) return E('content before the first "=="');
    const rest = line.slice(1).trim();
    if (line[0] === '>') { closeQuestion(); card.text.push(rest); return; }
    if (line[0] === '?') { closeQuestion(); question = { q: rest, o: [] }; card.q.push(question); return; }
    if (line[0] === '*') return question ? answer(line, E) : E('"*" without "?"');
    if (line[0] === '#') {
      if (!question) return E('"#" without "?"');
      const last = question.o[question.o.length - 1], own = /^\s/.test(raw);
      if (own && !last) return E('a note without an answer above it');
      if (own && question.x) return E('a note for an answer has to come right after that answer');
      const target = own ? last : question; target.x = (target.x ? target.x + ' ' : '') + rest; return;
    }
    E(`cannot read "${line.slice(0, 50)}"`);
  });
  closeCard();
  if (total > 8 && longest / total > 0.38) errors.push(`the right answer is the longest option in ${longest}/${total} questions; get it under 38%`);
  if (def.notes) noteVariety(items, warnings);
}

/** Notes that all start the same way read like a machine wrote them. */
function noteVariety(items, warnings) {
  const notes = items.flatMap(c => c.q.flatMap(q => q.o.map(o => o.x).filter(Boolean))); if (notes.length < 40) return;
  const count = {}, seen = new Set();
  for (const n of notes) {
    if (seen.has(n)) warnings.push(`the same note twice: "${n.slice(0, 50)}"`); seen.add(n);
    const start = n.toLowerCase().split(/\s+/).slice(0, 2).join(' '); count[start] = (count[start] || 0) + 1;
  }
  for (const [start, n] of Object.entries(count)) if (n / notes.length > 0.05) warnings.push(`${n} of ${notes.length} notes start with "${start}"`);
}
