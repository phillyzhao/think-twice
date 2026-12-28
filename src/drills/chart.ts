/** The small chart on the result page: every question of the round, how hard it was, and whether you got it. */
import { h } from '../core/dom';
import type { Item } from './core';

const WIDTH = 676,
  HEIGHT = 128,
  LEFT = 34,
  RIGHT = 14,
  TOP = 12,
  BOTTOM = HEIGHT - 12;
/** Fewer questions than this don't make a picture. */
const LEAST = 5;
/** The widest gap between two questions, so a short round doesn't get stretched. */
const GAP = 84;

type Kind = 'right' | 'partly' | 'wrong';
const kind = (x: Item): Kind => (x.ok > 0.9 ? 'right' : x.ok > 0.5 ? 'partly' : 'wrong');
const n1 = (x: number) => x.toFixed(1).replace(/\.0$/, '');

/** Filled is right, half filled is partly right, and a ring with a cross is wrong. It never depends on color. */
function dot(k: Kind, x: number, y: number, r: number): string {
  const ring = `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" class="${k === 'right' ? 'yes' : 'ring'}"/>`;
  if (k === 'partly')
    return ring + `<path d="M${n1(x)} ${n1(y - r)}a${n1(r)} ${n1(r)} 0 0 0 0 ${n1(r * 2)}z" class="half"/>`;
  if (k === 'wrong' && r > 3.4) {
    const c = r * 0.42;
    return (
      ring +
      `<path d="M${n1(x - c)} ${n1(y - c)}l${n1(c * 2)} ${n1(c * 2)}m0 ${n1(-c * 2)}l${n1(-c * 2)} ${n1(c * 2)}" class="cross"/>`
    );
  }
  return ring;
}

export function chart(items: Item[]): HTMLElement | undefined {
  if (items.length < LEAST) return undefined;
  const levels = items.map(x => x.lvl);
  if (levels.every(l => l === levels[0])) return undefined; // these set their level at the end, so there's nothing to see
  let low = Math.floor(Math.min(...levels)),
    high = Math.ceil(Math.max(...levels));
  if (high - low < 2) {
    low = Math.max(1, low - 1);
    high = Math.max(low + 2, high);
  }
  const gap = Math.min(GAP, (WIDTH - LEFT - RIGHT - 8) / (items.length - 1)),
    r = Math.max(2.6, Math.min(6, gap * 0.38));
  const X = (i: number) => LEFT + 8 + i * gap,
    Y = (l: number) => BOTTOM - ((l - low) / (high - low)) * (BOTTOM - TOP);
  const every = Math.ceil((high - low) / 4);
  let grid = '';
  for (let l = low; l <= high; l += every)
    grid += `<path d="M${LEFT} ${n1(Y(l))}H${WIDTH - RIGHT}" class="grid"/><text x="${LEFT - 10}" y="${n1(Y(l) + 5)}" text-anchor="end">${l}</text>`;
  // cards have a level of their own, so there's no line to follow from one to the next
  const climbs = levels.some(l => l % 1),
    line = climbs ? `<path d="M${levels.map((l, i) => `${n1(X(i))} ${n1(Y(l))}`).join('L')}" class="line"/>` : '';
  const marks = items
    .map((x, i) => {
      const secs = x.ms / 1000,
        took = secs < 1 ? `${Math.round(x.ms)} milliseconds` : `${n1(Math.round(secs * 10) / 10)} seconds`;
      return `<g><circle cx="${n1(X(i))}" cy="${n1(Y(x.lvl))}" r="${n1(Math.max(r, Math.min(12, gap / 2)))}" class="hit"/>${dot(kind(x), X(i), Y(x.lvl), r)}<title>Question ${i + 1}: ${kind(x)}, level ${n1(x.lvl)}, ${took}</title></g>`;
    })
    .join('');
  const list = (k: Kind) =>
    items
      .map((x, i) => (kind(x) === k ? i + 1 : 0))
      .filter(Boolean)
      .join(', ') || 'none';
  const label = `Question by question. Right: ${list('right')}. ${items.some(x => kind(x) === 'partly') ? `Partly right: ${list('partly')}. ` : ''}Wrong: ${list('wrong')}. The level went from ${n1(levels[0])} to ${n1(levels[levels.length - 1])}.`;
  const key = (['right', 'partly', 'wrong'] as Kind[])
    .filter(k => items.some(x => kind(x) === k))
    .map(k => h('span', { html: `<svg viewBox="0 0 14 14" aria-hidden="true">${dot(k, 7, 7, 5.4)}</svg>${k}` }));
  return h(
    'figure.round1',
    h('figcaption', h('b', 'Question by question'), h('span', 'Higher is harder.'), key),
    h('div', {
      html: `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${label}">${grid}${line}${marks}</svg>`,
    }),
  ) as HTMLElement;
}
