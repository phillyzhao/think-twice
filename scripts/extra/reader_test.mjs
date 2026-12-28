// node scripts/extra/reader_test.mjs [tune|final|both] [--wrong] [--all]
// The honest test: the game's own code (src/core/reader.ts, src/scene/offscript.ts) on answers written by somebody who
// hadn't seen the options (reader-typed.txt), against judgments made before anybody knew what the game would do
// (reader-judged.txt). Prints how often it asks "which one's closest?" and how often what it does is right.
// READER=<file> tests another file than data/reader.bin.gz.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..');

/** The reader, straight from the source, with Node standing in for the browser's unzipping. */
export async function theReader(data = path.join(root, 'data/reader.bin.gz')) {
  globalThis.__gunzip = async b64 => {
    const b = zlib.gunzipSync(Buffer.from(b64, 'base64'));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  };
  const assets = {
    name: 'assets',
    setup(b) {
      b.onResolve({ filter: /\/assets$/ }, () => ({ path: 'assets', namespace: 'node' }));
      b.onLoad({ filter: /.*/, namespace: 'node' }, () => ({ contents: 'export const gunzip = globalThis.__gunzip;' }));
    },
  };
  const contents = `export * from './src/core/reader.ts'; export * from './src/scene/offscript.ts';`;
  const { outputFiles: [f] } = await esbuild.build({
    stdin: { contents, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'neutral', plugins: [assets],
  });
  const R = await import('data:text/javascript;base64,' + Buffer.from(f.contents).toString('base64'));
  await R.initReader(fs.readFileSync(data).toString('base64'));
  return R;
}

const lines = file => Object.fromEntries(fs.readFileSync(path.join(here, file), 'utf8').split('\n').filter(l => /^\d+[ab]:/.test(l))
  .map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));

/** What the game does with every answer of one half, and whether that's one of the things the judge allowed. */
export async function judgeHalf(R, half) {
  const typed = lines('reader-typed.txt'), judged = lines('reader-judged.txt'), out = [];
  const choices = JSON.parse(fs.readFileSync(path.join(here, 'reader-test.json'), 'utf8')).filter(x => x.half === half);
  for (const x of choices) for (const k of 'ab') {
    const id = x.n + k, gold = judged[id]?.split(/\s+/);
    if (!gold) continue;
    const opts = x.opts.map(o => ({ text: o.t, alts: o.a, move: o.m, said: o.said, silent: !!o.silent }));
    const last = x.log.filter(l => l.who && l.who !== 'You').pop()?.text || '';
    const start = process.cpuUsage(), read = await R.readAnswer(typed[id], opts, x.prompt, last), used = process.cpuUsage(start);
    const kind = R.offScript(typed[id], read);
    const near = read.probs.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(a => String(a[1] + 1));
    const did = read.go ? String(read.idx + 1) : kind || '?';
    // Asking shows the three closest options. That's right when one of them is, or when asking was fine anyway
    const right = did === '?' ? gold.includes('?') || near.some(n => gold.includes(n)) : gold.includes(did);
    const sure = read.go ? read.conf : read.kindConf;
    out.push({ id, typed: typed[id], did, right, gold, sure, best: gold.includes(String(read.idx + 1)), conf: read.conf, none: read.none, ms: (used.user + used.system) / 1000, x });
  }
  return out;
}

/** Shares from 0 to 1, and how many milliseconds of work one answer is. */
export function numbers(L) {
  const share = (some, all = L) => all.length ? some.length / all.length : 0, went = L.filter(x => x.did !== '?');
  return {
    answers: L.length, asks: share(L.filter(x => x.did === '?')), right: share(L.filter(x => x.right)),
    ahead: share(went.filter(x => x.right), went), ms: L.reduce((a, x) => a + x.ms, 0) / Math.max(1, L.length),
  };
}
/** Is its certainty honest? For answers where it says "about 70% sure": how often was it the right option? */
export function honesty(L) {
  return [[0, 0.5], [0.5, 0.7], [0.7, 0.9], [0.9, 1.01]].map(([a, b]) => L.filter(x => x.conf >= a && x.conf < b)).filter(x => x.length)
    .map(x => ({ answers: x.length, says: x.reduce((n, y) => n + y.conf, 0) / x.length, is: x.filter(y => y.best).length / x.length }));
}
const pct = x => (100 * x).toFixed(1) + '%';
export const inWords = n => `${n.answers} answers. Asks ${pct(n.asks)}, right ${pct(n.right)} (${pct(n.ahead)} when it goes ahead), ${n.ms.toFixed(0)} ms each`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const which = process.argv[2] || 'both', R = await theReader(process.env.READER || undefined);
  for (const half of which === 'both' ? ['tune', 'final'] : [which]) {
    const L = await judgeHalf(R, half);
    if (!L.length) { console.log(half, 'has no judgments yet'); continue; }
    console.log(half === 'tune' ? 'The half it was tuned on: ' : 'The half nobody tuned on: ', inWords(numbers(L)));
    console.log('  how honest its certainty is: ' + honesty(L).map(b => `says ${pct(b.says)}, is ${pct(b.is)} (${b.answers})`).join('; '));
    for (const w of L.filter(x => (process.argv.includes('--wrong') && !x.right) || process.argv.includes('--all'))) {
      const did = /^\d/.test(w.did) ? `${w.did} ${w.x.opts[w.did - 1].t.slice(0, 70)}` : w.did;
      console.log(`  ${w.right ? 'ok   ' : 'WRONG'} ${w.id} "${w.typed}" -> ${did} (sure ${w.sure.toFixed(2)}, none ${w.none.toFixed(2)})   fine: ${w.gold.join(' ')}`);
    }
  }
}
