/** Reasoning: patterns, what comes next, made-up words, logic puzzles, and the secret code. */
import * as A from '../core/audio';
import { add, clear, shuffle } from '../core/dom';
import { N, clamp, Ctx, Drill, h, hush, icon, mean, result, ri, svg } from './core';
import { Arrange, logic, PickOne, Scale } from './logic';
import { because, describe, drawSquare, explain, INK, Pattern, pattern, TWO } from './patterns';
import { series, Series } from './series';

const drill = (
  id: string,
  name: string,
  mins: number,
  max: number,
  line: string,
  how: string,
  run: Drill['run'],
  proof?: string,
): Drill => ({ id, name, skill: 'reasoning', kind: 'mind', mins, max, line, how, run, proof });

// ---------- Matrices ----------
const CELL = 100,
  GAP = 22,
  BOARD = 3 * CELL + 2 * GAP;
/** The nine squares as one drawing. With `told`, the rule is drawn on top and the last square is filled in. */
function grid(p: Pattern, told: boolean): HTMLElement {
  const E = told ? explain(p) : null;
  let o = '';
  const at = (i: number) => [(i % 3) * (CELL + GAP), Math.floor(i / 3) * (CELL + GAP)];
  for (let i = 0; i < 9; i++) {
    const [x, y] = at(i),
      last = i === 8;
    o += `<g transform="translate(${x} ${y})"><rect class="cell${last ? (told ? ' found' : ' gone') : ''}" x="1" y="1" width="98" height="98" rx="4"/>`;
    o +=
      last && !told
        ? '<text class="ask" x="50" y="70" text-anchor="middle">?</text>'
        : drawSquare(p, p.squares[i], E?.[i].hint);
    if (E?.[i].label) o += `<text class="num" x="93" y="93" text-anchor="end">${E[i].label}</text>`;
    o += '</g>';
  }
  const s = E?.signs;
  if (s)
    for (let k = 0; k < 3; k++)
      s.forEach((t, j) => {
        const a = CELL * (j + 1) + GAP * (j + 0.5),
          b = CELL * (k + 0.5) + GAP * k,
          [x, y] = p.down ? [b, a] : [a, b];
        o += `<text class="sign" x="${x}" y="${y + 8}" text-anchor="middle">${p.down && t === '\u203a' ? '\u2304' : t}</text>`;
      });
  const names = p.squares
    .slice(0, 8)
    .map((q, i) => `Row ${Math.floor(i / 3) + 1}, square ${(i % 3) + 1}: ${describe(p, q)}.`)
    .join(' ');
  return h(
    'div.mx',
    { 'data-say': `Find the missing square. ${names}` },
    svg(BOARD, BOARD, o, '', told ? because(p) : 'Nine squares, the last one is missing'),
  ) as HTMLElement;
}
const matrices = drill(
  'matrices',
  'Matrices',
  5,
  14,
  'One square is missing. Figure out what goes there.',
  'Look across the rows, then down the columns. Pick the piece that finishes the pattern.',
  async c => {
    await c.intro(h('p', matrices.how), h('p.keys1', 'After each one you see the rule, right on the squares.'));
    const N = 9;
    c.plan(N);
    for (let i = 0; i < N; i++) {
      const p = pattern(c.lvl),
        box = h('div.mxq', grid(p, false));
      await c.ask(box);
      const v = await c.choose(
          p.options.map(o => svg(100, 100, drawSquare(p, o))),
          { cls: 'pix mxo', right: p.right, names: p.options.map(o => describe(p, o)) },
        ),
        ok = v === p.right;
      c.mark(ok, 0.6);
      c.reveal(p.right, v);
      box.replaceChildren(grid(p, true));
      c.say(h('p', h('b.v', ok ? 'Yes. ' : 'Not that one. '), because(p)), ok);
      await c.on(ok, 1500);
    }
    return result(
      c,
      [['Right', `${c.hits} of ${N}`]],
      [
        'Say one rule out loud before you look at the answers.',
        'When two answers both look right, find the one thing that differs between them and check only that.',
        'If the rows make no sense, read down the columns.',
      ],
    );
  },
  'This kind of puzzle is close to what IQ tests use. Practicing it makes you better at it, which isn\u2019t the same as being smarter in general.',
);

