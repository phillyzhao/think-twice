// node scripts/extra/reader_update.mjs [--train] [--check]
// Gets the reader ready for today's scripts and says whether it still understands people. One command, no questions asked, minutes.
//   --train   teaches it today's scripts first, on the graphics chip. Only when "new ways to say things" is a lot worse than in README.md
//   --check   changes nothing, only prints the numbers for the reader that's there now
// It only replaces data/reader.bin.gz when the new one is good enough. Otherwise it says what's wrong and leaves the old one.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inWords, judgeHalf, numbers, theReader } from './reader_test.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..'), work = path.join(root, '.work');
const now = path.join(root, 'data/reader.bin.gz'), fresh = path.join(work, 'reader-new.bin.gz'), choices = path.join(work, 'reader-choices.json');
/** How good it has to be on the honest test. A little below what it was when this was made (see README.md). */
const LIMITS = { tune: { asks: 0.22, right: 0.75 }, final: { asks: 0.2, right: 0.76 } };

/** The Python with PyTorch in it, here or in a folder further up (when this is somebody's working copy). */
function python() {
  if (process.env.PYTHON) return process.env.PYTHON;
  for (let dir = root; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const p = path.join(dir, '.work/ttsenv/bin/python');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Python with PyTorch. Say where it is: PYTHON=/path/to/python node scripts/extra/reader_update.mjs');
}
const run = (cmd, args) => new Promise((yes, no) => spawn(cmd, args, { stdio: 'inherit' })
  .on('error', no).on('exit', code => (code ? no(new Error(`${path.basename(args[0])} stopped with ${code}`)) : yes())));
/** 1 is fine, 2 is getting tight, 4 is when the Mac starts to choke. */
const pressure = () => { try { return +execFileSync('sysctl', ['-n', 'kern.memorystatus_vm_pressure_level']); } catch { return 1; } };

async function check(file) {
  const R = await theReader(file), out = {};
  for (const half of ['tune', 'final']) {
    out[half] = numbers(await judgeHalf(R, half));
    console.log(half === 'tune' ? 'The honest test, the half it was tuned on: ' : 'The honest test, the other half: ', inWords(out[half]));
  }
  return out;
}
const problems = n => Object.entries(LIMITS).flatMap(([half, l]) => [
  n[half].asks > l.asks && `it asks too often (${(100 * n[half].asks).toFixed(1)}% on the ${half} half, at most ${100 * l.asks}% is fine)`,
  n[half].right < l.right && `it's wrong too often (${(100 * n[half].right).toFixed(1)}% right on the ${half} half, it has to be ${100 * l.right}%)`,
].filter(Boolean));

if (process.argv.includes('--check')) {
  const bad = problems(await check(now));
  console.log(bad.length ? 'Not good enough: ' + bad.join(', ') : 'Good.');
  process.exit(bad.length ? 1 : 0);
}

fs.mkdirSync(work, { recursive: true });
for (let i = 0; pressure() > 1; i++) {
  if (!i) console.log('The Mac is short on memory right now. Waiting for that to pass.');
  await new Promise(r => setTimeout(r, 20000));
}
const start = Date.now();
await run(process.execPath, [path.join(here, 'reader_choices.mjs'), choices]);
await run('nice', ['-n', '10', python(), path.join(here, 'reader_train.py'), '--choices', choices, '--out', fresh, ...(process.argv.includes('--train') ? ['--steps', '300', '--device', 'mps'] : [])]);
const bad = problems(await check(fresh)), minutes = Math.round((Date.now() - start) / 60000);
if (bad.length) {
  console.log(`\nNOT good enough: ${bad.join(', ')}.\nThe old data/reader.bin.gz is still in place. The new one is ${path.relative(root, fresh)}.`);
  process.exit(1);
}
fs.copyFileSync(fresh, now);
fs.rmSync(fresh);
console.log(`\nGood. data/reader.bin.gz is new (${(fs.statSync(now).size / 1e6).toFixed(1)} MB), after ${minutes} minutes. Build the game to use it.`);
