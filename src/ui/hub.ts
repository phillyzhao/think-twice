import { $, add, clear, h, Kid, plural, say, wait } from '../core/dom';
import * as A from '../core/audio';
import { content } from '../core/assets';
import { dayOf, UNGRADED } from '../data/program';
import { byOrder, forLater, listed, parenting, regionStats, S, save, sceneBy, unlocked } from '../core/state';
import { NAMES, WHO } from '../data/cast';
import { OWN, STYLE } from '../data/parenting';
import { region, REGIONS } from '../data/regions';
import { drill, ON_STAGE } from '../drills';
import { BrainView } from '../three/brain';
import { engine } from '../three/engine';
import { app } from './app';
import { getWorld, nice, ScenePlayer, tell as fill } from '../scene/player';
import { explain } from './explain';
import { calm, fav, modal, room, scale, show } from './shell';
import { portrait } from '../three/world';
import { itemName, today, todayPanel } from './today';
export { itemName, today };
import { GAME } from '../name';
let brain: BrainView | null = null;
export const getBrain = () => { if (!brain) { brain = new BrainView(); brain.user = S.set.bzoom; if (!S.set.colors) brain.setColors(false); } return brain; };
let pinEls: { el: HTMLElement; i: number }[] = [];
/** The mark: two lines that meet. Yours and theirs, or your first thought and your second one. */
export const MARK = '<svg viewBox="0 0 38 22" fill="none" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M2 11c4-12 8-12 12 0s8 12 12 0 6-9 10-5" stroke="#9fe2ff"/><path d="M2 11c4 9 7 11 12 0S22-1 26 11s6 9 10 5" stroke="#ffe08a"/></svg>';
/** Every way back to the brain goes through here: it pulls itself together out of points. */
export function toBrain() { const b = getBrain(); if (engine.view !== b) { engine.show(b); if (!calm()) { b.burst = 1; b.tBurst = 0; } } b.progress(id => { const q = regionStats(id); return q.total ? q.done / q.total : 0; }); return b; }
type Item = [string, string, () => void];
/** One button that opens a short list. Escape, a click somewhere else, or tabbing out of it closes it again. */
function menuButton(name: string, items: Item[], cur: string, cls: string): HTMLElement {
  const close = (back = false) => {
    list.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (back) btn.focus();
  };
  const go = (f: () => void) => {
    close();
    A.ui('tick');
    f();
  };
  const list = h(
    'div.moremenu',
    { hidden: true },
    items.map(([k, n, f]) => h('button', { 'aria-current': k === cur ? 'page' : undefined, onclick: () => go(f) }, n)),
  ) as HTMLElement;
  const btn = h(
    'button.morebtn',
    {
      'aria-expanded': 'false',
      'aria-current': items.some(([k]) => k === cur) ? 'true' : undefined,
      onclick: () => {
        const open = list.hidden;
        list.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        if (open) (list.firstElementChild as HTMLElement).focus();
      },
    },
    name,
    h('i.caret', { 'aria-hidden': 'true' }),
  ) as HTMLElement;
  return h(
    'div',
    {
      class: 'menubox ' + cls,
      onfocusout: (e: FocusEvent) => {
        if (e.relatedTarget && !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) close();
      },
      onkeydown: (e: KeyboardEvent) => {
        if (list.hidden) return;
        const L = [...list.children] as HTMLElement[],
          i = L.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          L[(i + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length].focus();
        }
      },
    },
    btn,
    list,
  );
}
addEventListener('pointerdown', e => {
  for (const m of document.querySelectorAll<HTMLElement>('.moremenu:not([hidden])'))
    if (!m.parentElement!.contains(e.target as Node)) {
      m.hidden = true;
      m.previousElementSibling!.setAttribute('aria-expanded', 'false');
    }
});
const GEAR =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.200"/><path d="M12 2.800l1.500 2.700 3-.6 1 2.900 2.900 1-.6 3 2.700 1.500-2.700 1.500.6 3-2.900 1-1 2.900-3-.6L12 23.200l-1.500-2.100-3 .6-1-2.900-2.900-1 .6-3L1.500 13.300l2.700-1.500-.6-3 2.900-1 1-2.900 3 .6z" transform="translate(0 -1)"/></svg>';
/** The menu: five pages people need all the time, the rest behind "More". In a very small window it's all behind one button. */
export function nav(cur: string): HTMLElement {
  const own = (app as any).own as undefined | (() => void);
  const main: Item[] = [
    ['brain', 'Brain', () => app.hub()],
    ['find', 'Find', () => app.find()],
    ['program', 'Program', () => app.program()],
    ['progress', 'Progress', () => app.progress()],
    ['journal', 'Journal', () => app.journal()],
  ];
  const more: Item[] = [
    ...(own ? [['own', 'Practice your own', () => own()] as Item] : []),
    ['company', 'People', () => app.company()],
    ['tests', 'Tests', () => app.tests()],
    ['keys', 'Keys', () => app.keys()],
  ];
  const settings: Item = ['settings', 'Settings', () => app.settings()];
  return h(
    'nav.nav',
    { 'aria-label': 'Main' },
    h(
      'button.mark',
      { onclick: () => app.hub(), 'aria-label': `${GAME}, home` },
      h('span', { html: MARK }),
      h('span.name', GAME.toUpperCase()),
    ),
    h(
      'div.links',
      main.map(([k, n, f]) =>
        h(
          'button',
          {
            'aria-current': k === cur ? 'page' : undefined,
            onclick: () => {
              A.ui('tick');
              f();
            },
          },
          n,
        ),
      ),
      menuButton('More', more, cur, ''),
      h('button.gear', {
        'aria-label': 'Settings',
        title: 'Settings',
        'aria-current': cur === 'settings' ? 'page' : undefined,
        onclick: () => {
          A.ui('tick');
          app.settings();
        },
        html: GEAR,
      }),
    ),
    menuButton('Menu', [...main, ...more, settings], cur, 'allmenu'),
  );
}
/** The brain page: the areas on the left, today on the right, and the brain in whatever room is left between them. */
export function hub(focus?: string) {
  const b = toBrain();
  b.lift(false);
  b.select(null);
  b.setHover(null);
  b.user = S.set.bzoom;
  b.autoSpin = !calm();
  if (b.mono === S.set.colors) b.setColors(S.set.colors);
  document.body.classList.toggle('mono', !S.set.colors);
  A.ambience('lab');
  A.music('hub');
  const count = (n: number, w: string) => (n ? plural(n, w) : null);

  // ----- what's on the page
  const tip = h('div.rtip', { 'aria-hidden': 'true' }) as HTMLElement,
    pins = h('div.pins');
  pinEls = b.pins.map((p, i) => {
    const r = region(p.region);
    const el = h(
      'button',
      {
        class: 'pinn' + (p.inside ? ' in' : ''),
        tabindex: -1,
        'aria-hidden': 'true',
        style: { '--rp': r.paint },
        onclick: () => openRegion(p.region),
        onmouseenter: () => hov(p.region),
        onmouseleave: () => hov(null),
      },
      /* the name, for when there are no colors to go by */ h('span', r.stage),
    );
    pins.appendChild(el);
    return { el, i };
  });
  const list = h(
    'ol.legendlist',
    { 'aria-label': 'Areas of the brain' },
    REGIONS.map(r => {
      const q = regionStats(r.id);
      return h(
        'li',
        h(
          'button',
          {
            'data-r': r.id,
            style: { '--rp': r.paint },
            onmouseenter: () => hov(r.id, true),
            onmouseleave: () => hov(null),
            onfocus: (e: any) => {
              if (e.target.matches(':focus-visible')) hov(r.id, true);
            },
            onblur: () => hov(null),
            onclick: () => openRegion(r.id),
          },
          h('i'),
          h('span', r.stage),
          q.done ? h('small', { title: `Played ${q.done} of ${q.total}` }, `${q.done}/${q.total}`) : null,
        ),
      );
    }),
  ) as HTMLElement;
  const open = h('button.quiet.split', {
    onclick: () => {
      b.setOpen(!b.isOpen);
      label();
      fit();
      A.ui('open');
    },
  }) as HTMLElement;
  const label = () => {
    open.textContent = b.isOpen ? 'Put it back together' : 'Take it apart';
    open.setAttribute('aria-pressed', String(b.isOpen));
  };
  label();
  // How far back the brain sits. It stays where the player puts it, whatever else they do.
  const keep = () => {
    S.set.bzoom = b.user;
    save();
    range.value = String(Math.round(b.closeness * 100));
  };
  const range = h('input', {
    type: 'range',
    min: 0,
    max: 100,
    step: 1,
    value: Math.round(b.closeness * 100),
    'aria-label': 'Zoom',
    title: 'Zoom',
    oninput: (e: any) => {
      b.closeness = +e.target.value / 100;
      S.set.bzoom = b.user;
      save();
    },
  }) as HTMLInputElement;
  const nudge = (d: number) => {
    b.closeness = b.closeness + d;
    keep();
  };
  const zoom = h(
    'div.cam.bzoom',
    h('button', { 'aria-label': 'Zoom out', title: 'Zoom out', onclick: () => nudge(-0.1) }, '\u2212'),
    range,
    h('button', { 'aria-label': 'Zoom in', title: 'Zoom in', onclick: () => nudge(0.1) }, '+'),
  );
  const seen = (S.seen.tips ||= {}) as any,
    newHere = (seen.turn || 0) < 5;
  if (newHere) {
    seen.turn = (seen.turn || 0) + 1;
    save();
  }
  const side = h('div.side', todayPanel()) as HTMLElement;
  const ask = h(
    'button.asklife',
    { onclick: () => app.find() },
    h('span', { html: GLASS }),
    h('span', 'What\u2019s going on in your life?'),
    h('kbd', { 'aria-hidden': 'true' }, '/'),
  );
  const areas = h(
    'button.quiet.allareas',
    {
      'aria-expanded': 'false',
      onclick: () => {
        const on = pg.classList.toggle('listing');
        areas.setAttribute('aria-expanded', String(on));
        if (on) list.querySelector('button')?.focus();
      },
    },
    'All areas',
  ) as HTMLElement;
  const pg = h(
    'div.hub',
    nav('brain'),
    ask,
    list,
    pins,
    tip,
    side,
    h('div.foot', open, zoom, areas, newHere ? h('span.hint', 'Drag to turn it. Click an area to go in.') : null),
  ) as HTMLElement;
  const wrap = show('hub', pg, 'clear')!;
  document.title = GAME;

  // ----- where the brain goes: in the free part between the list and the panel. Everything that belongs to the brain stays in there.
  let left = 0,
    right = engine.w,
    floor = engine.h;
  const fit = () => {
    if (!pg.isConnected) return removeEventListener('resize', fit);
    const phone = room('tiny') && room('tall'),
      listing = getComputedStyle(list).display !== 'none' && !pg.classList.contains('listing');
    left = listing && !phone ? list.getBoundingClientRect().right : 0;
    right = phone ? engine.w : side.getBoundingClientRect().left;
    floor = phone ? side.getBoundingClientRect().top - 60 * scale : engine.h;
    // Taken apart, it's a good deal wider. The brain makes room for that by itself.
    const spread = (b.selected ? 0.05 : 0) * (right - left);
    b.lift(phone);
    if (phone) b.setShift(0);
    else b.place(left + spread, right - spread);
    const free = (right - left) / scale;
    pg.style.setProperty('--mid', `${((left + right) / 2 / scale).toFixed(1)}px`);
    pg.style.setProperty('--free', `${free.toFixed(1)}px`);
    pg.classList.toggle('tight', free < 430);
    pg.classList.toggle('cramped', free < 300);
    pg.classList.toggle('roomy', free > 610);
  };
  addEventListener('resize', fit);
  fit();

  // ----- the card that says what's in an area
  function hov(id: string | null, fromList = false) {
    b.setHover(id);
    pg.querySelectorAll('.legendlist button').forEach((x: any) => x.classList.toggle('on', x.dataset.r === id));
    pinEls.forEach(p => p.el.classList.toggle('on', b.pins[p.i].region === id));
    if (!id) {
      tip.classList.remove('on');
      return;
    }
    const r = region(id),
      q = regionStats(id);
    clear(tip);
    add(tip, [
      h('b', r.stage),
      h('em', r.about[0].toUpperCase() + r.about.slice(1) + '.'),
      h(
        'span',
        [count(q.total, 'simulation'), count(ON_STAGE[id].length, 'drill')].filter(Boolean).join(', ') +
          (q.done ? `. You\u2019ve played ${q.done}.` : ''),
      ),
    ]);
    tip.style.setProperty('--rp', r.paint);
    tip.style.setProperty('--rl', r.lite);
    tip.classList.add('on');
    if (fromList) {
      const at = list.querySelector(`[data-r=${id}]`)!.getBoundingClientRect();
      placeTip(at.right + 10, at.top - 14);
    }
  }
  function placeTip(x: number, y: number) {
    tip.style.left = Math.max(0, Math.min(engine.w - 310 * scale, x)) / scale + 'px';
    tip.style.top = Math.max(0, Math.min(engine.h - (tip.offsetHeight + 12) * scale, y)) / scale + 'px';
  }

  // ----- the brain itself: drag, click, scroll, keys
  const cv = engine.canvas;
  let down: { x: number; y: number; t: number } | null = null,
    moved = 0,
    lx = 0,
    ly = 0,
    hv: string | null = null;
  const nd = (e: PointerEvent): [number, number] => [(e.clientX / engine.w) * 2 - 1, -(e.clientY / engine.h) * 2 + 1];
  const pm = (e: PointerEvent) => {
    if (!wrap.isConnected) return off();
    if (down) {
      const dx = e.clientX - lx,
        dy = e.clientY - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      b.pointer('move', dx, dy);
      lx = e.clientX;
      ly = e.clientY;
      if (moved > 5) return;
    }
    if (e.target !== cv) {
      if (hv) {
        hv = null;
        if (!(e.target as HTMLElement).closest?.('.legendlist,.pinn')) hov(null);
      }
      return;
    }
    const id = b.hit(...nd(e));
    if (id !== hv) {
      hv = id;
      hov(id);
      cv.style.cursor = id ? 'pointer' : 'grab';
    }
    if (id) placeTip(e.clientX + 20, e.clientY + 18);
  };
  const pd = (e: PointerEvent) => {
    if (e.target !== cv || e.button) return;
    down = { x: e.clientX, y: e.clientY, t: Date.now() };
    moved = 0;
    lx = e.clientX;
    ly = e.clientY;
    b.pointer('down', 0, 0);
  };
  const pu = (e: PointerEvent) => {
    if (!down) return;
    b.pointer('up', 0, 0);
    down = null;
    if (moved < 6 && e.target === cv) {
      const id = b.hit(...nd(e));
      if (id) openRegion(id);
      else if (b.selected) closeRegion();
    }
  };
  const wh = (e: WheelEvent) => {
    if (e.target === cv) {
      b.zoom(e.deltaY);
      keep();
    }
  };
  const kd = (e: KeyboardEvent) => {
    if (!wrap.isConnected) return off();
    if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === '-' || e.key === '_') nudge(-0.08);
    else if (e.key === '=' || e.key === '+') nudge(0.08);
    else if (e.key === 'Escape' && b.selected) closeRegion();
  };
  const tick = () => {
    if (!wrap.isConnected) return off();
    const shown: { el: HTMLElement; r: string; x: number; y: number; v: number }[] = [],
      top = 62 * scale;
    for (const { el, i } of pinEls) {
      const p = b.pins[i],
        o = b.open,
        vis = p.open ? o > 0.72 : o < 0.28,
        q = b.project(p);
      // Behind a panel there's nothing to click on.
      const ok =
        vis &&
        q.vis > (p.inside ? 0.5 : 0.36) &&
        !(b.selected && b.selected !== p.region) &&
        q.x > left + 8 &&
        q.x < right - 8 &&
        q.y > top &&
        q.y < floor;
      el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;
      el.style.opacity = ok ? '1' : '0';
      el.style.pointerEvents = ok ? 'auto' : 'none';
      if (ok && b.mono) shown.push({ el, r: p.region, x: q.x, y: q.y, v: q.vis });
      else if (b.mono) el.classList.remove('nm');
    }
    if (b.mono) nameThem(shown);
  };
  /** Without colors the names have to do the work: one for each area, on whichever side there's room. */
  function nameThem(shown: { el: HTMLElement; r: string; x: number; y: number; v: number }[]) {
    const put: number[][] = shown.map(p => [p.x - 9, p.y - 9, p.x + 9, p.y + 9]),
      done = new Set<string>();
    const hit = (a: number[]) =>
      a[0] < left || a[2] > right || put.some(c => a[0] < c[2] && a[2] > c[0] && a[1] < c[3] && a[3] > c[1]);
    for (const p of shown.sort((a, c) => c.v - a.v)) {
      const w = (18 + region(p.r).stage.length * 8) * scale,
        tall = 12 * scale;
      let at = '';
      if (!done.has(p.r))
        for (const d of p.el.classList.contains('lft') ? ['lft', 'rgt'] : ['rgt', 'lft']) {
          const a =
            d === 'rgt'
              ? [p.x + 11, p.y - tall, p.x + 14 + w, p.y + tall]
              : [p.x - 14 - w, p.y - tall, p.x - 11, p.y + tall];
          if (!hit(a)) {
            at = d;
            put.push(a);
            done.add(p.r);
            break;
          }
        }
      p.el.classList.toggle('lft', at === 'lft');
      p.el.classList.toggle('nm', !!at);
    }
  }
  // When the brain turns under a pointer that isn't moving, the brain says what's under it now.
  const under = (id: string | null) => {
    if (id === hv) return;
    hv = id;
    hov(id);
    cv.style.cursor = id ? 'pointer' : 'grab';
  };
  (b as any).onUnder = under;
  function off() {
    if ((b as any).onUnder === under) (b as any).onUnder = null; // or else it's the next page's already
    removeEventListener('pointermove', pm);
    removeEventListener('pointerdown', pd);
    removeEventListener('pointerup', pu);
    removeEventListener('wheel', wh);
    removeEventListener('keydown', kd);
    engine.onFrame = engine.onFrame.filter(f => f !== tick);
    cv.style.cursor = '';
  }
  addEventListener('pointermove', pm);
  addEventListener('pointerdown', pd);
  addEventListener('pointerup', pu);
  addEventListener('wheel', wh, { passive: true });
  addEventListener('keydown', kd);
  engine.onFrame.push(tick);

  // ----- into one area, and back out
  function closeRegion() {
    const id = b.selected;
    b.select(null);
    clear(side);
    add(side, [todayPanel()]);
    wrap.classList.remove('inregion');
    app.at('hub');
    label();
    fit();
    (list.querySelector(`[data-r=${id}]`) as HTMLElement)?.focus({ preventScroll: true });
  }
  function openRegion(id: string) {
    A.ui('open');
    b.setHover(null);
    tip.classList.remove('on');
    b.select(id);
    clear(side);
    add(side, [areaPanel(id, closeRegion)]);
    wrap.classList.add('inregion');
    pg.classList.remove('listing');
    app.at('hub', id);
    label();
    fit();
    requestAnimationFrame(() => (side.querySelector('.area') as any)?.focus({ preventScroll: true }));
    say(region(id).stage);
  }
  if (focus)
    setTimeout(() => {
      if (wrap.isConnected) openRegion(focus);
    }, 60);
}
const GLASS =
  '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8.500" cy="8.500" r="5.500"/><path d="M12.800 12.800L17 17"/></svg>';

