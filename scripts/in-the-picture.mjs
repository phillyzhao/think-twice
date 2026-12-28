/**
 * Does the picture show what the story talks about?   node scripts/in-the-picture.mjs [simulation ...] [--all]
 *
 * Goes through the narration of every simulation line by line and keeps track of which place it's in and which things are there: what the
 * room itself has, and what [show] brought and [hide] took away. Whenever a line says something is right there ("There's a cake on the
 * table") and it isn't, that line is reported. It's a list to look through, not a verdict: "the box in your head" is fine without a box.
 * Without --all it only counts what each simulation names most, which is usually what it's about.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseScene } from './scene-format.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), all = args.includes('--all'), only = args.filter(a => !a.startsWith('--'));

/** What people call a thing, and the things that count as it. */
const NAMES = {
  'crib': 'crib', '(?:birthday |wedding )?cakes?|cupcakes?': 'cake octopuscake sparkler homecake', 'casket|coffin': 'casket', 'cages?|carriers?': 'cages',
  'suitcases?|duffel': 'suitcase bag', 'backpack': 'backpack openbag', 'purse|handbag|tote|grocery bags?|paper bag|shopping bags?': 'bag purse backpack',
  'jacket|coat|hoodie|cardigan': 'coat jacket', 'shoes|sneakers|boots|slippers': 'shoes muddyshoes', 'moving boxes|cardboard box(?:es)?|boxes': 'boxes flatboxes',
  'flowers|bouquet|roses': 'flowers', 'presents?|gift': 'gift', 'envelopes?': 'envelope letter mail', 'laptop': 'laptop', '(?:his|her|their|your|the) phone': 'phone',
  'plates?': 'plate dishes dish cake pizza foil', 'lasagna|casserole': 'dish pan', 'pizza': 'pizza', 'beers?': 'beer bottles twobeers', 'wine|champagne': 'wine bottles wineglass',
  'coffee|coffees': 'coffee mug', 'pill bottles?|pills': 'pills pillrow', 'inhaler': 'inhaler', 'vape': 'vape', 'soccer ball|basketball|the ball': 'ball',
  'bike|bicycle': 'bike', 'the dog|a dog': 'dog olddog', 'the cat|a cat': 'cat', 'fish tank|aquarium|fishbowl': 'fishtank', 'tv|television': 'tv',
  'guitar': 'guitar', 'piano|keyboard': 'piano', 'microphone|the mic': 'microphone podium', 'podium': 'podium', 'wheelchair': 'wheelchair', '(?:her|his|a|the) walker': 'walker',
  '(?:her|his|a) cane': 'cane', 'police car|cop car|patrol car': 'policecar', 'broken glass|pieces of glass': 'brokenglass', 'candles?': 'candle cake', 'christmas tree': 'tree',
  'balloons?': 'balloons', 'printer|copier': 'printer', 'whiteboard': 'whiteboard', 'trophy|trophies': 'trophy', 'framed (?:photo|picture)|photo of|picture of': 'photo papers phone laptop',
  '(?:car |house )?keys': 'keys', 'cash|twenty-dollar bill|twenties|a twenty': 'money envelope', 'receipts?': 'receipt papers', '(?:wedding |engagement )?ring box': 'ring',
  'newspaper': 'newspaper', 'umbrella': 'umbrella', 'teddy bear': 'toy teddybear bedparts', 'blanket|quilt': 'blanket', 'stroller': 'stroller', 'calendar': 'calendar',
  'jar': 'jar', '(?:lasagna|baking|cake|frying|dirty) pan': 'pan dish', 'travel mug|mug': 'mug coffee', '(?:fruit|gift|laundry) basket': 'basket', 'pie': 'pie', 'the van|a van': 'van',
};
/** What every room has anyway, besides the things its builder put there. */
const ROOM = {
  livingroom: 'blanket photo tv', kitchen: 'mug coffee plate dishes', bedroom: 'blanket phone', kidroom: 'toy teddybear ball', nursery: 'crib toy blanket', hallway: 'coat shoes keys umbrella',
  office: 'laptop coffee whiteboard', meeting: 'laptop coffee papers tv whiteboard', bossoffice: 'laptop trophy photo', breakroom: 'coffee mug', bar: 'beer wine bottles tv', hotelbar: 'wine bottles',
  restaurant: 'plate candle wine', cafe: 'coffee mug', hospital: 'monitor', icu: 'monitor blanket', nursing: 'walker photo blanket', waitingroom: 'fishtank', chapel: 'podium flowers candle', classroom: 'laptop',
  store: 'boxes', stage: 'podium microphone', townhall: 'podium microphone crowd', field: 'ball', garage: '', carpark: '', car: 'phone',
};
/** Lines about another time or place don't have to be in the picture. */
const ELSEWHERE = /\b(used to|yesterday|last (?:week|night|month|year|time)|ago|once|remember|imagine|dream|later|tomorrow|next (?:week|day|morning)|was|were|had|wasn\u2019t|wasn't|didn\u2019t|didn't|never|no longer|isn\u2019t|isn't|would|could|if|text says|it says|on the phone)\b/i;

/** Which things a place's own code puts into it. */
function furnished() {
  const own = {};
  for (const f of ['homes', 'public', 'halls', 'outdoors', 'car']) {
    const file = path.join(root, 'src/three', f + '.ts');
    if (!fs.existsSync(file)) continue;
    let set = '';
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const starts = line.match(/^ {2}(\w+)(?:\(k|: k|: \(k)/) || line.match(/^(?:export )?function (\w+)\(k/);
      if (starts) set = starts[1];
      for (const m of line.matchAll(/put\(k, '(\w+)'/g)) (own[set] ||= new Set()).add(m[1]);
    }
  }
  return own;
}

const own = furnished(), files = fs.readdirSync(path.join(root, 'content/scenes')).filter(f => f.endsWith('.txt') && f[0] !== '.').sort();
const patterns = Object.entries(NAMES).map(([words, things]) => ({ re: new RegExp(`\\b(?:${words})\\b`, 'i'), things: things.split(' ') }));
let named = 0, missing = 0, sims = 0;
const report = [];
for (const file of files) {
  const { scene: sc } = parseScene(fs.readFileSync(path.join(root, 'content/scenes', file), 'utf8'), file);
  if (!sc || (only.length && !only.includes(sc.id))) continue;
  sims++;
  const gone = new Map();
  let there = new Set(), set = sc.set.name;
  const has = t => there.has(t) || own[set]?.has(t) || (ROOM[set] || '').split(' ').includes(t);
  const read = text => {
    if (ELSEWHERE.test(text)) return;
    for (const { re, things } of patterns) {
      const m = text.match(re);
      if (!m) continue;
      named++;
      if (things.some(has)) continue;
      const key = things[0], was = gone.get(key) || { n: 0, text, set, word: m[0] };
      was.n++;
      gone.set(key, was);
    }
  };
  const walk = steps => {
    for (const s of steps || []) {
      if (s.k === 'set') { set = s.name; there = new Set(); }
      if (s.k === 'show') there.add(s.id);
      if (s.k === 'hide') s.id ? there.delete(s.id) : there.clear();
      if (s.k === 'nar') read(s.text);
      for (const o of s.opts || s.items || []) { if (s.k === 'look' && o.text) read(o.text); walk(o.steps); }
      for (const k of ['held', 'left', 'right', 'wrong']) walk(s[k]?.steps);
    }
  };
  for (const beat of sc.order) walk(sc.beats[beat]);
  const list = [...gone].filter(([, g]) => all || g.n > 1).sort((a, b) => b[1].n - a[1].n);
  missing += list.length;
  if (list.length) report.push([sc.id, list]);
}
report.sort((a, b) => b[1][0][1].n - a[1][0][1].n);
for (const [id, list] of report) {
  console.log(id);
  for (const [thing, g] of list) console.log(`  ${thing.padEnd(12)} named ${g.n}x in ${g.set}: ${g.text.slice(0, 130)}`);
}
console.log(`\n${sims} simulations. Things named as if they're right there: ${named}. Not in the picture: ${missing}, in ${report.length} simulations.`);
