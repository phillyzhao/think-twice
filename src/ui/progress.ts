/** How you're doing, and what to do next. */
import { clamp, h, Kid, plural } from '../core/dom';
import { content } from '../core/assets';
import {
  forLater,
  HEART,
  heartScore,
  listed,
  MIND,
  mindScore,
  Move,
  parenting,
  rank,
  reals,
  S,
  sceneBy,
  SKILL,
  skillNow,
  testsTaken,
  totals,
  unlocked,
  weakest,
  weeks,
} from '../core/state';
import { STYLE } from '../data/parenting';
import { PINS } from '../data/pins';
import { drill, DRILLS } from '../drills';
import { nice } from '../scene/player';
import { app, page } from './app';
import { calendar, spark, trend } from './charts';
import { asks, num } from './explain';
import { drillRow, sceneRow, went } from './hub';
import { realPart } from './life';
import { drop, drops, modal, pinArt } from './shell';
import { testSummary } from './tests';

/** What each skill is, and the name that fits in the middle of a sentence. */
const ABOUT: Record<string, [string, string]> = {
  notice: [
    'noticing',
    'Seeing what\u2019s going on with somebody: their face, what they leave out, what\u2019s different from last time. Most conversations go wrong because somebody missed that part.',
  ],
  empathy: [
    'empathy',
    'Making people feel like you get it. You don\u2019t need the perfect words. You have to show that you heard what they said, and what it\u2019s like for them.',
  ],
  calm: [
    'staying calm',
    'Keeping steady when things heat up. You still get mad or scared. You just don\u2019t let that part do the talking.',
  ],
  candor: ['honesty', 'Saying the true thing plainly, and early enough that it still helps.'],
  limits: ['setting limits', 'Saying no without being mean about it, and sticking to it when they push.'],
  repair: [
    'making it right',
    'Saying what you did wrong, without \u201cif\u201d and without \u201cbut,\u201d and then doing something about it.',
  ],
  perspective: [
    'seeing their side',
    'Figuring out what it looks like from where they are. Asking works better than guessing.',
  ],
  courage: ['courage', 'Doing it even though it\u2019s scary: stepping in, bringing it up, saying it first.'],
  reasoning: ['reasoning', 'Finding the rule behind something, and using it on a case you haven\u2019t seen.'],
  memory: [
    'working memory',
    'Holding things in your head while you use them, like a phone number, or the start of a long sentence.',
  ],
  number: ['math', 'Numbers, sizes and percentages. It\u2019s mostly for real things, like bills, tips and deals.'],
  language: ['words and reading', 'Reading closely, and having the right word when you need it.'],
  space: ['shapes in your head', 'Turning things around in your head, and seeing how they fit.'],
  speed: ['speed', 'Being fast and still right.'],
  focus: ['focus', 'Staying on one thing, and ignoring what doesn\u2019t matter.'],
  judgment: ['judgment', 'Knowing how sure to be, and noticing when you\u2019re about to fool yourself.'],
};
const as = (k: string) => ABOUT[k]?.[0] || SKILL[k].name.toLowerCase();
/** Two skills have only two drills of their own. These are close enough to be the third thing. */
const CLOSE: Record<string, string[]> = { space: ['matrices'], speed: ['maths'] };

