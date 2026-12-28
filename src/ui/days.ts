/**
 * Going through a day: what comes next, the one moment that went wrong, wrapping up, the ninety days, and what the
 * player wants to work on.
 */
import { $, add, clear, h, plural, say } from '../core/dom';
import * as A from '../core/audio';
import {
  ACTS,
  actOf,
  AIMS,
  dayOf,
  isDark,
  needsKids,
  needsPartner,
  scenesOf,
  TEST_DAYS,
  themeOf,
  weekOf,
} from '../data/program';
import { asked, QUESTIONS, questionFor } from '../data/questions';
import { checkPins } from '../data/pins';
import { askMac, mac, onMac } from '../core/mac';
import {
  aboutOf,
  aims,
  Back,
  canReplay,
  dkey,
  finishDay,
  gainXp,
  home,
  momentDone,
  ninety,
  openPlans,
  perWeek,
  rank,
  realDue,
  S,
  save,
  sceneBy,
  scheduled,
  setAims,
  setPerWeek,
  testsTaken,
  Today,
  totals,
  unlocked,
  weeks,
} from '../core/state';
import { nice, ScenePlayer, tell as fill } from '../scene/player';
import { app, back, page, sheet } from './app';
import { nav } from './hub';
import { journalPages } from './journal';
import { folds, lifeRow, realForm } from './life';
import { drop, fav, modal, pinToast, show, toast } from './shell';
import { step } from './start';
import { itemName, today } from './today';
import { full, weekDots, weekPages } from './week';

/** "your temper", "saying no" */
const aimText = (id: string) =>
  AIMS.find(x => x.id === id)!
    .name.toLowerCase()
    .replace(/\bmy\b/g, 'your');
