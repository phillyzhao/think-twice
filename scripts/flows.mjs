// node scripts/flows.mjs [group ...]   checks the promises the game makes to its player, by clicking through them (dev build).
// Groups: brain tests simulation inside replies listen own first find brief progress keys saves files windows play. Without a name, all of them, a few at a time in one Chrome.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import * as PHRASES from './find-phrases.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  tmp = process.env.TMP_PROFILE || process.env.TMPDIR || path.join(root, '.work'),
  prof = fs.mkdtempSync(path.join(tmp, 'flows-')),
  files = path.join(prof, 'files');
const file = 'file://' + encodeURI(path.join(root, process.env.PAGE || 'dist/dev.html')),
  KEY = 'understudy.save.1',
  zz = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({
  protocolTimeout: 300000,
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
let bad = 0;
const errs = [];

/** One group gets its own private window: its own storage, and a list of what went right and wrong. */
async function table(name) {
  const c = await b.createBrowserContext(),
    out = [],
    t = { c, out },
    more = [];
  t.ok = (what, x, got = '') => {
    if (!x) bad++;
    out.push((x ? 'ok    ' : 'WRONG ') + what + (got !== '' && got !== undefined ? `   (${got})` : ''));
  };
  /** A tab. `draw: false` doesn't paint the 3D picture, which is a lot faster. `before` runs in the page before the game does. */
  t.tab = async ({ w = 1440, h = 860, draw = false, before, arg, apart } = {}) => {
    // `apart`: with its own storage, in a window of its own. Tabs behind another one don't get to do much.
    const p = await (apart ? (more.push(await b.createBrowserContext()), more.at(-1)) : c).newPage();
    await p.setViewport({ width: w, height: h });
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message.slice(0, 260)));
    p.on(
      'console',
      m => m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text()) && p.errs.push(m.text().slice(0, 260)),
    ); // (voices that aren't there)
    if (before) await p.evaluateOnNewDocument(before, arg);
    p.open = async (wait = 60000) => {
      await p.goto(file);
      const up = await p.waitForFunction('window.ready===true', { timeout: wait }).then(
        () => true,
        () => false,
      );
      await p
        .evaluate(draw => {
          window.$q = s => [...document.querySelectorAll(s)].filter(e => !e.closest('.leaving,.out'));
          window.btn = t => $q('button').find(b => b.textContent.trim().startsWith(t));
          window.sleep = ms => new Promise(r => setTimeout(r, ms));
          if (window.engine) {
            engine.auto = false;
            engine.setQuality('low');
            if (!draw) {
              engine.r.render = () => {};
              engine.build = () => {
                engine.comp = null;
              };
              engine.comp = null;
              engine.r.compileAsync = undefined;
            }
          }
          /** Clicks through a simulation until `stop` is true. */
          window.drive = async (stop, ms = 60000) => {
            clock.k = 0.02;
            const t0 = Date.now();
            while (Date.now() - t0 < ms) {
              if (stop()) {
                clock.k = 1;
                return true;
              }
              const g = $q('.gutbtn')[0],
                c = $q('.cues .cue')[0],
                e = $q('button.eye'),
                n = $q('.num input')[0],
                pk = $q('.peek')[0],
                go = $q('.choice .btn')[0];
              if (g) g.click();
              else if (c) c.click();
              else if (n) {
                n.value = '40';
                $q('.num .say')[0].click();
              } else if (e.length && go?.disabled) e[0].click();
              else if (go) go.click();
              else if (pk) pk.click();
              else dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
              await sleep(20);
            }
            clock.k = 1;
            return false;
          };
        }, draw)
        .catch(() => {});
      return up;
    };
    p.ev = (f, ...a) => p.evaluate(f, ...a);
    /** Somebody who has played before. */
    p.played = (more = {}) =>
      p.ev(more => {
        S.seen = { intro: true, adult: true, open: true, tips: { cam: 9, turn: 9, keys: true }, news: window.newest };
        S.set.voice = false;
        S.set.motion = false;
        Object.assign(S.set, more);
        app.size();
      }, more);
    /** Waits until a pop-up is open. */
    p.popup = () =>
      p
        .waitForFunction(() => document.querySelector('.modal:not(.out) button'), { timeout: 9000 })
        .then(
          () => zz(120),
          () => {},
        );
    p.where = () => p.ev(() => document.body.dataset.page);
    t.last = p;
    return p;
  };
  t.done = async () => {
    for (const x of [c, ...more]) {
      for (const p of await x.pages()) errs.push(...(p.errs || []).map(e => name + ': ' + e));
      await x.close();
    }
  };
  return t;
}

