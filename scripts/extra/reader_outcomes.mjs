// node scripts/extra/reader_outcomes.mjs show [n]            what the game does with the test answers, in plain words, for somebody who then says if that's okay  -> also .work/reader-outcomes.json
// node scripts/extra/reader_outcomes.mjs score "3 17 40"      the numbers of the ones that weren't okay
// The goal: the game asks less than 20% of the time, and a fresh reader agrees with what it did at least 90% of the time.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { judgeHalf, theReader } from './reader_test.mjs'; import { parseScene } from '../scene-format.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), file = path.join(root, '.work/reader-outcomes.json'), [what, arg] = process.argv.slice(2);
const words = { he: 'she', him: 'her', his: 'her', hisp: 'hers', himself: 'herself', husband: 'wife', He: 'She', Him: 'Her', His: 'Her', Himself: 'Herself', Parent: 'Mom', parent: 'mom', name: 'Sam' }, fill = t => t.replace(/\{(\w+)\}/g, (m, k) => words[k] ?? m);
const spares = id => { const f = path.join(root, 'content/scenes', id + '.txt'); if (!fs.existsSync(f)) return []; const { scene } = parseScene(fs.readFileSync(f, 'utf8'), id), out = []; const walk = L => { for (const s of L) { if (s.k === 'spare') out.push(s); (s.opts || []).forEach(o => walk(o.steps || [])); } }; for (const b of scene.order) walk(scene.beats[b]); return out; };
const WHY = { rude: 'It took that as something mean.', huh: 'It took that as something nobody could understand.', nice: 'It took that as something nice, but nothing more.', ask: 'It took that as a question.', joke: 'It took that as a joke.', off: 'It took that as something that\u2019s got nothing to do with this.', quiet: 'It took that as saying nothing.' };

if (what === 'show') {
  const R = await theReader(), L = (await judgeHalf(R, 'final')).slice(0, +arg || 999); fs.writeFileSync(file, JSON.stringify(L.map(x => ({ id: x.id, did: x.did, right: x.right, sure: x.sure, typed: x.typed }))));
  L.forEach((x, i) => {
    const q = x.x, near = x.did === '?' ? q.opts.map((o, j) => [o, j]).slice(0, 3) : null, log = q.log.slice(-4).map(l => (l.who ? `${l.who}: ` : '') + l.text);
    let did; if (/^\d/.test(x.did)) did = `It played this for you: ${q.opts[x.did - 1].said ? `"${q.opts[x.did - 1].t}"` : q.opts[x.did - 1].t}`;
    else if (x.did === '?') did = 'It asked: "Which one\u2019s closest to what you mean?" and showed three things you could say, or you can say it again in your own words.';
    else { const s = spares(q.scene)[0], kind = x.did, line = s && Object.entries(s.lines || s.say || s).find(([k]) => k === kind)?.[1]; did = `${WHY[kind] || `It took that as "${kind}".`} The other person said${line ? `: "${fill(line.text || line)}"` : ' something back'} and you could answer again.`; }
    console.log(`\n${i + 1}. [${q.title}] ${log.join(' / ')}\n   The question: ${q.prompt}\n   You typed: ${x.typed}\n   What the game did: ${did}`);
  });
} else if (what === 'score') {
  const L = JSON.parse(fs.readFileSync(file, 'utf8')), bad = new Set([...(arg || '').matchAll(/\d+/g)].map(m => +m[0] - 1)), pc = (a, b) => `${Math.round((1000 * a) / b) / 10}%`, ok = (x, i) => !bad.has(i), of = f => { const S = L.map((x, i) => [x, i]).filter(([x]) => f(x)); return `${pc(S.filter(([x, i]) => ok(x, i)).length, S.length)} of ${S.length}`; };
  console.log(`${L.length} answers. Asks ${pc(L.filter(x => x.did === '?').length, L.length)}. Somebody who only saw what happened says it was okay: ${of(() => true)}`); console.log(`  when it played one of the options: ${of(x => /^\d/.test(x.did))}, when somebody reacted: ${of(x => /^[a-z]/.test(x.did))}, when it asked: ${of(x => x.did === '?')}`);
  for (const [a, b] of [[0, 0.5], [0.5, 0.7], [0.7, 0.9], [0.9, 1.01]]) console.log(`  sure ${a} to ${Math.min(1, b)}: ${of(x => x.did !== '?' && x.sure >= a && x.sure < b)}`);
  const same = L.filter((x, i) => ok(x, i) === x.right).length; console.log(`  agrees with the strict marks from before: ${pc(same, L.length)}`);
} else console.log('show | score');
