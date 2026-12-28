/**
 * Taking one part of the baseline test: the screen it runs on, a warm-up, and the questions.
 *
 * It looks like the drills, but it isn't one. Nobody hears whether they were right, nothing touches the player's levels or cards, and which question
 * comes next is decided in data/parts.ts.
 */
import { add, clear, h, Kid, lerp, nice, pick, say, shuffle, wait } from '../core/dom';
import * as A from '../core/audio';
import { content } from '../core/assets';
import type { Score } from '../core/measure';
import { S } from '../core/state';
import { COMPANY } from '../data/cast';
import { Card, NEED, nextCard, Part, PARTS, Run } from '../data/parts';
import { balance, lights, numberRow, Pan, seat, Table } from '../data/puzzles';
import { region } from '../data/regions';
import { KEYS, MOOD } from '../three/face';
import { portrait } from '../three/world';
import { getBrain, toBrain } from './hub';
import { modal, show, toast } from './shell';

/** How one part went. `at` is the level it ended up at, for starting there next time. */
export interface PartResult extends Score {
  at: number;
  n: number;
  secs: number;
  t: number;
}

class Stopped extends Error {}
/** Time away from the screen doesn't count: one question never adds more than this many seconds. */
const LONGEST_LOOK = 60;
/**
 * The second half of a double-click lands on the next question, and nobody has read that one yet. The browser says which click it was. `since` is when
 * the question came up: for people who set their double-click to very slow, a click after more than 0.6 seconds is a real answer.
 */
export const doubleClick = (e: MouseEvent, since: number) => e.detail > 1 && performance.now() - since < 600;

