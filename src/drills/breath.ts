/**
 * Slow breathing with the brain. The sounds alone are enough: rising notes mean in, falling notes mean out, one soft
 * bell means hold.
 */
import * as A from '../core/audio';
import { clamp, clock, lerp } from '../core/dom';
import { calm } from '../ui/shell';
import { engine } from '../three/engine';
import type { BrainView } from '../three/brain';
import { Ctx, Drill, h, plural } from './core';

/** The brain on the screen follows this: 0 is all the way out, 1 is all the way in. app.ts connects it. */
let follow: ((v: number) => void) | null = null;
export const setBreathHook = (f: typeof follow) => {
  follow = f;
};

/** Seconds for in, hold, out, hold. The double sigh has a second, smaller breath instead of the first hold. */
interface Rhythm {
  name: string;
  what: string;
  t: [number, number, number, number];
  twice?: boolean;
}
const RHYTHMS: Rhythm[] = [
  { name: 'Six a minute', what: 'In for four, out for six. The everyday one.', t: [4, 0, 6, 0] },
  {
    name: 'Double sigh',
    what: 'In, a little more on top, then a long way out. Good when you\u2019re wound up.',
    t: [2.2, 0.9, 6.5, 0.6],
    twice: true,
  },
  { name: 'Box', what: 'Four in, hold four, out four, hold four. Good before something hard.', t: [4, 4, 4, 4] },
];
const LENGTHS = [1, 2, 5],
  MIN = ['', 'one minute', 'two minutes', '', '', 'five minutes'];
/** The dots around the ring. */
const DOTS = 60;
type Way = 'in' | 'more' | 'out' | 'hold' | 'end';
/** audio.ts plays this. The old name still works if the new sound isn't there. */
const sound = (way: Way, secs: number) => {
  const f = (A as Record<string, any>)['breathSound'];
  if (f) f(way, secs);
  else if (way !== 'hold' && way !== 'end') A.breathTone(way !== 'out', secs);
};

const breath: Drill = {
  id: 'breath',
  flat: true,
  name: 'Breathe',
  skill: 'calm',
  kind: 'heart',
  mins: 2,
  max: 5,
  line: 'A few minutes of slow breathing.',
  how: 'Breathe in while the brain gets brighter. Breathe out, slower, while it dims. Through your nose if you can.',
  proof:
    'In one study, five minutes a day of long breaths out lifted people\u2019s mood more than meditating did (Balban 2023). In a bigger one with 400 people, slow breathing did no better than a pretend version (Fincham 2023). Try it and see what it does for you.',
  async run(c) {
    // the last area the mouse touched would stay lit and color everything
    (engine.view as unknown as BrainView | null)?.setHover?.(null);
    const rec = c.rec as { len?: number; kind?: number };
    let mins = LENGTHS.includes(rec.len!) ? rec.len! : 2;
    const len = h(
      'div.lens',
      { role: 'group', 'aria-label': 'How long' },
      LENGTHS.map(m => h('button.chip', { type: 'button', 'data-m': m, onclick: () => set(m) }, `${m} min`)),
    ) as HTMLElement;
    const set = (m: number) => {
      mins = m;
      len.querySelectorAll<HTMLElement>('.chip').forEach(b => {
        const on = +b.dataset.m! === m;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    };
    set(mins);
    c.put(
      h(
        'div.how.bhow',
        h('h2', 'Breathe with it'),
        h('p', 'You can close your eyes. Notes going up mean breathe in, notes going down mean breathe out.'),
        len,
      ),
    );
    await c.arrive();
    const k = await c.choose(
      RHYTHMS.map(r => [h('b', r.name), h('small', r.what)]),
      { cls: 'three rhythms', names: RHYTHMS.map(r => `${r.name}. ${r.what}`) },
    );
    rec.len = mins;
    rec.kind = k;
    const r = RHYTHMS[k],
      total = mins * 60,
      dots = Array.from({ length: DOTS }, (_, i) => {
        const a = (i / DOTS) * Math.PI * 2 - Math.PI / 2;
        return `<circle cx="${(100 + Math.cos(a) * 92).toFixed(2)}" cy="${(100 + Math.sin(a) * 92).toFixed(2)}" r="1.500"/>`;
      }).join(''),
      orb = h('div.orb', { html: `<svg viewBox="0 0 200 200" aria-hidden="true">${dots}</svg>` }) as HTMLElement,
      word = h('p.blab', { role: 'status' }) as HTMLElement,
      left = h('p.bleft') as HTMLElement;
    c.put(orb, word, left);
    const D = [...orb.querySelectorAll('circle')],
      svg = orb.querySelector('svg')!;
    A.music(null);
    await c.wait(600);
    let v = 0,
      n = 0;
    const t0 = performance.now(),
      gone = () => (performance.now() - t0) / 1000,
      still = calm();
    const go = async (to: number, secs: number, text: string, way: Way) => {
      if (secs < 0.1) return;
      word.textContent = text;
      sound(way, secs);
      const from = v,
        q0 = performance.now();
      await c.race(
        new Promise<void>(done => {
          const f = () => {
            if (c.dead) return done();
            const q = clamp((performance.now() - q0) / 1000 / secs);
            v = lerp(from, to, 0.5 - Math.cos(q * Math.PI) / 2);
            const lit = Math.round(v * DOTS);
            D.forEach((d, i) => d.classList.toggle('on', i < lit));
            if (!still) svg.style.transform = `scale(${(0.62 + v * 0.38).toFixed(4)})`;
            follow?.(v);
            left.textContent = clockText(Math.max(0, total - gone()));
            q < 1 ? requestAnimationFrame(f) : done();
          };
          f();
        }),
      );
    };
    const round = r.t.reduce((a, b) => a + b, 0);
    do {
      await go(r.twice ? 0.72 : 1, r.t[0], 'In', 'in');
      await go(1, r.t[1], r.twice ? 'A little more' : 'Hold', r.twice ? 'more' : 'hold');
      await go(0, r.t[2], r.twice ? 'All the way out' : 'Out', 'out');
      await go(0, r.t[3], r.twice ? '' : 'Hold', 'hold');
      n++;
    } while (gone() < total - round / 2);
    follow?.(0);
    sound('end', 2);
    word.textContent = 'That\u2019s it.';
    left.textContent = `${plural(n, 'breath')} in ${MIN[mins]}`;
    await c.wait(2600);
    return {
      acc: 1,
      level: 1,
      items: [],
      mins,
      head: `That\u2019s ${MIN[mins]}.`,
      stats: [['Breaths', String(n)]],
      tips: ['One long breath out works anywhere. Before you answer an email is a good place.'],
    };
  },
};
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const BREATH: Drill[] = [breath];
void clock;
export type { Ctx };
