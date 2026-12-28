/** The Tests page and the parenting quiz. The baseline test is in baseline.ts and test-run.ts, and "somebody who knows you" is in knows.ts. Everything here can be taken at any time unless the player turns the daily limits on. */
import { clear, h, Kid, plural, say, shuffle } from '../core/dom';
import * as A from '../core/audio';
import { FOR, Lean, LEANS, QUIZ, Style, STYLE, STYLES, styleOf } from '../data/parenting';
import { PARTS } from '../data/parts';
import { TEST_DAYS } from '../data/program';
import { gainXp, hidden, parenting, S, save, sceneBy } from '../core/state';
import { tell as fill } from '../scene/player';
import { app } from './app';
import {
  ALL_OF_IT,
  lastSingle,
  limitsOfIt,
  nextPart,
  onePart,
  runTest,
  summary,
  taken,
  takenOldWay,
  thenAndNow,
  unfinished,
  whereYouAre,
} from './baseline';
import { sceneRow } from './hub';
import { knowsCard, knowsPage } from './knows';
import { drop, drops, show } from './shell';
import { doubleClick } from './test-run';
export { knowsPage, runTest };
export { testSummary } from './baseline';
/** app.ts picks these up, so other pages can open them with `app.knows()`. */
export const tests = { knows: () => knowsPage() };

/** What the parts were called before the test was rebuilt, so older results keep their names. */
const OLD_NAME: Record<string, string> = {
  matrices: 'Reasoning',
  series: 'Numbers and rules',
  spans: 'Working memory',
  symbols: 'Speed',
  line: 'Number sense',
  faces: 'Reading faces',
  cues: 'What you\u2019d say',
  under: 'What they really mean',
};
/** Every part that has ever been in the test. */
export const PART_NAME: Record<string, string> = { ...OLD_NAME, ...Object.fromEntries(PARTS.map(p => [p.id, p.name])) };
const oldBars = (r: Record<string, number>) =>
  h(
    'figure.bars.old',
    Object.entries(r)
      .filter(([k]) => OLD_NAME[k])
      .map(([k, v]) => h('div.br', h('span', OLD_NAME[k]), h('div.trk', h('i', { style: { width: v + '%' } })), h('b', String(Math.round(v))))),
  );
const sheet = (cls: string, ...k: any[]) => h('div', { class: 'sheet wide ' + cls }, ...k);

/** One of the big cards: what it is in a sentence or two, and one thing to press. */
export const testCard = (title: string, text: Kid, ...buttons: Kid[]) =>
  h('section.panel.tcard', h('h2', title), h('p', text), h('div.runs', buttons));

