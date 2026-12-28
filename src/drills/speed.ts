/**
 * Speed and focus. These measure milliseconds, so the background holds perfectly still and everything appears at once.
 */
import * as A from '../core/audio';
import { add, clear, shuffle } from '../core/dom';
import { clamp, Ctx, Drill, h, icon, mean, ms, result, ri, svg } from './core';

const drill = (
  id: string,
  name: string,
  skill: string,
  mins: number,
  max: number,
  line: string,
  how: string,
  run: Drill['run'],
  proof?: string,
): Drill => ({ id, name, skill, kind: 'mind', mins, max, line, how, run, proof });
/** The moment the next picture reaches the screen. */
const frame = () => new Promise<number>(r => requestAnimationFrame(r));

/** How many rounds go into an average. One round alone bounces around too much to mean anything. */
const ROUNDS = 5;
/** Keeps the last few measurements and gives back their average. In the baseline test there's only this one. */
function lately(c: Ctx, value: number): { avg: number; n: number } {
  const rec = c.rec as { raw?: number[] },
    L = [...(c.test ? [] : rec.raw || []), value].filter(Number.isFinite).slice(-ROUNDS);
  if (!c.test) rec.raw = L.map(x => Math.round(x));
  return { avg: mean(L), n: L.length };
}
const about = (x: number) => `about ${Math.max(0, Math.round(x / 10) * 10)} ms`;
const over = (n: number) => (n > 1 ? `, last ${n} rounds` : '');
/** The result page says how much a number like this can be trusted. */
const BOUNCE =
  'One round by itself can be off by 50 ms or more. That\u2019s why it\u2019s an average, and why it says "about".';

// ---------- Quick Look ----------
const WHEEL = 'r="8.500" fill="#131d27"';
const CAR = `<g fill="#e06a4c" stroke="#eaf2f6" stroke-width="3" stroke-linejoin="round"><path d="M12 58l9-19h36l13 19h18v17H10V58z"/><circle cx="30" cy="76" ${WHEEL}/><circle cx="70" cy="76" ${WHEEL}/></g>`;
const TRUCK = `<g fill="#4c8df0" stroke="#eaf2f6" stroke-width="3" stroke-linejoin="round"><path d="M8 28h48v46H8z"/><path d="M56 44h19l14 15v15H56z"/><circle cx="28" cy="76" ${WHEEL}/><circle cx="72" cy="76" ${WHEEL}/></g>`;
const STAR = '<path d="M50 14l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="#ffe08a"/>',
  DECOY = '<path d="M50 22L80 76H20z" fill="none" stroke="#8ba3b1" stroke-width="8" stroke-linejoin="round"/>';
