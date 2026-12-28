/** Judgment: which machine pays, how sure you really are, and one useful idea at a time. */
import * as A from '../core/audio';
import { add, plural, shuffle } from '../core/dom';
import { daysFromNow, review, S, save } from '../core/state';
import { bump } from '../data/pins';
import { clamp, Ctx, Drill, h, mean, result } from './core';
import { Deck, open } from './deck';

const drill = (
  id: string,
  name: string,
  mins: number,
  max: number,
  line: string,
  how: string,
  run: Drill['run'],
  proof?: string,
): Drill => ({ id, name, skill: 'judgment', kind: 'mind', mins, max, line, how, run, proof });

// ---------- Four Machines ----------
const TRIES = 40,
  LAB = ['A', 'B', 'C', 'D'];
const bandit = drill(
  'bandit',
  'Four Machines',
  3,
  8,
  'One of them pays better. It might not last.',
  'Each machine pays out some of the time. You get forty tries. Find the good one, and check on the others once in a while, because they change.',
  async c => {
    await c.intro(
      h('p', bandit.how),
      h('p.keys1', 'Every try leaves a light: filled when it paid, empty when it didn\u2019t. The newest is on top.'),
    );
    const k = c.lvl > 4 ? 4 : 3,
      p = shuffle([0.72, 0.45, 0.32, 0.2].slice(0, k)),
      drift = 0.012 + c.lvl * 0.009,
      past: boolean[][] = p.map(() => []),
      at = c.lvl;
    let paid = 0,
      best = 0,
      right = 0;
    const info = h('p.dhelp', { 'aria-live': 'off' }),
      row = h(
        'div.wins',
        { 'data-ready': '' },
        p.map((_, i) =>
          h('button.win', { type: 'button', 'data-i': i }, h('span.coins'), h('b', LAB[i]), h('span.rec', 'not tried')),
        ),
      ) as HTMLElement,
      W = [...row.querySelectorAll<HTMLElement>('.win')];
    c.plan(TRIES);
    await c.ask(info, row);
    for (let t = 0; t < TRIES; t++) {
      info.textContent = `${plural(TRIES - t, 'try', 'tries')} left. ${paid} paid.`;
      const i = await c.race(
        new Promise<number>(r => {
          W.forEach((b, j) => (b.onclick = () => r(j)));
          c.keysFor(
            () => W,
            e => {
              const q = '1234'.indexOf(e.key),
                l = 'abcd'.indexOf(e.key.toLowerCase());
              if (e.repeat) return;
              if (q >= 0 && q < k) r(q);
              else if (l >= 0 && l < k) r(l);
            },
          );
        }),
      );
      c.onKey(null);
      W.forEach(b => (b.onclick = null));
      const top = Math.max(...p),
        good = p[i] >= top - 0.03,
        won = Math.random() < p[i];
      best += top;
      if (good) right++;
      past[i].push(won);
      if (won) paid++;
      A.ui(won ? 'good' : 'tick');
      c.items.push({ lvl: at, ok: good ? 1 : 0, ms: Math.round(c.since) });
      c.step(t + 1);
      W.forEach((b, j) => b.classList.toggle('last', j === i));
      const L = past[i];
      W[i].querySelector('.coins')!.prepend(h('i', { class: won ? 'on' : '' }));
      W[i].querySelector('.rec')!.textContent = `${L.filter(Boolean).length} of ${L.length} paid`;
      W[i].classList.toggle('pay', won);
      W[i].classList.toggle('dud', !won);
      W.forEach((b, j) => {
        if (j !== i) b.classList.remove('pay', 'dud');
      });
      W[i].setAttribute(
        'aria-label',
        `${LAB[i]}: ${won ? 'paid' : 'nothing'}. ${W[i].querySelector('.rec')!.textContent}`,
      );
      for (let j = 0; j < k; j++) p[j] = clamp(p[j] + (Math.random() - 0.5) * drift * 4, 0.08, 0.88);
      await c.wait(240);
      c.arriveNow();
    }
    const acc = clamp(right / TRIES + 0.12);
    c.lvl = clamp(c.lvl + (acc > 0.72 ? 0.7 : acc < 0.45 ? -0.7 : 0.1), 1, 8);
    info.textContent = '';
    c.feel(acc > 0.6, row);
    W.forEach((b, j) => {
      (b as HTMLButtonElement).disabled = true;
      b.classList.remove('pay', 'dud', 'last');
      b.querySelector('.rec')!.textContent = `now pays ${Math.round(p[j] * 100)}%`;
    });
    c.say(
      h(
        'p',
        h('b.v', `${paid} paid. `),
        `Picking the best machine every time would have paid about ${Math.round(best)}. You were on the best one ${right} times out of ${TRIES}.`,
      ),
    );
    await c.next('Done');
    return result(
      c,
      [
        ['Paid', String(paid)],
        ['On the best one', `${right} of ${TRIES}`],
      ],
      [
        'Explore early, when what you learn is worth most. Then commit.',
        'Check back now and then. "It used to be the best" is how people stay in the wrong job.',
      ],
      { acc },
    );
  },
);

