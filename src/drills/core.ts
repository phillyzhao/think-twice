/**
 * What every drill runs on: the question on the screen, the answers, the level, the clock, the keyboard, and what a
 * screen reader hears.
 * A drill only says what to ask and what's right. How that looks and feels is decided here, in stage.ts and in
 * styles/drills.css.
 */
import { add, clamp, clear, clock, h, Kid, pick, say as announce, shuffle, wait } from '../core/dom';
import * as A from '../core/audio';
import { DrillRec, gainXp, rate, roundFit, S, save, SKILL, touchDay } from '../core/state';
import { checkPins } from '../data/pins';
import { REGIONS } from '../data/regions';
import { engine, View } from '../three/engine';
import type { BrainView } from '../three/brain';
import { calm, pinToast } from '../ui/shell';
import { Stage } from './stage';

declare const __DEV__: boolean;
export class Left extends Error {}

/** One answer. `lvl` is how hard the question was, `ok` goes from 0 (wrong) to 1 (right), `ms` is how long it took. */
export interface Item {
  lvl: number;
  ok: number;
  ms: number;
}

/** What a drill hands back when it's done. */
export interface Out {
  acc: number;
  level: number;
  stats: [string, string][];
  tips: string[];
  items: Item[];
  missed?: HTMLElement[];
  show?: HTMLElement;
  best?: number;
  /** The headline on the result page, when the usual ones don't fit. */
  head?: string;
  /** How long it took, when that isn't always the same. */
  mins?: number;
}

export interface Drill {
  id: string;
  name: string;
  skill: string;
  kind: 'heart' | 'mind';
  mins: number;
  line: string;
  how: string;
  proof?: string;
  max: number;
  /** It has no level: breathing, and what's due today. */ flat?: boolean;
  /** It isn't on the brain map, so it borrows the place of this drill. */ home?: string;
  run(c: Ctx): Promise<Out>;
}

/** Marks that mean something without their color. */
const ICON = {
  ok: '<path d="M3.500 10.500l4.300 4.300L16.500 5.500"/>',
  no: '<path d="M5 5l10 10M15 5L5 15"/>',
  part: '<path d="M4 8c2-2.600 4-2.600 6 0s4 2.600 6 0M4 13c2-2.600 4-2.600 6 0s4 2.600 6 0"/>',
};
export type Mark = keyof typeof ICON;
export const icon = (k: Mark) =>
  h('span', { class: 'mk1 ' + k, 'aria-hidden': 'true', html: `<svg viewBox="0 0 20 20">${ICON[k]}</svg>` });
/** Only for screen readers. */
export const hush = (t: string) => h('span.sr', t);

/** A click that lands this soon after the answers appeared was meant for whatever was there before. */
const TOO_SOON = 170;
/** A new level gets its moment when it's the first time ever, and never twice within this many questions. */
const MOMENT_GAP = 3;

export interface Choice {
  /** Class names for the row of answers. */ cls?: string;
  /** Milliseconds until time is up. */ ms?: number;
  /** What a screen reader calls each answer, for answers that are pictures. */ names?: string[];
  /** Other keys for the answers, in order. */ keys?: string[];
  /** Take the first click right away (reaction drills). */ quick?: boolean;
  /** Which one is right. */ right?: number;
  /** Where the answers go, if not under the question. */ into?: HTMLElement;
}

export class Ctx {
  board: HTMLElement;
  msg: HTMLElement;
  foot: HTMLElement;
  stage: Stage | null = null;
  page: HTMLElement | null;
  dead = false;
  gone: Promise<never>;
  lvl: number;
  hits = 0;
  n = 0;
  streak = 0;
  bestStreak = 0;
  items: Item[] = [];
  /**
   * How hard this question is, when that isn't simply the player's level (written questions have a level of their own).
   */
  hard: number | null = null;
  /** What would be right. Only the test scripts look at this. */
  key: any = null;
  /** The baseline test brings its own record. Nothing it does should change the player's cards or levels. */
  test: boolean;
  private rej!: (e: Error) => void;
  private keys: ((e: KeyboardEvent) => void) | null = null;
  private keydown: (e: KeyboardEvent) => void;
  private refit = () => this.sizes();
  private track: HTMLElement;
  private gauge: HTMLElement;
  private marks: string[] = [];
  private planned = 0;
  private watch: MutationObserver;
  private asked = 0;
  private askedAt = 0;
  private shown = 0;
  private top: number;
  private lastMoment = -9;
  private escAt = 0;
  private began = 0;

