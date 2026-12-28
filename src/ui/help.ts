/** Small windows that open from anywhere: the keys, what's new, topics to leave out, and getting an earlier copy of your progress back. */
import { h, Kid, plural } from '../core/dom';
import * as A from '../core/audio';
import {
  canUndo,
  copies,
  Copy,
  exportDamaged,
  folderCopies,
  hasDamaged,
  lookAt,
  replaceWith,
  S,
  save,
  TOPICS,
  undoLoad,
} from '../core/state';
import type { Sum } from '../core/save';
import { KEYS, NEWS } from '../data/help';
import { GAME } from '../name';
import { app } from './app';
import { modal, toast } from './shell';

const MAC = /mac/i.test(navigator.platform);
const CMD = MAC ? '\u2318' : 'Ctrl',
  key = (k: string) => k.split(/( and | to )/).map((x, i) => (i % 2 ? x : h('kbd', x.replace('cmd', CMD))));
const date = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
/** The day a copy is from: its own date, or else the last time somebody played. */
const dayOf = (c: Copy) => {
  const m = c.day.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 12).getTime() : c.sum.t;
};
/** "Day 42, 64 simulations, 2 notes, from December 27" */
export const sumText = (s: Sum) =>
  [`day ${s.day}`, plural(s.scenes, 'simulation'), plural(s.notes, 'note'), s.t ? `from ${date(s.t)}` : '']
    .filter(Boolean)
    .join(', ');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** One check box for every topic somebody might not want to run into. */
export function topicBoxes(changed: () => void = () => {}): HTMLElement {
  return h(
    'div.topics',
    TOPICS.map(t =>
      h(
        'label.chk',
        h('input', {
          type: 'checkbox',
          checked: S.set.skip.includes(t.id),
          onchange: (e: any) => {
            S.set.skip = e.target.checked ? [...S.set.skip, t.id] : S.set.skip.filter(x => x !== t.id);
            S.today = null;
            save();
            changed();
          },
        }),
        h('span', t.name),
      ),
    ),
  );
}

let told = false;
export const help = {
  async keys() {
    app.hold(true);
    await modal(
      done => [
        h('button.x', { onclick: () => done('x'), 'aria-label': 'Close' }, '\u00d7'),
        h('h2', 'Keys'),
        KEYS.map(g =>
          h(
            'section.keys',
            h('h3', g.where),
            h(
              'dl',
              g.keys.map(([k, what]) => h('div', h('dt', key(k)), h('dd', what.replace('cmd', CMD)))),
            ),
          ),
        ),
      ],
      'x',
      'tall',
    );
    app.hold(false);
  },
  news() {
    void modal(
      done => [
        h('button.x', { onclick: () => done('x'), 'aria-label': 'Close' }, '\u00d7'),
        h('h2', 'What\u2019s new'),
        NEWS.map((n, i) =>
          i
            ? h(
                'details.fold',
                h('summary', 'Version ' + n.v),
                h(
                  'div',
                  h(
                    'ul.newslist',
                    n.items.map(x => h('li', x)),
                  ),
                ),
              )
            : h(
                'ul.newslist',
                n.items.map(x => h('li', x)),
              ),
        ),
        h('div.col', h('button.btn', { onclick: () => done('x'), 'data-focus': '1' }, 'Okay')),
      ],
      'x',
      'tall',
    );
  },
  /** One short message when somebody gets to the brain: what changed since last time, or else that there are keys. Each of them once. */
  greet() {
    const tips = (S.seen.tips ||= {}),
      played = Object.keys(S.scenes).length > 0,
      now = NEWS[0].v;
    if (S.seen.news !== now) {
      S.seen.news = now;
      save();
      if (played) {
        told = true;
        toast([h('b', 'New'), h('span', NEWS[0].short)], 'news', { label: 'See all', go: () => app.news() });
        return;
      }
    }
    if (played && !tips.keys && !told) {
      tips.keys = true;
      save();
      toast('There are keys for almost everything. Press ? to see them.', '', {
        label: 'Show me',
        go: () => app.keys(),
      });
    }
  },
  leaveOut() {
    return modal(
      done => [
        h('h2', 'Leave some topics out'),
        h('p', 'Check a topic, and nothing about it shows up anywhere. You can change this any time in Settings.'),
        topicBoxes(),
        h('div.col', h('button.btn', { onclick: () => done('x'), 'data-focus': '1' }, 'Done')),
      ],
      'x',
      'tall',
    );
  },

  // ---------- copies ----------
  /** Opens a file window, looks at what's in the file, and only then asks whether it should replace anything. */
  loadCopy() {
    const file = h('input', {
      type: 'file',
      accept: '.json,application/json',
      onchange: async () => {
        const f = file.files?.[0];
        if (!f) return;
        let text = '';
        try {
          text = await f.text();
        } catch {
          /* says "can't be read" below */
        }
        void askToReplace(text);
      },
    }) as HTMLInputElement;
    file.hidden = true;
    file.className = 'copyfile';
    document.getElementById('ui')!.appendChild(file);
    file.click();
    setTimeout(() => file.remove(), 600000);
  },
  /** What the player has now, and every earlier copy there is: the ones the game made by itself, and the files in the Mac app's folder. */
  async copies() {
    const [here, files] = await Promise.all([copies(), folderCopies()]),
      L: Copy[] = [];
    for (const c of [...here.filter(x => !x.last), ...files].sort((a, b) => dayOf(b) - dayOf(a)))
      if (!c.sum.empty && !L.some(x => date(dayOf(x)) === date(dayOf(c)))) L.push(c);
    const r = await modal(
      done => [
        h('button.x', { onclick: () => done('x'), 'aria-label': 'Close' }, '\u00d7'),
        h('h2', 'Get a copy back'),
        h(
          'p',
          L.length
            ? 'The game made these by itself. Whatever you pick replaces what you have now, and you can undo that.'
            : 'There are no earlier copies yet. The game makes one for every day you play, and keeps the last five.',
        ),
        h(
          'ul.rows.copies',
          L.map((c, i) =>
            h(
              'li',
              h(
                'button.row',
                { onclick: () => done(String(i)) },
                h(
                  'div',
                  h('b', dayOf(c) ? date(dayOf(c)) : `Day ${c.sum.day}`),
                  h(
                    'small',
                    cap(
                      [`day ${c.sum.day}`, plural(c.sum.scenes, 'simulation'), plural(c.sum.notes, 'note')].join(', '),
                    ),
                  ),
                ),
                h('span.st', c.file ? 'File' : ''),
              ),
            ),
          ),
        ),
        hasDamaged()
          ? h(
              'p.small',
              'There\u2019s also a damaged save in here that the game couldn\u2019t read completely. ',
              h('button.link', { onclick: exportDamaged }, 'Save it as a file'),
            )
          : null,
        h('p.small', 'Have a file? ', h('button.link', { onclick: () => done('file') }, 'Load a copy')),
      ],
      'x',
      'tall',
    );
    if (r === 'file') app.loadCopy();
    else if (r !== 'x') void swap(L[+r].save, L[+r].sum);
  },
  async undoCopy() {
    const u = await canUndo();
    if (!u) return toast('There\u2019s nothing to undo.');
    const r = await modal(done => [
      h('h2', 'Undo loading that copy?'),
      h('p', `You go back to what you had before: ${sumText(u.sum)}.`),
      h(
        'div.col',
        h('button.btn', { onclick: () => done('yes') }, 'Go back to that'),
        h('button.btn.ghost', { onclick: () => done('x') }, 'Leave it'),
      ),
    ]);
    if (r === 'yes' && (await undoLoad())) {
      A.ui('good');
      app.hub();
      toast('You\u2019re back where you were.');
    }
  },
};

