/**
 * The weekly page: what really happened, some numbers, your own words, and what to do next. There's something new on it
 * every week.
 */
import { h, plural } from '../core/dom';
import { isDark, scenesOf, themeOf, UNGRADED, weekOf } from '../data/program';
import { nextTip } from '../data/tips';
import {
  byOrder,
  dkey,
  hidden,
  HEART,
  itemMinutes,
  mondayOf,
  openPlans,
  realDue,
  reals,
  S,
  sceneBy,
  SKILL,
  skillNow,
  unlocked,
  unseen,
  markSeen,
  weakest,
  weeks,
} from '../core/state';
import { content } from '../core/assets';
import { drill } from '../drills';
import { nice, tell as fill } from '../scene/player';
import { app, back, sheet } from './app';
import { nav, sceneRow } from './hub';
import { folds, lifeRow, realForm, realPart } from './life';
import { drop, pct, show } from './shell';

const DAY = 864e5;
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
interface Span {
  sims: { id: string; t: number; score: number; end: string; mode: number }[];
  drills: number;
  days: number;
  first: { n: number; ok: number; typed: number }[];
  gut: { g: string; q: number }[];
  said: { s: string; w: string; q: number; p: string; t: number }[];
}
/** Everything between two moments. */
function between(a: number, b: number): Span {
  const x = S as any,
    now = (t: number) => t >= a && t < b;
  return {
    sims: Object.entries(S.scenes)
      .filter(([id]) => sceneBy(id))
      .flatMap(([id, r]) =>
        r.plays.filter(p => now(p.t)).map(p => ({ id, t: p.t, score: p.score, end: p.end, mode: p.mode })),
      )
      .sort((p, q) => p.t - q.t),
    drills: Object.values(S.drills).reduce((n, r) => n + r.hist.filter(q => now(q.t)).length, 0),
    days: S.days.filter(k => k >= dkey(new Date(a)) && k < dkey(new Date(b))).length,
    first: (x.firsts || []).filter((f: any) => now(f.t)),
    gut: S.gut.filter(g => now(g.t)),
    said: (x.said || []).filter((f: any) => now(f.t) && sceneBy(f.s)),
  };
}
/** The ones with a score. In a few there's no right answer. */
const graded = (L: Span['sims']) => L.filter(p => !UNGRADED.has(p.id));

/**
 * Things worth pointing out. Each one says something only if there's enough to go on, and the page picks one you
 * haven't seen.
 */