// ---------- What Comes Next ----------
/** The row as stops on a line. With `told`, it shows what happens from one stop to the next. */
function row(q: Series, told: boolean): HTMLElement {
  const all = [...q.shown, told ? q.answer : '?'],
    fs = 40,
    W = all.map(t => Math.max(44, t.length * fs * 0.62 + 16)),
    gap = q.letters ? 40 : 46,
    x: number[] = [];
  let w = 14;
  W.forEach((a, i) => {
    x.push(w + a / 2);
    w += a + (i < all.length - 1 ? gap : 14);
  });
  const H = 190,
    Y = 104;
  let o = `<line x1="14" y1="${Y + 30}" x2="${w - 14}" y2="${Y + 30}" class="rail"/>`;
  const jump = (i: number, j: number, t: string, up: boolean, col: string) => {
    const a = x[i],
      b = x[j],
      m = (a + b) / 2,
      y = up ? Y - 40 : Y + 44,
      k = up ? -(12 + (j - i) * 10) : 10 + (j - i) * 9;
    o += `<path d="M${a} ${y}Q${m} ${y + k * 1.5} ${b} ${y}" class="jump" stroke="${col}"/><text x="${m}" y="${y + k * (up ? 1 : 1.35) + (up ? -4 : 9)}" text-anchor="middle" class="jt" fill="${col}">${t}</text>`;
  };
  if (told) {
    if (q.turns) q.turns.forEach((t, i) => jump(i, i + 2, t, i % 2 === 0, i % 2 ? '#6db3ff' : TWO));
    else q.gaps.slice(0, all.length - 1).forEach((t, i) => jump(i, i + 1, t, true, TWO));
  }
  all.forEach((t, i) => {
    const last = i === all.length - 1;
    o += `<circle cx="${x[i]}" cy="${Y + 30}" r="${last ? 6 : 4.5}" class="stop${last ? ' last' : ''}"/><text x="${x[i]}" y="${Y + 12}" text-anchor="middle" class="term${last ? (told ? ' found' : ' ask') : ''}">${t}</text>`;
  });
  return h(
    'div.ser',
    { style: { '--w': w }, 'data-say': `${q.shown.join(', ')}. What comes next?` },
    svg(w, H, o),
  ) as HTMLElement;
}
const next = drill(
  'series',
  'What Comes Next',
  3,
  12,
  'Numbers and letters. Find the pattern.',
  'Find the pattern, then type what comes next. Sometimes it\u2019s numbers, sometimes it\u2019s letters.',
  async c => {
    await c.intro(h('p', next.how));
    const missed: HTMLElement[] = [],
      N = 10;
    c.plan(N);
    let last = '';
    for (let i = 0; i < N; i++) {
      let q = series(c.lvl);
      for (let k = 0; k < 6 && q.kind === last; k++) q = series(c.lvl);
      last = q.kind;
      const box = h('div.serq', row(q, false));
      await c.ask(box);
      c.key = q.answer.replace(/,/g, '');
      const t = await c.typed({
          label: q.letters ? 'Next letter' : 'Next number',
          cls: q.letters ? 'numin caps' : 'numin',
          mode: q.letters ? 'text' : 'decimal',
          max: 9,
        }),
        ok =
          t
            .replace(/[\s,]/g, '')
            .replace(/^\u2212/, '-')
            .toUpperCase() === q.answer.replace(/,/g, '');
      c.mark(ok, 0.55);
      c.board.querySelector('.numform')?.remove();
      box.replaceChildren(row(q, true));
      c.feel(ok, box);
      c.say(h('p', h('b.v', ok ? 'Yes. ' : `It\u2019s ${q.answer}. `), q.why), ok);
      if (!ok) missed.push(h('li', q.shown.join(', ') + ', ', h('b', q.answer), '. ' + q.why));
      await c.on(ok, 1500);
    }
    return result(
      c,
      [['Right', `${c.hits} of ${N}`]],
      [
        'Write the gaps between the numbers. If the gaps make no sense, look at the gaps between the gaps.',
        'If it jumps up and down, there are probably two rows taking turns.',
      ],
      { missed },
    );
  },
);

