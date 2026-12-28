// Is it fair? Somebody plays up to a choice, reads everything that was said, and then picks. If they listened, they should find a good answer most of the time.
//   node scripts/with-story.mjs show 40 --as nora                one choice each from 40 simulations, with everything that happened before it
//   node scripts/with-story.mjs show 3/10 --as ivy               every choice of the game, cut into ten parts: about one from each simulation
//   node scripts/with-story.mjs score "1A 2C ..." --as nora      how often it was the best one, or at least a good one, and the ones that were missed
//   node scripts/with-story.mjs notice --as nora [--ids a,b]     the same for "What do you notice?" (score it with scripts/exam.mjs score notice)
//   node scripts/with-story.mjs total                            everybody together
// The other half of this test is scripts/panel.mjs: the same choices without the story. That one should be hard.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseScene, test } from './scene-format.mjs'; import { total } from './scene-quality.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, '.work/panel'), A = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const flag = (name, d) => { const i = A.indexOf('--' + name); return i < 0 ? d : A.splice(i, 2)[1]; }, who = flag('as', 'me'), file = path.join(dir, `story-${who}.json`), done = path.join(dir, `storyscore-${who}.json`), letters = 'ABCDEFGH';
const UNGRADED = new Set(['the-traffic-stop', 'the-hand', 'the-only-one', 'the-interpreter', 'elevator-out', 'visiting-hours']);
const words = { he: 'she', him: 'her', his: 'her', hisp: 'hers', himself: 'herself', husband: 'wife', He: 'She', Him: 'Her', His: 'Her', Himself: 'Herself', Parent: 'Mom', parent: 'mom', name: 'Sam' };
const fill = t => String(t).replace(/\{(\w+)\}/g, (m, k) => words[k] ?? m), shown = o => (o.said ? `"${fill(o.text)}"` : fill(o.text)), rnd = L => L[Math.floor(Math.random() * L.length)];
const mix = L => { for (let k = L.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [L[k], L[j]] = [L[j], L[k]]; } return L; }, hash = s => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
/** Short words for the regulars, like the page before a simulation shows them. */
const castFile = fs.readFileSync(path.join(root, 'src/data/cast.ts'), 'utf8'), list = name => Object.fromEntries([...castFile.slice(castFile.indexOf(`export const ${name}`)).split('};')[0].matchAll(/(\w+): '((?:[^'\\]|\\.)*)'/g)].map(m => [m[1], m[2].replace(/\\u2019/g, '’')])), NAMES = list('NAMES'), WHO = list('WHO');

