// node scripts/closeups.mjs [id ...]            every close-up as a picture (dev build, PAGE=dist/x.html)  -> .work/closeups/<id>.png
// node scripts/closeups.mjs --play [id ...]     the real moment in the game, with the buttons            -> .work/closeups/<id>-play.png
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import puppeteer from 'puppeteer-core';
import { parseScene } from './scene-format.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, '.work/closeups'), A = process.argv.slice(2);
const flag = f => A.includes(f) && !!A.splice(A.indexOf(f), 1), play = flag('--play'), SIZE = (process.env.SIZE || '1280x800').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const looks = {};
for (const f of fs.readdirSync(path.join(root, 'content/scenes')).filter(f => f.endsWith('.txt') && f[0] !== '.')) {
  const { scene } = parseScene(fs.readFileSync(path.join(root, 'content/scenes', f), 'utf8'), f);
  const walk = L => { for (const s of L) { if (s.k === 'look') looks[scene.id] = s.opts.map(o => ({ t: o.text.toLowerCase(), key: !!o.key })); (s.opts || []).forEach(o => walk(o.steps || [])); } };
  for (const b of scene.order) walk(scene.beats[b]);
}
const prof = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || path.join(root, '.work'), 'cu-'));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: prof, protocolTimeout: 120000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', `--window-size=${SIZE.join(',')}`] });
let bad = 0;
try {
  const p = await b.newPage(); await p.setViewport({ width: SIZE[0], height: SIZE[1], deviceScaleFactor: play ? 1 : 1.5 }); p.on('pageerror', e => { bad++; console.log('ERROR', e.message.slice(0, 200)); });
  await p.goto(pathToFileURL(path.join(root, process.env.PAGE || 'dist/dev.html')).href); await p.waitForFunction('window.ready===true', { timeout: 90000 });
  const ids = (await p.evaluate(() => Object.keys(CLOSEUPS))).filter(x => !A.length || A.includes(x));
  for (const id of ids) {
    // Every spot has to belong to exactly one detail
    const words = await p.evaluate(id => [...[...closeupArt(id).matchAll(/data-s="([^"]+)"/g)].map(m => m[1]), ...(CLOSEUPS[id].loose || [])], id), L = looks[id] || [];
    for (const w of words) { const n = L.filter(o => o.t.includes(w)).length; if (n !== 1) { bad++; console.log(`WRONG ${id}: the spot "${w}" fits ${n} details`); } }
    for (const o of L) if (!words.some(w => o.t.includes(w))) { bad++; console.log(`WRONG ${id}: no spot for "${o.t}"`); }
    if (!play) {
      const box = await p.evaluate(id => { document.getElementById('cu-test')?.remove(); const d = document.createElement('div'); d.id = 'cu-test'; d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#33414b;display:grid;place-items:center'; d.innerHTML = closeupArt(id); document.body.appendChild(d); const s = d.querySelector('svg'), v = s.viewBox.baseVal; s.style.width = v.width * 1.2 + 'px'; s.style.height = v.height * 1.2 + 'px'; const r = s.getBoundingClientRect(); return { x: r.x - 16, y: r.y - 16, width: r.width + 32, height: r.height + 32 }; }, id);
      await new Promise(r => setTimeout(r, 160)); await p.screenshot({ path: path.join(out, id + '.png'), clip: box }); console.log(id); continue;
    }
    await p.evaluate(() => document.getElementById('cu-test')?.remove());
    const ok = await p.evaluate(async (id, BIG) => {
      const sleep = ms => new Promise(r => setTimeout(r, ms)), q = x => [...document.querySelectorAll('.pan ' + x)], rnd = L => L[Math.floor(Math.random() * L.length)];
      S.seen = { intro: true, adult: true, open: true, tips: { cam: 9, turn: 9, keys: true }, news: '4.0' }; Object.assign(S.set, { answer: 'lines', clock: false, notes: 'end', voice: false, text: 0.4, ...(+BIG > 1 ? { size: +BIG } : {}) });
      for (let turn = 0; turn < 6; turn++) {
        clock.k = 0.06; app.hub(); await sleep(300); for (let k = 0; k < 40 && document.body.dataset.page !== 'play'; k++) { void app.play(id); await sleep(150); }
        for (const t0 = Date.now(); Date.now() - t0 < 40000; await sleep(60)) {
          if (q('button.eye').length) { clock.k = 1; await sleep(1800); return true; } if (document.body.dataset.page !== 'play') break; const c = q('.cue'), g = q('.gutbtn'), h = q('.holdring')[0], i = q('input')[0];
          if (c.length) rnd(c).click(); else if (g.length) rnd(g).click(); else if (h) { h.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true })); await sleep(900); } else if (i) { i.value = '10'; (q('.say')[0] || q('button')[0])?.click(); }
        }
      } return false;
    }, id, process.env.BIG || 1);
    if (!ok) { bad++; console.log('NOT REACHED', id); continue; }
    await p.evaluate(() => { const e = document.querySelectorAll('.pan button.eye'); e[0].click(); e[1].dispatchEvent(new PointerEvent('pointerenter')); }); await new Promise(r => setTimeout(r, 200)); await p.screenshot({ path: path.join(out, id + '-play.png') });
    await p.keyboard.press('l'); await new Promise(r => setTimeout(r, 300)); await p.screenshot({ path: path.join(out, id + '-near.png') }); await p.keyboard.press('Escape');
    await p.evaluate(() => { document.querySelectorAll('.pan button.eye')[1].click(); [...document.querySelectorAll('.pan button.btn')].at(-1).click(); }); await new Promise(r => setTimeout(r, 400)); await p.screenshot({ path: path.join(out, id + '-told.png') }); console.log(id, 'played');
  }
} finally { await b.close().catch(() => {}); fs.rmSync(prof, { recursive: true, force: true }); }
console.log(bad ? `${bad} wrong` : 'all good'); process.exit(bad ? 1 : 0);