/** One question at a time, number keys, and a clock nobody sees. */
class Screen {
  secs = 0;
  body = h('div.dhost.tbody') as HTMLElement;
  gone: Promise<never>;
  over = false;
  private since = performance.now();
  private stop!: (e: Error) => void;
  private keys: ((e: KeyboardEvent) => void) | null = null;
  constructor(part: Part, where: string) {
    this.gone = new Promise((_, no) => (this.stop = no));
    this.gone.catch(() => {});
    const n = PARTS.indexOf(part),
      r = region(LIT[part.id]),
      brain = toBrain();
    brain.setShift(0);
    brain.select(LIT[part.id]);
    const leave = h('button.quiet.tstop', { type: 'button', onclick: () => void this.ask() }, 'Stop here');
    const parts = h(
      'div.tparts',
      { 'aria-hidden': 'true' },
      PARTS.map((_, i) => h('i', { class: where.startsWith('Part') ? (i < n ? 'been' : i === n ? 'now' : '') : i === n ? 'now' : '' })),
    );
    const page = h(
      'div.tpage',
      { style: { '--rp': r.paint, '--rl': r.lite, '--rd': r.deep } },
      h('header.dhead.thead', h('div', h('b', part.name), h('span', where)), parts, leave),
      this.body,
    );
    show('test', page, 'dim');
    addEventListener('keydown', this.press);
  }
  private press = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.modal:not(.out)')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      return void this.ask();
    }
    if ((e.target as HTMLElement).tagName !== 'INPUT') this.keys?.(e);
  };
  private async ask() {
    const r = await modal(
      done => [
        h('h2', 'Stop for now?'),
        h('p', 'The parts you finished are saved. This one starts over when you come back.'),
        h(
          'div.col',
          h('button.btn', { onclick: () => done('go') }, 'Keep going'),
          h('button.btn.ghost', { onclick: () => done('stop') }, 'Stop here'),
        ),
      ],
      'go',
    );
    if (r === 'stop') this.stop(new Stopped());
  }
  /** Everything that waits for the player goes through here, so it also ends when they leave. */
  race<T>(p: Promise<T>): Promise<T> {
    return Promise.race([p, this.gone]);
  }
  wait(ms: number) {
    return this.race(wait(ms));
  }
  close() {
    this.over = true;
    this.keys = null;
    removeEventListener('keydown', this.press);
    getBrain().select(null);
  }
  put(...k: Kid[]) {
    clear(this.body);
    add(this.body, k);
    this.keys = null;
    this.body.scrollTop = 0;
  }
  onKey(f: (e: KeyboardEvent) => void) {
    this.keys = f;
  }
  /** Adds the time since the last question to the clock. */
  lap() {
    const now = performance.now();
    this.secs += Math.min(LONGEST_LOOK, (now - this.since) / 1000);
    this.since = now;
  }
  /** Choices to click, or press 1 to 9. Returns which one. `names` is what a screen reader says when the choice is a picture. */
  choose(list: Kid[], cls = '', names?: string[]): Promise<number> {
    return this.race(
      new Promise<number>(res => {
        let done = false;
        const since = performance.now(),
          take = (i: number) => {
            if (done || (buttons[i] as any)?.disabled) return;
            done = true;
            this.keys = null;
            A.ui('tick');
            res(i);
          };
        const buttons = list.map((x, i) =>
          h(
            'button.opt.topt',
            { type: 'button', 'aria-label': names?.[i], onclick: (e: MouseEvent) => doubleClick(e, since) || take(i) },
            h('span.tnum', { 'aria-hidden': 'true' }, String(i + 1)),
            h('span.tot', x),
          ),
        ) as HTMLElement[];
        this.body.querySelector('.topts')?.remove();
        this.body.appendChild(h('div', { class: 'topts ' + cls, role: 'group', 'aria-label': 'Answers' }, buttons));
        this.keys = e => {
          if (e.repeat) return;
          const k = +e.key;
          if (k >= 1 && k <= list.length) {
            e.preventDefault();
            take(k - 1);
          }
        };
      }),
    );
  }
  /** One button that goes on. Enter presses it. */
  next(label: string): Promise<void> {
    return this.race(
      new Promise<void>(res => {
        const since = performance.now(),
          b = h('button.btn.nx.tnext', { type: 'button', onclick: (e: MouseEvent) => doubleClick(e, since) || res() }, label);
        this.body.appendChild(b);
        setTimeout(() => b.focus({ preventScroll: true }), 40);
      }),
    );
  }
  /** A number typed into the last box of a row. */
  number(box: HTMLInputElement): Promise<number> {
    return this.race(
      new Promise<number>(res => {
        box.form!.addEventListener('submit', e => {
          e.preventDefault();
          const v = parseFloat(box.value.replace(/[^0-9.\-]/g, ''));
          if (Number.isFinite(v)) {
            A.ui('tick');
            res(v);
          } else box.focus();
        });
        box.focus({ preventScroll: true });
      }),
    );
  }
}

/** The area of the brain that lights up behind each part. */
const LIT: Record<string, string> = { face: 'faces', next: 'cerebellum', say: 'cingulate', lights: 'motor', scales: 'prefrontal', seat: 'parietal' };

/** What a part needs to know to be on the screen. */
interface Task {
  /** Two sentences before the first question. */
  how: string;
  /** An easy one to try. `n` is 0 the first time and 1 if that went wrong. Says whether it went right, and what to say about it. */
  warm(s: Screen, n: number): Promise<{ ok: boolean; why: string }>;
  /** One real question. Adds the answer to the run. */
  ask(s: Screen, run: Run): Promise<void>;
}

// ---------- reading faces ----------
/** Feelings that look alike. Any one of the four can be the answer, so the choices don't give it away. */
const ALIKE = [
  'happy amused proud relieved',
  'sad hurt numb embarrassed',
  'angry disgust contempt suspicious',
  'afraid surprised anxious hurt',
  'jealous suspicious angry hurt',
  'proud contempt amused suspicious',
  'anxious afraid sad embarrassed',
  'surprised happy afraid relieved',
  'numb relieved sad contempt',
  'jealous sad anxious disgust',
].map(x => x.split(' '));
const WORD: Record<string, string> = { disgust: 'disgusted', contempt: 'looking down on you' };
const BACKS = ['#1b2834', '#1f2f2c', '#33242a', '#262a3a'],
  LOOK = 420;