/** One run-through by somebody who mostly tries. Gives back every choice on the way, with everything the player had seen and heard by then. */
function live(sc, looks) {
  const st = { flags: {}, bond: Object.fromEntries(sc.cast.map(c => [c.id, 0])) }, log = [], out = []; if (sc.role === 'parent') st.flags['style_' + rnd(['strict', 'easy', 'away', 'steady'])] = true; let guard = 0;
  const name = id => (id === 'you' ? 'YOU' : fill(sc.cast.find(c => c.id === id)?.as || NAMES[id] || id).toUpperCase());
  const pick = L => { const top = Math.max(...L.map(total), 1), w = L.map(o => 0.3 + Math.max(0, total(o)) / top); let r = Math.random() * w.reduce((a, b) => a + b, 0); return L.find((o, i) => (r -= w[i]) <= 0) || L[0]; };
  const apply = o => { for (const b in o.bond || {}) st.bond[b] = (st.bond[b] || 0) + o.bond[b]; (o.set || []).forEach(f => (st.flags[f] = true)); (o.unset || []).forEach(f => delete st.flags[f]); };
  const run = steps => { for (const s of steps) {
    if (guard++ > 3000) return 'end'; if (s.if && !test(s.if, st)) continue; let r = null;
    if (s.k === 'say') log.push(`${name(s.who)}${s.who === 'you' ? '' : ` (${s.mood})`}: ${fill(s.text)}`); else if (s.k === 'nar' || s.k === 'later') log.push(fill(s.text)); else if (s.k === 'sfx') log.push(`[${s.id}]`); else if (s.k === 'remember') st.flags[s.id] = true; else if (s.k === 'set' && log.length) log.push(`[${[s.name, s.time].filter(Boolean).join(', ') || 'somewhere else'}]`); else if (s.k === 'show') log.push(`[there's a ${s.id}${s.who ? ', ' + name(s.who) : ''}]`);
    else if (s.k === 'go') return { to: s.to }; else if (s.k === 'end') return 'end';
    else if (s.k === 'choice') { const vis = s.opts.filter(o => !o.if || test(o.if, st)); if (vis.length > 2) out.push({ step: s, ask: fill(s.prompt), key: !!s.key, before: log.slice(), opts: vis.map(o => ({ t: shown(o), v: total(o) })) }); const o = pick(vis); log.push(`(${fill(s.prompt)})`, `>> You: ${shown(o)}`); apply(o); r = run(o.steps || []); }
    else if (s.k === 'look') { if (looks) looks.push({ step: s, before: log.slice() }); const L = mix(s.opts.slice()).slice(0, s.pick || 2); log.push(`(${fill(s.prompt || 'What do you notice?')})`, 'You notice: ' + L.map(o => fill(o.text)).join(' ')); L.forEach(apply); } else if (s.k === 'hold') { const ok = Math.random() < 0.6, o = ok ? s.held : s.left; log.push(`(${fill(s.prompt || s.text || 'Can you stay quiet for a moment?')})`, `>> ${fill(s.say?.[ok ? 0 : 1] || (ok ? 'You waited.' : 'You didn’t wait.'))}`); apply(o); r = run(o.steps || []); } else if (s.k === 'calc') { const ok = Math.random() < 0.6, o = ok ? s.right : s.wrong; log.push(`(${fill(s.prompt || s.text || 'You work it out.')})`, `>> ${ok ? `You got it right: ${fill(String(s.answer ?? ''))}` : 'You got it wrong.'}`); apply(o); r = run(o.steps || []); }
    if (r) return r; } return null; };
  for (let b = sc.order[0], g = 0; b && g < 60; g++) { const r = run(sc.beats[b]); if (r === 'end') break; b = r?.to || sc.order[sc.order.indexOf(b) + 1]; } return out;
}
/** What the page before a simulation tells you. */
const page = s => [...(s.playing ? [`In this one, you're ${fill(s.playing.as || NAMES[s.playing.id] || s.playing.id)}.`] : []), ...(s.whatif ? [fill(s.whatif)] : []), fill(s.logline || ''), 'Who\'s in it: ' + s.cast.map(c => { const n = fill(c.as || NAMES[c.id] || c.id); return n + (WHO[c.id] && !s.playing && !(s.whatif || '').includes(n) ? ` (${fill(WHO[c.id])})` : ''); }).join(', '), fill(s.before || ''), ...(s.goal ? ['What you want: ' + fill(s.goal)] : []), ''];
const make = (s, q) => ({ id: s.id, level: s.level, key: q.key, line: q.step.line, title: fill(s.title), before: [...page(s), ...q.before], ask: q.ask, opts: mix(q.opts) });

