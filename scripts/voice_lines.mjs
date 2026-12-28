// Lists every spoken line (all pronoun and parent variants) for the voice generator -> .work/tts/lines.json   (TYPED=0 leaves out the replies in content/typed)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build } from 'esbuild'; import { parseScene, addTyped } from './scene-format.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const hash = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }; const cap = s => s[0].toUpperCase() + s.slice(1);
const fill = (t, she, parent) => { const M = { he: she ? 'she' : 'he', him: she ? 'her' : 'him', his: she ? 'her' : 'his', hisp: she ? 'hers' : 'his', himself: she ? 'herself' : 'himself', husband: she ? 'wife' : 'husband', parent: parent.toLowerCase(), Parent: parent, name: 'you' }; M.He = cap(M.he); M.Him = cap(M.him); M.His = cap(M.his); M.Himself = cap(M.himself); return t.replace(/\{(\w+)\}/g, (m, k) => M[k] ?? m); };
const js = await build({ entryPoints: [path.join(root, 'src/core/they.ts')], bundle: true, write: false, format: 'esm' }), { theyWords } = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].text).toString('base64'));
const PRON = /\{(he|him|his|hisp|himself|He|Him|His|Himself|husband)\}/;
const out = {}; let n = 0, w = 0; const walk = (st, f) => { for (const s of st) { f(s); if (s.opts) s.opts.forEach(o => o.steps && walk(o.steps, f)); ['held', 'left', 'right', 'wrong'].forEach(k => s[k]?.steps && walk(s[k].steps, f)); } };
for (const f of fs.readdirSync(path.join(root, 'content/scenes')).filter(f => f.endsWith('.txt') && f[0] !== '.')) {
  const { scene: s } = parseScene(fs.readFileSync(path.join(root, 'content/scenes', f), 'utf8'), f); const L = {}, typed = path.join(root, 'content/typed', f); if (process.env.TYPED !== '0' && fs.existsSync(typed)) addTyped(s, fs.readFileSync(typed, 'utf8'));
  /** One line, in every version somebody could hear: two partners, two people the player could look like, three pronouns, Mom or Dad. */
  const line = (id, mood, raw) => {
    if (id === 'you') return; const c = s.cast.find(q => q.id === id), partner = id === 'remy' || id === 'date', voices = partner || id === 'avatar' ? ['she', 'he'] : [''];
    for (const v of voices) for (const pr of PRON.test(raw) ? (partner ? [v, 'they'] : ['she', 'he', 'they']) : ['she']) for (const p of /\{[pP]arent\}/.test(raw) ? ['Mom', 'Dad'] : ['Mom']) {
      const text = fill(pr === 'they' ? theyWords(raw) : raw, pr !== 'he', p), who = id + (v ? ':' + v : ''), key = hash(who + '|' + text).toString(36); if (L[key]) continue; L[key] = { who, as: c?.as || '', look: c?.look || [], mood, text }; n++; w += text.split(/\s+/).length;
    }
  };
  for (const b of s.order) walk(s.beats[b], x => { if (x.k === 'say') line(x.who, x.mood, x.text); if (x.k === 'spare') for (const k in x.lines) line(x.who, x.lines[k].mood, x.lines[k].text); for (const b of x.back || []) for (const q of b.say) if (q.who) line(q.who, q.mood, q.text); }); out[s.id] = L;
}
fs.mkdirSync(path.join(root, '.work/tts'), { recursive: true }); fs.writeFileSync(path.join(root, '.work/tts/lines.json'), JSON.stringify(out)); console.log(n, 'lines', w, 'words', Object.keys(out).length, 'scenes');
