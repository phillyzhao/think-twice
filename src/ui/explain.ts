/**
 * One plain sentence behind every number in the game. `num('heart', '62')` makes a number you can click, and `explain('heart', el)` opens the same
 * little bubble next to anything else. A number without an entry in here shouldn't be on the screen.
 */
import { h, Kid, say } from '../core/dom';
import { SKILL } from '../core/state';
import { partOf, PARTS } from '../data/parts';
import { ui } from './shell';

interface Meaning {
  name: string;
  text: string;
}
const MEANS: Record<string, Meaning> = {
  // ---------- what you do with people, and what you do in drills ----------
  heart: {
    name: 'Heart',
    text: 'How much of what there was to get right you got right in simulations, the first time you played each one. The newest ones count the most. Clicking at random gets 0.',
  },
  mind: { name: 'Mind', text: 'How far up you get in the drills, on average. 0 is where guessing gets you, and 100 is the hardest level there is.' },
  // ---------- one simulation ----------
  worked: { name: 'How many worked', text: 'How many of your choices in this simulation went over well.' },
  kind: {
    name: 'Everyday, hard, heavy',
    text: 'Hard means that people who tested the game missed the best answer here more often. Heavy only says that it\u2019s about something serious.',
  },
  best: { name: 'Your best run', text: 'How many of your choices went over well, the time it went best.' },
  sync: {
    name: 'In sync',
    text: 'How well the two of you were getting along at that moment. It goes up after a good choice and down after a bad one.',
  },
  gut: { name: 'Your first instinct', text: 'How often what you did in the end was a good move, whatever your first instinct was.' },
  // ---------- drills ----------
  level: {
    name: 'Level',
    text: 'How hard the questions in this drill are for you right now. It goes up when you get most of them right and down when you don\u2019t.',
  },
  // ---------- the test ----------
  test: {
    name: 'Test results',
    text: '0 is what you get by clicking at random. 100 is not a single mistake, and nobody\u2019s supposed to get close to that. It\u2019s only for comparing you to you.',
  },
  sure: {
    name: 'How sure this is',
    text: 'You\u2019re somewhere in the soft part around the dot, nine times out of ten. The more questions you answer, the smaller it gets.',
  },
  luck: {
    name: 'What luck can do',
    text: 'The gray part is how far luck alone could move you between two tests. Only a dot outside of it means something really changed.',
  },
  practiced: {
    name: 'What you practice',
    text: 'The average of the parts that also come up in the drills and simulations. Better here can mean you got better, or that you got used to this kind of question.',
  },
  never: {
    name: 'What you never practice',
    text: 'The average of the parts that only exist in this test. If these go up too, it\u2019s not just from knowing the drills.',
  },
  // ---------- somebody who knows you ----------
  knows: {
    name: 'How somebody sees you',
    text: 'What the person you asked picked, from \u201calmost never\u201d to \u201calmost always.\u201d Yellow is what you said about yourself.',
  },
  // ---------- everything else ----------
  version: {
    name: 'Version',
    text: 'It goes up the more you play, whether or not you get things right. It says how long you\u2019ve been at it, not how good you are.',
  },
  points: { name: 'Points', text: 'You get some for everything you finish. They only decide which version of you this is.' },
  streak: { name: 'Days in a row', text: 'How many days in a row you did something in here.' },
  played: { name: 'Time played', text: 'Time you spent in simulations and drills, without the pauses.' },
  done: { name: 'Simulations played', text: 'How many different simulations you\u2019ve finished at least once.' },
};
for (const [id, s] of Object.entries(SKILL))
  MEANS[id] = {
    name: s.name,
    text:
      s.kind === 'heart'
        ? `${s.what[0].toUpperCase() + s.what.slice(1)}. How much of it you got right in simulations, the first time you played each one. After only a few, it stays close to your other skills.`
        : `${s.what[0].toUpperCase() + s.what.slice(1)}. How far up you get in the drills for it. 0 is where guessing gets you, and 100 is the hardest level.`,
  };
for (const p of PARTS)
  MEANS['test:' + p.id] = {
    name: p.name,
    text: `${p.line}${/[.?]$/.test(p.line) ? '' : '.'} ${p.drills.length ? 'The drills practice this too.' : 'Nothing else in the game practices this.'} 0 is clicking at random, and 100 is not a single mistake.`,
  };

