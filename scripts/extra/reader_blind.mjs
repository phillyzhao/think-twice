// node scripts/extra/reader_blind.mjs draw            picks random choices from the simulations and freezes them in scripts/extra/reader-test.json
// node scripts/extra/reader_blind.mjs show <from> <to>  shows them the way a player sees them, WITHOUT the options, so somebody can write what they'd type
// Step one of the honest test (see README.md). The answers go in reader-typed.txt, and only after that does anybody look at the options.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseScene, test } from '../scene-format.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..'), OUT = path.join(here, 'reader-test.json');
const TOKENS = { he: 'she', him: 'her', his: 'her', hisp: 'hers', himself: 'herself', husband: 'wife', parent: 'Mom', Parent: 'Mom', name: 'Sam', He: 'She', Him: 'Her', His: 'Her', Himself: 'Herself' };
export const fill = t => t.replace(/\{(\w+)\}/g, (m, k) => TOKENS[k] ?? m);
export const seeded = seed => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const cap = s => s[0].toUpperCase() + s.slice(1);

/** Plays one simulation at random. Returns every choice on the way, each with everything that was on the screen before it. */
export function playThrough(sc, rnd) {
  const st = { flags: {}, bond: Object.fromEntries(sc.cast.map(c => [c.id, 0])) }, log = [], choices = []; let guard = 0;
  if (/style_/.test(JSON.stringify(sc.beats))) st.flags['style_' + ['strict', 'easy', 'away', 'steady'][Math.floor(rnd() * 4)]] = true;
  const name = id => fill(sc.cast.find(c => c.id === id)?.as || cap(id));
  const apply = o => { for (const b in o.bond || {}) st.bond[b] = (st.bond[b] || 0) + o.bond[b]; (o.set || []).forEach(f => (st.flags[f] = true)); (o.unset || []).forEach(f => delete st.flags[f]); };
  const run = (steps, where) => {
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i]; if (guard++ > 4000) return 'end'; if (s.if && !test(s.if, st)) continue;
      if (s.k === 'say') log.push({ who: s.who === 'you' ? 'You' : name(s.who), mood: s.mood, text: fill(s.text) });
      else if (s.k === 'nar') log.push({ text: fill(s.text) });
      else if (s.k === 'sfx') log.push({ sound: s.id });
      else if (s.k === 'end') return 'end'; else if (s.k === 'go') return { to: s.to };
      else if (s.k === 'choice') {
        const vis = s.opts.filter(o => !o.if || test(o.if, st)), last = [...log].reverse().find(l => l.who && l.who !== 'You');
        choices.push({ at: `${where}.${i}`, log: log.slice(), prompt: fill(s.prompt), to: last?.who || name(sc.cast[0].id), opts: vis.map(o => ({ t: fill(o.text), a: (o.alts || []).map(fill), m: o.move, said: !!o.said, ...(o.silent ? { silent: true } : {}), back: (o.steps || []).filter(x => (x.k === 'say' || x.k === 'nar') && (!x.if || test(x.if, st))).slice(0, 3).map(x => (x.k === 'say' ? (x.who === 'you' ? 'You' : name(x.who)) + ': ' : '') + fill(x.text)) })) });
        const o = vis[Math.floor(rnd() * vis.length)]; log.push(o.said ? { who: 'You', text: fill(o.text) } : { text: '(You: ' + fill(o.text) + ')' }); apply(o); const x = run(o.steps || [], `${where}.${i}`); if (x) return x;
      } else if (s.k === 'look') s.opts.filter(() => rnd() < 0.4).slice(0, s.pick || 2).forEach(apply);
      else if (s.k === 'hold' || s.k === 'calc') { const o = s.k === 'hold' ? (rnd() < 0.6 ? s.held : s.left) : rnd() < 0.7 ? s.right : s.wrong; apply(o); const x = run(o.steps || [], `${where}.${i}`); if (x) return x; }
    } return null;
  };
  let b = sc.order[0]; for (let g = 0; b && g < 60; g++) { const x = run(sc.beats[b], b); if (x === 'end') break; b = x?.to || sc.order[sc.order.indexOf(b) + 1]; }
  return choices;
}
/** How each answer should be typed, decided by dice and not by whoever writes it, so the set isn't all kind, well-written answers. */
const HOW = [['plain', 38], ['do', 9], ['asks', 9], ['two', 7], ['long', 6], ['sloppy', 8], ['kindvague', 5], ['rude', 5], ['silly', 4], ['random', 3], ['quiet', 2], ['sharp', 4]];

function draw() {
  if (fs.existsSync(OUT)) { console.log('reader-test.json is already there. The set stays as it was drawn.'); return; }
  const rnd = seeded(20261228), dir = path.join(root, 'content/scenes'), out = []; const skip = new Set(['the-cartwheel']); // whoever wrote the answers had already seen this one's options
  const ids = fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f[0] !== '.').map(f => f.slice(0, -4)).filter(id => !skip.has(id)).sort();
  const how = () => { let r = rnd() * 100; for (const [k, w] of HOW) if ((r -= w) < 0) return k; return 'plain'; };
  for (const id of ids) {
    const { scene: sc } = parseScene(fs.readFileSync(path.join(dir, id + '.txt'), 'utf8'), id + '.txt'), half = rnd() < 0.5 ? 'tune' : 'final', n = rnd() < 0.36 ? 2 : 1, seen = new Set();
    for (let k = 0; k < n; k++) { const L = playThrough(sc, rnd).filter(c => !seen.has(c.at)); if (!L.length) continue; const c = L[Math.floor(rnd() * L.length)]; seen.add(c.at); out.push({ n: out.length + 1, half, scene: id, title: sc.title, role: sc.role, before: fill(sc.before || sc.logline), goal: fill(sc.goal || ''), ...(sc.playing ? { playing: sc.playing.as || cap(sc.playing.id) } : {}), ...c, how: [how(), how()] }); }
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); const c = {}; out.forEach(x => (c[x.half] = (c[x.half] || 0) + 1)); console.log(out.length, 'choices', JSON.stringify(c));
}
function show(from, to) {
  for (const x of JSON.parse(fs.readFileSync(OUT, 'utf8')).filter(x => x.n >= from && x.n <= to)) {
    const L = x.log.slice(-9), said = x.log.slice(0, -9).filter(l => l.who === 'You' || /^\(You/.test(l.text || '')).slice(-2);
    console.log(`\n#${x.n} ${x.title} [${x.role}${x.playing ? ', you are ' + x.playing : ''}]\n${x.before} ${x.goal}${said.length ? '\n  (earlier) ' + said.map(l => 'You: ' + l.text).join(' / ') : ''}\n${L.map(l => (l.sound ? `  [${l.sound}]` : l.who ? `  ${l.who}: ${l.text}` : `  ${l.text}`)).join('\n')}\n  ? ${x.prompt}   <${x.how.join('> <')}>`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const [, , what, a, b] = process.argv; if (what === 'draw') draw(); else if (what === 'show') show(+a, +b); else console.log('draw, or show <from> <to>'); }
