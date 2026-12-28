/** Shapes: turn it in your head, fold it in your head. After a mistake you get to watch it happen. */
import { clamp, clock, ease, pick, shuffle } from '../core/dom';
import { calm } from '../ui/shell';
import { Ctx, Drill, h, mean, result, svg } from './core';
import {
  asTurn,
  between,
  clear,
  Cube,
  drawCubes,
  drawFolded,
  drawFolding,
  drawSheet,
  foldPuzzle,
  sameHoles,
  spin,
  tellFolds,
  tellHoles,
  times,
  Turn,
  turnChoices,
  TURNS,
  unfold,
} from './space';

const drill = (
  id: string,
  name: string,
  max: number,
  line: string,
  how: string,
  run: Drill['run'],
  proof?: string,
): Drill => ({ id, name, skill: 'space', kind: 'mind', mins: 4, max, line, how, run, proof });
const TARGET = '#f2bd4a',
  OTHER = '#8fd0c2';
/** Runs `f` from 0 to 1. Right to the end when animations are off. */
export function tween(c: Ctx, ms: number, f: (k: number) => void): Promise<void> {
  if (calm()) {
    f(1);
    return Promise.resolve();
  }
  const t0 = performance.now(),
    d = Math.max(1, ms * clock.k);
  return c.race(
    new Promise<void>(res => {
      const go = () => {
        if (c.dead) return res();
        const k = clamp((performance.now() - t0) / d);
        f(ease(k));
        k < 1 ? requestAnimationFrame(go) : res();
      };
      go();
    }),
  );
}
/** Out of a few random ways to look at it, the one where the cubes hide each other the least. */
function view(s: Cube[], make: () => Turn): Turn {
  let best = make(),
    b = clear(s, best);
  for (let i = 0; i < 16 && b < 0.8; i++) {
    const t = make(),
      k = clear(s, t);
    if (k > b) {
      best = t;
      b = k;
    }
  }
  return best;
}

// ---------- Mental Rotation ----------
const WRONG = [
  '',
  'That one is the mirror image.',
  'That one has a cube in the wrong place.',
  'That one is mirrored, and it has a cube in the wrong place.',
];
const turn = drill(
  'turn',
  'Mental Rotation',
  10,
  'Same shape from another side, or a mirror image?',
  'The yellow shape has been turned. Only one of the others is really the same shape. The rest are flipped, or have a cube in the wrong place.',
  async c => {
    await c.intro(h('p', turn.how), h('p.keys1', 'After each one, the yellow shape turns until it matches.'));
    const took: number[] = [],
      N = 9;
    c.plan(N);
    const wild = () => Math.random() - 0.5;
    for (let i = 0; i < N; i++) {
      const set = turnChoices(clamp(4 + Math.floor(c.lvl / 2), 5, 9)),
        k = 0.35 + (c.lvl / 10) * 1.3,
        base = view(set[0], () => spin(0.45 + wild() * 0.3, 0.6 + wild() * 0.9, 0));
      const op = shuffle(
          set.map((s, j) => {
            const r = pick(TURNS),
              cubes = s.map(r);
            const t = view(cubes, () =>
              spin(0.45 + wild() * k, 0.6 + wild() * k * 2, wild() * k * (c.lvl > 4 ? 1.2 : 0.3)),
            );
            return { j, cubes, t, r };
          }),
        ),
        right = op.findIndex(o => o.j === 0);
      const big = h(
        'div.solid',
        { 'data-say': 'A shape made of cubes. Which of the four is the same shape, only turned?' },
        svg(200, 200, drawCubes(set[0], base, TARGET), '', 'The shape to look for'),
      ) as HTMLElement;
      await c.ask(big);
      const v = await c.choose(
          op.map(o => svg(200, 200, drawCubes(o.cubes, o.t, OTHER))),
          { cls: 'pix solids', right, names: op.map((_, n) => `Shape ${n + 1}`) },
        ),
        ok = v === right;
      took.push(c.since);
      c.mark(ok, 0.6);
      c.reveal(right, v);
      c.say(
        h(
          'p',
          h('b.v', ok ? 'Same shape. ' : 'Not that one. '),
          ok ? '' : `${WRONG[op[v].j]} Watch the yellow one turn.`,
        ),
        ok,
      );
      const goal = times(op[right].t, asTurn(op[right].r)),
        pic = big.querySelector('svg')!;
      await tween(c, ok ? 520 : 1100, x => {
        pic.innerHTML = drawCubes(set[0], between(base, goal, x), TARGET);
      });
      await c.on(ok, 420);
    }
    return result(
      c,
      [
        ['Right', `${c.hits} of ${N}`],
        ['Typical time', (mean(took) / 1000).toFixed(1) + ' s'],
      ],
      [
        'Follow the longest arm to its end, then ask which way it bends. That one bend decides most of them.',
        'Turn your hand if it helps. It\u2019s not cheating.',
      ],
    );
  },
  'Spatial skill responds well to practice, and helps with learning math and engineering.',
);