/** Only part of the way from a plain face to a feeling. */
function faint(mood: string, strength: number): string {
  const id = `${mood}*${strength.toFixed(2)}`;
  if (!MOOD[id]) {
    const mix: any = {};
    for (const k of KEYS) mix[k] = lerp(MOOD.neutral[k], MOOD[mood][k], strength);
    MOOD[id] = mix;
  }
  return id;
}
async function flashFace(s: Screen, mood: string, strength: number, ms: number, among: string[]): Promise<boolean> {
  const who = { id: pick(COMPANY.filter(x => x !== 'mirela' && x !== 'dot')) },
    back = pick(BACKS),
    plain = portrait(who, S.player, 'neutral', back, LOOK),
    felt = portrait(who, S.player, faint(mood, strength), back, LOOK);
  const img = h('img', { src: plain, alt: 'A face' }) as HTMLImageElement;
  s.put(h('div.tface', img), h('p.tq', 'What was that look?'));
  await s.wait(700);
  img.src = felt;
  await s.wait(ms);
  img.src = plain;
  await s.wait(240);
  const list = shuffle(among);
  return (
    list[
      await s.choose(
        list.map(x => WORD[x] || x),
        'two',
      )
    ] === mood
  );
}
const face: Task = {
  how: 'A face changes for a second, then goes back. Pick what you saw. It gets quicker and harder to spot.',
  async warm(s, n) {
    const mood = ['angry', 'sad'][n],
      ok = await flashFace(s, mood, 1, 1700, ['happy', 'angry', 'sad', 'surprised']);
    return { ok, why: ok ? 'Yes, that was it.' : `That one was ${mood}. Look at the eyebrows and the corners of the mouth.` };
  },
  async ask(s, run) {
    const level = run.level(),
      near = pick(ALIKE),
      mood = pick(near);
    const ok = await flashFace(s, mood, Math.max(0.4, Math.min(1, 1.05 - level * 0.13)), 1700 * 0.66 ** (level - 1), near);
    run.add({ hard: level, guess: run.part.guess, got: ok ? 1 : 0 });
  },
};

// ---------- next number ----------
async function row(s: Screen, shown: number[]): Promise<number> {
  const box = h('input', {
    type: 'text',
    inputmode: 'numeric',
    autocomplete: 'off',
    maxlength: 6,
    'aria-label': 'The next number',
    placeholder: '?',
  }) as HTMLInputElement;
  s.put(
    h('p.tq', 'What comes next?'),
    h(
      'form.trow',
      shown.map(x => h('span', x.toLocaleString('en-US'))),
      box,
      h('button.btn.tgo', { type: 'submit' }, 'Enter'),
    ),
  );
  say(`What comes next? ${shown.join(', ')}`);
  return s.number(box);
}
const next: Task = {
  how: 'Find the rule, and type the number that comes next. They get harder until you start to miss some, and that\u2019s how it\u2019s supposed to work.',
  async warm(s, n) {
    const [shown, right, why] = [
      [[2, 4, 6, 8, 10], 12, 'It goes up by 2 each time, so it\u2019s 12.'],
      [[30, 27, 24, 21, 18], 15, 'It goes down by 3 each time, so it\u2019s 15.'],
    ][n] as [number[], number, string];
    const ok = (await row(s, shown)) === right;
    return { ok, why: ok ? 'Yes. ' + why : why };
  },
  async ask(s, run) {
    const level = run.level(),
      q = numberRow(level),
      v = await row(s, q.shown);
    run.add({ hard: level, guess: 0, got: v === q.next ? 1 : 0 });
  },
};

