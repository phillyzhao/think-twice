// node scripts/who-is-who.mjs [--all] [--from <another project folder>]
// Does everybody look like who they are? For every person in every simulation it compares
//   LOOK    the figure on the screen (src/data/cast.ts): a woman, a man, or neither; a child, a teenager, old
//   VOICE   what scripts/casting.py says about their voice: "A sixteen-year-old American girl"
//   WORDS   what the narrator and the questions call them: "she", "he", "your son"
// and lists everybody where two of those disagree, children with beards, children of yours who don't have your coloring, and
// people nobody described.
// --all prints everybody. --from reads the simulations and the voices of another copy of the project.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

import { parseScene } from './scene-format.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => {
  const i = process.argv.indexOf(k);
  return i < 0 ? null : process.argv[i + 1];
};

const from = arg('--from') || root, all = process.argv.includes('--all');

// ---------- what they look like ----------
const built = await esbuild.build({
  entryPoints: [path.join(root, 'src/data/cast.ts')], bundle: true, write: false, format: 'esm', target: 'es2022',
  logLevel: 'error'
});

const { lookFor, defaultPlayer, NAMES, PEOPLE } = await import(
  'data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64')
);

const sexOf = l => (l.fem > 0.6 ? 'she' : l.fem < 0.4 ? 'he' : 'they');

// ---------- what they sound like ----------
const NUM = {
  four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80
};

const voices = {};

{
  const py = fs.readFileSync(path.join(from, 'scripts/casting.py'), 'utf8');
  const body = py.slice(py.indexOf('CAST={'), py.indexOf('\nSAY='));
  for (const m of body.matchAll(/(?:'((?:[^'\\]|\\.)+)'|"([^"]+)"):\("((?:[^"\\]|\\.)*)"/g)) {
    const text = m[3];
    const first = text.split('.')[0].toLowerCase();
    const age = first.match(/([a-z]+)(?:-([a-z]+))?-year-old/); // "Neither very boyish nor girlish" is neither
    const sex =
      /neither/.test(text) ? 'they' :
      /\b(woman|girl|mom|grandmother|lady)\b/.test(text.toLowerCase()) ? 'she' :
      /\b(man|boy|dad|guy|businessman|salesman|mechanic)\b/.test(text.toLowerCase()) ? 'he' :
      null;
    voices[m[1] || m[2]] = { sex, age: age ? (NUM[age[1]] || 0) + (NUM[age[2]] || 0) : null };
  }
}

const ALIAS = { 'The old man': 'A man choking' };

// ---------- what the words say ----------
/** Every line the player reads that isn't somebody talking. */
function told(sc) {
  const out = [sc.before, sc.logline].filter(Boolean);

  const walk = steps => {
    for (const s of steps || []) {
      if (['nar', 'later'].includes(s.k)) out.push(s.text);
      if (s.prompt) out.push(s.prompt);

      for (const o of s.opts || [])
        if (o && typeof o === 'object') {
          if (!o.said && o.text) out.push(o.text);
          if (o.note) out.push(o.note);
          walk(o.steps);
        }

      for (const k of ['held', 'left', 'right', 'wrong']) if (s[k]) walk(s[k].steps);
    }
  };

  for (const b of sc.order) walk(sc.beats[b]);
  return out;
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Only what can't be about anybody else. "Bram's cut her off again" says nothing about Bram, so two kinds of sentences count:
 * somebody's own body or things ("Bram shakes his head", "Ferris gets his wrench"), and an introduction ("This is Meredith. She
 * runs operations").
 */
const OWN =
  '(?:own )?(?:head|eyes|hands?|face|arms?|coat|jacket|shoes|glasses|phone|bag|mouth|hair|shoulders?|feet|foot|legs?|nose|chin|lips|sleeves?|keys|breath|seat|chair|drink|glass|voice|cap|hat|pocket|pockets|wrench|toolbox|desk|car|purse|pen|coffee|sunglasses)';

function called(lines, people) {
  const count = Object.fromEntries(people.map(p => [p.key, { he: 0, she: 0, kin: null }]));
  for (const line of lines) {
    const S = line.split(/(?<=[.?!:])\s+/);
    S.forEach((s, i) => {
      for (const p of people) {
        const n = esc(p.name);
        const kin = s.match(new RegExp(`\\b${n}(?:'s| is|\u2019s) your (son|daughter|kid)\\b`));
        if (kin) count[p.key].kin = kin[1];

        const own = s.match(
          new RegExp(
            `\\b${n}(?:'s|\u2019s)?(?: (?!at |to |of |for |with |on |and |but |so |while |when |says |tells |asks |gives |hands |takes )[a-z'\u2019]+){1,2} (his|her) ${OWN}\\b`
          )
        );

        if (own) count[p.key][own[1] === 'his' ? 'he' : 'she']++;

        if (
          new RegExp(`^(?:This is|That's|That\u2019s|This is) ${n}[.,]`).test(s) &&
          !/\b(son|daughter|wife|husband|mom|dad|friend|sister|brother)\b/.test(s)
        ) {
          const next = (S[i + 1] || '').match(/^(He|She)\b/);
          if (next) count[p.key][next[1].toLowerCase()]++;
        }
      }
    });
  }
  return count;
}

// ---------- compare ----------
const dir = path.join(from, 'content/scenes'), wrong = [], table = [];
let people = 0;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f[0] !== '.');