const PLACES = ['right', 'bottom right', 'bottom', 'bottom left', 'left', 'top left', 'top', 'top right'];
/** A place on a circle around the middle, in percent. */
const ringAt = (d: number, r: number) => ({
  left: 50 + Math.cos((d * Math.PI) / 4) * r + '%',
  top: 50 + Math.sin((d * Math.PI) / 4) * r + '%',
});
const EDGE = 43;
const quick = drill(
  'quick',
  'Quick Look',
  'speed',
  3,
  12,
  'Catch two things in one quick flash.',
  'Two things flash at once: a car or a truck in the middle, and a star somewhere near the edge. Say if it was a car or a truck, then where the star was. The flash gets shorter as you get better.',
  async c => {
    await c.intro(
      h('p', quick.how),
      h('p.keys1', 'Keys: 1 for car, 2 for truck. Then the number of the place where the star was.'),
    );
    let best = 9999;
    const N = 16;
    c.plan(N);
    for (let i = 0; i < N; i++) {
      const dur = Math.round(520 * Math.pow(0.76, c.lvl - 1)),
        kind = ri(0, 1),
        dir = ri(0, 7),
        busy = c.lvl > 5;
      const thing = (d: number, r: number, star: boolean) =>
        h('span', { class: star ? 'star' : 'dis', style: ringAt(d, r) }, svg(100, 100, star ? STAR : DECOY));
      const decoys = busy
        ? [...Array(8).keys()].flatMap(d =>
            [21, 32, EDGE].filter(r => !(d === dir && r === EDGE)).map(r => thing(d, r, false)),
          )
        : null;
      const flash = h(
          'div.flash',
          svg(100, 100, kind ? TRUCK : CAR, 'veh'),
          thing(dir, EDGE, true),
          decoys,
        ) as HTMLElement,
        fix = h('i.fix', '+'),
        field = h('div.ufov', { 'data-ready': '', 'aria-label': 'Look at the middle' }, fix, flash) as HTMLElement;
      // everything is already there, only hidden, so showing it takes no time at all
      flash.style.visibility = 'hidden';
      c.flash(field);
      await c.wait(650);
      // it shows up in this frame, and it's gone in the one that's closest to the right time
      const t0 = await c.race(frame());
      fix.remove();
      flash.style.visibility = '';
      let t = t0;
      while (t - t0 < dur - 9) t = await c.race(frame());
      flash.style.visibility = 'hidden';
      field.classList.add('mask');
      await c.wait(160);
      field.classList.remove('mask');
      c.arriveNow();
      const v = await c.choose(['Car', 'Truck'], { cls: 'two', right: kind });
      c.board.querySelector('.opts')?.remove();
      const spots = PLACES.map((n, d) =>
          h(
            'button.where',
            { type: 'button', 'data-d': d, 'aria-label': `${d + 1}: ${n}`, style: ringAt(d, EDGE) },
            String(d + 1),
          ),
        ) as HTMLElement[],
        ask = h('p.qq', 'Where was the star?');
      field.setAttribute('aria-label', 'Where was the star?');
      add(field, spots);
      c.board.appendChild(ask);
      c.read('Where was the star?');
      c.focus();
      c.key = dir;
      const w = await c.race(
        new Promise<number>(r => {
          spots.forEach((b, d) => (b.onclick = () => r(d)));
          c.keysFor(
            () => spots,
            e => {
              const k = +e.key;
              if (k >= 1 && k <= 8 && !e.repeat) r(k - 1);
            },
          );
        }),
      );
      c.onKey(null);
      const ok = v === kind && w === dir;
      if (ok) best = Math.min(best, dur);
      c.mark(ok, 0.5);
      // what was really there, now that there's time to look
      ask.remove();
      flash.style.visibility = '';
      spots.forEach((b, d) => {
        (b as HTMLButtonElement).disabled = true;
        if (d === dir) {
          b.classList.add('right');
          b.appendChild(icon('ok'));
        } else if (d === w) {
          b.classList.add('wrong');
          b.appendChild(icon('no'));
        } else b.remove();
      });
      const name = ['car', 'truck'][kind],
        place = PLACES[dir];
      const why = ok
        ? `You caught that in ${dur} thousandths of a second.`
        : v !== kind && w !== dir
          ? `It was the ${name}, and the star was at the ${place}.`
          : v !== kind
            ? `It was the ${name}. You had the star.`
            : `You had the ${name}. The star was at the ${place}.`;
      c.feel(ok, field);
      c.say(h('p', h('b.v', ok ? 'Yes. ' : 'Not quite. '), why), ok);
      await c.on(ok, 800);
    }
    return result(
      c,
      [
        ['Fastest you caught', best < 9999 ? ms(best) : 'none'],
        ['Right', `${c.hits} of ${N}`],
      ],
      [
        'Look at the center and don\u2019t move your eyes. You\u2019ll still see the edge.',
        'Stop if your eyes are tired. This one measures how rested you are as much as how good you are.',
      ],
      { best: best < 9999 ? Math.round((1000 / best) * 10) / 10 : 0 },
    );
  },
  'In a 20-year study of people 65 and up, a program like this went with a 25% lower risk of a dementia diagnosis, but only for people who came back for booster sessions. Their sessions ran over an hour. This is three minutes, and nobody has tested it.',
);