const G = {};
// ---------- the brain page ----------
G.brain = async ({ ok, tab }) => {
  const p = await tab({ draw: true }),
    { ev } = p;
  await p.open();
  await p.played();
  await ev(() => app.hub());
  await zz(700);
  const ctx = s =>
    ev(s => {
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      document.querySelector(s).dispatchEvent(e);
      return e.defaultPrevented;
    }, s);
  ok('right-click on the brain opens no menu', await ctx('#gl'));
  ok('right-click on text opens no menu', await ctx('.call b'));
  await p.mouse.move(700, 430);
  for (let i = 0; i < 9; i++) await p.mouse.wheel({ deltaY: 120 });
  await zz(1500);
  const dist = () => ev(() => +getBrain().camera.position.z.toFixed(2));
  const d0 = await dist();
  await ev(() => btn('Take it apart').click());
  await zz(2200);
  const d1 = await dist();
  ok('taking it apart keeps the zoom', Math.abs(d1 - d0) < 0.25, `${d0} then ${d1}`);
  await ev(() => btn('Put it back').click());
  await zz(1800);
  const d2 = await dist();
  ok('putting it back keeps the zoom', Math.abs(d2 - d0) < 0.25, String(d2));
  await zz(500);
  await p.open();
  await ev(() => app.hub());
  await zz(1800);
  ok('the zoom is remembered after a restart', Math.abs((await dist()) - d0) < 0.25, String(await dist()));
  // no limits
  ok('daily limits start off', await ev(() => S.set.limits === false));
  const locked = () =>
    ev(async () => {
      let n = 0,
        all = 0;
      for (const r of [...document.querySelectorAll('.legendlist button')]) {
        r.click();
        await sleep(30);
        n += document.querySelectorAll('.area .lock').length;
        all += [...$q('.area')[0].querySelectorAll('.row')].filter(
          x =>
            x.closest('li').querySelector('.fav').getAttribute('aria-label') &&
            getContent().scenes.some(
              s => x.querySelector('b').textContent.replace(/\W/g, '') === s.title.replace(/\W/g, ''),
            ),
        ).length;
      }
      return [n, all, getContent().scenes.length];
    });
  const L = await locked();
  ok('every simulation is open and listed', L[0] === 0 && L[1] === L[2], `${L[0]} locked, ${L[1]} of ${L[2]} listed`);
  await ev(() => {
    S.set.limits = true;
    app.hub();
  });
  await zz(300);
  const L2 = await locked();
  ok('with limits on, most are locked', L2[0] > 60, `${L2[0]} locked`);
  await ev(() => {
    S.set.limits = false;
    app.hub();
  });
  const day = await ev(async () => {
    const d0 = S.day;
    S.today = null;
    await app.closeDay();
    const a = S.day,
      t = $q('.closed .btn')[0].textContent;
    await app.closeDay();
    return [d0, a, S.day, t];
  });
  ok('you can do several days in one sitting', day[2] === day[0] + 2 && /^Start day/.test(day[3]), day.join(', '));
  await ev(async () => {
    S.day = 1;
    S.today = null;
    S.done = {};
    await app.closeDay();
    S.day = 1;
    S.today = null;
    await app.closeDay();
  });
  ok('doing an old day over still moves on', await ev(() => S.day === 2));
  // colors
  await ev(() => {
    app.settings();
    const r = $q('.set').find(x => /Brain colors/.test(x.textContent));
    [...r.querySelectorAll('button')].find(x => x.textContent === 'Off').click();
    app.hub();
  });
  await zz(2500);
  ok(
    'brain colors off: plain brain, with names on the areas',
    await ev(() => getBrain().mono && document.body.classList.contains('mono') && $q('.pinn.nm').length >= 6),
    await ev(() => $q('.pinn.nm').length + ' names showing'),
  );
  await ev(() => {
    S.set.colors = true;
    app.hub();
  });
  await zz(300);
  ok('...and back on', await ev(() => !getBrain().mono && !document.body.classList.contains('mono')));
  ok(
    'the old names are gone',
    await ev(() => {
      const L = [];
      for (const f of [
        'hub',
        'settings',
        'sources',
        'progress',
        'tests',
        'program',
        'journal',
        'front',
        'find',
        'news',
      ]) {
        app[f]();
        L.push(document.title + ' ' + document.body.innerText);
      }
      return !/dry run|understudy/i.test(L.join(' '));
    }),
    await ev(() => document.title),
  );
  // the card that says what's in an area
  await ev(() => {
    document.querySelectorAll('.modal').forEach(m => m.remove());
    app.hub();
  });
  await zz(300);
  const card = await ev(() => {
    document.querySelector('.legendlist [data-r=cerebellum]').dispatchEvent(new MouseEvent('mouseenter'));
    const t = $q('.rtip')[0];
    return [t.classList.contains('on'), t.innerText.replace(/\s+/g, ' ')];
  });
  ok(
    'pointing at an area says what\u2019s in it',
    card[0] && /raising kids/i.test(card[1]) && /\d+ simulations/.test(card[1]),
    card[1],
  );
  // reduced motion (with the mouse somewhere else: it also stops when you point at it)
  await p.mouse.move(3, 850);
  const spin = async () => {
    const a = await ev(() => getBrain().yaw);
    await zz(1500);
    return Math.abs((await ev(() => getBrain().yaw)) - a);
  };
  await ev(() => {
    S.set.motion = true;
    app.size();
    app.hub();
    // It waits a few seconds after the last time somebody touched it. Not here.
    Object.defineProperty(getBrain(), 'lastTouch', { get: () => -1e9, set() {} });
    getBrain().tYaw = null;
    getBrain().setOpen(false); // taken apart, it stays where it is
  });
  await p.waitForFunction(() => getBrain().open < 0.05, { timeout: 8000 }).catch(() => {});
  const state = await ev(() => {
    const { autoSpin, hover, selected, open, drag } = getBrain();
    return JSON.stringify({ autoSpin, hover, selected, open, drag, paused: engine.paused, page: document.body.dataset.page });
  });
  const turning = await spin();
  await ev(() => {
    S.set.motion = false;
    app.size();
    app.hub();
    getBrain().tYaw = null;
  });
  await zz(300);
  const still = await spin();
  ok(
    'with big animations reduced, the brain doesn\u2019t turn by itself',
    turning > 0.05 && still < 0.005,
    `${turning.toFixed(3)} with, ${still.toFixed(3)} without${turning > 0.05 ? '' : ', ' + state}`,
  );
};
// ---------- the tests, and the parenting quiz ----------
G.tests = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await p.played();
  await ev(() => app.tests());
  await zz(300);
  ok('the baseline test can be taken now', await ev(() => !!btn('Take it now') && !btn('Take it now').disabled));
  const take = () =>
    ev(async () => {
      const rt = performance.now.bind(performance),
        t0 = rt();
      performance.now = () => t0 + (rt() - t0) * 12;
      clock.k = 0.02;
      app.test();
      await sleep(200);
      $q('.modal .btn')[0].click();
      for (let i = 0; i < 1800; i++) {
        await sleep(30);
        const m = $q('.modal .btn')[0];
        if (m) {
          m.click();
          continue;
        }
        if (document.body.dataset.page === 'tres') {
          clock.k = 1;
          performance.now = rt;
          return $q('.sheet h1')[0].textContent;
        }
        const h = $q('.dhost')[0];
        if (h) drillStep(h, /say/.test($q('.dhead b')[0]?.textContent || '') ? 'cues' : '');
      }
      return 'never finished on ' + document.body.dataset.page;
    });
  const t1 = await take();
  ok('...and finished', /starting/.test(t1), t1);
  const t2 = await take();
  ok('...and taken again right after, with a comparison', t2 === 'Then and now', t2);
  const quiz = await ev(async () => {
    app.quiz();
    for (let i = 0; i < 8; i++) {
      await sleep(60);
      const q = $q('.qopts .cue');
      q[0].click();
    }
    await sleep(250);
    return [
      $q('.sheet h1')[0].textContent,
      Object.values(S.par.quiz).reduce((a, b) => a + b, 0),
      $q('.pmap svg').length,
    ];
  });
  ok('the parenting quiz gives a result and a map', quiz[1] === 8 && quiz[2] === 1, quiz[0]);
};
// ---------- a simulation: leave halfway, come back to the same line, then the summary ----------
G.simulation = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await p.played({ answer: 'lines', auto: false });
  const drive = stop => ev(stop => drive(() => eval(stop)), stop);
  await ev(() => {
    S.way = 2;
    for (const k of Object.keys(S.skill)) S.skill[k] = { v: 50, n: 9, got: 10, best: 20, seen: 24, own: 1 };
    void app.play('forty-dollars-over', 0);
  });
  await zz(500);
  await drive("S.spot && S.spot.tape.length >= 3 && $q('.cues .cue').length > 0");
  const before = await ev(() => $q('.ask')[0]?.textContent);
  ok(
    'right-click inside a simulation does nothing',
    await ev(async () => {
      const r = $q('.scene')[0],
        q0 = $q('.ask')[0]?.textContent;
      for (const t of ['pointerdown', 'pointerup'])
        r.dispatchEvent(new PointerEvent(t, { bubbles: true, button: 2, clientX: 700, clientY: 300 }));
      await sleep(200);
      return $q('.ask')[0]?.textContent === q0;
    }),
  );
  await ev(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  await zz(300);
  await ev(() => btn('Leave').click());
  await zz(1200);
  await p.open();
  ok(
    'after leaving and restarting, it offers to pick up there',
    await ev(() => !!btn('Pick up')),
    await ev(() =>
      $q('.frow .btn')
        .map(b => b.textContent)
        .join(' / '),
    ),
  );
  await ev(() => {
    clock.k = 0.05;
    btn('Pick up').click();
  });
  await p.waitForFunction(() => document.querySelector('.ask'), { timeout: 30000 }).catch(() => {});
  await zz(400);
  const after = await ev(() => $q('.ask')[0]?.textContent);
  ok('...and it lands on the same question', before && before === after, `${before} / ${after}`);
  await drive("document.body.dataset.page === 'report'");
  await zz(500);
  const rep = await ev(() => ({
    closed: $q('.report .drops>.drop').every(d => !d.open || d.querySelector('.idea')),
    n: $q('.report .drops>.drop').length,
    h: $q('.report')[0].offsetHeight,
    words: $q('.report')[0].innerText.split(/\s+/).length,
    spot: S.spot,
  }));
  ok(
    'the summary is all drop-downs, closed',
    rep.closed && rep.n >= 6,
    `${rep.n} drop-downs, ${rep.words} words showing, ${rep.h}px tall`,
  );
  ok('finishing clears the saved spot', !rep.spot);
  ok(
    '"Open all" opens them, "Close all" closes them',
    await ev(async () => {
      const D = $q('.report .drops>.drop'),
        a = $q('.report .dall')[0];
      a.click();
      await sleep(60);
      const o = D.every(d => d.open) && /Close/.test(a.textContent);
      a.click();
      await sleep(60);
      return o && D.every(d => !d.open);
    }),
  );
  ok(
    'the summary has a star',
    await ev(() => {
      const f = $q('.report .fav')[0];
      f.click();
      return !!S.stars['scene:forty-dollars-over'] && f.getAttribute('aria-pressed') === 'true';
    }),
  );
  ok(
    'it wrote down what moved which skill',
    await ev(() => S.moved.some(m => m.by === 'scene:forty-dollars-over')),
    await ev(() => S.moved.map(m => m.k + ' ' + m.d).join(', ')),
  );
};
// ---------- the first screens ----------
G.first = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await ev(() => {
    S.set.motion = false;
    app.size();
  });
  ok(
    'Start says what it\u2019s waiting for',
    (await ev(() => $q('.frow .btn')[0].textContent)) === 'Check the box to start',
  );
  await ev(() => $q('.frow .btn')[0].click());
  await zz(100);
  ok(
    '...and takes you to the box',
    await ev(() => document.activeElement.type === 'checkbox' && document.body.dataset.page === 'front'),
  );
  await ev(() => btn('Leave some topics out').click());
  await zz(250);
  await ev(() => {
    $q('.modal .topics input')[1].click();
    btn('Done').click();
  });
  await zz(300);
  ok(
    'topics can be left out right there',
    await ev(() => S.set.skip.length === 1 && /Leaving out 1 topic/.test($q('.outs')[0].textContent)),
    await ev(() => $q('.outs')[0].textContent),
  );
  await ev(() => {
    S.set.skip = [];
  });
  await ev(() => $q('.frow input')[0].click());
  ok('...then it says Start', (await ev(() => $q('.frow .btn')[0].textContent)) === 'Start');
  await ev(() => $q('.frow .btn')[0].click());
  await zz(500);
  ok('the first question is who you are', (await p.where()) === 'who');
  // three sizes: nothing to scroll, and the button to go on in view
  for (const [w, h] of [
    [820, 560],
    [1100, 700],
    [1440, 860],
  ]) {
    await p.setViewport({ width: w, height: h });
    const L = await ev(async () => {
      const o = [];
      for (const [f, a] of [['front'], ['who', true], ['people', true], ['begin2'], ['begin3']]) {
        app[f](a);
        await sleep(160);
        const s = $q('.stepbody,.ftop')[0],
          g = [...$q('.stepgo .btn,.frow .btn,.bigopt')],
          r = g.map(x => x.getBoundingClientRect());
        if (s.scrollHeight > s.clientHeight + 2) o.push(f + ' scrolls');
        if (!g.length || r.some(q => q.bottom > innerHeight || q.top < 0)) o.push(f + ': the button is out of view');
      }
      return o;
    });
    ok(`getting started without scrolling at ${w}x${h}`, !L.length, L.join(', '));
  }
  await ev(() => {
    app.people(true);
    btn('They').click();
  });
  ok(
    'your partner can be they, with a look and a voice you pick',
    await ev(() => {
      $q('.remys button')[1].click();
      return S.player.pron === 'they' && S.player.partner === 'yes' && S.player.plook === 'he';
    }),
  );
  await ev(() => {
    btn('I don\u2019t have a partner').click();
    btn('I don\u2019t have kids').click();
  });
  ok('...or nobody, and no kids', await ev(() => S.player.partner === 'no' && S.player.kids === 'no'));
  const later = await ev(async () => {
    S.seen.intro = true;
    app.hub('insula');
    await sleep(200);
    const h = $q('.area h3').map(x => x.textContent),
      rows = $q('.area .rows'),
      last = [...rows[rows.length - 1].querySelectorAll('b')].map(x => x.textContent);
    return [h.join(', '), last.join(', ')];
  });
  ok(
    'then those simulations go to the back, as practice for later',
    /Practice for later$/.test(later[0]) && /The Call/.test(later[1]),
    later[1],
  );
  const menu = () => ev(() => $q('.moremenu')[0].textContent);
  await ev(() => app.hub());
  await zz(200);
  ok('"Practice your own" is in the menu', /Practice your own/.test(await menu()));
  await ev(() => {
    window.kept = app.own;
    delete app.own;
    app.hub();
  });
  await zz(200);
  ok('...but not when there is no such page', !/Practice your own/.test(await menu()));
  await ev(() => {
    app.own = kept;
  });
};
// ---------- finding something ----------
G.find = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await p.played();
  await ev(() => app.hub());
  await zz(200);
  await p.keyboard.press('/');
  await zz(300);
  ok(
    'pressing / opens the search, ready to type',
    await ev(() => document.body.dataset.page === 'find' && document.activeElement.matches('.findbox')),
  );
  const all = Object.values(PHRASES).flat(),
    miss = await ev(
      all =>
        all
          .map(([q, right]) => [q, findIds(q), right])
          .filter(([, got, right]) => !right.includes(got[0]) || !got.includes(right[0]))
          .map(([q, got]) => `${q}: ${got.join(', ')}`),
      all,
    );
  ok(
    `${all.length} things people say find the right simulation`,
    !miss.length,
    miss.slice(0, 5).join(' | ') || 'the best one in the first five, and something right on top, every time',
  );
  await p.keyboard.type('my boss yells at me');
  await zz(400);
  const shown = await ev(() => $q('.found .row b').map(x => x.textContent));
  ok('typing shows them', shown[0] === 'Everyone Saw It', shown.slice(0, 4).join(', '));
  await p.keyboard.press('ArrowDown');
  ok('the arrow key goes from the box to the first one', await ev(() => document.activeElement.matches('.found .row')));
  const sieve = await ev(async () => {
    const n = () => parseInt($q('.nfound')[0]?.textContent || '0'),
      o = {};
    app.find('');
    const chip = t => $q('.chip').find(c => c.textContent.startsWith(t));
    chip('Work').click();
    o.work = n();
    chip('New to me').click();
    o.fresh = n();
    S.scenes[getContent().scenes.find(s => s.role === 'boss').id] = {
      plays: [{ t: 1, score: 1, end: 'x', mode: 0, bond: {} }],
      best: 1,
      runs: [1, 0, 0],
    };
    app.find();
    o.after = n();
    chip('New to me').click();
    const w = $q('.pick')[0];
    w.value = 'luis';
    w.dispatchEvent(new Event('change'));
    o.luis = n();
    const y = $q('.pick')[1];
    y.value = '3';
    y.dispatchEvent(new Event('change'));
    o.heavy = $q('.found .row b').map(x => x.textContent);
    chip('Drills').click();
    $q('.chip').forEach(() => {});
    return o;
  });
  ok(
    'areas and filters narrow it down',
    sieve.work > 25 &&
      sieve.after === sieve.fresh - 1 &&
      sieve.luis < 12 &&
      sieve.luis > 2 &&
      sieve.heavy.length > 0 &&
      sieve.heavy.length < sieve.luis,
    JSON.stringify(sieve).slice(0, 170),
  );
  const star = await ev(async () => {
    app.find('my dad');
    await sleep(60);
    const f = $q('.found .fav')[0],
      name = $q('.found .row b')[0].textContent;
    f.click();
    app.find('');
    await sleep(60);
    return [name, $q('.found .row b').map(x => x.textContent)];
  });
  ok('a star puts it on the list for later', star[1].includes(star[0]), star[0]);
  ok(
    'stars are everywhere simulations and drills are listed',
    await ev(async () => {
      const all = () => $q('.rows li').length > 0 && $q('.rows li').every(l => l.querySelector('.fav'));
      const o = [];
      app.hub('faces');
      await sleep(150);
      o.push(all());
      S.par.quiz = { steady: 1, strict: 5, easy: 1, away: 1 };
      app.parenting();
      o.push(all());
      app.company();
      app.person('remy');
      await sleep(80);
      o.push(all());
      $q('.modal .x')[0].click();
      await sleep(250);
      app.scene('the-call');
      await sleep(100);
      o.push($q('.bbar .fav').length === 1);
      return o.every(Boolean);
    }),
  );
  ok(
    'somebody in real trouble sees real help first',
    await ev(async () => {
      const o = [];
      for (const [t, w] of [
        ['i want to kill myself', '988'],
        ['my husband hits me', '1-800-799-7233'],
        ['i cant stop drinking', '1-800-662-4357'],
      ]) {
        app.find(t);
        await sleep(40);
        o.push($q('.found')[0].firstElementChild.textContent.includes(w));
      }
      return o.every(Boolean);
    }),
  );
  await ev(() => {
    app.find('my dad');
  });
  await zz(60);
  await ev(() => $q('.found .row')[0].click());
  await zz(300);
  const back = await ev(() => $q('.back')[0].textContent);
  await ev(() => $q('.back')[0].click());
  await zz(200);
  ok(
    'coming back from one, what you were looking for is still there',
    /what you found/.test(back) && (await ev(() => $q('.findbox')[0].value)) === 'my dad',
    back,
  );
};
// ---------- inside a simulation: a made-up one, so every promise can be checked without depending on a script ----------
const madeUp = () => {
  const say = (text, more = {}) => ({ k: 'say', who: 'dev', mood: 'neutral', text, ...more }),
    nar = (text, more = {}) => ({ k: 'nar', text, ...more }),
    opt = (text, n, note, steps, more = {}) => ({ text, said: true, alts: [], move: 'honest', score: { calm: n }, note, steps, set: [], bond: { dev: n - 1 }, ...more });
  window.TEST = {
    id: 'made-up', title: 'A Made-Up One', region: 'motor', role: 'friend', level: 1, minutes: 2, skills: ['calm'], cast: [{ id: 'dev' }], set: { name: 'kitchen', time: 'day', weather: 'clear' },
    logline: 'Dev forgot your birthday.', before: 'Dev forgot your birthday.', goal: 'You want to say so.', principle: 'Say it.', takeaway: 'You said it.', mission: 'Say one thing today.', why: 'Because.', ifthen: ['When I am mad', 'I will say so'], help: '',
    order: ['start', 'middle', 'last'],
    beats: {
      start: [
        say('Hey, you look tired today.'), nar('He puts two coffees on the table.'), say('I got you the big one.'),
        { k: 'spare', who: 'dev', lines: { rude: { mood: 'hurt', text: 'Wow. Okay.' }, huh: { mood: 'confused', text: 'What?' }, nice: { mood: 'warm', text: 'Aw.' }, ask: { mood: 'confused', text: 'Why do you ask?' }, joke: { mood: 'amused', text: 'Ha.' }, off: { mood: 'confused', text: 'What does that have to do with it?' }, quiet: { mood: 'neutral', text: 'Are you mad?' } } },
        { k: 'choice', prompt: 'He\u2019s waiting. What do you say?', typed: false, opts: [opt('You forgot my birthday yesterday.', 3, 'NOTE ONE', [say('REACTION ONE.')], { alts: ['my birthday was yesterday', 'you missed my birthday'], set: ['told'] }), opt('Thanks for the coffee.', 1, 'NOTE TWO', [say('REACTION TWO.')], { alts: ['thank you for the coffee', 'thanks, I needed coffee'], move: 'deflect', set: ['quietly'] }), opt('I have to go to work.', 0, 'NOTE THREE', [say('REACTION THREE.')], { alts: ['I should leave for work'], move: 'withdraw' })] },
      ],
      middle: [
        say('LINE FOUR, so listen.'), say('LINE FIVE, and that is it.'),
        { k: 'gut', opts: ['hug him', 'yell at him', 'say nothing'] },
        { k: 'hold', secs: 2, prompt: 'Can you let him finish?', say: ['You let him finish.', 'You cut him off.', 'Say something'], held: { set: ['held'], score: { calm: 2 }, steps: [], note: 'HELD NOTE' }, left: { set: ['left'], score: { calm: 0 }, steps: [], note: 'LEFT NOTE' } },
        nar('YOU HELD IT.', { if: [{ v: 'held' }] }), nar('YOU LET GO.', { if: [{ v: 'left' }] }),
      ],
      last: [
        say('LINE SIX, almost done.'),
        { k: 'choice', key: true, prompt: 'He says sorry. What do you do?', opts: [opt('It\u2019s okay. Thank you for saying it.', 3, 'NOTE FOUR', [{ k: 'end', title: 'You two are fine' }], { alts: ['that means a lot'] }), opt('I don\u2019t want to talk to you.', 1, 'NOTE FIVE', [{ k: 'end', title: 'He goes home' }], { alts: ['please go home'], move: 'boundary' }), opt('Whatever.', 0, 'NOTE SIX', [{ k: 'end', title: 'Nobody says anything' }], { alts: ['I do not care'], move: 'withdraw' })] },
      ],
    },
  };
  getContent().scenes.push(TEST);
  window.said = () => $q('.scene .line, .scene .nar').map(x => x.textContent).join(' | ');
  window.waitFor = async (f, ms = 15000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(15)) if (f()) return true; return false; };
  /** Leaves whatever is running and starts it from the beginning. The old one takes a moment to end. */
  window.restart = async () => { app.hub(); for (let k = 0; k < 60; k++) { void app.play('made-up', 0); await sleep(120); if (document.body.dataset.page === 'play' && $q('.scene').length) return; } };
  window.pick = i => $q('.cues .cue').find(c => c.textContent.includes(i))?.click();
  window.type = t => { const i = $q('.choice form.own input')[0]; i.value = t; i.closest('form').requestSubmit(); };
  clock.k = 0.2;
};
G.inside = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await p.played({ notes: 'quiet', clock: false, answer: 'both', auto: false, text: 0.72 });
  await ev(madeUp);
  // 9: the score comes after the reaction, and nothing stops you on the way
  let r = await ev(async () => {
    void app.play('made-up', 0); const seen = []; await waitFor(() => $q('.cues .cue').length);
    pick('You forgot'); let early = '', order = [];
    await waitFor(() => { const v = $q('.nudge,.slip>div,.btag').length, t = said(); if (/REACTION ONE/.test(t) && !order.includes('reaction')) order.push('reaction'); if (v && !order.includes('verdict')) order.push('verdict'); return /LINE FIVE/.test(t); });
    return { order: order.join(' then '), slip: $q('.slip .slip, .slip>*').length, went: /LINE FIVE/.test(said()) };
  });
  ok('9: how it went shows after they react, not before', r.order === 'reaction then verdict', r.order);
  ok('...and it goes on by itself, without a click', r.went);
  // 23: first instinct without a clock
  r = await ev(async () => { await waitFor(() => $q('.gutbtn').length); clock.k = 0.02; await sleep(600); const still = $q('.gutbtn').length, fuse = $q('.gut .fuse, .pan .fuse').length; clock.k = 0.2; $q('.gutbtn')[0].click(); return { still, fuse }; });
  ok('23: with the clock off, "First instinct" waits for you', r.still === 3 && !r.fuse, `${r.still} answers, ${r.fuse} clocks`);
  // 27: one quick tap isn't giving up
  r = await ev(async () => {
    await waitFor(() => $q('.holdring').length); const g = $q('.holdring')[0], at = g.getBoundingClientRect(), o = { bubbles: true, clientX: at.x + 5, clientY: at.y + 5, pointerId: 1, isPrimary: true };
    g.dispatchEvent(new PointerEvent('pointerdown', o)); await sleep(60); dispatchEvent(new PointerEvent('pointerup', o)); await sleep(700); const still = $q('.holdring').length === 1 && !/YOU LET GO/.test(said()), hint = $q('.pan')[0]?.textContent || '';
    const g2 = $q('.holdring')[0]; if (g2) g2.dispatchEvent(new PointerEvent('pointerdown', o)); await waitFor(() => /YOU HELD IT|YOU LET GO/.test(said()), 9000); dispatchEvent(new PointerEvent('pointerup', o)); return { still, held: /YOU HELD IT/.test(said()), hint: hint.slice(0, 90) };
  });
  ok('27: a quick tap doesn\u2019t end the quiet moment', r.still, r.hint);
  ok('...and holding it for long enough works', r.held);
  // 25: the settings are in the pause, and it goes on where it was
  r = await ev(async () => {
    await waitFor(() => $q('.cues .cue').length); const size = () => getComputedStyle(document.documentElement).getPropertyValue('--fs') + getComputedStyle($q('.pan')[0]).fontSize + document.body.style.zoom + $q('.pan')[0].getBoundingClientRect().height, was = size(), q = $q('.ask')[0].textContent;
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await waitFor(() => $q('.modal .seg').length); const names = $q('.modal .set b').map(x => x.textContent); $q('.modal .seg button').find(b => b.textContent === 'Huge').click(); await sleep(200); const now = size(), set = S.set.size; $q('.modal .seg button').find(b => b.textContent === 'Normal').click();
    btn('Keep going').click(); await sleep(400); return { names: names.join(', '), changed: was !== now, set, same: $q('.ask')[0]?.textContent === q };
  });
  ok('25: text size, speed, voices and sound can be changed while it\u2019s paused', /Text size.*Reading speed.*Voice speed.*Voices.*Music.*Effects/.test(r.names), r.names);
  ok('...the text gets bigger right away', r.changed && r.set > 1.2);
  ok('...and it goes on at the same question', r.same);
  // the end, and 48: the summary shows them
  r = await ev(async () => { pick('It\u2019s okay'); await waitFor(() => $q('.report').length, 20000); await sleep(300); const t = $q('.report')[0]?.textContent || ''; return { end: $q('.report h1')[0]?.textContent, ways: /See how it could have gone/.test(t), rec: { ...S.scenes['made-up'], plays: S.scenes['made-up'].plays.length } }; });
  // 10: other endings can be watched, and the score stays
  r = await ev(async () => {
    const was = JSON.stringify([S.scenes['made-up'].best, S.scenes['made-up'].plays.length, S.skill.calm]); const d = $q('.report .drop').find(x => /See how it could/.test(x.textContent)); if (!d) return { none: true };
    d.querySelector('button,summary').click(); await sleep(250); const L = [...d.querySelectorAll('button.row')]; const n = L.length; L.find(x => /He goes home/.test(x.textContent))?.click(); clock.k = 0.05; const got = await waitFor(() => $q('.report h1').some(x => /He goes home/.test(x.textContent)) || /He goes home/.test(document.body.textContent) && $q('.report').length, 30000); clock.k = 0.2; await sleep(300);
    return { n, got, same: was === JSON.stringify([S.scenes['made-up'].best, S.scenes['made-up'].plays.length, S.skill.calm]) };
  });
  ok('10: the summary lists the endings you didn\u2019t get', r.n >= 2, `${r.n} others`);
  ok('...they play, and your score doesn\u2019t change', r.got && r.same);
  // 22: skipping ahead stops at every decision, and nothing gets lost on the way
  r = await ev(async () => {
    void app.play('made-up', 0); await waitFor(() => $q('.scene').length && $q('.skipb').length); await sleep(200); clock.k = 1; const t0 = performance.now(); $q('.skipb')[0].click(); await waitFor(() => $q('.cues .cue').length, 9000); const secs = (performance.now() - t0) / 1000, first = $q('.ask')[0]?.textContent; await sleep(400); const waits = $q('.cues .cue').length === 3;
    $q('.wgo')[0].click(); await waitFor(() => $q('.modal .record').length); const log = $q('.modal .record')[0].textContent; btn('Go on').click(); clock.k = 0.2; await sleep(200); return { secs, first, waits, log: /you look tired/.test(log) && /two coffees/.test(log) && /big one/.test(log) };
  });
  ok('22: skip goes to the next decision and waits there', r.waits && /waiting/.test(r.first), `${r.secs.toFixed(1)} s`);
  ok('...and everything that was said is in "What\u2019s going on?"', r.log);
  // 28: an answer that isn't in the story gets a reaction. 30: it isn't held against you
  r = await ev(async () => { type('you are an idiot and I hate you'); await waitFor(() => /Wow\. Okay\./.test(said()), 12000); const react = /Wow\. Okay\./.test(said()); await waitFor(() => $q('.cues .cue').length, 12000); pick('You forgot'); await waitFor(() => $q('.gutbtn').length, 20000); return { react }; });
  ok('28: something rude gets an answer, and then the question is still there', r.react);
  r = await ev(async () => { $q('.gutbtn')[0].click(); await waitFor(() => $q('.holdring').length); const g = $q('.holdring')[0]; g.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true })); await waitFor(() => $q('.cues .cue').length, 20000); dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })); pick('Whatever'); await waitFor(() => $q('.report').length, 20000); const t = $q('.report')[0].textContent; return { judged: /idiot/.test(t) }; });
  ok('30: the summary doesn\u2019t judge words you typed for something else', !r.judged);
  // 16, 31, and "that's not what I meant"
  r = await ev(async () => {
    TEST.beats.start.find(x => x.k === 'choice').typed = true; await restart(); await waitFor(() => $q('.choice form.own input').length); const open = !$q('.cues .cue').length && !!$q('.peek').length;
    // three answers that are close to each other, so there's something it really has to ask about
    app.hub(); const C = TEST.beats.start.find(x => x.k === 'choice'), had = C.opts.map(o => [o.text, o.alts, o.move]);
    [['I\u2019m sad about yesterday.', ['yesterday made me sad']], ['I\u2019m upset about yesterday.', ['yesterday upset me']], ['I\u2019m hurt about yesterday.', ['yesterday hurt me']]].forEach(([t, l], i) => { C.opts[i].text = t; C.opts[i].alts = l; C.opts[i].move = 'honest'; });
    for (const t of ['I\u2019m mad about yesterday.', 'I feel awful about yesterday.', 'Yesterday was awful.']) C.opts.push({ ...C.opts[0], text: t, alts: [] });
    let unsure = ''; for (const t of ['yesterday made me feel bad', 'I feel bad about yesterday', 'yesterday was awful for me', 'I didn\u2019t like yesterday', 'yesterday was not okay for me', 'yesterday', 'I cried yesterday', 'it\u2019s about yesterday']) { const rd = await RD.readAnswer(t, C.opts, C.prompt); if (!rd.go && !rd.kind) { unsure = t; break; } }
    await restart(); await waitFor(() => $q('.choice form.own input').length);
    type(unsure || 'yesterday'); await waitFor(() => $q('.near .cue').length || /REACTION/.test(said()), 12000); const asked = $q('.near .cue').length; let kept = '', after = '';
    if (asked) { btn('Let me try again').click(); await sleep(250); kept = $q('.choice form.own input')[0].value; type('yesterday made me sad'); await waitFor(() => /yesterday made me sad/.test(said()), 9000); after = said(); }
    C.opts.length = 3; C.opts.forEach((o, i) => ([o.text, o.alts, o.move] = had[i]));
    return { open, asked, kept, unsure, after: after.slice(0, 80) };
  });
  ok('16: some questions ask for your own words first', r.open);
  ok('31: "Let me try again" keeps your words, and the next answer counts', r.asked && r.kept === r.unsure && /made me sad/.test(r.after), r.asked ? r.after : 'it didn\u2019t ask');
  r = await ev(async () => {
    await restart(); await waitFor(() => $q('.choice form.own input').length); let b = null; for (const t of ['the coffee and the birthday', 'thanks but you forgot something', 'I should go soon but thanks for this', 'thanks for nothing yesterday']) { type(t); await waitFor(() => $q('.oops').length || $q('.near .cue').length || $q('.gutbtn').length || /REACTION/.test(said()), 12000); b = $q('.oops')[0]; if (b) { window.lastSaid = t; break; } await restart(); await waitFor(() => $q('.choice form.own input').length && !$q('.near .cue').length, 12000); }
    if (!b) return { none: true }; b.click(); await waitFor(() => $q('.choice form.own input').length && $q('.cues .cue').length === 3, 15000); return { back: $q('.choice form.own input')[0]?.value === lastSaid, opts: $q('.cues .cue').length, plays: S.scenes['made-up'].plays.length };
  });
  ok('"That\u2019s not what I meant" goes back, with your words in the box and the answers next to it', !r.none && r.back && r.opts === 3, r.none ? 'it was always sure' : '');
  const d = await tab({ draw: true });
  await d.open();
  await d.played({ notes: 'quiet', clock: false });
  await d.ev(madeUp);
  const pic = await d.ev(async () => {
    void app.play('made-up', 0); await waitFor(() => $q('.cues .cue').length); pick('You forgot'); await waitFor(() => $q('.gutbtn').length); await drive(() => $q('.report').length > 0, 40000); await sleep(400);
    const s = $q('.report .moment')[0], b = s?.getBoundingClientRect(); return { src: (s?.src || 'no picture').slice(0, 24), at: b && [b.top, b.bottom, s.naturalWidth].map(Math.round).join(' '), has: !!s && s.naturalWidth > 200, on: !!b && b.bottom < innerHeight, worked: $q('.report .score')[0]?.textContent };
  });
  ok('48: the summary has a picture of the moment, on the first screen', pic.has && pic.on, `${pic.src} ${pic.at}`);
  ok('67: ...and says how many choices worked, without a percentage', /\d of \d/.test(pic.worked) && !/%/.test(pic.worked), pic.worked);
  await ev(() => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
};
// ---------- replies written for one question (content/typed) ----------
G.replies = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await p.played({ notes: 'end', clock: false, answer: 'type', auto: false, text: 0.72 });
  await ev(madeUp);
  let r = await ev(async () => {
    const C = TEST.beats.start.find(x => x.k === 'choice'); C.opts[2].more = ['gotta clock in, see you later']; C.back = [{ ways: ['is there any sugar in these', 'did you put sugar in it', 'how sweet is this one'], say: [{ text: 'He looks into his own cup.' }, { who: 'dev', mood: 'thoughtful', text: 'Two sugars, like always.' }] }, { ways: ['sit down next to him', 'pull up a chair', 'have a seat'], say: [{ who: 'dev', mood: 'warm', text: 'Sit, sit.' }] }];
    await restart(); await waitFor(() => $q('.choice form.own input').length); type('did you put any sugar in it?'); let nar = false, line = false; await waitFor(() => { nar ||= /his own cup/.test(said()); line ||= /Two sugars, like always/.test(said()); return line; }, 12000); const back = await waitFor(() => $q('.choice form.own input').length && !/REACTION/.test(said()), 9000);
    return { nar, line, back, empty: $q('.choice form.own input')[0]?.value === '', played: /REACTION/.test(said()) };
  });
  ok('something no option covers gets the answer that was written for it', r.nar && r.line && !r.played);
  ok('...and then the same question is there again, with an empty line', r.back && r.empty);
  r = await ev(async () => { type('pull up a chair'); await waitFor(() => /Sit, sit\./.test(said()), 12000); const other = /Sit, sit\./.test(said()); await waitFor(() => $q('.choice form.own input').length, 9000); type('did you put sugar in it'); await waitFor(() => $q('.near .cue').length || /REACTION/.test(said()), 12000); return { other, asks: $q('.near .cue').length > 0, again: /Two sugars/.test(said()) }; });
  ok('another one works after that', r.other);
  ok('nobody says the same thing twice: then it asks which answer comes closest', r.asks && !r.again);
  r = await ev(async () => { btn('Let me try again')?.click(); await waitFor(() => $q('.choice form.own input').length, 9000); type('gotta clock in, see you later'); let told = '', clear = null; await waitFor(() => { const l = $q('.line.retold')[0], b = $q('.oops')[0]; if (l) told = l.innerText.replace(/\n+/g, ' / '); if (b && $q('.cap .line p').length) { const y = b.getBoundingClientRect(); clear = clear !== false && $q('.cap .line p, .cap .line .who').every(e => { const r = e.getBoundingClientRect(); return y.bottom <= r.top + 1 || y.top >= r.bottom - 1 || y.right <= r.left || y.left >= r.right; }); } return /REACTION THREE/.test(said()); }, 12000); const opt = /REACTION THREE/.test(said()); $q('.wgo')[0]?.click(); await waitFor(() => $q('.modal .record').length); const log = $q('.modal .record')[0]?.textContent || ''; btn('Go on')?.click(); return { opt, told, clear, log: /any sugar in it/.test(log) && /own cup/.test(log) && /Two sugars/.test(log) }; });
  ok('words a test player used for an option play that option', r.opt);
  ok('your own words turn into the line of the story before anybody answers it', /gotta clock in/.test(r.told) && /I have to go to work/.test(r.told), r.told);
  ok('"That\u2019s not what I meant" never covers the text', r.clear === true, String(r.clear));
  ok('your words and their answer are in "What\u2019s going on?"', r.log);
  r = await ev(async () => {
    await waitFor(() => $q('.gutbtn').length, 20000); dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await waitFor(() => $q('.modal').length); const leave = $q('.modal button').find(b => /leave|later|brain/i.test(b.textContent)); leave?.click(); await waitFor(() => document.body.dataset.page === 'hub', 9000); const spot = S.spot, kept = JSON.stringify(spot?.tape || []); void app.play('made-up', 0, { tape: spot?.tape }); await sleep(100);
    return { left: leave?.textContent, saved: /Two sugars/.test(kept) && /Sit, sit/.test(kept) };
  });
  ok('leaving halfway keeps them, too', r.saved, r.left);
};
// ---------- "Really listen" ----------
/** A stand-in for the Mac app. Its model says whatever the test puts into FAKE. */
const fakeMac = () => {
  window.__app = { ears: false, partner: true, model: true, copies: false, reminders: false };
  window.FAKE = { n: 0, sure: 0.99, line: 'I heard exactly that.', asked: [], did: [] };
  window.webkit = { messageHandlers: { game: { postMessage: m => {
    FAKE.did.push(m.do);
    if (m.do === 'wake') setTimeout(() => __mac({ partner: FAKE.gone ? 'no model' : 'ready' }), 20);
    if (m.do !== 'ask') return;
    FAKE.asked.push(m.body);
    if (m.body.response_format.json_schema.schema.properties.ok) return setTimeout(() => __mac({ reply: m.id, text: '{"ok":"yes"}', odds: [{ token: 'yes', top_logprobs: [{ token: 'yes', logprob: -0.01 }] }] }), 30);
    const odds = [{ token: String(FAKE.n), top_logprobs: [{ token: String(FAKE.n), logprob: Math.log(FAKE.sure) }] }];
    setTimeout(() => __mac(m.body.logprobs ? { reply: m.id, text: `{"n":${FAKE.n}}`, odds } : { reply: m.id, text: JSON.stringify({ mood: 'hurt', line: FAKE.line }) }), 30);
  } } } };
};
G.listen = async ({ ok, tab }) => {
  const p = await tab({ before: fakeMac }),
    { ev } = p;
  await p.open();
  await p.played({ notes: 'end', clock: false, answer: 'type', auto: false, text: 0.72, listen: true });
  await ev(madeUp);
  let r = await ev(async () => {
    TEST.help = ''; await restart(); await waitFor(() => $q('.choice form.own input').length); type('is there any sugar in these coffees'); let heard = false; await waitFor(() => (heard ||= /I heard exactly that/.test(said())), 9000); await waitFor(() => $q('.choice form.own input').length, 9000);
    const all = JSON.stringify(FAKE.asked); return { heard, again: $q('.choice form.own input').length === 1, story: /forgot your birthday/.test(all) && /two coffees/.test(all) && /any sugar/.test(all), secret: /NOTE ONE|\\?"score|bond/.test(all), woke: FAKE.did.includes('wake') };
  });
  ok('the model wakes up with the simulation', r.woke);
  ok('they answer what you really typed, and the question is still there', r.heard && r.again);
  ok('the model knows the story and your words, but no scores or notes', r.story && !r.secret);
  r = await ev(async () => { FAKE.n = 1; const o = FAKE.asked.length; type('honestly it hurt that you didn\u2019t say anything about my big day'); await waitFor(() => /REACTION (ONE|TWO|THREE)/.test(said()), 9000); const got = said(); return { got: got.slice(0, 60), asked: FAKE.asked.length - o }; });
  ok('when one of the answers is what you meant, that one happens', /REACTION/.test(r.got) && r.asked === 1, `${r.got}, asked ${r.asked}x`);
  r = await ev(async () => {
    const C = TEST.beats.start.find(x => x.k === 'choice'); C.back = [{ ways: ['is there any sugar in these', 'how sweet is this one'], say: [{ who: 'dev', mood: 'thoughtful', text: 'Two sugars, like always.' }] }]; await restart(); FAKE.n = 4; FAKE.sure = 0.99; FAKE.asked = []; await waitFor(() => $q('.choice form.own input').length); type('my dentist would hate this stuff'); let told = false; await waitFor(() => (told ||= /Two sugars, like always/.test(said())), 9000); await waitFor(() => $q('.choice form.own input').length, 9000);
    const all = JSON.stringify(FAKE.asked); delete C.back; return { told, listed: /4\. something like/.test(all), again: $q('.choice form.own input').length === 1 };
  });
  ok('the model can pick one of the answers in the script, too', r.told && r.listed && r.again);
  r = await ev(async () => { await restart(); FAKE.n = 2; FAKE.sure = 0.4; FAKE.line = 'Not so sure about that.'; await waitFor(() => $q('.choice form.own input').length); type('do you have a towel for this table'); await waitFor(() => $q('.near .cue').length || /REACTION/.test(said()), 9000); return { asks: $q('.near .cue').length > 1, played: /REACTION/.test(said()), got: said().slice(0, 90) + ' ' + $q('.pan')[0]?.textContent.slice(0, 80) + ' ' + FAKE.asked.length }; });
  ok('when the model isn\u2019t sure, it asks, and nobody puts words in your mouth', r.asks && !r.played, r.asks ? '' : r.got);
  r = await ev(async () => { TEST.help = '988'; await restart(); FAKE.n = 0; FAKE.line = 'MADE UP LINE'; await waitFor(() => $q('.choice form.own input').length); type('is there any sugar in these coffees'); await sleep(1500); const t = said(); TEST.help = ''; return { free: /MADE UP LINE/.test(t) }; });
  ok('about somebody\u2019s life or health, only lines a person wrote', !r.free);
  r = await ev(async () => { app.hub(); await sleep(300); return FAKE.did.includes('rest'); });
  ok('afterward the model gets to sleep', r);
  r = await ev(async () => {
    S.set.listen = false; S.seen.tips = { ...S.seen.tips, listen: false }; FAKE.asked = []; await restart(); await waitFor(() => $q('.choice form.own input').length); let b = null;
    for (const t of ['the coffee and the birthday', 'thanks but you forgot something', 'I should go soon but thanks', 'you forgot, but it\u2019s fine', 'wow, coffee, on my birthday week']) { type(t); await waitFor(() => $q('.oops').length || $q('.near .cue').length || $q('.choice form.own input').length === 1 && !$q('.choice form.own input')[0].value, 6000); b = $q('.oops')[0]; if (b) break; await restart(); await waitFor(() => $q('.choice form.own input').length); }
    if (!b) return { none: true }; b.click(); await waitFor(() => $q('.modal').length, 6000); const offer = $q('.modal')[0]?.textContent || ''; btn('Turn it on')?.click(); await waitFor(() => $q('.choice form.own input').length, 9000); return { offer: /listen better/.test(offer), on: S.set.listen, quiet: !FAKE.asked.length, back: !!$q('.choice form.own input')[0]?.value };
  });
  ok('switched off, the model isn\u2019t asked anything', r.none || r.quiet, r.none ? 'nothing it had to guess' : '');
  ok('after "That\u2019s not what I meant" it offers to listen better, once', r.none || (r.offer && r.on === true && r.back));
  r = await ev(async () => { app.settings(); await waitFor(() => $q('.drop').length); const d = $q('.drop').find(x => /How you answer/.test(x.textContent)); if (d && !d.open) d.querySelector('summary').click(); await sleep(200); return /Really listen/.test(d?.textContent || ''); });
  ok('it\u2019s in the settings, under "How you answer"', r);
};
// ---------- "Practice your own" ----------
/** A stand-in for the model that plays the other person: every question it can get has one answer. */
const fakeKaren = () => {
  window.__app = { ears: false, partner: true, model: true, copies: false, reminders: false };
  window.FAKE = { slow: 0, did: [], asked: [], lines: ['The weekends? What about them?', 'The budget is frozen. You know that.', 'Let me look into February, okay?'], n: 0 };
  const answer = (want, q) => {
    if (want.sentence) return { sentence: 'I\u2019ve worked every weekend for two months. I need a raise, or my weekends back by February.' };
    if (want.view) return { who: 'I\u2019m Karen, your boss, and this is about the weekends.', view: 'We lost two people and I had to cover the shifts. You never said no, so I kept asking you.', known: 'You worked every weekend for two months.', blind: 'I don\u2019t know that it\u2019s wearing you out.', wants: 'I want the store to stay open without hiring anybody new.', sore: 'When you act like I don\u2019t notice.', soft: 'When you tell me what it does to you.', secret: 'I asked for two more people in November, and they told me no.' };
    if (want.line) return { got: 'x', heard: 'honest', sore: false, soft: false, thinking: 'x', mood: 'thoughtful', line: FAKE.lines[Math.min(FAKE.n++, FAKE.lines.length - 1)] };
    if (want.kind) return { kind: 'honest' };
    if (want.does) return { does: 'x', a: /look into February/.test(q.split('PLAYER:').pop()) ? 'maybe' : 'says no' };
    if (want.says) return { says: 'x', a: /every weekend/.test(q.split('just now:').pop()) ? 'yes' : 'no' };
    if (want.straight) return { straight: 'I need my weekends back.', question: 'What would it take?', other: 'I could do every second one.' };
    return { text: 'I closed four Saturdays in a row, and I missed my kid\u2019s games.' };
  };
  window.webkit = { messageHandlers: { game: { postMessage: m => {
    FAKE.did.push(m.do); if (m.do === 'wake') setTimeout(() => __mac({ partner: 'ready' }), 20); if (m.do !== 'ask') return;
    const want = m.body.response_format.json_schema.schema.properties, q = m.body.messages.map(x => x.content).join('\n'), a = answer(want, q); FAKE.asked.push(Object.keys(want).join());
    setTimeout(() => __mac({ reply: m.id, text: JSON.stringify(a), odds: [{ token: a.a || 'x', top_logprobs: [{ token: a.a || 'x', logprob: -0.01 }] }] }), 20 + (want.view ? FAKE.slow : 0));
  } } } };
};
G.own = async ({ ok, tab }) => {
  const p = await tab({ before: fakeKaren }), { ev } = p;
  await p.open(); await p.played({ notes: 'end', clock: false, auto: false, text: 0.72 }); await ev(madeUp);
  let r = await ev(async () => {
    app.own(); await waitFor(() => btn('Set one up')); btn('Set one up').click(); await waitFor(() => $q('.ownform').length); const put = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, F = $q('.ownform input[type=text]'), T = $q('.ownform textarea')[0];
    put(F[0], 'Karen'); put(F[1], 'my boss'); put(F[2], '50'); put(T, 'I\u2019ve been working weekends for two months because we lost two people. She always says the budget is frozen.'); put(F[3], 'A raise, or my weekends back by February'); btn('gets loud')?.click(); FAKE.slow = 500; btn('Next').click();
    await waitFor(() => /one sentence you\u2019re there to say/.test($q('.meetthem')[0]?.textContent || ''), 9000); const early = !/How she\u2019d tell it/.test($q('.meetthem')[0].textContent), mine = $q('.meetthem textarea')[0]; put(mine, 'I need my weekends back by February. That\u2019s it.'); mine.focus();
    await waitFor(() => /How she\u2019d tell it/.test($q('.meetthem')[0].textContent), 9000); return { early, kept: $q('.meetthem textarea')[0].value, focus: document.activeElement === $q('.meetthem textarea')[0], side: $q('.meetthem textarea')[1].value, secret: /two more people/.test($q('.meetthem')[0].innerHTML), point: S.own[0].sheet.point };
  });
  ok('you see your one sentence first, while the rest is still being made', r.early);
  ok('what you change in it stays, and so does the cursor', /That\u2019s it/.test(r.kept) && r.focus && /That\u2019s it/.test(r.point), r.point);
  ok('the other side is told in their own words, and their secret isn\u2019t on the page', /I\u2019m Karen|I'm Karen/.test(r.side) && !r.secret, r.side.slice(0, 60));
  r = await ev(async () => {
    btn('Talk to Karen').click(); const box = () => $q('.choice.live form.own input')[0]; await waitFor(box, 15000); const say = async t => { const n = FAKE.n; box().value = t; btn('Say it').click(); await waitFor(() => FAKE.n > n, 9000); await waitFor(box, 15000); };
    const open = said(); btn('I\u2019m stuck').click(); await waitFor(() => $q('.cues .cue').length === 3, 6000); const ideas = $q('.cues .cue').length; await say('hey, can we talk for a sec?'); await say('i worked every weekend for two months and i need them back by february'); await say('is there anybody you can ask'); const last = said();
    btn('That\u2019s it. How did it go?').click(); await waitFor(() => /Your best line/.test($q('.after')[0]?.textContent || ''), 20000); return { open: open.length > 8 && !/weekend/i.test(open), hi: open, ideas, last: /look into February/.test(last), lead: $q('.after .lead')[0].textContent, text: $q('.after')[0].textContent, run: S.own[0].runs.length, asked: FAKE.asked.length, review: S.own[0].runs[0].review };
  });
  ok('she opens the door with something normal, and three ideas come when you\u2019re stuck', r.open && r.ideas === 3, r.hi);
  ok('how it went is made of what was really said', /You said it/.test(r.lead) && /let me look into February/i.test(r.lead) && !/worked every weekend for two months because/.test(r.lead), r.lead);
  ok('your best line is the one where you said it', /every weekend for two months/.test(r.review.good) && /said it|got to it/.test(r.review.goodWhy), r.review.goodWhy);
  ok('there\u2019s what she didn\u2019t tell you, and a first sentence with your own words in it', /asked for two more people/.test(r.text) && /I need my weekends back by February/.test(r.review.first), r.review.first);
  ok('no part of the feedback is empty or broken', ['happened', 'good', 'goodWhy', 'side', 'first', 'when', 'then'].every(k => String(r.review[k]).length > 8 && !/undefined|null|NaN/.test(r.review[k])) && /^If /.test(r.review.when) && /^I'll /.test(r.review.then), `${r.review.when}, ${r.review.then}`);
  r = await ev(async () => { btn('Keep this plan').click(); const plan = S.plans[S.plans.length - 1]; await sleep(50); app.own(); await waitFor(() => btn('How it went')); btn('How it went').click(); await waitFor(() => $q('.after .lead').length); return { plan: plan && `${plan.when} / ${plan.will}`, again: /You said it/.test($q('.after .lead')[0].textContent), row: true }; });
  ok('the plan goes to the journal, and you can read all of it again later', /^Karen \w+s /.test(r.plan || '') && r.again, r.plan);
  r = await ev(async () => {
    // One from 4.0: the other person was described from the outside then
    S.own[0].sheet = { habits: 'x', knows: 'She knows about the weekends.', wants: 'She wants quiet.', sore: 'x', soft: 'x', secret: 'She asked for more people twice.', opening: 'Hi.' }; app.own(); await waitFor(() => btn('How it went')); btn('How it went').click(); await waitFor(() => $q('.after .lead').length); const old = /asked for more people twice/.test($q('.after')[0].textContent);
    app.own(); await waitFor(() => btn('Do it again')); btn('Do it again').click(); await waitFor(() => /How she\u2019d tell it/.test($q('.meetthem')[0]?.textContent || ''), 9000); return { old, made: !!S.own[0].sheet.view };
  });
  ok('one you set up in 4.0 still opens, and gets the new kind of person', r.old && r.made);
};
// ---------- the page before a simulation ----------
G.brief = async ({ ok, tab }) => {
  const look = async k => {
    const p = await tab({ apart: true });
    await p.open();
    await p.played();
    return p.ev(async k => {
      engine.renderOnce = () => 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
      /* who's there matters, not what they look like */ const hid = [],
        open = [],
        n = { faces: 0, notes: 0 };
      for (const s of getContent().scenes.filter((_, i) => i % 3 === k)) {
        void app.scene(s.id);
        await sleep(4);
        const want = s.cast.filter(c => c.id !== 'baby').length,
          f = $q('.faces li'),
          go = $q('.bgo')[0].getBoundingClientRect();
        n.faces += f.length;
        if (
          f.length !== want ||
          f.some(x => {
            const q = x.getBoundingClientRect();
            return q.bottom > go.top || q.top < 50 || q.right > innerWidth;
          })
        )
          hid.push(s.id);
        if (s.notes) {
          n.notes++;
          const d = $q('.brief details').find(x => /^Heads up/.test(x.textContent));
          if (!d || d.open || $q('.btext')[0].innerText.includes(s.notes)) open.push(s.id);
        }
      }
      return { hid, open, n };
    }, k);
  };
  const R = await Promise.all([0, 1, 2].map(look)),
    r = {
      hid: R.flatMap(x => x.hid),
      open: R.flatMap(x => x.open),
      n: { faces: R.reduce((a, x) => a + x.n.faces, 0), notes: R.reduce((a, x) => a + x.n.notes, 0) },
    };
  ok(
    'everybody in a simulation is next to its title, in all of them',
    !r.hid.length,
    r.hid.slice(0, 5).join(', ') || r.n.faces + ' faces',
  );
  ok('warnings are folded', !r.open.length, r.open.slice(0, 5).join(', ') || r.n.notes + ' warnings');
};
// ---------- progress ----------
G.progress = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await ev(() => app.progress());
  await zz(150);
  ok('a new player gets told where to start', /Nothing to go on yet/.test(await ev(() => $q('.progr')[0].innerText)));
  await ev(() => seedSave(41));
  await p.played();
  await ev(() => {
    S.moved.push({ t: Date.now(), k: 'empathy', d: 2.3, by: 'scene:the-call' });
    app.progress();
  });
  await zz(150);
  const top = await ev(() => $q('.progr')[0].innerText.split('\n').filter(Boolean).slice(0, 4));
  ok(
    'the first two lines say how it\u2019s going and what\u2019s next',
    /strongest at/.test(top[1]) && /^Next: work on/.test(top[2]),
    top.slice(1, 4).join(' | '),
  );
  const L = await ev(async () => {
    const o = [],
      T = new Set();
    for (const b of $q('.skillrow')) {
      b.click();
      await sleep(30);
      const m = $q('.modal')[0],
        t = m.querySelector('h2').textContent,
        rows = m.querySelectorAll('.rows .row').length;
      T.add(t);
      if (rows !== 3) o.push(`${t}: ${rows} things to play`);
      if (m.querySelector('p').textContent.length < 25) o.push(t + ': no explanation');
      if (!m.querySelectorAll('.moves li').length && !/haven\u2019t tried/.test(m.textContent))
        o.push(t + ': nothing about what moved it');
      m.querySelector('.x').click();
      await sleep(5);
    }
    return [T.size, o];
  });
  ok(
    'click a skill: what it is, what moved it, three things that train it. All sixteen',
    L[0] === 16 && !L[1].length,
    L[1].join(', ') || L[0] + ' skills',
  );
  ok(
    'what moved it names the simulation',
    await ev(async () => {
      await sleep(300);
      app.skill('empathy');
      await sleep(60);
      const t = $q('.moves')[0].innerText;
      $q('.modal .x')[0].click();
      return /\+2\.3/.test(t) && /The Call/.test(t);
    }),
  );
};
// ---------- keys, news, and playing without a mouse or a screen ----------
G.keys = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await p.played();
  await ev(() => app.hub());
  await zz(200);
  await p.keyboard.type('?');
  await zz(300);
  ok('? shows the keys', await ev(() => /Keys/.test($q('.modal h2')[0]?.textContent) && $q('.modal kbd').length > 12));
  await p.keyboard.press('Escape');
  await zz(300);
  await ev(async () => {
    S.scenes['the-call'] = { plays: [{ t: 1, score: 1, end: 'x', mode: 0, bond: {} }], best: 1, runs: [1, 0, 0] };
    delete S.seen.news;
    app.hub();
  });
  await zz(300);
  const n1 = await ev(() => $q('.toast').map(t => t.innerText.replace(/\s+/g, ' ')));
  await ev(() => {
    $q('.toast').forEach(t => t.remove());
    app.hub();
  });
  await zz(300);
  ok(
    'after an update, one short note about what\u2019s new, once',
    n1.length === 1 && /New/.test(n1[0]) && (await ev(() => $q('.toast').length)) === 0,
    n1[0],
  );
  ok(
    'both are in Settings too',
    await ev(async () => {
      app.settings();
      btn('See the keys').click();
      await sleep(60);
      const a = $q('.modal h2')[0].textContent;
      $q('.modal .x')[0].click();
      await sleep(250);
      btn('See what\u2019s new').click();
      await sleep(60);
      const c = $q('.modal h2')[0].textContent;
      $q('.modal .x')[0].click();
      return a === 'Keys' && /new/.test(c);
    }),
  );
  await zz(300);
  const F = await ev(async () => {
    const o = [],
      titles = new Set();
    for (const f of [
      'hub',
      'find',
      'program',
      'progress',
      'journal',
      'company',
      'tests',
      'settings',
      'sources',
      'front',
    ]) {
      document.activeElement?.blur?.();
      app[f]();
      await sleep(170);
      titles.add(document.title);
      const a = document.activeElement;
      if (!a || a === document.body || !a.closest('.page:not(.leaving)')) o.push(f);
    }
    return [o, [...titles]];
  });
  ok('the keyboard always lands on the new page', !F[0].length, F[0].join(', '));
  ok('the window title changes with the page', F[1].length >= 9, F[1].slice(1, 5).join(' | '));
  ok(
    'pop-ups have names, and give the keyboard back',
    await ev(async () => {
      const o = [];
      app.progress();
      await sleep(150);
      const b = $q('.skillrow')[3];
      b.focus();
      b.click();
      await sleep(120);
      const d = $q('[role=dialog]')[0];
      o.push(
        document.getElementById(d.getAttribute('aria-labelledby'))?.textContent.length > 2,
        d.contains(document.activeElement),
      );
      $q('.modal .x')[0].click();
      await sleep(60);
      o.push(document.activeElement === b);
      return o.every(Boolean);
    }),
  );
  // double-click: the second half lands on the dark part around the pop-up, and doesn't close what the first half opened
  const twice = await ev(async () => {
    document.querySelectorAll('.modal').forEach(m => m.remove());
    $q('.skillrow')[2].click();
    const m = $q('.modal')[0],
      around = () => m.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    around();
    await sleep(350);
    const still = $q('.modal').length;
    await sleep(500);
    around();
    await sleep(350);
    return [still, $q('.modal').length];
  });
  ok('a double-click opens a pop-up and leaves it open', twice[0] === 1);
  ok('...and a click next to it closes it later', twice[1] === 0);
  // what a screen reader hears at a choice
  const heard = await ev(async () => {
    const L = [];
    new MutationObserver(() => L.push(document.getElementById('live').lastElementChild?.textContent)).observe(
      document.getElementById('live'),
      { childList: true },
    );
    S.set.answer = 'lines';
    void app.play('the-call', 0);
    await drive(() => $q('.gutbtn').length);
    await sleep(80);
    const g = L[L.length - 1];
    await drive(() => $q('.cues .cue').length);
    await sleep(80);
    return [g, L[L.length - 1], $q('.ask')[0].textContent, !!document.activeElement.closest('.pan')];
  });
  ok(
    'questions and answers get read out loud',
    /First instinct/.test(heard[0]) &&
      /1: .*2: /.test(heard[0]) &&
      heard[1].startsWith(heard[2].trim()) &&
      /1: .*2: .*3: /.test(heard[1]),
    heard[1].slice(0, 110),
  );
  ok('...and the keyboard is on the question', heard[3], 'yes');
  await ev(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  await zz(250);
  await ev(() => btn('Leave').click());
  await zz(900);
  // with "Reduce motion" on in macOS, time bars still say how much time is left
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const bar = await ev(async () => {
    S.set.clock = true;
    void app.play('the-call', 0);
    await drive(() => $q('.gutbtn').length);
    await sleep(500);
    const i = $q('.fuse i')[0],
      left = () => new DOMMatrix(getComputedStyle(i).transform).a;
    if (!i) return -1;
    for (let k = 0; k < 20 && left() > 0.995; k++) await sleep(100); // on a busy Mac it starts a little late
    return left();
  });
  ok(
    'with reduced motion, a time bar still shows the time',
    bar > 0.5 && bar < 1,
    `${Math.round(bar * 100)}% left after half a second`,
  );
  await p.emulateMediaFeatures([]);
};
// ---------- the save ----------
const RAW = async t => {
  const p = await t.tab();
  await p.open();
  return p.ev(() => {
    seedSave(41);
    S.seen = { intro: true, adult: true, open: true, tips: { cam: 9, turn: 9, keys: true }, news: window.newest };
    Object.assign(S.set, { voice: false, motion: false });
    S.journal.push({ t: Date.now(), q: 'Q', a: 'My private note' });
    return JSON.stringify(S);
  });
};
/** Puts texts into storage before the game's own code runs. */
const inject = K => {
  if (location.protocol !== 'file:') return;
  const v = sessionStorage.getItem('inject');
  if (v !== null) {
    sessionStorage.removeItem('inject');
    localStorage.clear();
    for (const [k, x] of Object.entries(JSON.parse(v))) localStorage.setItem(k, x);
  }
};
const has = () => {
  const o = window.S;
  return {
    day: o.day,
    scenes: Object.keys(o.scenes).length,
    notes: o.journal.length,
    drills: Object.keys(o.drills).length,
  };
};
/** Opens every page, and says which ones broke. */
const visit = async () => {
  const o = [];
  const bad = console.error;
  console.error = (...a) => o.push(String(a[0]?.message || a[0]).slice(0, 80));
  for (const f of ['front', 'hub', 'program', 'tests', 'company', 'progress', 'journal', 'settings', 'find']) {
    app[f]();
    await sleep(12);
    if (document.body.dataset.page === 'oops') o.push(f);
  }
  app.hub();
  await sleep(10);
  void app.runToday();
  await sleep(60);
  if (document.body.dataset.page === 'oops') o.push('today');
  document.querySelectorAll('.modal').forEach(m => m.remove());
  console.error = bad;
  return o;
};
G.saves = async t => {
  const { ok, tab } = t,
    raw = await RAW(t),
    healthy = JSON.parse(raw),
    want = {
      scenes: Object.keys(healthy.scenes).length,
      notes: healthy.journal.length,
      drills: Object.keys(healthy.drills).length,
    },
    V = {};
  const mut = (n, f) => {
    const o = JSON.parse(raw);
    f(o);
    V[n] = JSON.stringify(o);
  };
  mut(
    'today lists a simulation that\u2019s gone',
    o => (o.today = { day: o.day, items: ['breath', 'scene:some-old-scene', 'notes'], complete: [] }),
  );
  mut(
    'played a simulation that\u2019s gone',
    o =>
      (o.scenes['some-old-scene'] = {
        plays: [{ t: 1, score: 0.7, end: 'x', mode: 0, bond: {} }],
        best: 0.7,
        runs: [1, 0, 0],
      }),
  );
  mut(
    'today lists a drill that\u2019s gone',
    o => (o.today = { day: o.day, items: ['breath', 'drill:gone', 'notes'], complete: [] }),
  );
  for (const k of [
    'days',
    'scenes',
    'drills',
    'par',
    'journal',
    'tests',
    'back',
    'done',
    'pins',
    'log',
    'plans',
    'missions',
    'gut',
    'mem',
    'bond',
    'cards',
  ])
    mut('no ' + k, o => (o[k] = null));
  mut('one skill missing', o => (o.skill.calm = null));
  mut('day 0', o => {
    o.day = 0;
    o.today = null;
  });
  mut('day 200', o => {
    o.day = 200;
    o.today = null;
  });
  mut('parenting without its list', o => (o.par = { quiz: null }));
  mut('no topic list', o => (o.set.skip = null));
  V['just null'] = 'null';
  V['just {}'] = '{}';
  V['cut in half'] = raw.slice(0, raw.length >> 1);
  // As it happens in real life: the game was fine yesterday (so there's a good copy), and today the save is broken.
  const names = Object.keys(V),
    lost = [],
    broke = [],
    quiet = [];
  await Promise.all(
    [0, 1, 2, 3].map(async k => {
      const cx = await b.createBrowserContext(),
        q = await cx.newPage();
      q.on('pageerror', e => broke.push('PAGE ' + e.message.slice(0, 80)));
      await q.evaluateOnNewDocument(inject, KEY);
      await q.goto(file);
      for (const n of names.filter((_, i) => i % 4 === k)) {
        await q.evaluate(
          (K, good, x) =>
            sessionStorage.setItem(
              'inject',
              JSON.stringify({ [K]: x, [K + '.last']: good, [K + '.last.day']: '2026-01-02' }),
            ),
          KEY,
          raw,
          V[n],
        );
        await q.goto(file);
        const up = await q.waitForFunction('window.ready===true', { timeout: 25000 }).then(
          () => true,
          () => false,
        );
        if (!up) {
          broke.push(n + ': never started');
          continue;
        }
        const r = await q.evaluate(
          (has, visit) => {
            window.sleep = ms => new Promise(r => setTimeout(r, ms));
            engine.r.render = () => {};
            return (async () => ({
              has: (0, eval)('(' + has + ')')(),
              note: document.querySelector('.fnote')?.innerText.replace(/\s+/g, ' ') || '',
              broke: await (0, eval)('(' + visit + ')')(),
            }))();
          },
          has.toString(),
          visit.toString(),
        );
        if (
          r.has.scenes !== want.scenes ||
          r.has.notes !== want.notes ||
          r.has.drills !== want.drills ||
          (r.has.day !== 42 && n !== 'day 200')
        )
          lost.push(`${n}: ${JSON.stringify(r.has)}`);
        if (r.broke.length) broke.push(`${n}: ${r.broke.slice(0, 2).join(', ')}`);
        if (/^no |^just|^cut|missing|day 0/.test(n) && !/damaged|can\u2019t read/.test(r.note)) quiet.push(n);
      }
      await cx.close();
    }),
  );
  ok(`${names.length} broken saves: nothing is lost`, !lost.length, lost.slice(0, 4).join(' | '));
  ok('...every page still opens', !broke.length, broke.slice(0, 4).join(' | '));
  ok('...and the first page says what happened', !quiet.length, quiet.join(', '));
  const p = await tab({ before: inject, arg: KEY }),
    { ev } = p;
  await p.open();
  await ev((K, x) => sessionStorage.setItem('inject', JSON.stringify({ [K]: x })), KEY, raw.slice(0, raw.length >> 1));
  await p.open();
  ok(
    'cut in half with no copy at all: it gets back what it can, and keeps the damaged one',
    await ev(
      K =>
        Object.keys(S.scenes).length > 30 &&
        /damaged/.test($q('.fnote')[0]?.innerText) &&
        localStorage.getItem(K + '.damaged')?.length > 1000,
      KEY,
    ),
    JSON.stringify(await ev(has)),
  );
  await ev((K, x) => sessionStorage.setItem('inject', JSON.stringify({ [K]: x })), KEY, raw);
  await p.open();
  const t0 = await ev(K => localStorage.getItem(K), KEY);
  await p.goto('about:blank');
  await p.open();
  ok('just opening and closing the game changes nothing', (await ev(K => localStorage.getItem(K), KEY)) === t0);
  // five days
  await ev(async K => {
    const D = Date,
      day = 864e5;
    for (let i = 7; i >= 1; i--) {
      const off = i * day;
      S.journal.push({ t: D.now() - off, q: 'q', a: 'note of day -' + i });
      const F = function (...a) {
        return new.target ? (a.length ? new D(...a) : new D(D.now() - off)) : new D(D.now() - off).toString();
      };
      F.now = () => D.now() - off;
      F.parse = D.parse;
      F.UTC = D.UTC;
      F.prototype = D.prototype;
      window.Date = F;
      S.xp += 1;
      dispatchEvent(new Event('pagehide'));
      await sleep(60);
    }
    window.Date = D;
    S.xp += 1;
    dispatchEvent(new Event('pagehide'));
    await sleep(120);
  }, KEY);
  const kept = await ev(K => JSON.parse(localStorage.getItem(K + '.days')).map(c => c.day), KEY);
  ok('it keeps the last five days by itself', kept.length === 5 && new Set(kept).size === 5, kept.join(' '));
  await ev(() => {
    void app.copies();
  });
  await p.popup();
  ok('...and "Get a copy back" lists them', (await ev(() => $q('.copies .row').length)) === 5);
  const n0 = await ev(() => S.journal.length);
  await ev(() => {
    $q('.copies .row')[3].click();
  });
  await zz(300);
  await p.popup();
  const asks = await ev(() => $q('.modal')[0].innerText.replace(/\s+/g, ' '));
  ok(
    '...it asks first, with what\u2019s in it',
    /Replace what you have now/.test(asks) && /day 42, \d+ simulations, \d+ notes/.test(asks),
    asks.slice(0, 150),
  );
  await ev(() => btn('Yes, use the copy').click());
  await zz(500);
  const n1 = await ev(() => S.journal.length);
  await ev(() => {
    void app.undoCopy();
  });
  await p.popup();
  await ev(() => btn('Go back to that').click());
  await zz(500);
  ok(
    '...and it can be undone',
    n1 < n0 && (await ev(() => S.journal.length)) === n0,
    `${n0} notes, then ${n1}, then ${await ev(() => S.journal.length)}`,
  );
  // full
  const full = await ev(async K => {
    const fill = () => {
      const s = 'x'.repeat(65536);
      let n = 0;
      try {
        for (let i = 0; i < 400; i++) {
          localStorage.setItem('fill' + i, s);
          n++;
        }
      } catch {}
      for (let k = 32768; k >= 1; k >>= 1)
        try {
          localStorage.setItem('tail' + k, 'x'.repeat(k));
        } catch {}
    };
    fill();
    S.journal.push({ t: Date.now(), q: 'q', a: 'I finally called my brother. '.repeat(9000) });
    dispatchEvent(new Event('pagehide'));
    await sleep(80);
    const warn = () => document.querySelector('.savewarn')?.innerText.replace(/\s+/g, ' ') || '';
    const a = warn();
    app.progress();
    await sleep(60);
    const c = warn();
    for (const k of Object.keys(localStorage)) if (/^(fill|tail)/.test(k)) localStorage.removeItem(k);
    S.xp++;
    dispatchEvent(new Event('pagehide'));
    await sleep(60);
    return [a, c, warn(), JSON.parse(localStorage.getItem(K)).journal.length === S.journal.length];
  }, KEY);
  ok(
    'storage full: a warning that stays, with a way to save a copy',
    /isn\u2019t being saved/.test(full[0]) && /Save a copy/.test(full[0]) && full[0] === full[1],
    full[0],
  );
  ok('...and it goes away once saving works again, with nothing lost', full[2] === '' && full[3]);
};
// ---------- wrong files, two windows, the Mac app ----------
G.files = async t => {
  const { ok, tab } = t,
    raw = await RAW(t);
  fs.mkdirSync(files, { recursive: true });
  const o = f => {
      const x = JSON.parse(raw);
      f(x);
      return JSON.stringify(x);
    },
    evil = '<img src=x onerror="window.pwned=1"><script>window.pwned=1</script>';
  const F = {
    'hello.txt': 'hello, this is a letter',
    'other-app.json': '{"name":"something else","items":[1,2,3]}',
    'null.json': 'null',
    'newer-version.json': o(x => (x.v = 2)),
    'almost-empty.json': '{"v":1,"player":{}}',
    'huge.json': o(x => x.journal.push({ t: 1, q: 'q', a: 'word '.repeat(1300000) })),
    'hostile.json': o(x => {
      x.player.name = evil;
      x.journal.push({ t: 2, q: evil, a: evil });
      x.plans[0].when = evil;
      Object.values(x.scenes)[0].plays[0].end = evil;
      x.missions[0].text = evil;
    }),
    'damaged.json': o(x => {
      x.scenes = null;
      x.set.skip = null;
    }),
  };
  for (const [n, x] of Object.entries(F)) fs.writeFileSync(path.join(files, n), x);
  const p = await tab({ before: inject, arg: KEY }),
    { ev } = p;
  await p.open();
  await ev((K, x) => sessionStorage.setItem('inject', JSON.stringify({ [K]: x })), KEY, raw);
  await p.open();
  const start = JSON.stringify(await ev(has));
  for (const n of Object.keys(F)) {
    await ev(() => {
      void app.loadCopy();
    });
    await (await p.$('.copyfile')).uploadFile(path.join(files, n));
    await p.waitForFunction(() => document.querySelector('.modal:not(.out) .btn'), { timeout: 9000 }).catch(() => {});
    await zz(120);
    const says = await ev(() => $q('.modal')[0]?.innerText.replace(/\s+/g, ' ') || 'nothing'),
      takes = /Replace what you have now/.test(says);
    if (/hello|other|null|newer|empty/.test(n)) {
      ok(
        `${n}: says what\u2019s wrong and changes nothing`,
        !takes && /Nothing was changed/.test(says) && JSON.stringify(await ev(has)) === start,
        says.slice(0, 120),
      );
      await ev(() => btn('Okay').click());
      await zz(250);
      continue;
    }
    ok(`${n}: asks before it replaces anything`, takes && JSON.stringify(await ev(has)) === start, says.slice(0, 150));
    await ev(() => btn('Yes, use the copy').click());
    await zz(700);
    if (n === 'huge.json') {
      const m = await ev(() => $q('.modal')[0]?.innerText || '');
      ok(
        '...it doesn\u2019t fit, so nothing was changed',
        /doesn\u2019t fit/.test(m) && JSON.stringify(await ev(has)) === start,
        m.replace(/\s+/g, ' ').slice(0, 90),
      );
      await ev(() => btn('Okay').click());
      await zz(250);
      continue;
    }
    const broke = await ev(visit);
    await zz(100);
    ok(
      '...every page opens, and no code in it ran',
      !broke.length && !(await ev(() => window.pwned)),
      broke.join(', '),
    );
    const up = await (async () => {
      await p.open(20000);
      return ev(() => !!$q('.front .btn').length);
    })();
    ok('...and the game starts again', up);
    await ev(() => {
      void app.undoCopy();
    });
    await p.popup();
    await ev(() => btn('Go back to that')?.click());
    await zz(500);
    ok('...undo brings everything back', JSON.stringify(await ev(has)) === start, JSON.stringify(await ev(has)));
  }
  // the Mac app: today's copy goes out, and its files come back
  const m = await tab({
    before: K => {
      window.sentOut = [];
      window.webkit = {
        messageHandlers: {
          game: {
            postMessage: x => {
              sentOut.push(x);
              if (x.do === 'backups')
                setTimeout(() => window.__backups(JSON.parse(localStorage.getItem('fakefiles') || '[]')), 20);
            },
          },
        },
      };
    },
    arg: KEY,
  });
  await m.open();
  await m.ev(x => {
    localStorage.setItem(
      'fakefiles',
      JSON.stringify([
        { day: '2026-12-20', text: x },
        { day: '2026-12-21', text: 'garbage' },
      ]),
    );
    S.xp += 5;
    dispatchEvent(new Event('pagehide'));
  }, raw);
  await zz(200);
  const out = await m.ev(() =>
    sentOut.filter(x => x.do === 'backup').map(x => [x.day, JSON.parse(x.text).xp === S.xp]),
  );
  ok(
    'in the Mac app, every day goes into a real file',
    out.length >= 1 && /^\d{4}-\d\d-\d\d$/.test(out.at(-1)[0]) && out.at(-1)[1],
    JSON.stringify(out.at(-1)),
  );
  await m.ev(() => {
    void app.copies();
  });
  await m.popup();
  ok(
    '...and those files are on the list too',
    /File/.test(await m.ev(() => $q('.copies')[0].innerText)),
    (await m.ev(() => $q('.copies')[0].innerText)).replace(/\s+/g, ' '),
  );
  await p.ev(() => {
    void app.copies();
  });
  await p.popup();
  ok('...but not where there is no app', !/File/.test(await p.ev(() => $q('.copies')[0].innerText)));
};
G.windows = async t => {
  const { ok, tab } = t,
    raw = await RAW(t),
    a = await tab({ before: inject, arg: KEY });
  await a.open();
  await a.ev((K, x) => sessionStorage.setItem('inject', JSON.stringify({ [K]: x })), KEY, raw);
  await a.open();
  const c = await tab();
  await c.open();
  await c.ev(() => app.hub());
  const st = p =>
      p.evaluate(K => {
        const o = JSON.parse(localStorage.getItem(K));
        return { notes: o.journal.length, xp: o.xp, day: o.day };
      }, KEY),
    s0 = await st(a);
  await a.ev(async () => {
    app.hub();
    for (let i = 0; i < 3; i++) {
      S.journal.push({ t: Date.now() + i, q: 'q', a: 'from A ' + i });
      S.today = null;
      await app.closeDay();
    }
  });
  await zz(500);
  const s1 = await st(a);
  await c.close({ runBeforeUnload: false });
  await zz(400);
  const s2 = await st(a);
  ok(
    'closing a second window doesn\u2019t undo what you did in the first',
    s2.notes === s0.notes + 3 && s2.day === s0.day + 3 && s2.xp === s1.xp,
    JSON.stringify([s0, s2]),
  );
  const d = await tab();
  await d.open();
  await d.ev(() => app.hub());
  await d.ev(() => {
    S.journal.push({ t: Date.now(), q: 'q', a: 'from D' });
    S.xp += 50;
  });
  await a.ev(() => {
    S.journal.push({ t: Date.now() + 1, q: 'q', a: 'from A at the same time' });
    S.xp += 7;
    dispatchEvent(new Event('pagehide'));
  });
  await zz(500);
  await d.ev(() => dispatchEvent(new Event('pagehide')));
  await zz(400);
  const s3 = await st(a);
  ok('doing something in both keeps both', s3.notes === s2.notes + 2 && s3.xp === s2.xp + 57, JSON.stringify(s3));
  ok(
    '...and both windows know',
    (await a.ev(() => S.journal.length)) === s3.notes && (await d.ev(() => S.journal.length)) === s3.notes,
  );
  await a.ev(() => {
    void app.erase();
  });
  await zz(150);
  await a.ev(() => btn('Erase it all').click());
  await zz(2500);
  await a.waitForFunction('window.ready===true', { timeout: 30000 }).catch(() => {});
  await d.close();
  await zz(400);
  const left = await a.evaluate(() =>
    Object.keys(localStorage)
      .map(k => [k, localStorage.getItem(k)])
      .filter(([, v]) => /My private note|from A/.test(v))
      .map(x => x[0]),
  );
  const s4 = await st(a);
  ok(
    '"Erase it all" erases it, also with another window open',
    s4.notes === 0 && !left.length,
    JSON.stringify(s4) + left.join(),
  );
};
// ---------- time, sound, and the graphics stopping ----------
G.play = async ({ ok, tab }) => {
  const p = await tab(),
    { ev } = p;
  await p.open();
  await p.played({ answer: 'lines' });
  const mins = await ev(async () => {
    const m0 = S.mins;
    void app.scene('forty-dollars-over');
    await sleep(400);
    const rt = performance.now.bind(performance);
    let add = 0;
    performance.now = () => rt() + add;
    add = 9 * 3600e3;
    await sleep(1200);
    performance.now = rt;
    btn('Start').click();
    await drive(() => document.body.dataset.page === 'report');
    return S.mins - m0;
  });
  ok(
    '"Played" only counts playing, not the hours on the page before',
    mins < 3,
    mins.toFixed(2) + ' minutes for a quick run',
  );
  // a hidden window goes quiet
  const heard = await ev(async () => {
    const L = [],
      f = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (v, ...a) {
      L.push(v);
      return f.call(this, v, ...a);
    };
    AU.unlock();
    await sleep(200);
    const hide = on => {
      Object.defineProperty(document, 'hidden', { value: on, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    L.length = 0;
    hide(true);
    await sleep(900);
    const quiet = L.includes(0);
    L.length = 0;
    hide(false);
    for (let k = 0; k < 50 && !L.includes(1); k++) await sleep(100); // waking the sound up can take a while on a busy Mac
    AudioParam.prototype.setTargetAtTime = f;
    return [quiet, L.includes(1)];
  });
  ok(
    'when the window is hidden, the sound goes quiet, and it comes back with the window',
    heard[0] && heard[1],
    heard.join(),
  );
  await ev(() => app.settings());
  await zz(250);
  await ev(() => dispatchEvent(new Event('gpu-lost')));
  await zz(600);
  await p.waitForFunction('window.ready===true', { timeout: 60000 });
  await zz(300);
  ok(
    'after the graphics stop, you\u2019re back on the page you were on',
    (await p.where()) === 'settings',
    await p.where(),
  );
  await ev(() => {
    window.$q = s => [...document.querySelectorAll(s)].filter(e => !e.closest('.leaving,.out'));
    S.spot = { id: 'the-call', mode: 0, tape: [{ k: 'gut', v: null }], t: 1 };
    app.hub();
  });
  await zz(250);
  await ev(() => dispatchEvent(new Event('gpu-lost')));
  await zz(600);
  await p.waitForFunction('window.ready===true', { timeout: 60000 });
  await zz(300);
  ok('...and not in a simulation you left some time ago', (await p.where()) === 'hub', await p.where());
  const late = await tab({
    before: () => {
      const D = Date;
      let off = 0;
      window.setNow = s => {
        off = new D(s).getTime() - D.now();
      };
      const F = function (...a) {
        return new.target ? (a.length ? new D(...a) : new D(D.now() + off)) : new D(D.now() + off).toString();
      };
      F.now = () => D.now() + off;
      F.parse = D.parse;
      F.UTC = D.UTC;
      F.prototype = D.prototype;
      window.Date = F;
    },
  });
  await late.open();
  await late.played();
  // The copy for the day says which day the game thinks it is.
  const days = await late.ev(key => {
    return ['2026-03-02T23:40:00', '2026-03-04T00:10:00', '2026-03-04T03:59:00', '2026-03-04T04:01:00'].map(t => {
      setNow(t);
      S.xp++;
      dispatchEvent(new Event('pagehide')); // saves right away
      return localStorage.getItem(key + '.last.day').slice(-2);
    });
  }, KEY);
  ok('playing until ten past midnight is still the same evening', days.join() === '02,03,03,04', days.join());
};

const want = process.argv.slice(2),
  names = Object.keys(G).filter(n => !want.length || want.includes(n)),
  queue = names.slice(),
  t0 = Date.now(),
  LIMIT = +(process.env.LIMIT || 80) * 1000;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const n = queue.shift(),
        t = await table(n),
        at = Date.now();
      let late;
      try {
        await Promise.race([
          G[n](t),
          new Promise(
            (_, no) =>
              (late = setTimeout(
                () =>
                  no(
                    new Error(
                      `more than ${LIMIT / 1000} seconds. The last thing that worked: ${t.out.at(-1) || 'nothing'}`,
                    ),
                  ),
                LIMIT,
              )),
          ),
        ]);
      } catch (e) {
        bad++;
        t.out.push(
          `WRONG ${n} stopped: ` +
            e.message.slice(0, 260) +
            ((await Promise.race([
              t.last
                ?.evaluate(
                  () =>
                    '\n      on "' +
                    document.body.dataset.page +
                    '": ' +
                    document.getElementById('ui').innerText.replace(/\s+/g, ' ').slice(0, 160),
                )
                .catch(() => ''),
              zz(2000),
            ])) || ''),
        );
      }
      clearTimeout(late);
      await Promise.race([t.done(), zz(5000)]);
      console.log([`--- ${n} (${Math.round((Date.now() - at) / 1000)}s)`, ...t.out].join('\n'));
    }
  }),
);
console.log(errs.length ? 'ERRORS ' + [...new Set(errs)].slice(0, 8).join('\n') : 'no errors');
console.log(bad ? `${bad} WRONG` : 'all good', `(${Math.round((Date.now() - t0) / 1000)}s)`);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]);
b.process()?.kill('SIGKILL');
fs.rmSync(prof, { recursive: true, force: true });
process.exit(bad || errs.length ? 1 : 0);