  constructor(
    public d: Drill,
    host: HTMLElement,
    public rec: DrillRec,
  ) {
    this.lvl = clamp(rec.lvl, 1, d.max);
    this.began = this.lvl;
    this.test = !!(rec as any).test || rec !== S.drills[d.id];
    this.top = Math.floor(Math.max(this.lvl, ...rec.hist.map(x => x.l)));
    this.gone = new Promise((_, r) => (this.rej = r));
    this.gone.catch(() => {});
    this.board = h('div.board', { role: 'group', tabindex: -1, 'aria-label': d.name });
    this.msg = h('div.dmsg', { 'aria-live': 'polite', id: 'dmsg' });
    this.foot = h('div.dfoot', this.msg);
    this.track = h('div.track', { role: 'img', 'aria-label': 'How far you are' });
    this.gauge = h('div.gauge', { 'aria-hidden': 'true' });
    this.page = host.closest('.dpage');
    const head = this.page?.querySelector('.dhead');
    if (head) {
      head.insertBefore(this.track, head.lastElementChild);
      if (!this.test && !d.flat) head.insertBefore(this.gauge, head.lastElementChild);
      this.page!.classList.add('d-' + d.id);
      const r = this.region();
      if (r)
        for (const [k, v] of [
          ['--rp', r.paint],
          ['--rl', r.lite],
          ['--rd', r.deep],
        ])
          this.page!.style.setProperty(k, v);
    } else add(host, [this.track]);
    add(host, [this.board, this.foot]);
    this.board.addEventListener('scroll', () => this.below());
    this.sizes();
    this.watch = new MutationObserver(() => this.sizes());
    this.watch.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    if (head && d.id !== 'breath') this.light();
    this.level();
    this.keydown = e => this.press(e);
    addEventListener('keydown', this.keydown);
    addEventListener('resize', this.refit);
    if (__DEV__) (window as any).ctx = this;
  }
  /** Another place behind the question, like the house in the Memory Palace. Null brings the brain back. */
  view(v: View | null) {
    if (v) {
      this.stage = null;
      engine.show(v);
      engine.paused = false;
      this.page?.closest('.page')?.classList.add('inhouse');
    } else {
      this.page?.closest('.page')?.classList.remove('inhouse');
      this.light();
    }
  }
  private brain: BrainView | null = null;
  private region() {
    return REGIONS.find(r => r.drills.includes(this.d.home || this.d.id));
  }
  /** The brain in the background, and the points of light. Everything also works without them. */
  private light() {
    const brain = (this.brain ||= engine.view as unknown as BrainView),
      region = this.region();
    if (!region || !brain?.parts || !brain.pins) return;
    try {
      this.stage = new Stage(brain, region);
      engine.show(this.stage);
      engine.paused = false; // whatever was there before may have been resting
      this.page!.closest('.page')!.classList.add('staged');
    } catch (e) {
      console.warn(e);
      this.stage = null;
    }
  }
  private sizes() {
    const el = this.page || this.board;
    el.style.setProperty('--dz', String(S.set.size || 1));
    this.fit();
  }

  // ---------- leaving, waiting ----------
  leave() {
    this.dead = true;
    this.rej(new Left());
  }
  end() {
    this.dead = true;
    removeEventListener('keydown', this.keydown);
    removeEventListener('resize', this.refit);
    this.watch.disconnect();
    this.stage?.finish();
  }
  race<T>(p: Promise<T>): Promise<T> {
    return Promise.race([p, this.gone]);
  }
  async wait(ms: number) {
    await this.race(wait(ms));
  }