// ---------- what you'd say ----------
interface Reply {
  t: string;
  s?: number;
  ok?: boolean;
}
interface Written extends Card {
  text: string[];
  q: { q: string; o: Reply[] }[];
}
const PACK = { cues: 'c:', under: 'u:' } as const;
/** Deals a question and remembers that it's been in a test. */
function dealCard(pack: keyof typeof PACK, used: Written[]): Written {
  const asked: Record<string, number> = ((S as any).asked ||= {}),
    key = (x: Written) => PACK[pack] + x.id,
    card = nextCard(
      content.packs[pack] as Written[],
      used,
      x => asked[key(x)],
      x => !!S.cards[key(x)],
    );
  asked[key(card)] = Date.now();
  return card;
}
/** What somebody said stands out from what's going on around it, also when both are in one paragraph. */
const story = (text: string[]) =>
  h(
    'div.tstory',
    text.map(t => {
      const x = nice(t),
        only = /^\u201c[^\u201d]*\u201d$/.test(x);
      return h(only ? 'p.tsaid' : 'p', only ? x : x.split(/(\u201c[^\u201d]*\u201d)/).map(y => (y[0] === '\u201c' ? h('b', y) : y)));
    }),
  );
/** Pick the best reply, then the worst one out of what's left. */
async function bestAndWorst(s: Screen, text: string[], replies: Reply[]): Promise<{ list: Reply[]; best: number; worst: number }> {
  const list = shuffle(replies),
    ask = h('p.tq', 'Which one would go over best?');
  s.put(story(text), ask);
  say(`${text.join(' ')} Which one would go over best?`);
  const best = await s.choose(
    list.map(r => nice(r.t)),
    'one',
  );
  ask.textContent = 'And which one would go over worst?';
  say('And which one would go over worst?');
  const worst = s.choose(
      list.map(r => nice(r.t)),
      'one',
    ),
    taken = s.body.querySelectorAll('.topt')[best] as HTMLButtonElement;
  taken.disabled = true;
  taken.classList.add('tbest');
  taken.append(h('span.tpick', 'Best'));
  return { list, best, worst: await worst };
}
const used: Written[] = [];
const sayIt: Task = {
  how: 'Somebody says something to you. Out of four answers, pick the one that would go over best, and then the one that would go over worst. Sometimes the question is what they really mean.',
  async warm(s) {
    used.length = 0;
    const r = await bestAndWorst(
      s,
      ['Your friend got the job they really wanted.', '\u201cI got it! I start Monday!\u201d'],
      [
        { t: '\u201cNo way! Okay, tell me everything.\u201d', s: 3 },
        { t: '\u201cCool.\u201d', s: 1 },
        { t: '\u201cAre they paying you enough?\u201d', s: 1 },
        { t: '\u201cYou sure you can handle that?\u201d', s: 0 },
      ],
    );
    const ok = r.list[r.best].s === 3 && r.list[r.worst].s === 0;
    return {
      ok,
      why: ok
        ? 'That\u2019s how it works.'
        : 'Asking about it is best, because your friend can\u2019t wait to tell somebody. \u201cYou sure you can handle that?\u201d is the worst one. That\u2019s how it works.',
    };
  },
  async ask(s, run) {
    const pack = run.asked % 6 === 5 ? 'under' : 'cues',
      card = dealCard(pack, used),
      q = card.q[0];
    used.push(card);
    if (pack === 'under') {
      const list = shuffle(q.o);
      s.put(story(card.text), h('p.tq', nice(q.q)));
      say(`${card.text.join(' ')} ${q.q}`);
      const took = await s.choose(
        list.map(r => nice(r.t)),
        'one',
      );
      run.add({ worth: list.map(r => (r.ok ? NEED : 0)), took });
      return;
    }
    const { list, best, worst } = await bestAndWorst(s, card.text, q.o),
      worth = list.map(r => r.s || 0);
    run.add({ worth, took: best }, { worth: worth.filter((_, i) => i !== best), took: worst > best ? worst - 1 : worst, worst: true });
  },
};

