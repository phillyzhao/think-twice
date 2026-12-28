/** The first screens: the title, who you are, who's in your life, how you want to answer, and how you want to play. */
import { $, add, clear, h, Kid, say, wait } from '../core/dom';
import * as A from '../core/audio';
import { content } from '../core/assets';
import { HAIRS, SKINS, STYLES_F, STYLES_M } from '../data/cast';
import { exportDamaged, found, foundRead, S, save, sceneBy } from '../core/state';
import { GAME } from '../name';
import { DRILLS } from '../drills';
import { nice } from '../scene/player';
import { portrait } from '../three/world';
import { app, back } from './app';
import { toBrain } from './hub';
import { sumText } from './help';
import { calm, room, show } from './shell';

const STYLE_NAME: Record<string, string> = {
  wavy: 'Wavy',
  bob: 'Bob',
  long: 'Long',
  bun: 'Bun',
  pony: 'Ponytail',
  curlylong: 'Long curls',
  afro: 'Afro',
  braids: 'Braids',
  short: 'Short',
  hijab: 'Hijab',
  part: 'Parted',
  mop: 'Mop',
  curly: 'Curls',
  buzz: 'Buzz cut',
  locs: 'Locs',
  bald: 'None',
};

// ---------- pieces ----------
/** A row of buttons where one is on. */
function chips(name: string, options: [any, string][], now: () => any, pick: (v: any) => void): HTMLElement {
  const g = h('div.ways', { role: 'group', 'aria-label': name }) as HTMLElement;
  const draw = (focus?: any) => {
    clear(g);
    add(
      g,
      options.map(([v, n]) =>
        h(
          'button.chip',
          {
            class: now() === v ? 'on' : '',
            'aria-pressed': String(now() === v),
            onclick: () => {
              pick(v);
              A.ui('tick');
              draw(v);
            },
          },
          n,
        ),
      ),
    );
    if (focus !== undefined) (g.children[options.findIndex(o => o[0] === focus)] as HTMLElement)?.focus();
  };
  draw();
  return g;
}
/** The same, with colors. */
function swatches(name: string, colors: string[], now: () => number, pick: (i: number) => void): HTMLElement {
  const g = h('div.sws', { role: 'group', 'aria-label': name }) as HTMLElement;
  const draw = (focus = -1) => {
    clear(g);
    add(
      g,
      colors.map((c, i) =>
        h('button', {
          style: { background: c },
          'aria-label': `${name} ${i + 1} of ${colors.length}`,
          'aria-pressed': String(i === now()),
          onclick: () => {
            pick(i);
            A.ui('tick');
            draw(i);
          },
        }),
      ),
    );
    (g.children[focus] as HTMLElement)?.focus();
  };
  draw();
  return g;
}
const line = (name: string, ...c: Kid[]) => h('div.setline', h('span', name), h('div', c));

/** Days adds a step here, "What do you want to work on?": `focusStep(next)` in days.ts shows it and calls `next` when it's done. */
const hasFocusStep = () => typeof (app as any).focusStep === 'function';
const STEPS = () => ['who', 'people', 'begin2', ...(hasFocusStep() ? ['focusStep'] : []), 'begin3'];
/** The first time through: goes to the step after this one. */
const next = (name: string) => {
  const L = STEPS(),
    to = L[L.indexOf(name) + 1];
  if (to === 'focusStep') (app as any).focusStep(() => app.begin3());
  else if (to === 'begin3') app.begin3();
  else (app as any)[to](true);
};
const before = (name: string) => {
  const L = STEPS(),
    to = L[L.indexOf(name) - 1];
  if (!to) return null;
  return h(
    'button.btn.ghost',
    { onclick: () => (to === 'focusStep' ? (app as any).focusStep(() => app.begin3()) : (app as any)[to](true)) },
    'Back',
  );
};
/** One step: a title, what's in it, and a strip with the buttons that never leaves the window. Days can use this one too. */
export function step(name: string, first: boolean, title: string, body: Kid, buttons: Kid) {
  back();
  const L = STEPS();
  show(
    name,
    h(
      'div.step',
      { 'data-title': title },
      h(
        'section.sheet.stepsheet',
        h('header', first ? h('p.eyebrow', `${L.indexOf(name) + 1} of ${L.length}`) : null, h('h1', title)),
        h('div.stepbody', body),
        h('footer.stepgo', buttons),
      ),
    ),
    'dim',
  );
}

