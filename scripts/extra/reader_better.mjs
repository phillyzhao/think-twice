// node scripts/extra/reader_better.mjs           the wording rules (src/core/wording.ts) on 60 sentences: is the right part flagged, and does the rewrite keep what they meant?
// node scripts/extra/reader_better.mjs --scripts  also runs them over every option in content/scenes. A good option shouldn't be flagged as bad wording
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import esbuild from 'esbuild'; import { parseScene } from '../scene-format.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { outputFiles: [f] } = await esbuild.build({ entryPoints: [path.join(root, 'src/core/wording.ts')], bundle: true, write: false, format: 'esm' }); const { better, flagText } = await import('data:text/javascript;base64,' + Buffer.from(f.contents).toString('base64'));
// what they typed -> what it should say instead. null: nothing wrong with it. In (round brackets): there's no honest rewrite, so it says what to do.
const CASES = [
  ['sorry if i hurt you', 'sorry i hurt you'], ["I'm sorry if that hurt your feelings.", "I'm sorry that hurt your feelings."], ['sorry if you were upset', 'sorry i upset you'], ['im sorry if you got embarrassed tonight', 'im sorry i embarrassed you tonight'],
  ["i'm sorry you feel that way", "i'm sorry i made you feel that way"], ["I'm sorry I yelled, but you have to watch where you're going.", "I'm sorry I yelled."], ['sorry but you started it', 'sorry'],
  ['calm down', 'can we slow down for a second?'], ["calm down, we'll fix it", "can we slow down for a second? we'll fix it"], ['relax dad its fine', 'dad, can we slow down for a second? its fine'], ["we'll talk when you calm down", "we'll talk when we've both calmed down"],
  ['you always forget', 'you forgot it today'], ['You always yell at me.', 'You yelled at me just now.'], ['you never listen to me', "i wish you'd listen to me"], ['you never help with the dishes', "i wish you'd help with the dishes"], ["you're always late", "you're late today"],
  ['i know exactly how you feel', "i can kind of imagine. what's it like for you?"], ['i know how you feel, my dog died too', "my dog died too. what's it like for you?"],
  ['why did you do that', 'what happened?'], ['Why did you do that? You scared me.', 'What happened? You scared me.'], ['why didnt you tell me', 'i wish youd told me'], ['why are you so mad', "what's going on?"], ["why can't you just listen", 'can you listen?'],
  ['what is wrong with you', "what's going on?"], ['what were you thinking', 'what happened?'],
  ['you should talk to someone', 'do you want to talk to someone?'], ['You should call him and say sorry.', 'Do you want to call him and say sorry?'], ['you need to get over it', 'do you want to talk about it, or do something else for a while?'], ['you need to stop drinking', 'i want you to stop drinking'], ["you should've been more careful", "i wish you'd been more careful"],
  ["no offense but that's a dumb idea", "i think that's a dumb idea"], ["it's not a big deal", 'how big a deal is it for you?'], ["it's just a cookie", 'i can tell that cookie mattered to you'], ["you're overreacting", "i didn't know this was so big for you. what's going on?"],
  ['at least it was early', "that's really hard. i'm sorry"], ['im so sorry. at least he didnt suffer', 'im so sorry.'], ['everything happens for a reason', "i don't know what to say, but i'm here"], ['when i was your age we just dealt with it', '('], ["you're such an idiot", "i'm really mad right now"], ['shut up ray', 'ray, can you stop for a second?'],
  // nothing wrong with these
  ["okay, do-over. i'm gonna shut up, and you tell me", null], ["i'll tell you a dumb one", null], ['deal with it tomorrow', null], ["let's deal with it together", null], ['you should go, i got this', null],
  ["you should've seen it!", null], ['I always loved that', null], ['you always make me laugh', null], ['you never have to do that again', null], ['you never told me about dennis', null], ['Tell me why you did that', null], ['I was wrong, but I still think we should go.', null], ["I'm sorry, but I can't.", null],
  ['im sorry about your wife but i need the roof fixed this week', null], ['sorry if i woke you up', null], ['i need to calm down first', null], ["let's both calm down and go home ok?", null], ['can you at least call him', null], ['at least two weeks', null], ['why do you like it so much?', null], ['do you have to go?', null], ['you have to see this', null], ['what do you think you should do?', null], ["you're not stupid", null], ['im just saying how i feel', null], ["it's just a phone call. you can hang up whenever you want", null],
];
let bad = 0; const plain = t => t.replace(/[\u201c\u201d]/g, '').replace(/\u2019/g, "'");
for (const [typed, want] of CASES) {
  const got = better(typed), flagged = flagText(typed).filter(x => x.k === 'bad'), to = got[0]?.to ?? null, ok = want === null ? !got.length && !flagged.length : got.length === 1 && flagged.length === 1 && (want === '(' ? !/^\u201c/.test(to) : plain(to) === want); if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'WRONG'} ${typed}${got.map(b => `\n        [${b.from}] ${b.to}   (${b.why})`).join('')}${ok ? '' : `\n        wanted: ${want}`}`);
}
console.log(`${CASES.length} sentences, ${bad} wrong`);
if (process.argv.includes('--scripts')) {
  const dir = path.join(root, 'content/scenes'), sum = s => Object.values(s || {}).reduce((a, b) => a + b, 0), hits = []; let all = 0, good = 0;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f[0] !== '.')) { const { scene: sc } = parseScene(fs.readFileSync(path.join(dir, f), 'utf8'), f); const walk = l => l.forEach(s => { if (s.k === 'choice') { const best = Math.max(...s.opts.map(o => sum(o.score))) || 1; for (const o of s.opts) for (const t of [o.text, ...(o.alts || [])]) { const q = sum(o.score) / best; if (q >= 0.85) good++; if (flagText(t).some(x => x.k === 'bad')) { all++; if (q >= 0.85) hits.push(`${sc.id}: ${t}`); } } } (s.opts || []).forEach(o => walk(o.steps || [])); for (const k of ['held', 'left', 'right', 'wrong']) if (s[k]?.steps) walk(s[k].steps); }); for (const b of sc.order) walk(sc.beats[b]); }
  console.log(`\nin the scripts: ${all} options and paraphrases flagged, ${hits.length} of them good ones (out of ${good} good ones):\n  ${hits.join('\n  ')}`);
}
process.exitCode = bad ? 1 : 0;