// ---------- lights in order ----------
/** Nine blocks, a little out of line, with the number keys where they'd be on a phone. */
const SPOTS = [
  [7, 10],
  [41, 5],
  [75, 13],
  [16, 40],
  [47, 36],
  [79, 45],
  [6, 71],
  [38, 74],
  [70, 78],
];
async function lightsBack(s: Screen, n: number): Promise<boolean> {
  const order = lights(n),
    help = h('p.tq', 'Watch.'),
    blocks = SPOTS.map(([x, y], i) =>
      h(
        'button.blk.tblk',
        { type: 'button', disabled: true, 'aria-label': `Block ${i + 1}`, style: { left: x + '%', top: y + '%' } },
        h('span', String(i + 1)),
      ),
    ) as HTMLButtonElement[];
  s.put(help, h('div.tlights', blocks));
  await s.wait(650);
  for (const i of order) {
    blocks[i].classList.add('on');
    A.beat();
    await s.wait(480);
    blocks[i].classList.remove('on');
    await s.wait(210);
  }
  help.textContent = 'Now you. Same order.';
  blocks.forEach(b => (b.disabled = false));
  const mine: number[] = [];
  await s.race(
    new Promise<void>(res => {
      const tap = (i: number) => {
        if (mine.length >= n || mine[mine.length - 1] === i) return;
        mine.push(i);
        A.ui('tick');
        blocks[i].classList.add('on');
        setTimeout(() => blocks[i].classList.remove('on'), 170);
        if (mine.length === n) res();
      };
      blocks.forEach((b, i) => (b.onclick = () => tap(i)));
      s.onKey(e => {
        const k = +e.key;
        if (!e.repeat && k >= 1 && k <= 9) {
          e.preventDefault();
          tap(k - 1);
        }
      });
    }),
  );
  blocks.forEach(b => (b.disabled = true));
  await s.wait(260);
  return mine.every((x, i) => x === order[i]);
}
const lightsTask: Task = {
  how: 'Blocks light up one after another. When they\u2019re done, tap them in the same order. The rows get longer.',
  async warm(s, n) {
    const ok = await lightsBack(s, 3);
    return {
      ok,
      why: ok ? 'Yes, that was the order.' : n ? 'Not quite, but that\u2019s how it works.' : 'Not quite. The order counts, not just which ones.',
    };
  },
  async ask(s, run) {
    const n = run.level(),
      ok = await lightsBack(s, n);
    run.add({ hard: n, guess: 0, got: ok ? 1 : 0 });
  },
};

// ---------- what balances ----------
/** Four shapes, each with its own color, so they can be told apart either way. Which shape is the heavy one changes every time. */
const SHAPES = [
  ['#ff9b7a', '<path d="M12 3l9.500 17h-19z"/>'],
  ['#8fb8ff', '<rect x="3.500" y="3.500" width="17" height="17" rx="2"/>'],
  ['#d3a6f5', '<path d="M12 1.800l3 6.700 7.200.8-5.400 4.900 1.600 7.100L12 17.600l-6.400 3.700 1.600-7.100L1.800 9.300 9 8.500z"/>'],
  ['#8fe3c4', '<circle cx="12" cy="12" r="8"/>'],
];
const shape = (k: number) => `<svg viewBox="0 0 24 24" fill="${SHAPES[k][0]}" aria-hidden="true">${SHAPES[k][1]}</svg>`;
const NAMES = ['triangle', 'square', 'star', 'ball'],
  spoken = (p: Pan, role: number[]) =>
    p
      .map((n, i) => (n ? `${n} ${NAMES[role[i]]}${n > 1 ? 's' : ''}` : ''))
      .filter(Boolean)
      .join(' and ');
const pile = (p: Pan, role: number[]) => h('span.tpile', { html: p.map((n, i) => shape(role[i]).repeat(n)).join('') });
const scale = (left: Kid, right: Kid, cls = '') =>
  h('div', { class: 'tscale ' + cls }, h('div.tpan', left), h('div.tpan', right), h('i.tbeam'), h('i.tstem'));
