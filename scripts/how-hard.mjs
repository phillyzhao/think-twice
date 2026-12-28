// How hard is each simulation really? Not how sad: how often readers who only saw the answers picked the best one (scripts/panel.mjs, all rounds, only choices that haven't changed since).
//   node scripts/how-hard.mjs            the numbers, and which ones should say "everyday" and which "hard"
//   node scripts/how-hard.mjs --write    puts that into the scripts (level: 1 or 2). "Heavy" (3) is about the topic and stays the way it is.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseScene } from './scene-format.mjs'; import { total } from './scene-quality.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, '.work/panel'), from = path.join(root, 'content/scenes'), write = process.argv.includes('--write');
const UNGRADED = new Set(['the-traffic-stop', 'the-hand', 'the-only-one', 'the-interpreter', 'elevator-out', 'visiting-hours']);
const words = { he: 'she', him: 'her', his: 'her', hisp: 'hers', himself: 'herself', husband: 'wife', He: 'She', Him: 'Her', His: 'Her', Himself: 'Herself', Parent: 'Mom', parent: 'mom', name: 'Sam' };
const fill = t => t.replace(/\{(\w+)\}/g, (m, k) => words[k] ?? m), shown = o => (o.said ? `"${fill(o.text)}"` : fill(o.text)), pc = x => Math.round(x * 100) + '%';
const hash = s => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
const picks = {}; const add = P => { for (const [code, p] of Object.entries(P)) Object.assign((picks[code] ||= {}), p); };
for (const P of Object.values(JSON.parse(fs.readFileSync(path.join(dir, 'rounds.json'), 'utf8')))) add(P);
for (const f of fs.readdirSync(dir).filter(f => /^picks-.*\.json$/.test(f))) add(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

const all = []; for (const f of fs.readdirSync(from).filter(f => f.endsWith('.txt') && f[0] !== '.')) {
  const { scene: s } = parseScene(fs.readFileSync(path.join(from, f), 'utf8'), f), q = { id: s.id, level: s.level, notes: !!s.notes, got: [], choices: 0, known: 0 }; all.push(q); if (UNGRADED.has(s.id)) continue;
  const walk = L => { for (const x of L) { if (x.k === 'choice') { const opts = x.opts.filter(o => !o.if || x.opts.filter(q => !q.if).length < 3).map(o => ({ t: shown(o), v: total(o) })).filter((o, i, L) => L.findIndex(q => q.t === o.t) === i); if (opts.length > 2) { q.choices++; const P = picks[`${s.id}#${hash(opts.map(o => o.t + o.v).join('|')).toString(36)}`]; if (P) { q.known++; const top = Math.max(...opts.map(o => o.v)); for (const [who, i] of Object.entries(P)) q.got.push([who, opts[i]?.v === top ? 1 : 0]); } } } (x.opts || []).forEach(o => walk(o.steps || [])); for (const k of ['held', 'left', 'right', 'wrong']) if (x[k]?.steps) walk(x[k].steps); } }; for (const b of s.order) walk(s.beats[b]);
}
const mean = L => (L.length ? L.reduce((a, b) => a + b, 0) / L.length : NaN), base = mean(all.flatMap(q => q.got.map(g => g[1])));
/** Few readers: closer to the average. */ const rate = (got, k = 5) => (got.reduce((a, g) => a + g[1], 0) + base * k) / (got.length + k);
const known = all.filter(q => q.got.length > 3); console.log(`${known.length} of ${all.length} simulations measured, ${all.reduce((a, q) => a + q.got.length, 0)} picks, best answer found ${pc(base)}`);
for (const l of [1, 2, 3]) { const L = all.filter(q => q.level === l); console.log(`now ${['everyday', 'hard', 'heavy'][l - 1]}: ${L.length} simulations, found ${pc(mean(L.flatMap(q => q.got.map(g => g[1]))))}`); }
// Would it hold up? Labels from half of the readers, tested on the other half.
const readers = [...new Set(all.flatMap(q => q.got.map(g => g[0])))].sort(); let e = [], h = []; for (let t = 0; t < 400; t++) { const half = new Set(readers.map(r => [r, Math.random()]).sort((a, b) => a[1] - b[1]).slice(0, readers.length >> 1).map(x => x[0])); const L = all.filter(q => q.level < 3).map(q => ({ r: rate(q.got.filter(g => half.has(g[0]))), rest: q.got.filter(g => !half.has(g[0])) })).sort((a, b) => a.r - b.r), cut = L.length >> 1; h.push(...L.slice(0, cut).flatMap(q => q.rest.map(g => g[1])).slice(0, 200)); e.push(...L.slice(cut).flatMap(q => q.rest.map(g => g[1])).slice(0, 200)); }
console.log(`labels from half of the readers, tested on the others: everyday ${pc(mean(e))}, hard ${pc(mean(h))}`);
const L = all.filter(q => q.level < 3 && q.got.length).map(q => ({ ...q, r: rate(q.got) })).sort((a, b) => a.r - b.r), hard = new Set(L.slice(0, Math.round(L.length * 0.45)).map(q => q.id));
const moved = L.filter(q => hard.has(q.id) !== (q.level === 2)); console.log(`${hard.size} should say "hard", ${L.length - hard.size} "everyday". ${moved.length} change.`); console.log('hardest:', L.slice(0, 12).map(q => `${q.id} ${pc(q.r)}`).join(', ')); console.log('easiest:', L.slice(-12).map(q => `${q.id} ${pc(q.r)}`).join(', '));
if (write) { for (const q of moved) { const f = path.join(from, q.id + '.txt'), t = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, t.replace(/^level: [12]$/m, `level: ${hard.has(q.id) ? 2 : 1}`)); } console.log('written'); }
