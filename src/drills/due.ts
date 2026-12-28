/**
 * "Due today": the words, facts and arguments you're about to forget, in one short round. The list for the day starts
 * it (core/plan.ts).
 * It isn't one of the drills on the brain map, and it has no level.
 */
import { content } from '../core/assets';
import { h, shuffle } from '../core/dom';
import { review, S, save } from '../core/state';
import type { Word } from '../data/words';
import { Drill, result } from './core';
import { Card, open } from './deck';
import { askFact, Fact, factKey } from './judgment';
import { ARGUMENT, askCard } from './people';
import { askFor, askWord, owned, showWord } from './reading';

/**
 * The most questions in one round, about two and a half minutes. At 85 percent right, that's what it takes to learn 150
 * words in 90 days.
 */
const MOST = 15;
/** New words a day, if the shaky ones leave room for them. */
const NEW = 4;
/** This many places stay free for words from long ago. */
const OLD = 2;
/** Facts and arguments only come up here when you got them wrong before, and at most this many of each. */
const FACTS = 2,
  ARGUMENTS = 2;
/** Right for this many days in a row, and it isn't shaky anymore. */
const SOLID = 4;
/** Every card starts out at 2.3, and only a mistake makes it less. */
const NEVER_MISSED = 2.25;
const DAY = 864e5;

/** What's in the round right now. */
export function dueNow(now = Date.now()): { words: Word[]; fresh: Word[]; facts: Fact[]; args: Card[] } {
  const card = (k: string) => S.cards[k],
    ready = (k: string) => card(k)?.due <= now;
  const missed = (k: string) => ready(k) && card(k).iv < SOLID && card(k).ease < NEVER_MISSED;
  const soonest = <T>(list: T[], key: (x: T) => string) =>
    list.sort((a, b) => card(key(a)).iv - card(key(b)).iv || card(key(a)).due - card(key(b)).due);
  const word = (w: Word) => 'w:' + w.w,
    argument = (x: Card) => 'a:' + x.id;
  const facts = soonest(
    (open('confidence') as unknown as Fact[]).filter(x => missed(factKey(x))),
    factKey,
  ).slice(0, FACTS);
  const args = soonest(
    open('argument').filter(x => missed(argument(x))),
    argument,
  ).slice(0, ARGUMENTS);

  const all = content.packs.vocab as Word[],
    due = all.filter(w => ready(word(w))),
    late = (w: Word) => (now - card(word(w)).due) / DAY / Math.max(1, card(word(w)).iv);
  const room = MOST - OLD - facts.length - args.length;
  // the shaky ones first, then new ones, and what's left goes to the old ones that have waited the longest for their
  // age
  const shaky = soonest(
      due.filter(w => card(word(w)).iv < SOLID),
      word,
    ).slice(0, room),
    level = Math.max(S.drills.vocab?.lvl ?? 1, S.drills.due?.lvl ?? 1);
  const fresh = shuffle(all.filter(w => !card(word(w))))
    .sort((a, b) => Math.abs(a.lv - level) - Math.abs(b.lv - level))
    .slice(0, Math.min(NEW, room - shaky.length));
  const old = due
    .filter(w => card(word(w)).iv >= SOLID)
    .sort((a, b) => late(b) - late(a))
    .slice(0, room + OLD - shaky.length - fresh.length);
  return { words: [...shaky, ...old], fresh, facts, args };
}

export const due: Drill = {
  id: 'due',
  home: 'vocab',
  flat: true,
  name: 'Due Today',
  skill: 'language',
  kind: 'mind',
  mins: 3,
  max: 5,
  line: 'Words, facts and arguments, right before you\u2019d forget them.',
  how: 'A quick mix of what\u2019s about to slip away, and a few new words. What you miss comes back tomorrow.',
  async run(c) {
    await c.intro(h('p', due.how));
    const { words, fresh, facts, args } = dueNow(),
      all = content.packs.vocab as Word[],
      missed: HTMLElement[] = [],
      n = words.length + fresh.length + facts.length + args.length;
    if (!n)
      return result(
        c,
        [['Words you own', String(owned())]],
        ['Nothing to do here today. It\u2019s all still in your head.'],
        { acc: 0.8, head: 'Nothing is due today.' },
      );

    c.plan(fresh.length + n);
    let met = 0;
    for (const w of fresh) {
      showWord(c, w);
      c.step(met++);
      await c.arrive();
      await c.next('Got it');
    }
    const askW = (w: Word) => async () => {
      const k = askFor(w),
        ok = await askWord(c, w, k, all);
      review('w:' + w.w, ok, k === 2);
      if (!ok) missed.push(h('li', h('b', w.w), ': ', w.mean));
      return ok;
    };
    const askF = (x: Fact) => async () => {
      const ok = await askFact(c, x);
      review(factKey(x), ok);
      if (!ok) missed.push(h('li', x.s, h('br'), h('b', x.t ? 'True. ' : 'False. '), x.ex));
      return ok;
    };
    const askA = (x: Card) => async () => {
      const { how, right } = await askCard(c, x, x.q[0], ARGUMENT),
        ok = how === 'ok';
      review('a:' + x.id, ok);
      if (!ok)
        missed.push(h('li', h('i', x.text[x.text.length - 1].slice(0, 150)), h('br'), h('b', right), ' ', x.q[0].x));
      return ok;
    };
    // new words come up last, so there's something in between
    c.plan(n);
    for (const ask of [
      ...shuffle([...words.map(askW), ...facts.map(askF), ...args.map(askA)]),
      ...shuffle(fresh.map(askW)),
    ])
      await c.on(await ask(), 0, true);
    save();
    return result(
      c,
      [
        ['Right', `${c.hits} of ${n}`],
        ['Words you own', String(owned())],
      ],
      [
        'Use one of today\u2019s words before you go to bed. Out loud counts.',
        'It feels hard because you\u2019re about to forget it. That\u2019s the best time to be asked.',
      ],
      { missed },
    );
  },
};
