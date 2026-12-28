/** The drills about people: something happens or somebody says something, and you pick what it is or what you'd say. */
import { add, clamp, clear, h, Kid, nice, shuffle } from '../core/dom';
import { flagText, MOVE_NAME, moveProbs } from '../core/reader';
import { review, save, SKILL } from '../core/state';
import { bump } from '../data/pins';
import { Ctx, Drill, hush, Mark, mean, Out, result } from './core';
import { Answer, best, Card, Deck, Question, worth } from './deck';

const drill = (
  id: string,
  name: string,
  skill: string,
  line: string,
  how: string,
  run: Drill['run'],
  proof?: string,
): Drill => ({ id, name, skill, kind: 'heart', mins: 4, max: 5, line, how, run, proof });

/** What you hear back: the note about the answer you picked, then what there is to say about the question itself. */
export function notes(a: Answer, q: Question, how: Mark, label?: string): Kid[] {
  const say = { ok: label || 'Yes.', part: 'That\u2019s okay.', no: 'Not the best one.' }[how];
  const own = a.x && a.x !== q.x ? a.x : '';
  return own ? [h('p', h('b.v', say), ' ', own), q.x ? h('p.more', q.x) : null] : [h('p', h('b.v', say), ' ', q.x)];
}
export interface Look {
  /** Builds what's on the screen for a card. */ scene(x: Card, q: Question): Kid;
  /** Changes it once you've answered. */ after?(el: HTMLElement, a: Answer, how: Mark, x: Card): void;
  cls?: string;
  up?: number;
  /** An extra step between the question and the answers. Returns what the player typed. */ first?(
    el: HTMLElement,
    i: number,
  ): Promise<void>;
  label?: (x: Card) => string;
  wide?: boolean;
}

/** Asks one question about a card. Says how good the answer was, from 0 to 1. */
export async function askCard(
  c: Ctx,
  x: Card,
  q: Question,
  look: Look,
  i = 0,
): Promise<{ val: number; how: Mark; right: string }> {
  const up = look.up ?? 0.16,
    el = h('div.cardq', look.scene(x, q)) as HTMLElement;
  c.hard = x.lv;
  await c.ask(el);
  if (look.first) await look.first(el, i);
  const o = shuffle(q.o),
    b = best(o),
    v = await c.choose(
      o.map(y => (look.cls?.includes('words') ? h('span.big1', y.t) : y.t)),
      { cls: look.cls, right: b },
    ),
    a = o[v],
    val = worth(a),
    how: Mark = val > 0.9 ? 'ok' : val > 0.6 ? 'part' : 'no';
  c.mark(val, up, up * 2.4);
  look.after?.(el, a, how, x);
  c.reveal(how === 'ok' ? v : b, v, how);
  c.say(notes(a, q, how, look.label?.(x)), how);
  return { val, how, right: o[b].t };
}
/** Runs a round of questions with one look. */
async function round(
  c: Ctx,
  name: string,
  pre: string,
  n: number,
  look: Look,
): Promise<{ missed: HTMLElement[]; by: Record<string, number[]> }> {
  const deck = new Deck(c, name, pre, n),
    missed: HTMLElement[] = [],
    by: Record<string, number[]> = {};
  // some cards have two questions, so the track grows as they turn up
  let left = n,
    total = n;
  c.plan(total);
  let i = 0;
  while (left-- > 0) {
    const x = deck.next();
    let fine = true;
    if (x.q.length > 1) c.grow((total += x.q.length - 1));
    for (const q of x.q) {
      const { val, how, right } = await askCard(c, x, q, look, i++);
      (by[x.tag] ||= []).push(val);
      if (val <= 0.6) fine = false;
      if (how !== 'ok')
        missed.push(h('li', h('i', x.text[x.text.length - 1].slice(0, 150)), h('br'), h('b', right), ' ', q.x));
      await c.on(how === 'ok', 0, true);
    }
    if (!c.test) review(pre + x.id, fine);
  }
  save();
  return { missed: missed.slice(0, 5), by };
}
const plain = (x: Card, q: Question): Kid => [x.text.map(t => h('p.ctx', t)), h('p.qq', q.q)];