const list = (a: string[]) => (a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
/** What was started last. If it got finished, the list finds out here, whatever way it was finished. */
let going: { item: string; at: number } | null = null;
function catchUp() {
  const t = today();
  if (!going || !t.items.includes(going.item) || t.complete.includes(going.item)) return;
  const [k, id] = going.item.split(':'),
    at = going.at,
    since = (L?: { t: number }[]) => !!L?.some(x => x.t >= at);
  if (
    k === 'due'
      ? since(S.drills.due?.hist)
      : ['scene', 'back', 'again', 'moment'].includes(k) && since(S.scenes[id]?.plays)
  ) {
    t.complete.push(going.item);
    save();
  }
}
/** Four in the morning, the last time it was. */
const dayStart = () => {
  const d = new Date();
  d.setHours(d.getHours() - 4);
  d.setHours(4, 0, 0, 0);
  return d.getTime();
};
const playedToday = () =>
  Object.entries(S.scenes)
    .filter(([id]) => sceneBy(id))
    .flatMap(([id, r]) => r.plays.filter(p => p.t >= dayStart()).map(p => ({ id, p })))
    .sort((a, b) => a.p.t - b.p.t);

export const days = {
  // ---------- the day ----------
  /** What's next today, or null if everything's done. */
  peek(): string | null {
    catchUp();
    const t = today();
    return t.items.find(i => !t.complete.includes(i)) || null;
  },
  tick(...ids: string[]) {
    const t = today();
    for (const i of ids)
      if (t.items.includes(i) && !t.complete.includes(i)) {
        t.complete.push(i);
        break;
      }
    save();
  },
  runToday() {
    A.unlock();
    const n = app.peek();
    if (!n) return app.closeDay();
    const [k, id] = n.split(':');
    going = { item: n, at: Date.now() };
    if (k === 'scene' || k === 'back' || k === 'again') return app.scene(id, 'today');
    if (k === 'drill') return app.drill(id, 'today');
    if (k === 'breath') return app.drill('breath', 'today');
    if (k === 'due') return app.drill('due', 'today');
    if (k === 'moment') return void app.moment(id);
    if (k === 'test') return app.test(+id);
    return k === 'week' ? app.weekNotes() : app.dayNotes();
  },
  /** One simulation that went badly: only the decision that cost the most, about a minute. */
  async moment(id: string) {
    const b = (S.back as Back[]).find(x => x.id === id),
      sc = sceneBy(id),
      item = 'moment:' + id;
    if (!b || !sc) {
      app.tick(item);
      return app.runToday();
    }
    if (!canReplay(b)) return app.scene(id, 'today'); // the script has changed since then, so it's the whole thing
    const next = () => app.runToday(),
      whole = () => app.play(id, 0, 'today');
    const go = async () => {
      const p = new ScenePlayer(sc, 0, b.tape!.slice(), b.style);
      (p as any).one = true;
      A.unlock();
      const r = await p.play(show('play', h('div'), 'clear')!);
      if (!r) return app.hub();
      const pick = r.picks.find(x => x.ti === b.ti) || r.picks[r.picks.length - 1],
        good = !!pick && pick.q >= 0.7;
      app.tick(item);
      momentDone(id, good);
      gainXp(good ? 20 : 8);
      A.ui(good ? 'win' : 'tick');
      back();
      A.music('hub');
      A.ambience('lab');
      const n = app.peek();
      show(
        'mores',
        h(
          'div.doc',
          sheet(
            'notes mres',
            h('p.eyebrow', nice(sc.title)),
            h('h1', good ? 'That went better' : 'Still a hard one'),
            h(
              'div.mtwo',
              b.was ? h('div', h('small', 'Last time'), h('p', nice(b.was))) : null,
              pick
                ? h('div.now', h('small', 'This time'), h('p', pick.typed ? '\u201c' + pick.typed + '\u201d' : pick.c))
                : null,
            ),
            pick?.note ? h('p', pick.note) : null,
            !good && pick ? h('p', h('b', 'Try something more like: '), pick.best, ' ', pick.bestNote) : null,
            h(
              'p.small',
              good ? 'It comes back once more after a longer break, to see if it stuck.' : 'It comes back in two days.',
            ),
            h(
              'div.runs.row2',
              h('button.btn', { 'data-focus': '1', onclick: next }, n ? `Next: ${itemName(n)[0]}` : 'Back to today'),
              h('button.btn.ghost', { onclick: whole }, 'Play the whole thing'),
              h('button.link', { onclick: go }, 'Again'),
            ),
          ),
        ),
        'dim scroll',
      );
    };
    back();
    show(
      'mo',
      h(
        'div.doc',
        sheet(
          'notes mres',
          h('p.eyebrow', 'One minute'),
          h('h1', nice(sc.title)),
          h('p.lead', fill(sc.logline)),
          b.was ? h('div.mtwo', h('div', h('small', 'At the hardest part, you went with'), h('p', nice(b.was)))) : null,
          h('p', 'You go straight back to that moment. What do you do this time?'),
          h(
            'div.runs.row2',
            h('button.btn', { 'data-focus': '1', onclick: go }, 'Go back there'),
            h('button.btn.ghost', { onclick: whole }, 'Play the whole thing'),
            h('button.link', { onclick: () => app.hub() }, 'Not now'),
          ),
        ),
      ),
      'dim scroll',
    );
  },
  /** The last thing on a day: one question, and whatever is still open in real life. */
  dayNotes() {
    const plays = playedToday(),
      ids = [...new Set(plays.map(x => x.id))],
      t = today() as Today & { q?: string },
      q = QUESTIONS.find(x => x.id === t.q) || questionFor(aboutOf(ids));
    if (t.q !== q.id) {
      t.q = q.id;
      asked(q);
      save();
    }
    const ta = h('textarea', {
        rows: 4,
        placeholder: 'A line or two is plenty. It stays on this computer.',
        'aria-label': q.q,
      }) as HTMLTextAreaElement,
      ask = openPlans().ask.slice(0, 3),
      real = realDue() && !isDark(S.day + 1) && !isDark(S.day + 2);
    ta.value = (t as any).a || '';
    ta.addEventListener('input', () => {
      (t as any).a = ta.value;
      save();
    });
    back();
    show(
      'notes',
      h(
        'div.doc',
        nav(''),
        sheet(
          'notes',
          h('p.eyebrow', `Day ${S.day}`),
          h('h1', 'Wrap up'),
          h('section.wq1', h('h2', q.q), ta),
          ask.length ? h('section', h('h2', 'Did any of this come up?'), h('ul.plain', ask.map(lifeRow))) : null,
          real
            ? h(
                'section',
                h('h2', 'Did a real conversation happen this week?'),
                h('p.dim1', 'One that mattered. With a real person, not in here.'),
                realForm(),
              )
            : null,
          plays.length
            ? folds(
                drop(
                  'What you played today',
                  plural(ids.length, 'simulation'),
                  h(
                    'ul.plain',
                    plays.map(({ id, p }) =>
                      h(
                        'li',
                        h('b', nice(sceneBy(id).title)),
                        ' ended with \u201c' + fill(p.end) + '\u201d.',
                        p.gut ? ` Your first instinct was \u201c${p.gut.replace(/["\u201c\u201d.]/g, '')}.\u201d` : '',
                      ),
                    ),
                  ),
                ),
              )
            : null,
          h(
            'div.runs.row2',
            h(
              'button.btn',
              {
                'data-focus': '1',
                onclick: () => {
                  const a = ta.value.trim();
                  if (a) S.journal.push({ t: Date.now(), q: q.q, a, ...(ids.length ? { s: ids } : {}) } as any);
                  app.tick('notes');
                  app.closeDay();
                },
              },
              'Finish the day',
            ),
          ),
        ),
      ),
      'dim scroll',
    );
  },
  /** The day is over. */
  async closeDay() {
    const d = S.day,
      before = weeks(),
      first = finishDay();
    if (first) gainXp(60);
    const pins = checkPins(); // these can add points, so they come before saving
    save(true);
    A.ui('win');
    pins.forEach((x, i) => setTimeout(() => pinToast(x), 800 + i * 900));
    remindLater();
    const n = S.day,
      free = !S.set.limits,
      w = weeks(),
      after = n > 90,
      over = d === 90 && first,
      missed = Array.from({ length: 90 }, (_, i) => i + 1).filter(x => !S.done[x]).length,
      new1 = !after && weekOf(n) !== weekOf(d) && n === d + 1,
      made = w.now >= w.need && before.now <= w.now && (w.row > before.row || w.now === w.need),
      when = free ? `Day ${n}` : 'Tomorrow';
    const names = after
      ? []
      : scenesOf(n)
          .filter(id => !S.scenes[id])
          .map(id => nice(sceneBy(id).title));
    back();
    show(
      'closed',
      h(
        'div.doc',
        sheet(
          'closed',
          h('p.eyebrow', d > 90 ? `Day ${d}` : `Day ${d} of 90`),
          h(
            'h1',
            over
              ? missed
                ? 'That\u2019s the last one'
                : 'You did all ninety'
              : actOf(d).to === d && first && d < 90
                ? `That\u2019s part ${actOf(d).n} done`
                : free
                  ? `That\u2019s day ${d}`
                  : 'Nice work. See you tomorrow.',
          ),
          h(
            'p.lead',
            over
              ? missed
                ? `You finished day ninety, and there are still ${plural(missed, 'day')} you haven\u2019t played. They\u2019re waiting for you.`
                : 'The real people are out there, and they won\u2019t give you a score. You can always ask them how you\u2019re doing. From here on there\u2019s one simulation a day, and whatever is due.'
              : after
                ? 'Next up: one simulation, and whatever is due.'
                : isDark(n)
                  ? `${when} has nothing new. You\u2019ll look back at your week.`
                  : names.length
                    ? full(`${when}: ${list(names)}`)
                    : '',
          ),
          new1
            ? h(
                'p',
                `Week ${weekOf(n) + 1} starts ${free ? 'next' : 'tomorrow'}. It\u2019s about ${themeOf(weekOf(n)).short}.`,
              )
            : null,
          h(
            'div.wline',
            weekDots(),
            h(
              'p',
              made
                ? w.row > 1
                  ? `That\u2019s your week done, and ${w.row} weeks in a row.`
                  : 'That\u2019s your week done.'
                : w.now < w.need
                  ? `${w.now} of ${w.need} days this week.`
                  : `${plural(w.now, 'day')} this week.`,
            ),
          ),
          h(
            'div.statrow',
            h('div', h('b', rank().name), h('span', 'of you')),
            h('div', h('b', `${totals().scenes} of ${totals().all}`), h('span', 'simulations played')),
          ),
          h(
            'div.runs.row2',
            free ? h('button.btn', { 'data-focus': '1', onclick: () => app.runToday() }, `Start day ${n}`) : null,
            h(
              'button.btn' + (free ? '.ghost' : ''),
              { 'data-focus': free ? undefined : '1', onclick: () => app.hub() },
              'Back to the brain',
            ),
            TEST_DAYS.includes(d) && testsTaken().length > 1
              ? h('button.btn.ghost', { onclick: () => app.tests() }, 'See then and now')
              : null,
          ),
        ),
      ),
      'dim scroll',
    );
  },

  // ---------- the ninety days ----------
  program() {
    const P = ninety(),
      now = Math.min(12, weekOf(Math.min(90, S.day))),
      o = home(),
      w = weeks();
    const name = (id: string) => {
      const s = sceneBy(id),
        later = (!o.partner && needsPartner(s)) || (!o.kids && needsKids(s));
      const one = h(
        'button.ps',
        {
          class: S.scenes[id] ? 'pl2' : '',
          title:
            [s.story?.name ? `Part ${s.story.part} of ${s.story.name}` : '', later ? 'Practice for later' : '']
              .filter(Boolean)
              .join('. ') || undefined,
          onclick: () => (unlocked(id) ? app.scene(id) : toast(`${nice(s.title)} opens on day ${dayOf(id)}.`)),
        },
        nice(s.title),
      );
      return h('span.psr', one, fav('scene:' + id, nice(s.title)));
    };
    const cell = (d: number) => {
      const cls = S.done[d] ? 'dn' : d === S.day ? 'now' : '';
      return h(
        'li',
        { class: cls + (isDark(d) ? ' dark' : '') },
        (S.set.limits && !S.done[d]) || d === S.day
          ? h('b.dn0', String(d))
          : h('button.dn0', { title: `Go to day ${d}`, onclick: () => app.jump(d) }, String(d)),
        isDark(d) ? h('span.dk', 'Look back') : h('div', P.days[d].filter(sceneBy).map(name)),
        (d === 2 && !S.tests[1]) || TEST_DAYS.slice(1).includes(d) ? h('small.tst', 'Baseline test') : null,
      );
    };
    const week = (k: number) => {
      const L = Array.from({ length: k === 12 ? 6 : 7 }, (_, i) => k * 7 + i + 1),
        done = L.filter(d => S.done[d]).length;
      return drop(
        [h('span.wn', `Week ${k + 1}`), themeOf(k).name],
        done === L.length ? 'Done' : done ? `${done} of ${L.length} days` : k === now ? 'You\u2019re here' : null,
        h('ol.wkd', L.map(cell)),
        { open: k === now, cls: 'wkx' + (k === now ? ' here' : '') },
      );
    };
    const picks = aims().map(aimText),
      waiting = scheduled();
    page(
      'program',
      'Ninety days',
      'prog',
      h(
        'p.lead',
        S.set.limits
          ? 'One day at a time. You can play anything early, but it sticks better when you spread it out.'
          : 'No daily limits. Play any of these now, or click a day\u2019s number to go there.',
      ),
      h(
        'div.yplan',
        h(
          'div',
          h(
            'p',
            picks.length
              ? [h('b', 'What comes first: '), list(picks) + '.']
              : 'You haven\u2019t said what you want to work on, so this is the usual order.',
          ),
          h(
            'p.small',
            `${plural(w.goal, 'day')} a week. `,
            w.row > 1 ? `${w.row} weeks in a row.` : w.good ? `${plural(w.good, 'week')} done.` : '',
            S.day > 90 ? ` You\u2019re on day ${S.day}: one simulation a day, and whatever is due.` : '',
          ),
        ),
        h('button.btn.sm.ghost', { onclick: () => app.aims() }, 'Change'),
      ),
      ACTS.map((a, i) => [
        h('h2.act', `Part ${a.n}. ${a.name}`),
        h(
          'div.drops.wks2',
          Array.from({ length: 13 }, (_, k) => k)
            .filter(k => (i === 0 ? k < 5 : i === 1 ? k >= 5 && k < 9 : k >= 9))
            .map(week),
        ),
      ]),
      waiting.length
        ? h(
            'div.drops',
            drop('On its way back', plural(waiting.length, 'simulation'), [
              h(
                'p',
                'These went badly the last time, so they come back when you\u2019ve had a few days to forget your answers. Sometimes it\u2019s a different simulation about the same thing.',
              ),
              h(
                'ul.plain',
                waiting.map(b =>
                  h(
                    'li.wall',
                    h('span', nice(sceneBy(b.id).title)),
                    h(
                      'span',
                      b.due <= Date.now()
                        ? 'today'
                        : new Date(b.due).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }),
                      ' ',
                      h('button.link', { onclick: () => app.scene(b.id) }, 'Do it now'),
                    ),
                  ),
                ),
              ),
            ]),
          )
        : null,
    );
    setTimeout(() => $('.wkx.here')?.scrollIntoView({ block: 'center' }), 60);
  },
  async jump(d: number) {
    const done = !!S.done[d],
      r = await modal(end => [
        h('h2', `Go to day ${d}?`),
        h(
          'p',
          done
            ? 'You\u2019ve already done this one. You can do it again, and nothing gets lost.'
            : 'That becomes your current day. Days you\u2019ve finished stay finished, and you can come back any time.',
        ),
        h(
          'div.col',
          h('button.btn', { onclick: () => end('go') }, `Go to day ${d}`),
          h('button.btn.ghost', { onclick: () => end('x') }, `Stay on day ${S.day}`),
        ),
      ]);
    if (r !== 'go') return;
    S.day = d;
    S.today = null;
    save();
    app.hub();
  },

  // ---------- what you want to work on ----------
  /** The first time through, between "How do you want to answer?" and "How do you want to play?". */
  focusStep(next: () => void) {
    aimsPage(true, next);
  },
  /** The same any time after that, with how many days a week, and the reminder. */
  aims(then: () => void = () => app.program()) {
    aimsPage(false, then);
  },
  ...journalPages,
  ...weekPages,
};

