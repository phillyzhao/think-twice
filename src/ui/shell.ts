/** What every page stands on: showing one, pop-ups, messages, the size of everything, and what gets read out loud. */
import { $, add, clear, h, Kid, reduced, say } from '../core/dom';
import * as A from '../core/audio';
import { exportSave, S, star, starred, trouble } from '../core/state';
import { Pin } from '../data/pins';
import { GAME } from '../name';
import { Actor } from '../three/acting';
export let ui: HTMLElement;
export function initShell() {
  ui = document.getElementById('ui')!;
  fitWindow();
  addEventListener('resize', fitWindow);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', fitWindow);
  addEventListener('save-trouble', warnAboutSaving);
  new MutationObserver(catchFocus).observe(ui, { childList: true, subtree: true });
  addEventListener('textsize', () => fitWindow()); // the pause menu changed it
}
/** Reduced motion, because macOS says so or because Settings does. */
export const calm = () => reduced() || !S.set.motion;
Actor.calm = calm; // the people, too: no swaying and bouncing

// ---------- the size of everything ----------
/** Text and panels are made for a window of this size. In a bigger one they grow along. */
const MADE_FOR = [1440, 860];
/**
 * How much room there is, counted in the game's own text size: a small window and huge text are the same problem.
 * styles/windows.css uses these names.
 */
const ROOM: [string, (w: number, h: number) => boolean][] = [
  ['win-snug', w => w < 1320],
  ['win-mid', w => w < 1180],
  ['win-narrow', w => w < 900],
  ['win-tiny', w => w < 640],
  ['win-low', (_, h) => h < 840],
  ['win-short', (_, h) => h < 720],
  ['win-flat', (_, h) => h < 545],
  ['win-tall', (w, h) => h > w],
];
/** One of the game's own pixels, in pixels on the screen. */
export let scale = 1;
export function fitWindow() {
  const bigger = Math.max(1, Math.min(innerWidth / MADE_FOR[0], innerHeight / MADE_FOR[1]));
  scale = +(Math.pow(bigger, 0.9) * (S.set.size || 1)).toFixed(3);
  const html = document.documentElement;
  html.style.setProperty('--z', String(scale));
  // The warning that nothing gets saved stays at the bottom, and the pages end above it. So it never covers anything.
  const warning = $('.savewarn', ui),
    taken = warning ? Math.ceil(innerHeight - warning.getBoundingClientRect().top + 8) : 0;
  html.style.setProperty('--warn', taken + 'px');
  for (const [name, is] of ROOM) html.classList.toggle(name, is(innerWidth / scale, (innerHeight - taken) / scale));
  html.classList.toggle('calm', calm());
}
export const room = (name: 'mid' | 'narrow' | 'tiny' | 'low' | 'short' | 'flat' | 'tall') =>
  document.documentElement.classList.contains('win-' + name);

// ---------- pages ----------
let page: HTMLElement | null = null;
export let pageName = '';
/** Swap the visible screen. */
export function show(name: string, el: HTMLElement | null, cls = '') {
  if (page) {
    const old = page;
    old.classList.add('leaving');
    old.setAttribute('inert', '');
    setTimeout(() => old.remove(), 200);
  }
  pageName = name;
  document.body.dataset.page = name;
  if (!el) {
    page = null;
    return;
  }
  page = h('div', { class: 'page ' + cls, 'data-name': name }, el) as HTMLElement;
  ui.appendChild(page);
  const title = (
    el.dataset.title ||
    page.querySelector('h1,h2')?.getAttribute('aria-label') ||
    page.querySelector('h1,h2')?.textContent ||
    ''
  ).trim();
  document.title = title && title !== GAME ? `${title} \u00b7 ${GAME}` : GAME;
  const here = page;
  setTimeout(() => {
    if (here !== page) return;
    const on = here.contains(document.activeElement) ? null : land(here);
    if (title && !on?.matches('h1,h2')) say(title);
  }, 80);
  return page;
}
const seen = (e: HTMLElement) => (e.checkVisibility ? e.checkVisibility() : !!e.offsetParent);
/** Where the keyboard goes when there's something new: to the button most people press next, or else to the question, or to the title. */
function land(box: HTMLElement): HTMLElement | null {
  const next = [...box.querySelectorAll<HTMLElement>('[data-focus]')].find(e => !(e as any).disabled && seen(e));
  let to = next || null;
  for (const s of ['.deciding .pan', '.slip:not(.out)', '.board', '.scene', 'h1', 'h2'])
    to ||= box.querySelector<HTMLElement>(s);
  if (!to) return null;
  if (to !== next && !to.hasAttribute('tabindex')) to.tabIndex = -1;
  to.focus({ preventScroll: true });
  return to;
}

