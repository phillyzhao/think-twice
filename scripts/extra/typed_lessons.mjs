// node scripts/extra/typed_lessons.mjs    turns everything people typed (.work/typed/in) and where it belongs (.work/typed/out) into lessons for the reader -> .work/typed/lessons.json
// Every answer is a lesson: what it may be compared with is what the other two writers typed, never what its own writer typed. So the reader learns to understand somebody new.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url'; import esbuild from 'esbuild';
import { fill, seeded } from './reader_blind.mjs'; import { moments, typedIn } from '../typed.mjs'; import { parseTyped } from '../scene-format.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), OUT = path.join(root, '.work/typed/out'), typed = typedIn();
globalThis.__gunzip = async b64 => { const b = zlib.gunzipSync(Buffer.from(b64, 'base64')); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const assets = { name: 'assets', setup(b) { b.onResolve({ filter: /\/assets$/ }, () => ({ path: 'assets', namespace: 'node' })); b.onLoad({ filter: /.*/, namespace: 'node' }, () => ({ contents: 'export const gunzip = globalThis.__gunzip;' })); } };
const { outputFiles: [f] } = await esbuild.build({ stdin: { contents: `export * from './src/core/reader.ts';`, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'neutral', plugins: [assets] });
const R = await import('data:text/javascript;base64,' + Buffer.from(f.contents).toString('base64')); await R.initReader(fs.readFileSync(path.join(root, 'data/reader.bin.gz')).toString('base64'));
const out = [], rnd = seeded(11); let skipped = 0, far = 0;
for (const id of fs.readdirSync(OUT).filter(f => f.endsWith('.txt') && f[0] !== '.').map(f => f.slice(0, -4)).sort()) {
  const { sc, L } = moments(id), r = parseTyped(fs.readFileSync(path.join(OUT, id + '.txt'), 'utf8'), sc, typed, id); if (r.errors.length) { console.log(`${id} left out: ${r.errors[0]}`); continue; } const by = Object.fromEntries(r.questions.map(q => [q.n, q]));
  for (const m of L) { const q = by[m.n], T = typed[`${id} ${m.n}`] || []; if (!q || !m.opts) continue; const seen = m.opts.map(o => m.q.opts.findIndex(s => fill(s.text) === o.t)), place = new Map();
    for (const [i, w] of Object.entries(q.more)) w.forEach(x => place.set(x, 'o' + i)); q.back.forEach((b, j) => b.ways.forEach(x => place.set(x, 'r' + j)));
    const all = new Set(T.map(x => x[1]));
    // Like in the game: the word comparison picks six candidates, and only those get read closely (CLOSELY in reader.ts)
    const lesson = (x, own, v) => { const want = place.get(x) || '-', t = fill(x); if (want[0] === 'o' && !seen.includes(+want.slice(1))) { skipped++; return; } /* the author's own phrasings were written after reading this very line, so they'd make it too easy */ const others = L => L.filter(y => y !== x && !own.has(y) && (v === '+' || all.has(y))).map(fill);
      const C = [...m.opts.map((o, k) => { const c = R.closest(t, [o.t, ...o.a, ...others(q.more[seen[k]] || [])], 6); return { k: 'o' + seen[k], t: o.t, m: o.m, said: !!o.said, a: c.ways.filter(y => y !== o.t).slice(0, 5), s: +c.score.toFixed(4) }; }), ...q.back.map((b, j) => { const L = others(b.ways); if (!L.length) return null; const c = R.closest(t, L); return { k: 'r' + j, raw: c.ways, s: +c.score.toFixed(4) }; }).filter(Boolean)].sort((a, b) => b.s - a.s).slice(0, 6), gold = C.findIndex(c => c.k === want); if (want !== '-' && gold < 0) far++;
      out.push({ id, n: m.n, v, typed: t, prompt: fill(m.prompt), C: C.map(({ k, ...c }) => c), gold: gold + 1 }); };
    for (const v of [...new Set(T.map(x => x[0][0]))]) { const own = new Set(T.filter(x => x[0][0] === v).map(x => x[1])); for (const x of own) lesson(x, own, v); }
    // The ways the author added are lessons as well: short and plain, the way many people type
    for (const x of place.keys()) if (!all.has(x) && rnd() < 0.12) lesson(x, new Set(), '+');
  }
}
fs.writeFileSync(path.join(root, '.work/typed/lessons.json'), JSON.stringify(out)); const c = {}; out.forEach(e => (c[e.v] = (c[e.v] || 0) + 1)); console.log(out.length, 'lessons', JSON.stringify(c), out.filter(e => !e.gold).length, 'that fit nothing,', skipped, 'for options nobody sees there,', far, 'where the right one is not among the six');
