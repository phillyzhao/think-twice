/**
 * "Somebody who knows you": you hand the computer to a person who knows you, they answer eight quick questions about how you've been lately, and you
 * see that next to what you said about yourself. Again in a month, and with as many people as you like.
 *
 * Two people use this, so it has to be kind to both. They answer alone. They decide what you see, and whatever they don't want to show you is never
 * saved, not even hidden somewhere. If they'd rather not, it only says there are no answers this time, and never why.
 */
import { clear, h, Kid, plural, say, wait } from '../core/dom';
import * as A from '../core/audio';
import { S, save } from '../core/state';
import { app, back, page } from './app';
import { explain } from './explain';
import { drop, drops, helpList, show } from './shell';
import { doubleClick } from './test-run';
import { testCard } from './tests';

/** The eight things, one for each Heart skill. `them` is what they get asked about you, `me` is the same question about yourself. */
const ASK: { id: string; name: string; them: string; me: string; well: string; more: string }[] = [
  {
    id: 'calm',
    name: 'Staying calm',
    them: 'stay calm when something went wrong?',
    me: 'stay calm when something went wrong?',
    well: 'You stay calm when something goes wrong.',
    more: 'Staying calm when something goes wrong.',
  },
  {
    id: 'empathy',
    name: 'Listening',
    them: 'really listen when you were talking?',
    me: 'really listen when somebody was talking to you?',
    well: 'You really listen.',
    more: 'Really listening.',
  },
  {
    id: 'candor',
    name: 'Being honest',
    them: 'tell you the truth, even when it was awkward?',
    me: 'tell somebody the truth, even when it was awkward?',
    well: 'You tell the truth, even when it\u2019s awkward.',
    more: 'Telling the truth, even when it\u2019s awkward.',
  },
  {
    id: 'repair',
    name: 'Owning up',
    them: 'say so when they messed up?',
    me: 'say so when you messed up?',
    well: 'You say so when you mess up.',
    more: 'Saying so when you mess up.',
  },
  {
    id: 'notice',
    name: 'Noticing',
    them: 'notice when you weren\u2019t okay?',
    me: 'notice when somebody wasn\u2019t okay?',
    well: 'You notice when somebody\u2019s not okay.',
    more: 'Noticing when somebody\u2019s not okay.',
  },
  {
    id: 'perspective',
    name: 'Seeing the other side',
    them: 'try to see it your way when you two didn\u2019t agree?',
    me: 'try to see it their way when you didn\u2019t agree with somebody?',
    well: 'You try to see it the other person\u2019s way.',
    more: 'Trying to see it the other person\u2019s way.',
  },
  {
    id: 'limits',
    name: 'Saying no',
    them: 'say no in a normal way, without getting mad about it?',
    me: 'say no in a normal way, without getting mad about it?',
    well: 'You can say no without getting mad.',
    more: 'Saying no without getting mad.',
  },
  {
    id: 'courage',
    name: 'Bringing things up',
    them: 'bring up something hard instead of avoiding it?',
    me: 'bring up something hard instead of avoiding it?',
    well: 'You bring up hard things instead of avoiding them.',
    more: 'Bringing up hard things instead of avoiding them.',
  },
];
export const SCALE = ['Almost never', 'Not much', 'Sometimes', 'Often', 'Almost always'];

/** 0 to 4 for each question, or null when they skipped it. */
type Answers = (number | null)[];
/** One time somebody answered. Either all of it, or only the two things they wanted to say. */
interface Round {
  t: number;
  all?: Answers;
  well?: string;
  more?: string;
  note?: string;
}
interface Person {
  id: string;
  name: string;
  asked: number;
  rounds: Round[];
}
interface Knows {
  people: Person[];
  me: { t: number; all: Answers }[];
}
/** Read as if anything in it could be missing or damaged. */
function store(): Knows {
  const k = (S as any).knows,
    eight = (a: any) => Array.isArray(a) && a.length === ASK.length;
  const people = (Array.isArray(k?.people) ? k.people : []).filter((p: any) => p && typeof p.name === 'string' && Array.isArray(p.rounds));
  for (const p of people) p.rounds = p.rounds.filter((r: any) => r && (eight(r.all) || r.well || r.more));
  return ((S as any).knows = { people, me: (Array.isArray(k?.me) ? k.me : []).filter((x: any) => x && eight(x.all)) });
}
const DAY = 864e5,
  MONTH = 28 * DAY;
