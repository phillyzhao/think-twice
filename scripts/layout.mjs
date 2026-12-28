// node scripts/layout.mjs [pages|scenes|drills|all] [820x560,1100x700,...] [1,1.3]
// Opens every page at every window size and text size, and looks for things that cover each other, are cut off, or can't be reached (dev build).
// "drills" plays every drill, stops at every new kind of screen and tries it at every size (DRILL=cues,maths for only some of them).
// ALL=1 lists every problem, not only the first nine for each page. Pictures of what's wrong go to .work/shots/layout_*.jpg.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  what = process.argv[2] || 'pages';
const sizes = (process.argv[3] || '820x560,1100x700,1440x860,1920x1080,2560x1440,390x844')
    .split(',')
    .map(s => s.split('x').map(Number)),
  texts = (process.argv[4] || '1,1.3').split(',').map(Number);
const prof = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || process.env.TMPDIR || root, 'layout-')),
  shots = path.join(root, '.work/shots');
fs.mkdirSync(shots, { recursive: true });
const file = 'file://' + encodeURI(path.join(root, process.env.PAGE || 'dist/dev.html')),
  zz = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({
  protocolTimeout: 180000,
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

/** Runs in the page. Looks at every piece of text and every control, and says what's wrong with it. */
function look(box) {
  const out = [],
    W = innerWidth,
    H = innerHeight,
    slack = 3;
  // Everything can be hit while we look, or else a see-through layer would hide what it covers.
  const force = document.createElement('style');
  force.textContent = '*{pointer-events:auto!important}';
  document.head.appendChild(force);
  // Two ways to hide something on purpose: only for screen readers (a box of one pixel), and a row with room for one line, where whatever doesn't fit slips onto the next one.
  const tiny = q => (q.offsetWidth <= 2 || q.offsetHeight <= 2) && getComputedStyle(q).overflow === 'hidden';
  const wrappedAway = q => {
    const box = q.parentElement;
    if (!box || box === document.body) return false;
    const s = getComputedStyle(box);
    return (
      s.flexWrap === 'wrap' &&
      s.overflowY === 'hidden' &&
      q.getBoundingClientRect().top >= box.getBoundingClientRect().bottom - 2
    );
  };
  const shown = e => {
    if (e.checkVisibility && !e.checkVisibility()) return false;
    /* inside a closed drop-down, for one */ for (let q = e; q && q !== document.body; q = q.parentElement) {
      const s = getComputedStyle(q);
      if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.15 || tiny(q) || wrappedAway(q))
        return false;
    }
    return true;
  };
  const path = e =>
    (e.id ? '#' + e.id : '') +
    (typeof e.className === 'string' && e.className
      ? '.' + e.className.trim().split(/\s+/).join('.')
      : e.tagName.toLowerCase());
  const label = e =>
    (e.getAttribute?.('aria-label') || e.textContent || e.placeholder || e.type || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 38);
  /** Does this element put something on the screen at this point? */
  const paints = (e, x, y) => {
    if (/^(IMG|CANVAS|VIDEO|svg|path|circle|rect)$/i.test(e.tagName)) return e.id !== 'gl';
    const s = getComputedStyle(e),
      c = (s.backgroundColor.match(/[\d.]+/g) || []).map(Number),
      a = c.length > 3 ? c[3] : c.length ? 1 : 0;
    if (+s.opacity < 0.15) return false;
    if (a > 0.35 || (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage))) return true;
    for (const n of e.childNodes)
      if (n.nodeType === 3 && n.textContent.trim()) {
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const q of r.getClientRects())
          if (x >= q.left && x <= q.right && y >= q.top + 2 && y <= q.bottom - 2) return true;
      }
    return false;
  };
  const scrolls = (q, axis) => {
    const s = getComputedStyle(q);
    return axis === 'y'
      ? /auto|scroll/.test(s.overflowY) && q.scrollHeight > q.clientHeight + 2
      : /auto|scroll/.test(s.overflowX) && q.scrollWidth > q.clientWidth + 2;
  };
  const clips = (q, axis) => {
    const s = getComputedStyle(q);
    return (axis === 'y' ? s.overflowY : s.overflowX) !== 'visible';
  };
  /** Every line of text and every control, with where it is right now. */
  const things = () => {
    const L = [],
      seen = new Set(),
      walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      const e = n.parentElement;
      if (
        !n.textContent.trim() ||
        seen.has(e) ||
        e.closest('.leaving,.sr,.out,.tags,script,style,option,noscript') ||
        (e.closest('details:not([open])') && !e.closest('summary')) ||
        !shown(e)
      )
        continue;
      seen.add(e);
      const r = document.createRange();
      r.selectNodeContents(n);
      const q = [...r.getClientRects()].filter(k => k.width > 1 && k.height > 1);
      if (q.length) L.push({ e, rects: q, text: true });
    }
    for (const e of box.querySelectorAll('button,input,textarea,select,summary,img'))
      if (
        !e.closest('.leaving,.out,.pins,[aria-hidden=true],[hidden]') &&
        !(e.closest('details:not([open])') && !e.matches('summary')) &&
        shown(e) &&
        e.type !== 'file'
      ) {
        const r = e.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) L.push({ e, rects: [r], text: false });
      }
    return L;
  };
  const add = (kind, e, why) => {
    const s = `${kind}: "${label(e)}" ${path(e).slice(0, 50)} ${why}`;
    if (!out.includes(s)) out.push(s);
  };

  // ----- cut off: sticks out of something that hides the rest and doesn't scroll
  for (const { e, rects } of things()) {
    let r = {
        left: Math.min(...rects.map(q => q.left)),
        right: Math.max(...rects.map(q => q.right)),
        top: Math.min(...rects.map(q => q.top)),
        bottom: Math.max(...rects.map(q => q.bottom)),
      },
      y = true,
      x = true;
    for (let q = e; q && q !== document.documentElement && (x || y); q = q.parentElement) {
      const k = q.getBoundingClientRect(),
        s = getComputedStyle(q);
      if (y && clips(q, 'y') && q !== e) {
        if (scrolls(q, 'y')) {
          y = false;
          if (r.top + q.scrollTop * (q.currentCSSZoom || 1) < k.top - slack)
            add('CUT OFF', e, `above the top of ${path(q)}, and it doesn't scroll there`);
          r = { ...r, top: Math.max(0, k.top), bottom: k.bottom };
          y = true;
        } else if (r.bottom > k.bottom + slack || r.top < k.top - slack) {
          add('CUT OFF', e, `by ${Math.round(Math.max(r.bottom - k.bottom, k.top - r.top))}px in ${path(q)}`);
          y = false;
        }
      }
      if (x && clips(q, 'x') && s.textOverflow !== 'ellipsis') {
        if (scrolls(q, 'x') && !q.closest('[data-sideways]')) {
          if (r.right > k.right + slack) add('SIDEWAYS', e, `you'd have to scroll ${path(q)} sideways`);
          x = false;
        } else if (r.right > k.right + slack || r.left < k.left - slack) {
          add(
            'CUT OFF',
            e,
            `at the side by ${Math.round(Math.max(r.right - k.right, k.left - r.left))}px in ${path(q)}`,
          );
          x = false;
        }
      }
      if (s.position === 'fixed') break;
    }
    if (y && (r.bottom > H + slack || r.top < -slack))
      add('CUT OFF', e, `outside the window (${Math.round(r.top)} to ${Math.round(r.bottom)} of ${H})`);
    if (x && (r.right > W + slack || r.left < -slack))
      add('CUT OFF', e, `outside the window sideways (${Math.round(r.left)} to ${Math.round(r.right)} of ${W})`);
  }
  // ----- text that got shortened with three dots
  for (const e of box.querySelectorAll('*'))
    if (
      getComputedStyle(e).textOverflow === 'ellipsis' &&
      e.scrollWidth > e.clientWidth + 1 &&
      shown(e) &&
      !e.closest('.leaving') &&
      !e.closest('[aria-hidden=true]')
    )
      add('SHORTENED', e, '');

  // ----- covered: something else is painted on top of it. In a box that scrolls, only what no scrolling can uncover counts.
  const covered = where => {
    for (const { e, rects } of things())
      for (const r of rects) {
        const pts = [
          [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
          [r.left + Math.min(6, r.width / 3), (r.top + r.bottom) / 2],
          [r.right - Math.min(6, r.width / 3), (r.top + r.bottom) / 2],
        ];
        for (const [x, y] of pts) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          // Inside what's visible of every box it sits in?
          let inside = true,
            sc = null;
          for (let q = e.parentElement; q && q !== document.body; q = q.parentElement)
            if (clips(q, 'y') || clips(q, 'x')) {
              const k = q.getBoundingClientRect();
              if (x < k.left || x > k.right || y < k.top || y > k.bottom) inside = false;
              if (!sc && scrolls(q, 'y')) sc = q;
            }
          if (!inside) continue;
          let by = null;
          for (const q of document.elementsFromPoint(x, y)) {
            if (q === e || e.contains(q) || q.contains(e)) break;
            if (q.closest('.leaving,.out')) continue;
            if (e.tagName === 'IMG' && q.tagName === 'IMG' && q.parentElement === e.parentElement) break;
            /* two layers of one picture */ if (paints(q, x, y)) {
              by = q;
              break;
            }
          }
          if (!by || by.closest('.pins,.moremenu')) continue; // an open menu lies on top of things. That's what menus do
          if (sc) {
            const k = by.getBoundingClientRect(),
              mid = (k.top + k.bottom) / 2 < H / 2;
            if ((where === 'top') !== mid) continue;
          }
          add('COVERED', e, `by ${path(by).slice(0, 60)} "${label(by).slice(0, 20)}"`);
          break;
        }
      }
  };
  const scrollers = [box, ...box.querySelectorAll('*')].filter(e => scrolls(e, 'y')),
    was = scrollers.map(e => e.scrollTop);
  scrollers.forEach(e => (e.scrollTop = 0));
  covered('top');
  if (scrollers.length) {
    scrollers.forEach(e => (e.scrollTop = 1e6));
    covered('bottom');
    scrollers.forEach((e, i) => (e.scrollTop = was[i]));
  }
  force.remove();
  return out;
}

