// node scripts/extra/reader_judge.mjs <tune|final> <from> <to>   step two of the honest test: now with the options, but before knowing what the game does with it.
// The judgments go in reader-judged.txt, one line per answer:   12a: 3 5 nice ask
//   a number      this option is a fair way to play what was typed: it means the same, or does the same thing to the other person, and their reaction makes sense
//   a kind        rude huh nice ask joke off quiet: none of the options is it, and this short reaction fits (see SPARE in docs/06-scene-format.md). `ask` is the kind for a question
//   ?             a sensible answer that nothing on the list says, or it could be two different things: asking "which one's closest?" is fair
// An answer can have several right outcomes. Everything that isn't listed is wrong.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), [, , half, from = 1, to = 999] = process.argv;
const T = Object.fromEntries(fs.readFileSync(path.join(here, 'reader-typed.txt'), 'utf8').split('\n').filter(l => /^\d+[ab]:/.test(l)).map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
for (const x of JSON.parse(fs.readFileSync(path.join(here, 'reader-test.json'), 'utf8')).filter(x => x.half === half && x.n >= +from && x.n <= +to)) {
  const last = x.log.filter(l => l.who).slice(-1)[0];
  console.log(`\n#${x.n} ${x.title} (to ${x.to})${last ? `  "${last.who}: ${last.text.slice(-110)}"` : ''}\n  ? ${x.prompt}`);
  x.opts.forEach((o, i) => console.log(`  ${i + 1}${o.silent ? '!' : ''} ${o.said ? '"' + o.t + '"' : o.t} <${o.m}> => ${(o.back[0] || '').slice(0, 100)}`));
  console.log(`  a) ${T[x.n + 'a']}\n  b) ${T[x.n + 'b']}`);
}