const NOTED: Record<string, (w: Span, last: Span, all: Span) => string | null> = {
  best: w => {
    const by = roles(w),
      L = Object.entries(by)
        .filter(([, a]) => a.length > 1)
        .sort((a, b) => mean(b[1]) - mean(a[1]));
    return L.length > 1 && mean(L[0][1]) - mean(L[L.length - 1][1]) > 0.08
      ? `You did best with ${ROLE[L[0][0]]} this week, and had the hardest time with ${ROLE[L[L.length - 1][0]]}.`
      : null;
  },
  gut: w => {
    const c = count(w.gut.map(g => g.g.toLowerCase())),
      t = c[0];
    return t && t[1] > 1
      ? `${t[1] === 2 ? 'Twice' : times(t[1])} this week, your first instinct was to ${t[0].replace(/["\u201c\u201d.]/g, '')}. That\u2019s the one to watch for.`
      : null;
  },
  twice: w => {
    const n = w.gut.length,
      ok = w.gut.filter(g => g.q >= 0.85).length;
    return n > 4
      ? `${n} times you said what your first instinct was. What you did after that was a good move ${ok === n ? 'every time' : `${ok} of those times`}.`
      : null;
  },
  typed: (w, l) => {
    const n = sum(w.first, 'typed'),
      m = sum(l.first, 'typed');
    return n > 3
      ? `You used your own words ${plural(n, 'time')} this week${m ? `, and ${m} the week before` : ''}. It\u2019s harder than picking one, and it\u2019s the part you\u2019ll need outside.`
      : null;
  },
  short: w => {
    const L = w.said.map(s => s.w.split(/\s+/).length);
    return L.length > 4
      ? `When you type, your answers are about ${Math.round(mean(L))} words long. The ones that worked were about ${Math.round(mean(w.said.filter(s => s.q >= 0.85).map(s => s.w.split(/\s+/).length)) || mean(L))}.`
      : null;
  },
  late: w => {
    const a = w.sims.filter(p => hour(p.t) >= 21 || hour(p.t) < 4),
      b = w.sims.filter(p => hour(p.t) < 21 && hour(p.t) >= 4);
    return a.length > 2 && b.length > 2 && Math.abs(mean(a.map(p => p.score)) - mean(b.map(p => p.score))) > 0.06
      ? mean(a.map(p => p.score)) > mean(b.map(p => p.score))
        ? 'You did better after nine at night than earlier in the day. Maybe that\u2019s your time.'
        : 'You did worse after nine at night than earlier in the day. Good to know before you start a hard talk at eleven.'
      : null;
  },
  again: (w, _l, all) => {
    const L = Object.entries(S.scenes).filter(
      ([, r]) =>
        r.plays.length > 1 &&
        r.plays[r.plays.length - 1].score > r.plays[0].score + 0.1 &&
        w.sims.some(p => r.plays.includes(p as any) || r.plays.some(q => q.t === p.t)),
    );
    void all;
    return L.length
      ? `You went back to ${nice(sceneBy(L[0][0])?.title || '')} and did better: ${pct(L[0][1].plays[0].score)} the first time, ${pct(L[0][1].plays[L[0][1].plays.length - 1].score)} now.`
      : null;
  },
  people: w => {
    const c = count(w.sims.flatMap(p => sceneBy(p.id).cast.map((q: any) => q.id)).filter(id => NAME[id]));
    return c[0]?.[1] > 2 ? `You saw ${NAME[c[0][0]]} the most this week, ${times(c[0][1])}.` : null;
  },
  ask: () => {
    const n = (S as any).mv?.ask || 0,
      t = (S as any).mv?.lecture || 0;
    return n > 12 ? `So far you\u2019ve asked something ${n} times and given a speech ${t} times.` : null;
  },
  sorry: () => {
    const n = (S as any).mv?.own || 0,
      d = (S as any).mv?.defend || 0;
    return n + d > 6
      ? `So far you\u2019ve owned up to something ${plural(n, 'time')} and defended yourself ${plural(d, 'time')}.`
      : null;
  },
  no: () => {
    const m = (S as any).mv || {},
      n = (m.refuse || 0) + (m.boundary || 0),
      a = m.appease || 0;
    return n + a > 6
      ? `So far you\u2019ve said no ${plural(n, 'time')} and gone along with it to keep the peace ${plural(a, 'time')}.`
      : null;
  },
  quiet: () => {
    const n = (S as any).cnt?.hold || 0;
    return n > 2
      ? `${n} times you just stayed with somebody and didn\u2019t say anything. That\u2019s harder than it sounds.`
      : null;
  },
  plans: () => {
    const L = S.plans.filter(p => p.checked),
      ok = L.filter(p => p.done > 0).length;
    return L.length > 3 ? `Of the ${L.length} plans that came up for real, you did ${ok}.` : null;
  },
  words: () => {
    const n = Object.keys(S.cards).filter(k => k.startsWith('w:') && S.cards[k].iv >= 4).length;
    return n > 9 ? `You\u2019ve got ${n} new words that stuck.` : null;
  },
  level: () => {
    const L = Object.entries(S.drills)
      .filter(([id, r]) => id !== 'breath' && r.plays > 3 && drill(id))
      .map(([id, r]) => ({ id, d: r.lvl - (r.hist[0]?.l ?? r.lvl) }))
      .sort((a, b) => b.d - a.d)[0];
    return L && L.d > 0.8
      ? `${drill(L.id).name} is where you\u2019ve moved the most: up ${L.d.toFixed(1)} levels since you started.`
      : null;
  },
  same: (w, l) => {
    const a = mean(l.sims.map(p => p.score)),
      b = mean(w.sims.map(p => p.score));
    return l.sims.length > 4 && w.sims.length > 4
      ? b > a + 0.04
        ? `You were more in sync than last week: ${pct(b)}, up from ${pct(a)}.`
        : b < a - 0.04
          ? `You were less in sync than last week: ${pct(b)}, and it was ${pct(a)}. The simulations also get harder as you go.`
          : `About as in sync as last week: ${pct(b)}.`
      : null;
  },
  minutes: w => {
    const m = w.sims.reduce((a, p) => a + itemMinutes('scene:' + p.id), 0);
    return m > 40 ? `You spent about ${m} minutes in conversations this week.` : null;
  },
  brave: w => {
    const n = w.sims.filter(p => sceneBy(p.id).level > 2).length;
    return n > 1 ? `${n} of this week\u2019s simulations were heavy ones, and you finished them.` : null;
  },
  first: (w, l) => {
    const r = (x: Span) => sum(x.first, 'ok') / (sum(x.first, 'n') || 1);
    return sum(w.first, 'n') > 12 && sum(l.first, 'n') > 12 && Math.abs(r(w) - r(l)) > 0.05
      ? `${pct(r(w))} of your answers worked on the first try. Last week it was ${pct(r(l))}.`
      : null;
  },
};
const NAME: Record<string, string> = {
  remy: 'Remy',
  dot: 'Dot',
  cal: 'Cal',
  mom: 'your mom',
  dad: 'your dad',
  nico: 'Nico',
  val: 'Val',
  gloria: 'Gloria',
  ray: 'Ray',
  dev: 'Dev',
  thandi: 'Thandi',
  oscar: 'Oscar',
  gwen: 'Gwen',
  hollis: 'Hollis',
  farah: 'Farah',
  luis: 'Luis',
  bram: 'Bram',
  emiko: 'Emiko',
  tunde: 'Tunde',
  mirela: 'Mirela',
};
const ROLE: Record<string, string> = {
  partner: 'your partner',
  parent: 'kids',
  child: 'your parents',
  sibling: 'your brother and sister',
  friend: 'friends',
  date: 'dates',
  colleague: 'people at work',
  boss: 'people who work for you',
  citizen: 'strangers',
  self: 'yourself',
};
const roles = (w: Span) => {
  const by: Record<string, number[]> = {};
  for (const p of graded(w.sims)) (by[sceneBy(p.id).role] ||= []).push(p.score);
  return by;
};
const count = (L: string[]) => {
  const c: Record<string, number> = {};
  L.forEach(x => (c[x] = (c[x] || 0) + 1));
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
};
/** A period at the end, unless the title already ends with something. */
export const full = (t: string) => (/[?!.\u2026]$/.test(t) ? t : t + '.');
const times = (n: number) => (n === 2 ? 'twice' : n + ' times'),
  hour = (t: number) => new Date(t).getHours();