// ---------- pop-ups ----------
const CAN_FOCUS = 'button,input,textarea,a[href],select,summary,[tabindex="0"]';
let modals = 0;
export const modalOpen = () => modals > 0;
/** A pop-up with a name, that keeps the keyboard inside it. Resolves to whatever closed it: `esc` for Escape or a click next to it. */
export function modal(build: (done: (x: string) => void) => Kid[], esc = 'x', cls = ''): Promise<string> {
  return new Promise(res => {
    const before = document.activeElement as HTMLElement,
      opened = performance.now();
    let closed = false;
    const done = (x: string) => {
      if (closed) return;
      closed = true;
      modals--;
      document.body.classList.toggle('popup', modals > 0);
      removeEventListener('keydown', keys, true);
      m.classList.add('out');
      m.setAttribute('inert', '');
      setTimeout(() => m.remove(), 200);
      if (before?.isConnected && before !== document.body) before.focus({ preventScroll: true });
      else if (page) land(page);
      res(x);
    };
    const inside = () => [...m.querySelectorAll<HTMLElement>(CAN_FOCUS)].filter(x => !(x as any).disabled && seen(x));
    const keys = (e: KeyboardEvent) => {
      if (m.nextElementSibling?.classList.contains('modal')) return; // another one opened on top of this one
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        done(esc);
        return;
      }
      if (e.key === 'Tab') {
        const f = inside(),
          i = f.indexOf(document.activeElement as HTMLElement);
        if (!f.length) return;
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && (i < 0 || i === f.length - 1)) {
          e.preventDefault();
          f[0].focus();
        }
      }
      if (!m.contains(e.target as Node) && !e.metaKey && !e.ctrlKey) e.stopPropagation(); // the page behind it doesn't get to hear any of this
    };
    const card = h('div', { class: 'card sheet ' + cls, role: 'dialog', 'aria-modal': 'true' }) as HTMLElement;
    add(card, build(done));
    const title = card.querySelector('h1,h2');
    if (title) {
      title.id ||= 'title' + Math.round(opened);
      card.setAttribute('aria-labelledby', title.id);
    }
    // The second half of a double-click lands next to the card that just opened. That isn't somebody closing it.
    const m = h(
      'div.modal',
      {
        onclick: (e: MouseEvent) => {
          if (e.target === m && performance.now() - opened > 450) done(esc);
        },
        onkeydown: (e: Event) => {
          if (!(e as KeyboardEvent).metaKey) e.stopPropagation();
        },
      },
      card,
    ) as HTMLElement;
    ui.appendChild(m);
    modals++;
    document.body.classList.add('popup');
    addEventListener('keydown', keys, true);
    setTimeout(() => {
      if (closed || m.contains(document.activeElement)) return;
      const to =
        (card.querySelector('[data-focus],input:not([type=file]):not([type=hidden]),button.btn') as HTMLElement) ||
        inside()[0];
      to?.focus({ preventScroll: true });
    }, 60);
  });
}

