// node scripts/facts.mjs              checks everything people say about themselves and each other. Prints every clash, and stops with an error if there is one
// node scripts/facts.mjs dev          everything we know about Dev, and which simulation says so
// node scripts/facts.mjs the-loan     the facts in one simulation
// node scripts/facts.mjs --lives      every simulation that isn't in the main life, and what it says up front
//
// The same people come back in 196 simulations, and they have to add up. docs/12-one-life.md says how. The facts are in content/facts.tsv, one per line:
//   person | what about them | what's true | simulation | life | words
// The words have to be in that simulation, word for word. So when somebody changes "Dad's 72" over there, this notices.
// Life is "main", "other" (the simulation has a "whatif:" line, so the player knows it's different this time) or "someone else" (you play another person,
// but it's still the same world). To compare two facts, write them the same way: same person, same thing, same words.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const scenes = path.join(root, 'content/scenes');
const DOC = '12-one-life'; // docs/12-one-life.md counts as a simulation in the table. It says what the main life is
const LIVES = ['main', 'other', 'someone else'];

/** True in every life, whatever the "whatif:" line says: who somebody is to you, where they're from, what happened long before. */
const ALWAYS = new Set(['who he is', 'who she is', 'first name', 'from', 'parents', 'to Mom', 'brother', 'sister', 'mother-in-law', 'was', 'worked', 'taught you', 'religion',
  'came here', 'when she was nine', 'known you since', 'known you for', 'to you as family', 'birthday']);

/** Simulations in another life that the main life may still remember, and why that's fine. */
const SHARED = { 'nobody-came': "it's the main life, just last May" };

/** Long words that don't give anything away in an "In this one" line. */
const COMMON = new Set(`there their you're you've they're that's who's dad's mom's remy's dot's cal's year years month months week weeks things people haven't hasn't
  nobody somebody other after before about since having got just while three seven eight eleven`.split(/\s+/));

// ---------- reading ----------

/** Curly or straight quotes, one space or two, big or small letters: none of that matters when we look for the words. */
const plain = text => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

const header = (text, key) => text.split(/^---\s*$/m)[0].match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1].trim() || '';

function readScene(file) {
  const text = fs.readFileSync(path.join(scenes, file), 'utf8');
  const beats = text.split(/^---\s*$/m).slice(1).join('\n').split(/^== /m).slice(1);
  const whatif = header(text, 'whatif'), playing = header(text, 'playing');
  return {
    id: file.slice(0, -4), whatif, playing, beats, story: header(text, 'story').split('|')[0].trim(), part: +header(text, 'story').split('|')[1] || 0,
    life: whatif ? 'other' : playing ? 'someone else' : 'main',
    opening: ['set', 'logline', 'before', 'goal'].map(key => header(text, key)).join(' ') + ' ' + (beats[0] || ''),
    words: plain(text.replace(/^whatif:.*$/m, '')), // the "In this one" line can't be its own proof
    lines: text.split('\n'),
    remembers: [...new Set([...text.matchAll(/\{([^{}]*)\}/g)].flatMap(m => m[1].split('&')).map(c => c.trim().replace(/^!/, ''))
      .map(c => c.match(/^(?:did|good|poor)_([a-z0-9_]+)$/)?.[1] || c.match(/^([a-z0-9_]+):[a-z0-9_]+$/)?.[1]).filter(Boolean))].map(id => id.replace(/_/g, '-')),
  };
}