// ---------- two signals, yours and theirs, like the ones in the simulations ----------
const WAVE = 46;
function wave(off: number, amp: number) {
  let d = '';
  for (let i = 0; i <= 120; i++) {
    const x = (i / 120) * 760,
      env = Math.sin((i / 120) * Math.PI) ** 0.7;
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${(WAVE / 2 + Math.sin(i * 0.31 + off) * amp * env + Math.sin(i * 0.13 + off * 1.7) * amp * 0.45 * env).toFixed(1)}`;
  }
  return d;
}
/** Theirs moves when they talk. Yours is flat until you answer, and then it lines up with theirs, or it doesn't. */
export function signals(): HTMLElement {
  const e = h('div', { class: 'sig', 'aria-hidden': 'true' }) as HTMLElement;
  e.innerHTML = `<svg class="wave1" viewBox="0 0 760 ${WAVE}" preserveAspectRatio="none"><path class="them" stroke="#9fe2ff" d="${wave(0, 13)}"/><path class="you" stroke="#ffe08a" opacity=".45" d="M0 ${WAVE / 2}H760"/></svg>`;
  return e;
}
export function meet(root: HTMLElement, val: number) {
  const y = root.querySelector('.sig .you');
  if (!y) return;
  y.setAttribute('opacity', '1');
  y.setAttribute('d', wave((1 - val) * 2.4, 13 - (1 - val) * 5));
}

// ---------- Quick Cues ----------
const said = (t: string) => /^["\u201c]/.test(t);
const speech = (t: string) => h('p', { class: 'speech' + (t.length > 90 ? ' long' : '') }, t);
const cues = drill(
  'cues',
  'Quick Cues',
  'empathy',
  'Somebody says something to you. What do you say back?',
  'Pick what you\u2019d say. Sometimes you\u2019ll have to come up with your own first.',
  async c => {
    await c.intro(
      h('p', cues.how),
      h(
        'p.keys1',
        'Two lines run under what they say. Theirs is blue. Yours is yellow, and it lines up when you get it right.',
      ),
    );
    const r = await round(c, 'cues', 'c:', 9, {
      scene: (x, q) => [
        x.text.filter(t => !said(t)).map(t => h('p.sit', t)),
        x.text.filter(said).map(speech),
        signals(),
        h('p.qq', q.q),
      ],
      after: (el, a) => meet(el, worth(a)),
      async first(el, i) {
        if (i % 3 !== 2 || c.test) return;
        const t = await c.typed({
          label: 'What would you say?',
          hint: 'Say it yourself first',
          cls: 'mine1',
          button: 'Say it',
          max: 200,
          own: true,
          ok: x => x.length > 1,
        });
        c.board.querySelector('.numform')?.remove();
        bump('typed');
        const flags = flagText(t),
          move = Object.entries(moveProbs(t)).sort((a, b) => b[1] - a[1])[0];
        el.querySelector('.qq')!.remove();
        add(el, [
          h(
            'div.yours',
            h('p', '\u201c' + t + '\u201d'),
            h(
              'small',
              'Sounds like ',
              h('b', MOVE_NAME[move[0]] || move[0]),
              '. ',
              flags.map(f => [h('mark', { class: f.k }, f.t), ' ', f.m, ' ']),
            ),
          ),
          h('p.qq', 'Now, which one of these would go over best?'),
        ]);
      },
    });
    const soft = Object.entries(r.by).sort((a, b) => mean(a[1]) - mean(b[1]))[0];
    return result(
      c,
      [
        ['Landed', Math.round(c.acc * 100) + '%'],
        ['Softest spot', soft && SKILL[soft[0]] ? SKILL[soft[0]].name : ''],
      ],
      [
        'The best answer is usually shorter than the one in your head.',
        'If you\u2019re not sure, ask one question and then stop talking.',
      ],
      { missed: r.missed },
    );
  },
);

// ---------- Exact Word ----------
const exact = drill(
  'exact',
  'Exact Word',
  'notice',
  '\u201cUpset\u201d could mean a lot of things. Which one is it?',
  'Read what somebody does and pick the word that fits best. The four words are close on purpose.',
  async c => {
    await c.intro(h('p', exact.how));
    const r = await round(c, 'exact', 'e:', 8, { cls: 'two words', scene: plain });
    return result(
      c,
      [['Exact', `${Math.round(c.hits)} of 8`]],
      [
        'Tonight, name one feeling you had today in a word you don\u2019t usually use.',
        'When you\u2019re about to say "upset" or "stressed," see if you can find a word that\u2019s more exact.',
      ],
      { missed: r.missed },
    );
  },
  'In a brain-scan study, finding the word for the feeling on a face calmed the brain\u2019s alarm a little (Lieberman 2007).',
);

// ---------- What They Really Mean ----------
const under = drill(
  'under',
  'What They Really Mean',
  'empathy',
  'It\u2019s usually not about the dishwasher.',
  'Somebody snaps, or complains, or gets quiet. What\u2019s it probably about?',
  async c => {
    await c.intro(h('p', under.how));
    const r = await round(c, 'under', 'u:', 8, {
      scene: (x, q) => [x.text.map(t => h('p.ctx', t)), h('p.qq', q.q), h('div.surface', { 'aria-hidden': 'true' })],
    });
    return result(
      c,
      [['Heard', `${Math.round(c.hits)} of 8`]],
      [
        'Next time someone complains, answer the need first and the complaint second.',
        'You\u2019ll be wrong sometimes. "Is it that, or is it something else?" fixes it.',
      ],
      { missed: r.missed },
    );
  },
);

// ---------- Who Knows What ----------
const TINT = ['#9fe2ff', '#ffe08a', '#f0a184', '#a5e3b4', '#d3b8ff', '#ffb3c7'];
/** Words that start with a big letter and aren't somebody. */
const NOT_NAMES = new Set(
  `The A An In On At He She They It His Her When Then But And So If What Where Who Why How That This There Nobody
  Everybody Monday Tuesday Wednesday Thursday Friday Saturday Sunday Room Christmas Mr Mrs Ms Dr For While After
  Before As I You We My Your Thank Thanks Yes No Not Oh Well Okay Every English Spanish French Polish Italian
  German Russian Chinese Japanese Korean Arabic Hindi Portuguese Greek January February March April May June July
  August September October November December Canada America Good Great Maybe Please Sorry Let Can Did Does Are Was
  Would Could Should All Some Two Three Now Here Just Someone Everyone Somebody Something Nothing`.split(/\s+/),
);
/** Every person in the story gets a color of their own, so you can keep track of who's who. */
function people(x: Card, q: Question): Kid {
  const all = [...x.text, q.q].join(' '),
    count: Record<string, number> = {};
  // "Don" is somebody, "Don't" isn't
  for (const m of all.matchAll(/\b([A-Z][a-z]{2,})\b(?!['\u2019]t\b)/g))
    if (!NOT_NAMES.has(m[1])) count[m[1]] = (count[m[1]] || 0) + 1;
  // somebody who matters comes up twice. And if there's a "paper" in the story, then "Paper" isn't a name
  const names = Object.keys(count)
    .filter(n => count[n] > 1 && !new RegExp(`\\b${n.toLowerCase()}\\b`).test(all))
    .slice(0, TINT.length);
  if (!names.length) return plain(x, q);
  const re = new RegExp(`\\b(${names.join('|')})\\b(?!['\u2019]t\\b)`, 'g');
  // the quote marks first: a piece that starts with 's would get the wrong one
  const paint = (t: string) =>
    nice(t)
      .split(re)
      .map(s => (names.includes(s) ? h('span.who1', { style: { color: TINT[names.indexOf(s)] } }, s) : s));
  return [x.text.map(t => h('p.ctx', paint(t))), h('p.qq', q.q)];
}
const minds = drill(
  'minds',
  'Who Knows What',
  'perspective',
  'Keep track of who knows what.',
  'Short stories about who knows what. Answer the way that person would, going by what they know, not what you know.',
  async c => {
    await c.intro(h('p', minds.how));
    const r = await round(c, 'minds', 'm:', 5, { scene: people });
    return result(
      c,
      [['Right', `${Math.round(c.hits)} of ${c.n}`]],
      [
        'List what each person saw and heard. What they believe comes from that, not from what\u2019s true.',
        'In real life you can\u2019t work it out from here. You\u2019d have to ask.',
      ],
      { missed: r.missed },
    );
  },
);

// ---------- Say It Better ----------
/** "You're about to say: ..." is a draft you haven't sent yet. */
const split = (x: Card, re: RegExp): [string, string, string] | null => {
  const t = x.text.join(' '),
    m = t.match(re);
  return m ? [t.slice(0, m.index).trim(), m[1].trim(), m[2]] : null;
};
const ABOUT = /([^.?!"\u201d]*about to[^"\u201c]*):\s*(["\u201c].*["\u201d])\s*$/i;
const better = drill(
  'better',
  'Say It Better',
  'candor',
  'You\u2019re about to say it wrong. Fix it.',
  'Here\u2019s what you\u2019re about to say. Pick a better way to say it: honest, but not something you\u2019ll regret.',
  async c => {
    await c.intro(h('p', better.how));
    const r = await round(c, 'better', 'b:', 7, {
      scene: (x, q) => {
        const p = split(x, ABOUT);
        return p
          ? [h('p.sit', p[0]), h('div.draft', h('small.tag1', p[1]), h('p.was0', p[2])), h('p.qq', q.q)]
          : plain(x, q);
      },
      after(el, a, how) {
        const d = el.querySelector('.draft');
        if (!d || how === 'no') return;
        d.querySelector('.was0')!.className = 'was';
        d.appendChild(h('p.new', hush('Instead: '), a.t));
      },
    });
    return result(
      c,
      [['Landed', Math.round(c.acc * 100) + '%']],
      [
        'Say what happened, what it caused, and what you want. In that order, in under thirty words.',
        'If your version could be about anyone, it\u2019s too vague.',
      ],
      { missed: r.missed },
    );
  },
);

// ---------- Reframe ----------
const THINK = /([^.?!"\u201d]*thinking):?\s*(["\u201c].*["\u201d])\s*$/i;
const reframe = drill(
  'reframe',
  'Reframe',
  'calm',
  'Same thing happened. Think about it differently.',
  'Something happens and you think the worst. Pick the way of looking at it that\u2019s true and also helps. Pretending everything\u2019s great doesn\u2019t count.',
  async c => {
    await c.intro(h('p', reframe.how));
    const r = await round(c, 'reframe', 'f:', 7, {
      scene: (x, q) => {
        const p = split(x, THINK);
        return p ? [h('p.sit', p[0]), h('div.hot', h('small.tag1', p[1]), h('p', p[2])), h('p.qq', q.q)] : plain(x, q);
      },
      after(el, a, how) {
        const t = el.querySelector('.hot');
        if (!t || how === 'no') return;
        t.classList.add('cool');
        const p = t.querySelector('p')!;
        clear(p);
        add(p, [a.t]);
      },
    });
    return result(
      c,
      [['Useful', Math.round(c.acc * 100) + '%']],
      [
        'Ask yourself what an honest friend would say.',
        'Talk to yourself as "you". It gives you about half a step of distance, and that\u2019s enough.',
      ],
      { missed: r.missed },
    );
  },
);

// ---------- Argument Doctor ----------
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const ARGUMENT: Look = {
  scene: (x, q) => {
    const m = x.text.join(' ').match(/^([^"\u201c]*[:,])?\s*(["\u201c].*["\u201d])\s*$/);
    return m ? [m[1] ? h('p.sit', m[1]) : null, h('p', { class: 'speech long' }, m[2]), h('p.qq', q.q)] : plain(x, q);
  },
  label: x => `Yes. ${cap(x.tag)}.`,
};
const argument: Drill = {
  ...drill(
    'argument',
    'Argument Doctor',
    'language',
    'Something\u2019s wrong with this argument. What is it?',
    'These are the kinds of arguments people really make. Find where it falls apart.',
    async c => {
      await c.intro(h('p', argument.how));
      const r = await round(c, 'argument', 'a:', 6, ARGUMENT);
      return result(
        c,
        [['Found', `${Math.round(c.hits)} of ${c.n}`]],
        [
          'Ask what would have to be true for this to work. That\u2019s usually the hole.',
          'Try it on something you agree with today. That\u2019s the hard version.',
        ],
        { missed: r.missed },
      );
    },
  ),
  kind: 'mind',
};

export const PEOPLE: Drill[] = [cues, exact, under, minds, better, reframe, argument];
void clamp;
export type { Out };