/** Three things that train a skill: what hasn't been played yet and what went badly come first, and easy before hard. */
export function trains(k: string, n = 3): { scene?: any; drill?: string }[] {
  const scenes = content.scenes
    .filter((s: any) => s.skills.includes(k) && listed(s) && unlocked(s.id) && !forLater(s))
    .sort(
      (a: any, b: any) =>
        (S.scenes[a.id]?.best ?? 0) - (S.scenes[b.id]?.best ?? 0) ||
        a.level - b.level ||
        a.skills.indexOf(k) - b.skills.indexOf(k) ||
        a.minutes - b.minutes,
    )
    .map((scene: any) => ({ scene }));
  const last = (id: string) => S.drills[id]?.hist.at(-1)?.t || 0;
  const drills = [
    ...DRILLS.filter(d => d.skill === k)
      .map(d => d.id)
      .sort((a, b) => last(a) - last(b)),
    ...(CLOSE[k] || []),
  ].map(drill => ({ drill }));
  // Conversations train the heart skills, drills the mind skills. One of the other kind, if there is one.
  const heart = SKILL[k].kind === 'heart',
    a: any[] = heart ? scenes : drills,
    b: any[] = heart ? drills : scenes,
    one = Math.min(1, b.length);
  return [...a.slice(0, n - one), ...b.slice(0, Math.max(one, n - a.length))].slice(0, n);
}
const nameOf = (by: string) => {
  const [kind, id] = by.split(':');
  return kind === 'scene'
    ? nice(sceneBy(id)?.title || 'A simulation')
    : kind === 'drill'
      ? drill(id)?.name || 'A drill'
      : 'The baseline test';
};
const day = (t: number) => {
  const days = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(t).setHours(12, 0, 0, 0)) / 864e5);
  return days <= 0
    ? 'today'
    : days === 1
      ? 'yesterday'
      : days < 7
        ? `${days} days ago`
        : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};
const signed = (d: number) => `${d >= 0 ? '+' : '\u2212'}${Math.abs(d).toFixed(1)}`;

/** The two lines at the top: how it's going, and what's next. */
function answers(): Kid {
  const tried = [...HEART, ...MIND].filter(k => skillNow(k) !== null);
  if (!tried.length)
    return [
      h('p.lead', 'Nothing to go on yet. Play one simulation, and this page starts to fill up.'),
      h(
        'div.nextup',
        h('p', h('b', 'Next: '), 'start with today\u2019s list.'),
        h('button.btn.sm', { onclick: () => app.runToday(), 'data-focus': '1' }, 'Start'),
      ),
    ];
  const best = tried
      .slice()
      .sort((a, b) => skillNow(b)! - skillNow(a)!)
      .slice(0, 2),
    week: Record<string, number> = {};
  for (const m of S.moved) if (m.t > Date.now() - 7 * 864e5) week[m.k] = (week[m.k] || 0) + m.d;
  const up = Object.entries(week).sort((a, b) => b[1] - a[1])[0],
    low = weakest(
      [...HEART, ...MIND].filter(k => !best.includes(k)),
      1,
    )[0],
    to = trains(low, 1)[0];
  const it = to?.scene ? nice(to.scene.title) : DRILLS.find(d => d.id === to?.drill)?.name;
  return [
    h(
      'p.lead',
      `You\u2019re strongest at ${best.map(as).join(' and ')}.`,
      up && up[1] >= 1 ? ` This week, ${as(up[0])} went up the most.` : '',
    ),
    h(
      'div.nextup',
      h('p', h('b', 'Next: '), `work on ${as(low)}.`),
      it
        ? h(
            'button.btn.sm',
            {
              'data-focus': '1',
              onclick: () => (to.scene ? app.scene(to.scene.id, 'progress') : app.drill(to.drill!, 'progress')),
            },
            `Play \u201c${it.replace(/[\u201c\u201d]/g, '')}\u201d`,
          )
        : null,
      h('button.link', { onclick: () => app.skill(low) }, 'Why this one?'),
    ),
  ];
}
/** All sixteen, each one a button. */
function skillList(kind: 'heart' | 'mind'): HTMLElement {
  return h(
    'section',
    h('h3', kind === 'heart' ? 'Heart' : 'Mind'),
    h(
      'ul.skills',
      (kind === 'heart' ? HEART : MIND).map(k => {
        const v = skillNow(k);
        return h(
          'li',
          h(
            'button.skillrow',
            { onclick: () => app.skill(k) },
            h('span', SKILL[k].name),
            h(
              'span.trk',
              { 'aria-hidden': 'true' },
              h('i', { class: kind + (v === null ? ' none' : ''), style: { width: (v ?? 100) + '%' } }),
            ),
            h('b', v === null ? h('span', { title: 'Not enough to go on yet' }, '\u2013') : String(Math.round(v))),
          ),
        );
      }),
    ),
  );
}

