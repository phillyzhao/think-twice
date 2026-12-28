/** People, settings, and where it all comes from. The first screens are in start.ts, Progress is in progress.ts, keys, news and copies in help.ts. */
import { add, clear, h, Kid, plural } from '../core/dom';
import * as A from '../core/audio';
import { content } from '../core/assets';
import { COMPANY, NAMES, WHO } from '../data/cast';
import { canUndo, exportSave, forLater, hasFolder, hidden, parenting, reset, S, save, totals } from '../core/state';
import { mac } from '../core/mac';
import { STYLE } from '../data/parenting';
import { GAME } from '../name';
import { tell as fill } from '../scene/player';
import { engine } from '../three/engine';
import { portrait } from '../three/world';
import { app, page } from './app';
import { sumText, topicBoxes } from './help';
import { remindRow } from './days';
import { partner, rest, wake } from '../practice/model';
import { getBrain, sceneRow } from './hub';
import { progress } from './progress';
import { calm, drop, fitWindow, helpList, modal, room } from './shell';
import { start } from './start';
/** False in a build without the replies in content/typed (TYPED=0). */
declare const __TYPED__: boolean;

/** Groups on the Settings page that are open. They stay open until the game closes. */
const openGroups = new Set<string>();

export const you = {
  ...start,
  ...progress,
  // ---------- company ----------
  company() { const st = (id: string): [string, string] => { const v = S.bond[id], m = S.mem[id]?.length; if (!m) return ['You haven\u2019t met yet', 'no']; if (v >= 3.2) return ['Trusts you completely', 'up2']; if (v >= 1) return ['Happy to see you', 'up1']; if (v > -1) return ['Not sure about you yet', 'mid']; if (v > -3.2) return ['Careful around you', 'dn1']; return ['Keeping their distance', 'dn2']; }; page('company', 'People', 'comp', h('p.lead', 'You\u2019ll keep running into the same people, and they remember how it went last time.'), h('div.grid', COMPANY.map(id => { const [t, c] = st(id); return h('button.pers', { class: c, onclick: () => app.person(id) }, h('img', { src: portrait({ id }, S.player, S.mem[id]?.length ? (c.startsWith('up') ? 'warm' : c === 'mid' ? 'neutral' : 'cold') : 'neutral', '#1b2834', 130), alt: '' }), h('b', NAMES[id]), h('small', WHO[id]), h('span', t)); }))); },
  person(id: string) {
    const m = (S.mem[id] || []).slice().reverse(),
      sc = content.scenes
        .filter((s: any) => s.cast.some((c: any) => c.id === id) && !hidden(s))
        .sort((a: any, b: any) => +forLater(a) - +forLater(b));
    void modal(
      done => [
        h('button.x', { onclick: () => done('x'), 'aria-label': 'Close' }, '\u00d7'),
        h(
          'div.phead',
          h('img', { src: portrait({ id }, S.player, 'warm', '#1b2834', 130), alt: '' }),
          h('div', h('h2', NAMES[id]), h('p', WHO[id])),
        ),
        m.length
          ? h(
              'div',
              h('h3', 'What they remember'),
              h(
                'ul.plain',
                m
                  .slice(0, 8)
                  .map(x =>
                    h(
                      'li',
                      h('i', {
                        class: 'ar ' + (x.b > 0 ? 'up' : x.b < 0 ? 'dn' : ''),
                        role: 'img',
                        'aria-label': x.b > 0 ? 'Liked it' : x.b < 0 ? 'Didn\u2019t like it' : 'Didn\u2019t mind',
                      }),
                      h('b', fill(x.e)),
                      h('small', ` ${x.s}`),
                    ),
                  ),
              ),
            )
          : h('p', { style: { marginTop: '16px' } }, 'Nothing yet. You can find them in one of these.'),
        h('h3', 'Simulations with ' + NAMES[id]),
        h(
          'ul.rows',
          sc.slice(0, 40).map((s: any) => sceneRow(s, undefined, undefined, () => done('go'))),
        ),
      ],
      'x',
      'tall',
    );
  },
  // ---------- settings ----------
  settings(open?: string) {
    if (open) openGroups.add(open);
    const seg = (name: string, now: any, options: [any, string][], set: (v: any) => void) => {
      const g = h('div.seg', { role: 'group', 'aria-label': name }) as HTMLElement;
      const draw = (v0: any, focus = false) => {
        clear(g);
        add(
          g,
          options.map(([v, n]) =>
            h(
              'button',
              {
                'aria-pressed': String(v === v0),
                onclick: () => {
                  set(v);
                  save();
                  draw(v, true);
                  hints();
                  A.ui('tick');
                },
              },
              n,
            ),
          ),
        );
        if (focus) (g.children[options.findIndex(o => o[0] === v0)] as HTMLElement)?.focus({ preventScroll: true });
      };
      draw(now);
      return g;
    };
    const row = (name: string, what: string | null, ...c: Kid[]) =>
      h('div.set', h('div', h('b', name), what ? h('small', what) : null), c) as HTMLElement;
    const pick = (name: string, what: string | null, now: any, options: [any, string][], set: (v: any) => void) =>
      row(name, what, seg(name, now, options, set));
    const slide = (name: string, v: number, set: (x: number) => void) =>
      row(
        name,
        null,
        h('input', {
          type: 'range',
          min: 0,
          max: 1,
          step: 0.05,
          value: v,
          'aria-label': name,
          oninput: (e: any) => {
            set(+e.target.value);
            A.volumes();
            save();
          },
        }),
      );
    const button = (label: string, f: () => void) => h('button.btn.sm.ghost', { onclick: f }, label);
    const s = S.set,
      near = <T extends number>(L: T[], v: number) => L.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

    const everything = pick(
      'Open every simulation',
      'With daily limits on, simulations open as you go. This opens all of them anyway.',
      s.unlock,
      [
        [false, 'No'],
        [true, 'Yes'],
      ],
      v => (s.unlock = v),
    );
    everything.hidden = !s.limits;
    const how = parenting(),
      undo = h('div') as HTMLElement;
    void canUndo().then(u => {
      if (u)
        add(undo, [
          row(
            'Undo loading a copy',
            `Goes back to what you had before: ${sumText(u.sum)}.`,
            button('Undo', () => app.undoCopy()),
          ),
        ]);
    });

    /** A group: its name, what it's set to right now, and the rest once it's open. */
    const groups: [string, () => string, Kid][] = [
      [
        'Limits',
        () => (s.limits ? 'One day at a time' : 'Everything\u2019s open'),
        [
          pick(
            'Daily limits',
            'Off: everything\u2019s open, and you can play the whole thing in one sitting if you want. On: one day at a time, simulations open up as you go, and the baseline test comes every 30 days.',
            s.limits,
            [
              [false, 'Off'],
              [true, 'On'],
            ],
            v => {
              s.limits = v;
              S.today = null;
              everything.hidden = !v;
            },
          ),
          everything,
          pick(
            'Clock on some choices',
            'A few moments give you only a few seconds. Real-time mode always has a clock.',
            s.clock,
            [
              [true, 'On'],
              [false, 'Off'],
            ],
            v => (s.clock = v),
          ),
        ],
      ],
      [
        'Your ninety days',
        () => (S.focus.length ? `${plural(S.focus.length, 'thing')} to work on` : 'The usual order'),
        [
          row(
            'What you want to work on',
            'That comes first. Also how many days a week you want to play.',
            button('Change', () => (app as any).aims?.(() => app.settings())),
          ),
          remindRow(),
        ],
      ],
      [
        'How you answer',
        () => ({ both: 'A mix', lines: 'From options', type: 'You type' })[s.answer],
        [
          pick(
            'Your answers',
            'Typing your own is harder, and it works better.',
            s.answer,
            [
              ['both', 'A mix'],
              ['lines', 'Give me options'],
              ['type', 'I\u2019ll type'],
            ],
            v => (s.answer = v),
          ),
          mac.partner
            ? pick(
                'Listening',
                partner.state === 'no model'
                  ? 'To really listen, the game needs the folder \u201cPractice partner\u201d: next to the game, or on a drive that\u2019s plugged in. \u201cPractice your own\u201d says where to get it.'
                  : !__TYPED__
                    ? 'When you type an answer, people can really listen: the model from \u201cPractice your own\u201d reads it, and they answer what you said. It takes about 5 GB of memory while you play.'
                    : 'When you type an answer, the game works out what you mean. Quick gets about 86 of 100 right, and asks when it isn\u2019t sure. With \u201cReally listen,\u201d the model from \u201cPractice your own\u201d reads it, too. That gets about 96 right, and people can answer things nobody wrote an answer for. It takes about 5 GB of memory while you play.',
                !!s.listen,
                [
                  [false, 'Quick'],
                  [true, 'Really listen'],
                ],
                v => {
                  s.listen = v;
                  if (v) wake();
                  else rest();
                },
              )
            : null,
          pick(
            'Feedback after a choice',
            'A few words at the top, or a card that stops everything and explains. Either way, the summary has all of it.',
            s.notes,
            [
              ['quiet', 'A few words'],
              ['live', 'A whole card'],
              ['end', 'Only at the end'],
            ],
            v => (s.notes = v),
          ),
          pick(
            'Dialogue moves on',
            null,
            s.auto,
            [
              [false, 'By itself'],
              [true, 'When I click'],
            ],
            v => (s.auto = v),
          ),
          pick(
            'Reading speed',
            null,
            near([1.35, 1, 0.72], s.text),
            [
              [1.35, 'Slower'],
              [1, 'Normal'],
              [0.72, 'Faster'],
            ],
            v => (s.text = v),
          ),
        ],
      ],
      [
        'Sound',
        () => (s.voice ? 'Voices on' : 'Voices off'),
        [
          pick(
            'Voices',
            null,
            s.voice,
            [
              [true, 'On'],
              [false, 'Off'],
            ],
            v => {
              s.voice = v;
              A.volumes();
            },
          ),
          pick(
            'Voice speed',
            null,
            near([0.88, 1, 1.15], s.talk || 1),
            [
              [0.88, 'Slower'],
              [1, 'Normal'],
              [1.15, 'Faster'],
            ],
            v => (s.talk = v),
          ),
          pick(
            'Captions for sounds',
            'Writes sounds on the screen, like \u201ca phone buzzes.\u201d They\u2019re always on when the voices are off.',
            !!s.captions,
            [
              [false, 'Off'],
              [true, 'On'],
            ],
            v => (s.captions = v),
          ),
          mac.ears
            ? pick(
                'Microphone',
                'Say your answers out loud. Nothing you say leaves this Mac.',
                !!s.aloud,
                [
                  [false, 'When I click it'],
                  [true, 'Opens by itself'],
                ],
                v => (s.aloud = v),
              )
            : null,
          slide('Voice volume', s.vol, x => (s.vol = x)),
          slide('Music', s.music, x => (s.music = x)),
          slide('Effects', s.sfx, x => (s.sfx = x)),
        ],
      ],
      [
        'Text and picture',
        () => `Text: ${{ 0.9: 'small', 1: 'normal', 1.15: 'large', 1.3: 'huge' }[near([0.9, 1, 1.15, 1.3], s.size)]}`,
        [
          pick(
            'Text size',
            'In a bigger window, everything gets bigger by itself.',
            near([0.9, 1, 1.15, 1.3], s.size),
            [
              [0.9, 'Small'],
              [1, 'Normal'],
              [1.15, 'Large'],
              [1.3, 'Huge'],
            ],
            v => app.size(v),
          ),
          pick(
            'Brain colors',
            'Off shows a plain brain with bright lines where one area stops and the next one starts.',
            s.colors,
            [
              [true, 'On'],
              [false, 'Off'],
            ],
            v => {
              s.colors = v;
              getBrain().setColors(v);
              document.body.classList.toggle('mono', !v);
            },
          ),
          pick(
            'Camera distance',
            'You can also scroll to zoom while you play, or press \u2212 and =.',
            near([0, 0.3, 0.55, 1], s.zoom),
            [
              [0, 'Close'],
              [0.3, 'Medium'],
              [0.55, 'Whole room'],
              [1, 'From outside'],
            ],
            v => (s.zoom = v),
          ),
          pick(
            'Quality',
            'Low uses the least power and memory. Automatic turns itself down if things get choppy.',
            s.quality,
            [
              ['auto', 'Automatic'],
              ['low', 'Low'],
              ['medium', 'Medium'],
              ['high', 'High'],
            ],
            v => {
              s.quality = v;
              app.quality();
            },
          ),
          pick(
            'Big animations',
            'The world building itself, the brain turning, and other transitions.',
            s.motion,
            [
              [true, 'On'],
              [false, 'Reduced'],
            ],
            v => {
              s.motion = v;
              fitWindow();
              getBrain().autoSpin = !calm();
            },
          ),
        ],
      ],
      [
        'Topics to leave out',
        () => (s.skip.length ? String(s.skip.length) : 'None'),
        [
          h('p.small', 'If you check a topic, simulations about it won\u2019t show up anywhere.'),
          topicBoxes(() => hints()),
        ],
      ],
      [
        'You and your family',
        () => S.player.name || '',
        [
          row(
            'You',
            'Your name and how you look.',
            button('Change', () => app.who(false)),
          ),
          row(
            'The people in your life',
            'Your partner, and what your kids call you.',
            button('Change', () => app.people(false)),
          ),
          row(
            'How you parent',
            'The simulations about kids start from this.',
            button(how ? STYLE[how.top].name : 'Take the quiz', () => app.parenting()),
          ),
        ],
      ],
      [
        'Your progress',
        () => 'Copies are made for you',
        [
          row(
            'Get a copy back',
            hasFolder()
              ? 'The game keeps one for each of the last few days, here and in a folder of its own.'
              : 'The game keeps one for each of the last five days you played.',
            button('See the copies', () => app.copies()),
          ),
          row(
            'Copies by hand',
            'Good for a new computer, or to be extra safe.',
            h(
              'div.ways',
              button('Save a copy', exportSave),
              button('Load a copy', () => app.loadCopy()),
            ),
          ),
          undo,
          row(
            'Start over',
            'Erases everything in here, and the copies too.',
            button('Erase', () => app.erase()),
          ),
        ],
      ],
      [
        'Keys and what\u2019s new',
        () => 'Press ? any time',
        [
          row(
            'Keys',
            'There\u2019s one for almost everything.',
            button('See the keys', () => app.keys()),
          ),
          row(
            'What\u2019s new',
            'What changed in the last updates.',
            button('See what\u2019s new', () => app.news()),
          ),
        ],
      ],
    ];
    const D = groups.map(([name, , body]) =>
      drop(name, ' ', body, { open: openGroups.has(name) }),
    ) as HTMLDetailsElement[];
    const hints = () =>
      D.forEach((d, i) => {
        d.querySelector('.dh')!.textContent = groups[i][1]();
      });
    D.forEach((d, i) =>
      d.addEventListener('toggle', () => {
        if (d.open) openGroups.add(groups[i][0]);
        else openGroups.delete(groups[i][0]);
      }),
    );
    page(
      'settings',
      'Settings',
      'sets',
      h('div.drops', D),
      h(
        'p.small.credits',
        h('button.link', { onclick: () => app.sources() }, 'What this is based on, and who made the parts'),
      ),
    );
    hints();
  },
  async erase() {
    const r = await modal(done => [
      h('h2', 'Erase everything?'),
      h(
        'p',
        `You\u2019re on day ${S.day}, with ${plural(totals().scenes, 'simulation')} and ${plural(Object.keys(S.pins).length, 'badge')}. The copies the game made go too. You can\u2019t undo this.`,
      ),
      hasFolder() ? h('p.small', `The files in your ${GAME} folder stay. You can delete those yourself.`) : null,
      h(
        'div.col',
        h('button.btn', { onclick: () => done('x'), 'data-focus': '1' }, 'Keep it'),
        h('button.btn.ghost', { onclick: exportSave }, 'Save a copy first'),
        h('button.btn.ghost', { onclick: () => done('yes') }, 'Erase it all'),
      ),
    ]);
    if (r === 'yes') {
      reset();
      location.reload();
    }
  },
  size(v?: number) {
    if (v !== undefined) {
      S.set.size = v;
      save();
    }
    fitWindow();
    dispatchEvent(new Event('resize'));
  },
  quality() { const q = S.set.quality; engine.setAuto(q === 'auto', q === 'auto' ? 'medium' : q); },
  sources() {
    const L = (n: string, t: string) => h('li', h('b', n), ' ', t);
    page(
      'sources',
      'What this is based on',
      'src',
      h('p.lead', 'What the research says, what it doesn\u2019t say, and what I did about it.'),
      h('h2', 'The honest part'),
      h(
        'p',
        'You can get better at the emotional stuff. Reviews of dozens of studies find a moderate improvement that\u2019s still there a few months later, though a lot of those studies were weak. Practicing and getting feedback seems to be the part that matters.',
      ),
      h(
        'p',
        'Brain games by themselves don\u2019t raise your IQ. You mostly get better at the game. Learning real things does move it: each extra year of school is worth somewhere around one to five points. That\u2019s why about half of the Mind drills here are reasoning, reading, math, words and judgment, and why the memory games are only a warm-up.',
      ),
      h(
        'p',
        'No quick exercise gets rid of bias. In one study they tried eight of them, plus a fake one. All nine seemed to work right away, and none of them lasted more than a few days. So the ones about race practice what you do: notice, ask, say something, and make it right.',
      ),
      h(
        'p',
        'The way people talk in here comes from real recordings: hundreds of videos of real kids, couples, friends, coworkers and strangers, plus recorded conversations collected for research.',
      ),
      h(
        'p',
        'This isn\u2019t therapy, and the baseline test isn\u2019t an IQ test. If one of these is about your real life right now, please talk to a real person.',
      ),
      h('h2', 'Heart'),
      h(
        'ul.refs',
        L('Mattingly and Kraiger 2019.', 'Emotional intelligence training, 58 studies, moderate effect.'),
        L(
          'Training emotional competencies at the workplace, 2024.',
          '50 studies, effects still present after three months. PubMed 39627880.',
        ),
        L(
          'Shaikh and others, CHI 2024.',
          'Rehearsing conflict with a simulated partner cut escalation by 67% in a staged argument with a real person afterward. Forty people, so treat it as a good sign and not a proof.',
        ),
        L(
          'Kron and others 2017.',
          'Virtual-human conversation practice beat ordinary e-learning, 421 students. PubMed 27939846.',
        ),
        L(
          'Herrera and others 2018.',
          'Living something in first person, in a VR headset, changed attitudes for longer than imagining it. A regular screen did less. PubMed 30332407.',
        ),
        L(
          'Fischer 2011, Philpot 2020, Kross 2014, Sackett 2022, Levenson and Gottman 1985.',
          'Bystanders, street fights where somebody stepped in, talking to yourself as \u201cyou,\u201d structured interviews, couples who get worked up.',
        ),
        L(
          'Eyal, Steffel and Epley 2018.',
          'In twenty-five experiments, trying to imagine somebody\u2019s view didn\u2019t make people more accurate. In the last one, asking did.',
        ),
        L('Lai and others 2016.', 'Quick fixes for implicit bias fade within days. PubMed 27454041.'),
        L(
          'Kalla and Broockman 2020.',
          'Three studies, almost 7,000 voters. Swapping stories without judgment made people a little less prejudiced, for months. Arguing by itself did nothing. American Political Science Review 114.',
        ),
        L(
          'Pinquart 2017.',
          'Parenting styles, 1,435 studies. Warmth, clear rules and giving kids a say went with slightly fewer behavior problems. Harsh control went with more. It goes both ways: kids who act out change how their parents act, too. PubMed 28459276.',
        ),
        L(
          'Talwar and Lee 2011.',
          'Three- and four-year-olds at a school that hit kids lied more after breaking a rule than kids at a school that used time-outs, 94% against 56%, and did it better. PMC3218233.',
        ),
        L(
          'Stattin and Kerr 2000.',
          'Parents mostly know what their teenagers are up to because the kids tell them, not because they check. Child Development 71.',
        ),
        L('Baumrind 1966, Maccoby and Martin 1983.', 'Where the four parenting styles come from.'),
        L(
          'American Academy of Pediatrics 2018.',
          'Yelling at kids or shaming them barely works in the short run and doesn\u2019t work in the long run.',
        ),
        L(
          'Gable 2004, Lewicki 2016, Gunderson 2013, Dazzi 2014, Lieberman 2007, Huang 2017.',
          'Good news, apology, praise, asking about suicide, naming feelings, follow-up questions.',
        ),
      ),
      h('h2', 'Mind'),
      h(
        'ul.refs',
        L('Ritchie and Tucker-Drob 2018.', 'Education and IQ, 42 datasets, 600,000 people. PubMed 29911926.'),
        L(
          'Rodas and others 2024.',
          'Working-memory training: small gains in memory, none in fluid intelligence. PubMed 38366265.',
        ),
        L(
          'The ACTIVE trial, 20-year report, 2026.',
          'In people 65 and up, speed training with booster sessions went with a 25% lower risk of a dementia diagnosis. Without boosters, no benefit. It was one group out of several, so treat it as a good sign.',
        ),
        L(
          'May and others 2022.',
          'Relational-skills training looked good in five small trials. A bigger, more careful one with 107 kids found no benefit (Cummins 2026).',
        ),
        L(
          'Dunlosky and others 2013.',
          'Testing yourself and spacing it out were rated the two most useful of ten study methods. PubMed 26173288.',
        ),
        L(
          'Wilson and others 2019.',
          'In computer models of simple either-or tasks, learning was quickest at about 85% right. That\u2019s math, not a study of people.',
        ),
      ),
      h('h2', 'Making it stick'),
      h(
        'ul.refs',
        L('Gollwitzer and Sheeran 2006.', 'If-then plans, 94 tests, medium-to-large effect.'),
        L('Singh and others 2024.', 'New habits take a median of about 59 to 66 days, and anywhere from 4 to 335.'),
        L(
          'Balban and others 2023; Goessl and others 2017.',
          'Slow breathing for mood and stress. A 2023 trial with 400 people (Fincham) found it no better than a pretend version.',
        ),
      ),
      h('h2', 'The parts'),
      h(
        'ul.refs',
        L(
          'Brain.',
          'FreeSurfer fsaverage and the Desikan-Killiany atlas, modified. All or portions of this licensed product (such portions are the "Software") have been obtained under license from The General Hospital Corporation "MGH" and are subject to its terms, included beside the game in LICENSES.txt.',
        ),
        L('Furniture, kitchen and street models.', 'KayKit Bits by Kay Lousberg, CC0.'),
        L('Voices.', 'Qwen3-TTS, Apache 2.0. Made up from written descriptions. None of them copy a real person.'),
        L(
          'Piano.',
          'Salamander Grand Piano by Alexander Holm, CC BY 3.0, shortened and evened out. The strings and chimes are by Versilian Studios, CC0. The music itself was written for this game, and it\u2019s a little different every time.',
        ),
        L('Doors, phones, sirens, rain and all the other sounds.', 'Real recordings by 58 people on Freesound, and two from the film school at USC. All CC0. The crowds are the game\u2019s own voices, dozens at a time.'),
        L(
          'Sirens, trains, dogs, dishes, rain and the other sounds.',
          'Real recordings by 46 people on Freesound, CC0. The crowds are the game\u2019s own voices, dozens at a time.',
        ),
        L(
          'Reading your typed answers.',
          'Model2Vec potion-base-8M by Minish Lab, MIT. It runs on this computer. Nothing you type leaves it.',
        ),
        L('Engine.', 'three.js (MIT), three-mesh-bvh (MIT), postprocessing (Zlib), N8AO (ISC).'),
        L(
          'Type.',
          'Anybody by Tyler Finck, and Atkinson Hyperlegible Next and Mono by the Braille Institute. SIL Open Font License.',
        ),
        L('Everything else.', 'The simulations, people, places, music and drills were made for this game.'),
      ),
      helpList('988'),
    );
  },
};