if (A[0] === 'show') {
  const all = fs.readdirSync(path.join(root, 'content/scenes')).filter(f => f.endsWith('.txt') && f[0] !== '.' && !UNGRADED.has(f.slice(0, -4))), Q = [], [k, n] = (A[1] || '40').split('/').map(Number);
  for (const f of n ? all : mix(all).slice(0, k)) {
    const { scene: s } = parseScene(fs.readFileSync(path.join(root, 'content/scenes', f), 'utf8'), f);
    if (!n) { const L = live(s); if (L.length) Q.push(make(s, rnd(L))); continue; }
    const steps = []; const walk = L => { for (const x of L) { if (x.k === 'choice') { steps.push(x); x.opts.forEach(o => walk(o.steps || [])); } else for (const w of ['held', 'left', 'right', 'wrong']) if (x[w]?.steps) walk(x[w].steps); } }; for (const b of s.order) walk(s.beats[b]);
    const want = steps.filter((x, i) => (i + hash(s.id)) % n === k - 1); for (let t = 0; t < 400 && want.length; t++) for (const q of live(s)) { const i = want.indexOf(q.step); if (i >= 0) { want.splice(i, 1); Q.push(make(s, q)); } }
  }
  if (n) mix(Q); fs.writeFileSync(file, JSON.stringify(Q.map(({ before, ...q }) => q))); Q.forEach((q, i) => console.log(`\n================ ${i + 1}. ${q.title} ================\n${q.before.join('\n')}\n\n   ${q.ask}\n${q.opts.map((o, j) => `   ${letters[j]}  ${o.t}`).join('\n')}`));
} else if (A[0] === 'notice') {
  // The same for "What do you notice?": the whole story up to that moment, then the details. The answers go where scripts/exam.mjs looks for them: node scripts/exam.mjs score notice "1AC 2B ..." --as nora --show
  const only = flag('ids', '').split(',').filter(Boolean), pics = flag('pics', ''), Q = [], cold = path.join(root, '.work/cold'); fs.mkdirSync(cold, { recursive: true });
  for (const f of fs.readdirSync(path.join(root, 'content/scenes')).filter(f => f.endsWith('.txt') && f[0] !== '.' && (!only.length || only.includes(f.slice(0, -4))))) {
    const { scene: s } = parseScene(fs.readFileSync(path.join(root, 'content/scenes', f), 'utf8'), f); let hit = null; for (let t = 0; t < 300 && !hit; t++) { const L = []; live(s, L); hit = L[0]; }
    if (hit) Q.push({ id: s.id, title: fill(s.title), pick: hit.step.pick || 2, ask: fill(hit.step.prompt || 'What do you notice?'), before: [...page(s), ...hit.before], opts: mix(hit.step.opts.map(o => ({ t: fill(o.text), v: !!o.key, note: fill(o.note || '') }))) });
  }
  mix(Q); fs.writeFileSync(path.join(cold, `exam-notice-${who}.json`), JSON.stringify(Q)); if (pics) { fs.rmSync(pics, { recursive: true, force: true }); fs.mkdirSync(pics, { recursive: true }); Q.forEach((q, i) => { const p = path.join(root, '.work/looks', q.id + '.jpg'); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(pics, `${i + 1}.jpg`)); }); }
  Q.forEach((q, i) => console.log(`\n================ ${i + 1}. ${q.title} ================\n${q.before.join('\n')}\n\n   ${q.ask}  (pick ${q.pick})\n${q.opts.map((o, j) => `   ${letters[j]}  ${o.t}`).join('\n')}`));
} else if (A[0] === 'score') {
  const Q = JSON.parse(fs.readFileSync(file, 'utf8')); let best = 0, good = 0, n = 0, luck = 0; const miss = [];
  for (const m of (A[1] || '').matchAll(/(\d+)\s*([A-H])/gi)) { const q = Q[+m[1] - 1], o = q?.opts[letters.indexOf(m[2].toUpperCase())]; if (!o) continue; const top = Math.max(...q.opts.map(x => x.v)); n++; luck += q.opts.filter(x => x.v === top).length / q.opts.length; if (o.v === top) best++; else miss.push(`${m[1]}. ${q.id}, line ${q.line ?? '?'}: you got ${o.v} of ${top} for   ${o.t}\n      the best one here: ${q.opts.filter(x => x.v === top).map(x => x.t).join('   or   ')}`); if (o.v >= top * 0.7) good++; }
  const lv = {}; for (const m of (A[1] || '').matchAll(/(\d+)\s*([A-H])/gi)) { const q = Q[+m[1] - 1], o = q?.opts[letters.indexOf(m[2].toUpperCase())]; if (!o) continue; const top = Math.max(...q.opts.map(x => x.v)); for (const k of ['level ' + q.level, q.key ? 'the big ones' : 'the others']) { const x = (lv[k] ||= [0, 0, 0]); x[0]++; x[1] += o.v === top; x[2] += o.v >= top * 0.7; } } fs.writeFileSync(done, JSON.stringify({ n, best, good, luck, lv, picks: A[1] })); const pc = x => Math.round((100 * x) / n) + '%'; console.log(`${n} choices with the story: the best answer ${pc(best)}, at least a good one ${pc(good)}. Pure luck: ${pc(luck)}.`); console.log(miss.join('\n'));
} else if (A[0] === 'total') { const S = { n: 0, best: 0, good: 0, luck: 0 }, lv = {}; for (const f of fs.readdirSync(dir).filter(f => /^storyscore-/.test(f))) { const x = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); for (const k in S) S[k] += x[k]; for (const [k, v] of Object.entries(x.lv || {})) v.forEach((n, i) => ((lv[k] ||= [0, 0, 0])[i] += n)); } const pc = (x, n = S.n) => Math.round((100 * x) / n) + '%'; console.log(`${S.n} choices with the story: the best answer ${pc(S.best)}, at least a good one ${pc(S.good)}. Pure luck: ${pc(S.luck)}.`); console.log(Object.entries(lv).sort().map(([k, [n, b, g]]) => `${k} (${n}): best ${pc(b, n)}, good ${pc(g, n)}`).join('\n')); }
else console.log('show | score | total. See the top of the file.');