for (const f of files) {
  const { scene: sc, errors } = parseScene(fs.readFileSync(path.join(dir, f), 'utf8'), f);
  if (!sc || !sc.cast) {
    console.error('cannot read', f, errors?.[0]);
    continue;
  }

  const cast = sc.cast.filter(c => c.id !== 'baby').map(c => ({
    c,
    key: c.id + (c.as || ''),
    name: c.as || NAMES[c.id] || c.id
  }));
  const words = called(told(sc), cast);

  for (const { c, key, name } of cast) {
    people++;

    const L = lookFor(c, defaultPlayer);
    const free = ['remy', 'date', 'avatar'].includes(c.id);
    const sex = sexOf(L);
    const v = voices[ALIAS[name] || name] || voices[c.id] || null;
    const w = words[key], n = w.he + w.she;

    const said = n >= 1 && Math.max(w.he, w.she) >= 3 * Math.min(w.he, w.she) ? (w.he > w.she ? 'he' : 'she') : null;
    const no = why => wrong.push(`${f.slice(0, -4).padEnd(28)} ${name.padEnd(28)} ${why}`);

    if (!free) {
      // Remy, dates and the player themselves are whatever the player picks
      if (v?.sex && v.sex !== sex && !(sex === 'they' || v.sex === 'they')) no(`sounds like "${v.sex}", looks like "${sex}"`);
      if (said && said !== sex && sex !== 'they') no(`the text says "${said}" (${w.he} he, ${w.she} she), looks like "${sex}"`);
      if (said && v?.sex && v.sex !== 'they' && said !== v.sex) no(`the text says "${said}", sounds like "${v.sex}"`);

      if (!NAMES[c.id] && !PEOPLE[name] && !v?.sex && !said && !(c.look || []).some(t => t === 'she' || t === 'he'))
        no('nobody says who this is: add "she" or "he" to the cast line');

      if (v?.age) {
        const a = v.age;
        const ok =
          { kid: a <= 12, teen: a >= 13 && a <= 18, adult: a >= 18 && a <= 60, older: a >= 44 && a <= 74, old: a >= 64 }[L.age];
        if (!ok) no(`sounds ${a}, looks ${L.age}`);
      }
    } else
      for (const pron of ['she', 'he']) {
        const q = sexOf(lookFor(c, { ...defaultPlayer, pron, fem: pron === 'she' }));
        if (q !== pron) no(`should look like "${pron}" when the player picks that`);
      }

    if (['kid', 'teen'].includes(L.age) && L.beard) no('a child with a beard');
    if (sex === 'she' && L.beard) no('a woman with a beard');

    if (w.kin || ['dot', 'cal'].includes(c.id))
      for (const skin of [0, 6]) {
        const q = lookFor(c, { ...defaultPlayer, skin, pskin: skin });
        const me = lookFor({ id: 'avatar' }, { ...defaultPlayer, skin, pskin: skin });
        if (q.skin.toLowerCase() !== me.skin.toLowerCase()) {
          no(`is your ${w.kin || 'child'}, but doesn't have your coloring`);
          break;
        }
      }

    if (all)
      table.push([
        f.slice(0, -4), name, `${sex} ${L.age}`, v ? `${v.sex || '?'} ${v.age || ''}` : '-',
        said || (n ? `${w.he}/${w.she}` : '-'),
        `${L.style}${L.hat ? '+' + L.hat : ''}${L.beard ? ' ' + (L.beardKind || 'stubble') : ''}, ${L.top}`
      ]);
  }
}

if (all)
  for (const r of table) console.log(r[0].padEnd(28), r[1].padEnd(28), r[2].padEnd(12), r[3].padEnd(8), r[4].padEnd(5), r[5]);

for (const l of [...new Set(wrong)].sort()) console.log('WRONG ', l);
console.log(`${people} people in ${files.length} simulations, ${new Set(wrong).size} wrong`);
process.exit(wrong.length ? 1 : 0);