const sum = (L: any[], k: string) => L.reduce((a, x) => a + (x[k] || 0), 0) as number;

/** One small ring for every day of this calendar week, filled in when something was played. */
export function weekDots(): HTMLElement {
  const m = mondayOf(dkey()),
    [y, mo, d] = m.split('-').map(Number),
    w = weeks(),
    names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const keys = names.map((_, i) => {
      const x = new Date(y, mo - 1, d + i, 12);
      return dkey(x);
    }),
    today = dkey();
  return h(
    'div.wdots',
    { role: 'img', 'aria-label': `${w.now} of ${w.need} days this week` },
    keys.map((k, i) =>
      h(
        'i',
        { class: (S.days.includes(k) ? 'on' : '') + (k === today ? ' td' : ''), title: names[i] },
        h('span', names[i][0]),
      ),
    ),
  );
}
/**
 * Three simulations that train a skill: new ones first, the easy ones of those first. Then the ones that went the
 * worst.
 */
export const trainers = (skill: string, n = 3) =>
  content.scenes
    .filter(
      (s: any) => s.skills.slice(0, 2).includes(skill) && !hidden(s) && unlocked(s.id) && s.id !== 'opening-night',
    )
    .sort((a: any, b: any) => {
      const p = S.scenes[a.id],
        q = S.scenes[b.id];
      return +!!p - +!!q || (p && q ? p.best - q.best : byOrder(a, b));
    })
    .slice(0, n);