  // ---------- keyboard ----------
  onKey(f: ((e: KeyboardEvent) => void) | null) {
    this.keys = f;
  }
  private press(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.modal:not(.out)')) return;
    if (e.key === 'Escape' && this.page) {
      e.preventDefault();
      const now = performance.now(),
        b = this.page.querySelector<HTMLElement>('.dhead button');
      if (now - this.escAt < 4000) return this.leave();
      this.escAt = now;
      b?.focus();
      announce('Press Escape again to leave this drill.');
      b?.classList.add('sure');
      setTimeout(() => b?.classList.remove('sure'), 4000);
      return;
    }
    if ((e.target as HTMLElement).tagName === 'INPUT' || this.scroll(e, false)) return;
    this.keys?.(e);
  }
  /** Long texts move with Page Up and Page Down, and with the arrow keys as long as there's nothing to pick. */
  private scroll(e: KeyboardEvent, arrows: boolean): boolean {
    const box = [this.board.querySelector<HTMLElement>('.passage'), this.board, this.msg].find(
      x => x && x.scrollHeight > x.clientHeight + 2,
    );
    if (!box) return false;
    const page = box.clientHeight * 0.8,
      by: Record<string, number> = {
        PageDown: page,
        PageUp: -page,
        ...(arrows ? { ArrowDown: 70, ArrowUp: -70 } : {}),
      };
    if (!by[e.key]) return false;
    e.preventDefault();
    box.scrollTop += by[e.key];
    return true;
  }
  /**
   * Arrow keys walk through these buttons, and `f` gets everything else. For screens with more on them than a row of
   * answers.
   */
  keysFor(list: () => HTMLElement[], f?: (e: KeyboardEvent) => void) {
    this.onKey(e => {
      if (!this.arrows(e, list())) f?.(e);
    });
  }
  /** Moves between buttons with the arrow keys, by where they are on the screen. Works where Tab doesn't. */
  private arrows(e: KeyboardEvent, list: HTMLElement[]): boolean {
    const D: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      },
      d = D[e.key];
    if (!d || !list.length) return false;
    e.preventDefault();
    const now = document.activeElement as HTMLElement,
      i = list.indexOf(now);
    if (i < 0) {
      (d[0] < 0 || d[1] < 0 ? list[list.length - 1] : list[0]).focus();
      return true;
    }
    const a = now.getBoundingClientRect(),
      ax = a.left + a.width / 2,
      ay = a.top + a.height / 2;
    let best: HTMLElement | null = null,
      score = 1e9;
    for (const x of list) {
      if (x === now) continue;
      const b = x.getBoundingClientRect(),
        dx = b.left + b.width / 2 - ax,
        dy = b.top + b.height / 2 - ay,
        along = dx * d[0] + dy * d[1],
        off = Math.abs(dx * d[1]) + Math.abs(dy * d[0]);
      if (along < 4) continue;
      const s = along + off * 2.2;
      if (s < score) {
        score = s;
        best = x;
      }
    }
    (best || list[(i + (d[0] + d[1] > 0 ? 1 : list.length - 1)) % list.length]).focus();
    return true;
  }

  // ---------- the question ----------
  /** Clears the screen and puts something else there. */
  put(...k: Kid[]) {
    clear(this.board);
    add(this.board, k);
    this.quiet();
    this.board.scrollTop = 0;
    this.fit();
  }
  private quiet() {
    clear(this.msg);
    this.msg.className = 'dmsg';
    this.foot.querySelectorAll('.nx').forEach(b => b.remove());
    this.foot.classList.remove('on');
    this.hold();
  }
  /** When the thing that had the focus is gone, the question gets it, so the keyboard never loses its place. */
  hold() {
    const a = document.activeElement;
    if (!this.page || (a && a !== document.body)) return;
    this.board.setAttribute('aria-label', this.d.name); // what it said before belongs to the last question
    this.board.focus({ preventScroll: true });
  }
  /**
   * A new question: points of light gather into it, and then it's there and holds still. The clock starts at that
   * moment.
   */
  async ask(...k: Kid[]) {
    this.put(...k);
    this.turn();
    await this.arrive();
  }
  /** The next light on the track is the one you're on. */
  private turn() {
    if (this.planned) {
      this.asked = this.marks.length;
      this.draw();
    }
    this.shown = this.askedAt = performance.now();
  }
  async arrive(el: HTMLElement = this.board, ms = 440) {
    this.read();
    if (this.stage && !calm()) await this.race(this.stage.arrive(el, ms));
    this.shown = this.askedAt = performance.now();
    this.focus();
  }
  /** Timed drills: the question is just there, at once. */
  flash(...k: Kid[]) {
    this.put(...k);
    this.turn();
    this.read();
  }
  /** The next question in the same picture: only the feedback goes away. */
  fresh() {
    this.quiet();
    this.turn();
  }
  /** The clock for this question starts now. */
  arriveNow() {
    this.askedAt = performance.now();
  }
  /** For drills that set their own level: counts an answer without moving it. */
  tally(ok: boolean, took: number) {
    const l = this.lvl;
    this.askedAt = performance.now() - took;
    this.mark(ok, 0, 0);
    this.lvl = l;
  }
  /** Keyboards and screen readers start at the question, unless there's a box to type in. */
  focus() {
    const a = document.activeElement as HTMLElement | null;
    if (a && this.board.contains(a) && a !== this.board) return;
    (this.board.querySelector<HTMLElement>('input') || this.board).focus({ preventScroll: true });
  }
  /** What the question says, for people who can't see it. */
  read(t?: string) {
    const q =
      t ||
      this.board.querySelector<HTMLElement>('[data-say]')?.dataset.say ||
      (this.board.innerText || '').replace(/\s+/g, ' ').trim();
    if (q) {
      this.board.setAttribute('aria-label', q.slice(0, 900));
    }
  }
  /** Milliseconds since the question was all there. */
  get since() {
    return performance.now() - this.askedAt;
  }

  /** Answers to pick from: mouse, number keys, or arrows and Enter. Returns the index, or -1 when time ran out. */
  choose(opts: Kid[], o: Choice = {}): Promise<number> {
    const cls = o.cls || '',
      nokey = cls.includes('nokey');
    this.key = o.right ?? null;
    this.board.querySelector('.opts')?.remove();
    return this.race(
      new Promise<number>(res => {
        let done = false,
          to: any = 0;
        const t0 = performance.now();
        const fin = (i: number) => {
          if (done || (i >= 0 && !o.quick && performance.now() - t0 < TOO_SOON * clock.k)) return;
          done = true;
          clearTimeout(to);
          this.onKey(null);
          res(i);
        };
        const bs = opts.map((x, i) =>
          h(
            'button.opt',
            { type: 'button', 'aria-label': o.names ? `${i + 1}: ${o.names[i]}` : undefined, onclick: () => fin(i) },
            nokey ? null : h('b', { 'aria-hidden': 'true' }, String(i + 1)),
            h('span.ot', x),
          ),
        ) as HTMLElement[];
        (o.into || this.board).appendChild(
          h('div', { class: 'opts ' + cls, role: 'group', 'aria-label': 'Answers' }, bs),
        );
        this.fit();
        announce(
          [
            this.board.getAttribute('aria-label') || '',
            ...bs.map((b, i) => `${i + 1}: ${o.names?.[i] || (b.querySelector('.ot') as HTMLElement).innerText}.`),
          ]
            .join(' ')
            .slice(0, 1200),
        );
        this.shown = performance.now();
        if (!this.askedAt || !o.ms) this.askedAt = Math.max(this.askedAt, 0) || this.shown;
        this.focus();
        this.onKey(e => {
          if (e.repeat) return;
          const k = +e.key,
            x = o.keys ? o.keys.indexOf(e.key.toLowerCase()) : -1;
          if (x >= 0) {
            e.preventDefault();
            return fin(x);
          }
          if (!nokey && k >= 1 && k <= opts.length) {
            e.preventDefault();
            return fin(k - 1);
          }
          // the answers first, and then whatever else there is to click, because Tab doesn't work everywhere
          const others = [...this.board.querySelectorAll<HTMLButtonElement>('button')].filter(b => !b.disabled);
          this.arrows(e, [...bs, ...others.filter(b => !bs.includes(b))]);
        });
        if (o.ms) to = setTimeout(() => fin(-1), o.ms);
      }),
    );
  }
  /** Shows which one was right, with a mark, a word for screen readers, and the color. */
  reveal(right: number, mine: number, how: Mark = right === mine ? 'ok' : 'no') {
    const L = [...this.board.querySelectorAll<HTMLButtonElement>('.opt')];
    L.forEach((b, i) => {
      b.disabled = true;
      const put = (c: string, k: Mark, t: string) => {
        b.classList.add(c);
        b.appendChild(icon(k));
        b.appendChild(hush(t));
      };
      if (i === mine && how === 'part') put('part', 'part', ' Your answer. It\u2019s okay.');
      else if (i === right) put('right', 'ok', i === mine ? ' Your answer. Right.' : ' The right answer.');
      else if (i === mine) put('wrong', 'no', ' Your answer. Wrong.');
      else b.classList.add('rest');
    });
    this.sound(how);
    this.show(how, L[mine] || null, L[right] || null);
  }
  /** The feedback you see and hear, for things that aren't a row of answers. */
  feel(ok: boolean | Mark, el: Element | null = null) {
    const k: Mark = ok === true ? 'ok' : ok === false ? 'no' : ok;
    this.sound(k);
    this.show(k, el, null);
  }
  private sound(k: Mark) {
    if (k === 'ok') {
      const f = (A as Record<string, any>)['chime'];
      f ? f(this.streak) : A.ui('good');
    } else A.ui(k === 'part' ? 'tick' : 'bad');
  }
  private show(k: Mark, el: Element | null, right: Element | null) {
    if (k === 'ok') this.stage?.good(el || right, this.streak);
    else if (k === 'no') this.stage?.bad(el);
    else this.stage?.settle();
  }

  /**
   * Weighted staircase: a small step up when right, a bigger one down when wrong. Half right (0.67) stays where it is.
   */
  mark(ok: boolean | number, up = 0.36, down = up * 3.6) {
    const v = typeof ok === 'number' ? clamp(ok) : ok ? 1 : 0,
      good = v > 0.9;
    this.items.push({ lvl: +(this.hard ?? this.lvl).toFixed(2), ok: +v.toFixed(3), ms: Math.round(this.since) });
    this.hard = null;
    this.n++;
    this.hits += v;
    if (good) {
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.lvl = clamp(this.lvl + up, 1, this.d.max);
    } else {
      this.streak = 0;
      if (v <= 0.6) this.lvl = clamp(this.lvl - down, 1, this.d.max);
    }
    this.marks.push(good ? 'ok' : v > 0.5 ? 'part' : 'no');
    this.draw();
    this.level();
    return good;
  }
  /** What the player hears back. `ok` picks the mark in front of it. */
  say(t: Kid, ok?: boolean | Mark) {
    const k = ok === undefined ? null : ok === true ? 'ok' : ok === false ? 'no' : ok;
    clear(this.msg);
    this.msg.className = 'dmsg ' + (k || '');
    add(this.msg, [k ? icon(k) : null, h('div.dm', t)]);
    this.foot.classList.add('on');
    this.fit();
  }
  get acc() {
    return this.n ? this.items.reduce((a, x) => a + x.ok, 0) / this.n : 0;
  }

  /** Waits for the player. Enter, Space or a click. */
  next(label = 'Next'): Promise<void> {
    return this.race(
      new Promise<void>(res => {
        const t0 = performance.now();
        let done = false;
        const go = () => {
          if (done || performance.now() - t0 < 60 * clock.k) return;
          done = true;
          this.onKey(null);
          res();
        };
        const b = h(
          'button.btn.sm.nx',
          { type: 'button', 'aria-describedby': 'dmsg', onclick: go },
          label,
        ) as HTMLElement;
        this.foot.appendChild(b);
        this.foot.classList.add('on');
        this.fit();
        b.focus({ preventScroll: true });
        this.onKey(e => {
          if (this.scroll(e, true)) return;
          if (e.repeat) {
            if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
            return;
          }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            go();
          }
        });
      }),
    );
  }
  /**
   * After an answer. A mistake always waits for you. A right one goes on by itself, unless there's something to read.
   */
  async on(ok: boolean, ms = 750, read = false) {
    if (ok && !read) await this.wait(ms);
    else await this.next();
    await this.reached();
  }

  /** A box for a number. `auto` goes on by itself as soon as that's what it says. */
  number(o: { label?: string; unit?: string; auto?: number; into?: HTMLElement } = {}): Promise<number> {
    return this.typed({
      label: o.label || 'Your answer',
      unit: o.unit,
      into: o.into,
      mode: 'decimal',
      cls: 'numin',
      auto: o.auto === undefined ? undefined : t => parse(t) === o.auto,
      ok: t => Number.isFinite(parse(t)),
    }).then(parse);
  }
  /** A box for letters or a word. */
  typed(o: {
    label: string;
    unit?: string;
    mode?: string;
    cls?: string;
    into?: HTMLElement;
    button?: string;
    hint?: string;
    max?: number;
    /** A whole sentence, not a word. */ own?: boolean;
    auto?: (t: string) => boolean;
    ok?: (t: string) => boolean;
  }): Promise<string> {
    return this.race(
      new Promise<string>(res => {
        const i = h('input', {
          type: 'text',
          class: o.cls || 'wordin',
          inputmode: o.mode || 'text',
          autocomplete: 'off',
          autocapitalize: 'off',
          spellcheck: 'false',
          'aria-label': o.label,
          maxlength: o.max || 60,
          placeholder: o.hint || '',
        }) as HTMLInputElement;
        const go = () => {
          const t = i.value.trim();
          if (t && (!o.ok || o.ok(t))) res(t);
          else i.focus();
        };
        const f = h(
          'form',
          {
            class: 'numform' + (o.own ? ' own' : ''),
            onsubmit: (e: Event) => {
              e.preventDefault();
              go();
            },
          },
          i,
          o.unit ? h('span.unit1', o.unit) : null,
          // inside a sum there's no room for the button. Enter does the same
          h(
            'button',
            { class: o.own ? 'say' : 'btn sm', type: 'submit', tabindex: o.into ? -1 : undefined },
            o.button || 'Enter',
          ),
        );
        if (o.auto)
          i.addEventListener('input', () => {
            if (o.auto!(i.value.trim())) go();
          });
        this.board.querySelector('.numform')?.remove();
        (o.into || this.board).appendChild(f);
        announce(this.board.getAttribute('aria-label') || '');
        this.fit();
        i.focus({ preventScroll: true });
      }),
    );
  }

  // ---------- before and after ----------
  /** How it works. Only the first two times. */
  async intro(...k: Kid[]) {
    if (this.rec.plays > 1) return;
    this.put(h('div.how', h('h2', 'How it works'), ...k));
    await this.arrive();
    await this.next('Start');
  }
  /** Three, two, one, for drills with a clock. */
  async count() {
    for (const t of ['3', '2', '1']) {
      this.put(h('div.count', t));
      A.beat();
      if (this.stage && !calm()) await this.race(this.stage.arrive(this.board, 330));
      await this.wait(190);
    }
    A.beat(true);
    this.put();
  }
  /** The first time you get to a level, it gets a moment: the number, made of light. Then you go on. */
  private async reached() {
    const l = Math.floor(this.lvl + 1e-6);
    if (this.test || this.d.flat || !this.stage || l <= this.top || this.items.length - this.lastMoment < MOMENT_GAP)
      return;
    this.top = l;
    this.lastMoment = this.items.length;
    this.put(h('div.newlv', { role: 'status' }, h('small', 'New level'), h('b', String(l))));
    A.ui('open');
    await this.race(this.stage.moment(this.board, 480, 700));
    await this.wait(620);
  }
  /** The end of a drill: how it went, in light, and then the result page. A click or a key skips it. */
  async finale(o: Out) {
    if (this.dead || !this.page || this.d.id === 'breath') return;
    const l = this.d.id === 'nback' ? `${o.level}-back` : `Level ${Math.floor(o.level + 1e-6)}`,
      up = !this.test && Math.floor(o.level + 1e-6) > Math.floor(this.began + 1e-6);
    const [name, big] = o.stats[0] || ['Done', ''];
    this.put(
      h(
        'div.fin',
        { role: 'status' },
        h('small', name),
        h('b', { style: { '--n': Math.max(6, big.length) } }, big),
        this.test || this.d.flat ? null : h('span', up ? `${l}. That\u2019s new.` : l),
      ),
    );
    this.track.classList.add('over');
    A.ui(o.acc >= 0.6 ? 'win' : 'close');
    let skip = () => {};
    const early = new Promise<void>(r => (skip = r));
    this.onKey(e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        skip();
      }
    });
    this.board.addEventListener('pointerdown', () => skip());
    await this.race(
      Promise.race([
        early,
        (async () => {
          if (this.stage) await this.stage.moment(this.board, 560, 1300);
          await wait(1150);
        })(),
      ]),
    );
    this.onKey(null);
  }

  // ---------- how far along you are ----------
  /** One light for every question. */
  plan(n: number) {
    this.planned = n;
    this.marks = [];
    this.asked = 0;
    this.track.className = 'track';
    this.draw();
  }
  /** There's one more than planned. */
  grow(n: number) {
    this.planned = Math.max(n, this.marks.length);
    this.draw();
  }
  private draw() {
    if (!this.planned) return;
    this.track.classList.toggle('single', this.planned < 2);
    this.track.style.setProperty('--n', String(this.planned));
    const many = this.planned > 24;
    this.track.classList.toggle('many', many);
    const right = this.marks.filter(m => m === 'ok').length;
    clear(this.track);
    for (let i = 0; i < this.planned; i++)
      this.track.appendChild(
        h('i', { class: this.marks[i] || (i === this.marks.length && i === this.asked ? 'now' : '') }),
      );
    if (this.streak >= 3) this.track.appendChild(h('em', `${this.streak} in a row`));
    this.track.setAttribute(
      'aria-label',
      `Question ${Math.min(this.planned, this.marks.length + 1)} of ${this.planned}. ${right} right so far.`,
    );
  }
  /** Steps that aren't questions, like the walk through the house. */
  step(done: number) {
    this.marks = Array(done).fill('been');
    this.draw();
  }
  /** One tick for every second, for drills with a clock. They go out one by one. */
  time(secs: number): Clock {
    this.planned = 0;
    this.track.className = 'track secs';
    this.track.style.setProperty('--n', String(secs));
    clear(this.track);
    const L = Array.from({ length: secs }, () => h('i'));
    add(this.track, L);
    this.track.setAttribute('aria-label', `${secs} seconds`);
    return new Clock(secs * 1000, s => {
      L.forEach((x: any, i) => (x.className = i < secs - s ? 'out' : s <= 10 ? 'late' : ''));
      this.track.setAttribute('aria-label', `${s} seconds left`);
    });
  }
  private level() {
    if (this.test || this.d.flat) return;
    const m = this.d.max,
      l = Math.floor(this.lvl + 1e-6);
    clear(this.gauge);
    add(this.gauge, [
      h('span', 'Level'),
      h('b', String(l)),
      h(
        'div.lt',
        Array.from({ length: Math.min(m, 20) }, (_, i) =>
          h('i', { class: i < Math.round((l / m) * Math.min(m, 20)) ? 'on' : '' }),
        ),
      ),
    ]);
  }

  // ---------- room ----------
  /** Nothing may be cut off. First it gets tighter, then the answers go side by side, and only then does it scroll. */
  fit() {
    this.squeeze();
    this.below();
  }
  /** Shows that there's more further down, for as long as there is. */
  private below() {
    const b = this.board;
    b.parentElement?.classList.toggle(
      'more',
      b.classList.contains('scrolls') && b.scrollHeight - b.scrollTop - b.clientHeight > 12,
    );
  }
  private squeeze() {
    const b = this.board,
      host = b.parentElement;
    b.classList.remove('tight', 'tighter', 'scrolls');
    host?.classList.remove('full');
    const over = () => b.scrollHeight > b.clientHeight + 1;
    if (!over()) return;
    b.classList.add('tight');
    if (!over()) return;
    b.classList.add('tighter');
    if (!over()) return;
    // the room for feedback isn't needed yet, so the question can have it
    if (!this.msg.childNodes.length && !this.foot.querySelector('.nx')) host?.classList.add('full');
    if (!over()) return;
    b.classList.add('scrolls');
    // the page itself must never move, so only this box scrolls: down to the answers once they're marked
    if (!this.foot.classList.contains('on')) return;
    const at = b.querySelector<HTMLElement>('.opt.wrong,.opt.right,.numform');
    if (at) b.scrollTop += Math.max(0, at.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom + 12);
  }
  /** Same as before for old callers: a bar from 0 to 1. */
  prog(_x: number) {}
}

