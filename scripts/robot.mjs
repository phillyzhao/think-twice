// node scripts/robot.mjs [until day] [minutes] [from day]  a new player with a fresh save clicks through whole days (dev build). Logs every page and catches errors.
// node scripts/robot.mjs mash [clicks] [seed]             somebody who clicks and types all over the place, leaves everything halfway, resizes and switches away. Then goes back to old days.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
if (process.argv[2] === 'mash') {
  const { mash } = await import('./extra/mash.mjs');
  process.exit(await mash(+(process.argv[3] || 2500), +(process.argv[4] || 1)));
}
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  prof = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || process.env.TMPDIR || path.join(root, '.work'), 'robot-'));
fs.mkdirSync(path.join(root, '.work/shots'), { recursive: true });
const days = +(process.argv[2] || 3), mins = +(process.argv[3] || 6), start = +(process.argv[4] || 1);
const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: prof, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 764 });
const errs = [];
p.on('pageerror', e => errs.push('PAGE ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + encodeURI(path.join(root, process.env.PAGE || 'dist/dev.html')));
await p.waitForFunction('window.ready===true', { timeout: 60000 });
await p.evaluate(() => {
  addEventListener('unhandledrejection', e => console.error('REJECTED ' + (e.reason?.stack || e.reason)));
  window.log = [];
  const rt = performance.now.bind(performance),
    t00 = rt();
  performance.now = () => t00 + (rt() - t00) * 12;
  const q = s =>
    [...document.querySelectorAll(s)].filter(e => {
      const r = e.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        !e.disabled &&
        !e.closest('.leaving') &&
        getComputedStyle(e).visibility !== 'hidden'
      );
    });
  const any = l => l[Math.floor(Math.random() * l.length)];
  let last = '',
    stuck = 0;
  const say = t => {
    if (t !== last) {
      last = t;
      stuck = 0;
      window.log.push(t);
    }
  };
  window.step = () => {
    const pg = q('.page').pop(),
      name = pg?.dataset.name || '?';
    stuck++;
    const sig =
      (q('.cap')[0]?.innerText || '') + '|' + (q('.pan')[0]?.innerText || '') + '|' + (q('.board')[0]?.innerText || '');
    if (sig !== window.__sig) {
      window.__sig = sig;
      stuck = 0;
    }
    if (stuck === 25 && !q('.scene,.board,.dbar').length) {
      const o = q('.page button').filter(b => !/leave|back|close/i.test(b.textContent));
      if (o.length) {
        say(name + ' picks: ' + o[0].textContent.trim().slice(0, 40));
        return o[0].click();
      }
    }
    if (stuck > 700) {
      window.log.push('STUCK on ' + name + ': ' + document.body.innerText.slice(0, 300).replace(/\s+/g, ' '));
      window.stuckAt = (window.stuckAt || 0) + 1;
      window.log.push(
        document
          .getElementById('ui')
          .innerHTML.replace(/src="data[^"]*"/g, '')
          .slice(0, 1500),
      );
      stuck = 0;
      const o = q('button');
      if (o.length) any(o).click();
      return;
    }
    const md = q('.modal button, dialog button');
    if (md.length) {
      const m = md.find(x => x.dataset.focus) || md.find(x => /btn/.test(x.className)) || md[0];
      say(`modal: ${m.textContent.trim().slice(0, 40)}`);
      return m.click();
    }
    if (q('.scene').length) {
      say('scene ' + (q('.scenename')[0]?.textContent || ''));
      const g = q('.gutbtn');
      if (g.length) return any(g).click();
      const num = q('.num input')[0];
      if (num) {
        num.value = '40';
        return q('.num .say')[0]?.click();
      }
      const c = q('.cues .cue');
      if (c.length) return any(c).click();
      const own = q('.own input')[0];
      if (own) {
        own.value = any(["I'm sorry, that was my fault.", 'What happened?', "It's fine.", "I'm right here."]);
        return q('.own .say')[0]?.click();
      }
      const pk = q('.peek');
      if (pk.length && !q('.holdring').length) return pk[0].click();
      const e = q('button.eye[aria-pressed=false]'),
        go = q('.choice .btn');
      if (go.length) return any(go).click();
      if (e.length) return any(e).click();
      const h = q('.holdring')[0];
      if (h && !window.__h) {
        window.__h = 1;
        h.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        setTimeout(() => {
          h.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
          window.__h = 0;
        }, 900);
        return;
      }
      const two = q('.choice button');
      if (two.length) return any(two).click();
      return;
    }
    const dh = q('.dhost')[0];
    if (dh) {
      say('drill ' + (q('.dhead b')[0]?.textContent || ''));
      return window.drillStep(dh, S.today && app.peek()?.endsWith('cues') ? 'cues' : '');
    }
    const box = q('input[type=checkbox]')[0];
    if (name === 'front' && box && !box.checked) {
      say('front: ticks 18+');
      return box.click();
    }
    const cand = q('[data-focus]').concat(q('.bigopt'), q('.btn.big'), q('.btn'));
    if (cand.length) {
      const t = cand[0].textContent.trim().slice(0, 50);
      say(`${name}: ${t}`);
      return cand[0].click();
    }
    const z = q('.where,.blk,.win,.nb,.sympad button,.gate,.names .chip,.seat,.tile,.cell,.nx');
    if (z.length) return any(z).click();
    const l = q('.nline')[0];
    if (l) {
      const r = l.getBoundingClientRect();
      l.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width * Math.random() }));
      return;
    }
  };
  clock.k = 0.02;
  S.set.voice = false;
  window.__iv = setInterval(() => {
    try {
      window.step();
    } catch (e) {
      console.error('robot', e.message);
    }
  }, 90);
});
if (start > 1) await p.evaluate(d => { seedSave(d - 1); S.seen.intro = S.seen.open = S.seen.adult = true; S.set.voice = false; }, start);
const seen = new Set();
const t0 = Date.now();
let shots = 0;
while (Date.now() - t0 < mins * 60000) { await new Promise(r => setTimeout(r, 600)); const s = await p.evaluate(() => ({ day: S.day, page: [...document.querySelectorAll('.page:not(.leaving)')].pop()?.dataset.name, n: window.log.length })); if (!seen.has(s.page) && shots < 14) { seen.add(s.page); shots++; await p.screenshot({ path: path.join(root, `.work/shots/robot_${shots}_${s.page}.jpg`), type: 'jpeg', quality: 80 }); } if (s.day > days) break; if (await p.evaluate('window.stuckAt')) { await p.screenshot({ path: path.join(root, '.work/shots/robot_stuck.jpg'), type: 'jpeg' }); break; } }
const r = await p.evaluate(() => ({ log: window.log, day: S.day, done: Object.keys(S.done).length, scenes: Object.keys(S.scenes).length, drills: Object.keys(S.drills).length, tests: Object.keys(S.tests), pins: Object.keys(S.pins || {}).length, xp: S.xp }));
console.log(r.log.join('\n'));
console.log(JSON.stringify({ ...r, log: undefined }), Math.round((Date.now() - t0) / 1000) + 's');
console.log('ERRORS', [...new Set(errs)].slice(0, 12));
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]);
b.process()?.kill('SIGKILL');
fs.rmSync(prof, { recursive: true, force: true });