/** What you said about yourself still counts for this long. After that you answer again first. */
const FRESH = 7 * DAY;
const date = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
const list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const me = () => S.player.name || '';

// ---------- the Tests page ----------
export function knowsCard(): HTMLElement {
  const { people } = store(),
    answered = people.filter(p => p.rounds.length),
    due = answered.filter(p => Date.now() - p.asked > MONTH).sort((a, b) => a.asked - b.asked)[0];
  if (due)
    return testCard(
      'Somebody who knows you',
      `It\u2019s been ${plural(Math.round((Date.now() - due.asked) / DAY / 7), 'week')} since ${due.name} answered. Ask again, and see if anything changed.`,
      h('button.btn', { onclick: () => start(due) }, `Ask ${due.name} again`),
      h('button.link', { onclick: () => knowsPage() }, 'What they said'),
    );
  if (answered.length)
    return testCard(
      'Somebody who knows you',
      `${list(answered.map(p => p.name))} answered about you. Ask again in a month, or ask somebody else.`,
      h('button.btn', { onclick: () => knowsPage() }, 'What they said'),
    );
  return testCard(
    'Somebody who knows you',
    'Hand the computer to somebody who knows you. Eight quick questions about how you\u2019ve been lately.',
    h('button.btn', { onclick: () => knowsPage() }, 'Ask somebody'),
  );
}

// ---------- the page ----------
const tips = () => [
  drop('Who to ask, and how', null, [
    h(
      'p',
      'Another adult who sees a lot of you and can be straight with you. Your partner, a friend, your sister. Not your kids, and not somebody who works for you. They can\u2019t really say no to you.',
    ),
    h(
      'p',
      'Ask when things are good between you, not in the middle of something. Tell them they can say no, and be okay with it if they do. Then leave the room.',
    ),
  ]),
  drop('Who can see it', null, [
    h('p', 'Only the two of you. It all stays on this computer.'),
    h('p', 'They decide what you get to see. Anything they don\u2019t want to show you isn\u2019t saved at all.'),
  ]),
];
export function knowsPage(id?: string) {
  const k = store(),
    people = k.people.filter(p => p.rounds.length),
    who = people.find(p => p.id === id) || people[people.length - 1];
  if (!who) {
    const waiting = k.people.filter(p => Date.now() - p.asked < DAY / 2).pop();
    return page(
      'tests',
      'Somebody who knows you',
      'kpage',
      h('p.lead', 'The game only sees how you do in the game. The people in your life see the rest.'),
      waiting
        ? h(
            'p.cn',
            `There are no answers from ${waiting.name}. That can have all kinds of reasons, so don\u2019t ask why. You can try again another time, or ask somebody else.`,
          )
        : null,
      h(
        'ol.ksteps',
        h('li', h('b', 'You go first. '), 'Eight quick questions about how you\u2019ve been lately.'),
        h('li', h('b', 'Then hand over the computer. '), 'They answer the same eight about you, alone.'),
        h('li', h('b', 'They decide what you see. '), 'All of it, just two things, or nothing.'),
      ),
      h(
        'div.runs',
        h('button.btn', { onclick: () => start(), 'data-focus': '1' }, waiting ? 'Ask somebody else' : 'Start'),
        h('button.link', { onclick: () => app.tests() }, 'Back to the tests'),
      ),
      drops(...tips()),
    );
  }
  page(
    'tests',
    'Somebody who knows you',
    'kpage',
    people.length > 1
      ? h(
          'div.ways.kwho',
          { role: 'group', 'aria-label': 'Who' },
          people.map(p =>
            h('button.chip', { class: p === who ? 'on' : '', 'aria-pressed': String(p === who), onclick: () => knowsPage(p.id) }, p.name),
          ),
        )
      : null,
    results(who, k),
    h(
      'div.runs',
      h('button.btn', { onclick: () => start(who) }, `Ask ${who.name} again`),
      h('button.btn.ghost', { onclick: () => start() }, 'Ask somebody else'),
      h('button.link', { onclick: () => app.tests() }, 'Back to the tests'),
    ),
    drops(
      people.filter(p => latest(p)).length > 1 ? together(people, k) : null,
      drop('What to do with this', null, [
        h(
          'p',
          'Say thanks, and leave it at that for today. Don\u2019t argue with it. If something stings, wait until tomorrow, and then ask for one example. Just listen to it.',
        ),
        h('p', 'Pick one thing from the list, and tell them you\u2019re working on it.'),
        h(
          'p',
          'One step up or down can just be the day somebody had. Two steps mean something, and so do a lot of small ones in the same direction.',
        ),
      ]),
      ...tips(),
      drop('Delete these answers', null, [
        h('p', `This erases everything ${who.name} said. You can\u2019t undo it.`),
        h(
          'div.runs',
          h(
            'button.btn.sm.ghost',
            {
              onclick: () => {
                const all = store();
                all.people = all.people.filter(p => p.id !== who.id);
                save(true);
                A.ui('tick');
                knowsPage();
              },
            },
            `Delete what ${who.name} said`,
          ),
        ),
      ]),
    ),
  );
}

