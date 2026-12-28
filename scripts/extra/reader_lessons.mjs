// node scripts/extra/reader_lessons.mjs draw             collects choices for the reader's lessons in reader-lesson-choices.json: only from simulations of the tune half, never a choice that's in the test
// node scripts/extra/reader_lessons.mjs show <from> <to>   prints them with their options, so somebody can write typed answers for them in reader-lessons.txt
// node scripts/extra/reader_lessons.mjs more <folder>      adds choices from another copy of the scripts that aren't in there yet
// node scripts/extra/reader_lessons.mjs blind <from> <to>  prints them WITHOUT options. Answers written that way are harder, and closer to what real players type
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseScene } from '../scene-format.mjs'; import { playThrough, seeded, fill } from './reader_blind.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..'), OUT = path.join(here, 'reader-lesson-choices.json');
const key = c => c.prompt + '|' + c.opts.map(o => o.t).join('|');

function draw() {
  if (fs.existsSync(OUT)) return console.log('reader-lesson-choices.json is already there');
  const T = JSON.parse(fs.readFileSync(path.join(here, 'reader-test.json'), 'utf8')), closed = new Set(T.filter(x => x.half === 'final').map(x => x.scene)), tested = new Set(T.map(x => x.scene + '/' + x.at)), out = [], dir = path.join(root, 'content/scenes');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f[0] !== '.').sort()) {
    const id = f.slice(0, -4); if (closed.has(id)) continue; const { scene: sc } = parseScene(fs.readFileSync(path.join(dir, f), 'utf8'), f), rnd = seeded(77), seen = new Map();
    for (let i = 0; i < 80; i++) for (const c of playThrough(sc, rnd)) if (!tested.has(id + '/' + c.at) && !seen.has(c.at)) seen.set(c.at, c);
    for (const c of seen.values()) out.push({ n: out.length + 1, scene: id, title: sc.title, role: sc.role, before: fill(sc.before || sc.logline), at: c.at, log: c.log.slice(-6), prompt: c.prompt, to: c.to, opts: c.opts.map(({ back, ...o }) => ({ ...o, back: (back[0] || '').slice(0, 120) })) });
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.log(out.length, 'choices from', new Set(out.map(x => x.scene)).size, 'simulations');
}
function more(dir) {
  const T = JSON.parse(fs.readFileSync(path.join(here, 'reader-test.json'), 'utf8')), closed = new Set(T.filter(x => x.half === 'final').map(x => x.scene)), out = JSON.parse(fs.readFileSync(OUT, 'utf8')), had = new Set([...out, ...T].map(x => x.prompt)), known = new Set([...out, ...T].flatMap(x => x.opts.map(o => o.t))), was = out.length;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f[0] !== '.').sort()) {
    const id = f.slice(0, -4); if (closed.has(id)) continue; const { scene: sc } = parseScene(fs.readFileSync(path.join(dir, f), 'utf8'), f), rnd = seeded(78), seen = new Map();
    for (let i = 0; i < 80; i++) for (const c of playThrough(sc, rnd)) if (!seen.has(c.at)) seen.set(c.at, c);
    for (const c of seen.values()) if (!had.has(c.prompt) && c.opts.filter(o => known.has(o.t)).length < 2) out.push({ n: out.length + 1, scene: id, title: sc.title, role: sc.role, before: fill(sc.before || sc.logline), at: c.at, log: c.log.slice(-6), prompt: c.prompt, to: c.to, opts: c.opts.map(({ back, ...o }) => ({ ...o, back: (back[0] || '').slice(0, 120) })) });
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.log('added', out.length - was, 'now', out.length, 'new ones start at', was + 1);
}
function blind(a, b) {
  let was = '';
  for (const x of JSON.parse(fs.readFileSync(OUT, 'utf8')).filter(x => x.n >= a && x.n <= b)) {
    if (was !== x.scene) console.log(`\n== ${x.title} [${x.role}] ${x.before}`); was = x.scene;
    console.log(`#${x.n} (to ${x.to}) ${x.log.slice(-4).map(l => (l.sound ? `[${l.sound}]` : l.who ? `${l.who}: ${l.text}` : l.text)).join(' ')} ? ${x.prompt}`);
  }
}
function show(a, b) {
  let was = '';
  for (const x of JSON.parse(fs.readFileSync(OUT, 'utf8')).filter(x => x.n >= a && x.n <= b)) {
    if (was !== x.scene) console.log(`\n== ${x.title} [${x.role}]`); was = x.scene; const last = x.log.filter(l => l.who).slice(-1)[0];
    console.log(`#${x.n} (to ${x.to})${last ? ` "${last.who}: ${last.text.slice(-90)}"` : ''} ? ${x.prompt}\n${x.opts.map((o, i) => `  ${i + 1} ${o.said ? '"' + o.t + '"' : o.t}`).join('\n')}`);
  }
}
const [, , what, a, b] = process.argv; if (what === 'draw') draw(); else if (what === 'more') more(a); else if (what === 'blind') blind(+a, +b); else if (what === 'show') show(+a, +b); else console.log('draw, show <from> <to>, more <folder>, or blind <from> <to>');