const parse = (t: string) => {
  const s = t.replace(/[^0-9.\-/]/g, ''),
    f = s.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  return f ? +f[1] / +f[2] : parseFloat(s);
};

/** Counts down, and stops while the player is reading why, or is in another window. */
export class Clock {
  private t0 = performance.now();
  private held = 0;
  private stop = 0;
  private iv: any;
  /** Why it's standing still right now. It goes on when all of them are over. */
  private reasons = new Set<'reading' | 'away'>();
  private look = () => (document.hidden ? this.pause('away') : this.go('away'));
  over = false;
  constructor(
    public ms: number,
    private tick: (secsLeft: number) => void,
  ) {
    this.iv = setInterval(() => this.show(), 200);
    document.addEventListener('visibilitychange', this.look);
    this.show();
  }
  get left() {
    return Math.max(0, this.ms - ((this.stop || performance.now()) - this.t0 - this.held));
  }
  private show() {
    this.tick(Math.ceil(this.left / 1000));
  }
  pause(why: 'reading' | 'away' = 'reading') {
    this.reasons.add(why);
    if (!this.stop) this.stop = performance.now();
  }
  go(why: 'reading' | 'away' = 'reading') {
    this.reasons.delete(why);
    if (!this.stop || this.reasons.size) return;
    this.held += performance.now() - this.stop;
    this.stop = 0;
  }
  /** Resolves to `v` when time is up. */
  up<T>(v: T): Promise<T> {
    return new Promise(r => {
      const f = () => {
        if (this.over) return;
        const l = this.left;
        if (l <= 0) r(v);
        else setTimeout(f, Math.min(l, 250));
      };
      f();
    });
  }
  done() {
    this.over = true;
    clearInterval(this.iv);
    document.removeEventListener('visibilitychange', this.look);
  }
}