function baselineCard(): HTMLElement {
  const T = taken(),
    last = T[T.length - 1],
    going = unfinished(),
    nextDay = TEST_DAYS.find(d => d >= S.day && !S.tests[d]),
    locked = S.set.limits && T.length > 0 && !going && nextDay !== S.day;
  if (going)
    return testCard(
      'Baseline test',
      `You\u2019re in the middle of it. ${Object.keys(going.parts).length} of ${PARTS.length} parts are done, and they\u2019re saved.`,
      h('button.btn', { onclick: () => app.test(going.day), 'data-focus': '1' }, `Go on with part ${nextPart()}`),
    );
  if (locked)
    return testCard(
      'Baseline test',
      `Daily limits are on, so this one opens again on day ${nextDay ?? 90}.`,
      h('button.btn', { disabled: true }, `Opens on day ${nextDay ?? 90}`),
      h(
        'button.link',
        {
          onclick: () => {
            S.set.limits = false;
            save();
            testsPage();
          },
        },
        'Turn off the limits',
      ),
    );
  return testCard(
    'Baseline test',
    last
      ? `You took it on ${last.label.startsWith('Day') ? 'd' + last.label.slice(1) : last.label}. Same six parts, new questions, about ${ALL_OF_IT} minutes.`
      : `Faces, people, numbers, memory and puzzles. Six short parts, about ${ALL_OF_IT} minutes. You can stop after any of them.`,
    h('button.btn', { onclick: () => app.test(), 'data-focus': '1' }, last ? 'Take it again' : 'Take it now'),
  );
}
function parentingCard(): HTMLElement {
  const how = parenting();
  return how
    ? testCard(
        'How do you parent?',
        [h('b', STYLE[how.top].lean + '. '), 'The simulations about kids start from this.'],
        h('button.btn', { onclick: () => app.parenting() }, 'See what it means'),
        h('button.link', { onclick: () => app.quiz() }, S.par.quiz ? 'Take it again' : 'Take the quiz'),
      )
    : testCard(
        'How do you parent?',
        'Eight everyday situations, two minutes. The simulations about kids start from your answers.',
        h('button.btn', { onclick: () => app.quiz() }, 'Take it now'),
      );
}
export function testsPage() {
  const T = taken(),
    first = T[0],
    last = T[T.length - 1],
    old = takenOldWay(),
    some = PARTS.filter(p => p.drills.length),
    both = T.length > 1 ? thenAndNow(first, last, true) : null;
  app.page(
    'tests',
    'Tests',
    'tstp',
    h('p.lead', S.set.limits ? 'Daily limits are on, so the baseline test comes on days 1, 30, 60 and 90.' : 'Take any of these whenever you want.'),
    h('div.tcards', baselineCard(), knowsCard(), parentingCard()),
    drops(
      last
        ? drop(
            'Your results',
            T.length > 1 ? `${first.label} and ${last.label}` : last.label,
            both ? [h('p', summary(first, last, true)), both.lines, h('div.drops', both.more)] : whereYouAre(last),
            { open: true },
          )
        : null,
      old.length
        ? drop('Older results', 'Measured the old way', [
            h(
              'p',
              'You can\u2019t compare these with new ones. In the old test, luck alone could move a part by 30 points, and it asked things you had already practiced.',
            ),
            old
              .slice()
              .reverse()
              .map(x => [h('h3', x.label), oldBars(x.parts)]),
          ])
        : null,
      drop('Just one part', 'About two minutes each', [
        h(
          'div.pgrid',
          some.map(p => {
            const q = lastSingle(p.id);
            return h(
              'button.pt',
              { onclick: () => onePart(p.id) },
              h('b', p.name),
              h('small', p.line),
              q ? h('em', 'Last time: ' + new Date(q.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) : null,
            );
          }),
        ),
        h(
          'p.small.under',
          `${PARTS.filter(p => !p.drills.length)
            .map(p => p.name)
            .join(' and ')} only come up in the whole test. That way they stay things you never practice.`,
        ),
      ]),
      limitsOfIt(),
    ),
  );
}

// ---------- the parenting quiz ----------
export function quizPage(then?: () => void) {
  const got: Lean[] = []; app.back(); const q = h('h1'), count = h('p.eyebrow'), opts = h('div.qopts'), prev = h('button.link', { onclick: () => { got.pop(); draw(); } }, 'Go back one'); const order = QUIZ.map(() => shuffle(LEANS)); let since = 0; const pickIt = (k: Lean) => { got.push(k); A.ui('tick'); if (got.length < QUIZ.length) draw(); else done(); };
  const draw = () => { since = performance.now(); const i = got.length; count.textContent = `${i + 1} of ${QUIZ.length}`; q.textContent = QUIZ[i].q; clear(opts); order[i].forEach((k, n) => opts.appendChild(h('button.cue', { onclick: (e: MouseEvent) => doubleClick(e, since) || pickIt(k) }, h('b', String(n + 1)), h('span', QUIZ[i].a[k])))); prev.hidden = !i; say(QUIZ[i].q); };
  const key = (e: KeyboardEvent) => { if (!opts.isConnected) return removeEventListener('keydown', key); if (e.repeat) return; const n = +e.key; if (n >= 1 && n <= 4 && got.length < QUIZ.length) pickIt(order[got.length][n - 1]); }; addEventListener('keydown', key);
  const done = () => { removeEventListener('keydown', key); S.par.quiz = styleOf(got); S.par.at = Date.now(); gainXp(20); save(); A.ui('good'); parentingPage(then); };
  show('quiz', h('div.doc', sheet('quiz', count, q, h('p.small', 'There\u2019s no right answer in here. Pick what\u2019s closest to your place on a normal Tuesday. No kids? Answer for how you think it\u2019d be, or for the house you grew up in.'), opts, h('div.runs', prev, h('button.link', { onclick: () => (then ? then() : testsPage()) }, 'Never mind')))), 'dim scroll'); draw();
}
/** Two axes, four corners, and a dot for you. */
function map(how: NonNullable<ReturnType<typeof parenting>>): HTMLElement {
  const W = 520, H = 400, m = 34, X = (v: number) => m + v * (W - 2 * m), Y = (v: number) => H - m - v * (H - 2 * m), c = STYLE[how.top].color; const lab: [Style, number, number, string][] = [['strict', 0.03, 0.95, 'start'], ['steady', 0.97, 0.95, 'end'], ['away', 0.03, 0.05, 'start'], ['easy', 0.97, 0.05, 'end']];
  return h('figure.pmap', { html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${STYLE[how.top].lean}: warmth ${Math.round(how.at[0] * 100)} of 100, rules ${Math.round(how.at[1] * 100)} of 100"><rect x="${m}" y="${m}" width="${W - 2 * m}" height="${H - 2 * m}" fill="none" stroke="rgba(163,203,222,.3)"/><path d="M${W / 2} ${m}V${H - m}M${m} ${H / 2}H${W - m}" stroke="rgba(163,203,222,.18)"/>${lab.map(([k, x, y, a]) => `<text x="${X(x)}" y="${Y(y) + (y > 0.5 ? 14 : -4)}" text-anchor="${a}" fill="${k === how.top ? '#eaf2f6' : '#7b909c'}" font-size="19" font-weight="${k === how.top ? 700 : 500}">${STYLE[k].name}</text>`).join('')}<text x="${W / 2}" y="${H - 8}" text-anchor="middle" fill="#a6b9c4" font-size="15">Less warm \u2190 \u2192 Warmer</text><text x="14" y="${H / 2}" text-anchor="middle" fill="#a6b9c4" font-size="15" transform="rotate(-90 14 ${H / 2})">Rules bend \u2190 \u2192 Rules hold</text><circle cx="${X(how.at[0])}" cy="${Y(how.at[1])}" r="24" fill="${c}" opacity=".18"/><circle cx="${X(how.at[0])}" cy="${Y(how.at[1])}" r="9" fill="${c}"/><text x="${X(how.at[0])}" y="${Y(how.at[1]) - 18}" text-anchor="middle" fill="#eaf2f6" font-size="16" font-weight="700">You</text></svg>` });
}
export function parentingPage(then?: () => void) {
  const how = parenting(); if (!how) return quizPage(then); const s = STYLE[how.top], list = FOR[how.top].map(sceneBy).filter((x: any) => x && !hidden(x)); const mix = STYLES.slice().sort((a, b) => how.mix[b] - how.mix[a]).filter(k => how.mix[k] >= 0.04);
  app.page('tests', s.lean, 'parp', h('div.pcols', map(how), h('div', h('p.lead', s.what), h('h3', 'What to watch for'), h('p', s.watch), h('h3', 'One thing to try this week'), h('p', s.tryit))),
    h('div.runs.row2', then ? h('button.btn', { onclick: then, 'data-focus': '1' }, 'Go on') : null, h('button.btn' + (then ? '.ghost' : ''), { onclick: () => app.quiz() }, 'Take the quiz again')),
    drops(
      drop('Good ones for you', plural(list.length, 'simulation'), h('ul.rows', list.map((x: any) => sceneRow(x, x.styles ? fill(x.styles[how.top]) : undefined))), { open: true }),
      drop('Your mix', mix.map(k => `${STYLE[k].name.toLowerCase()} ${Math.round(how.mix[k] * 100)}%`).join(', '), [h('figure.bars', mix.map(k => h('div.br', h('span', STYLE[k].name), h('div.trk', h('i', { style: { width: how.mix[k] * 100 + '%', background: STYLE[k].color } })), h('b', Math.round(how.mix[k] * 100) + '%')))), h('p', how.n ? `This comes from ${S.par.quiz ? 'your quiz and ' : ''}${plural(how.n, 'choice')} you made in simulations about kids. It moves as you play.` : 'So far this is only from the quiz. It moves as you play simulations about kids.')]),
      drop('About strict rules and grounding', null, [h('p', 'Harsh punishment is usually not the best way to go about it. In a review of 1,435 studies, harsh control went with more behavior problems. Warmth, clear rules, and letting kids have a say went with slightly fewer. (Pinquart, 2017)'), h('p', 'And it can backfire. In one study, three- and four-year-olds at a school that hit kids lied more after they broke a rule than kids at a school that used time-outs, and they were better at it. (Talwar and Lee, 2011)'), h('p', 'That doesn\u2019t mean no rules, and it doesn\u2019t mean no consequences. Pediatricians suggest short, calm ones, like putting the toys away for the rest of the day. It means a few clear rules, said calmly, that they helped make.')]),
      drop('Where this comes from', null, h('p', 'The four styles go back to Diana Baumrind in the 1960s, and to Eleanor Maccoby and John Martin in 1983. This is a rough picture and not a diagnosis. Most people are a mix, and it changes with the kid and the day.'))));
}