/** The last time they let you see all eight. */
const latest = (p: Person) => p.rounds.filter(r => r.all).pop();
const mean = (a: Answers) => {
  const b = a.filter((x): x is number => x !== null);
  return b.length ? b.reduce((x, y) => x + y, 0) / b.length : 0;
};
/** What you said about yourself closest to that day. */
const mineAt = (k: Knows, t: number) => k.me.slice().sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]?.all || ASK.map(() => null);
function results(p: Person, k: Knows): Kid[] {
  const now = p.rounds[p.rounds.length - 1],
    full = p.rounds.filter(r => r.all),
    last = full[full.length - 1],
    before = full.length > 1 ? full[full.length - 2] : null;
  return [
    now.all
      ? null
      : h(
          'div.kshort',
          h('p.lead', `What ${p.name} wanted you to know:`),
          now.well ? h('p', h('b', 'You do this well. '), now.well) : null,
          now.more ? h('p', h('b', `${p.name} would like more of this. `), now.more) : null,
        ),
    now.note ? h('blockquote.knote', h('p', now.note), h('footer', `${p.name}, ${date(now.t)}`)) : null,
    last
      ? [
          h('p.lead', now.all ? gap(p.name, last.all!, mineAt(k, last.t)) : `All eight answers from ${date(last.t)}:`),
          now.all && stings(last.all!, mineAt(k, last.t)) ? h('p', 'If that stings a little, that\u2019s normal. They trusted you with it.') : null,
          before ? h('p', since(before, last)) : null,
          rows(
            mineAt(k, last.t),
            last.all!,
            p.name,
            before ? { mine: mineAt(k, before.t), theirs: before.all! } : null,
            before ? date(before.t) : '',
          ),
        ]
      : null,
  ];
}
/** Where the two of you see it differently, in a sentence. */
function gap(name: string, theirs: Answers, mine: Answers): string {
  const d = ASK.map((a, i) => ({ n: a.name.toLowerCase(), d: theirs[i] === null || mine[i] === null ? 0 : theirs[i]! - mine[i]! })),
    more = d
      .filter(x => x.d >= 1)
      .sort((a, b) => b.d - a.d)
      .slice(0, 2)
      .map(x => x.n),
    less = d
      .filter(x => x.d <= -1)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .map(x => x.n);
  if (!more.length && !less.length) return `${name} sees you pretty much the way you see yourself.`;
  if (!less.length) return `${name} puts you higher than you put yourself, most of all on ${list(more)}.`;
  if (!more.length) return `${name} puts you lower than you put yourself, most of all on ${list(less)}.`;
  return `${name} puts you higher than you do on ${list(more)}, and lower on ${list(less)}.`;
}
/** Somebody sees you clearly lower than you see yourself, somewhere or all over. */
const stings = (theirs: Answers, mine: Answers) =>
  mean(theirs) <= mean(mine) - 0.6 || theirs.some((v, i) => v !== null && mine[i] !== null && v <= mine[i]! - 2);
