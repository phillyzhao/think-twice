/** The baseline test: starting it, going on where you stopped, and what the results say. The questions themselves are in test-run.ts. */
import { h, Kid, plural, say } from '../core/dom';
import { Change, compare, Score } from '../core/measure';
import { skip } from '../core/plan';
import { gainXp, S, save, testsTaken } from '../core/state';
import { checkPins } from '../data/pins';
import { GROUPS, Part, partOf, PARTS } from '../data/parts';
import { app } from './app';
import { bandKey, bands, Line, SAYS } from './charts';
import { asks } from './explain';
import { drop, drops, modal, pinToast, show } from './shell';
import { PartResult, takePart } from './test-run';

/** A finished test. `scores` has a number for each part and how sure it is. */
export interface Taken {
  key: string;
  label: string;
  t: number;
  scores: Record<string, Score>;
  at: Record<string, number>;
}
/** Results from before the test was rebuilt don't have a `way`. They were measured differently, so they never get compared with new ones. */
const WAY = 2;
export const taken = (): Taken[] =>
  testsTaken()
    .filter((x: any) => x.way === WAY)
    .map((x: any) => ({
      key: x.key,
      label: x.label,
      t: x.t,
      at: x.at || {},
      scores: Object.fromEntries(
        Object.keys(x.parts)
          .filter(partOf)
          .map(id => [id, { v: x.parts[id], sd: x.sure?.[id] ?? 6 }]),
      ),
    }));
export const takenOldWay = () => testsTaken().filter((x: any) => x.way !== WAY);

/** A test that was started and not finished yet: every part that's done. */
interface Unfinished {
  t: number;
  day?: number;
  parts: Record<string, PartResult>;
}
export const unfinished = (): Unfinished | null => {
  const r = (S as any).run as Unfinished;
  return r && r.parts && Object.keys(r.parts).some(partOf) ? r : null;
};
const left = (r: Unfinished | null) => PARTS.filter(p => !r?.parts[p.id]);
/** Which part is next, counting from 1. */
export const nextPart = () => {
  const l = left(unfinished());
  return l.length ? PARTS.indexOf(l[0]) + 1 : PARTS.length;
};
const minutes = (parts: Part[]) => Math.max(1, Math.round((parts.reduce((a, p) => a + p.secs, 0) / 60) * 0.88));
/** About how long the whole thing takes, in minutes. */
export const ALL_OF_IT = minutes(PARTS);

interface Single {
  t: number;
  id: string;
  v: number;
  sd?: number;
  at?: number;
}
const singles = (): Single[] => {
  if (!Array.isArray((S as any).quick)) (S as any).quick = [];
  return (S as any).quick;
};
export const lastSingle = (id: string) =>
  singles()
    .filter(x => x.id === id && x.sd !== undefined)
    .pop();
/** Where the last test of this part ended, so the next one doesn't start from zero. */
function startAt(id: string): number | undefined {
  const all = [...taken().map(x => ({ t: x.t, at: x.at[id] })), ...singles().filter(x => x.id === id)]
    .filter(x => typeof x.at === 'number')
    .sort((a, b) => a.t - b.t);
  return all.pop()?.at;
}