/** What is in one part of the brain. */
function areaPanel(id: string, close: () => void): HTMLElement {
  const r = region(id),
    all = content.scenes.filter((s: any) => s.region === id && listed(s)).sort(byOrder),
    now = all.filter(s => !forLater(s)),
    later = all.filter(forLater);
  return h(
    'aside.sheet.area',
    { style: { '--rp': r.paint, '--rl': r.lite, '--rd': r.deep }, tabindex: -1, 'aria-label': r.stage },
    h('button.x', { onclick: close, 'aria-label': 'Close' }, '\u00d7'),
    h('h2.an', r.stage),
    h('p.anat', r.name),
    h('p.does', r.does),
    h('p.about', 'The simulations here are about ' + r.about + '.'),
    now.length
      ? [
          h('h3', 'Simulations'),
          h(
            'ul.rows',
            now.map((s: any) => sceneRow(s)),
          ),
        ]
      : null,
    h('h3', 'Drills'),
    h(
      'ul.rows',
      ON_STAGE[id].map(k => drillRow(k)),
    ),
    later.length
      ? [
          h('h3', 'Practice for later'),
          h('p.small.why0', whyLater()),
          h(
            'ul.rows',
            later.map((s: any) => sceneRow(s)),
          ),
        ]
      : null,
    h(
      'p.small',
      'No part of the brain works alone. This is a real hub for the skill it\u2019s next to, but every skill uses a whole network.',
    ),
  );
}
/** Why some simulations are at the back. */
export const whyLater = () =>
  `You said you don\u2019t have ${[S.player.partner === 'no' ? 'a partner' : '', S.player.kids === 'no' ? 'kids' : ''].filter(Boolean).join(' or ')} right now.`;
