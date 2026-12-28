// Runs inside the page, for scripts/keyboard.mjs. Plays with nothing but keys: `press(key)` sends a real one, `hold(key, ms)` keeps it down. Returns a list of problems.
// PART is 'pages', 'day' or 'drills:<n>/<of>'.
const sleep = ms => new Promise(r => setTimeout(r, ms)),
  Q = s => [...document.querySelectorAll(s)].filter(e => !e.closest('.leaving,.out')),
  wrong = [],
  notes = [];
const no = t => {
    if (!wrong.includes(t)) wrong.push(t);
  },
  page = () => document.body.dataset.page,
  box = () => Q('.modal').pop() || Q('.page').pop();
const shown = e => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && (e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : true);
};
const nameOf = e =>
  (
    e.getAttribute('aria-label') ||
    (e.getAttribute('aria-labelledby') || '')
      .split(' ')
      .map(i => document.getElementById(i)?.textContent)
      .join(' ')
      .trim() ||
    e.closest('label')?.textContent ||
    e.textContent ||
    e.querySelector('img')?.alt ||
    e.title ||
    e.placeholder ||
    ''
  ).trim();
const what = e =>
  `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} "${nameOf(e).slice(0, 24)}"`;
const controls = b =>
  [...b.querySelectorAll('button,input,textarea,select,summary,a[href],[tabindex="0"]')].filter(
    e =>
      !e.disabled &&
      e.tabIndex >= 0 &&
      shown(e) &&
      !(e.closest('details:not([open])') && !e.matches('summary')) &&
      !e.closest('[inert]') &&
      e.type !== 'file',
  );
const lost = () => !document.activeElement || document.activeElement === document.body;
/** Is anything in here a button without a name, for somebody who can't see it? */
const unnamed = (b, where) => {
  for (const e of controls(b)) if (!nameOf(e)) no(`${where}: ${what(e)} has no name`);
  const d = b.closest('.modal')?.querySelector('[role=dialog]');
  if (d && !document.getElementById(d.getAttribute('aria-labelledby'))) no(`${where}: the pop-up has no name`);
};
/** Goes through everything on the page with Tab, once around. */
async function walk(where) {
  await sleep(150);
  if (lost()) {
    await sleep(150);
    if (lost()) no(`${where}: the keyboard isn't anywhere`);
  }
  const b = box(),
    all = controls(b),
    got = new Set();
  unnamed(b, where);
  for (let i = 0; i < all.length + 24 && got.size < all.length; i++) {
    await press('Tab');
    const a = document.activeElement;
    if (a && a !== document.body) {
      got.add(a);
      if (!shown(a)) no(`${where}: the keyboard is on something nobody can see, ${what(a)}`);
    }
  }
  const missed = all.filter(e => !got.has(e) && e.isConnected);
  if (missed.length) no(`${where}: Tab never gets to ${missed.length} of ${all.length}, like ${what(missed[0])}`);
  notes.push(`${where} ${got.size}`);
}
async function tabTo(test, max = 90) {
  for (let i = 0; i <= max; i++) {
    const a = document.activeElement;
    if (a && a !== document.body && test(a)) return true;
    await press('Tab');
  }
  return false;
}
const on = t => e => nameOf(e).startsWith(t);
async function type(t) {
  for (const c of t) await press(c);
}