/** Pressing Enter twice quickly shouldn't open this twice. */
let asking = false;
/** The whole test. `day` is given when it comes from the program. */
export async function runTest(day?: number) {
  if (asking) return;
  asking = true;
  const go = await askFirst(day).finally(() => (asking = false));
  await run(go, day);
}
/** What to do: 'go', 'over' (start over), 'skip' (only in the program) or 'x'. */
async function askFirst(day?: number): Promise<string> {
  const started = unfinished(),
    again = taken().length > 0;
  if (started) {
    const n = nextPart(),
      old = Date.now() - started.t > 21 * 864e5;
    return modal(done => [
      h('h2', `Go on with part ${n}?`),
      h(
        'p',
        `You finished ${PARTS.length - left(started).length} of ${PARTS.length} parts. The rest takes about ${plural(minutes(left(started)), 'minute')}.`,
      ),
      old ? h('p', 'That was a few weeks ago, so starting over might be fairer to you.') : null,
      h(
        'div.col',
        h('button.btn', { onclick: () => done('go') }, `Go on with part ${n}`),
        h('button.btn.ghost', { onclick: () => done('over') }, 'Start over'),
        // in the program, the rest of the day shouldn't have to wait for this
        h('button.btn.ghost', { onclick: () => done(day ? 'skip' : 'x') }, day ? 'Not today, go on with the day' : 'Not now'),
      ),
    ]);
  }
  return modal(done => [
    h('h2', again ? 'Take it again' : 'Baseline test'),
    h(
      'p',
      again
        ? 'The same six parts, with new questions. You can\u2019t study for it, so just go.'
        : `Six short parts, about ${ALL_OF_IT} minutes. This is where you\u2019re starting from, so later you can see what changed.`,
    ),
    h('p', 'Every part is saved when you finish it. You can stop and go on whenever you want.'),
    h(
      'div.col',
      h('button.btn', { onclick: () => done('go') }, 'Start'),
      h('button.btn.ghost', { onclick: () => done(day ? 'skip' : 'x') }, day ? 'Skip it' : 'Not now'),
    ),
  ]);
}
async function run(go: string, day?: number) {
  if (go === 'skip' && day) {
    skip('test:' + day);
    return app.runToday();
  }
  if (go === 'x') return;
  const back = () => (day ? app.hub() : app.tests());
  if (go === 'over' || !unfinished()) (S as any).run = { t: Date.now(), parts: {} };
  const test = (S as any).run as Unfinished;
  if (day) test.day = day;
  for (const part of left(test)) {
    const n = PARTS.indexOf(part) + 1,
      r = await takePart(part, `Part ${n} of ${PARTS.length}`, startAt(part.id));
    if (!r) return back();
    test.parts[part.id] = r;
    (S as any).run = test; // if another window saved something meanwhile, there's a different one in here now
    save(true);
    const rest = left(test);
    if (rest.length && !(await breather(n, rest))) return back();
  }
  finish(test);
}
/** A short stop after each part. It's saved by now, so this is a good place to leave. */
function breather(n: number, rest: Part[]): Promise<boolean> {
  return new Promise(res => {
    const done = PARTS.length - rest.length;
    show(
      'test',
      h(
        'div.tpage',
        h(
          'div.dhost.tbody',
          h(
            'div.thow',
            h(
              'div.tparts.big',
              { role: 'img', 'aria-label': `${done} of ${PARTS.length} parts done` },
              PARTS.map(p => h('i', { class: rest.includes(p) ? '' : 'been' })),
            ),
            h('h1', `Part ${n} is done`),
            h('p', `It\u2019s saved. Next: ${rest[0].name}. About ${plural(minutes(rest), 'minute')} to go.`),
          ),
          h('button.btn.nx.tnext', { 'data-focus': '1', onclick: () => res(true) }, 'Go on'),
          h('button.link.tlater', { onclick: () => res(false) }, 'Stop for now'),
        ),
      ),
      'dim',
    );
    say(`Part ${n} is done, and it\u2019s saved.`);
  });
}

function finish(run: Unfinished) {
  const day = run.day,
    first = !testsTaken().length,
    key = day && !(S.tests[day] as any)?.parts ? day : first ? 1 : 'x' + Date.now(),
    ids = Object.keys(run.parts);
  const each = (f: (r: PartResult) => number) => Object.fromEntries(ids.map(id => [id, f(run.parts[id])]));
  (S.tests as any)[key] = {
    t: Date.now(),
    way: WAY,
    parts: each(r => +r.v.toFixed(1)),
    sure: each(r => +r.sd.toFixed(1)),
    at: each(r => +r.at.toFixed(3)),
  };
  delete (S as any).run;
  if (key === 1 || day) app.tick('test:' + (day || 1));
  gainXp(80);
  save(true);
  checkPins().forEach(pinToast);
  app.back();
  resultPage(day);
  say('Baseline test finished');
}

