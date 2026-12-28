// Records the game's own sounds into files, without a speaker: a hidden Chrome renders them as fast as it can.
//
//   node scripts/hear.mjs music [mood ...] [--secs 40] [--theme 3] [--chance 5] [--heat 0.8]
//   node scripts/hear.mjs sfx|ui|rooms [name ...]
//   node scripts/hear.mjs mix the-call [mood ...] [--music 1] [--vol 0.9]
//        lines of a simulation over the music: the voices alone, the music alone, and everything together
//        (needs dist/voice/the-call.js; copy it from the project if it isn't there)
//
// Files go to .work/sound/out. scripts/loud.py measures them, and scripts/extra/listen.py says what they sound like.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import puppeteer from 'puppeteer-core';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let home = root;
while (!fs.existsSync(path.join(home, '.work/hf')) && path.dirname(home) !== home) home = path.dirname(home);
const out = path.join(home, '.work/sound/out');
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Builds a page with the sound code and nothing else: no 3D, no game. */
export async function soundPage() {
  const data = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
  const contents = `
    export * from './src/core/audio'; export * from './src/core/mixer'; export { sketch } from './src/core/music'; export { stretch } from './src/core/voices';
    export { S } from './src/core/state'; export { MOODS } from './src/core/scores';`;
  const built = await esbuild.build({
    stdin: { contents, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'iife', globalName: 'SOUND', target: 'es2022',
    define: { __DEV__: 'true', __NAME__: '"Sound"' }, logLevel: 'error',
  });
  const js = built.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const assets = { sfx: data('sfx.json'), walla: data('walla.json'), notes: data('notes.json'), rooms: data('rooms.json'), voices: data('voice-index.json') };
  const file = path.join(root, 'dist/sound.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><title>Sound</title><script>window.__A=${JSON.stringify(assets)}</script><script>${js}</script>`);
  return file;
}

/** Opens it in a hidden, muted Chrome. */
export async function openPage(file = null) {
  const profile = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || process.env.TMPDIR || root, 'sound-chrome-'));
  const browser = await puppeteer.launch({
    timeout: 120000, protocolTimeout: 240000, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile,
    args: ['--mute-audio', '--disable-gpu', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--disable-background-networking'],
  });
  const p = await browser.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await p.goto('file://' + encodeURI(file || await soundPage()));
  // Samples travel back as text: 16 bits each.
  await p.evaluate(() => {
    window.toText = a => {
      const o = new Int16Array(a.length);
      for (let i = 0; i < a.length; i++) o[i] = Math.max(-1, Math.min(1, a[i])) * 32767;
      const u = new Uint8Array(o.buffer);
      let s = '';
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(s);
    };
  });
  const close = async () => {
    await Promise.race([browser.close(), wait(6000)]); // Chrome sometimes takes forever to say goodbye when the Mac is busy
    browser.process()?.kill('SIGKILL');
    await wait(200);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  };
  return { p, errors, close };
}

/** Saves what toText() made as a WAV file: 16 bit, one channel, 44.1 kHz. */
export function save(name, text) {
  const pcm = Buffer.from(text, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.mkdirSync(out, { recursive: true });
  const f = path.join(out, name + '.wav');
  fs.writeFileSync(f, Buffer.concat([h, pcm]));
  return f;
}

const UI = ['tick', 'open', 'close', 'stamp', 'good', 'bad', 'build', 'fall', 'gather', 'page', 'bell', 'win', 'time'];
/** name: [place, weather, time of day] */
const ROOMS = {
  ...Object.fromEntries(['birds', 'crickets', 'street', 'car', 'bus', 'train', 'office', 'store', 'hospital', 'restaurant', 'bar', 'chapel', 'lab', 'room'].map(k => [k, [k, 'clear', 'day']])),
  night: ['room', 'clear', 'night'], rain: ['street', 'rain', 'day'], 'rain-indoors': ['room', 'rain', 'day'],
};
const RECORD = {
  async music(p, names, o) {
    for (const mood of names.length ? names : await p.evaluate(() => Object.keys(SOUND.MOODS))) {
      const how = { secs: o.secs || 40, theme: o.theme ?? 3, chance: o.chance ?? 5, heat: o.heat || 0 };
      save('music-' + mood, await p.evaluate(async (m, o) => toText(await SOUND.offline(() => SOUND.sketch(m, o.secs, o.theme, o.chance, o.heat), o.secs, 'music')), mood, how));
    }
  },
  async sfx(p, names) {
    for (const n of names.length ? names : await p.evaluate(() => Object.keys(SOUND.CAPTION)))
      save('sfx-' + n, await p.evaluate(async n => toText(await SOUND.offline(() => SOUND.sfx(n), 5.5, 'effects')), n));
  },
  async ui(p, names) {
    for (const n of names.length ? names : UI) save('ui-' + n, await p.evaluate(async n => toText(await SOUND.offline(() => SOUND.ui(n), 4, 'effects')), n));
  },
  async rooms(p, names) {
    for (const n of names.length ? names : Object.keys(ROOMS)) {
      const play = async (...where) => toText(await SOUND.offline(() => { SOUND.ambience(null); SOUND.ambience(...where); }, 14, 'rooms'));
      save('rooms-' + n, await p.evaluate(play, ...ROOMS[n]));
    }
  },
  async mix(p, [id, ...moods], o) {
    for (const mood of moods.length ? moods : ['tender']) {
      const r = await p.evaluate(async (id, mood, music, vol) => {
        Object.assign(SOUND.S.set, { music, vol });
        let pack = null;
        await SOUND.offline(async () => { pack = await SOUND.loadVoice(id); }, 0.1);
        if (!pack) throw new Error(`no voices for ${id} in dist/voice`);
        // Seven lines, half a second between them, the first one after three seconds of music.
        const at = [];
        let t = 3;
        for (const [key, [, secs]] of Object.entries(pack.at).filter(([, x]) => x[1] > 1.2).slice(3, 10)) { at.push([t, t + secs, key]); t += secs + 0.5; }
        const secs = Math.min(40, t + 5), lines = at.filter(x => x[1] < secs);
        const talk = key => () => { void SOUND.speak(id, key); return new Promise(r => setTimeout(r, 30)); };
        const later = lines.flatMap(([a, b, key]) => [[a, talk(key)], [b, () => SOUND.stopVoice()]]);
        const run = async only => toText(await SOUND.offline(() => (only === 'voices' ? 0 : SOUND.sketch(mood, secs, 3, 5, 0)), secs, only, { music, voices: vol }, later));
        return { secs, at: lines.map(x => x.slice(0, 2)), voices: await run('voices'), music: await run('music'), all: await run() };
      }, id, mood, o.music ?? 0.5, o.vol ?? 0.9);
      const name = `mix-${id}-${mood}` + (o.music ? `-music${o.music}` : '') + (o.vol ? `-voices${o.vol}` : '');
      for (const k of ['voices', 'music', 'all']) save(`${name}-${k}`, r[k]);
      fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify({ secs: r.secs, at: r.at }));
    }
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), o = {};
  for (let i = args.length - 1; i >= 0; i--) if (args[i].startsWith('--')) { o[args[i].slice(2)] = +args[i + 1]; args.splice(i, 2); }
  const [what, ...names] = args, t0 = Date.now();
  if (!RECORD[what]) { console.log('What should I record? ' + Object.keys(RECORD).join(', ')); process.exit(1); }
  const { p, errors, close } = await openPage();
  try { await RECORD[what](p, names, o); } finally { await close(); }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 6).join('\n'));
  console.log(`${what} ${names.join(' ')}: recorded in ${((Date.now() - t0) / 1000).toFixed(0)} s, into ${out}`);
  process.exit(errors.length ? 1 : 0);
}