// ---------- Paper Folding ----------
const fold = drill(
  'fold',
  'Paper Folding',
  8,
  'Fold it, punch it, and open it in your head.',
  'Watch the paper fold. Then a hole gets punched through all the layers. What does it look like when you unfold it?',
  async c => {
    await c.intro(h('p', fold.how), h('p.keys1', 'After each one, you get to watch it open.'));
    const N = 8;
    c.plan(N);
    for (let i = 0; i < N; i++) {
      const p = foldPuzzle(c.lvl),
        n = p.steps.length - 1,
        big = svg(200, 200, drawFolded(p, 0), 'sheet', 'The paper'),
        strip = h('div.strip', { 'aria-hidden': 'true' }) as HTMLElement,
        pic = big.querySelector('svg')!;
      const still = (k: number, punched = false) => strip.appendChild(svg(200, 200, drawFolded(p, k, punched)));
      await c.ask(
        h('div.foldsheet', { 'data-say': `${tellFolds(p)} What does it look like when you open it?` }, big, strip),
      );
      for (let k = 1; k <= n; k++) {
        await tween(c, 520, x => {
          pic.innerHTML = drawFolding(p, k, x);
        });
        pic.innerHTML = drawFolded(p, k);
        still(k);
        await c.wait(170);
      }
      pic.innerHTML = drawFolded(p, n, true);
      still(n, true);
      await c.wait(120);
      const right = p.opts.findIndex(o => sameHoles(o, p.ans)),
        v = await c.choose(
          p.opts.map(o => svg(200, 200, drawSheet(o))),
          { cls: 'pix sheets', right, names: p.opts.map(tellHoles) },
        ),
        ok = v === right;
      c.mark(ok, 0.6);
      c.reveal(right, v);
      c.say(
        h(
          'p',
          h('b.v', ok ? 'Yes. ' : 'Not that one. '),
          ok ? '' : 'Undo the last fold first, and mirror the holes across it. Watch.',
        ),
        ok,
      );
      // open it again, one fold at a time
      for (let k = n; k > 0; k--) {
        const shut = unfold(p.steps, p.holes, n - k),
          open = unfold(p.steps, p.holes, n - k + 1);
        await tween(c, ok ? 240 : 620, x => {
          pic.innerHTML = drawFolding(p, k, 1 - x);
        });
        pic.innerHTML =
          k > 1
            ? drawFolded(p, k - 1, false, open)
            : drawSheet(
                open,
                open.filter(q => !shut.includes(q)),
              );
        await c.wait(ok ? 60 : 420);
      }
      await c.on(ok, 420);
    }
    return result(
      c,
      [['Right', `${c.hits} of ${N}`]],
      [
        'Go backward. Open the last fold first and mirror every hole across it.',
        'Count: one hole through two folds comes out as four.',
      ],
    );
  },
);
export const SHAPES: Drill[] = [turn, fold];