function aimsPage(first: boolean, then: () => void) {
  const pick = new Set(aims()),
    o = home(),
    was = aims().join();
  let pace = perWeek();
  const grid = h('div.aims', { role: 'group', 'aria-label': 'What you want to work on' }) as HTMLElement;
  for (const a of AIMS)
    if ((a.id !== 'partner' || o.partner) && (a.id !== 'kids' || o.kids))
      grid.appendChild(
        h(
          'button.aim',
          {
            'aria-pressed': String(pick.has(a.id)),
            onclick: (e: any) => {
              if (pick.has(a.id)) pick.delete(a.id);
              else pick.add(a.id);
              e.currentTarget.setAttribute('aria-pressed', String(pick.has(a.id)));
              A.ui('tick');
            },
          },
          h('i', { 'aria-hidden': 'true' }),
          h('span', a.name),
        ),
      );
  const finish = () => {
    const a = [...pick],
      had = !!(S as any).prog;
    (S as any).seen.aims = true;
    if (pace !== perWeek()) setPerWeek(pace);
    if (had && was !== a.join()) {
      setAims(a);
      toast(
        a.length
          ? `The next two weeks are mostly about ${list(a.slice(0, 3).map(aimText))}.`
          : 'Back to the usual order.',
      );
    } else {
      (S as any).focus = a;
      save();
    }
    then();
  };
  /** Laying out ninety days takes a moment, so the button says so first. */
  const done = (e: any) => {
    e.currentTarget.disabled = true;
    e.currentTarget.textContent = 'One second';
    setTimeout(finish, 40);
  };
  const days = [2, 3, 4, 5, 6, 7],
    seg = h('div.seg', { role: 'group', 'aria-label': 'Days a week' }) as HTMLElement,
    draw = () => {
      clear(seg);
      add(
        seg,
        days.map(n =>
          h(
            'button',
            {
              'aria-pressed': String(n === pace),
              onclick: () => {
                pace = n;
                draw();
                (seg.children[days.indexOf(n)] as HTMLElement).focus();
                A.ui('tick');
              },
            },
            String(n),
          ),
        ),
      );
    };
  draw();
  const back1 =
    first && typeof (app as any).begin2 === 'function'
      ? h('button.btn.ghost', { onclick: () => (app as any).begin2(true) }, 'Back')
      : first
        ? null
        : h('button.btn.ghost', { onclick: () => then() }, 'Never mind');
  step(
    first ? 'focusStep' : 'aims',
    first,
    'What do you want to work on?',
    [
      h(
        'p.lead',
        'Pick as many as you want. They come first, and you\u2019ll still get to everything else. You can change it any time.',
      ),
      grid,
      first
        ? null
        : [
            h(
              'div.set',
              h(
                'div',
                h('b', 'Days a week'),
                h('small', 'Weeks count, not days in a row. If you miss a day, nothing\u2019s lost.'),
              ),
              seg,
            ),
            remindRow(),
          ],
    ],
    [
      back1,
      first
        ? h(
            'button.link',
            {
              onclick: (e: any) => {
                pick.clear();
                done(e);
              },
            },
            'I\u2019m not sure yet',
          )
        : null,
      h('button.btn', { 'data-focus': '1', onclick: done }, first ? 'That\u2019s it' : 'Save'),
    ],
  );
}