const problems = {},
  errs = new Set();
let checks = 0;
async function tab(w, h, z) {
  const c = await b.createBrowserContext(),
    p = await c.newPage();
  await p.setViewport({ width: w, height: h });
  p.on('pageerror', e => errs.add(e.message.slice(0, 200)));
  p.on(
    'console',
    m => m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text()) && errs.add(m.text().slice(0, 200)),
  ); // (voices that aren't there)
  await p.goto(file);
  await p.waitForFunction('window.ready===true', { timeout: 60000 });
  await p.addScriptTag({
    content: `window.look = ${look.toString()}; window.top1 = () => document.querySelector('.modal:not(.out)') || (document.querySelector('.toast,.savewarn') ? document.getElementById('ui') : [...document.querySelectorAll('.page:not(.leaving)')].pop());`,
  });
  await p.evaluate(z => {
    seedSave(41);
    S.seen = { intro: true, adult: true, open: true, tips: { turn: 9, keys: true, cam: 9 }, news: window.newest };
    Object.assign(S.set, { voice: false, motion: false, size: z });
    engine.auto = false;
    engine.setQuality('low');
    // Where things are doesn't depend on the 3D picture, so nothing gets drawn. That makes this about five times faster.
    engine.r.render = () => {};
    engine.build = () => {
      engine.comp = null;
    };
    engine.comp = null;
    engine.r.compileAsync = undefined;
    app.size();
  }, z);
  p.done = () => c.close();
  return p;
}
async function check(p, tag, name) {
  // Nothing counts while it's still fading in.
  await p
    .waitForFunction(
      () =>
        document
          .getAnimations()
          .every(
            a =>
              a.playState !== 'running' ||
              a.effect.getTiming().iterations === Infinity ||
              a.effect.getTiming().duration > 1500,
          ),
      { timeout: 1500, polling: 40 },
    )
    .catch(() => {});
  checks++;
  const L = await p.evaluate(() => look(top1()));
  if (L.length) {
    (problems[name] ||= []).push([tag, L]);
    const f = `layout_${name.replace(/\W+/g, '-')}_${tag}.jpg`;
    if (Object.values(problems).flat().length < 60)
      await p.screenshot({ path: path.join(shots, f), type: 'jpeg', quality: 70 });
  }
}
/** Every page there is, in one long click-through. */
const PAGES = [
  ['front', 'app.front()'],
  ['front, first time', 'S.seen.adult=S.seen.intro=false;app.front()'],
  ['who', 'S.seen.adult=S.seen.intro=true;app.who(true)'],
  ['people in your life', 'app.people(true)'],
  ['how to answer', 'app.begin2()'],
  ['how to play', 'app.begin3()'],
  ['brain', 'app.hub()', 700],
  ['brain, first day', 'S.day=1;S.today=null;app.hub()', 400],
  [
    'brain, half a day done',
    "S.day=9;S.today=null;app.hub();S.today.complete=S.today.items.slice(0,2);S.spot={id:'the-call',mode:0,tape:[{k:'gut',v:null}],t:1};app.hub()",
    400,
  ],
  ['brain, all day done', 'S.spot=null;S.today.complete=S.today.items.slice();app.hub()', 300],
  ['brain, no colors', 'S.set.colors=false;app.hub()', 900],
  ['brain, apart', "S.set.colors=true;app.hub();btn('Take it apart')?.click()", 700],
  ['area', "btn('Put it back')?.click();app.hub('hippocampus')", 700],
  ['area, long name', "app.hub('tpj')", 500],
  ['find', 'app.find()'],
  ['find, my dad', "app.find('my dad')"],
  ['find, help', "app.find('i want to die')"],
  ['find, nothing', "app.find('zxqv')"],
  [
    'menu open',
    "app.find('');[...document.querySelectorAll('.page:not(.leaving) .morebtn')].find(e=>e.offsetParent).click()",
  ],
  ['briefing', "app.scene('the-call')", 700],
  ['briefing, nine people', "app.scene('opening-night')", 500],
  ['briefing, parent', "app.scene('the-rest-of-the-week')", 500],
  ['briefing, longest', "app.scene('sunday-lunch')", 500],
  ['briefing, all open', "$q('.brief details').forEach(d=>d.open=true)"],
  ['program', 'app.program()'],
  ['tests', 'app.tests()'],
  ['tests, all open', "$q('details').forEach(d=>d.open=true)"],
  ['parenting', 'S.par.quiz={steady:3,strict:3,easy:1,away:1};app.parenting()'],
  ['quiz', 'app.quiz()'],
  ['people', 'app.company()', 700],
  ['a person', "app.person('remy')"],
  ['progress', "document.querySelector('.modal .x').click();app.progress()", 400],
  ['progress, all open', "$q('details').forEach(d=>d.open=true)"],
  ['a skill', "app.skill('repair')"],
  ['a badge', "document.querySelector('.modal .x').click();$q('.pb')[1].click()", 400],
  ['journal', "document.querySelector('.modal .btn').click();app.journal()", 400],
  ['settings', 'app.settings()'],
  ['settings, all open', "$q('details').forEach(d=>d.open=true)"],
  ['sources', 'app.sources()'],
  ['keys', 'app.keys()'],
  ["what's new", "document.querySelector('.modal .x').click();app.news()", 400],
  ['topics', "document.querySelector('.modal .x').click();app.leaveOut()", 400],
  ['copies', "document.querySelector('.modal .btn').click();app.copies()", 500],
  ['erase', "document.querySelector('.modal .x').click();app.erase()", 400],
  [
    'a message',
    "document.querySelector('.modal .btn').click();document.querySelectorAll('.toast').forEach(t=>t.remove());app.progress();dispatchEvent(new CustomEvent('rankup',{detail:{name:'Version 0.9',line:'You barely have to think about it now.'}}))",
    1700,
  ],
  ['wrap up', 'app.dayNotes()', 400],
  ['your week', 'app.weekNotes()'],
  ['day done', 'app.closeDay()', 500],
  ['practice your own', 'app.own()'],
  ['what to work on', 'app.aims?.(()=>app.hub())'],
  ['go to a day', 'app.program();app.jump?.(12)', 400],
  // The last one: from here on nothing can be saved, and the warning about it stays.
  [
    'warning',
    "document.querySelector('.modal .btn')?.click();app.find('');Storage.prototype.setItem=()=>{throw new Error('full')};S.xp++;dispatchEvent(new Event('pagehide'))",
    400,
  ],
];
async function pages(w, h, z) {
  const p = await tab(w, h, z),
    tag = `${w}x${h}@${z}`;
  await p.evaluate(() => {
    window.$q = s => [...document.querySelectorAll(s)].filter(e => !e.closest('.leaving'));
    window.btn = t => $q('button').find(b => b.textContent.trim().startsWith(t));
  });
  for (const [name, js, ms = 260] of PAGES) {
    try {
      await p.evaluate(js + ';1');
      await zz(ms);
      await check(p, tag, name);
    } catch (e) {
      (problems[name] ||= []).push([tag, ['BROKE: ' + e.message.slice(0, 160)]]);
    }
  }
  await p.done();
}
const all = sizes.flatMap(([w, h]) => texts.map(z => [w, h, z]));
/** A few tabs next to each other, all in the same Chrome. */
const run = async (jobs, f, many = 4) => {
  const q = jobs.slice();
  await Promise.all(
    Array.from({ length: many }, async () => {
      while (q.length) await f(...q.shift());
    }),
  );
};
const t0 = Date.now();
if (what === 'pages' || what === 'all') await run(all, pages);
if (what === 'scenes' || what === 'all')
  await (await import('./extra/layout-more.mjs')).scenes({ all, run, tab, check, zz, problems });