/** The line in a simulation that comes closest to these words: that's probably what somebody changed. */
function closest(lines, words) {
  const want = plain(words).match(/[a-z0-9$'-]{2,}/g) || [];
  const [score, at] = lines.map((line, i) => { const has = new Set(plain(line).match(/[a-z0-9$'-]{2,}/g)); return [want.filter(w => has.has(w)).length / (want.length || 1), i]; })
    .reduce((best, next) => (next[0] > best[0] ? next : best), [0, -1]);
  return score >= 0.5 ? `\n      closest is line ${at + 1}: ${lines[at].trim().slice(0, 160)}` : '';
}

function readTable(file) {
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).map((line, i) => ({ line, at: i + 1 }))
    .filter(({ line }) => line.trim() && !line.startsWith('#') && !line.startsWith('person\t'))
    .map(({ line, at }) => {
      const [person, about, value, scene, life, words] = line.split('\t').map(cell => cell.trim());
      return { person, about, value, scene, life, words, at };
    });
}

const all = Object.fromEntries(fs.readdirSync(scenes).filter(f => f.endsWith('.txt') && f[0] !== '.').map(readScene).map(s => [s.id, s]));
const page = fs.readFileSync(path.join(root, `docs/${DOC}.md`), 'utf8');
const doc = plain(page.replace(/\*\*/g, ''));
const facts = readTable(path.join(root, 'content/facts.tsv'));

const group = (rows, key) => rows.reduce((map, row) => map.set(key(row), [...(map.get(key(row)) || []), row]), new Map());
const values = rows => [...group(rows, row => row.value)];
const where = rows => [...new Set(rows.map(row => row.scene === DOC ? 'docs/12' : row.scene))].join(', ');

// ---------- showing ----------

const ask = process.argv.slice(2).filter(a => a[0] !== '-').join(' ');
if (process.argv.includes('--lives')) showLives();
else if (ask && all[ask]) showScene(all[ask]);
else if (ask) showPerson(ask);
else check();

function showPerson(name) {
  const rows = facts.filter(row => plain(row.person) === plain(name) || plain(row.person).startsWith(plain(name) + ' ('));
  if (!rows.length) {
    const near = [...new Set(facts.map(row => row.person))].filter(p => plain(p).includes(plain(name)));
    console.log(`Nobody called "${name}" in content/facts.tsv.${near.length ? ' Did you mean ' + near.join(', ') + '?' : ''}`);
    process.exit(1);
  }
  for (const [person, about] of group(rows, row => row.person)) {
    console.log(`\n${person}`);
    for (const [title, some] of [['in the main life', about.filter(row => row.life !== 'other')], ['in other lives', about.filter(row => row.life === 'other')]]) {
      if (!some.length) continue;
      console.log(`  ${title}`);
      for (const [thing, same] of group(some, row => row.about)) for (const [value, from] of values(same)) console.log(`    ${(thing + ':').padEnd(24)} ${value}   (${where(from)})`);
    }
  }
}

function showScene(scene) {
  console.log(`\n${scene.id}: ${scene.whatif || (scene.playing ? `the main life, and you're ${scene.playing.replace(/\(.*/, '')}` : 'the main life')}`);
  for (const row of facts.filter(r => r.scene === scene.id)) console.log(`  ${row.person} | ${row.about}: ${row.value}   "${row.words}"`);
}

function showLives() {
  for (const scene of Object.values(all).filter(s => s.whatif)) console.log(`${scene.id.padEnd(28)} ${scene.whatif}`);
}

// ---------- checking ----------

function check() {
  const problems = [], notes = [];
  const problem = (title, text) => problems.push({ title, text });

  // 1. the table itself: every line is about a simulation that exists, and that simulation still says it
  for (const row of facts) {
    const at = `line ${row.at}: ${row.person} | ${row.about} | ${row.value}`;
    if (!row.words) { problem('Lines that need six columns', at); continue; }
    if (row.scene === DOC) { if (!doc.includes(plain(row.words))) problem('Not in the script anymore', `${at}\n      docs/${DOC}.md doesn't say "${row.words}"`); continue; }
    const scene = all[row.scene];
    if (!scene) { problem('Simulations that don\'t exist', `${at}: ${row.scene}`); continue; }
    if (!LIVES.includes(row.life) || row.life !== scene.life) problem('The wrong life', `${at}: ${row.scene} is "${scene.life}", and the table says "${row.life}"`);
    if (!scene.words.includes(plain(row.words))) problem('Not in the script anymore', `${at}\n      ${row.scene} doesn't say "${row.words}"${closest(scene.lines, row.words)}`);
  }
  for (const scene of Object.values(all)) if (!facts.some(row => row.scene === scene.id)) problem('Simulations nobody wrote a line about', scene.id);

  // 2. the main life: one person, one thing, one answer
  const thing = row => `${row.person} | ${row.about}`;
  const main = facts.filter(row => row.life !== 'other');
  const clash = (title, name, rows) => problem(title, `${name}\n${values(rows).map(([value, from]) => `      ${value}   (${where(from)})`).join('\n')}`);
  for (const [name, rows] of group(main, thing)) if (values(rows).length > 1) clash('Clashes in the main life', name, rows);

  // 3. a story in another life still has to fit together
  const inStory = facts.filter(row => row.life === 'other' && all[row.scene]?.story && row.about !== 'in this one');
  for (const [name, rows] of group(inStory, row => `${all[row.scene].story}: ${thing(row)}`)) if (values(rows).length > 1) clash('Clashes inside a story', name, rows);

  // 4. some things are true in every life
  for (const [name, rows] of group(facts.filter(row => ALWAYS.has(row.about)), thing)) {
    if (values(rows).length > 1 && values(rows.filter(row => row.life !== 'other')).length < 2) clash('Different in another life, and it shouldn\'t be', name, rows);
  }

  // 5. "In this one, ...": it's short, it's true, and it doesn't give away the ending
  for (const scene of Object.values(all).filter(s => s.whatif)) {
    if (!/^In this one, [^.!?]+\.$/.test(scene.whatif) || scene.whatif.length > 90) problem('"In this one" lines that are too long or start another way', `${scene.id}: ${scene.whatif}`);
    if (!facts.some(row => row.scene === scene.id && row.about === 'in this one')) {
      problem('"In this one" lines nothing backs up', `${scene.id}: ${scene.whatif}\n      Add a line to the table with "in this one" and the words in the simulation that prove it. If there aren't any, it isn't true.`);
    }
    const ends = beat => /^(END|LATER)\b|\bEND /m.test(beat);
    const early = plain(scene.opening + ' ' + scene.beats.filter(beat => !ends(beat)).join(' ')), late = plain(scene.beats.filter(ends).join(' '));
    const spoils = (plain(scene.whatif).match(/[a-z']{5,}/g) || []).filter(word => !COMMON.has(word) && !early.includes(word.slice(0, 5)) && late.includes(word));
    if (spoils.length) problem('"In this one" lines that give away the ending', `${scene.id}: ${scene.whatif}\n      "${spoils.join('", "')}" only comes up at the end`);
  }

  // 6. the main life can't remember something that only happened in another one
  for (const scene of Object.values(all).filter(s => s.life !== 'other')) {
    for (const id of scene.remembers) if (all[id]?.whatif && !SHARED[id]) problem('The main life remembers something from another life', `${scene.id} brings up ${id} ("${all[id].whatif}")`);
  }

  // 7. docs/12 says the same thing as the simulations: every "In this one" line, and the parts of every story in order
  const rows = page.split('\n').filter(line => line.startsWith('| ')).map(line => line.split('|').slice(1, -1).map(cell => cell.trim()));
  const named = cell => [...cell.matchAll(/`([a-z0-9-]+)`/g)].map(m => m[1]);
  for (const scene of Object.values(all).filter(s => s.whatif)) {
    const row = rows.find(cells => named(cells[0]).includes(scene.id));
    if (!row || plain(row[1]) !== plain(scene.whatif)) problem(`docs/${DOC}.md says something else`, `${scene.id}: ${row ? `"${row[1]}" there, and` : 'not in the table there, and'} "${scene.whatif}" in the simulation`);
  }
  for (const [name, parts] of group(Object.values(all).filter(s => s.story), s => s.story)) {
    const here = parts.sort((a, b) => a.part - b.part).map(s => s.id).join(' '), there = named(rows.find(cells => cells[0] === name)?.[1] || '').join(' ');
    if (here !== there) problem(`docs/${DOC}.md says something else`, `the story ${name}: "${there}" there, and "${here}" in the simulations`);
  }

  // 8. two people with the same first name: not wrong, but somebody will ask
  const first = person => person.replace(/^(Mr|Mrs|Ms|Dr|Aunt|Uncle)\.? /, '').split(/[ (]/)[0];
  const people = group(facts.filter(row => /^[A-Z]/.test(row.person) && ['who he is', 'who she is', 'who it is'].includes(row.about)), row => first(row.person));
  for (const [name, rows] of people) {
    const who = [...new Set(rows.map(row => row.person))];
    if (who.length > 1) notes.push(`${name}: ${who.map(p => `${p} (${where(rows.filter(row => row.person === p))})`).join(', ')}`);
  }

  for (const [title, list] of group(problems, p => p.title)) console.log(`\n${title}: ${list.length}\n${list.map(p => '  ' + p.text).join('\n')}`);
  if (notes.length) console.log(`\nTwo people with the same name (only a note): ${notes.length}\n${notes.map(n => '  ' + n).join('\n')}`);
  const covered = new Set(facts.map(row => row.scene).filter(id => all[id])).size;
  console.log(`\n${facts.length} facts about ${new Set(facts.map(row => row.person)).size} people and things, from ${covered} of ${Object.keys(all).length} simulations: `
    + (problems.length ? `${problems.length} to fix` : 'no clash in the main life, and every other life says so up front'));
  process.exit(problems.length ? 1 : 0);
}