// ---------- what it says ----------
/** What the two groups are called: before you've practiced anything, and after. */
const NAMES: { id: string; first: string; again: string }[] = [
  { id: 'practiced', first: 'What you\u2019ll practice here', again: 'What you practice' },
  { id: 'never', first: 'What you\u2019ll never practice here', again: 'What you never practice' },
];
const list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
/** One or two sentences about what changed. */
export function summary(then: Taken, now: Taken, first: boolean): string {
  const c = compare(then.scores, now.scores, GROUPS, first),
    [trained, never] = c.groups.map(g => g?.verdict || 'same');
  const by = (v: string) => PARTS.filter(p => c.parts[p.id]?.verdict === v).map(p => p.name),
    up = by('up'),
    down = by('down');
  if (trained === 'up' && never === 'up')
    return 'You got better at what you practice here, and at what you never practice. That\u2019s as good as it gets.';
  if (trained === 'up')
    return 'You got better at what you practice here. What you never practice is about the same, and that\u2019s how it usually goes.';
  if (never === 'up')
    return 'You got better at what you never practice here, and the rest is about the same. That\u2019s unusual, so take it again in a while before you believe it.';
  if (trained === 'down' || never === 'down')
    return `What you ${trained === 'down' ? 'practice here' : 'never practice here'} went down this time. A bad night can do that. Take it again on another day before you believe it.`;
  if (up.length || down.length)
    return [up.length ? `${list(up)} went up.` : '', down.length ? `${list(down)} went down.` : '', 'Everything else is about the same.']
      .filter(Boolean)
      .join(' ');
  return 'About the same as before. There\u2019s some luck in every test, and nothing moved by more than that.';
}
const label = (t: Taken, latest: boolean) => (latest && Date.now() - t.t < 36e5 ? 'Today' : t.label);
/** Then and now: the two groups, and each part folded away. `lines` goes on the page, `more` into the drop-downs. */
export function thenAndNow(then: Taken, now: Taken, first: boolean): { lines: Kid[]; more: HTMLElement[] } {
  const c = compare(then.scores, now.scores, GROUPS, first);
  const moved = PARTS.map(p => [p, c.parts[p.id]] as [Part, Change]).filter(([, x]) => x && x.verdict !== 'same');
  const groups: Line[] = NAMES.map((g, i) => ({ g, x: c.groups[i] }))
    .filter(({ x }) => x)
    .map(({ g, x }) => ({ id: g.id, name: g.again, now: x!.now, change: x, strong: true }));
  const parts: Line[] = PARTS.filter(p => c.parts[p.id]).map(p => ({
    id: 'test:' + p.id,
    name: p.name,
    now: c.parts[p.id].now,
    change: c.parts[p.id],
  }));
  return {
    lines: [bandKey(label(then, false), label(now, true)), bands(groups)],
    more: [
      drop('Part by part', moved.length ? moved.map(([p, x]) => `${p.name}: ${SAYS[x.verdict].toLowerCase()}`).join(', ') : 'All about the same', [
        bands(parts),
        h(
          'p.small.under',
          'Inside the gray, it could just be luck. One part has to move a lot before you can trust it. The averages above are surer.',
        ),
      ]),
      numbers(then, now),
    ],
  };
}
/** The same thing as a table, for anybody who'd rather read numbers. */
const numbers = (then: Taken, now: Taken) =>
  drop(
    'The numbers',
    'Out of 100',
    h(
      'table.dt.tnums',
      h('thead', h('tr', h('th', 'Part'), h('th', label(then, false)), h('th', label(now, true)), h('th', 'Give or take'))),
      h(
        'tbody',
        PARTS.filter(p => then.scores[p.id] && now.scores[p.id]).map(p =>
          h(
            'tr',
            h('td', asks('test:' + p.id, p.name)),
            h('td', String(Math.round(then.scores[p.id].v))),
            h('td', String(Math.round(now.scores[p.id].v))),
            h('td', String(Math.round(1.64 * now.scores[p.id].sd))),
          ),
        ),
      ),
    ),
  );
/** Just where you are, the first time. */
export const whereYouAre = (now: Taken, tense: 'first' | 'again' = 'again'): Kid[] =>
  NAMES.map((g, i) => [
    h('h3.tgroup', asks(g.id, g[tense])),
    bands(
      GROUPS[i].ids.filter(id => now.scores[id]).map(id => ({ id: 'test:' + id, name: partOf(id).name, now: now.scores[id] })),
      i === NAMES.length - 1,
    ),
  ]);

