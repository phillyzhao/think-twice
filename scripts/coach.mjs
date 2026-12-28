// node scripts/coach.mjs [they|she|he]    every line the feedback in "Practice your own" can say, for one kind of person, to read through. It fails when one of them is broken.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build } from 'esbuild';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = await build({ entryPoints: [path.join(root, 'src/practice/coach.ts')], bundle: true, write: false, format: 'esm', platform: 'node' }), f = path.join(os.tmpdir(), `coach-${process.pid}.mjs`); fs.writeFileSync(f, out.outputFiles[0].text); const C = await import(f); fs.unlinkSync(f);
const KINDS = ['small talk', 'honest', 'question', 'sorry', 'owned up', 'offer', 'kind', 'calm no', 'joke', 'vague', 'excuse', 'pushy', 'lecture', 'blame', 'threat', 'insult'], WAYS = ['goes quiet', 'gets loud', 'makes jokes', 'cries', 'changes the subject', 'turns it around on me', 'says it\u2019s fine when it isn\u2019t', 'gets formal', 'agrees and then doesn\u2019t do it', 'is nice about it but won\u2019t budge', 'walks away'];
const SAID = ['What\'s the big deal?', 'I\'ll think about it.', 'My hands are tied.', 'What do you want me to do?', 'You never call me either.', 'I don\'t know.'], DIGS = ['wow, must be nice', 'same as when you left', 'you always do this', 'sorry, sorry, i mean it', 'kinda wanted to, i guess, talk', Array(50).fill('and').join(' ')];
let bad = 0; const broken = (t, many) => /undefined|NaN|\bnull\b|\s{2}|(?<!\.)\.\.(?!\.)|\bthey (?:is|was|has|goes|gets|says|makes|starts|changes|brings|stays|walks|wants|puts|asks|wasn't)\b|\b(?:she|he) (?:go|get|say|make|start|change|bring|stay|walk|want|put|ask|weren't|were|have) /i.test(t) || !/[.?!"]$/.test(t) || (many && /\b(?:herself|himself)\b/.test(t));
for (const pron of process.argv[2] ? [process.argv[2]] : ['she', 'he', 'they']) {
  const s = { name: 'Alex', who: 'my ex', pron, age: '34', what: '', want: '', ways: [], mood: 'normal', place: 'park' }, L = new Set(), add = (...t) => t.forEach(x => { if (x === undefined || !x) return; L.add(x); if (broken(x, pron === 'they')) { bad++; console.log('BROKEN: ' + x); } });
  for (const k of KINDS) for (let n = 0; n < 4; n++) { add(C.whyGood(s, 'x', k, [], '', n), C.whyGood(s, 'x', k, ['blame'], n ? 'early' : 'late', n), C.whyGood(s, 'i can do friday', k, [], 'there', n), C.whyGood(s, 'what is it like for you?', k, [], '', n)); const b = C.whyBad(s, 'x', k, ['x'], n); add(b.why, b.tip); }
  for (const d of DIGS) { const b = C.whyBad(s, d, 'honest', [d, d], 0); add(b.why, b.tip); }
  for (const a of [true, false]) { add(C.missed(s, a)); for (const g of [true, false]) for (let n = 0; n < 5; n++) add(C.secretNote(s, a, g, n)); }
  for (let n = 0; n < 4; n++) add(C.opener(s, 'I want the dog to stay with me.', n));
  const turn = (text, mood) => ({ from: 'them', text, mood }), show = p => add(`${p.when}, ${p.then}`.replace(/([^.?!"])$/, '$1.'), `${p.named}.`);
  for (const w of WAYS) for (let n = 0; n < 2; n++) show(C.plan({ ...s, ways: [w] }, [turn('Hey.'), turn('It was a long and normal day today, really.')], false, n)); show(C.plan(s, [turn('Hey.')], false, 0)); show(C.plan(s, [turn('Hey.')], true, 0));
  for (const t of SAID) show(C.plan(s, [turn('Hey.'), turn(t)], false, 0));
  if (process.argv[2]) console.log([...L].join('\n')); console.log(`${pron}: ${L.size} lines`);
}
console.log(bad ? `${bad} BROKEN` : 'all of them are whole sentences'); process.exit(bad ? 1 : 0);