// ---------- Symbol Match ----------
const GLYPHS = [
  'M20 20h60v60H20z',
  'M50 14L86 80H14z',
  'M50 12a38 38 0 100 76 38 38 0 000-76z',
  'M14 50h72M50 14v72',
  'M18 18l64 64M82 18L18 82',
  'M50 12l36 38-36 38-36-38z',
  'M18 30h64M18 50h64M18 70h64',
  'M20 80V20l60 60V20',
  'M24 20c50 0 50 60 0 60',
];
const GLYPH_NAMES = [
  'square',
  'triangle',
  'circle',
  'plus',
  'cross',
  'diamond',
  'three lines',
  'N shape',
  'half circle',
];
const symbols = drill(
  'symbols',
  'Symbol Match',
  'speed',
  2,
  10,
  'Match as many symbols as you can in sixty seconds.',
  'Each symbol has a number. Type the number for the one you see. The key stays on screen, but you\u2019ll go faster once you know it by heart.',
  async c => {
    await c.intro(h('p', symbols.how));
    await c.count();
    const map = shuffle([...Array(9).keys()]),
      draw = (k: number) =>
        svg(
          100,
          100,
          `<path d="${GLYPHS[k]}" fill="none" stroke="#eaf2f6" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
          '',
          GLYPH_NAMES[k],
        );
    const key = h(
        'div.symkey',
        map.map((k, i) => h('span', draw(k), h('b', String(i + 1)))),
      ),
      q = h('div.symq'),
      pad = h(
        'div.sympad',
        [...Array(9).keys()].map(i => h('button', { type: 'button', 'data-k': i }, String(i + 1))),
      ) as HTMLElement,
      tally = h('div.tally', { 'aria-hidden': 'true' });
    c.flash(key, q, pad, tally);
    const time = c.time(60),
      at = c.lvl;
    let last = -1;
    try {
      while (time.left > 0) {
        let i = ri(0, 8);
        while (i === last) i = ri(0, 8);
        last = i;
        clear(q);
        add(q, [draw(map[i])]);
        c.key = i;
        c.arriveNow();
        const typed = new Promise<number>(r => {
            c.onKey(e => {
              const k = +e.key;
              if (k >= 1 && k <= 9 && !e.repeat) r(k - 1);
            });
            pad.querySelectorAll('button').forEach(b => (b.onclick = () => r(+b.dataset.k!)));
          }),
          v = await c.race(Promise.race([typed, time.up(-9)]));
        if (v === -9) break;
        const ok = v === i;
        c.n++;
        c.items.push({ lvl: at, ok: ok ? 1 : 0, ms: Math.round(c.since) });
        if (ok) c.hits++;
        A.ui(ok ? 'tick' : 'bad');
        tally.appendChild(h('i', { class: ok ? 'ok' : 'no' }));
      }
    } finally {
      time.done();
      c.onKey(null);
    }
    const net = c.hits - (c.n - c.hits);
    c.lvl = clamp(net / 6, 1, 10);
    return result(
      c,
      [
        ['Score', String(net)],
        ['Mistakes', String(c.n - c.hits)],
      ],
      [
        'Learn three signs properly in the first ten seconds. The others can wait.',
        'A mistake costs you twice what a slow one does.',
      ],
      { acc: clamp(net / 48), best: net },
    );
  },
);

// ---------- Color Words ----------
/**
 * Four colors that stay apart for people who mix up red and green, or blue and yellow: the closest two are over 35
 * apart in CIELAB for every kind of color blindness. Under 10 is easy to mix up.
 */
const INK: [string, string][] = [
  ['RED', '#ff3b5c'],
  ['BLUE', '#4a86ff'],
  ['YELLOW', '#ffc21f'],
  ['WHITE', '#f4f8fb'],
];
const ink = drill(
  'ink',
  'Color Words',
  'focus',
  2,
  10,
  'Pick the color, not the word.',
  'Press the button for the color the word is written in, no matter what the word says. You\u2019ll want to read it. That\u2019s what makes it hard.',
  async c => {
    const name = (k: number) => INK[k][0][0] + INK[k][0].slice(1).toLowerCase();
    await c.intro(
      h('p', ink.how),
      h(
        'div.swatches',
        INK.map(([, x], k) => h('span', h('i', { style: { background: x } }), name(k))),
      ),
      h('p.keys1', 'Keys: 1 to 4, or the first letter of the color.'),
    );
    await c.count();
    const same: number[] = [],
      clash: number[] = [],
      N = 36;
    c.plan(N);
    for (let i = 0; i < N; i++) {
      const k = ri(0, 3),
        fits = Math.random() < 0.35,
        w = fits ? k : (k + ri(1, 3)) % 4;
      c.flash(
        h(
          'div.stroop',
          { style: { color: INK[k][1] }, 'data-say': `The word ${name(w)}, written in ${name(k)}` },
          INK[w][0],
        ),
      );
      const v = await c.choose(
          INK.map((_, j) => name(j)),
          { cls: 'four', ms: 3200 - c.lvl * 190, quick: true, keys: ['r', 'b', 'y', 'w'], right: k },
        ),
        t = c.since,
        ok = v === k;
      c.mark(ok, 0.3);
      if (ok) (fits ? same : clash).push(t);
      else {
        A.ui('bad');
        c.say(h('p', h('b.v', v < 0 ? 'Too slow. ' : 'No. '), `It was written in ${INK[k][0].toLowerCase()}.`), false);
        await c.wait(520);
      }
      await c.wait(130);
    }
    const a = lately(c, mean(clash) - mean(same));
    return result(
      c,
      [
        ['Right', `${c.hits} of ${N}`],
        [`What the clash costs you${over(a.n)}`, about(a.avg)],
        ['When word and color clash', about(mean(clash))],
      ],
      [
        'Blur your eyes a little. You need the color, not the letters.',
        a.avg > 180
          ? 'You\u2019re still reading the word. Slow down a little, and the mistakes stop first.'
          : 'The words hardly slow you down. Now it\u2019s about speed.',
        BOUNCE,
      ],
    );
  },
);

// ---------- Stop and Go ----------
const hold = drill(
  'hold',
  'Stop and Go',
  'focus',
  3,
  10,
  'Go, go, go, wait, don\u2019t.',
  'Press space (or tap) as soon as it turns green and says GO. If it turns red and says STOP, don\u2019t. It turns red a little later each time you get it right, so stopping gets harder and harder.',
  async c => {
    await c.intro(h('p', hold.how));
    await c.count();
    let late = 180 + c.lvl * 12;
    const go: number[] = [];
    let stops = 0,
      held = 0;
    const N = 40;
    c.plan(N);
    const word = h('b'),
      light = h('button.gate', { type: 'button', 'aria-label': 'Press when it says go' }, word) as HTMLElement;
    const set = (k: '' | 'open' | 'red' | 'red oops') => {
      light.className = 'gate ' + k;
      word.textContent = !k ? '' : k === 'open' ? 'GO' : 'STOP';
    };
    for (let i = 0; i < N; i++) {
      const stop = i > 3 && Math.random() < 0.28;
      if (!light.isConnected) c.flash(light);
      else c.fresh();
      set('');
      light.focus({ preventScroll: true });
      await c.wait(ri(500, 1150));
      set('open');
      const t0 = await c.race(frame());
      // red comes in the frame that's closest to the right time. A timer would be up to two frames late
      let waiting = true;
      const turnRed = async () => {
        let t = t0;
        while (waiting && t - t0 < late - 9) t = await frame();
        if (waiting) set('red');
      };
      if (stop) void turnRed();
      const pressed = new Promise<number>(r => {
          const press = () => r(performance.now() - t0);
          c.onKey(e => {
            if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              press();
            }
          });
          light.onpointerdown = press;
          light.onclick = press;
        }),
        p = await c.race(
          Promise.race([pressed, new Promise<number>(r => setTimeout(() => r(-1), stop ? late + 850 : 950))]),
        );
      waiting = false;
      c.onKey(null);
      light.onclick = light.onpointerdown = null;
      const ok = stop ? p < 0 : p > 0;
      c.tally(ok, Math.max(0, p));
      if (stop) {
        stops++;
        if (ok) {
          held++;
          late = Math.min(620, late + 42);
          A.ui('tick');
        } else {
          late = Math.max(60, late - 42);
          set('red oops');
          A.ui('bad');
          c.say(h('p', h('b.v', 'Too late to stop.')), false);
        }
      } else if (ok) {
        if (p >= 130) go.push(p);
        set('');
      } else c.say(h('p', h('b.v', 'Go on that one.')), false);
      await c.wait(280);
    }
    // Pressing all the time, or never, isn't stopping: hardly any real reactions, or no stop that worked.
    const real = go.length >= (N - stops) / 2 && held >= stops * 0.2,
      a = lately(c, real ? Math.max(60, mean(go) - late) : 420);
    c.lvl = clamp((420 - a.avg) / 24, 1, 10);
    return result(
      c,
      [
        [`Time you need to stop${over(a.n)}`, about(a.avg)],
        ['Stopped', `${held} of ${stops}`],
        ['Go speed', about(mean(go))],
      ],
      [
        'Don\u2019t wait to see if it turns red. That makes you slow and no better at stopping.',
        'About half the stops should beat you. If you always stop, you\u2019re going too slowly.',
        BOUNCE,
      ],
      { best: 1000 - Math.round(a.avg) },
    );
  },
  'This trains stopping a movement. Whether it helps you not to send the email is an open question. The simulations are for that.',
);

// ---------- Rule Switch ----------
const swap = drill(
  'switch',
  'Rule Switch',
  'focus',
  3,
  10,
  'The rule keeps changing. Keep up.',
  'Look at the label. COLOR: is it yellow or blue? SHAPE: is it a circle or a square? Left for yellow or circle, right for blue or square.',
  async c => {
    await c.intro(h('p', swap.how), h('p.keys1', 'Keys: F and J, or the arrow keys.'));
    await c.count();
    const stay: number[] = [],
      change: number[] = [];
    let rule = 0;
    const N = 40;
    c.plan(N);
    for (let i = 0; i < N; i++) {
      const now = i > 0 && Math.random() < 0.2 + c.lvl * 0.035;
      if (now) rule ^= 1;
      const col = ri(0, 1),
        shp = ri(0, 1),
        right = rule ? shp : col,
        key = (k: number, t: string, kb: string) =>
          h('button.nb', { type: 'button', 'data-k': k, class: k ? 'rk' : 'lk' }, h('span', t), h('kbd', kb));
      const thing = svg(
        100,
        100,
        `<g fill="${['#ffcf4a', '#4c8dff'][col]}" stroke="#eaf2f6" stroke-width="4">${shp ? '<rect x="16" y="16" width="68" height="68"/>' : '<circle cx="50" cy="50" r="36"/>'}</g>`,
        '',
        `a ${['yellow', 'blue'][col]} ${['circle', 'square'][shp]}`,
      );
      c.flash(
        h('b', { class: 'rule1 ' + (rule ? 'sh' : 'co') }, rule ? 'SHAPE' : 'COLOR'),
        h(
          'div.nbrow',
          key(0, rule ? 'Circle' : 'Yellow', 'F'),
          h('div.swq', thing),
          key(1, rule ? 'Square' : 'Blue', 'J'),
        ),
      );
      c.key = right;
      const answered = new Promise<number>(r => {
          c.onKey(e => {
            if (e.repeat) return;
            if (e.key.toLowerCase() === 'f' || e.key === 'ArrowLeft') r(0);
            if (e.key.toLowerCase() === 'j' || e.key === 'ArrowRight') r(1);
          });
          c.board.querySelectorAll<HTMLElement>('.nb').forEach(b => (b.onclick = () => r(+b.dataset.k!)));
        }),
        v = await c.race(
          Promise.race([answered, new Promise<number>(r => setTimeout(() => r(-1), 3400 - c.lvl * 190))]),
        );
      c.onKey(null);
      const t = c.since,
        ok = v === right;
      c.mark(ok, 0.32);
      if (ok) (now ? change : stay).push(t);
      else {
        A.ui('bad');
        c.say(h('p', h('b.v', v < 0 ? 'Too slow. ' : 'No. '), rule ? 'Shape, not color.' : 'Color, not shape.'), false);
        await c.wait(560);
      }
      await c.wait(160);
    }
    const a = lately(c, mean(change) - mean(stay));
    return result(
      c,
      [
        ['Right', `${c.hits} of ${N}`],
        [`What switching costs you${over(a.n)}`, about(a.avg)],
      ],
      [
        'Say the rule under your breath when it changes. It makes switching faster.',
        'You pay the same price every time you look at your phone and then go back to work.',
        BOUNCE,
      ],
    );
  },
);

export const SPEED: Drill[] = [quick, symbols, ink, hold, swap];
