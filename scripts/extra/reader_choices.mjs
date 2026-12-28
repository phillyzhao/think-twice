// node scripts/extra/reader_choices.mjs [out.json]   every choice in the game with its options and their paraphrases, for reader_train.py
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { parseScene } from '../scene-format.mjs'; import { fill } from './reader_blind.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, 'content/scenes'), out = [];
/** An option that only exists on some paths can be there twice with the same words. It counts once, with all its paraphrases. */
function together(opts) {
  const seen = new Map();
  for (const o of opts) { const k = o.text.toLowerCase(), a = (o.alts || []).map(fill), q = seen.get(k); if (q) q.a.push(...a.filter(x => !q.a.includes(x))); else seen.set(k, { t: fill(o.text), a, m: o.move, said: !!o.said, ...(o.silent ? { silent: true } : {}) }); }
  return [...seen.values()];
}
export function choicesOf(sc) {
  const L = [];
  /** `last` is what the other person said right before. At the start of a beat that depends on how you got there, so it's empty. */
  const walk = (steps, last = '') => {
    for (const s of steps) {
      if (s.k === 'say' && s.who && s.who !== 'you') last = fill(s.text);
      if (s.k === 'choice') L.push({ s: sc.id, prompt: fill(s.prompt), last, opts: together(s.opts) });
      for (const o of s.opts || []) walk(o.steps || [], '');
      for (const k of ['held', 'left', 'right', 'wrong']) if (s[k]?.steps) walk(s[k].steps, '');
    }
  };
  for (const b of sc.order) walk(sc.beats[b]);
  return L;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f[0] !== '.').sort()) { const { scene, errors } = parseScene(fs.readFileSync(path.join(dir, f), 'utf8'), f); if (errors.length) console.error('has errors, used anyway:', f, errors[0]); try { out.push(...choicesOf(scene)); } catch (e) { console.error('left out', f, e.message); } }
  const to = process.argv[2] || path.join(root, '.work/reader-choices.json'); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, JSON.stringify(out));
  console.log(out.length, 'choices,', out.reduce((n, x) => n + x.opts.length, 0), 'options,', out.reduce((n, x) => n + x.opts.reduce((m, o) => m + o.a.length, 0), 0), 'paraphrases');
}
