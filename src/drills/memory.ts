/** Holding on to things: two streams at once, and a path of lights. */
import * as A from '../core/audio';
import { pick, shuffle } from '../core/dom';
import { clamp, Drill, h, hush, icon, mean, result, ri } from './core';

const drill = (
  id: string,
  name: string,
  max: number,
  line: string,
  how: string,
  run: Drill['run'],
  proof?: string,
): Drill => ({ id, name, skill: 'memory', kind: 'mind', mins: 3, max, line, how, run, proof });

// ---------- Dual N-Back ----------
const LETTERS = [...'BCDGHKPQT'];
const nback = drill(
  'nback',
  'Dual N-Back',
  7,
  'Keep track of two things at once. It\u2019s a warm-up, not a miracle.',
  'A square lights up and shows a letter. Press F if the spot is the same as it was N steps ago. Press J if the letter is. Sometimes it\u2019s both.',
  async c => {
    await c.intro(h('p', nback.how));
    let n = clamp(Math.round(c.lvl), 1, 7);
    const res: number[] = [];
    const per = (k: number) => 18 + k;
    for (let round = 0; round < 2; round++) {
      const T = per(n),
        spots: number[] = [],
        letters: string[] = [];
      for (let i = 0; i < T; i++) {
        spots.push(i >= n && Math.random() < 0.3 ? spots[i - n] : ri(0, 8));
        letters.push(i >= n && Math.random() < 0.3 ? letters[i - n] : pick(LETTERS));
      }
      c.plan(T);
      const cells = Array.from({ length: 9 }, () => h('i')) as HTMLElement[],
        key = (t: string, k: string, cls: string) =>
          h('button.nb', { type: 'button', class: cls }, h('span', t), h('kbd', k)) as HTMLElement,
        spot = key('Same spot', 'F', 'lk'),
        letter = key('Same letter', 'J', 'rk');
      let hp = false,
        hl = false;
      const press = (k: 'p' | 'l') => {
        if (k === 'p' && !hp) {
          hp = true;
          spot.classList.add('on');
          A.ui('tick');
        }
        if (k === 'l' && !hl) {
          hl = true;
          letter.classList.add('on');
          A.ui('tick');
        }
      };
      await c.ask(
        h('p.dhelp', `Round ${round + 1} of 2. Is it the same as ${n === 1 ? 'the one before' : n + ' steps ago'}?`),
        h('div.nbrow', spot, h('div.nbg', { 'data-box': '' }, cells), letter),
      );
      spot.onclick = () => press('p');
      letter.onclick = () => press('l');
      c.onKey(e => {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        if (k === 'f') press('p');
        if (k === 'j') press('l');
      });
      await c.wait(900);
      let hit = 0,
        extra = 0,
        had = 0,
        none = 0;
      for (let i = 0; i < T; i++) {
        hp = hl = false;
        for (const [b, k] of [
          [spot, 'lk'],
          [letter, 'rk'],
        ] as const) {
          b.className = 'nb ' + k;
          b.querySelector('.mk1')?.remove();
        }
        const cell = cells[spots[i]];
        cell.className = 'on';
        cell.textContent = letters[i];
        c.arriveNow();
        await c.wait(620);
        cell.className = '';
        cell.textContent = '';
        await c.wait(1780);
        if (i < n) {
          c.step(i + 1);
          continue;
        }
        let good = 0;
        for (const [is, did, b] of [
          [spots[i] === spots[i - n], hp, spot],
          [letters[i] === letters[i - n], hl, letter],
        ] as const) {
          if (is) {
            had++;
            if (did) hit++;
          } else {
            none++;
            if (did) extra++;
          }
          if (is === did) good++;
          if (did || is) {
            b.classList.add(did && is ? 'ok' : did ? 'no' : 'miss');
            b.appendChild(icon(did && is ? 'ok' : 'no'));
          }
        }
        c.items.push({ lvl: n, ok: good / 2, ms: 2400 });
        c.step(i + 1);
        await c.wait(200);
      }
      c.onKey(null);
      const a = clamp(hit / Math.max(1, had) - extra / Math.max(1, none));
      res.push(a);
      const was = n;
      if (a >= 0.78 && n < 7) n++;
      else if (a < 0.45 && n > 1) n--;
      c.lvl = n;
      if (round === 0) {
        c.put(
          h(
            'div.fin',
            h('small', 'You caught'),
            h('b', { style: { '--n': 6 } }, `${Math.round(a * 100)}%`),
            h(
              'span',
              n > was
                ? `Now it\u2019s ${n} steps back.`
                : n < was
                  ? `Let\u2019s make it ${n} ${n === 1 ? 'step' : 'steps'} back.`
                  : 'Same again.',
            ),
          ),
        );
        await c.arrive();
        await c.next();
      }
    }
    return result(
      c,
      [
        ['You caught', Math.round(mean(res) * 100) + '%'],
        ['Round by round', res.map(x => Math.round(x * 100) + '%').join(', then ')],
      ],
      [
        'Don\u2019t rehearse everything. Keep a moving window and let the old one drop.',
        'Expect to feel lost. Around 60 to 80 percent means the level is right.',
      ],
      { acc: mean(res), level: n, best: n },
    );
  },
  'Memory training improves working memory a little and doesn\u2019t raise IQ (52 comparisons of different kinds of training, Rodas 2024). It\u2019s here as a warm-up.',
);