/** Behind a dash: what to play to get a number. */
const notYet = (id: string): Meaning => {
  const mind = id === 'mind' || SKILL[id]?.kind === 'mind';
  return {
    name: `${MEANS[id]?.name || 'This'}: not enough to go on yet`,
    text: `Play a few more ${mind ? 'drills' : 'simulations'}${id in SKILL ? ' for it' : ''}, and a number shows up here.`,
  };
};
export const meaning = (id: string): Meaning | null => MEANS[id] || null;
/** Another number that needs explaining. */
export const means = (id: string, name: string, text: string) => {
  MEANS[id] = { name, text };
};

/** Where something is in the window. Safari measures inside enlarged text differently from Chrome, so this checks which of the two it got. */
function whereIs(el: Element) {
  const r = el.getBoundingClientRect(),
    z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1;
  const hit = (k: number) => {
    const at = document.elementFromPoint((r.left + r.width / 2) * k, (r.top + r.height / 2) * k);
    return !!at && (el.contains(at) || at.contains(el));
  };
  const k = z === 1 || hit(1) || !hit(z) ? 1 : z;
  return { left: r.left * k, top: r.top * k, width: r.width * k, bottom: r.bottom * k };
}
const EDGE = 14,
  GAP = 10;
let open: { el: HTMLElement; from: HTMLElement | null; off: () => void } | null = null;
function shut() {
  if (!open) return;
  const { el, from, off } = open;
  open = null;
  off();
  el.remove();
  from?.setAttribute('aria-expanded', 'false');
}
/** Opens the sentence behind a number in a little bubble next to it. A second click, a click anywhere else, or Escape closes it. */
export function explain(id: string, at?: Element | null, m: Meaning | null = meaning(id)) {
  const from = (at as HTMLElement) || null;
  if (!m) return;
  const again = from && open?.from === from;
  shut();
  if (again) return;
  const box = from ? whereIs(from) : null,
    el = h('div.explain', { role: 'dialog', 'aria-label': m.name }, h('b', m.name), h('p', m.text)) as HTMLElement;
  ui.appendChild(el);
  const wide = el.offsetWidth,
    tall = el.offsetHeight,
    below = box ? box.bottom + GAP : (innerHeight - tall) / 2,
    fits = below + tall < innerHeight - EDGE;
  el.style.left = (box ? Math.min(innerWidth - wide - EDGE, Math.max(EDGE, box.left + box.width / 2 - wide / 2)) : (innerWidth - wide) / 2) + 'px';
  el.style.top = (fits || !box ? below : Math.max(EDGE, box.top - GAP - tall)) + 'px';
  from?.setAttribute('aria-expanded', 'true');
  say(`${m.name}. ${m.text}`);
  const click = (e: Event) => {
    const t = e.target;
    if (!(t instanceof Node) || (!el.contains(t) && !from?.contains(t))) shut();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      shut();
      from?.focus();
    }
  };
  const gone = new MutationObserver(() => {
    if (from && !from.isConnected) shut();
  });
  gone.observe(ui, { childList: true });
  addEventListener('pointerdown', click, true);
  addEventListener('keydown', key, true);
  addEventListener('wheel', shut, { passive: true });
  addEventListener('resize', shut);
  open = {
    el,
    from,
    off: () => {
      gone.disconnect();
      removeEventListener('pointerdown', click, true);
      removeEventListener('keydown', key, true);
      removeEventListener('wheel', shut);
      removeEventListener('resize', shut);
    },
  };
}
/** The same for a word: the name of a line, for example. */
export const asks = (id: string, text: string): HTMLElement =>
  h(
    'button.asks',
    {
      type: 'button',
      title: 'What does this mean?',
      'aria-expanded': 'false',
      onclick: (e: Event) => {
        e.stopPropagation();
        explain(id, e.currentTarget as Element);
      },
    },
    text,
  );
/** A number you can click to find out what it means. Without anything to go on it's a dash, and that can be clicked too. */
export const num = (id: string, value: Kid | null, cls = ''): HTMLElement => {
  const none = value === null || value === undefined || value === '',
    m = MEANS[id];
  return h(
    'button',
    {
      class: 'num1 ' + cls,
      type: 'button',
      title: 'What does this mean?',
      'aria-expanded': 'false',
      'aria-label': `${m?.name || ''}: ${none ? 'no number yet' : typeof value === 'object' ? '' : value}. What does this mean?`,
      onclick: (e: Event) => explain(id, e.currentTarget as Element, none ? notYet(id) : m),
    },
    none ? '\u2013' : value,
  );
};
