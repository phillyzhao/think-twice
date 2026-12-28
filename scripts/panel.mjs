// Do the answers give themselves away? Several readers who don't know the stories pick the best answer in every choice of the game, and this keeps score.
//   node scripts/panel.mjs freeze                        copies the simulations as they are right now. The panel reads that copy, so edits in the meantime don't give anything away
//   node scripts/panel.mjs show 1/3 --as anna            prints a third of all the choices: only the answers, mixed up        [--ids a,b,c  only these simulations]
//   node scripts/panel.mjs take 1/3 "1A 2C 3B ..." --as anna
//   node scripts/panel.mjs result [--ids a,b,c] [--round 2]      how often the panel was right, for every simulation, and the choices most of them saw through
//   node scripts/panel.mjs clear                         a new round: forgets the picks, keeps the old numbers in .work/panel/rounds.json
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseScene } from './scene-format.mjs'; import { total } from './scene-quality.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, '.work/panel'), A = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const flag = (name, d) => { const i = A.indexOf('--' + name); return i < 0 ? d : A.splice(i, 2)[1]; };
const who = flag('as', ''), only = flag('ids', '').split(',').filter(Boolean);
/* every reader has their own file, so nobody overwrites anybody */ const picksFile = path.join(dir, `picks-${who || 'nobody'}.json`), everybody = () => { const all = {}; for (const f of fs.readdirSync(dir).filter(f => /^picks-.*\.json$/.test(f))) for (const [code, p] of Object.entries(load(path.join(dir, f)))) Object.assign((all[code] ||= {}), p); return all; };
/** The frozen copy, if there is one. `result --live` looks at the simulations as they are now, and only counts choices that haven't changed since. */
const live = A.includes('--live') && A.splice(A.indexOf('--live'), 1), frozen = path.join(dir, 'scenes'), from = !live && fs.existsSync(frozen) ? frozen : path.join(root, 'content/scenes');
const UNGRADED = new Set(['the-traffic-stop', 'the-hand', 'the-only-one', 'the-interpreter', 'elevator-out', 'visiting-hours']);
const words = { he: 'she', him: 'her', his: 'her', hisp: 'hers', himself: 'herself', husband: 'wife', He: 'She', Him: 'Her', His: 'Her', Himself: 'Herself', Parent: 'Mom', parent: 'mom', name: 'Sam' };
const fill = t => t.replace(/\{(\w+)\}/g, (m, k) => words[k] ?? m), shown = o => (o.said ? `"${fill(o.text)}"` : fill(o.text)), letters = 'ABCDEFGH';
const hash = s => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
/** Every scored choice in the game. A choice is recognized by its answers, so it counts as a new one as soon as they change. */
function choices() {
  const out = []; for (const f of fs.readdirSync(from).filter(f => f.endsWith('.txt') && f[0] !== '.')) {
    const id = f.slice(0, -4); if (UNGRADED.has(id) || (only.length && !only.includes(id))) continue; const { scene: s } = parseScene(fs.readFileSync(path.join(from, f), 'utf8'), f); let n = 0;
    const walk = L => { for (const x of L) { if (x.k === 'choice') { n++; const opts = x.opts.filter(o => !o.if || x.opts.filter(q => !q.if).length < 3).map(o => ({ t: shown(o), v: total(o), move: o.move })).filter((o, i, L) => L.findIndex(q => q.t === o.t) === i); /* the same answer can be in there twice, for two different pasts */ if (opts.length > 2) out.push({ id, n, key: !!x.key, level: s.level, ask: fill(x.prompt), code: `${id}#${hash(opts.map(o => o.t + o.v).join('|')).toString(36)}`, opts }); } (x.opts || []).forEach(o => walk(o.steps || [])); for (const k of ['held', 'left', 'right', 'wrong']) if (x[k]?.steps) walk(x[k].steps); } }; for (const b of s.order) walk(s.beats[b]);
  } return out;
}
/** The same mixed order for the same reader, so the picks can come in later. */
const order = L => L.map(q => ({ ...q, r: hash(who + q.code) })).sort((a, b) => a.r - b.r).map(q => ({ ...q, opts: q.opts.map((o, i) => ({ ...o, i, r: hash(who + q.code + i) })).sort((a, b) => a.r - b.r) }));
/** Parts are cut across the simulations: whoever reads one part of five sees one choice from each simulation (two from the long ones), so they can't piece a story together from its other answers. */
const part = (L, p) => { const [k, n] = p.split('/').map(Number); return L.filter(q => (q.n + hash(q.id)) % n === k - 1); };
const load = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}), pc = x => Math.round(x * 100) + '%';

/** Exactly what a reader was shown. The scripts may change while they read, and their answers still belong to what they saw. */
const seenFile = p => path.join(dir, `shown-${who}-${p.replace('/', '-of-')}.json`);