// ----- a simulation and a drill, by keys
let gone = 0;
async function simulation(ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms && page() === 'play') {
    if (lost()) {
      if (++gone > 6)
        no(
          'in a simulation: the keyboard was on nothing for a while, at "' +
            (Q('.ask,.line')[0]?.textContent || '').slice(0, 40) +
            '"',
        );
    } else gone = 0;
    if (Q('.modal').length) await press('Enter');
    else if (Q('.gutbtn').length || Q('.cues .cue').length) {
      unnamed(box(), 'a choice');
      await press('1');
    } else if (Q('.holdring').length) await hold(' ', 700);
    else if (Q('button.eye').length) {
      await press('1');
      await press('2');
      if (!(await tabTo(e => e.matches('.choice .btn') && !e.disabled, 14)))
        no('"What do you notice?": can\'t get to the button');
      else await press('Enter');
    } else if (Q('.num input').length) {
      if (!document.activeElement.matches('.num input')) await tabTo(e => e.matches('.num input'), 8);
      await type('40');
      await press('Enter');
    } else if (Q('.own input').length) {
      if (!document.activeElement.matches('.own input')) await tabTo(e => e.matches('.own input'), 12);
      await type('sorry');
      await press('Enter');
    } else if (Q('.choice .btn').length) {
      if (await tabTo(e => e.matches('.choice .btn'), 10)) await press('Enter');
    } else await press(' ');
    await sleep(14);
  }
  return page() !== 'play';
}
/** One key that a player of this drill could press right now. */
async function drillKey(h, n) {
  const inp = h.querySelector('input'),
    opts = [...h.querySelectorAll('.opt:not(:disabled)')],
    next = h.querySelector('.nx');
  // Logic Puzzles: pick up a name, put it on a free place, and check once they're all sitting
  const chip = h.querySelector('.names .chip');
  if (chip) {
    if (!(await tabTo(e => e.matches('.names .chip'), 30))) return no("Logic Puzzles: can't get to the names");
    await press('Enter');
    if (!(await tabTo(e => e.matches('.seat:not(.full)'), 40))) return no("Logic Puzzles: can't get to a free place");
    return press('Enter');
  }
  if (h.querySelector('.seat:not(:disabled)') && next) return (await tabTo(e => e === next, 40)) ? press('Enter') : no("Logic Puzzles: can't get to Check");
  // Codebreaker: a letter for every color, then Enter
  if (h.querySelector('.mmpal') && next) {
    for (let i = 0; i < 5; i++) await press('abcdefgh'[(n * 3 + i * (1 + (n % 3))) % 5]);
    return press('Enter');
  }
  if (h.querySelector('.where:not(:disabled)')) return press(String(1 + (n % 8)));
  if (next) return press('Enter');
  if (inp && shown(inp)) {
    if (document.activeElement !== inp) await tabTo(e => e === inp, 12);
    await type(/cues|vocab/.test(S.now || '') ? 'what happened' : String(n % 60));
    return press('Enter');
  }
  if (opts.length) return press(String(1 + (n % Math.min(9, opts.length))));
  const line = h.querySelector('.nline');
  if (line) {
    if (await tabTo(e => e === line, 8)) {
      for (let i = 0; i < 3; i++) await press('ArrowRight');
      return press('Enter');
    }
    return;
  }
  if (await tabTo(e => h.contains(e) && !e.disabled, 14)) {
    for (let i = 0; i < n % 4; i++) await press('Tab');
    if (h.contains(document.activeElement)) await press(n % 2 ? 'Enter' : ' ');
  }
}
/** Time that can run faster. It never jumps back, or the game would sit there waiting for something that's long over. */
const realNow = performance.now.bind(performance);
let speed = 1,
  since = realNow(),
  clockAt = since;
performance.now = () => clockAt + (realNow() - since) * speed;
const pace = k => {
  clockAt = performance.now();
  since = realNow();
  speed = k;
};
async function drill(id, ms) {
  pace(30);
  clock.k = 0.01;
  let n = 0,
    off = 0;
  const t = Date.now();
  S.now = id;
  while (Date.now() - t < ms && ['drill', 'play'].includes(page())) {
    const h = Q('.dhost')[0];
    if (!h) {
      await sleep(20);
      continue;
    }
    n++;
    if (n % 7 === 0) unnamed(box(), 'drill ' + id);
    // While something is only being shown, there's nothing the keyboard could be on.
    if (lost() && h.querySelector('button:not(:disabled),input:not(:disabled)')) off++;
    else off = 0;
    if (off > 9)
      no(`drill ${id}: the keyboard is on nothing, at "${(h.innerText || '').slice(0, 40).replace(/\s+/g, ' ')}"`);
    await drillKey(h, n);
    await sleep(8);
  }
  pace(1);
  clock.k = 1;
  return page() !== 'drill';
}