export const start = {
  // ---------- the title ----------
  /** First thing anyone sees. */
  front() {
    const b = toBrain(),
      spot = S.spot && sceneBy(S.spot.id) ? S.spot : null,
      [one, two] = GAME.toUpperCase().split(' '),
      played = !!S.seen.intro;
    const place = () => {
      if (!el.isConnected) return removeEventListener('resize', place);
      b.setShift(room('narrow') && room('tall') ? 0 : -0.2);
    };
    b.select(null);
    b.lift(true);
    b.autoSpin = !calm();
    const enter = async (f: () => void) => {
      A.unlock();
      A.ui('build');
      $('.front')?.classList.add('gone');
      await wait(calm() ? 1 : 180);
      b.lift(false);
      f();
    };
    /** Before the box is checked, the button says what it's waiting for, and takes you there. */
    const ready = (f: () => void) => () => {
      if (S.seen.adult) return void enter(f);
      check.focus();
      box.classList.remove('ask');
      void box.offsetWidth;
      box.classList.add('ask');
      say('Check the box first. This is for people who are 18 or older.');
    };
    const go = h('button.btn.big', {
      'data-focus': '1',
      onclick: ready(() => (spot ? app.resume() : played ? app.hub() : app.who(true))),
    }) as HTMLElement;
    const go2 = spot ? h('button.btn.big.ghost', { onclick: ready(() => app.hub()) }, 'Go to the brain') : null;
    const label = () => {
      const ok = !!S.seen.adult;
      go.textContent = !ok
        ? 'Check the box to start'
        : spot
          ? `Pick up ${nice(sceneBy(spot.id).title)}`
          : played
            ? `Continue day ${S.day}`
            : 'Start';
      for (const x of [go, go2]) x?.classList.toggle('waiting', !ok);
    };
    const check = h('input', {
      type: 'checkbox',
      checked: !!S.seen.adult,
      onchange: (e: any) => {
        S.seen.adult = e.target.checked;
        save();
        label();
        box.classList.remove('ask');
      },
    }) as HTMLInputElement;
    const box = h(
      'label.chk',
      check,
      h(
        'span',
        h('b', 'I\u2019m 18 or older.'),
        ' Some of these are about grief, sex, racism, abuse, addiction and suicide. You can skip any of them.',
      ),
    ) as HTMLElement;
    const out = h('button.link.outs', {
        onclick: async () => {
          await app.leaveOut();
          outs();
        },
      }) as HTMLElement,
      outs = () => {
        const n = S.set.skip.length;
        out.textContent = n ? `Leaving out ${n} ${n === 1 ? 'topic' : 'topics'}. Change that` : 'Leave some topics out';
      };
    label();
    outs();
    // The name, printed twice: your first thought, and then the second one, sliding into place over it.
    const word = (w: string) => h('span.tw', { 'data-w': w }, w);
    const el = h(
      'div.front',
      { 'data-title': GAME },
      h(
        'div.ftop',
        h('h1', { 'aria-label': GAME }, word(one), two ? word(two) : null),
        h(
          'p.fsub',
          `Practice the hard conversations before you have them for real. ${content.scenes.length} simulations, ${DRILLS.length} drills, one brain.`,
        ),
      ),
      whatHappened(),
      h('div.frow', h('div.fbox', box, out), h('div.ways', go2, go)),
    ) as HTMLElement;
    show('front', el, 'clear front0');
    place();
    addEventListener('resize', place);
  },

  // ---------- who are you ----------
  who(first: boolean) {
    const p = S.player,
      me = h('img', { alt: 'You', width: 170, height: 170 }) as HTMLImageElement,
      hair = h('div');
    const draw = () => {
      me.src = portrait({ id: 'avatar', as: 'You' }, p, 'warm', '#1b2834', 170);
      save();
    };
    const set = (f: () => void) => {
      f();
      draw();
    };
    const styles = () => {
      clear(hair);
      add(hair, [
        chips(
          'Hair style',
          (p.fem ? STYLES_F : STYLES_M).map(s => [s, STYLE_NAME[s]] as [string, string]),
          () => p.style,
          v => set(() => (p.style = v)),
        ),
      ]);
    };
    const beard = h('div') as HTMLElement,
      beards = () => {
        clear(beard);
        if (!p.fem)
          add(beard, [
            chips(
              'Beard',
              [
                [0, 'Clean-shaven'],
                [0.4, 'Stubble'],
                [0.85, 'Beard'],
              ],
              () => p.beard,
              v => set(() => (p.beard = v)),
            ),
          ]);
      };
    const name = h('input', {
      type: 'text',
      value: p.name,
      maxlength: 24,
      placeholder: 'You can leave this empty',
      'aria-label': 'Your name',
      autocomplete: 'off',
      oninput: (e: any) => {
        p.name = e.target.value.trim();
        save();
      },
    }) as HTMLInputElement;
    styles();
    beards();
    step(
      'who',
      first,
      first ? 'Who are you?' : 'You',
      h(
        'div.looks',
        h('div.mir', me),
        h(
          'div.lines',
          line('Name', name),
          line(
            'Build',
            chips(
              'Build',
              [
                [true, 'Feminine'],
                [false, 'Masculine'],
              ],
              () => p.fem,
              v =>
                set(() => {
                  p.fem = v;
                  p.style = v ? 'wavy' : 'short';
                  if (['Mom', 'Dad'].includes(p.parent)) p.parent = v ? 'Mom' : 'Dad';
                  styles();
                  beards();
                }),
            ),
          ),
          line(
            'Skin',
            swatches(
              'Skin',
              SKINS,
              () => p.skin,
              i => set(() => (p.skin = i)),
            ),
          ),
          line(
            'Hair',
            swatches(
              'Hair',
              HAIRS,
              () => p.hair,
              i => set(() => (p.hair = i)),
            ),
            hair,
          ),
          line(
            'Extras',
            chips(
              'Glasses',
              [
                [false, 'No glasses'],
                [true, 'Glasses'],
              ],
              () => p.glasses,
              v => set(() => (p.glasses = v)),
            ),
            beard,
          ),
        ),
      ),
      [
        h(
          'button.btn',
          { 'data-focus': '1', onclick: () => (first ? next('who') : app.settings()) },
          first ? 'That\u2019s me' : 'Done',
        ),
      ],
    );
    draw();
  },
  /** Who's in your life. The simulations about a partner or kids adapt, or go to the back. */
  people(first: boolean) {
    const p = S.player,
      faces = h('div.remys') as HTMLElement,
      about = h('p') as HTMLElement;
    const face = (look: any) =>
      h('img', {
        alt: 'Remy',
        width: 120,
        height: 120,
        src: portrait({ id: 'remy' }, { ...p, ...look }, 'amused', '#1b2834', 120),
      });
    const draw = () => {
      const they = p.pron === 'they';
      clear(faces);
      them.hidden = p.partner === 'no';
      kidsName.hidden = p.kids === 'no';
      // Somebody who goes by "they" still has one of two recorded voices. Which one is up to the player.
      add(
        faces,
        they
          ? (['she', 'he'] as const).map((look, i) =>
              h(
                'button',
                {
                  'aria-pressed': String((p.plook || 'she') === look),
                  'aria-label': `Remy, look and voice ${i + 1}`,
                  onclick: () => {
                    p.plook = look;
                    draw();
                    (faces.children[i] as HTMLElement).focus();
                  },
                },
                face({ pron: look }),
              ),
            )
          : [face({})],
      );
      about.textContent = they
        ? 'This is Remy, your partner in the simulations. Pick how they look and sound.'
        : 'This is Remy, your partner in the simulations.';
      S.today = null;
      save();
    };
    const them = h(
      'div.themrow',
      faces,
      h(
        'div',
        about,
        swatches(
          'Remy\u2019s skin',
          SKINS,
          () => p.pskin,
          i => {
            p.pskin = i;
            draw();
          },
        ),
      ),
    ) as HTMLElement;
    const other = h('input', {
      type: 'text',
      value: ['Mom', 'Dad'].includes(p.parent) ? '' : p.parent,
      maxlength: 12,
      placeholder: 'Something else',
      'aria-label': 'What your kids call you',
      oninput: (e: any) => {
        p.parent = e.target.value.trim() || (p.fem ? 'Mom' : 'Dad');
        redo();
        save();
      },
    });
    const calls = h('div'),
      redo = () => {
        clear(calls);
        add(calls, [
          chips(
            'They call you',
            [
              ['Mom', 'Mom'],
              ['Dad', 'Dad'],
            ],
            () => p.parent,
            v => {
              p.parent = v;
              other.value = '';
              save();
            },
          ),
        ]);
      };
    const kidsName = h('div.setline.sub', h('span', 'They call you'), h('div.ways', calls, other)) as HTMLElement;
    redo();
    step(
      'people',
      first,
      first ? 'Who\u2019s in your life?' : 'The people in your life',
      [
        line(
          'Your partner',
          chips(
            'Your partner',
            [
              ['she', 'She'],
              ['he', 'He'],
              ['they', 'They'],
              ['no', 'I don\u2019t have a partner'],
            ],
            () => (p.partner === 'no' ? 'no' : p.pron),
            v => {
              if (v === 'no') p.partner = 'no';
              else {
                p.partner = 'yes';
                p.pron = v;
              }
              draw();
            },
          ),
          them,
        ),
        line(
          'Kids',
          chips(
            'Kids',
            [
              ['yes', 'I have kids'],
              ['no', 'I don\u2019t have kids'],
            ],
            () => (p.kids === 'no' ? 'no' : 'yes'),
            v => {
              p.kids = v;
              draw();
            },
          ),
        ),
        kidsName,
        h(
          'p.small',
          'Some simulations are about a partner or kids. If you don\u2019t have any, those come last, as practice for later.',
        ),
      ],
      [
        first ? before('people') : null,
        h(
          'button.btn',
          { 'data-focus': '1', onclick: () => (first ? next('people') : app.settings()) },
          first ? 'Go on' : 'Done',
        ),
      ],
    );
    draw();
  },
  begin2() {
    const opt = (v: 'both' | 'lines' | 'type', t: string, d: string) =>
      h(
        'button.bigopt',
        {
          onclick: () => {
            S.set.answer = v;
            S.seen.intro = true;
            save();
            A.ui('tick');
            next('begin2');
          },
        },
        h('b', t),
        h('span', d),
      );
    step(
      'begin2',
      true,
      'How do you want to answer?',
      [
        opt(
          'both',
          'A mix',
          'Usually you pick from a few options. At the big moments, you type what you\u2019d really say.',
        ),
        opt('lines', 'Give me options', 'You always pick from a few things you could say or do.'),
        opt(
          'type',
          'I\u2019ll type it',
          'You always use your own words. It\u2019s the hardest, and it works the best.',
        ),
        h('p.small', 'What you type never leaves this computer.'),
      ],
      [before('begin2'), h('p.small', 'Pick one to go on. You can change it any time in Settings.')],
    );
  },
  begin3() {
    const opt = (limits: boolean, t: string, d: string) =>
      h(
        'button.bigopt',
        {
          onclick: () => {
            S.set.limits = limits;
            S.seen.open = true;
            S.today = null;
            save();
            A.ui('tick');
            app.hub();
          },
        },
        h('b', t),
        h('span', d),
      );
    step(
      'begin3',
      true,
      'How do you want to play?',
      [
        h(
          'p',
          'There\u2019s no perfect answer in here. You can mess up as much as you want, go back, and try something else.',
        ),
        opt(
          false,
          'No limits',
          'Everything\u2019s open right now, including the tests. Play as much as you want, in any order.',
        ),
        opt(
          true,
          'One day at a time',
          'About 25 minutes a day for ninety days. It sticks better when you spread it out.',
        ),
      ],
      [
        before('begin3'),
        h(
          'p.small',
          'Pick one to go on. ',
          h(
            'button.link',
            {
              onclick: () => {
                S.seen.open = true;
                save();
                app.scene('the-cartwheel');
              },
            },
            'Or just drop me into one.',
          ),
        ),
      ],
    );
  },
};

