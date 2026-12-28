/**
 * Today: the panel next to the brain, and everything you can do to today's list. What belongs on a day is decided in
 * core/plan.ts.
 */
import { add, clear, h, plural, say } from '../core/dom';
import * as A from '../core/audio';
import { isDark, needsKids, needsPartner, themeOf, weekOf } from '../data/program';
import {
  Today,
  aims,
  canAdvance,
  canSwap,
  home,
  itemMinutes,
  ninety,
  nextDay,
  S,
  save,
  sceneBy,
  shortDay,
  SKILL,
  skip,
  swap,
  todayList,
  weeks,
} from '../core/state';
import { drill, dueNow, PROGRAM_DRILLS } from '../drills';
import { nice } from '../scene/player';
import { app } from './app';
import { remindLater } from './days';

/**
 * Today's list, made when somebody first looks at it. When every word is learned and nothing is due, it doesn't say
 * "Due today".
 */
export function today(): Today {
  const t = todayList(PROGRAM_DRILLS);
  if (t.items.includes('due') && !t.complete.includes('due') && !Object.values(dueNow()).some(L => L.length))
    t.items = t.items.filter(i => i !== 'due');
  return t;
}
const mins = (id: string) => drill(id).mins;
export const minutesOf = (items: string[]) => items.reduce((a, i) => a + itemMinutes(i, mins), 0);

/** What a thing on the list is called, and a few words about it. */
export function itemName(i: string): [string, string] {
  const [k, id] = i.split(':'),
    m = `${itemMinutes(i, mins)} min`,
    s = id && sceneBy(id);
  if (s)
    return [
      nice(s.title),
      k === 'moment'
        ? `Just the moment that went wrong, ${m}`
        : k === 'back'
          ? `Try this one again, ${m}`
          : k === 'again'
            ? `One more time, ${m}`
            : `${sceneKind(s)}, ${m}`,
    ];
  if (k === 'drill') return [drill(id).name, `${SKILL[drill(id).skill].name} drill, ${m}`];
  if (k === 'due') return ['Due today', `${dueText()}, ${m}`];
  if (k === 'test') return ['Baseline test', `Short parts, ${m}. Stop whenever you want`];
  if (k === 'breath') return ['Breathe', `Warm-up, ${m}`];
  if (k === 'week') return ['Your week', `Look back, ${m}`];
  return ['Wrap up', `One question and your plans, ${m}`];
}
/** Part two of a story, practice for a life you don't have yet, somebody else's shoes, or just a simulation. */
function sceneKind(s: any): string {
  const h = home(),
    t = S.today as Today | null,
    old = t?.for?.[s.id]?.map(sceneBy).filter(Boolean)[0];
  if ((!h.partner && needsPartner(s)) || (!h.kids && needsKids(s))) return 'Practice for later';
  if (s.story?.name) return `Part ${s.story.part} of ${s.story.name}`;
  if (old) return `Like ${nice(old.title)}`; // it stands in for one that went badly
  return s.quick ? 'Quick one' : 'Simulation';
}
function dueText(): string {
  const d = dueNow(),
    L = [
      d.words.length && plural(d.words.length, 'word'),
      d.facts.length && plural(d.facts.length, 'fact'),
      d.args.length && plural(d.args.length, 'argument'),
    ].filter(Boolean);
  return L.length ? L.join(' and ') : 'A few new words';
}

/** Ninety ticks: how far in you are. */
const ticks = (d: number) =>
  h(
    'div.days',
    { role: 'img', 'aria-label': `Day ${Math.min(90, d)} of 90` },
    Array.from({ length: 90 }, (_, i) =>
      h('i', { class: (S.done[i + 1] ? 'd' : i + 1 === d ? 'n' : '') + (i % 7 === 6 ? ' w' : '') }),
    ),
  );
/** "2 of 4 days this week." Nothing before the first day, because there's nothing to count yet. */
export function weekText(): string {
  const w = weeks();
  return !S.days.length
    ? ''
    : w.now >= w.need
      ? `Week done: ${plural(w.now, 'day')}.`
      : `${w.now} of ${w.need} days this week.`;
}