// ---------- Logic Words ----------
const NONSENSE = ['VEK', 'JOP', 'TAZ', 'WUM', 'KIB', 'ROF', 'GAX', 'LUD', 'PIV', 'ZEN', 'MOK', 'HIF', 'BAJ', 'DUR'];
interface Words {
  lines: string[];
  ask: string;
  yes: boolean;
  n: number;
  /** The words in order, or which side each one is on. */ order: string[];
  sides: boolean[] | null;
  ends: [string, string];
}
function words(lvl: number): Words {
  const n = clamp(1 + Math.floor(lvl / 2.2), 1, 5),
    w = shuffle(NONSENSE).slice(0, n + 1),
    half = () => Math.random() < 0.5,
    lines: string[] = [];
  if (lvl < 3 || half()) {
    const more = half(),
      [a, b, c, d] = more
        ? ['is more than', 'is less than', 'more than', 'less than']
        : ['comes before', 'comes after', 'before', 'after'];
    for (let k = 0; k < n; k++) lines.push(half() ? `${w[k]} ${a} ${w[k + 1]}` : `${w[k + 1]} ${b} ${w[k]}`);
    const f = half(),
      y = half(),
      [p, q] = f ? [w[0], w[n]] : [w[n], w[0]];
    return {
      lines: shuffle(lines),
      ask: `${more ? 'Is' : 'Does'} ${p} ${more ? '' : 'come '}${y ? c : d} ${q}?`,
      yes: f ? y : !y,
      n,
      order: w,
      sides: null,
      ends: more ? ['most', 'least'] : ['first', 'last'],
    };
  }
  const sides = [true];
  for (let k = 0; k < n; k++) {
    const other = half();
    sides.push(other ? !sides[k] : sides[k]);
    const t = other ? 'opposite to' : 'the same as';
    lines.push(half() ? `${w[k]} is ${t} ${w[k + 1]}` : `${w[k + 1]} is ${t} ${w[k]}`);
  }
  const same = half();
  return {
    lines: shuffle(lines),
    ask: `Is ${w[0]} ${same ? 'the same as' : 'opposite to'} ${w[n]}?`,
    yes: same === (sides[0] === sides[n]),
    n,
    order: w,
    sides,
    ends: ['', ''],
  };
}
/** Everything the lines say, in one picture: a line with the words in order, or two sides. */
function shown(q: Words): HTMLElement {
  if (!q.sides)
    return h(
      'div.ordered',
      h('small', q.ends[0]),
      q.order.map((w, i) => h('b', { class: i === 0 || i === q.n ? 'on' : '' }, w)),
      h('small', q.ends[1]),
    ) as HTMLElement;
  const side = (s: boolean) =>
    h(
      'div',
      q.order
        .filter((_, i) => q.sides![i] === s)
        .map(w => h('b', { class: w === q.order[0] || w === q.order[q.n] ? 'on' : '' }, w)),
    );
  return h('div.sides', side(true), h('small', 'opposites'), side(false)) as HTMLElement;
}
const relations = drill(
  'relations',
  'Logic Words',
  3,
  10,
  'Made-up words, real logic.',
  'Read the lines, then answer yes or no. The words don\u2019t mean anything. All that matters is how they\u2019re connected.',
  async c => {
    await c.intro(h('p', relations.how));
    const took: number[] = [],
      N = 14;
    c.plan(N);
    for (let i = 0; i < N; i++) {
      const q = words(c.lvl),
        secs = 9 + q.n * 5,
        left = h(
          'div.fusel',
          { 'aria-hidden': 'true' },
          Array.from({ length: secs }, () => h('i')),
        ),
        box = h(
          'div.rel',
          q.lines.map(t => h('p', t)),
          h('p.relq', q.ask),
        );
      await c.ask(box, left);
      const tick = setInterval(() => {
        const n = Math.floor(c.since / 1000);
        left.querySelectorAll('i').forEach((x: any, k: number) => x.classList.toggle('out', k >= secs - n));
      }, 250);
      let v: number;
      try {
        v = await c.choose(['Yes', 'No'], { cls: 'two', ms: secs * 1000, right: q.yes ? 0 : 1 });
      } finally {
        clearInterval(tick);
      }
      const right = q.yes ? 0 : 1,
        ok = v === right;
      took.push(c.since);
      c.mark(ok, 0.45);
      c.reveal(right, v);
      left.replaceWith(shown(q));
      c.say(
        h(
          'p',
          h('b.v', ok ? 'Yes. ' : v < 0 ? 'Out of time. ' : 'No. '),
          q.sides
            ? q.sides[0] === q.sides[q.n]
              ? `${q.order[0]} and ${q.order[q.n]} end up on the same side.`
              : `${q.order[0]} and ${q.order[q.n]} end up on different sides.`
            : `Put them in a line and it\u2019s ${q.order.join(', ')}.`,
        ),
        ok,
      );
      await c.on(ok, 900);
    }
    return result(
      c,
      [
        ['Right', `${c.hits} of ${N}`],
        ['Typical time', (mean(took) / 1000).toFixed(1) + ' s'],
      ],
      [
        'Put the words on a line in your head as you read, biggest on the left.',
        'For opposites, just count them. An even number takes you back to the same side.',
      ],
    );
  },
  'Not proven. Five small, weak studies found gains on nonverbal IQ (May 2022). Then a bigger, more careful one with 107 kids found no benefit (Cummins 2026). Do it because it\u2019s fun.',
);

