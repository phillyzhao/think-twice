/** The Memory Palace: walk through a house, see one strange thing in every spot, walk back, and say what was where. */
import * as A from '../core/audio';
import { pick, shuffle } from '../core/dom';
import { clamp, Drill, h, result, ri } from './core';
import { engine } from '../three/engine';
import { House, STOPS } from './house';

/** Forty things that are hard to forget, and the picture each one is made from. */
export const THINGS: [string, string][] = [
  ['an anchor', '\u2693'],
  ['an accordion', '\u{1FA97}'],
  ['a lobster', '\u{1F99E}'],
  ['a robot', '\u{1F916}'],
  ['a violin', '\u{1F3BB}'],
  ['a cactus', '\u{1F335}'],
  ['a telescope', '\u{1F52D}'],
  ['a sandwich', '\u{1F96A}'],
  ['a parrot', '\u{1F99C}'],
  ['a snowman', '\u26C4'],
  ['a trumpet', '\u{1F3BA}'],
  ['a pineapple', '\u{1F34D}'],
  ['a red lantern', '\u{1F3EE}'],
  ['a ghost', '\u{1F47B}'],
  ['a drum', '\u{1F941}'],
  ['a pumpkin', '\u{1F383}'],
  ['a rocket', '\u{1F680}'],
  ['a globe', '\u{1F30D}'],
  ['an octopus', '\u{1F419}'],
  ['a crown', '\u{1F451}'],
  ['a dinosaur', '\u{1F996}'],
  ['a penguin', '\u{1F427}'],
  ['a guitar', '\u{1F3B8}'],
  ['an elephant', '\u{1F418}'],
  ['a birthday cake', '\u{1F382}'],
  ['a giant mushroom', '\u{1F344}'],
  ['a flamingo', '\u{1F9A9}'],
  ['a volcano', '\u{1F30B}'],
  ['a snail', '\u{1F40C}'],
  ['a mouse trap', '\u{1FAA4}'],
  ['a teapot', '\u{1FAD6}'],
  ['a scooter', '\u{1F6F5}'],
  ['a tornado', '\u{1F32A}\uFE0F'],
  ['a banana', '\u{1F34C}'],
  ['a crocodile', '\u{1F40A}'],
  ['a needle and thread', '\u{1FAA1}'],
  ['a red telephone', '\u260E\uFE0F'],
  ['a unicorn', '\u{1F984}'],
  ['a traffic light', '\u{1F6A6}'],
  ['a red balloon', '\u{1F388}'],
];
const bare = (t: string) => t.replace(/^an? /, '');
/** Seconds you get to look at each thing. Less time further up. */
const LOOK = (l: number) => (l > 8 ? 2.5 : 3.4);
const palace: Drill = {
  id: 'palace',
  name: 'Memory Palace',
  skill: 'memory',
  kind: 'mind',
  mins: 4,
  max: 12,
  line: 'Remember a long list by putting it in a house.',
  how: 'You\u2019re going to walk through a house. There\u2019s one thing in each spot. Picture it there doing something stupid. Then you walk back and get asked what was where. People have used this for over two thousand years, and it still works.',
  async run(c) {
    await c.intro(h('p', palace.how));
    const n = clamp(Math.round(4 + c.lvl * 0.8), 5, STOPS.length),
      things = shuffle(THINGS).slice(0, n),
      missed: HTMLElement[] = [];
    const house = c.stage ? new House() : null;
    if (house) {
      c.put(h('div.loc', h('small', 'Building the house')));
      await c.wait(30);
      await c.race(house.ready());
      c.put();
      c.view(house);
      house.build();
      A.ui('build');
    }
    c.plan(n);
    await c.wait(house ? 1300 : 0);
    for (let i = 0; i < n; i++) {
      if (house && i) {
        c.put();
        await c.race(house.go(i));
      }
      c.step(i);
      house?.put(i, things[i][1]);
      c.flash(
        h('div.loc', { 'data-say': `${STOPS[i].at}: ${things[i][0]}.` }, h('small', STOPS[i].at), h('b', things[i][0])),
      );
      c.board.focus({ preventScroll: true });
      A.beat();
      await c.wait(LOOK(c.lvl) * 1000 + 500);
      house?.take();
      await c.wait(120);
    }
    // something else in between, so it isn't just still ringing in your ears
    c.page?.classList.add('dimmed');
    const by = c.lvl < 4 ? pick([3, 4, 6]) : pick([6, 7, 8, 9]);
    let v = ri(81, 119);
    for (let i = 0; i < 4; i++) {
      c.put(
        h(
          'div.how',
          h('h2', String(v)),
          h(
            'p',
            i ? `And minus ${by} again?` : `First, something else to clear your head. What\u2019s ${v} minus ${by}?`,
          ),
        ),
      );
      c.read(`${v} minus ${by}?`);
      v -= by;
      c.key = v;
      const a = await c.number({ label: `${v + by} minus ${by}` });
      if (a !== v) {
        c.say(h('p', h('b.v', `It\u2019s ${v}.`)), 'part');
        await c.next();
      }
    }
    c.page?.classList.remove('dimmed');
    // and back the way you came
    c.plan(n);
    for (let i = n - 1; i >= 0; i--) {
      c.put(h('div.loc.back1', h('small', i === n - 1 ? 'Now walk back.' : '')));
      if (house) {
        await c.race(house.go(i));
        house.put(i, '?', '#9fe2ff');
      }
      const o = shuffle([things[i], ...shuffle(things.filter(x => x !== things[i])).slice(0, 3)]),
        right = o.indexOf(things[i]);
      c.flash(
        h(
          'div.loc',
          { 'data-say': `What was at this spot: ${STOPS[i].name}?` },
          h('small', STOPS[i].at),
          h('b', 'What was here?'),
        ),
      );
      const w = await c.choose(
          o.map(x => bare(x[0])),
          { cls: 'four spots', right },
        ),
        ok = w === right;
      c.mark(ok, 0.3);
      house?.put(i, things[i][1]);
      c.reveal(right, w);
      if (!ok) missed.push(h('li', `${STOPS[i].at}: `, h('b', things[i][0]), '.'));
      c.say(
        h(
          'p',
          h('b.v', ok ? 'Yes, ' + things[i][0] + '.' : `It was ${things[i][0]}.`),
          ok ? '' : ` Look at it once more, ${STOPS[i].at[0].toLowerCase() + STOPS[i].at.slice(1)}.`,
        ),
        ok,
      );
      await c.on(ok, 1000);
      house?.take();
    }
    c.view(null);
    return result(
      c,
      [['Places', `${c.hits} of ${n}`]],
      [
        'Make each picture gross, loud or impossible. You forget the normal ones.',
        'Use it today: take five things you can\u2019t forget and put them around your own house.',
      ],
      { missed },
    );
  },
};
export const PALACE: Drill[] = [palace];
declare const __DEV__: boolean;
// for pictures of every spot and every thing (dev build)
if (__DEV__)
  (window as any).tryHouse = () => {
    const house = new House();
    engine.paused = false;
    engine.show(house);
    return { house, STOPS, THINGS };
  };