if (PART === 'pages') {
  seedSave(20);
  S.seen = { intro: true, adult: true, open: true, tips: { cam: 9, turn: 9, keys: true }, news: window.newest };
  Object.assign(S.set, { voice: false, motion: false });
  app.size();
  for (const [name, f] of [
    ['front', () => app.front()],
    ['brain', () => app.hub()],
    ['an area', () => app.hub('faces')],
    ['find', () => app.find('my dad')],
    ['briefing', () => app.scene('the-wedding')],
    ['program', () => app.program()],
    ['progress', () => app.progress()],
    ['progress, all open', () => Q('details').forEach(d => (d.open = true))],
    ['a skill', () => app.skill('calm')],
    [
      'people',
      () => {
        Q('.modal .x')[0].click();
        app.company();
      },
    ],
    ['journal', () => app.journal()],
    ['tests', () => app.tests()],
    ['settings', () => app.settings()],
    ['settings, all open', () => Q('details').forEach(d => (d.open = true))],
    ['keys', () => app.keys()],
    [
      'copies',
      () => {
        Q('.modal .x')[0].click();
        app.copies();
      },
    ],
    [
      'you',
      () => {
        Q('.modal .x')[0]?.click();
        app.who(false);
      },
    ],
    ['people in your life', () => app.people(false)],
    ['sources', () => app.sources()],
    ['wrap up', () => app.dayNotes()],
    ['your week', () => app.weekNotes()],
  ]) {
    f();
    await sleep(80);
    await walk(name);
  }
  // the menu, with only the keyboard
  app.hub();
  await sleep(150);
  if (await tabTo(on('More'), 40)) {
    await press('Enter');
    await sleep(60);
    await press('ArrowDown');
    if (!document.activeElement.closest('.moremenu')) no("the More menu: the arrow keys don't work");
    await press('Escape');
    if (!on('More')(document.activeElement)) no("the More menu: Escape doesn't go back to the button");
  } else no("can't get to the More menu");
} else if (PART === 'day') {
  // a new player, from the first screen to the end of day one
  S.set.voice = false;
  S.set.motion = false;
  app.size();
  app.front();
  await sleep(250);
  const step = async (test, key, name) => {
    if (!(await tabTo(test))) no("getting started: can't get to " + name);
    await press(key);
    await sleep(320);
  };
  await step(e => e.type === 'checkbox', ' ', 'the 18+ box');
  await step(on('Start'), 'Enter', 'Start');
  if (page() !== 'who') no('getting started: stuck on ' + page());
  await step(on('That\u2019s me'), 'Enter', 'That\u2019s me');
  await step(on('Go on'), 'Enter', 'Go on');
  await step(on('Give me options'), 'Enter', 'an answer');
  if (/focus/i.test(page())) await step(e => e.matches('.stepgo .btn:not(.ghost), .btn.big'), 'Enter', 'the button on "What do you want to work on?"');
  await step(on('No limits'), 'Enter', 'No limits');
  if (page() !== 'hub') no('getting started: ended on ' + page());
  const t0 = Date.now(),
    seen = {};
  let same = 0,
    was = '';
  while (Date.now() - t0 < 100000 && !S.done[1]) {
    const pg = page(),
      sig = pg + (Q('.sheet h1')[0]?.textContent || '') + Object.keys(S.scenes).length + S.today?.complete.length;
    seen[pg] = 1;
    same = sig === was ? same + 1 : 0;
    was = sig;
    if (same > 25) {
      no('day one: stuck on ' + pg + ' "' + (box()?.innerText || '').slice(0, 60).replace(/\s+/g, ' ') + '"');
      break;
    }
    if (Q('.modal').length) {
      await press('Enter');
      await sleep(120);
      continue;
    }
    if (pg === 'play') {
      clock.k = 0.02;
      if (!(await simulation())) no("day one: a simulation didn't end");
      clock.k = 1;
      await sleep(200);
      continue;
    }
    if (pg === 'drill') {
      await drill(Q('.dhead b')[0]?.textContent === 'What you\u2019d say' ? 'cues' : '', 30000);
      await sleep(100);
      continue;
    }
    await sleep(120);
    if (lost()) no(`day one: the keyboard isn't anywhere on "${pg}"`);
    if (!document.activeElement.matches('button')) {
      if (!(await tabTo(e => e.matches('.btn:not(.ghost)'), 60))) no('day one: no button on ' + pg);
    }
    await press('Enter');
    await sleep(260);
  }
  if (!S.done[1]) no('day one never ended, on ' + page());
  notes.push('day one: ' + Object.keys(seen).join(', ') + ` (${Math.round((Date.now() - t0) / 1000)}s)`);
} else {
  const [, k, of] = PART.match(/(\d+)\/(\d+)/).map(Number);
  seedSave(5);
  S.seen = { intro: true, adult: true, open: true, tips: { cam: 9, turn: 9, keys: true }, news: window.newest };
  Object.assign(S.set, { voice: false, motion: false });
  const done = [];
  for (const d of DRILLS.filter((_, i) => i % of === k)) {
    S.drills[d.id] = { lvl: Math.max(1, d.max * 0.3), best: 0, plays: 5, hist: [] };
    void app.drill(d.id);
    await sleep(120);
    // Most take five. A few show things for a moment that can't be sped up, and the computer may be busy.
    const secs = 45,
      ok = await drill(d.id, secs * 1000);
    if (ok) done.push(d.id);
    else no(`drill ${d.id}: can't be finished with keys in ${secs} seconds`);
    await sleep(120);
    if (page() === 'dres' && lost()) {
      await sleep(150);
      if (lost()) no(`drill ${d.id}: the keyboard isn't on the result`);
    }
    document.querySelectorAll('.modal').forEach(m => m.remove());
    for (let i = 0; i < 2 && page() === 'drill'; i++) {
      Q('.dhead button').pop()?.click();
      await sleep(80);
    }
    app.hub();
    await sleep(60);
  }
  notes.push('drills finished: ' + done.join(' '));
}
return JSON.stringify({ wrong, notes });
