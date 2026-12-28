// robot.mjs mash: random clicks and keys all over the game, in three tabs of one Chrome. Real mouse clicks, so only things a mouse can reach.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  zz = ms => new Promise(r => setTimeout(r, ms));
const KEYS = [
  '1',
  '2',
  '3',
  '4',
  'Space',
  'Enter',
  'Escape',
  'Tab',
  'r',
  '-',
  '=',
  'ArrowLeft',
  'ArrowRight',
  'ArrowDown',
  '/',
  '?',
  'f',
  'j',
  'a',
];

export async function mash(clicks, seed0) {
  const prof = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || process.env.TMPDIR || root, 'mash-')),
    file = 'file://' + encodeURI(path.join(root, process.env.PAGE || 'dist/dev.html'));
  let wrong = 0;
  const b = await puppeteer.launch({
    protocolTimeout: 120000,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    userDataDir: prof,
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--mute-audio',
      '--no-first-run',
      '--autoplay-policy=no-user-gesture-required',
      '--allow-file-access-from-files',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  const one = async seed => {
    const c = await b.createBrowserContext(),
      p = await c.newPage(),
      errs = [];
    await p.setViewport({ width: 1280, height: 764 });
    let r = seed * 7919 + 1;
    const R = n => (r = (r * 16807) % 2147483647) % n;
    p.on('pageerror', e => errs.push('PAGE ' + e.message.slice(0, 200)));
    p.on(
      'console',
      m => m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text()) && errs.push(m.text().slice(0, 240)),
    );
    await p.evaluateOnNewDocument(() =>
      addEventListener('unhandledrejection', e => console.error('REJECTED ' + (e.reason?.stack || e.reason))),
    );
    await p.goto(file);
    await p.waitForFunction('window.ready===true', { timeout: 60000 });
    const ev = (f, ...a) => p.evaluate(f, ...a);
    await ev(() => {
      window.$q = s => [...document.querySelectorAll(s)].filter(e => !e.closest('.leaving,.out'));
      window.sleep = ms => new Promise(r => setTimeout(r, ms));
      seedSave(20);
      S.seen = { intro: true, adult: true, open: true, tips: {}, news: '4.0' };
      Object.assign(S.set, { voice: false, motion: false });
      engine.auto = false;
      engine.setQuality('low');
      engine.r.render = () => {};
      engine.build = () => {
        engine.comp = null;
      };
      engine.comp = null;
      engine.r.compileAsync = undefined;
      clock.k = 0.3;
      app.size();
      app.hub();
      window.trail = [];
      /** Something a mouse could really click right now. */
      window.target = k => {
        const L = $q('button:not(:disabled),summary,input,select').filter(e => {
          const q = e.getBoundingClientRect(),
            x = q.left + q.width / 2,
            y = q.top + q.height / 2,
            hit = document.elementFromPoint(x, y);
          return (
            q.width > 1 &&
            hit &&
            (hit === e || e.contains(hit)) &&
            !/Erase it all|Save a copy|Load a copy|Save it as a file/.test(e.textContent) &&
            e.type !== 'file'
          );
        });
        const e = L[k % L.length];
        if (!e) return null;
        const q = e.getBoundingClientRect();
        trail.push(
          document.body.dataset.page +
            ' click ' +
            (e.getAttribute('aria-label') || e.textContent || e.type).trim().slice(0, 40),
        );
        return [q.left + q.width / 2, q.top + q.height / 2];
      };
    });
    const pages = {},
      odd = [];
    let n = 0;
    const all = Math.ceil(clicks / 3);
    while (n < all) {
      n++;
      const x = R(100);
      if (x < 38) {
        const k = KEYS[R(KEYS.length)];
        await p.keyboard.press(k);
      } else if (x < 92) {
        const at = await ev(k => target(k), R(99991));
        if (at) {
          await p.mouse.click(...at);
          if (x < 46) await p.mouse.click(...at);
        }
      } // some of them twice
      else if (x < 95) await p.setViewport({ width: 700 + R(1200), height: 520 + R(700) });
      else if (x < 97)
        await ev(() => {
          Object.defineProperty(document, 'hidden', { value: true, configurable: true });
          document.dispatchEvent(new Event('visibilitychange'));
          setTimeout(() => {
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
          }, 60);
        });
      else await zz(40);
      if (n % 12 === 0) {
        const s = await ev(() => ({
          page: document.body.dataset.page,
          live: document.querySelectorAll('.page:not(.leaving)').length,
          buttons: $q('button:not(:disabled)').length,
          words: $q('.page')
            .map(e => e.innerText)
            .join('')
            .trim().length,
          popups: $q('.modal:not(.out)').length, // (one that's fading out doesn't count)
          frames: engine.onFrame.length,
        }));
        pages[s.page] = (pages[s.page] || 0) + 1;
        if (s.live !== 1 || !s.buttons || !s.words || s.popups > 1 || s.frames > 3 || s.page === 'oops')
          odd.push(JSON.stringify(s) + ' after ' + (await ev(() => trail.slice(-3).join(' > '))));
      }
    }
    // Is it still playable? And does going back to any day work?
    const after = await ev(async () => {
      clock.k = 1;
      for (let i = 0; i < 6; i++) {
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await sleep(120);
        const l =
          $q('.modal .btn').find(b => b.textContent === 'Leave') ||
          $q('.modal .x,.modal .btn')[0] ||
          $q('.dhead button')[0];
        l?.click();
        await sleep(350);
      }
      app.hub();
      await sleep(200);
      const o = [document.body.dataset.page];
      void app.drill('exact');
      await sleep(350);
      o.push(document.body.dataset.page);
      for (let i = 0; i < 2; i++) {
        $q('.dhead button')[0]?.click();
        await sleep(200);
      }
      void app.play('forty-dollars-over', 0);
      await sleep(900);
      o.push(document.body.dataset.page);
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await sleep(200);
      $q('.modal .btn')
        .find(b => b.textContent === 'Leave')
        ?.click();
      await sleep(700);
      const days = [];
      for (const d of [1, 2, 7, 10, 30, 45, 63, 89, 90, 5]) {
        S.day = d;
        S.today = null;
        app.hub();
        await sleep(40);
        const b = $q('.side .btn'),
          t = $q('.side')[0].innerText;
        if (!b.length) days.push(`day ${d}: no button`);
        if (/opens tomorrow/.test(t)) days.push(`day ${d}: "opens tomorrow", with limits off`);
      }
      S.done[90] = { t: 1, items: [], mins: 0 };
      S.day = 10;
      S.today = null;
      app.hub();
      await sleep(40);
      if (!/Day 10/.test($q('.side')[0].innerText)) days.push("after finishing day 90, day 10 can't be opened anymore");
      return [o.join(' > '), days];
    });
    if (after[0] !== 'hub > drill > play') odd.push('not playable afterwards: ' + after[0]);
    wrong += odd.length + errs.length + after[1].length;
    console.log(
      `seed ${seed}: ${n} random actions, pages seen ${Object.keys(pages).length}: ${Object.entries(pages)
        .map(([k, v]) => k + ' ' + v)
        .join(
          ', ',
        )}\n  odd: ${odd.length ? odd.slice(0, 4).join('\n       ') : 'nothing'}\n  errors: ${[...new Set(errs)].slice(0, 5).join('\n          ') || 'none'}\n  going back to old days: ${after[1].join('; ') || 'works'}`,
    );
    await c.close();
  };
  await Promise.all([0, 1, 2].map(i => one(seed0 + i)));
  await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]);
  b.process()?.kill('SIGKILL');
  fs.rmSync(prof, { recursive: true, force: true });
  console.log(wrong ? wrong + ' WRONG' : 'all good');
  return wrong ? 1 : 0;
}