export function finish(d: Drill, o: Out): { d: number; lvl0: number; up: boolean } {
  const r = (S.drills[d.id] ||= { lvl: 2, best: 0, plays: 0, hist: [] });
  const l0 = r.lvl;
  r.lvl = o.level;
  r.best = Math.max(r.best, o.best ?? Math.round(o.level * 10) / 10);
  r.plays++;
  r.hist.push({ t: Date.now(), s: +o.acc.toFixed(3), l: +o.level.toFixed(2), ...roundFit(d.id, o.items) });
  if (r.hist.length > 80) r.hist.shift();
  const g = rate(d.skill, o.acc, 22 + (o.level / d.max) * 62, 0.85);
  gainXp(14 + 16 * o.acc + (10 * o.level) / d.max);
  S.mins += o.mins ?? d.mins;
  touchDay();
  save();
  checkPins().forEach((p, i) => setTimeout(() => pinToast(p), 700 + i * 900));
  return { d: g, lvl0: l0, up: o.level > l0 };
}

if (__DEV__)
  (window as any).tryStage = (id: string) => {
    const b = (window as any).getBrain();
    engine.paused = false;
    engine.show(
      new Stage(
        b,
        REGIONS.find(r => r.id === id)!,
      ),
    );
  };

export const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const ms = (x: number) => Math.round(x) + ' ms';
export const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
export const N = (x: number) => x.toLocaleString('en-US');
export const svg = (w: number, hh: number, inner: string, cls = '', label = '') => {
  const e = h('span', { class: 'svgw ' + cls });
  e.innerHTML = `<svg viewBox="0 0 ${w} ${hh}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${inner}</svg>`;
  return e as HTMLElement;
};
/** The usual result, from what the drill kept track of. */
export const result = (c: Ctx, stats: Out['stats'], tips: string[], x: Partial<Out> = {}): Out => ({
  acc: c.acc,
  level: c.lvl,
  stats,
  tips,
  items: c.items,
  ...x,
});
export { announce, clamp, h, pick, shuffle, SKILL };
export { plural } from '../core/dom';
