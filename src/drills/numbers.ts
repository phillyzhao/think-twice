/** Numbers: sums against the clock, where a number goes on a line, and problems out of real life. */
import * as A from '../core/audio';
import { add, pick } from '../core/dom';
import { $, Piece, PROBLEMS, spot, sum, two } from './amounts';
import { clamp, Ctx, Drill, h, hush, mean, N, result, svg } from './core';

const drill = (
  id: string,
  name: string,
  mins: number,
  max: number,
  line: string,
  how: string,
  run: Drill['run'],
): Drill => ({ id, name, skill: 'number', kind: 'mind', mins, max, line, how, run });

// ---------- Mental Math ----------
/** Every right answer is one more seed in the flower. */
function flower(marks: boolean[]): HTMLElement {
  const R = 100,
    o = marks
      .map((ok, i) => {
        const a = i * 2.399963,
          r = 8.6 * Math.sqrt(i + 0.6),
          x = R + Math.cos(a) * r,
          y = R + Math.sin(a) * r;
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${ok ? 3.8 : 2.8}" class="${ok ? 'seed' : 'husk'}"/>`;
      })
      .join('');
  return h('div.flower', { 'aria-hidden': 'true' }, svg(200, 200, o)) as HTMLElement;
}
const SECONDS = 90;
const maths = drill(
  'maths',
  'Mental Math',
  2,
  20,
  'Ninety seconds of math that keeps up with you.',
  'Type the answer. It moves on by itself when you get it right. Press Enter if you want to lock in something else.',
  async c => {
    await c.intro(h('p', maths.how), h('p.keys1', 'When you miss one, the clock stops while you read why.'));
    await c.count();
    const time = c.time(SECONDS),
      missed: HTMLElement[] = [],
      marks: boolean[] = [];
    let last = '';
    try {
      while (time.left > 0) {
        let q = sum(c.lvl);
        while (q.q === last) q = sum(c.lvl);
        last = q.q;
        const line = h('div.sum', { style: { '--n': q.q.length + 5 } }, h('span.bigq', q.q), h('span.bigq.eq', '='));
        c.flash(line, flower(marks));
        c.read(`${q.q} equals?`);
        c.key = q.a;
        const v = await c.race(
          Promise.race([c.number({ label: `${q.q} equals`, auto: q.a, into: line }), time.up(NaN)]),
        );
        if (Number.isNaN(v)) break;
        const ok = Math.abs(v - q.a) < 1e-6;
        marks.push(ok);
        c.mark(ok, 0.42);
        if (ok) {
          A.ui('tick');
          continue;
        }
        time.pause();
        c.feel(false, line);
        line.querySelector('.numform')!.replaceWith(h('span.bigq.fixed', N(q.a)));
        c.say(h('p', h('b.v', `${q.q} = ${N(q.a)}. `), q.tip), false);
        missed.push(h('li', `${q.q} = ${N(q.a)}. ${q.tip}`));
        await c.next();
        time.go();
      }
    } finally {
      time.done();
    }
    return result(
      c,
      [
        ['Right', `${c.hits} of ${c.n}`],
        ['Best run', String(c.bestStreak)],
      ],
      [
        'Work from the left. The big digits carry most of the answer.',
        'When you miss one, say the method out loud once. It sticks better than doing five more.',
      ],
      { missed: missed.slice(0, 5) },
    );
  },
);

// ---------- Estimation ----------
/** Closer than this share of the line counts as right. */
const CLOSE = 0.055;
const line = drill(
  'line',
  'Estimation',
  2,
  16,
  'Put the number where it goes.',
  'Click the line where you think the number goes. Don\u2019t work it out. You\u2019re training your feel for how big things are.',
  async c => {
    await c.intro(h('p', line.how), h('p.keys1', 'Keys: left and right to move, Enter to put it there.'));
    const err: number[] = [],
      n = 12;
    c.plan(n);
    for (let i = 0; i < n; i++) {
      const { q, v, max } = spot(c.lvl),
        want = v / max;
      let at = 0.5;
      const mine = h('i.me0', { 'aria-hidden': 'true' }),
        rail = h(
          'div.nline',
          {
            role: 'slider',
            tabindex: 0,
            'aria-label': `Where does ${q} go, from 0 to ${N(max)}?`,
            'aria-valuemin': 0,
            'aria-valuemax': max,
            'aria-valuenow': max / 2,
            'data-box': '',
          },
          h('b.a', '0'),
          h('b.b', N(max)),
          mine,
        ) as HTMLElement;
      await c.ask(h('div.lineq', h('div.bigq', q), rail));
      rail.focus({ preventScroll: true });
      c.key = want;
      const show = () => {
        mine.style.left = at * 100 + '%';
        mine.classList.add('on');
        rail.setAttribute('aria-valuenow', two(at * max));
      };
      const x = await c.race(
        new Promise<number>(res => {
          const where = (e: PointerEvent) => {
            const r = rail.getBoundingClientRect();
            return clamp((e.clientX - r.left) / r.width);
          };
          rail.addEventListener('pointermove', e => {
            at = where(e);
            show();
          });
          rail.addEventListener('pointerdown', e => {
            at = where(e);
            show();
            res(at);
          });
          c.onKey(e => {
            const s = e.shiftKey ? 0.1 : 0.02;
            if (e.key === 'ArrowLeft') at = clamp(at - s);
            else if (e.key === 'ArrowRight') at = clamp(at + s);
            else if (e.key === 'Home') at = 0;
            else if (e.key === 'End') at = 1;
            else if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!e.repeat) res(at);
              return;
            } else return;
            e.preventDefault();
            show();
          });
        }),
      );
      c.onKey(null);
      const e = Math.abs(x - want),
        ok = e < CLOSE;
      err.push(e);
      rail.classList.add('told');
      rail.style.setProperty('--from', Math.min(x, want) * 100 + '%');
      rail.style.setProperty('--gap', e * 100 + '%');
      rail.style.setProperty('--v', want * 100 + '%');
      add(rail, [h('i.fill'), h('i.span'), h('i.rt', { style: { left: want * 100 + '%' } }, h('span', two(v)))]);
      c.mark(ok, 0.5);
      c.items[c.items.length - 1].ok = +clamp(1 - e * 7).toFixed(3);
      c.feel(ok, rail);
      c.say(
        h(
          'p',
          h('b.v', e < 0.02 ? 'Right on it. ' : ok ? 'Close. ' : 'Not quite. '),
          e < 0.02
            ? `${q} is ${two(v)}.`
            : `You were ${(e * 100).toFixed(0)}% of the line too far ${x < want ? 'left' : 'right'}. It goes at ${two(v)}.`,
        ),
        ok,
      );
      await c.on(ok, 1300);
    }
    const m = mean(err);
    return result(
      c,
      [
        ['Average miss', (m * 100).toFixed(1) + '%'],
        ['Closest', (Math.min(...err) * 100).toFixed(1) + '%'],
      ],
      [
        'Find the half first, then ask which side and how far.',
        'For fractions, compare with one half and one third before you point.',
      ],
      { acc: clamp(1 - m * 7) },
    );
  },
);