async function weigh(s: Screen, level: number, q = balance(level)): Promise<{ ok: boolean; role: number[]; q: ReturnType<typeof balance> }> {
  const role = [...shuffle([0, 1, 2]), 3],
    small = (n: number) => pile([0, 0, 0, n], role);
  s.put(
    h(
      'div.tscales',
      q.clues.map(([a, b]) => scale(pile(a, role), pile(b, role))),
    ),
    h('p.tq', 'So what weighs the same as this?'),
    scale(pile(q.ask, role), h('b.twhat', '?')),
  );
  say(
    `${q.clues.map(([a, b]) => `${spoken(a, role)} weigh the same as ${spoken(b, role)}.`).join(' ')} What weighs the same as ${spoken(q.ask, role)}?`,
  );
  const took = await s.choose(
    q.options.map(small),
    'four piles',
    q.options.map(n => `${n} balls`),
  );
  return { ok: took === q.right, role, q };
}
const scales: Task = {
  how: 'When a scale is level, both sides weigh the same. Use the scales on top to work out what balances the one below.',
  async warm(s, n) {
    const a = 2 + n,
      { ok, role } = await weigh(s, 1, {
        clues: [
          [
            [1, 0, 0, 0],
            [0, 0, 0, a],
          ],
        ],
        ask: [2, 0, 0, 0],
        options: [2 * a - 1, 2 * a, 2 * a + 1, 2 * a - 2],
        right: 1,
        weigh: [a, 0, 0, 1],
      });
    return {
      ok,
      why: `${ok ? 'Yes. ' : ''}One ${NAMES[role[0]]} weighs as much as ${a === 2 ? 'two' : 'three'} balls, so two of them weigh as much as ${a === 2 ? 'four' : 'six'} balls.`,
    };
  },
  async ask(s, run) {
    const level = run.level(),
      { ok } = await weigh(
        s,
        level,
        fresh(
          () => balance(level),
          q => JSON.stringify([q.clues, q.ask]),
        ),
      );
    run.add({ hard: level, guess: run.part.guess, got: ok ? 1 : 0 });
  },
};
/** Not the same puzzle twice in one test. */
const had = new Set<string>();
function fresh<T>(make: () => T, name: (x: T) => string): T {
  let x = make();
  for (let i = 0; i < 12 && had.has(name(x)); i++) x = make();
  had.add(name(x));
  return x;
}

// ---------- from the other side ----------
/** Six things that look the same from every side of the table. */
const THINGS: [string, string][] = [
  ['#ff9b7a', '<circle r="8.500"/>'],
  ['#8fb8ff', '<rect x="-7.800" y="-7.800" width="15.600" height="15.600" rx="2"/>'],
  ['#d3a6f5', '<path d="M0-10.500L3-3.900l7.200.8-5.400 4.900L6.400 9 0 5.300-6.400 9l1.600-7.200-5.400-4.900L-3-3.900z"/>'],
  ['#8fe3c4', '<path d="M-3.200-9.500h6.400v6.300h6.300v6.400H3.200v6.300h-6.400V3.200h-6.300v-6.400h6.300z"/>'],
  ['#f4f7f9', '<circle r="8" fill="none" stroke="#f4f7f9" stroke-width="4.500"/>'],
  ['#ff8fb8', '<path d="M0-10.500L9.500 0 0 10.500-9.500 0z"/>'],
];
/** Somebody at the table, from above: shoulders and a head. */
const person = (turn: number, color: string) =>
  `<g transform="rotate(${-turn * 45}) translate(0 62)" fill="${color}"><path d="M-13 9c0-7 5.500-10.500 13-10.500S13 2 13 9z" opacity=".55"/><circle cy="-2" r="7"/></g>`;
function tableTop(t: Table, people: string, size = 'small'): string {
  const at = (i: number) => (i === 8 ? [0, 0] : [Math.sin((-i * Math.PI) / 4) * -33, Math.cos((i * Math.PI) / 4) * 33]);
  const things = t
    .map((k, i) =>
      k < 0
        ? ''
        : `<g transform="translate(${at(i)
            .map(x => x.toFixed(1))
            .join(' ')})" fill="${THINGS[k][0]}">${THINGS[k][1]}</g>`,
    )
    .join('');
  return `<svg viewBox="${size === 'big' ? '-78 -78 156 156' : '-57 -55 114 132'}" class="ttable ${size}" aria-hidden="true"><circle r="51" fill="#121c26" stroke="rgba(163,203,222,.42)" stroke-width="1.500"/>${things}${people}</svg>`;
}
const YOU = '#ffe08a',
  THEM = '#9fe2ff';