// ---------- Confidence ----------
export interface Fact {
  t: boolean;
  lv: number;
  s: string;
  ex: string;
  test?: boolean;
}
/** Where a fact is in the save. */
export const factKey = (x: Fact) => 'q:' + x.s.slice(0, 40);
/** A fact that came back. This time it's only about whether it's true. */
export async function askFact(c: Ctx, x: Fact): Promise<boolean> {
  c.hard = x.lv;
  await c.ask(h('div.cardq.fact', h('small.tag1', 'You got this one wrong before'), h('p.state', x.s)));
  const v = await c.choose(['True', 'False'], { cls: 'two', right: x.t ? 0 : 1, keys: ['t', 'f'] }),
    ok = (v === 0) === x.t;
  c.mark(ok, 0, 0);
  c.reveal(x.t ? 0 : 1, v);
  c.say(h('p', h('b.v', `${ok ? 'Right' : 'Wrong'}. It\u2019s ${x.t ? 'true' : 'false'}. `), x.ex), ok);
  return ok;
}
const SURE = [50, 60, 70, 80, 90, 99],
  SAYS = ['Coin flip', '60%', '70%', '80%', '90%', 'Certain'];
/** Being this sure and wrong means the fact comes back, a day later at the earliest. */
const MISSED_AT = 3;
/** How often you were right each time you said a number, next to how often you should have been. */
function calibration(cal: number[][]): HTMLElement {
  return h(
    'div.cbars',
    {
      role: 'img',
      'aria-label': cal
        .map((q, i) =>
          q[0]
            ? `When you say ${SURE[i]}, you\u2019re right ${Math.round((100 * q[1]) / q[0])} percent of the time.`
            : '',
        )
        .filter(Boolean)
        .join(' '),
    },
    cal.map((q, i) =>
      h(
        'div',
        { title: `${q[1]} of ${q[0]}` },
        h('span.t', { style: { height: SURE[i] + '%' } }),
        h('span.v', { style: { height: (q[0] ? (100 * q[1]) / q[0] : 0) + '%' } }),
        h('small', String(SURE[i])),
      ),
    ),
  ) as HTMLElement;
}
const confidence = drill(
  'confidence',
  'Confidence',
  3,
  5,
  'How sure are you, really?',
  'True or false, then how sure you are. If you\u2019re 90% sure and wrong, it costs you a lot. If you\u2019re 60% sure and wrong, it only costs a little.',
  async c => {
    await c.intro(
      h('p', confidence.how),
      h('p.keys1', 'Being right isn\u2019t the point. The point is that your 80% means 80%.'),
    );
    const N = 10,
      X = S as any,
      seen: Record<string, number> = (X.cq ||= {}),
      key = (x: Fact) => x.s.slice(0, 40),
      card = factKey;
    const all = open('confidence') as unknown as Fact[],
      now = Date.now();
    c.plan(N);
    // sure, and wrong: those come back first
    const back = all
      .filter(x => S.cards[card(x)]?.due <= now)
      .sort((a, b) => S.cards[card(a)].due - S.cards[card(b)].due)
      .slice(0, 3);
    let fresh = all.filter(x => !seen[key(x)] && !back.includes(x));
    if (fresh.length < N) {
      X.cq = {};
      for (const x of back) X.cq[key(x)] = 1;
      fresh = all.filter(x => !back.includes(x));
    }
    const old = shuffle([...Array(N).keys()]).slice(0, back.length),
      used = new Set<Fact>();
    const cal: number[][] = (X.cal ||= Array.from({ length: 6 }, () => [0, 0])),
      off: number[] = [],
      missed: HTMLElement[] = [];
    for (let i = 0; i < N; i++) {
      const x = old.includes(i)
        ? back.shift()!
        : shuffle(fresh.filter(y => !used.has(y))).sort((a, b) => Math.abs(a.lv - c.lvl) - Math.abs(b.lv - c.lvl))[0];
      used.add(x);
      X.cq[key(x)] = 1;
      const box = h('div.cardq.fact', h('p.state', x.s)) as HTMLElement;
      c.hard = x.lv;
      await c.ask(box);
      const v = await c.choose(['True', 'False'], { cls: 'two', right: x.t ? 0 : 1, keys: ['t', 'f'] }),
        took = c.since;
      c.board.querySelector('.opts')?.remove();
      add(box, [h('p.qq', `You say ${v ? 'false' : 'true'}. How sure are you?`)]);
      c.read(`${x.s} You say ${v ? 'false' : 'true'}. How sure are you?`);
      const k = await c.choose(
          SAYS.map((t, j) => [h('i.lvl', { style: { '--n': j + 1 }, 'aria-hidden': 'true' }), h('span', t)]),
          { cls: 'six sure', names: SAYS },
        ),
        ok = (v === 0) === x.t,
        p = SURE[k] / 100;
      cal[k][0]++;
      if (ok) cal[k][1]++;
      off.push((p - (ok ? 1 : 0)) ** 2);
      c.arriveNow();
      c.hard = x.lv;
      c.mark(ok, 0, 0);
      c.items[c.items.length - 1].ms = Math.round(took);
      if (!ok && k >= MISSED_AT) {
        review(card(x), false);
        S.cards[card(x)].due = daysFromNow(1);
        missed.push(h('li', x.s, h('br'), h('b', x.t ? 'True. ' : 'False. '), x.ex));
      } else if (S.cards[card(x)]) review(card(x), ok);
      c.board.querySelectorAll<HTMLButtonElement>('.opt').forEach((b, j) => {
        b.disabled = true;
        if (j !== k) b.classList.add('rest');
      });
      const [n, r] = cal[k];
      c.feel(ok, box);
      const cost = !ok && k >= MISSED_AT ? ' That one comes back.' : '';
      c.say(
        [
          h('p', h('b.v', `${ok ? 'Right' : 'Wrong'}. It\u2019s ${x.t ? 'true' : 'false'}. `), x.ex),
          n >= 5
            ? h(
                'p.more',
                `When you say ${k === 5 ? '\u201ccertain\u201d' : k === 0 ? '\u201ccoin flip\u201d' : SURE[k] + '%'}, you\u2019re right ${Math.round((100 * r) / n)}% of the time.${cost}`,
              )
            : cost
              ? h('p.more', cost.trim())
              : null,
        ],
        ok,
      );
      await c.on(ok, 0, true);
    }
    const b = mean(off),
      tot = cal.reduce((a, q) => a + q[0], 0),
      gap = tot ? cal.reduce((a, q, i) => a + (q[0] ? Math.abs(q[1] / q[0] - SURE[i] / 100) * q[0] : 0), 0) / tot : 1;
    if (tot >= 60 && gap < 0.09) bump('calib');
    const over = cal.reduce((a, q, i) => a + (q[0] * SURE[i]) / 100 - q[1], 0) / Math.max(1, tot);
    save();
    c.lvl = clamp(c.lvl + (c.acc > 0.75 ? 0.3 : -0.2), 1, 5);
    return result(
      c,
      [
        ['Right', `${c.hits} of ${N}`],
        ['You lean', Math.abs(over) < 0.04 ? 'balanced' : over > 0 ? 'too sure' : 'too modest'],
      ],
      [
        over > 0.04
          ? 'You\u2019re surer than you should be. Before you say 90, ask how you\u2019d find out you were wrong.'
          : over < -0.04
            ? 'You know more than you admit. Try saying the bigger number.'
            : 'Your numbers mean what they say. Not many people can do that.',
        'Use it out loud: "I\u2019m about 70% on that" is a very useful sentence at work.',
      ],
      {
        acc: clamp(1.15 - b * 2.3),
        missed,
        show: h(
          'div.calib',
          h(
            'p.dhelp',
            `Over all ${tot} answers: when you say a number, how often are you right? The dashed line is where you should be.`,
          ),
          calibration(cal),
        ),
      },
    );
  },
);