export const weekPages = {
  weekNotes() {
    const w = weekOf(S.day),
      now = Date.now(),
      from = now - 7 * DAY,
      W = between(from, now + 1),
      L = between(from - 7 * DAY, from),
      all = between(0, now + 1),
      t = weeks(),
      sims = graded(W.sims);
    const best = sims.slice().sort((a, b) => b.score - a.score)[0],
      low = sims.slice().sort((a, b) => a.score - b.score)[0],
      lowest = weakest(HEART, HEART.length),
      weak = lowest.find(k => skillNow(k) !== null) || lowest[0],
      open = openPlans(),
      next = Math.min(S.day + 1, 97);
    const facts = Object.entries(NOTED)
        .map(([id, f]) => [id, f(W, L, all)] as const)
        .filter(x => x[1]),
      pickOne = facts.length
        ? unseen(
            'noted',
            facts.map(x => x[0]),
          )
        : '',
      fact = facts.find(x => x[0] === pickOne)?.[1];
    if (pickOne) markSeen('noted', pickOne);
    const notes = S.journal.filter(j => j.t >= from),
      quotes = W.said
        .slice()
        .sort((a, b) => b.q - a.q)
        .filter((s, i, A) => A.findIndex(x => x.w === s.w) === i)
        .slice(0, 5),
      more = scenesOf(next)
        .concat(scenesOf(next + 1))
        .filter(id => !S.scenes[id])
        .slice(0, 4);
    const inSync = mean(sims.map(p => p.score)),
      was = mean(graded(L.sims).map(p => p.score)),
      tip = nextTip(weak);
    const mv =
      sims.length > 2 && L.sims.length > 2 && Math.abs(inSync - was) >= 0.01
        ? `${inSync > was ? 'up' : 'down'} ${Math.round(Math.abs(inSync - was) * 100)} from last week`
        : 'in sync, on average';
    const real = h('section.wreal') as HTMLElement,
      draw = () => {
        real.hidden = !realDue() && !reals().length;
        real.replaceChildren(
          h('h2', realDue() ? 'Did a real conversation happen this week?' : 'For real'),
          ...(realDue()
            ? [
                h('p.dim1', 'One that mattered. With a real person, not in here.'),
                realForm(() => setTimeout(draw, 1100)),
              ]
            : []),
          ...(reals().length ? [realPart()] : []),
        );
      };
    draw();
    back();
    show(
      'week',
      h(
        'div.doc',
        nav(''),
        sheet(
          'notes wkp',
          h('p.eyebrow', w < 13 ? `Week ${w + 1}: ${themeOf(w).name}` : `Week ${w + 1}`),
          h('h1', 'Your week'),
          real,
          h(
            'div.statrow',
            h(
              'div',
              h('b', t.now < t.need ? `${t.now} of ${t.need}` : String(t.now)),
              h(
                'span',
                (t.now === 1 && t.need === 1 ? 'day this week' : 'days this week') +
                  (t.row > 1 ? `, ${t.row} weeks in a row` : ''),
              ),
            ),
            h('div', h('b', String(W.sims.length)), h('span', W.sims.length === 1 ? 'simulation' : 'simulations')),
            sims.length ? h('div', h('b', pct(inSync)), h('span', mv)) : null,
            h('div', h('b', String(W.drills)), h('span', W.drills === 1 ? 'drill' : 'drills')),
          ),
          weekDots(),
          fact ? h('p.wnote', fact) : null,
          h(
            'section',
            h('h2', 'What to do next'),
            h(
              'p',
              skillNow(weak) === null
                ? 'It\u2019s too early to say what\u2019s hard for you. One thing that always helps: '
                : [h('b', SKILL[weak].name + '. '), `That\u2019s your weakest spot right now: ${SKILL[weak].what}. `],
              tip,
            ),
            h(
              'ul.rows',
              trainers(weak).map((s: any) => sceneRow(s)),
            ),
          ),
          folds(
            open.plans.length + open.missions.length
              ? drop(
                  'Your plans',
                  `${plural(open.plans.length + open.missions.length, 'thing')} still open`,
                  h('ul.plain', [...open.plans, ...open.missions].map(lifeRow)),
                  { open: open.ask.length > 3 },
                )
              : null,
            quotes.length
              ? drop(
                  'What you typed',
                  'Your best ones',
                  h(
                    'ul.plain.wq',
                    quotes.map(q =>
                      h('li', h('p.mine1', '\u201c' + nice(q.w) + '\u201d'), h('small', nice(sceneBy(q.s).title))),
                    ),
                  ),
                )
              : null,
            best
              ? drop('Best and worst', nice(sceneBy(best.id).title), [
                  h(
                    'p',
                    'Your best one: ',
                    h('b', nice(sceneBy(best.id).title)),
                    `, ${pct(best.score)}. It ended with \u201c${fill(best.end)}\u201d.`,
                  ),
                  low && low !== best
                    ? h(
                        'p',
                        'Worth another try: ',
                        h('b', nice(sceneBy(low.id).title)),
                        `, ${pct(low.score)}. `,
                        S.back.some(b => b.id === low.id)
                          ? 'It comes back by itself in a few days.'
                          : 'And even that one was fine.',
                      )
                    : null,
                ])
              : null,
            notes.length
              ? drop(
                  'What you wrote',
                  plural(notes.length, 'note'),
                  h(
                    'ul.plain',
                    notes.map(j => h('li.jn', j.q ? h('i', j.q) : null, h('p', j.a))),
                  ),
                )
              : null,
            W.sims.length
              ? drop(
                  'Everything you played',
                  plural(new Set(W.sims.map(p => p.id)).size, 'simulation'),
                  h(
                    'ul.plain',
                    W.sims.map(p => h('li.wall', h('span', nice(sceneBy(p.id).title)), h('b', pct(p.score)))),
                  ),
                )
              : null,
          ),
          w < 12 && !isDark(next)
            ? h(
                'p.wnext',
                h('b', `Next week: ${themeOf(w + 1).name}. `),
                more.length
                  ? full(
                      `It starts with ${more
                        .slice(0, 2)
                        .map(id => nice(sceneBy(id).title))
                        .join(' and ')}`,
                    )
                  : themeOf(w + 1).line,
              )
            : null,
          h(
            'div.runs.row2',
            h(
              'button.btn',
              {
                'data-focus': '1',
                onclick: () => {
                  app.tick('week');
                  app.runToday();
                },
              },
              'Keep going',
            ),
          ),
        ),
      ),
      'dim scroll',
    );
  },
};