async function sit(s: Screen, level: number, q = seat(level)): Promise<boolean> {
  s.put(
    h('div.tseat', { html: tableTop(q.table, person(0, YOU) + person(q.turn, THEM), 'big') }),
    h('div.tkey', h('span', h('i', { style: { background: YOU } }), 'You'), h('span', h('i', { style: { background: THEM } }), 'Them')),
    h('p.tq', 'Which one is what they see?'),
  );
  say('A round table from above. Which picture is what the other person sees?');
  return (
    (await s.choose(
      q.options.map(t => h('span', { html: tableTop(t, person(0, THEM)) })),
      'four tables',
      q.options.map((_, i) => `Picture ${i + 1}`),
    )) === q.right
  );
}
const seatTask: Task = {
  how: 'This is a table from above. You\u2019re in yellow, at the bottom. Somebody else is in blue. Pick the picture that shows the table from their side.',
  async warm(s, n) {
    const table = (n ? [0, -1, -1, -1, 1, -1, -1, -1, -1] : [3, -1, -1, -1, 2, -1, -1, -1, -1]) as Table,
      other = [table[4], -1, -1, -1, table[0], -1, -1, -1, -1],
      side = [-1, -1, table[0], -1, -1, -1, table[4], -1, -1],
      back = [-1, -1, table[4], -1, -1, -1, table[0], -1, -1];
    const ok = await sit(s, 1, { table, turn: 4, options: [side, other, table, back], right: 1 });
    return {
      ok,
      why: ok
        ? 'Yes. What\u2019s close to you is far away for them.'
        : 'They\u2019re on the other side, so what\u2019s close to you is far away for them. It was number 2.',
    };
  },
  async ask(s, run) {
    const level = run.level(),
      ok = await sit(s, level);
    run.add({ hard: level, guess: run.part.guess, got: ok ? 1 : 0 });
  },
};

const TASK: Record<string, Task> = { face, next, say: sayIt, lights: lightsTask, scales, seat: seatTask };

/**
 * One part from the first word to the last answer. `where` is the small line next to its name ("Part 2 of 6"), `start` is the level the last test
 * ended on. Comes back empty when the player stops.
 */
export async function takePart(part: Part, where: string, start?: number): Promise<PartResult | null> {
  const s = new Screen(part, where),
    task = TASK[part.id],
    run = new Run(part, start);
  had.clear();
  try {
    s.put(h('div.thow', h('h1', part.name), h('p', task.how)));
    say(`${part.name}. ${task.how}`);
    await s.next('Try one');
    s.secs = 0;
    s.lap();
    s.secs = 0;
    for (let n = 0; n < 2; n++) {
      const { ok, why } = await task.warm(s, n);
      s.put(
        h(
          'div.thow',
          h('h1', ok ? 'That\u2019s it' : n ? 'Okay' : 'Not quite'),
          h('p', why),
          ok || n ? h('p.tsoft', 'Now the real ones. It won\u2019t tell you if you got them right, so just keep going.') : null,
        ),
      );
      say(why);
      if (ok || n || part.id === 'say') {
        await s.next('Start');
        break;
      }
      await s.next('Try another one');
    }
    s.lap();
    while (!run.done(s.secs)) {
      await task.ask(s, run);
      s.lap();
    }
    const { v, sd } = run.score;
    return { v, sd, at: run.fit.at, n: run.asked, secs: Math.round(s.secs), t: Date.now() };
  } catch (e) {
    // Something broke. Back to where they came from, with every finished part still there.
    if (!(e instanceof Stopped)) {
      console.error(e);
      toast('That part broke, sorry. The parts you finished are saved.');
    }
    return null;
  } finally {
    s.close();
  }
}