if (A[0] === 'freeze') { fs.rmSync(frozen, { recursive: true, force: true }); fs.mkdirSync(frozen); let n = 0; for (const f of fs.readdirSync(path.join(root, 'content/scenes')).filter(f => f.endsWith('.txt') && f[0] !== '.')) { fs.copyFileSync(path.join(root, 'content/scenes', f), path.join(frozen, f)); n++; } console.log(n, 'simulations frozen for the panel'); }
else if (A[0] === 'show') { const L = part(order(choices()), A[1] || '1/1'); fs.writeFileSync(seenFile(A[1] || '1/1'), JSON.stringify(L.map(q => ({ code: q.code, opts: q.opts.map(o => ({ i: o.i })) })))); L.forEach((q, i) => console.log(`${i + 1}.\n${q.opts.map((o, j) => ` ${letters[j]} ${o.t}`).join('\n')}`)); }
else if (A[0] === 'take') {
  if (!fs.existsSync(seenFile(A[1]))) { console.log(`Nothing was shown for ${A[1]} yet. Run \"show ${A[1]}\" first, and answer what it prints.`); process.exit(1); } const Q = JSON.parse(fs.readFileSync(seenFile(A[1]), 'utf8')), P = load(picksFile); let n = 0; for (const m of A[2].matchAll(/(\d+)\s*([A-H])/gi)) { const q = Q[+m[1] - 1], o = q?.opts[letters.indexOf(m[2].toUpperCase())]; if (!o) continue; (P[q.code] ||= {})[who] = o.i; n++; } fs.writeFileSync(picksFile, JSON.stringify(P)); console.log(`${n} of ${Q.length} picks saved. Thank you. (How many were right is for later.)`);
} else if (A[0] === 'result') {
  const P = everybody(), Q = choices().filter(q => P[q.code]), by = {}, seen = []; let hit = 0, n = 0, luck = 0; const lv = {}, kinds = {};
  for (const q of Q) { const top = Math.max(...q.opts.map(o => o.v)), got = Object.values(P[q.code]), ok = got.filter(i => q.opts[i]?.v === top).length; hit += ok; n += got.length; luck += (got.length * q.opts.filter(o => o.v === top).length) / q.opts.length; const b = (by[q.id] ||= [0, 0]); b[0] += ok; b[1] += got.length; for (const k of ['level ' + q.level, q.key ? 'the big ones' : 'the others']) { const x = (lv[k] ||= [0, 0]); x[0] += ok; x[1] += got.length; } if (ok > got.length / 2) seen.push({ q, ok, of: got.length, top }); q.opts.forEach((o, i) => { const x = (kinds[o.move] ||= [0, 0, 0]); x[0]++; if (o.v === top) x[1]++; x[2] += got.filter(g => g === i).length / got.length; }); }
  console.log(`${Q.length} choices, ${n} picks: the best answer was found ${pc(hit / n)} of the time. Pure luck: ${pc(luck / n)}. Goal: under 50%.`); console.log(Object.entries(lv).sort().map(([k, x]) => `${k}: ${pc(x[0] / x[1])}`).join('   ')); console.log(`most of them saw through ${seen.length} of ${Q.length} choices`);
  console.log('kinds (how often offered, how often best, how often picked):', Object.entries(kinds).filter(([, x]) => x[0] > 19).sort((a, b) => b[1][0] - a[1][0]).map(([k, x]) => `${k} ${x[0]}: best ${pc(x[1] / x[0])}, picked ${pc(x[2] / x[0])}`).join('; '));
  if (only.length) for (const { q, ok, of, top } of seen) console.log(`\n${q.id}, choice ${q.n}${q.key ? ' (?key)' : ''}: ${ok} of ${of} readers found it without the story\n  ${q.ask}\n${q.opts.map((o, i) => `  ${o.v === top ? '->' : '  '} ${o.v} <${o.move}> ${o.t}   [picked ${Object.values(P[q.code]).filter(g => g === i).length}x]`).join('\n')}`);
  else console.log('by simulation:', Object.entries(by).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).map(([k, x]) => `${k} ${pc(x[0] / x[1])}`).join(', '));
} else if (A[0] === 'clear') { const R = path.join(dir, 'rounds.json'), old = load(R); old['round ' + (Object.keys(old).length + 1)] = everybody(); fs.writeFileSync(R, JSON.stringify(old)); for (const f of fs.readdirSync(dir).filter(f => /^(?:picks|shown)-/.test(f))) fs.rmSync(path.join(dir, f), { force: true }); fs.rmSync(frozen, { recursive: true, force: true }); console.log('ready for a new round'); }
else console.log('freeze | show | take | result | clear. See the top of the file.');
