// What players really type, for every question in the simulations, and what people say back to the things no option covers.
//   node scripts/typed.mjs show <id ...>     each question the way a player sees it, WITHOUT the options, so somebody can write what they'd type. -> their lines go into .work/typed/in/<name>.txt
//   node scripts/typed.mjs author <id ...>   the whole script and everything that was typed, for whoever sorts it and writes the replies -> .work/typed/out/<id>.txt
//   node scripts/typed.mjs check [id ...]    is everything in order? Looks at .work/typed/out first (sortings that still have numbers like a1 in them), then at content/typed
//   node scripts/typed.mjs write [id ...]    turns the numbers into words: .work/typed/out/<id>.txt -> content/typed/<id>.txt
//   node scripts/typed.mjs list [n]          all simulations in a mixed order that never changes, n at a time
// The format of content/typed/<id>.txt is in docs/06-scene-format.md ("What players type").
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseScene, parseTyped, questionsOf } from './scene-format.mjs'; import { playThrough, seeded, fill } from './extra/reader_blind.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), S = path.join(root, 'content/scenes'), T = process.env.TYPED_DIR || path.join(root, 'content/typed'), IN = path.join(root, '.work/typed/in');
export const allIds = () => fs.readdirSync(S).filter(f => f.endsWith('.txt') && f[0] !== '.').map(f => f.slice(0, -4)).sort();
/** Always the same order, so work can be split up. */
export const mixed = () => { const L = allIds(), rnd = seeded(41); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
export const load = id => parseScene(fs.readFileSync(path.join(S, id + '.txt'), 'utf8'), id).scene;
/** Every question once, with what was on the screen before it, from play-throughs that get there. */
export function moments(id, seed = 5) { const sc = load(id), want = questionsOf(sc), found = new Map(); for (let k = 0; k < 400 && found.size < want.length; k++) for (const c of playThrough(sc, seeded(seed * 1000 + k))) if (!found.has(c.at)) found.set(c.at, c); return { sc, L: want.map((q, i) => ({ ...found.get(q.at), at: q.at, n: i + 1, q })) }; }
const see = l => (l.sound ? `  [${l.sound}]` : l.who ? `  ${l.who}: ${l.text}` : `  ${l.text}`);
function show(ids) {
  for (const id of ids) { const { sc, L } = moments(id); console.log(`\n=== ${id} ===  "${sc.title}". You are ${sc.playing ? sc.playing.as || sc.playing.id : 'yourself'} (${sc.role}).\n${fill(sc.before || sc.logline || '')} ${fill(sc.goal || '')}`);
    for (const m of L) { if (!m.log) { console.log(`\n## ${id} ${m.n}   (nobody gets here, skip it)`); continue; } const said = m.log.slice(0, -8).filter(l => l.who === 'You' || /^\(You/.test(l.text || '')).slice(-2); console.log(`\n## ${id} ${m.n}${said.length ? '\n  (earlier you said: ' + said.map(l => l.text).join(' / ') + ')' : ''}\n${m.log.slice(-8).map(see).join('\n')}\n  >> ${fill(m.prompt)}`); } }
}
/** Everything that was typed: { "scene n": [[who and number, text], ...] } */
export function typedIn(dir = IN) { const out = {}; for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f[0] !== '.').sort() : []) { const who = f.replace(/\.txt$/, '').split('-')[0]; let at = null, k = 0; for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { const m = l.match(/^#+\s*([a-z0-9][a-z0-9-]*) (\d+)\s*$/); if (m) { at = `${m[1]} ${m[2]}`; k = (out[at] ||= []).filter(x => x[0].startsWith(who)).length; } else if (at && l.trim() && !/^[=#]/.test(l)) out[at].push([who + ++k, l.trim().replace(/^[-*\u2022]\s+|^\d+[.)]\s+/, '')]); } } return out; }
function author(ids) {
  const typed = typedIn(); for (const id of ids) { console.log(`\n################ ${id} ################\n${fs.readFileSync(path.join(S, id + '.txt'), 'utf8')}\n\n################ What people typed in ${id} (they hadn't seen the options) ################`);
    for (const m of moments(id).L) { console.log(`\n? ${m.q.prompt}`); m.q.opts.forEach((o, i) => console.log(`   ${i + 1}  ${o.said ? '"' + o.text + '"' : '(' + o.text + ')'}`)); console.log((typed[`${id} ${m.n}`] || []).map(([k, t]) => `   ${k}: ${t}`).join('\n')); } }
}
const OUT = process.env.OUT_DIR || path.join(root, '.work/typed/out'), sorted = () => fs.readdirSync(OUT).filter(f => f.endsWith('.txt') && f[0] !== '.').map(f => f.slice(0, -4)), done = () => (fs.existsSync(T) ? fs.readdirSync(T) : []).filter(f => f.endsWith('.txt') && f[0] !== '.').map(f => f.slice(0, -4));
/** Looks at a sorting that isn't finished yet if there is one, and at the finished file otherwise. */
function check(ids) {
  let bad = 0, n = 0, ways = 0, replies = 0, covered = 0, all = 0; const typed = typedIn();
  for (const id of ids) {
    const raw = path.join(OUT, id + '.txt'), f = fs.existsSync(raw) ? raw : path.join(T, id + '.txt'); if (!fs.existsSync(f)) { console.log(id + ': no file'); bad++; continue; }
    const r = parseTyped(fs.readFileSync(f, 'utf8'), load(id), f === raw ? typed : {}, id); n++; ways += r.ways; replies += r.replies; if (f === raw) for (const q of r.questions) { const L = typed[`${id} ${q.n}`] || []; all += L.length; covered += L.filter(x => [...Object.values(q.more).flat(), ...q.back.flatMap(b => b.ways)].includes(x[1])).length; }
    if (r.errors.length) { bad++; console.log(id + ':\n  ' + r.errors.slice(0, 14).join('\n  ')); } if (r.notes.length) console.log(id + ' (worth a look):\n  ' + r.notes.slice(0, 10).join('\n  '));
  }
  console.log(`${n} files, ${bad} with something wrong, ${ways} ways to say something, ${replies} replies${all ? `, ${Math.round((100 * covered) / all)}% of what was typed has an answer` : ''}`); process.exitCode = bad ? 1 : 0;
}
/** From the numbers (a1 b4) to the words, into content/typed. */
function write(ids) {
  fs.mkdirSync(T, { recursive: true }); const typed = typedIn(); let n = 0;
  for (const id of ids) { const r = parseTyped(fs.readFileSync(path.join(OUT, id + '.txt'), 'utf8'), load(id), typed, id); if (r.errors.length) { console.log(`${id}: ${r.errors[0]}`); process.exitCode = 1; continue; }
    const once = L => [...new Set(L.map(x => x.replace(/\|/g, ' ').trim()))].join(' | '); fs.writeFileSync(path.join(T, id + '.txt'), r.questions.sort((a, b) => a.n - b.n).map(q => [`? ${q.q.prompt}`, ...Object.entries(q.more).filter(([, w]) => w.length).map(([i, w]) => `${+i + 1} ~ ${once(w)}`), ...q.back.flatMap(b => [...b.say.map(x => (x.who ? `${x.who.toUpperCase()} ${x.mood}: ${x.text}` : `* ${x.text}`)), ...(b.set ? ['= ' + b.set.map(f => '+' + f).join(', ')] : []), `~ ${once(b.ways)}`])].join('\n')).join('\n\n') + '\n'); n++; }
  console.log(n, 'files written');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const [what, ...a] = process.argv.slice(2); if (what === 'show') show(a); else if (what === 'author') author(a); else if (what === 'check') check(a.length ? a : [...new Set([...done(), ...sorted()])]); else if (what === 'write') write(a.length ? a : sorted()); else if (what === 'list') { const L = mixed(), n = +a[0] || L.length; for (let i = 0; i < L.length; i += n) console.log(L.slice(i, i + n).join(' ')); } else console.log('show, author, check, write or list'); }