/** What was wrong with the save, and what the player can do about it. Only when something was. */
function whatHappened(): HTMLElement | null {
  if (!found) return null;
  const now = found.sum ? cap(sumText(found.sum)) + '.' : '',
    undo = [
      h(
        'button.btn.sm',
        {
          onclick: () => {
            foundRead();
            el.remove();
            $('.front .btn')?.focus();
          },
        },
        'Okay',
      ),
      h('button.btn.sm.ghost', { onclick: () => app.copies() }, 'See earlier copies'),
    ];
  const lost = [
    h('button.btn.sm', { onclick: () => app.loadCopy() }, 'Load a copy'),
    h('button.btn.sm.ghost', { onclick: () => app.copies() }, 'Get a copy back'),
    h('button.btn.sm.ghost', { onclick: exportDamaged }, 'Save the damaged one'),
  ];
  const [title, text, buttons]: [string, string, Kid] = {
    mended: ['Part of your save was damaged.', `The game fixed it from an earlier copy. ${now}`, undo],
    restored: [
      'Your save was damaged.',
      `The game went back to the last good copy. ${now} ${found.missing ? 'Anything after that is gone.' : 'Nothing is missing.'}`,
      undo,
    ],
    partly: [
      'Your save was damaged.',
      `The game got back what it could. ${now} It also kept the damaged one, in case you want to look at it.`,
      lost,
    ],
    lost: [
      'The game can\u2019t read your save.',
      'Nothing was erased, and the damaged one is still here. If you have a copy, load it now. If you don\u2019t, you can start over.',
      lost,
    ],
    newer: [
      'This save is from a newer version.',
      'Update the game to go on with it. Until then nothing gets saved, so it stays the way it is.',
      [h('button.btn.sm.ghost', { onclick: () => app.loadCopy() }, 'Load a copy')],
    ],
  }[found.what] as any;
  const el = h(
    'div.fnote',
    { role: 'alert' },
    h('p', h('b', title + ' '), text),
    h('div.ways', buttons),
  ) as HTMLElement;
  return el;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