// ---------- Light Sequence ----------
/** Nine stars, never in a neat row, so there's nothing to count along. In parts of the sky. */
const STARS: [number, number][] = [
  [10, 20],
  [39, 9],
  [74, 17],
  [25, 47],
  [55, 40],
  [90, 51],
  [9, 80],
  [43, 82],
  [73, 77],
];
const spans = drill(
  'spans',
  'Light Sequence',
  12,
  'Watch the lights, then do it back.',
  'Stars light up one at a time. Tap them in the same order. From level 5 on, sometimes you\u2019ll do it backward.',
  async c => {
    await c.intro(h('p', spans.how), h('p.keys1', 'Keys: arrows and Enter, or the number of the star.'));
    let best = 0;
    const N = 9;
    c.plan(N);
    for (let i = 0; i < N; i++) {
      const n = clamp(Math.round(2 + c.lvl * 0.62), 3, 9),
        back = c.lvl >= 5 && Math.random() < 0.5,
        seq = shuffle([...Array(9).keys()]).slice(0, n),
        want = back ? seq.slice().reverse() : seq;
      const stars = STARS.map((p, k) =>
          h(
            'button.blk',
            { type: 'button', 'aria-label': `Star ${k + 1}`, style: { left: p[0] + '%', top: p[1] + '%' } },
            h('span', String(k + 1)),
          ),
        ) as HTMLElement[],
        sky = h('div.corsi.locked', { 'data-ready': '' }, h('div.path'), stars) as HTMLElement,
        tell = h('p.skyq', { 'aria-live': 'polite' }, 'Watch.') as HTMLElement;
      await c.ask(tell, sky);
      await c.wait(380);
      for (const k of seq) {
        stars[k].classList.add('on');
        A.beat();
        await c.wait(480);
        stars[k].classList.remove('on');
        await c.wait(210);
      }
      sky.classList.remove('locked');
      tell.textContent = back ? 'Now backward.' : 'Now you.';
      tell.classList.toggle('bwd', back);
      c.arriveNow();
      c.key = want;
      let k = 0;
      const mine: number[] = [];
      const ok = await c.race(
        new Promise<boolean>(r => {
          const hit = (j: number) => {
            if (k >= n) return;
            stars[j].classList.add('on');
            setTimeout(() => stars[j].classList.remove('on'), 160);
            mine.push(j);
            if (j === want[k]) {
              A.ui('tick');
              if (++k === n) r(true);
            } else {
              k = n;
              r(false);
            }
          };
          stars.forEach((b, j) => (b.onclick = () => hit(j)));
          c.keysFor(
            () => stars,
            e => {
              const d = +e.key;
              if (d >= 1 && d <= 9 && !e.repeat) {
                sky.classList.add('named');
                hit(d - 1);
              } else if (e.key.startsWith('Arrow')) sky.classList.add('named');
            },
          );
        }),
      );
      c.onKey(null);
      sky.classList.add('locked');
      c.mark(ok, 0.7);
      if (ok) best = Math.max(best, n);
      // the path as a constellation: it's easier to keep a shape than a list
      const P = seq.map(j => STARS[j]);
      sky.querySelector('.path')!.innerHTML =
        `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${P.map(p => p.join(' ')).join('L')}"/></svg>`;
      seq.forEach((j, q) => {
        stars[j].classList.add('was');
        stars[j].replaceChildren(h('b', String(q + 1)));
      });
      if (!ok) {
        const j = mine[mine.length - 1];
        stars[j].classList.add('bad');
        stars[j].appendChild(icon('no'));
      }
      c.feel(ok, sky.querySelector('svg'));
      c.say(
        h(
          'p',
          h('b.v', ok ? `${n} in a row. ` : 'Lost it. '),
          ok
            ? ''
            : `You got ${mine.length - 1} right. This is the path${back ? ', from the start' : ''}. Look at the shape it makes.`,
          hush(ok ? '' : ` Star ${seq.map(j => j + 1).join(', ')}.`),
        ),
        ok,
      );
      await c.on(ok, 1100);
    }
    return result(
      c,
      [
        ['Longest', String(best)],
        ['Right', `${c.hits} of ${N}`],
      ],
      ['See the path as a shape, not a list. A hook, a letter, a dog.', 'Break it into threes as it goes by.'],
      { best },
    );
  },
);
export const MEMORY: Drill[] = [nback, spans];
