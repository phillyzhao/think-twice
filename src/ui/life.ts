/**
 * Real life: the plans and missions that are still open, "did a real conversation happen this week?", and how that
 * changes from week to week.
 */
import { add, clear, h, plural, say } from '../core/dom';
import * as A from '../core/audio';
import { checkPins } from '../data/pins';
import { answerReal, gainXp, home, Real, reals, S, save } from '../core/state';
import { nice } from '../core/dom';
import { drops, pinToast } from './shell';

const badges = () => checkPins().forEach(pinToast);
/** Drop-downs under a line. "Open all" is only there if there's more than one. */
export const folds = (...L: (HTMLElement | null | false)[]): HTMLElement | null => {
  const D = L.filter(Boolean) as HTMLElement[];
  return D.length > 1 ? drops(...D) : D.length ? (h('div.drops', D) as HTMLElement) : null;
};
/** A row of answers. The one that's picked lights up, and picking another one changes it. */
function answers(L: [string, () => void][], done: string): HTMLElement {
  const box = h('div.ways', { role: 'group' }) as HTMLElement;
  L.forEach(([name, f]) =>
    box.appendChild(
      h(
        'button.chip',
        {
          'aria-pressed': 'false',
          onclick: (e: any) => {
            box.querySelectorAll('.chip').forEach(c => {
              c.classList.remove('on');
              c.setAttribute('aria-pressed', 'false');
            });
            e.currentTarget.classList.add('on');
            e.currentTarget.setAttribute('aria-pressed', 'true');
            f();
            save();
            badges();
            say(done);
          },
        },
        name,
      ),
    ),
  );
  return box;
}
/** One plan, and what happened with it. "Not yet" keeps it on the list. */
export function planRow(p: any): HTMLElement {
  const was = { checked: p.checked, done: p.done || 0 };
  const set = (o: any, xp = 0) => {
    p.checked = undefined;
    p.off = undefined;
    p.done = was.done;
    Object.assign(p, { asked: Date.now() }, o);
    if (xp && !p.paid) {
      p.paid = true;
      gainXp(xp);
    }
    A.ui(xp ? 'good' : 'tick');
  };
  return h(
    'li.lrow',
    h('p', h('b', 'When '), p.when, h('b', ', I will '), p.will + '.'),
    answers(
      [
        ['Did it', () => set({ checked: Date.now(), done: was.done + 1 }, 25)],
        ['It came up and I didn\u2019t', () => set({ checked: Date.now(), missed: true })],
        ['Not yet', () => set({})],
        ['Drop it', () => set({ off: Date.now() })],
      ],
      'Saved',
    ),
  );
}
/** One mission from a simulation. */
export function missionRow(m: any): HTMLElement {
  const set = (o: any, xp = 0) => {
    m.done = false;
    m.off = undefined;
    Object.assign(m, { asked: Date.now() }, o);
    if (xp && !m.paid) {
      m.paid = true;
      gainXp(xp);
    }
    A.ui(xp ? 'good' : 'tick');
  };
  return h(
    'li.lrow',
    h('p', m.text),
    answers(
      [
        ['Did it', () => set({ done: true }, 20)],
        ['Not yet', () => set({})],
        ['Not going to', () => set({ off: Date.now() })],
      ],
      'Saved',
    ),
  );
}
export const lifeRow = (x: any) => ('when' in x ? planRow(x) : missionRow(x));

// ---------- did it happen for real? ----------
export const HOW = ['Badly', 'Not great', 'Okay', 'Well', 'Really well'];
const WITH = () => {
  const o = home();
  return [
    o.partner && 'My partner',
    o.kids && 'My kid',
    'A parent',
    'A brother or sister',
    'A friend',
    'Somebody at work',
    'Somebody else',
  ].filter(Boolean) as string[];
};
/** The question for once a week. `after` runs when it's been answered. */
export function realForm(after: () => void = () => {}): HTMLElement {
  const box = h('div.rform') as HTMLElement,
    r: Real = { t: Date.now(), had: true };
  const finish = () => {
    r.t = Date.now();
    answerReal({ ...r });
    gainXp(r.had ? 30 : 5);
    badges();
    A.ui('good');
    say('Saved');
    clear(box);
    add(box, [h('p.rdone', r.had ? 'Saved. That\u2019s the part that counts.' : 'Okay. Maybe next week.')]);
    after();
  };
  const pick = (L: string[], f: (i: number) => void) => {
    const g = h('div.ways', { role: 'group' }) as HTMLElement;
    L.forEach((n, i) =>
      g.appendChild(
        h(
          'button.chip',
          {
            'aria-pressed': 'false',
            onclick: (e: any) => {
              g.querySelectorAll('.chip').forEach(c => {
                c.classList.remove('on');
                c.setAttribute('aria-pressed', 'false');
              });
              e.currentTarget.classList.add('on');
              e.currentTarget.setAttribute('aria-pressed', 'true');
              A.ui('tick');
              f(i);
            },
          },
          n,
        ),
      ),
    );
    return g;
  };
  const yes = () => {
    const who = WITH(),
      ta = h('textarea', {
        rows: 2,
        'aria-label': 'What would you do differently?',
        placeholder: 'One line is plenty.',
      }) as HTMLTextAreaElement,
      go = h(
        'button.btn.sm',
        {
          disabled: true,
          onclick: () => {
            r.diff = ta.value.trim() || undefined;
            finish();
          },
        },
        'Save',
      ) as HTMLButtonElement;
    clear(box);
    add(box, [
      h('p.realq', 'Who was it with?'),
      pick(who, i => (r.who = who[i])),
      h('p.realq', 'How did it go?'),
      pick(HOW, i => {
        r.how = i;
        go.disabled = false;
      }),
      h('p.realq', 'What would you do differently?'),
      ta,
      h('div.runs', go),
    ]);
    (box.querySelector('.chip') as HTMLElement)?.focus();
  };
  add(box, [
    h(
      'div.ways',
      h('button.btn.sm', { onclick: yes }, 'Yes'),
      h(
        'button.btn.sm.ghost',
        {
          onclick: () => {
            r.had = false;
            finish();
          },
        },
        'Not this week',
      ),
    ),
  ]);
  return box;
}