// ---------- Logic Puzzles ----------
const TRIES = 3;
/** Put every name and thing where the clues say. */
async function arrange(c: Ctx, p: Arrange): Promise<boolean> {
  const put: (string | null)[][] = p.rows.map(() => p.slots.map(() => null));
  let held: string | null = null,
    tries = 0;
  const names = h('div.names', { role: 'group', 'aria-label': 'Not placed yet' }),
    places = h('div.seats', { role: 'group', 'aria-label': 'Places' }),
    list = h(
      'ol.clues',
      p.clues.map(q => h('li', q.t)),
    ) as HTMLElement,
    home = (x: string) => p.rows.findIndex(r => r.includes(x));
  const place = (r: number, i: number) => {
    const was = put[r][i];
    if (held) {
      const row = home(held);
      let k = i;
      if (row !== r && put[row][i]) {
        k = put[row].indexOf(null);
        if (k < 0) k = i;
      }
      const back = put[row][k];
      put[row][k] = held;
      held = back;
    } else if (was) {
      put[r][i] = null;
      held = was;
    }
    A.ui('tick');
    draw(`${r}-${i}`);
  };
  const draw = (keep = '') => {
    clear(names);
    clear(places);
    const free = p.rows.flat().filter(x => !put.some(r => r.includes(x)));
    if (held && !free.includes(held)) held = null;
    add(
      names,
      free.map(x =>
        h(
          'button',
          {
            type: 'button',
            class: 'chip' + (held === x ? ' on' : ''),
            'aria-pressed': String(held === x),
            'data-k': x,
            onclick: () => {
              held = held === x ? null : x;
              draw(x);
            },
          },
          x,
        ),
      ),
    );
    add(
      places,
      p.slots.map((s, i) =>
        h(
          'div.slotc',
          h('small', s),
          p.rows.map((_, r) =>
            h(
              'button.seat',
              {
                type: 'button',
                'data-k': `${r}-${i}`,
                'aria-label': `${s}: ${put[r][i] || 'empty'}`,
                class: put[r][i] ? 'full' : '',
                onclick: () => place(r, i),
              },
              put[r][i] ? [hush(s + ': '), put[r][i]] : null,
            ),
          ),
        ),
      ),
    );
    const f = [...c.board.querySelectorAll<HTMLElement>('[data-k]')].find(e => e.dataset.k === keep);
    f?.focus({ preventScroll: true });
  };
  const box = h(
    'div.logic',
    h('p.lintro', p.intro),
    h('div.lcols', list, h('div.lright', places, names)),
  ) as HTMLElement;
  draw();
  await c.ask(box);
  c.key = p;
  const go = h('button.btn.sm.nx', { type: 'button' }, 'Check') as HTMLElement;
  let ok = false;
  while (!ok) {
    await c.race(
      new Promise<void>(r => {
        const check = () => {
          if (put.every(q => q.every(Boolean))) {
            c.onKey(null);
            r();
          } else c.say('Fill every place first.');
        };
        go.onclick = check;
        c.foot.appendChild(go);
        c.keysFor(
          () => [...c.board.querySelectorAll<HTMLElement>('.chip,.seat')].concat(go),
          e => {
            if (e.key === 'Enter' && (e.metaKey || document.activeElement === c.board)) check();
          },
        );
      }),
    );
    tries++;
    const at: Record<string, number> = {};
    put.forEach(r =>
      r.forEach((x, i) => {
        at[x!] = i;
      }),
    );
    const no = p.clues.findIndex(q => !q.f(at));
    ok = no < 0;
    list.querySelectorAll('li').forEach((l, i) => l.classList.toggle('off', i === no));
    if (ok || tries >= TRIES) break;
    A.ui('bad');
    c.say(h('p', h('b.v', 'Not yet. '), `Look again at: ${p.clues[no].t}`), false);
    c.foot.appendChild(go);
  }
  go.remove();
  if (!ok) {
    p.rows.forEach((r, k) =>
      r.forEach(x => {
        put[k][p.answer[x]] = x;
      }),
    );
    held = null;
    draw();
  }
  names.remove();
  c.board.querySelectorAll<HTMLButtonElement>('.seat').forEach(b => {
    b.disabled = true;
  });
  // why: how many ways are left after each clue
  const total = p.rows.reduce((a, r) => a * r.reduce((x, _, i) => x * (i + 1), 1), 1);
  add(box, [
    h(
      'div.leftw',
      {
        'aria-label': `At first there are ${total} ways. ${p.left.map((n, i) => `After clue ${i + 1}, ${n}.`).join(' ')}`,
        role: 'img',
      },
      h('span', `${total} ways`),
      p.left.map((n, i) => h('span', h('small', `clue ${i + 1}`), String(n))),
    ),
  ]);
  const first = ok && tries === 1;
  c.mark(first ? 1 : ok ? 0.5 : 0, 0.8);
  c.feel(ok, places);
  c.say(
    h(
      'p',
      h('b.v', first ? 'First time. ' : ok ? 'That\u2019s it. ' : 'This is how it goes. '),
      `Clue 1 rules out the most: it takes ${total} ways down to ${p.left[0]}.`,
    ),
    ok,
  );
  return first;
}
/** Shapes on two sides of a scale. With weights, each shape says what it weighs. */
function balance(s: Scale, w?: Record<string, number>): HTMLElement {
  const R = 13,
    draw = (k: string, x: number, y: number) =>
      (k === 'circle'
        ? `<circle cx="${x}" cy="${y}" r="${R}" fill="#5ea9ff" stroke="${INK}" stroke-width="2"/>`
        : k === 'square'
          ? `<rect x="${x - R}" y="${y - R}" width="${2 * R}" height="${2 * R}" fill="#ffc85c" stroke="${INK}" stroke-width="2"/>`
          : `<path d="M${x} ${y - R - 2}L${x + R + 3} ${y + R}L${x - R - 3} ${y + R}z" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`) +
      (w
        ? `<text x="${x}" y="${y + 6}" text-anchor="middle" class="wt${k === 'triangle' ? ' lite' : ''}">${w[k]}</text>`
        : '');
  const pan = (l: string[], cx: number) => {
    const per = Math.min(4, l.length),
      rows = Math.ceil(l.length / per);
    return (
      l
        .map((k, i) =>
          draw(
            k,
            cx + ((i % per) - (Math.min(per, l.length - Math.floor(i / per) * per) - 1) / 2) * 33,
            74 - (rows - 1 - Math.floor(i / per)) * 31,
          ),
        )
        .join('') +
      `<path d="M${cx - 78} 92Q${cx} 112 ${cx + 78} 92" class="beam"/><path d="M${cx} 101V118" class="beam"/>`
    );
  };
  return svg(
    400,
    168,
    `${pan(s.l, 100)}${pan(s.r, 300)}<path d="M100 118H300M200 118V150M168 152H232" class="beam"/>`,
    'scale',
  ) as HTMLElement;
}
const list = (l: string[]) => {
  const n: Record<string, number> = {};
  l.forEach(x => (n[x] = (n[x] || 0) + 1));
  return Object.entries(n)
    .map(([k, v]) => `${v} ${k}${v > 1 ? 's' : ''}`)
    .join(' and ');
};
/** Who's lying, which box, how many. */
async function choose(c: Ctx, p: PickOne): Promise<boolean> {
  const lines =
    p.look === 'scales'
      ? h(
          'div.scales',
          { 'data-say': p.scales!.map(s => `${list(s.l)} balance ${list(s.r)}.`).join(' ') },
          p.scales!.map(s => balance(s)),
        )
      : (h(
          'div',
          { class: 'signs ' + p.look },
          p.lines.map(([who, t]) => h('div.sign1', h('b', who), h('p', p.look === 'talk' ? `\u201c${t}\u201d` : t))),
        ) as HTMLElement);
  const box = h('div.logic', h('p.lintro', p.intro), lines, h('p.qq', p.ask)) as HTMLElement;
  await c.ask(box);
  const v = await c.choose(p.options, { cls: p.options.length === 4 ? 'four' : 'three', right: p.right }),
    ok = v === p.right;
  c.mark(ok, 0.8);
  c.reveal(p.right, v);
  if (p.table)
    lines.replaceWith(
      h(
        'table.truth',
        h(
          'thead',
          h(
            'tr',
            h('th', p.look === 'boxes' ? 'If it\u2019s in' : 'If it was'),
            p.lines.map(([who, t]) => h('th', h('b', who), h('small', t))),
            h('th', p.look === 'boxes' ? 'True' : 'Lies'),
          ),
        ),
        h(
          'tbody',
          p.table.map((t, i) =>
            h(
              'tr',
              { class: i === p.right ? 'on' : '' },
              h('th', p.lines[i][0]),
              t.map(x => h('td', icon(x ? 'ok' : 'no'), hush(x ? 'true' : 'not true'))),
              h('td.sum', String(t.filter(x => x === (p.look === 'boxes')).length)),
            ),
          ),
        ),
      ),
    );
  else
    lines.replaceWith(
      h(
        'div.scales',
        p.scales!.map(s => balance(s, p.weights)),
      ),
    );
  c.say(h('p', h('b.v', ok ? 'Yes. ' : `It\u2019s ${p.options[p.right]}. `), p.why), ok);
  return ok;
}
const deduce = drill(
  'deduce',
  'Logic Puzzles',
  5,
  6,
  'Who sits where, who\u2019s lying, which box is it.',
  'Three puzzles, never the same kind twice. There\u2019s always exactly one answer, and you can work it out from what it says.',
  async c => {
    await c.intro(h('p', deduce.how));
    const N = 3,
      had: string[] = [];
    c.plan(N);
    for (let g = 0; g < N; g++) {
      const p = logic(c.lvl, had);
      had.push(p.type);
      if (p.kind === 'arrange') await arrange(c, p);
      else await choose(c, p);
      await c.on(false);
    }
    return result(
      c,
      [['First try', `${c.items.filter(x => x.ok > 0.9).length} of ${N}`]],
      [
        'Start with the clue that rules out the most. Ends are usually the best place to begin.',
        'If you\u2019re stuck, guess one and look for the clue it breaks.',
        'When somebody might be lying, go through the answers one by one and count.',
      ],
    );
  },
);