// ---------- Word Problems ----------
/** Amounts as bars, one under the other, all to the same scale. */
function bars(rows: { t: string; p: Piece[] }[]): HTMLElement {
  const most = Math.max(...rows.map(r => r.p.reduce((a, x) => a + x[0], 0))),
    W = 560,
    X = 128,
    H = 34;
  let o = '';
  rows.forEach((r, i) => {
    let x = X;
    const y = i * (H + 11) + 2;
    o += `<text x="${X - 14}" y="${y + 23}" text-anchor="end" class="bt1">${r.t}</text>`;
    for (const [n, t, k] of r.p) {
      const w = (n / most) * W;
      o += `<rect x="${x + 1}" y="${y}" width="${Math.max(2, w - 2)}" height="${H}" rx="3" class="bar ${k}"/>`;
      if (t && w > t.length * 9.5 + 6)
        o += `<text x="${x + w / 2}" y="${y + 23}" text-anchor="middle" class="bl ${k}">${t}</text>`;
      x += w;
    }
  });
  return svg(X + W + 4, rows.length * (H + 11), o, 'bars') as HTMLElement;
}
const problems = drill(
  'problems',
  'Word Problems',
  5,
  8,
  'Six real-life math problems. One is usually a trick.',
  'Take your time, and use paper if you want. You\u2019ll see how to work out each one after you answer.',
  async c => {
    await c.intro(h('p', problems.how));
    const missed: HTMLElement[] = [],
      used = new Set<number>(),
      n = 6;
    c.plan(n);
    const all = PROBLEMS.map(([l, f], k) => ({ l, f, k }));
    for (let i = 0; i < n; i++) {
      const l = Math.round(c.lvl),
        left = all.filter(p => !used.has(p.k)),
        near = left.filter(p => Math.abs(p.l - l) <= 1),
        p = pick(near.length ? near : left);
      used.add(p.k);
      const q = p.f(),
        text = q.q.split(/((?:\$)?\d[\d,.]*\d%?|(?:\$)?\d%?)/).map((t, k) => (k % 2 ? h('b', t) : t)),
        box = h('div.prob', h('p.wordq', text)) as HTMLElement;
      c.hard = p.l;
      await c.ask(box);
      c.key = q.a;
      const v = await c.number({ label: q.q, unit: q.u }),
        ok = Math.abs(v - q.a) < Math.max(0.011, Math.abs(q.a) * 0.001),
        a = two(q.a);
      c.mark(ok, 0.7);
      c.board.querySelector('.numform')?.remove();
      add(box, [
        h('p.answer', q.u === 'dollars' ? $(q.a) : a, q.u && q.u !== 'dollars' ? h('small', ' ' + q.u) : null),
        q.pic ? bars(q.pic) : q.art ? h('div.art1', { html: q.art }) : null,
        hush(''),
      ]);
      c.feel(ok, box.querySelector('.answer'));
      c.say(h('p', h('b.v', ok ? 'Yes. ' : 'Not quite. '), q.s), ok);
      if (!ok) missed.push(h('li', q.q, h('br'), h('b', a), ' ', q.s));
      await c.on(ok, 0, true);
    }
    return result(
      c,
      [['Right', `${c.hits} of ${n}`]],
      [
        'Say what the question is asking for before you touch the numbers.',
        'Check the answer against common sense. Would you believe it if a stranger told you?',
      ],
      { missed },
    );
  },
);

export const NUMBERS: Drill[] = [maths, line, problems];
export type { Ctx };