// ---------- Thinking Tools ----------
/** The first time, a lesson asks this many questions. The ones after that are for when it comes back. */
const FIRST = 3;
const tools = drill(
  'tools',
  'Thinking Tools',
  4,
  5,
  'Learn one useful idea, then use it.',
  'You get a short lesson, then a couple of questions about something totally different.',
  async c => {
    await c.intro(h('p', tools.how));
    const all = open('tools'),
      x = new Deck(c, 'tools', 't:', 1).next(),
      again = !!S.cards['t:' + x.id],
      more = x.q.slice(FIRST),
      ask = again && more.length >= 2 ? more : again ? shuffle(x.q) : x.q.slice(0, FIRST),
      missed: HTMLElement[] = [];
    c.plan(ask.length);
    const have = () =>
        h(
          'div.kit1',
          {
            role: 'img',
            'aria-label': `You have ${all.filter(y => S.cards['t:' + y.id]).length} of ${all.length} tools.`,
          },
          all.map(y => h('i', { class: y === x ? 'now' : S.cards['t:' + y.id] ? 'on' : '' })),
        ),
      page = () =>
        h(
          'article.lesson',
          { tabindex: 0 },
          h('h2', x.title),
          x.text.map(t => h('p', t)),
        );
    if (!(again && more.length >= 2)) {
      c.put(page(), have());
      await c.arrive();
      await c.next('Try it');
    }
    let all1 = true;
    for (const q of ask) {
      const o = shuffle(q.o),
        right = o.findIndex(y => y.ok),
        recall = h(
          'button.link.reread',
          {
            type: 'button',
            onclick: () => {
              const p = c.board.querySelector('.lesson');
              if (p) p.remove();
              else c.board.prepend(page());
              c.fit();
            },
          },
          `Read \u201c${x.title}\u201d again`,
        );
      c.hard = x.lv;
      await c.ask(h('div.cardq', h('small.tag1', x.title), h('p.ctx.bigger', q.q)), recall);
      const v = await c.choose(
          o.map(y => y.t),
          { right },
        ),
        ok = v === right;
      recall.remove();
      if (!ok) {
        all1 = false;
        missed.push(h('li', q.q, h('br'), h('b', o[right].t), ' ', q.x));
      }
      c.mark(ok, 0, 0);
      c.reveal(right, v);
      const own = o[v].x && o[v].x !== q.x ? o[v].x : '';
      c.say([h('p', h('b.v', ok ? 'Yes. ' : 'Not quite. '), own || q.x), own ? h('p.more', q.x) : null], ok);
      await c.on(ok, 0, true);
    }
    if (!c.test) review('t:' + x.id, all1);
    save();
    c.lvl = clamp(c.lvl + (all1 ? 0.25 : -0.15), 1, 5);
    const n = all.filter(y => S.cards['t:' + y.id]).length;
    return result(
      c,
      [
        ['Tool', x.title!],
        ['Collected', `${n} of ${all.length}`],
      ],
      ['Find one place to use this before tomorrow. If you don\u2019t use it, you\u2019ll forget it.'],
      { missed },
    );
  },
  'An extra year of school is worth about 1 to 5 IQ points (Ritchie 2018). Four minutes isn\u2019t a year. But learning real methods is the closest thing to it in this game.',
);
export const JUDGMENT: Drill[] = [bandit, confidence, tools];