/** What the Progress page can show: nothing yet, where you are, or then and now. */
export function testSummary(): Kid[] {
  const T = taken();
  if (!T.length)
    return [
      h(
        'p',
        takenOldWay().length
          ? 'The test was rebuilt, so your older results can\u2019t be compared with new ones. Take it once to get a new starting point.'
          : 'It shows where you\u2019re starting from, so later you can see what changed.',
      ),
    ];
  if (T.length === 1) return whereYouAre(T[0]);
  const last = T[T.length - 1],
    { lines, more } = thenAndNow(T[0], last, true);
  return [h('p', summary(T[0], last, true)), lines, drops(...more)];
}
export const limitsOfIt = () =>
  drop('What this can and can\u2019t tell you', null, [
    h('p', 'It compares you to you. It isn\u2019t an IQ test or a diagnosis, and it means nothing next to somebody else\u2019s number.'),
    h('p', '0 is what you get by clicking at random, and 100 is not a single mistake. Nobody\u2019s supposed to get close to 100.'),
    h(
      'p',
      'It only says \u201cbetter\u201d or \u201clower\u201d when luck would almost never do that by itself. That means it can miss a small change.',
    ),
    h('p', 'The second time is always a little easier, because you know what\u2019s coming. So the first couple of points don\u2019t count.'),
  ]);

function resultPage(day?: number) {
  const T = taken(),
    now = T[T.length - 1],
    then = T[0],
    again = T.length > 1,
    rebuilt = !again && takenOldWay().length > 0,
    before = T.length > 2 ? T[T.length - 2] : null;
  const { lines, more } = again ? thenAndNow(then, now, true) : { lines: whereYouAre(now, 'first'), more: [] };
  show(
    'tres',
    h(
      'div.doc',
      h(
        'div.sheet.wide.tresult',
        h('p.eyebrow', 'Baseline test'),
        h('h1', again ? 'Then and now' : 'Here\u2019s where you\u2019re starting'),
        h(
          'p.lead',
          again ? summary(then, now, true) : 'The dot is our best guess. The soft part is how sure we are: you\u2019re somewhere in there.',
        ),
        rebuilt
          ? h(
              'p.small',
              'This is a new test. In the old one, luck could move your numbers a lot, so this is a fresh start. Your old results are still on the Tests page.',
            )
          : null,
        lines,
        h('div.runs.row2', h('button.btn', { 'data-focus': '1', onclick: () => (day ? app.runToday() : app.tests()) }, day ? 'Keep going' : 'Done')),
        drops(...more, before ? sinceLastTime(before, now) : null, limitsOfIt()),
      ),
    ),
    'dim scroll',
  );
}
/** The first test is what everything gets compared with. This is the one in between. */
function sinceLastTime(before: Taken, now: Taken): HTMLElement {
  const c = compare(before.scores, now.scores, GROUPS, false).parts,
    parts = PARTS.filter(p => c[p.id]).map(p => ({ id: 'test:' + p.id, name: p.name, now: c[p.id].now, change: c[p.id] }));
  return drop('Compared with last time', before.label, [h('p', summary(before, now, false)), bandKey(before.label, 'Today'), bands(parts)]);
}

/** One part by itself. Doesn't count as a baseline, but it remembers the number. The two parts nobody practices only come up in the whole test. */
export async function onePart(id: string) {
  const part = partOf(id),
    r = await takePart(part, 'Just this part', startAt(id));
  if (!r) return app.tests();
  const old = lastSingle(id),
    L = singles();
  L.push({ t: Date.now(), id, v: +r.v.toFixed(1), sd: +r.sd.toFixed(1), at: +r.at.toFixed(3) });
  if (L.length > 200) L.shift();
  gainXp(12);
  save();
  app.back();
  const now = { v: r.v, sd: r.sd },
    c = old ? compare({ [id]: { v: old.v, sd: old.sd! } }, { [id]: now }, [{ ids: [id], up: 2 }], false).parts[id] : null;
  show(
    'tres',
    h(
      'div.doc',
      h(
        'div.sheet.wide.tresult',
        h('p.eyebrow', 'Just one part'),
        h('h1', part.name),
        h(
          'p.lead',
          c
            ? {
                up: 'Better than last time, and by more than luck.',
                down: 'Lower than last time, and by more than luck. Try again on another day.',
                same: 'About the same as last time.',
              }[c.verdict]
            : 'The dot is our best guess. The soft part is how sure we are.',
        ),
        c ? bandKey('Last time', 'Today') : null,
        bands([{ id: 'test:' + id, name: part.name, now, change: c }]),
        h(
          'div.runs.row2',
          h('button.btn', { 'data-focus': '1', onclick: () => app.tests() }, 'Back to the tests'),
          h('button.btn.ghost', { onclick: () => onePart(id) }, 'Again'),
        ),
      ),
    ),
    'dim scroll',
  );
}
