/** Reading closely, and words worth owning. */
import { add, clear, shuffle } from '../core/dom';
import { content } from '../core/assets';
import { review, S, save } from '../core/state';
import { judge, three, Word } from '../data/words';
import { clamp, Ctx, Drill, h, result } from './core';
import { Deck } from './deck';

const drill = (
  id: string,
  name: string,
  mins: number,
  line: string,
  how: string,
  run: Drill['run'],
  proof?: string,
): Drill => ({ id, name, skill: 'language', kind: 'mind', mins, max: 5, line, how, run, proof });

// ---------- Reading Room ----------
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
  NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
/** The notes say things like "paragraph three explains it" or "the last paragraph". This finds which ones they mean. */
function paragraphs(t: string, n: number): number[] {
  const s = t.toLowerCase(),
    out = new Set<number>();
  for (let i = 1; i <= n; i++)
    if (
      new RegExp(
        `paragraphs? (?:\\w+ and )?(?:${NUM[i]}|${i})\\b|\\b(?:${NTH[i]}) (?:and \\w+ )?paragraphs?|\\b${NTH[i]} and \\w+ paragraphs`,
      ).test(s)
    )
      out.add(i);
  if (/\blast paragraph|\bfinal paragraph/.test(s)) out.add(n);
  if (/\bopening paragraph/.test(s)) out.add(1);
  return [...out];
}
/** Faster than this and nobody has read it. */
const SKIM = 900;
const reading = drill(
  'reading',
  'Reading Room',
  6,
  'Read one page, then answer questions about it.',
  'Read it once, all the way through. It stays there while you answer.',
  async c => {
    await c.intro(h('p', reading.how), h('p.keys1', 'Keys: up and down move the text.'));
    const x = new Deck(c, 'reading', 'r:', 1).next(),
      missed: HTMLElement[] = [];
    c.plan(x.q.length);
    const P = x.text.map((t, i) =>
        h('p', { 'data-p': i + 1 }, h('small.pn', { 'aria-hidden': 'true' }, String(i + 1)), t),
      ) as HTMLElement[],
      page = h('article.passage', { tabindex: 0, 'aria-label': x.title }, h('h2', x.title), P) as HTMLElement,
      side = h('div.rq') as HTMLElement;
    const words = x.text.join(' ').split(/\s+/).length;
    c.put(h('div.read', page, side));
    c.read(`${x.title}. ${x.text.join(' ')}`);
    add(side, [h('p.dhelp', `About ${words} words. Take as long as you like.`)]);
    await c.arrive(page, 620);
    page.focus({ preventScroll: true });
    const t0 = performance.now();
    await c.next('I\u2019ve read it');
    const wpm = Math.round(words / ((performance.now() - t0) / 6e4));
    let all = true;
    for (let i = 0; i < x.q.length; i++) {
      const q = x.q[i],
        o = shuffle(q.o),
        right = o.findIndex(y => y.ok);
      P.forEach(p => p.classList.remove('lit'));
      c.fresh();
      clear(side);
      add(side, [h('p.qq', h('small', `${i + 1} of ${x.q.length}`), q.q)]);
      c.read(q.q);
      c.hard = x.lv;
      c.arriveNow();
      const v = await c.choose(
          o.map(y => y.t),
          { right, into: side },
        ),
        ok = v === right;
      if (!ok) {
        all = false;
        missed.push(h('li', q.q, h('br'), h('b', o[right].t), ' ', q.x));
      }
      c.mark(ok, 0, 0);
      c.reveal(right, v);
      const own = o[v].x && o[v].x !== q.x ? o[v].x : '';
      c.say([h('p', h('b.v', ok ? 'Yes. ' : 'Not quite. '), own || q.x), own ? h('p.more', q.x) : null], ok);
      const lit = paragraphs(q.x, P.length).map(k => P[k - 1]);
      lit.forEach(p => p.classList.add('lit'));
      if (lit[0]) page.scrollTop = Math.max(0, lit[0].offsetTop - page.offsetTop - 30);
      await c.on(ok, 0, true);
    }
    if (!c.test) review('r:' + x.id, all);
    save();
    c.lvl = clamp(c.lvl + (c.acc >= 0.8 ? 0.4 : c.acc < 0.5 ? -0.5 : 0), 1, 5);
    return result(
      c,
      [
        ['Right', `${c.hits} of ${c.n}`],
        ['Pace', wpm < SKIM ? `${wpm} words a minute` : 'a skim'],
      ],
      [
        wpm > 420 && c.acc < 0.8
          ? 'You read it fast and it cost you. Slow down by a third and see.'
          : 'Before you look at the choices, answer the question in your own words.',
        'For each paragraph, ask yourself why it\u2019s there.',
      ],
      { missed },
    );
  },
);

// ---------- Vocabulary ----------
const KIND: Record<string, string> = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' };
/** Days since you last had to know it: from here on you fill it into a sentence, and later you type it yourself. */
const GAP_FROM = 1,
  TYPE_FROM = 6;
/** Four days without a miss and it counts as yours. */
const OWNED = 4;
export const owned = () => Object.keys(S.cards).filter(k => k.startsWith('w:') && S.cards[k].iv >= OWNED).length;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The sentence with the word left out. "a" or "an" in front of it would give it away. */
const gap = (w: Word) =>
  w.ex
    .replace(new RegExp(`\\b${w.w.slice(0, Math.max(4, w.w.length - 3))}\\w*`, 'i'), '\u2009______\u2009')
    .replace(/\ban?(?=\s*\u2009?______)/i, m => (m[0] === 'A' ? 'A(n)' : 'a(n)'));