/** One simulation in a list, with a star to save it. `from` is where "Back" goes, `first` runs before it opens. */
/** How a simulation went, in words. A percentage looks like a grade, and clicking at random already gets you about half. */
export const went = (id: string, score: number) =>
  UNGRADED.has(id) ? 'Played' : score >= 0.72 ? 'Went well' : score >= 0.55 ? 'So-so' : 'Went badly';
export function sceneRow(s: any, why?: string, from?: string, first?: () => void): HTMLElement {
  const ok = unlocked(s.id),
    rec = S.scenes[s.id],
    own = OWN[s.id];
  return h(
    'li',
    h(
      'button',
      {
        class: 'row' + (ok ? '' : ' lock'),
        onclick: () => {
          first?.();
          if (ok) app.scene(s.id, from);
          else lockNote(s);
        },
      },
      h(
        'div',
        h('b', nice(s.title)),
        h('small', ok ? why || fill(s.logline) : `Opens on day ${dayOf(s.id)}, or when you finish another one here`),
        own ? h('small.mfor', `Made for ${STYLE[own].name.toLowerCase()} parents`) : null,
      ),
      h(
        'span.st',
        rec
          ? h('i.stamp', went(s.id, rec.best))
          : s.level === 3
            ? h('i.hv', 'heavy')
            : `${s.minutes} min`,
      ),
    ),
    fav('scene:' + s.id, nice(s.title)),
  );
}
export function drillRow(id: string, from?: string, first?: () => void): HTMLElement {
  const d = drill(id),
    q = S.drills[id];
  return h(
    'li',
    h(
      'button.row',
      {
        onclick: () => {
          first?.();
          app.drill(id, from);
        },
      },
      h('div', h('b', d.name), h('small', d.line)),
      h('span.st', q ? h('em', 'Level ' + Math.round(q.lvl)) : `${d.mins} min`),
    ),
    fav('drill:' + id, d.name),
  );
}
const lockNote = (s: any) => modal(done => [h('h2', nice(s.title)), h('p', `This one opens on day ${dayOf(s.id)}. It also opens if you finish another one in the same area.`), h('div.col', h('button.btn', { onclick: () => done('x') }, 'Okay'), h('button.btn.ghost', { onclick: () => { S.set.limits = false; save(); done('all'); } }, 'Turn off all the limits'))]).then(r => { if (r === 'all') app.scene(s.id); });
/** The next simulation, already built and waiting as a cloud of points. */
let ready: ScenePlayer | null = null;
export const takeReady = (id: string) => { const p = ready; ready = null; return p && p.sc.id === id && getWorld().holding === id ? p : null; };
/** Something that's worth knowing, but only for somebody who wants to know it now. */
const fold = (title: string, body: Kid, cls = '') =>
  h('details', { class: 'fold ' + cls }, h('summary', title), h('div', body));