if (what === 'drills' || what === 'all')
  await (await import('./extra/layout-more.mjs')).drills({ all, run, tab, check, zz, problems });

let n = 0;
for (const [name, L] of Object.entries(problems)) {
  const by = new Map();
  for (const [tag, x] of L) for (const s of x) by.set(s, new Set([...(by.get(s) || []), tag]));
  n += by.size;
  // What's wrong in a normal window comes first. A phone-sized one only has to work somehow.
  const phone = tags => [...tags].every(t => parseInt(t) < 600),
    list = [...by].sort((a, b) => phone(a[1]) - phone(b[1])),
    most = process.env.ALL ? Infinity : 9;
  console.log(`\n${name}`);
  for (const [s, tags] of list.slice(0, most)) console.log(`  ${s}   [${[...tags].join(' ')}]`);
  if (by.size > most) console.log(`  ...and ${by.size - most} more (ALL=1 shows them)`);
}
console.log(
  `\n${checks} looks in ${Math.round((Date.now() - t0) / 1000)}s: ${n ? n + ' problems' : 'nothing covers anything, and nothing is cut off'}`,
);
if (errs.size) console.log('ERRORS', [...errs].slice(0, 6));
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]);
b.process()?.kill('SIGKILL');
fs.rmSync(prof, { recursive: true, force: true });
process.exit(n || errs.size ? 1 : 0);