/** What changed since last time. Single steps are too small to make a sentence out of. */
function since(before: Round, now: Round): string {
  const d = ASK.map((a, i) => ({ n: a.name.toLowerCase(), d: now.all![i] === null || before.all![i] === null ? 0 : now.all![i]! - before.all![i]! })),
    up = d.filter(x => x.d >= 2).map(x => x.n),
    down = d.filter(x => x.d <= -2).map(x => x.n),
    all = mean(now.all!) - mean(before.all!),
    when = date(before.t);
  if (up.length || down.length)
    return [
      up.length ? `What went up a lot since ${when}: ${list(up)}.` : '',
      down.length ? `What went down a lot since ${when}: ${list(down)}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  return all >= 0.4
    ? `Almost everything went up a little since ${when}.`
    : all <= -0.4
      ? `Almost everything went down a little since ${when}.`
      : `Not much changed since ${when}.`;
}
const spot = (v: number) => 6 + (v / 4) * 88 + '%';
/** Eight lines from "almost never" to "almost always": yellow is you, blue is them. Rings are last time. */
function rows(mine: Answers, theirs: Answers, name: string, was: { mine: Answers; theirs: Answers } | null, when: string): HTMLElement {
  const words = (v: number | null) => (v === null ? 'no answer' : SCALE[Math.round(v)].toLowerCase());
  return h(
    'div.krows',
    h(
      'div.legend',
      h('span', h('i.kd.me'), 'You'),
      h('span', h('i.kd.them'), name),
      was ? h('span', h('i.kd.ring'), when) : null,
      h('button.asks', { type: 'button', onclick: (e: Event) => explain('knows', e.currentTarget as Element) }, 'What is this?'),
    ),
    ASK.map((a, i) => {
      const m = mine[i],
        t = theirs[i],
        same = m !== null && t !== null && Math.abs(m - t) < 0.3,
        wm = was?.mine[i] ?? null,
        wt = was?.theirs[i] ?? null;
      const tip = `${a.name}. You: ${words(m)}. ${name}: ${words(t)}.${was && wt !== null ? ` ${when}: ${words(wt)}.` : ''}`;
      const ring = (v: number | null, now: number | null, cls: string) =>
        v === null || now === null || Math.abs(v - now) < 0.3
          ? null
          : [
              h('i', { class: 'kline ' + cls, style: { left: spot(Math.min(v, now)), width: (Math.abs(v - now) / 4) * 88 + '%' } }),
              h('u', { class: 'ring ' + cls, style: { left: spot(v) } }),
            ];
      return h(
        'div.krow',
        { tabindex: 0, role: 'img', title: tip, 'aria-label': tip },
        h('span', a.name),
        h(
          'div.ktrack',
          SCALE.map((_, j) => h('i.ktick', { style: { left: spot(j) } })),
          ring(wm, m, 'me'),
          ring(wt, t, 'them'),
          m === null ? null : h('u', { class: 'me' + (same ? ' beside' : ''), style: { left: spot(m) } }),
          t === null ? null : h('u', { class: 'them' + (same ? ' beside' : ''), style: { left: spot(t) } }),
        ),
      );
    }),
    h('div.kfoot', h('span', SCALE[0]), h('span', SCALE[2]), h('span', SCALE[4])),
  );
}
/** Everybody's latest answers in one picture. */
function together(people: Person[], k: Knows): HTMLElement {
  const all = people.map(latest).filter(Boolean) as Round[],
    avg = ASK.map((_, i) => {
      const v = all.map(r => r.all![i]).filter((x): x is number => x !== null);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    });
  return drop('Everybody together', plural(all.length, 'person', 'people'), [
    h('p', 'The average of everybody who let you see all their answers, the last time each of them did.'),
    rows(mineAt(k, all[all.length - 1].t), avg, 'Them', null, ''),
  ]);
}

// ---------- asking ----------
/** One step on an empty screen: no menu, so nobody ends up somewhere that isn't theirs. `who` is "you", or "them" for the other person. */
function screen(who: 'you' | 'them', ...k: Kid[]) {
  back();
  show('knows', h('div', { class: 'kscreen for-' + who }, h('div.kbox', k)), 'dim scroll');
}
const step = (n: number, of: number) =>
  h(
    'div.kdots',
    { role: 'img', 'aria-label': `Question ${n + 1} of ${of}` },
    Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'been' : i === n ? 'now' : '' })),
  );

function start(p?: Person) {
  if (p) return first(p);
  const name = h('input', {
    type: 'text',
    maxlength: 24,
    autocomplete: 'off',
    placeholder: 'Their name, or what you call them',
    'aria-label': 'Their name, or what you call them',
  }) as HTMLInputElement;
  const go = () => {
    const n = name.value.trim();
    if (!n) return name.focus();
    const k = store(),
      had = k.people.find(x => x.name.toLowerCase() === n.toLowerCase());
    first(had || { id: 'p' + Date.now().toString(36), name: n, asked: 0, rounds: [] });
  };
  screen(
    'you',
    h('h1', 'Who are you going to ask?'),
    h('p', 'Another adult who sees a lot of you. Not your kids, and not somebody who works for you, because they can\u2019t really say no.'),
    h(
      'form.kname',
      {
        onsubmit: (e: Event) => {
          e.preventDefault();
          go();
        },
      },
      name,
      h('button.btn', { type: 'submit' }, 'Go on'),
    ),
    h('button.link', { onclick: () => knowsPage() }, 'Never mind'),
  );
  setTimeout(() => name.focus(), 90);
}
/** You answer first, about yourself, unless you did that this week. */
async function first(p: Person) {
  const k = store(),
    last = k.me[k.me.length - 1];
  if (last && Date.now() - last.t < FRESH) return handOver(p);
  screen(
    'you',
    h('h1', 'You first'),
    h('p', `Eight quick questions about how you\u2019ve been in the last month. ${p.name} won\u2019t see what you say.`),
    h(
      'button.btn',
      {
        'data-focus': '1',
        onclick: async () => {
          const a = await questions(
            'you',
            'In the last month, how often did you\u2026',
            ASK.map(x => x.me),
            () => knowsPage(),
          );
          if (!a) return;
          const all = store();
          all.me.push({ t: Date.now(), all: a });
          if (all.me.length > 60) all.me.shift();
          save(true);
          handOver(p);
        },
      },
      'Start',
    ),
    h('button.link', { onclick: () => knowsPage() }, 'Never mind'),
  );
}
/** Eight questions, one at a time. Comes back empty when they stop. */
function questions(who: 'you' | 'them', lead: string, ask: string[], stop: () => void): Promise<Answers | null> {
  return new Promise(res => {
    const got: Answers = [],
      count = h('div'),
      q = h('h1'),
      opts = h('div.kopts'),
      prev = h(
        'button.link',
        {
          onclick: () => {
            got.pop();
            draw();
          },
        },
        'Go back one',
      );
    let busy = false,
      since = 0;
    const end = (a: Answers | null) => {
      removeEventListener('keydown', key);
      res(a);
      if (!a) stop();
    };
    const take = async (v: number | null) => {
      if (busy) return;
      busy = true;
      A.ui('tick');
      if (v !== null) opts.children[v]?.classList.add('on');
      await wait(v === null ? 0 : 170);
      busy = false;
      got.push(v);
      got.length < ask.length ? draw() : end(got.slice());
    };
    const click = (v: number | null) => (e: MouseEvent) => doubleClick(e, since) || take(v);
    const draw = () => {
      since = performance.now();
      const i = got.length;
      clear(count).append(step(i, ask.length));
      q.textContent = ask[i];
      clear(opts);
      SCALE.forEach((t, v) => opts.append(h('button.kopt', { onclick: click(v) }, h('b', { 'aria-hidden': 'true' }, String(v + 1)), h('span', t))));
      prev.hidden = !i;
      say(`${lead} ${ask[i]}`);
    };
    const key = (e: KeyboardEvent) => {
      if (!opts.isConnected) return removeEventListener('keydown', key);
      if (e.metaKey || e.ctrlKey || e.repeat) return;
      const n = +e.key;
      if (n >= 1 && n <= 5) void take(n - 1);
    };
    addEventListener('keydown', key);
    screen(
      who,
      count,
      h('p.klead', lead),
      q,
      opts,
      h(
        'div.kunder',
        prev,
        h('button.link', { onclick: click(null) }, who === 'you' ? 'Skip this one' : 'I don\u2019t know, skip it'),
        h('button.link', { onclick: () => end(null) }, 'Stop'),
      ),
    );
    draw();
  });
}
function handOver(p: Person) {
  screen(
    'you',
    h('h1', `Now give the computer to ${p.name}`),
    h('p', 'Then go somewhere you can\u2019t see the screen. It takes them about two minutes, and they\u2019ll call you when they\u2019re done.'),
    h('p.small', 'Tell them they can skip any question, or all of them.'),
    h('button.btn', { onclick: () => hello(p) }, `I\u2019m ${p.name}, I\u2019ve got it`),
    h('button.link', { onclick: () => knowsPage() }, 'Not now'),
  );
}
/** From here on it's the other person at the computer. */
function hello(p: Person) {
  const you = me(),
    unsafe = h(
      'details.kquiet',
      h('summary', 'What if I don\u2019t feel safe with them?'),
      h(
        'div',
        h(
          'p',
          'Then you don\u2019t have to do this. Press \u201cI\u2019d rather not,\u201d or answer anything you want and pick \u201cNothing\u201d at the end. It never says why.',
        ),
        helpList('dv'),
      ),
    );
  screen(
    'them',
    h('h1', `Hi, ${p.name}`),
    h(
      'p',
      `${you || 'The person who gave you this'} wants to know how they\u2019ve been lately. Not how they do in a game, but how they\u2019ve been with you.`,
    ),
    h(
      'ul.kpoints',
      h('li', 'It\u2019s eight quick questions. You can skip any of them.'),
      h('li', 'At the end, you decide what they get to see. What you don\u2019t want to show them isn\u2019t saved.'),
      h('li', 'Make sure nobody\u2019s looking over your shoulder.'),
    ),
    h(
      'button.btn',
      {
        'data-focus': '1',
        onclick: async () => {
          const a = await questions(
            'them',
            `In the last month, how often did ${you || 'they'}\u2026`,
            ASK.map(x => x.them),
            () => goodbye(p),
          );
          if (a) sharing(p, a);
        },
      },
      'Start',
    ),
    h('button.link', { onclick: () => goodbye(p) }, 'I\u2019d rather not'),
    unsafe,
  );
}
/** They pick what you see. Only that gets saved. */
function sharing(p: Person, a: Answers) {
  const you = me() || 'They',
    told = a
      .map((v, i) => ({ v, i }))
      .filter((x): x is { v: number; i: number } => x.v !== null)
      .sort((x, y) => y.v - x.v),
    high = told[0],
    low = told[told.length - 1],
    two = told.length > 1 && high.v > low.v;
  const note = h('textarea', {
    rows: 2,
    maxlength: 280,
    placeholder: 'You don\u2019t have to write anything.',
    'aria-label': 'Something you want to tell them',
  }) as HTMLTextAreaElement;
  const done = (r: Omit<Round, 't'> | null) => {
    if (r) {
      const text = note.value.trim();
      keep(p, { t: Date.now(), ...r, ...(text ? { note: text } : {}) });
    }
    goodbye(p);
  };
  const opt = (t: string, d: Kid, f: () => void) =>
    h(
      'button.bigopt.kshare',
      {
        onclick: () => {
          A.ui('tick');
          f();
        },
      },
      h('b', t),
      h('span', d),
    );
  if (!told.length) return goodbye(p);
  screen(
    'them',
    h('h1', `What can ${me() || 'they'} see?`),
    h('label.knotebox', h('span', `Want to tell ${me() || 'them'} something? It shows up with the first two.`), note),
    opt('All of my answers', `${you} can see what you picked for each question.`, () => done({ all: a })),
    two
      ? opt(
          'Just two things',
          [`One they do well: ${ASK[high.i].name.toLowerCase()}. One you\u2019d like more of: ${ASK[low.i].name.toLowerCase()}. Nothing else.`],
          () => done({ well: ASK[high.i].well, more: ASK[low.i].more }),
        )
      : null,
    opt('Nothing', 'It\u2019ll only say there are no answers this time. Nothing you picked gets saved.', () => done(null)),
  );
}
function keep(p: Person, r: Round) {
  const k = store();
  if (!k.people.some(x => x.id === p.id)) k.people.push(p);
  const who = k.people.find(x => x.id === p.id)!;
  who.rounds.push(r);
  if (who.rounds.length > 24) who.rounds.shift();
}
/** The same last screen for everybody, whatever they answered, so nobody can tell from across the room. */
function goodbye(p: Person) {
  const k = store();
  if (!k.people.some(x => x.id === p.id)) k.people.push(p);
  const who = k.people.find(x => x.id === p.id)!,
    got = who.rounds.length && Date.now() - who.rounds[who.rounds.length - 1].t < 6e4;
  who.asked = Date.now();
  save(true);
  screen(
    'them',
    h('h1', 'That\u2019s it. Thank you.'),
    h('p', 'Your answers aren\u2019t on the screen anymore. Call them back whenever you\u2019re ready.'),
    h('button.btn', { onclick: () => returned(who, !!got) }, 'Give it back'),
  );
}
/** And it's you again. */
function returned(p: Person, got: boolean) {
  screen(
    'you',
    h('h1', 'You\u2019re back'),
    got
      ? h('p', `${p.name} took the time to do this for you. Say thank you before you look.`)
      : h(
          'p',
          `There are no answers from ${p.name} this time. That can have all kinds of reasons, so don\u2019t ask why. Just say thanks for trying.`,
        ),
    h('button.btn', { 'data-focus': '1', onclick: () => (got ? knowsPage(p.id) : app.tests()) }, got ? 'Show me' : 'Okay'),
  );
}
