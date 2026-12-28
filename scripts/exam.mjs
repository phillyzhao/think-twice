// The final exam for the simulations, for somebody who has never read them. Every part prints random questions and keeps the answers to itself.
//   node scripts/exam.mjs answers 80 [--level 1|2|3] [--quick no|only] --as anna     only the answers, no story: which one is best?         score: node scripts/exam.mjs score answers "1A 2C ..." --as anna
//   node scripts/exam.mjs notice 40 --as anna     what happened just before, and the details you can pick up: which ones matter?            score: ... score notice "1AC 2B ..." --as anna
//                                                 (add --show to see which ones were missed)
//   node scripts/exam.mjs minds 60 --as anna      the questions the game asks: does this one tell you what somebody is thinking?           score: ... score minds "3 17 40" --as anna   (the bad ones)
//   node scripts/exam.mjs said 80 --as anna       best answers, with the line before: would a real person say that?                         score: ... score said "5 12" --as anna        (the fake ones)
//   node scripts/exam.mjs endings --as anna       (nothing to answer) endings with the same score that cost different things, jumps of months, first lines
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { parseScene } from './scene-format.mjs'; import { play, total } from './scene-quality.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), A = process.argv.slice(2);
const flag = (name, d) => { const i = A.indexOf('--' + name); return i < 0 ? d : A.splice(i, 2)[1]; };
const who = flag('as', 'me'), level = +flag('level', 0), quick = flag('quick', ''), ONLY = flag('ids', '').split(',').filter(Boolean), dir = path.join(root, '.work/cold'); fs.mkdirSync(dir, { recursive: true });
const UNGRADED = new Set(['the-traffic-stop', 'the-hand', 'the-only-one', 'the-interpreter', 'elevator-out', 'visiting-hours']);
const words = { he: 'she', him: 'her', his: 'her', hisp: 'hers', himself: 'herself', husband: 'wife', He: 'She', Him: 'Her', His: 'Her', Himself: 'Herself', Parent: 'Mom', parent: 'mom', name: 'Sam' };
const fill = t => t.replace(/\{(\w+)\}/g, (m, k) => words[k] ?? m), shown = o => (o.said ? `"${fill(o.text)}"` : fill(o.text));
const mix = L => { for (let k = L.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [L[k], L[j]] = [L[j], L[k]]; } return L; };
const scenes = fs.readdirSync((process.env.SCENES || path.join(root, 'content/scenes'))).filter(f => f.endsWith('.txt') && f[0] !== '.').map(f => parseScene(fs.readFileSync(path.join(root, 'content/scenes', f), 'utf8'), f).scene)
  .filter(s => (!level || s.level === level) && (!ONLY.length || ONLY.includes(s.id)) && (quick === 'only' ? s.quick : quick === 'no' ? !s.quick : true));
/** Every step of a kind, with the last few things that were said or told before it. */
function all(kind) {
  const out = []; for (const s of scenes) { const seen = []; const walk = L => { for (const x of L) {
    if (x.k === 'say') seen.push(`${x.who === 'you' ? 'YOU' : fill(s.cast.find(c => c.id === x.who)?.as || x.who).toUpperCase()}: ${fill(x.text)}`); else if (x.k === 'nar') seen.push(fill(x.text)); if (x.k === kind) out.push({ s, x, before: seen.slice(-3) });
    (x.opts || []).forEach(o => walk(o.steps || [])); for (const k of ['held', 'left', 'right', 'wrong']) if (x[k]?.steps) walk(x[k].steps); } }; for (const b of s.order) walk(s.beats[b]); } return out;
}
const spread = (L, n) => { const by = {}; mix(L).forEach(q => (by[q.s.id] ||= []).push(q)); const out = []; while (out.length < n) { const left = mix(Object.values(by).filter(q => q.length)); if (!left.length) break; for (const q of left) { if (out.length < n) out.push(q.pop()); } } return mix(out); };
const file = part => path.join(dir, `exam-${part}-${who}.json`), letters = 'ABCDEFGH', pc = (a, b) => `${a} of ${b} (${Math.round((100 * a) / (b || 1))}%)`;