/** The panel. It draws itself again whenever the list changes. */
export function todayPanel(): HTMLElement {
  const box = h('aside.sheet.call.tdy', { 'aria-label': 'Today' }) as HTMLElement;
  let editing = false,
    note = '',
    before: string | null = null;
  const keepCopy = () => {
    before = JSON.stringify([(S as any).prog, S.today]);
  };
  const undo = () => {
    const [prog, t] = JSON.parse(before!);
    (S as any).prog = prog;
    S.today = t;
    before = null;
    note = '';
    save(true);
    draw();
  };
  /** One change to the list, with a way back. */
  const change = (f: () => string) => {
    keepCopy();
    note = f();
    save();
    A.ui('tick');
    draw();
    say(note);
  };

  const row = (i: string, t: Today, next: string | undefined) => {
    const [name, about] = itemName(i),
      done = t.complete.includes(i),
      fixed = done || i === 'notes' || i === 'week';
    return h(
      'li',
      { class: done ? 'dn' : i === next ? 'nx' : '' },
      h('span.ck', { 'aria-hidden': 'true' }),
      h('div', h('b', name), h('small', done ? 'Done' : about)),
      editing && !fixed
        ? h(
            'div.tch',
            canSwap(i)
              ? h(
                  'button.link',
                  {
                    'aria-label': `Swap ${name}`,
                    onclick: () =>
                      change(() => {
                        const n = swap(i, PROGRAM_DRILLS);
                        return n ? `Now it\u2019s ${itemName(n)[0]}.` : 'There\u2019s nothing else that fits today.';
                      }),
                  },
                  'Swap',
                )
              : null,
            h(
              'button.link',
              {
                'aria-label': `Skip ${name}`,
                onclick: () =>
                  change(() => {
                    const d = skip(i);
                    return d ? `${name} moved to day ${d}.` : `${name} is off today\u2019s list.`;
                  }),
              },
              'Skip',
            ),
          )
        : null,
    );
  };
  const list = (t: Today) => {
    const left = t.items.filter(i => !t.complete.includes(i)),
      next = left[0],
      spot = S.spot && sceneBy(S.spot.id),
      about = minutesOf(left);
    const start = !next
      ? 'Finish the day'
      : t.complete.length
        ? 'Keep going'
        : S.day === 1
          ? 'Start day one'
          : S.set.limits
            ? 'Start today'
            : `Start day ${S.day}`;
    return h(
      'div.todo',
      { class: editing ? 'ed' : '' },
      editing && !t.short
        ? h(
            'button.chip.ten',
            {
              onclick: () =>
                change(() => {
                  shortDay(PROGRAM_DRILLS, mins);
                  editing = false;
                  return 'Ten minutes. The rest moved to other days.';
                }),
            },
            'I only have ten minutes',
          )
        : null,
      h(
        'ol.items',
        { tabindex: '-1' },
        t.items.map(i => row(i, t, next)),
      ),
      note ? h('p.small.tnote', note, ' ', before ? h('button.link', { onclick: undo }, 'Undo') : null) : null,
      editing
        ? h(
            'button.btn.ghost',
            {
              onclick: () => {
                editing = false;
                note = '';
                draw();
              },
            },
            'Done',
          )
        : h('button.btn', { onclick: () => app.runToday(), 'data-focus': spot ? undefined : '1' }, start),
      editing
        ? null
        : h(
            'p.small.todayfoot',
            h('span', next ? `About ${about} minutes. ` : '', weekText()),
            next
              ? h(
                  'button.link',
                  {
                    onclick: () => {
                      editing = true;
                      note = '';
                      draw();
                      (box.querySelector('.tch button, .ten') as HTMLElement)?.focus();
                    },
                  },
                  'Change today',
                )
              : null,
          ),
    );
  };
  /** A day that's over, or one that isn't open yet. */
  const still = (text: string, ...buttons: HTMLElement[]) => h('div', h('p.tstill', text), h('div.col', buttons));
  const btn = (name: string, f: () => void, main = false) =>
    h('button.btn' + (main ? '' : '.ghost'), { onclick: f, 'data-focus': main ? '1' : undefined }, name);

  function draw() {
    const d = S.day,
      spot = S.spot && sceneBy(S.spot.id) ? S.spot : null,
      t = today(),
      theme = themeOf(weekOf(d)),
      started = t.complete.length > 0;
    const again = !!S.done[d] && !started,
      wait = !again && !canAdvance() && !started && d > 1,
      to = nextDay(d);
    const go = () => {
      S.day = to;
      S.today = null;
      save();
      draw();
    };
    const body = again
      ? still(
          `You\u2019ve already done day ${d}.`,
          btn(to > 90 ? 'Go on after the ninety' : `Go to day ${to}`, go, true),
          btn('Do it again', () => {
            S.today = null;
            app.runToday();
          }),
        )
      : wait
        ? still(
            `That\u2019s it for today. Day ${d} opens tomorrow, because spacing it out is what makes it stick.`,
            btn('Open it early anyway', () => app.runToday()),
          )
        : list(t);
    clear(box);
    add(box, [
      h('h2.dayno', `Day ${d}`),
      ticks(d),
      spot
        ? h(
            'div.spot',
            h('p', 'You were in the middle of ', h('b', nice(sceneBy(spot.id).title)), '.'),
            h(
              'div.ways',
              h('button.btn.sm', { 'data-focus': '1', onclick: () => app.resume() }, 'Pick it up there'),
              h(
                'button.link',
                {
                  onclick: () => {
                    S.spot = null;
                    save();
                    draw();
                  },
                },
                'Never mind',
              ),
            ),
          )
        : null,
      editing
        ? null
        : h(
            'p.theme',
            isDark(d)
              ? 'Nothing new today. Look back at your week instead.'
              : d > 90
                ? [h('b', 'After the ninety. '), 'One simulation a day, and what\u2019s due.']
                : [h('b', theme.name + '. '), theme.line],
          ),
      body,
      !editing && !again && !wait && !(S as any).seen.aims && !aims().length && d < 90
        ? h(
            'p.small.tnow',
            'You can say what you want to work on, and it comes first. ',
            h('button.link', { onclick: () => app.aims() }, 'Pick'),
          )
        : null,
    ]);
  }
  ninety();
  draw();
  if (!reminded) {
    reminded = true;
    remindLater();
  }
  return box;
}
/** Once every time the game is opened, because the app only plans two weeks ahead. */
let reminded = false;