const WHY = {
  other: `That isn\u2019t a ${GAME} save. A copy you saved from the game ends in .json and has \u201cday\u201d in its name.`,
  newer: `That copy comes from a newer version of ${GAME}. Update the game first, and then load it.`,
  damaged: 'That file is damaged, and the game can\u2019t get anything out of it.',
  empty: 'That copy is empty: day 1, and nothing played yet.',
};
/** What a damaged part is called, for people. */
const PART: Record<string, string> = {
  journal: 'your notes',
  scenes: 'some of your simulations',
  drills: 'some of your drills',
  plans: 'your plans',
  missions: 'your missions',
  pins: 'your badges',
  tests: 'your test results',
  set: 'your settings',
  skill: 'your skills',
  mem: 'what people remember',
  bond: 'what people remember',
  'the end of it': 'the end of the file',
};
export async function askToReplace(text: string) {
  const l = lookAt(text);
  if (l.why) {
    await modal(done => [
      h('h2', 'That file won\u2019t work'),
      h('p', WHY[l.why!]),
      h('p', 'Nothing was changed.'),
      h('div.col', h('button.btn', { onclick: () => done('x') }, 'Okay')),
    ]);
    return;
  }
  const bad = [...new Set(l.broken.map(b => PART[b] || PART[b.split('.')[0]]).filter(Boolean))];
  void swap(l.save, l.sum!, bad);
}
async function swap(o: any, sum: Sum, bad: string[] = []) {
  const now = lookAt(JSON.stringify(S));
  const say: Kid[] = [
    h('p', 'The copy: ', h('b', sumText(sum)), '.'),
    h('p', 'What you have now: ', now.save ? h('b', sumText(now.sum!)) : 'nothing yet', '.'),
  ];
  if (bad.length)
    say.push(
      h('p.cn', h('b', 'Part of it is damaged. '), `The game can\u2019t read ${bad.join(', ')}. The rest is fine.`),
    );
  const r = await modal(done => [
    h('h2', 'Replace what you have now?'),
    ...say,
    h(
      'div.col',
      h('button.btn', { onclick: () => done('yes') }, 'Yes, use the copy'),
      h('button.btn.ghost', { onclick: () => done('x') }, 'Keep what I have'),
    ),
  ]);
  if (r !== 'yes') return;
  if (!(await replaceWith(o))) {
    await modal(done => [
      h('h2', 'It doesn\u2019t fit'),
      h('p', 'This browser doesn\u2019t have enough room for that copy. Nothing was changed.'),
      h('div.col', h('button.btn', { onclick: () => done('x') }, 'Okay')),
    ]);
    return;
  }
  A.ui('good');
  app.size();
  if (S.seen.intro) app.hub();
  else app.front();
  toast(`Loaded. You\u2019re on day ${S.day}.`, '', { label: 'Undo', go: () => app.undoCopy() });
}