// ---------- the keyboard ----------
/** When the thing that had the keyboard is gone, it goes to whatever is on the page now, and never nowhere. */
function catchFocus() {
  const lost = () => !document.activeElement || document.activeElement === document.body;
  if (page && !modals && lost())
    requestAnimationFrame(() => {
      if (page && !modals && lost()) land(page);
    });
}
const waiting: (() => void)[] = [];
/** A short message in the menu row, where nothing else is. One at a time, and with a button on it, it stays a little longer. */
export function toast(t: Kid, cls = '', act?: { label: string; go: () => void }) {
  waiting.push(() => {
    let b = $('.toasts', ui);
    if (!b) ui.appendChild((b = h('div.toasts', { 'aria-live': 'polite' })));
    let gone = false;
    const bye = () => {
      if (gone) return;
      gone = true;
      el.classList.add('out');
      setTimeout(() => {
        el.remove();
        waiting.shift();
        document.body.classList.toggle('toasting', !!waiting.length);
        nextToast();
      }, 350);
    };
    const el = h(
      'div',
      { class: 'toast ' + cls },
      t,
      act
        ? h(
            'button.link',
            {
              onclick: () => {
                bye();
                act.go();
              },
            },
            act.label,
          )
        : null,
    ) as HTMLElement;
    document.body.classList.add('toasting');
    b.appendChild(el);
    setTimeout(bye, act ? 11000 : waiting.length > 2 ? 2600 : 4200);
  });
  if (waiting.length === 1) nextToast();
}
/** Never on top of somebody talking, of a pop-up, or of a page that starts right at the top. It waits. */
function nextToast() {
  if (!waiting.length) return;
  if (pageName === 'play' || modals || page?.querySelector('.stepsheet')) {
    setTimeout(nextToast, 700);
    return;
  }
  waiting[0]();
}
/** Stays until saving works again. */
function warnAboutSaving() {
  $('.savewarn', ui)?.remove();
  fitWindow();
  if (!trouble) return;
  ui.appendChild(
    h(
      'div.savewarn',
      { role: 'alert' },
      h(
        'p',
        h('b', 'Your progress isn\u2019t being saved. '),
        trouble === 'full'
          ? 'This browser has no room left for it.'
          : 'This browser doesn\u2019t let pages save anything.',
      ),
      h('button.btn.sm', { onclick: exportSave }, 'Save a copy'),
    ),
  );
  fitWindow();
}
const HELP: Record<string, [string, string][]> = { '988': [['988 Suicide & Crisis Lifeline', 'Call or text 988, any hour, free (US)']], dv: [['National Domestic Violence Hotline', '1-800-799-7233, or text START to 88788']], samhsa: [['SAMHSA National Helpline (alcohol and drugs)', '1-800-662-4357, any hour']], maternal: [['National Maternal Mental Health Hotline', '1-833-852-6262, call or text']], rainn: [['RAINN (sexual assault)', '1-800-656-4673, any hour']], trevor: [['The Trevor Project (LGBTQ+ young people)', '1-866-488-7386']], gambling: [['National Problem Gambling Helpline', '1-800-426-2537']], alz: [['Alzheimer\u2019s Association Helpline', '1-800-272-3900, any hour']], childhelp: [['Childhelp', '1-800-422-4453']], vets: [['Veterans Crisis Line', 'Dial 988 and press 1, or text 838255. Any hour, free, and you don\u2019t have to be signed up with the VA']], resolve: [['RESOLVE, the National Infertility Association', 'Support groups, online and near you: resolve.org']], ed: [['National Alliance for Eating Disorders', '1-866-662-1235, weekdays 9 to 7 Eastern'], ['ANAD Eating Disorders Helpline', '1-888-375-7767, weekdays']] };
export const helpList = (ids: string): HTMLElement | null => { const l = ids.split(',').map(s => s.trim()).filter(Boolean).flatMap(i => HELP[i] || []); if (!l.length) return null; return h('div.help', h('h3', 'If any of this is real for you'), l.map(x => h('p', h('b', x[0]), h('br'), x[1])), h('p.small', 'Outside the US: findahelpline.com lists lines by country.')); };
export const helpLines = (ids: string, lead: string) => modal(done => [h('h2', 'Pausing for a second'), h('p', lead), helpList(ids), h('div.col', h('button.btn', { onclick: () => done('go') }, 'Go back'))], 'go');
/** Badges: a ring of dots that closes as you earn it, with a mark in the middle. Lit in the color of what it's for. */
export function pinArt(p: Pin, got = true, size = 74): HTMLElement { const N = [12, 16, 20, 24, 14, 18, 22, 10][p.shape % 8], c = got ? p.hue : '#53646f'; let dots = ''; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 - Math.PI / 2, r = p.shape % 2 && i % 2 ? 24.6 : 28; dots += `<circle cx="${(32 + Math.cos(a) * r).toFixed(1)}" cy="${(32 + Math.sin(a) * r).toFixed(1)}" r="${got ? 2.2 : 1.3}" fill="${c}"/>`; } const el = h('div', { class: 'pin' + (got ? '' : ' no'), style: { width: size + 'px', height: size + 'px' }, html: `<svg viewBox="0 0 64 64" aria-hidden="true">${got ? `<circle cx="32" cy="32" r="20" fill="${p.hue}" opacity=".2"/>` : ''}${dots}<g fill="none" stroke="${got ? '#f4fafc' : '#6b7e89'}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${GLYPH[p.icon] || GLYPH.dot}</g></svg>` }); return el; }
const GLYPH: Record<string, string> = { one: '<path d="M28 27l5-4v18"/>', dot: '<circle cx="32" cy="32" r="5"/>', stack: '<path d="M23 27l9-5 9 5-9 5zM23 33l9 5 9-5M23 38.500l9 5 9-5"/>', star: '<path d="M32 22l3 6.600 7 .7-5.300 4.800 1.600 7-6.300-3.700-6.300 3.700 1.600-7-5.300-4.800 7-.7z"/>', loop: '<path d="M40 28a9.500 9.500 0 1 0 1 7"/><path d="M41 22v6h-6"/>', eye: '<path d="M21 32c3-5.500 7-8 11-8s8 2.500 11 8c-3 5.500-7 8-11 8s-8-2.500-11-8z"/><circle cx="32" cy="32" r="3"/>', ask: '<path d="M27.500 28c0-3 2-4.700 4.600-4.700s4.600 1.700 4.600 4.200c0 3.300-4.600 3.500-4.600 7"/><path d="M32 40.500v.2"/>', stop: '<path d="M24 24l16 16M40 24L24 40"/>', heart: '<path d="M32 41c-6-4.500-9.500-7.800-9.500-12a5 5 0 0 1 9.500-2 5 5 0 0 1 9.500 2c0 4.200-3.500 7.500-9.500 12z"/>', key: '<path d="M22 27h20M22 32h20M22 37h13"/>', swap: '<path d="M23 28h17l-4-4M41 36H24l4 4"/>', clock: '<circle cx="32" cy="32" r="9.500"/><path d="M32 26.500V32l4 2.500"/>', moon: '<path d="M38 37a9 9 0 1 1-6-14.500A7.500 7.500 0 0 0 38 37z"/>', book: '<path d="M32 26c-3-2-6-2.500-9-2v15c3-.5 6 0 9 2 3-2 6-2.500 9-2V24c-3-.5-6 0-9 2zM32 26v15"/>', hold: '<path d="M27 24v16M37 24v16"/>', wave: '<path d="M21 32c2.700-7 5.500-7 8 0s5.500 7 8 0 4-5 6-2"/>', flag: '<path d="M25 41V23h14l-3.500 5 3.500 5H25"/>', check: '<path d="M24 33l5.500 5.500L41 26"/>', bolt: '<path d="M34 21l-9 13h7l-2 9 9-13h-7z"/>', brain: '<path d="M32 24c-2-2.500-7-1.500-7 2-3 1-3 5-.5 6.500C23 36 26 39.500 29 38.500c1 1.500 3 1.500 3 0zM32 24c2-2.500 7-1.500 7 2 3 1 3 5 .5 6.500C41 36 38 39.500 35 38.500c-1 1.500-3 1.500-3 0z"/>' };
export function pinToast(p: Pin) { A.ui('bell'); toast([pinArt(p, true, 46), h('div', h('b', p.name), h('span', p.how))], 'pinned'); }
export const pct = (x: number) => Math.round(x * 100) + '%';
export { clear };
const STAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.900l-5.400 3 1.100-6.100-4.500-4.200 6.100-.8z"/></svg>';
/** Saves a simulation or a drill for later. `k` is 'scene:the-call' or 'drill:maths'. */
export function fav(k: string, name: string, words = false): HTMLElement {
  const b = h('button.fav', {
    onclick: (e: Event) => {
      e.stopPropagation();
      star(k);
      A.ui('tick');
      draw();
      say(starred(k) ? 'Saved for later' : 'Not saved anymore');
    },
  }) as HTMLElement;
  const draw = () => {
    const on = starred(k);
    b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Saved for later. Click to take it off the list.' : 'Save for later';
    clear(b);
    add(b, [h('span', { html: STAR }), words ? (on ? 'Saved for later' : 'Save for later') : null]);
    if (!words) b.setAttribute('aria-label', `Save ${name} for later`);
  };
  draw();
  return b;
}

/** One drop-down: a title, a few words about what's in it, and the rest once it's opened. */
export const drop = (title: Kid, hint: Kid, body: Kid, o: { open?: boolean; cls?: string } = {}): HTMLElement => h('details', { class: 'drop ' + (o.cls || ''), open: !!o.open, ontoggle: () => dispatchEvent(new Event('drops')) }, h('summary', h('span.dt0', title), hint ? h('span.dh', hint) : null), h('div.db', body));
/** A stack of them, with one button to open or close everything. */
export function drops(...L: (HTMLElement | null | undefined | false)[]): HTMLElement {
  const D = L.filter(Boolean) as HTMLDetailsElement[], all = h('button.link.dall', { onclick: () => { const o = !D.every(d => d.open); D.forEach(d => (d.open = o)); label(); } }) as HTMLElement; const label = () => { if (!all.isConnected && box.isConnected) return removeEventListener('drops', label); all.textContent = D.every(d => d.open) ? 'Close all' : 'Open all'; };
  const box = h('div.drops', h('div.dtop', all), D) as HTMLElement; addEventListener('drops', label); label(); return box;
}