const svg = (n: string, a: Record<string, any>, ...k: (Element | string)[]) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', n);
  for (const [x, v] of Object.entries(a)) e.setAttribute(x, String(v));
  k.forEach(c => e.append(c as any));
  return e;
};
const date = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
/**
 * How the real ones went, week by week. A dot for each, higher is better, and a small ring on the ground for a week
 * without one.
 */
function chart(L: Real[]): HTMLElement {
  const W = 640,
    H = 208,
    l = 96,
    r = 14,
    t = 14,
    b = 34,
    n = L.length,
    X = (i: number) => l + (n < 2 ? 0.5 : i / (n - 1)) * (W - l - r - 24) + 12,
    Y = (v: number) => t + (1 - v / 4) * (H - t - b - 26);
  const s = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'chart',
    role: 'img',
    'aria-label':
      `How your real conversations went, ${plural(n, 'week')}. ` +
      L.map(x => `${date(x.t)}: ${x.had ? HOW[x.how ?? 2] : 'none'}`).join(', '),
  });
  const label = (name: string, y: number) =>
    svg('text', { x: l - 12, y: y + 4.5, 'text-anchor': 'end', fill: '#a6b9c4', 'font-size': 14 }, name);
  HOW.forEach((name, i) =>
    s.append(svg('line', { x1: l, x2: W - r, y1: Y(i), y2: Y(i), stroke: 'rgba(163,203,222,.16)' }), label(name, Y(i))),
  );
  if (L.some(x => !x.had)) s.append(label('None', H - b));
  const had = L.map((x, i) => ({ x, i })).filter(q => q.x.had);
  s.append(
    svg('path', {
      d: had.map((q, k) => `${k ? 'L' : 'M'}${X(q.i).toFixed(1)} ${Y(q.x.how ?? 2).toFixed(1)}`).join(''),
      fill: 'none',
      stroke: '#ffe08a',
      'stroke-width': 2,
      'stroke-opacity': 0.45,
      'stroke-linejoin': 'round',
    }),
  );
  L.forEach((x, i) => {
    const y = x.had ? Y(x.how ?? 2) : H - b,
      text = `${date(x.t)}: ${x.had ? HOW[x.how ?? 2] + (x.who ? ', ' + x.who.toLowerCase() : '') : 'none this week'}`;
    const g = svg(
      'g',
      { tabindex: 0, role: 'img', 'aria-label': text },
      svg('title', {}, text),
      svg('circle', { cx: X(i), cy: y, r: 13, fill: 'transparent' }),
      x.had
        ? svg('circle', { cx: X(i), cy: y, r: 6, fill: '#ffe08a', stroke: '#0b1118', 'stroke-width': 2 })
        : svg('circle', { cx: X(i), cy: y, r: 4, fill: 'none', stroke: '#7b909c', 'stroke-width': 1.5 }),
    );
    s.append(g);
  });
  s.append(
    svg(
      'text',
      { x: X(0), y: H - 4, fill: '#a6b9c4', 'font-size': 14, 'text-anchor': n < 2 ? 'middle' : 'start' },
      date(L[0].t),
    ),
  );
  if (n > 1)
    s.append(
      svg('text', { x: X(n - 1), y: H - 4, fill: '#a6b9c4', 'font-size': 14, 'text-anchor': 'end' }, date(L[n - 1].t)),
    );
  return h('div.plot', s as any);
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
/** What the numbers say, in a sentence. Nothing until there's enough to say it. */
export function realWords(): string {
  const how = reals()
    .filter(r => r.had)
    .map(r => r.how ?? 2);
  if (how.length < 4) return '';
  const k = Math.floor(how.length / 2),
    a = mean(how.slice(0, k)),
    b = mean(how.slice(-k)),
    word = (v: number) => HOW[Math.round(v)].toLowerCase();
  return b - a > 0.6
    ? `They\u2019re going better. The first ones went ${word(a)} on average, and the last ones went ${word(b)}.`
    : a - b > 0.6
      ? 'The last ones were harder than the first ones. That can also mean you\u2019re having the ones that matter now.'
      : `They\u2019re going about the same as at the start: ${word(b)}.`;
}
/** The number that matters the most, for the weekly page and for Progress. */
export function realPart(): HTMLElement {
  const L = reals().slice(-26),
    had = L.filter(r => r.had),
    words = realWords();
  if (!L.length)
    return h(
      'p.empty',
      'Once a week you get asked if a real conversation happened, and how it went. This is where you\u2019ll see if that changes.',
    );
  return h(
    'div.rlife',
    h(
      'p.rbig',
      h('b', String(had.length)),
      h('span', `${had.length === 1 ? 'real conversation' : 'real conversations'} in ${plural(L.length, 'week')}`),
    ),
    had.length ? chart(L) : null,
    words ? h('p', words) : null,
    had.some(r => r.diff)
      ? h(
          'details.rmore',
          h('summary', 'What you\u2019d do differently'),
          h(
            'ul.plain',
            had
              .slice()
              .reverse()
              .filter(r => r.diff)
              .map(r =>
                h(
                  'li',
                  h('small', [date(r.t), r.who, HOW[r.how ?? 2]].filter(Boolean).join(', ')),
                  h('p', nice(r.diff!)),
                ),
              ),
          ),
        )
      : null,
  );
}