// ---------- Codebreaker ----------
const ORB = ['#ff5f52', '#ffd24a', '#45c98a', '#3b78e8', '#c48cf5', '#eef5f8', '#ff9ec4', '#8b9fab'],
  LETTER = [...'ABCDEFGH'],
  GUESSES = 9;
const score = (a: number[], b: number[]): [number, number] => {
  let hit = 0;
  const x: number[] = Array(8).fill(0),
    y = x.slice();
  a.forEach((v, i) => {
    if (v === b[i]) hit++;
    else {
      x[v]++;
      y[b[i]]++;
    }
  });
  return [hit, x.reduce((s, v, i) => s + Math.min(v, y[i]), 0)];
};
const codebreaker = drill(
  'codebreaker',
  'Codebreaker',
  4,
  5,
  'Guess the secret color code.',
  'Pick a color for each spot and check it. You\u2019re told how many are right, and how many are the right color in the wrong spot. The code never uses a color twice until level 3.',
  async c => {
    await c.intro(
      h('p', codebreaker.how),
      h('p.keys1', 'Keys: A to H for the colors, Backspace to take one back, Enter to check.'),
    );
    c.plan(1);
    const l = Math.round(c.lvl),
      slots = l >= 4 ? 5 : 4,
      cols = clamp(4 + l, 5, 8),
      twice = l >= 3;
    const code = twice
      ? Array.from({ length: slots }, () => ri(0, cols - 1))
      : shuffle([...Array(cols).keys()]).slice(0, slots);
    let all: number[][] = [[]];
    for (let i = 0; i < slots; i++)
      all = all.flatMap(a => [...Array(cols).keys()].filter(x => twice || !a.includes(x)).map(x => [...a, x]));
    const start = all.length,
      left: number[] = [];
    let g: (number | null)[] = Array(slots).fill(null),
      used = 0,
      won = false;
    c.key = code;
    const peg = (k: number | null, on?: () => void, name?: string) =>
      h(
        on ? 'button.peg' : 'span.peg',
        {
          type: on ? 'button' : undefined,
          class: k === null ? 'none' : '',
          style: k === null ? {} : { '--c': ORB[k] },
          onclick: on,
          role: on ? undefined : 'img',
          'aria-label': name || (k === null ? 'empty' : LETTER[k]),
        },
        k === null ? '' : h('i', LETTER[k]),
      );
    const log = h('ol.mmlog', { 'aria-label': 'Your guesses' }),
      row = h('div.mmrow', { role: 'group', 'aria-label': 'Your guess' }),
      pal = h('div.mmpal', { role: 'group', 'aria-label': 'Colors' }),
      go = h('button.btn.sm.nx', { type: 'button' }, 'Check') as HTMLElement;
    const tries = () => {
        clear(log);
        for (let i = 0; i < GUESSES; i++)
          log.appendChild(
            h(
              'li',
              { class: i === used ? 'now' : '' },
              h('small', String(i + 1)),
              i < done.length
                ? done[i]
                : h(
                    'span.dots1',
                    { 'aria-hidden': 'true' },
                    Array.from({ length: slots }, () => h('i')),
                  ),
            ),
          );
      },
      done: HTMLElement[] = [];
    const take = (k: number) => {
      const i = g.indexOf(null);
      if (i >= 0) {
        g[i] = k;
        A.ui('tick');
        draw();
      }
    };
    const draw = () => {
      clear(row);
      clear(pal);
      add(
        row,
        g.map((x, i) =>
          peg(
            x,
            () => {
              g[i] = null;
              draw();
            },
            `Spot ${i + 1}: ${x === null ? 'empty' : LETTER[x] + ', click to take it back'}`,
          ),
        ),
      );
      add(
        pal,
        ORB.slice(0, cols).map((_, k) => peg(k, () => take(k), `Color ${LETTER[k]}`)),
      );
    };
    draw();
    tries();
    await c.ask(
      h(
        'div.code',
        { style: { '--n': slots, '--k': cols } },
        log,
        h(
          'div.cright',
          h(
            'p.dhelp',
            `${slots} spots, ${cols} colors${twice ? ', and a color can come twice' : ', each one only once'}.`,
          ),
          row,
          pal,
        ),
      ),
    );
    while (used < GUESSES && !won) {
      c.foot.appendChild(go);
      await c.race(
        new Promise<void>(r => {
          const check = () => {
            if (g.every(x => x !== null)) {
              c.onKey(null);
              r();
            } else c.say('Fill every spot first.');
          };
          go.onclick = check;
          c.keysFor(
            () => [...c.board.querySelectorAll<HTMLElement>('button')].concat(go),
            e => {
              const k = LETTER.indexOf(e.key.toUpperCase());
              if (k >= 0 && k < cols) take(k);
              else if (e.key === 'Backspace') {
                const i = g.filter(x => x !== null).length - 1;
                if (i >= 0) {
                  g[i] = null;
                  draw();
                }
              } else if (e.key === 'Enter' && !(document.activeElement as HTMLElement)?.matches('.peg')) {
                e.preventDefault();
                check();
              }
            },
          );
        }),
      );
      const a = g as number[],
        [hit, near] = score(a, code);
      used++;
      won = hit === slots;
      all = all.filter(x => {
        const s = score(a, x);
        return s[0] === hit && s[1] === near;
      });
      left.push(all.length);
      done.push(
        h(
          'span.mmr',
          a.map(x => peg(x)),
          h(
            'span.fb',
            h('b', { title: 'Right color, right spot' }, icon('ok'), String(hit), hush(' in the right spot')),
            h(
              'b.near',
              { title: 'Right color, wrong spot' },
              icon('part'),
              String(near),
              hush(' the right color in the wrong spot'),
            ),
          ),
        ),
      );
      tries();
      A.ui(won ? 'win' : 'tick');
      if (!won) c.say(h('p', h('b', `${hit} in the right spot`), `, ${near} the right color in the wrong spot.`));
      g = Array(slots).fill(null);
      draw();
    }
    go.remove();
    const par = slots + 2,
      acc = won ? clamp(1.05 - (used - par + 1) * 0.12, 0.35, 1) : 0.15;
    c.items.push({ lvl: c.lvl, ok: acc, ms: Math.round(c.since) });
    c.lvl = clamp(c.lvl + (won ? (used <= par ? 0.6 : 0.2) : -0.6), 1, 5);
    // the code itself, to look at and not to click
    clear(row);
    add(
      row,
      code.map(x => peg(x)),
    );
    row.setAttribute('aria-label', 'The code');
    pal.remove();
    add(c.board.querySelector('.cright')!, [
      h(
        'div.leftw',
        {
          role: 'img',
          'aria-label': `${start} codes were possible at first. ${left.map((n, i) => `After guess ${i + 1}, ${n}.`).join(' ')}`,
        },
        h('span', `${N(start)} codes`),
        left.map((n, i) => h('span', h('small', `guess ${i + 1}`), N(n))),
      ),
    ]);
    c.feel(won, row);
    c.say(
      h(
        'p',
        h('b.v', won ? `Cracked in ${used}. ` : 'Out of guesses. This was the code. '),
        'Next to your guesses you can see how many codes were still possible after each one.',
      ),
      won,
    );
    await c.next('Done');
    return {
      ...result(
        c,
        [
          ['Guesses', won ? String(used) : 'not cracked'],
          ['Good is', `${par} or fewer`],
        ],
        [
          'Don\u2019t repeat what you already know. Make every guess tell you something new.',
          'After each reply, ask what the code could still be, not what you hope it is.',
        ],
      ),
      acc,
    };
  },
);

export const REASONING: Drill[] = [next, matrices, relations, deduce, codebreaker];