const [part, arg, given] = A;
if (part === 'answers') {
  const Q = spread(all('choice').filter(q => !UNGRADED.has(q.s.id) && q.x.opts.filter(o => !o.if).length > 2), +arg || 80).map(q => ({ id: q.s.id, level: q.s.level, key: !!q.x.key, opts: mix(q.x.opts.filter(o => !o.if).map(o => ({ t: shown(o), v: total(o), m: o.move }))) }));
  fs.writeFileSync(file('answers'), JSON.stringify(Q)); Q.forEach((q, i) => console.log(`\n${i + 1}.\n${q.opts.map((o, j) => `   ${letters[j]}  ${o.t}`).join('\n')}`));
} else if (part === 'notice') {
  const Q = spread(all('look'), +arg || 40).map(q => ({ id: q.s.id, pick: q.x.pick || 2, ask: fill(q.x.prompt), before: q.before, opts: mix(q.x.opts.map(o => ({ t: fill(o.text), v: !!o.key }))) }));
  fs.writeFileSync(file('notice'), JSON.stringify(Q)); Q.forEach((q, i) => console.log(`\n${i + 1}. ${q.before.map(b => '   ' + b).join('\n').trim()}\n   ${q.ask}  (pick ${q.pick})\n${q.opts.map((o, j) => `   ${letters[j]}  ${o.t}`).join('\n')}`));
} else if (part === 'minds') {
  const Q = spread(all('choice'), +arg || 60).map(q => ({ id: q.s.id, before: q.before.slice(-2), t: fill(q.x.prompt) })); fs.writeFileSync(file('minds'), JSON.stringify(Q)); console.log('A question may say what you can see and what was just said. It may not tell you what somebody else feels, wants or thinks, unless they just said so.'); Q.forEach((q, i) => console.log(`\n${i + 1}. (${q.before.join(' / ')})\n   ${q.t}`));
} else if (part === 'said') {
  const Q = spread(all('choice').filter(q => !UNGRADED.has(q.s.id)), +arg || 80).map(q => { const o = q.x.opts.filter(o => !o.if).sort((a, b) => total(b) - total(a))[0] || q.x.opts[0]; return { id: q.s.id, before: q.before.slice(-1), ask: fill(q.x.prompt), t: shown(o) }; }); fs.writeFileSync(file('said'), JSON.stringify(Q)); Q.forEach((q, i) => console.log(`\n${i + 1}. (${q.before.join(' ')}) ${q.ask}\n   -> ${q.t}`));
} else if (part === 'endings') {
  const jump = [], first = {}; for (const s of scenes) { const T = JSON.stringify(s.beats); if (/"k":"later"[^}]*"text":"[^"]*\b(?:months?|years?|spring|summer|next fall|in (?:January|February|March|April|May|June|July|August|September|October|November|December))\b/i.test(T)) jump.push(s.id); const x = s.beats[s.order[0]].find(q => ['say', 'nar', 'sfx'].includes(q.k)); first[x?.k] = (first[x?.k] || 0) + 1; } // Two good endings: play it many times and only ever pick answers that are (nearly) the best. If that can end in different ways, neither of them is "the" right one.
  const two = []; for (const s of scenes.filter(s => !UNGRADED.has(s.id))) { const ends = new Map(); for (let n = 0; n < 160; n++) { const r = play(s, (_, vis) => { const top = Math.max(...vis.map(total)), good = vis.filter(o => total(o) >= top * 0.85); return good[Math.floor(Math.random() * good.length)]; }, { style: s.role === 'parent' ? ['strict', 'easy', 'away', 'steady'][n % 4] : undefined }); ends.set(r.end, (ends.get(r.end) || 0) + 1); } const real = [...ends].filter(([, n]) => n >= 8).map(([e]) => e); if (real.length > 1) two.push(`${s.id} (${real.join(' / ')})`); } console.log(`two or more endings for somebody who answers well: ${two.length}\n   ${two.join('\n   ')}`);
  console.log('jump of months:', jump.length, jump.join(' ')); console.log('starts with:', first); console.log('simulations:', scenes.length);
} else if (part === 'score') {
  const Q = JSON.parse(fs.readFileSync(file(arg), 'utf8'));
  if (arg === 'answers') {
    const G = [...given.matchAll(/(\d+)\s*([A-H])/gi)].map(m => [+m[1] - 1, letters.indexOf(m[2].toUpperCase())]); const by = {}; let ok = 0, luck = 0, n = 0; const tricks = [];
    for (const [i, j] of G) { const q = Q[i]; if (!q?.opts[j]) continue; const top = Math.max(...q.opts.map(o => o.v)), hit = q.opts[j].v === top; n++; ok += hit; luck += q.opts.filter(o => o.v === top).length / q.opts.length; const b = (by['level ' + q.level] ||= [0, 0]); b[0] += hit; b[1]++; const k = (by[q.key ? 'the big ones' : 'the others'] ||= [0, 0]); k[0] += hit; k[1]++; if (hit) tricks.push(q.id); }
    console.log(`best answer found: ${pc(ok, n)}, pure luck would be ${Math.round((100 * luck) / n)}%. Goal: under 50%.`); for (const k of Object.keys(by).sort()) console.log(`   ${k}: ${pc(...by[k])}`);
    const m = {}; for (const q of Q) { const top = Math.max(...q.opts.map(o => o.v)); for (const o of q.opts) { const x = (m[o.m] ||= [0, 0]); x[1]++; if (o.v === top) x[0]++; } } console.log('how often each kind is best:', Object.entries(m).filter(([, x]) => x[1] > 9).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).map(([k, x]) => `${k} ${Math.round((100 * x[0]) / x[1])}% of ${x[1]}`).join(', '));
  } else if (arg === 'notice') {
    let found = 0, there = 0; for (const m of given.matchAll(/(\d+)\s*([A-H]+)/gi)) { const q = Q[+m[1] - 1]; if (!q) continue; there += Math.min(q.pick, q.opts.filter(o => o.v).length); for (const c of new Set(m[2].toUpperCase())) if (q.opts[letters.indexOf(c)]?.v) found++; } console.log(`telling details found: ${pc(found, there)}. Goal: 50 to 75%.`);
    if (process.argv.includes('--show')) for (const m of given.matchAll(/(\d+)\s*([A-H]+)/gi)) { const q = Q[+m[1] - 1]; if (!q) continue; const mine = [...new Set(m[2].toUpperCase())].map(c => letters.indexOf(c)), miss = q.opts.filter((o, i) => o.v && !mine.includes(i)), wrong = mine.filter(i => q.opts[i] && !q.opts[i].v).map(i => q.opts[i]); console.log(`${miss.length ? 'missed ' : 'ALL    '} ${q.id}${miss.length ? ': ' + miss.map(o => o.t).join(' + ') + '   took instead: ' + wrong.map(o => o.t).join(' + ') : ''}`); }
  } else { const bad = [...given.matchAll(/\d+/g)].map(m => +m[0]); console.log(`${arg}: ${pc(bad.length, Q.length)} marked. Goal: ${arg === 'minds' ? 'fewer than 3 of 60' : 'fewer than 5 of 80'}.`); bad.forEach(i => console.log(`   ${Q[i - 1]?.id}: ${Q[i - 1]?.t}`)); }
} else console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 7).map(l => l.replace('// ', '')).join('\n'));