/** How to ask for a word: what it means, which one fits the gap, or typing it. The longer ago, the harder. */
export type Ask = 0 | 1 | 2;
export const askFor = (w: Word): Ask => {
  const iv = S.cards['w:' + w.w]?.iv ?? 0;
  return iv > TYPE_FROM ? 2 : iv > GAP_FROM ? 1 : 0;
};
/** The word itself, as big as its length allows. */
const big = (w: Word) => h('h2', { style: { '--n': w.w.length } }, w.w);
/** The first time you see a word. */
export function showWord(c: Ctx, w: Word) {
  c.put(h('div.word', h('small', KIND[w.pos]), big(w), h('p.mean', w.mean), h('p.ex', w.ex)));
}
/** Asks for one word and says how it went. */
export async function askWord(c: Ctx, w: Word, k: Ask, all: Word[]): Promise<boolean> {
  let ok: boolean;
  c.hard = w.lv;
  if (k === 2) {
    await c.ask(
      h(
        'div.word',
        h('small', 'Which word means'),
        h('p.mean.big', w.mean),
        h(
          'p.dhelp.first',
          { 'aria-label': `It starts with ${w.w[0]} and has ${w.w.length} letters` },
          w.w[0] + '\u2009\u00b7'.repeat(w.w.length - 1),
        ),
      ),
    );
    c.key = w.w;
    let a = '',
      how: ReturnType<typeof judge>;
    for (;;) {
      a = (
        await c.typed({
          label: `Which word means: ${w.mean}? It starts with ${w.w[0]} and has ${w.w.length} letters.`,
          button: 'Check',
          cls: 'wordin',
          max: 30,
        })
      ).toLowerCase();
      how = judge(a, w, all);
      if (how !== 'also') break;
      c.say(h('p', h('b.v', 'Good word, '), 'but I\u2019m after another one. Try again.'), 'part');
    }
    ok = how !== 'no';
    c.mark(ok, 0.07, 0.2);
    c.board.querySelector('.numform')?.remove();
    c.board.querySelector('.first')!.replaceWith(big(w));
    c.feel(ok, c.board.querySelector('h2'));
    c.say(
      h(
        'p',
        h('b.v', ok ? (how === 'typo' ? `Yes. It\u2019s spelled ${w.w}. ` : 'Yes. ') : `It\u2019s ${w.w}. `),
        w.ex,
      ),
      ok,
    );
  } else {
    const o = shuffle([w, ...three(all, w)]),
      right = o.indexOf(w);
    if (k === 1) await c.ask(h('div.word', h('small', 'Fill the gap'), h('p.ex.big', gap(w))));
    else await c.ask(h('div.word', h('small', 'What does it mean?'), big(w)));
    const v = await c.choose(
      o.map(x => (k === 1 ? h('span.big1', x.w) : x.mean)),
      { cls: k === 1 ? 'two words' : '', right },
    );
    ok = v === right;
    c.mark(ok, 0.07, 0.2);
    c.reveal(right, v);
    if (k === 1) c.board.querySelector('.ex')!.replaceWith(h('p.ex.big', w.ex));
    const other = ok
      ? ''
      : k === 1
        ? ` \u201c${cap(o[v].w)}\u201d means ${o[v].mean}.`
        : ` What you picked is what \u201c${o[v].w}\u201d means.`;
    c.say(
      [
        h('p', h('b.v', ok ? 'Yes. ' : 'Not that one. '), k === 1 ? `${cap(w.w)}: ${w.mean}.` : w.ex),
        other ? h('p.more', other.trim()) : null,
      ],
      ok,
    );
  }
  return ok;
}
const vocab = drill(
  'vocab',
  'Vocabulary',
  4,
  'Good words, brought back right before you\u2019d forget them.',
  'You\u2019ll get new words first, then old ones right before you\u2019d forget them. Later you\u2019ll have to come up with the word yourself.',
  async c => {
    await c.intro(h('p', vocab.how));
    const all = content.packs.vocab as Word[],
      now = Date.now(),
      card = (w: Word) => S.cards['w:' + w.w];
    const due = shuffle(all.filter(w => card(w)?.due <= now))
        .sort((a, b) => card(a).iv - card(b).iv)
        .slice(0, 10),
      fresh = shuffle(all.filter(w => !card(w)))
        .sort((a, b) => Math.abs(a.lv - c.lvl) - Math.abs(b.lv - c.lvl))
        .slice(0, due.length > 7 ? 3 : 5),
      missed: HTMLElement[] = [];
    c.plan(fresh.length * 2 + due.length);
    let seen = 0;
    for (const w of fresh) {
      showWord(c, w);
      c.step(seen++);
      await c.arrive();
      await c.next('Got it');
    }
    c.plan(fresh.length + due.length);
    const asks = shuffle([...fresh.map(w => ({ w, k: 0 as Ask })), ...due.map(w => ({ w, k: askFor(w) }))]);
    for (const { w, k } of asks) {
      const ok = await askWord(c, w, k, all);
      if (!c.test) review('w:' + w.w, ok, k === 2);
      if (!ok) missed.push(h('li', h('b', w.w), ': ', w.mean));
      await c.on(ok, 0, true);
    }
    save();
    return result(
      c,
      [
        ['Right', `${c.hits} of ${c.n}`],
        ['Words you own', String(owned())],
      ],
      [
        'Use one of today\u2019s words in a sentence before you go to bed. Out loud counts.',
        'The ones you miss come back tomorrow.',
      ],
      { missed },
    );
  },
  'Testing yourself and spacing it out were rated the two most useful of ten study methods (Dunlosky 2013).',
);
export const READING: Drill[] = [reading, vocab];
