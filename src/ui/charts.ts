import { clamp, h } from '../core/dom';
import type { Change, Score, Verdict } from '../core/measure';
import { HEART, MIND, S, SKILL, skillNow } from '../core/state';
import { asks, num } from './explain';
import { drop } from './shell';
const HC = '#d95926', MC = '#3987e5', GR = 'rgba(163,203,222,.16)', TX = '#a6b9c4';
const el = (n: string, a: Record<string, any>, ...k: (Element | string)[]) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const [x, v] of Object.entries(a)) e.setAttribute(x, String(v)); k.forEach(c => e.append(c as any)); return e; };
const dfmt = (d: string) => { const [y, m, q] = d.split('-').map(Number); return new Date(y, m - 1, q).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
/** Heart and Mind by day, with a crosshair. A day without a number is a gap, so each line starts when there's enough to go on. */
export function trend(): HTMLElement {
  const days = S.log.slice(-90),
    from = days.findIndex(q => q.h !== null || q.m !== null),
    L = from < 0 ? [] : days.slice(from);
  if (L.length < 2)
    return h(
      'p.empty',
      days.length < 2
        ? 'Your line starts here. Come back tomorrow and there\u2019ll be two points on it.'
        : 'Your line starts once there\u2019s enough to go on. Play a few more simulations and drills.',
    );
  const W = 640,
    H = 220,
    left = 34,
    right = 92,
    top = 12,
    bottom = 26,
    LINES = [
      ['h', HC, 'Heart'],
      ['m', MC, 'Mind'],
    ] as const;
  const values = L.flatMap(q => [q.h, q.m]).filter((v): v is number => v !== null);
  let lo = Math.max(0, Math.floor((Math.min(...values) - 4) / 10) * 10),
    hi = Math.min(100, Math.ceil((Math.max(...values) + 4) / 10) * 10);
  /* never so close up that a small wobble looks like a mountain */ if (hi - lo < 40) {
    const mid = (hi + lo) / 2;
    lo = Math.max(0, Math.min(60, Math.round((mid - 20) / 10) * 10));
    hi = lo + 40;
  }
  const X = (i: number) => left + (i / (L.length - 1)) * (W - left - right),
    Y = (v: number) => top + (1 - (v - lo) / (hi - lo)) * (H - top - bottom);
  const last = (k: 'h' | 'm') => {
    for (let i = L.length - 1; i >= 0; i--) if (L[i][k] !== null) return { i, v: L[i][k] as number };
    return null;
  };
  const s = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'chart',
    role: 'img',
    'aria-label': LINES.map(([k, , n]) => {
      const a = L.find(q => q[k] !== null)?.[k],
        b = last(k)?.v;
      return b === undefined ? `${n}: no number yet` : `${n}: ${Math.round(a!)} to ${Math.round(b)}`;
    }).join(', '),
  });
  for (let v = lo; v <= hi; v += 10)
    s.append(
      el('line', { x1: left, x2: W - right, y1: Y(v), y2: Y(v), stroke: GR, 'stroke-width': 1 }),
      el('text', { x: left - 8, y: Y(v) + 4, 'text-anchor': 'end', fill: TX, 'font-size': 13 }, String(v)),
    );
  s.append(
    el('text', { x: left, y: H - 6, fill: TX, 'font-size': 13 }, dfmt(L[0].d)),
    el('text', { x: W - right, y: H - 6, 'text-anchor': 'end', fill: TX, 'font-size': 13 }, dfmt(L[L.length - 1].d)),
  );
  const ends = LINES.map(([k]) => last(k)),
    at = ends.map(e => (e ? Y(e.v) : 0));
  if (ends[0] && ends[1] && Math.abs(at[0] - at[1]) < 16) {
    const mid = (at[0] + at[1]) / 2,
      up = at[0] <= at[1] ? 0 : 1;
    at[up] = mid - 9;
    at[1 - up] = mid + 9;
  }
  LINES.forEach(([k, color, name], n) => {
    const e = ends[n];
    if (!e) return;
    let d = '',
      pen = false;
    L.forEach((q, i) => {
      const v = q[k];
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`;
      pen = true;
    });
    s.append(
      el('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }),
      el('circle', { cx: X(e.i), cy: Y(e.v), r: 4.5, fill: color, stroke: '#121b24', 'stroke-width': 2 }),
      el('text', { x: W - right + 11, y: at[n] + 4, fill: '#eaf2f6', 'font-size': 14, 'font-weight': 600 }, `${name} ${Math.round(e.v)}`),
    );
  });
  const cross = el('line', { y1: top, y2: H - bottom, stroke: '#7b909c', 'stroke-width': 1, opacity: 0 }),
    tip = h('div.tip', { hidden: true }),
    box = h('div.plot', s as any, tip);
  s.append(cross);
  const move = (px: number) => {
    const i = Math.round(clamp((px - left) / (W - left - right)) * (L.length - 1)),
      q = L[i];
    for (const a of ['x1', 'x2']) cross.setAttribute(a, String(X(i)));
    cross.setAttribute('opacity', '1');
    tip.hidden = false;
    tip.replaceChildren(
      h('small', dfmt(q.d)),
      ...LINES.map(([k, color, name]) =>
        h('div', h('i', { style: { background: color } }), h('b', q[k] === null ? '\u2013' : String(Math.round(q[k]!))), ' ' + name),
      ),
    );
    tip.style.left = `${(X(i) / W) * 100}%`;
    tip.classList.toggle('lf', i > L.length * 0.6);
  };
  s.addEventListener('pointermove', (e: any) => {
    const r = s.getBoundingClientRect();
    move(((e.clientX - r.left) / r.width) * W);
  });
  s.addEventListener('pointerleave', () => {
    cross.setAttribute('opacity', '0');
    tip.hidden = true;
  });
  return h(
    'figure',
    h('figcaption', 'Heart and Mind, day by day'),
    h(
      'div.legend',
      LINES.map(([, color, name]) =>
        h(
          'span',
          h('i.ln', { style: { background: color } }),
          name === 'Heart' ? 'Heart: what you do in simulations' : 'Mind: how far up you are in the drills',
        ),
      ),
    ),
    box,
  );
}
/** One hue per group, and the value at the end of each bar. A skill without a number is an outline and a dash. */
export function skillBars(kind: 'heart' | 'mind'): HTMLElement {
  const color = kind === 'heart' ? HC : MC;
  return h(
    'figure.bars',
    h('figcaption', kind === 'heart' ? 'Heart' : 'Mind'),
    (kind === 'heart' ? HEART : MIND).map(k => {
      const v = skillNow(k);
      return h(
        'div.br',
        h('span', SKILL[k].name),
        h('div.trk', h('i', { style: { width: (v ?? 0) + '%', background: color } })),
        num(k, v === null ? null : String(Math.round(v)), 'bnum'),
      );
    }),
  );
}
/** The drop-down under a drill's result that says what it did for the skill behind it. `change` is what finish() returns as `d`. */
export function skillDrop(k: string, change = 0): HTMLElement {
  const v = skillNow(k),
    name = SKILL[k].name;
  if (SKILL[k].kind === 'heart')
    return drop(
      'What it\u2019s for',
      name,
      h(
        'p',
        `This is practice for ${name.toLowerCase()}. Your number for that only comes from simulations, the first time you play each one, because that\u2019s where it counts.`,
      ),
    );
  if (v === null)
    return drop(
      'Your score',
      `${name}: \u2013`,
      h('p', `There\u2019s no number for ${name.toLowerCase()} yet. It shows up after another round or two.`),
    );
  return drop(
    'Your score',
    `${name}: ${Math.round(v)}`,
    h(
      'p',
      `${name} is at ${Math.round(v)} out of 100${Math.abs(change) >= 0.5 ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change).toFixed(1)}` : ', about the same as before'}. It\u2019s how far up you get in the drills for it, and one round doesn\u2019t move it much.`,
    ),
  );
}
/** Then and now, as two dots on one track. Only for pages that still show results measured the old way. New ones use bands(). */
export function thenNow(a: Record<string, number>, b: Record<string, number>, la: string, lb: string, names: Record<string, string>): HTMLElement { return h('figure.dumb', h('div.legend', h('span', h('i.dot.o'), la), h('span', h('i.dot'), lb)), Object.keys(b).filter(k => k in a).map(k => { const x = a[k] ?? 0, y = b[k]; return h('div.br', { tabindex: 0, title: `${names[k] || k}: ${Math.round(x)} then ${Math.round(y)}` }, h('span', names[k] || k), h('div.trk.d', h('i', { style: { left: Math.min(x, y) + '%', width: Math.abs(y - x) + '%' } }), h('u.o', { style: { left: x + '%' } }), h('u', { style: { left: y + '%' } })), h('b', `${y >= x ? '+' : '\u2212'}${Math.abs(Math.round(y - x))}`)); })); }
/** Twelve weeks of showing up. One hue, light to dark. */
export function calendar(): HTMLElement { const set: Record<string, number> = {}; for (const r of Object.values(S.scenes)) for (const p of r.plays) { const k = key(new Date(p.t)); set[k] = (set[k] || 0) + 2; } for (const r of Object.values(S.drills)) for (const p of r.hist) { const k = key(new Date(p.t)); set[k] = (set[k] || 0) + 1; } const end = new Date(); end.setHours(12, 0, 0, 0); const start = new Date(end); start.setDate(start.getDate() - 7 * 12 - end.getDay() + 0); const cells: HTMLElement[] = []; for (let i = 0; i <= 84 + end.getDay(); i++) { const d = new Date(start); d.setDate(start.getDate() + i); if (d > end) break; const n = set[key(d)] || 0; const lv = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4; cells.push(h('i', { class: 'c' + lv, tabindex: n ? 0 : undefined, title: `${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}: ${n ? n + ' things done' : 'nothing'}` })); } return h('figure', h('figcaption', 'The last twelve weeks'), h('div.cal', cells), h('div.legend', h('span', 'Less'), [0, 1, 2, 3, 4].map(q => h('i', { class: 'sw c' + q })), h('span', 'More'))); }
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export function spark(v: number[], max: number): HTMLElement { if (v.length < 2) return h('span.sparkno', '\u2013'); const W = 86, H = 22; const p = v.slice(-24); const s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spark', 'aria-hidden': 'true' }); s.append(el('path', { d: p.map((q, i) => `${i ? 'L' : 'M'}${(3 + (i / (p.length - 1)) * (W - 8)).toFixed(1)} ${(H - 4 - clamp(q / max) * (H - 8)).toFixed(1)}`).join(''), fill: 'none', stroke: MC, 'stroke-width': 2, 'stroke-linejoin': 'round' }), el('circle', { cx: W - 5, cy: H - 4 - clamp(p[p.length - 1] / max) * (H - 8), r: 3, fill: MC })); return h('span', s as any); }

// ---------- how sure we are ----------
/** Nine times out of ten, the real number is this many standard deviations from the one we got, or closer. */
const NINE = 1.64;
export const SAYS: Record<Verdict, string> = { up: 'Better', down: 'Lower', same: 'About the same' };
const ARROW: Record<Verdict, string> = { up: '<path d="M6 1l5.500 9h-11z"/>', down: '<path d="M6 11L.500 2h11z"/>', same: '' };
/** "Better", "Lower" or "About the same". The first two come with an arrow, so nobody has to go by the color. */
export const verdict = (v: Verdict, cls = '') =>
  h(
    'span',
    { class: `verdict ${v} ${cls}` },
    ARROW[v] ? h('i', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 12 12" fill="currentColor">${ARROW[v]}</svg>` }) : null,
    SAYS[v],
  );
const pos = (x: number) => clamp(x, 0, 100) + '%',
  wide = (a: number, b: number) => ({ left: pos(a), width: clamp(b, 0, 100) - clamp(a, 0, 100) + '%' });

/** One line of a test result. With a `change` it shows then and now, without one just where you are. */
export interface Line {
  /** What it's called, and which entry in explain.ts says what its number means. */ id: string;
  name: string;
  now: Score;
  change?: Change | null;
  strong?: boolean;
}
/**
 * Where you are on every line, and how sure that is.
 * The first time there's a soft band around each dot: you're somewhere in there. After that there's a gray zone around where you were: that's how far
 * luck alone could move you. Only a dot outside of the gray zone gets called better or lower.
 */
export function bands(lines: Line[], ends = true): HTMLElement {
  return h(
    'div.bands',
    lines.map(({ id, name, now, change: c, strong }) => {
      const tip = c
        ? `${name}: ${Math.round(c.then.v)} then, ${Math.round(now.v)} now. ${SAYS[c.verdict]}. Luck alone could make it anything from ${Math.max(0, Math.round(c.low))} to ${Math.min(100, Math.round(c.high))}.`
        : `${name}: ${Math.round(now.v)} out of 100, give or take ${Math.round(NINE * now.sd)}.`;
      const track = c
        ? [h('i.zone', { style: wide(c.low, c.high) }), h('u.was', { style: { left: pos(c.then.v) } }), h('u.is', { style: { left: pos(now.v) } })]
        : [h('i.soft', { style: wide(now.v - NINE * now.sd, now.v + NINE * now.sd) }), h('u.is', { style: { left: pos(now.v) } })];
      return h(
        'div',
        { class: 'band' + (strong ? ' strong' : ''), title: tip },
        h('span.bname', asks(id, name)),
        h('span.btrack', { role: 'img', 'aria-label': tip }, track),
        h('span.bend', c ? verdict(c.verdict) : num(id, String(Math.round(now.v)))),
      );
    }),
    ends ? h('div.bfoot', { 'aria-hidden': 'true' }, h('span', 'Clicking at random'), h('span', 'Not one mistake')) : null,
  );
}
/** What the marks mean, said once above the lines. */
export const bandKey = (then: string, now: string) =>
  h('div.legend.bkey', h('span', h('i.kwas'), then), h('span', h('i.kis'), now), h('span', h('i.kzone'), 'What luck alone can do'));