// ---------- reminders ----------
/** The Mac app does the reminding. In a browser there's nobody to do it, so the setting isn't there. */
export const canRemind = () => mac.reminders;
/**
 * Tells the app when to remind and what to say. It plans two weeks ahead, so this runs every time the game opens and
 * after every day.
 */
export function remindLater() {
  if (!canRemind()) return;
  const d = S.day,
    text =
      d > 90
        ? 'One simulation, and whatever is due.'
        : isDark(d)
          ? `Day ${d}: look back at your week. About 20 minutes.`
          : `Day ${d} is ready. About 25 minutes, or ten if that\u2019s all you have.`;
  askMac({ do: 'remind', at: (S as any).remind || null, text, skipToday: S.days.includes(dkey()) });
}
/**
 * The setting. Off until somebody turns it on. It's on the "What do you want to work on?" page, and Settings can show
 * it too.
 */
export function remindRow(): HTMLElement | null {
  if (!canRemind()) return null;
  const time = h('input', {
      type: 'time',
      value: (S as any).remind || '19:30',
      'aria-label': 'Remind me at',
    }) as HTMLInputElement,
    seg = h('div.seg', { role: 'group', 'aria-label': 'Remind me' }) as HTMLElement,
    no = h('small.nope', { hidden: true }) as HTMLElement;
  const set = (at: string | null) => {
    (S as any).remind = at;
    save();
    remindLater();
  };
  time.addEventListener('change', () => {
    if (time.value && (S as any).remind) set(time.value);
  });
  const draw = () => {
    const on = !!(S as any).remind;
    time.hidden = !on;
    clear(seg);
    add(
      seg,
      [
        [false, 'Off'],
        [true, 'On'],
      ].map(([v, n]) =>
        h(
          'button',
          {
            'aria-pressed': String(v === on),
            onclick: () => {
              set(v ? time.value || '19:30' : null);
              no.hidden = true;
              draw();
              (seg.children[+(v as boolean)] as HTMLElement).focus();
              A.ui('tick');
              say(v ? 'Reminder on' : 'Reminder off');
            },
          },
          n as string,
        ),
      ),
    );
  };
  draw();
  const stop = onMac(x => {
    if (!seg.isConnected) return stop();
    if (x.reminder !== 'denied') return;
    (S as any).remind = null;
    save();
    draw();
    no.hidden = false;
    clear(no);
    add(no, [
      'macOS is blocking notifications for this game. ',
      h('button.link', { onclick: () => askMac({ do: 'notifications' }) }, 'Open the settings'),
    ]);
  });
  return h(
    'div.set',
    h(
      'div',
      h('b', 'Remind me'),
      h(
        'small',
        'Once a day at the time you pick, also when the game is closed. Not on days you\u2019ve already played.',
      ),
      no,
    ),
    h('div.ways.rrow', time, seg),
  );
}