/** A few words about somebody the player may not know yet. Nothing if they're playing somebody else, or if "In this one, ..." says something new about that person. */
function whoIs(s: any, c: any): string {
  const name = fill(c.as || NAMES[c.id] || c.id);
  return WHO[c.id] && !c.as && !s.playing && !(s.whatif || '').includes(name) ? fill(WHO[c.id]) : '';
}

/** The briefing: the place, made of points from your brain, and what you're walking into next to it. */
export async function sceneSheet(id: string, o: { from?: string } = {}) {
  const s = sceneBy(id),
    r = region(s.region),
    rec = S.scenes[id],
    un = UNGRADED.has(id),
    spot = S.spot?.id === id ? S.spot : null;
  const mode = rec ? Math.min(2, rec.runs[1] ? 2 : rec.best >= 0.8 ? 1 : 0) : 0,
    run = (m: 0 | 1 | 2) => app.play(id, m, o.from);
  const cast = s.cast.filter((c: any) => c.id !== 'baby'),
    par = s.styles && !s.playing,
    how = par ? parenting() : null;
  const [backTo, goBack]: [string, () => void] =
    o.from === 'today'
      ? ['Back to today', () => app.hub()]
      : o.from === 'find'
        ? ['Back to what you found', () => app.find()]
        : o.from === 'progress'
          ? ['Back to your progress', () => app.progress()]
          : [`Back to ${r.stage}`, () => app.hub(s.region)];

  const head = h(
    'header.bhead',
    h(
      'div.btitle',
      h(
        'p.eyebrow',
        `${r.stage}, `,
        h('button.term', { type: 'button', onclick: (e: Event) => explain('kind', e.currentTarget as Element) }, ['everyday', 'hard', 'heavy'][s.level - 1]),
        `, ${s.minutes} minutes`,
        s.story?.name ? `. ${s.story.name}, part ${s.story.part}` : null,
      ),
      h('h1', nice(s.title)),
    ),
    h(
      'ul.faces',
      { 'aria-label': 'Who\u2019s in it' },
      cast.map((c: any) =>
        h(
          'li',
          h('img', { src: portrait(c, S.player, s.level === 3 ? 'neutral' : 'warm', r.deep, 96), alt: '' }),
          h('span', fill(c.as || NAMES[c.id] || c.id)),
          whoIs(s, c) ? h('small', whoIs(s, c)) : null,
        ),
      ),
    ),
  );
  const what = [
    s.whatif ? h('p.whatif', fill(s.whatif)) : null,
    h('p.log', fill(s.logline)),
    s.playing
      ? h(
          'p.go',
          h('b', `In this one, you\u2019re ${fill(s.playing.as || NAMES[s.playing.id] || s.playing.id)}. `),
          'You see it from their side and answer as them.',
        )
      : null,
    s.before ? h('p.before', fill(s.before)) : null,
    s.goal ? h('p.goal', fill(s.goal)) : null,
    s.notes ? fold('Heads up: see what\u2019s in this one', h('p', s.notes)) : null,
    s.caution ? fold('About rules and grounding', h('p', fill(s.caution))) : null,
    how
      ? fold('Your style: ' + STYLE[how.top].name.toLowerCase(), h('p', fill(s.styles[how.top])), 'pst')
      : par
        ? fold(
            'This one changes with the kind of parent you are',
            h(
              'p',
              'Eight quick questions, about two minutes. ',
              h('button.link', { onclick: () => app.quiz(() => app.scene(id, o.from)) }, 'Answer them first'),
            ),
          )
        : null,
    rec
      ? h(
          'p.small.trains',
          `You\u2019ve played this ${plural(rec.plays.length, 'time')}. Last time it ended with \u201c${fill(rec.plays[rec.plays.length - 1].end)}\u201d.`,
        )
      : null,
  ];
  // Start sits under the text, on its own strip. It's always there, and nothing ever slides behind it.
  const go = spot
    ? [
        h('button.btn.big', { onclick: () => app.resume(), 'data-focus': '1' }, 'Pick up where you left off'),
        h('div.ways', h('button.link', { onclick: () => run(mode as any) }, 'Start over')),
      ]
    : [
        h(
          'button.btn.big',
          { onclick: () => run(mode as any), 'data-focus': '1' },
          rec ? ['Run it again', 'Run it with no hints', 'Run it in real time'][mode] : 'Start',
        ),
        rec
          ? h(
              'div.ways',
              [0, 1, 2]
                .filter(m => m !== mode)
                .map(m =>
                  h(
                    'button.link',
                    { onclick: () => run(m as any) },
                    ['With suggestions', 'No hints: you type everything', 'Real time: you type, with a clock'][m],
                  ),
                ),
            )
          : h('p.small', 'You can pause or leave any time.'),
      ];
  const pg = h(
    'div.brief',
    {
      'data-title': nice(s.title),
      style: { '--rp': r.paint, '--rl': r.lite, '--rd': r.deep, ...(how ? { '--ps': STYLE[how.top].color } : {}) },
    },
    nav(''),
    h(
      'div.binfo',
      h(
        'div.btext',
        { tabindex: -1 },
        h(
          'div.bbar',
          h('button.back', { onclick: goBack }, h('span', { 'aria-hidden': 'true' }, '\u2190'), backTo),
          fav('scene:' + id, nice(s.title), true),
        ),
        head,
        what,
      ),
      h('div.bgo', go),
    ),
  );
  show('brief', pg, 'clear');
  A.music('hub');
  A.ambience('lab');

  // The free part of the window, next to the text. The room sits in the middle of it, all of it on the screen.
  const w = getWorld(),
    b = getBrain(),
    text = $('.binfo', pg) as HTMLElement;
  const beside = () => !(room('tiny') && room('tall')),
    free = () =>
      beside()
        ? { l: 0, t: 66 * scale, r: text.getBoundingClientRect().left + 20 * scale, b: engine.h - 26 }
        : { l: 0, t: 56 * scale, r: engine.w, b: text.getBoundingClientRect().top };
  const same = engine.view === b;
  if (same) {
    const q = free();
    if (beside()) b.place(q.l, q.r);
    b.select(s.region);
    b.tBurst = 1;
    await wait(calm() ? 0 : 240);
  }
  if (!pg.isConnected || pg.closest('.leaving')) return; // already somewhere else
  ready = new ScenePlayer(s, mode as any);
  ready.stage();
  w.preview(free());
  w.aim0();
  w.scan(same ? b.pointsFor(w.camera, s.region) : null);
  engine.show(w);
  A.ui('gather');
  void w.gather(calm() ? 1 : 1700);
  const refit = () => {
    if (!pg.isConnected) return removeEventListener('resize', refit);
    w.fit(free());
  };
  addEventListener('resize', refit);
}
