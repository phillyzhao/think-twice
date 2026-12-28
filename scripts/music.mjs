// node scripts/music.mjs [mood ...] [--roll]
//
// Reads the music without playing it, the way a teacher would with a red pen: wrong notes, voices that move in parallel, how much silence there is, whether two
// plays are ever the same, and whether a simulation's tune can be recognized when it comes back.
// --roll also writes a minute of each mood to .work/sound/music/roll.json, for a picture.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import esbuild from 'esbuild';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let home = root; while (!fs.existsSync(path.join(home, '.work/hf')) && path.dirname(home) !== home) home = path.dirname(home);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const file = path.join(root, 'dist', `music-check-${process.pid}.mjs`);
const contents = "export * from './src/core/compose'; export { MOODS } from './src/core/scores';";
await esbuild.build({ stdin: { contents, resolveDir: root, loader: 'ts' }, bundle: true, outfile: file, format: 'esm', logLevel: 'error' });
const { Composer, MOODS, chord } = await import(file).finally(() => fs.rmSync(file));
const names = process.argv.slice(2).filter(a => !a.startsWith('--')), moods = names.length ? names : Object.keys(MOODS);

/** A few minutes of one mood. */
function play(mood, theme, chance, heat = 0, secs = 240) {
  const c = new Composer(theme, chance), notes = [], verses = [], chords = [];
  c.mood(mood);
  let t = 0;
  while (t < secs) {
    const p = c.next(heat, 0), home = c.home();
    verses.push({ from: t, to: t + p.secs, tune: p.notes.filter(n => n.part === 'tune' && n.on !== 'chimes').map(n => ({ ...n, t: n.t + t })) });
    for (const n of p.notes) notes.push({ ...n, t: n.t + t });
    for (const x of p.chords) chords.push({ ...x, t: x.t + t, home });
    t += p.secs;
  }
  return { mood, notes, verses, chords, secs: t, home: c.home() };
}
const key = n => `${n.m}@${n.t.toFixed(1)}`;
const percent = (a, b) => (b ? Math.round((100 * a) / b) : 0);
let bad = 0;
const wrong = (...x) => { bad++; if (bad < 20) console.log('  WRONG', ...x); };

/** The shape of a tune: up or down, short or long, without saying which notes. */
const shape = L => L.slice(1).map((n, i) => Math.sign(n.m - L[i].m) + (n.t - L[i].t > 1.4 ? 'L' : n.t - L[i].t > 0.6 ? 'm' : 's'));
const triples = L => { const s = shape(L); return new Set(s.slice(2).map((_, i) => s.slice(i, i + 3).join(' '))); };
const alike = (a, b) => { const A = triples(a), B = triples(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };

console.log('            notes   silent   with a  keys       chord changes with    fingers move  tune fits   two plays  the tune comes back,');
console.log('mood        /min    for      tune    used       parallel 5ths, 8ves   on average    the chord   alike      compared with another one');
for (const mood of moods) {
  const M = MOODS[mood], runs = [];
  for (let theme = 1; theme <= 8; theme++) for (let chance = 1; chance <= 3; chance++) runs.push({ theme, chance, ...play(mood, theme * 7919, chance * 104729 + theme, [0, 0.8, -0.8][chance - 1]) });
  let notes = 0, secs = 0, silent = 0, sung = 0, verses = 0, parallel = 0, changes = 0, moves = 0, fits = 0, held = 0, low = 200, high = 0;
  for (const r of runs) {
    notes += r.notes.length; secs += r.secs; verses += r.verses.length; sung += r.verses.filter(v => v.tune.length).length;
    const heard = new Uint8Array(Math.ceil(r.secs * 4));
    for (const n of r.notes) {
      heard.fill(1, Math.floor(n.t * 4), Math.ceil((n.t + Math.min(n.d, n.on === 'strings' || n.on === 'trembling' ? 99 : 2.5)) * 4));
      low = Math.min(low, n.m); high = Math.max(high, n.m);
      if (!(n.v > 0 && n.v <= 1) || !(n.d > 0) || n.t < 0 || !Number.isFinite(n.t + n.d + n.v + n.m)) wrong(mood, 'broken note', JSON.stringify(n));
    }
    silent += heard.reduce((a, x) => a - x, heard.length) / 4;
    r.chords.forEach((c, i) => {
      const has = c.keys.map(k => (((k - c.home) % 12) + 12) % 12), def = chord(c.name);
      for (const k of has) if (!def.tones.includes(k) && k !== def.bass) wrong(mood, c.name, 'has a note that isn\'t in it');
      if (!i) return;
      const A = r.chords[i - 1].keys, B = c.keys;
      changes++; moves += (Math.abs(B[1] - A[1]) + Math.abs(B[2] - A[2]) + Math.abs(B[3] - A[3])) / 3;
      let p = false;
      for (let x = 0; x < 4; x++) for (let y = x + 1; y < 4; y++) { const g = (A[y] - A[x]) % 12, h = (B[y] - B[x]) % 12; if (g === h && (g === 0 || g === 7) && (B[x] - A[x]) * (B[y] - A[y]) > 0) p = true; }
      if (p) parallel++;
    });
    for (const v of r.verses) for (const n of v.tune) if (n.d > 0.9) {
      const c = r.chords.filter(x => x.t <= n.t + 0.15).pop(), pc = (((n.m - c.home) % 12) + 12) % 12;
      held++; if (chord(c.name).tones.includes(pc)) fits++;
    }
  }
  if (low < 38) wrong(mood, 'goes too low:', low);
  if (high > 91) wrong(mood, 'goes too high:', high);

  // Two plays of the same simulation: how many notes fall on the same key at the same time?
  let same = 0, pairs = 0;
  for (const a of runs) for (const b of runs) {
    if (a.theme !== b.theme || a.chance >= b.chance) continue;
    const A = new Set(a.notes.map(key));
    same += b.notes.filter(x => A.has(key(x))).length / b.notes.length; pairs++;
  }
  if (same / pairs > 0.15) wrong(mood, 'two plays are too much alike');

  // Is it still the same tune when it comes back? And how much would somebody else's tune look like it, by accident?
  let back = 0, backs = 0, other = 0, others = 0;
  const tunes = runs.map(r => ({ theme: r.theme, L: r.verses.filter(v => v.tune.length > 4).map(v => v.tune) }));
  tunes.forEach((r, i) => {
    const stranger = tunes[(i + 7) % tunes.length];
    for (let k = 1; k < r.L.length; k++) {
      back += alike(r.L[0], r.L[k]); backs++;
      if (stranger.theme !== r.theme && stranger.L[k]) { other += alike(r.L[0], stranger.L[k]); others++; }
    }
  });
  const cells = [
    mood.padEnd(10), String(Math.round((notes / secs) * 60)).padStart(5), `${percent(silent, secs)}%`.padStart(7), `${percent(sung, verses)}%`.padStart(9), `  ${low} to ${high}`,
    `${percent(parallel, changes)}%`.padStart(13), `${(moves / changes).toFixed(1)} keys`.padStart(23), (held ? `${percent(fits, held)}%` : '-').padStart(10),
    `${percent(same, pairs)}%`.padStart(11), `${percent(back, backs)}%, not ${percent(other, others)}%`.padStart(20),
  ];
  console.log(cells.join(' '));
}
if (process.argv.includes('--roll')) {
  const minute = moods.map(m => play(m, 7919 * 3, 5, 0, 60));
  fs.writeFileSync(path.join(home, '.work/sound/music/roll.json'), JSON.stringify(minute));
}
console.log(bad ? `${bad} WRONG` : 'no wrong notes');
process.exit(bad ? 1 : 0);