export const progress = {
  progress() {
    const r = rank(),
      t = totals(),
      w = weeks().row,
      talks = reals().filter(x => x.had).length,
      whole = (x: number | null) => (x === null ? null : String(Math.round(x)));
    const gs = S.gut.slice(-60),
      top: Record<string, number> = {};
    gs.forEach(g => (top[g.g.toLowerCase()] = (top[g.g.toLowerCase()] || 0) + 1));
    const good = gs.filter(g => g.q >= 0.85).length,
      tests = testsTaken().length,
      got = PINS.filter(p => S.pins[p.id]),
      ds = DRILLS.filter(d => S.drills[d.id]?.plays && d.id !== 'breath'),
      how = parenting();
    const stat = (n: Kid, what: string) => h('div', h('b', n), h('span', what));
    page(
      'progress',
      'How you\u2019re doing',
      'progr',
      answers(),
      h(
        'div.statrow',
        stat(num('heart', whole(heartScore())), 'Heart'),
        stat(num('mind', whole(mindScore())), 'Mind'),
        stat(String(t.scenes), `of ${t.all} simulations`),
        stat(String(w), w === 1 ? 'week in a row' : 'weeks in a row'),
        stat(S.mins < 90 ? Math.round(S.mins) + ' min' : (S.mins / 60).toFixed(1) + ' h', 'played'),
      ),
      drops(
        drop(
          'Your skills',
          'Click one to see more',
          [
            h('div.panel.two', skillList('heart'), skillList('mind')),
            h(
              'p.small.under',
              'Heart comes from simulations, the first time you play each one. Mind comes from drills. A dash means there isn\u2019t enough to go on yet.',
            ),
          ],
          { open: true },
        ),
        drop('For real', talks ? plural(talks, 'real conversation') : 'Once a week', realPart()),
        drop('Heart and Mind, day by day', null, trend()),
        drop('Baseline test', tests ? plural(tests, 'time') : 'Not taken yet', [
          testSummary(),
          h('div.runs', h('button.btn.sm', { onclick: () => app.tests() }, 'Go to the tests')),
        ]),
        drop(
          'How you parent',
          how ? STYLE[how.top].name : 'Not known yet',
          how
            ? [
                h('p', STYLE[how.top].what),
                h('div.runs', h('button.btn.sm', { onclick: () => app.parenting() }, 'See what it means')),
              ]
            : [
                h(
                  'p',
                  'Eight quick questions, about two minutes. After that, the simulations about kids start from how you actually parent.',
                ),
                h('div.runs', h('button.btn.sm', { onclick: () => app.quiz() }, 'Take the quiz')),
              ],
        ),
        drop(
          'What you want to do first',
          gs.length < 3 ? 'Play a few more' : `${good} good moves out of ${gs.length}`,
          gs.length < 3
            ? h('p', 'Play a few simulations and this will show what your gut wants to do, and what you do instead.')
            : [
                h(
                  'p',
                  'Your most common first instincts: ',
                  Object.entries(top)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 4)
                    .map(([k, n], i) => [i ? ', ' : '', h('b', k), ` (${n})`]),
                  '.',
                ),
                h('p', `What you actually did was a good move ${good} out of ${gs.length} times.`),
              ],
        ),
        drop('Days you played', plural(S.days.length, 'day'), calendar()),
        ds.length
          ? drop(
              'Drills',
              `${ds.length} of ${DRILLS.length - 1}`,
              h(
                'table.dt',
                h('thead', h('tr', h('th', 'Drill'), h('th', asks('level', 'Level')), h('th', 'Trend'), h('th', 'Times'))),
                h(
                  'tbody',
                  ds.map(d => {
                    const q = S.drills[d.id];
                    return h(
                      'tr',
                      h('td', h('button.link', { onclick: () => app.drill(d.id, 'progress') }, d.name)),
                      h('td', `${Math.round(q.lvl)} of ${d.max}`),
                      h(
                        'td',
                        spark(
                          q.hist.map(x => x.l),
                          d.max,
                        ),
                      ),
                      h('td', String(q.plays)),
                    );
                  }),
                ),
              ),
            )
          : null,
        drop('Points and badges', `${got.length} of ${PINS.length} badges`, [
          h('p', h('b', `You, ${r.name.toLowerCase()}. `), r.line),
          h(
            'div.xp',
            { title: `${S.xp} points` },
            h('i', { style: { width: (r.next ? clamp((S.xp - r.from) / (r.to - r.from)) : 1) * 100 + '%' } }),
          ),
          h(
            'p.small',
            r.next ? `${(r.to - S.xp).toLocaleString('en-US')} points to ${r.next.toLowerCase()}.` : 'You made it.',
          ),
          h(
            'div.pinboard',
            PINS.map(p => {
              const g = !!S.pins[p.id];
              return h(
                'button.pb',
                {
                  title: p.how,
                  class: g ? '' : 'no',
                  'aria-label': `${p.name}, ${g ? 'earned' : 'not yet'}`,
                  onclick: () =>
                    modal(
                      done => [
                        pinArt(p, g, 120),
                        h('h2', p.name),
                        h('p', p.how),
                        g
                          ? h(
                              'p.small',
                              'Earned ' +
                                new Date(S.pins[p.id]).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }),
                            )
                          : h('p.small', 'You don\u2019t have this one yet.'),
                        h('button.btn', { onclick: () => done('x') }, 'Close'),
                      ],
                      'x',
                      'mid',
                    ),
                },
                pinArt(p, g, 74),
                h('span', p.name),
              );
            }),
          ),
        ]),
      ),
    );
  },
  /** One skill: what it is, what moved it, and three things that train it. */
  skill(k: string) {
    const now = skillNow(k),
      moves = S.moved
        .filter((m: Move) => m.k === k)
        .slice(-5)
        .reverse(),
      total = S.moved.filter(m => m.k === k && m.t > Date.now() - 30 * 864e5).reduce((a, m) => a + m.d, 0);
    // From before the game wrote down what moved what: at least show what counted. Heart comes from simulations, Mind from drills.
    const plays =
      SKILL[k].kind === 'heart'
        ? Object.entries(S.scenes)
            .filter(([id]) => sceneBy(id)?.skills.includes(k))
            .map(([id, r]) => ({ t: r.plays.at(-1)!.t, by: 'scene:' + id, got: went(id, r.plays.at(-1)!.score) }))
        : DRILLS.filter(d => d.skill === k && S.drills[d.id]?.hist.length).map(d => ({
            t: S.drills[d.id].hist.at(-1)!.t,
            by: 'drill:' + d.id,
            got: 'Level ' + Math.round(S.drills[d.id].hist.at(-1)!.l),
          }));
    const older = moves.length ? [] : plays.sort((a, b) => b.t - a.t).slice(0, 5);
    void modal(
      done => [
        h('button.x', { onclick: () => done('x'), 'aria-label': 'Close' }, '\u00d7'),
        h('h2', SKILL[k].name),
        h('p', ABOUT[k][1]),
        h(
          'div.skillnow',
          h('b', now === null ? '\u2013' : String(Math.round(now))),
          h(
            'p.small',
            now === null
              ? 'There isn\u2019t enough to go on yet. Play a few of these, and a number shows up.'
              : `out of 100${Math.abs(total) >= 0.5 ? `, ${total > 0 ? 'up' : 'down'} ${Math.abs(total).toFixed(1)} in the last month` : ''}. ${SKILL[k].kind === 'heart' ? 'It comes from simulations, the first time you play each one.' : 'It comes from how far up you get in the drills.'}`,
          ),
        ),
        moves.length || older.length
          ? [
              h('h3', 'What moved it'),
              h(
                'ul.plain.moves',
                moves.map(m =>
                  h(
                    'li',
                    h('b', { class: m.d >= 0 ? 'p' : 'm' }, signed(m.d)),
                    h('span', nameOf(m.by)),
                    h('small', day(m.t)),
                  ),
                ),
                older.map(m => h('li', h('span', nameOf(m.by)), h('small', `${m.got}, ${day(m.t)}`))),
              ),
            ]
          : null,
        h('h3', 'What trains it'),
        h(
          'ul.rows',
          trains(k).map(x =>
            x.scene
              ? sceneRow(x.scene, undefined, 'progress', () => done('go'))
              : drillRow(x.drill!, 'progress', () => done('go')),
          ),
        ),
      ],
      'x',
      'tall',
    );
  },
};
