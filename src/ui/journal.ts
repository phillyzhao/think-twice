/**
 * The journal: write whenever you want, search, change, delete with a way back, print, or keep it as a text file.
 * Everything stays in the save, on this computer.
 */
import { add, clear, h, plural, say } from '../core/dom';
import * as A from '../core/audio';
import { askMac, onMac } from '../core/mac';
import { openPlans, S, save, sceneBy } from '../core/state';
import { GAME, SLUG } from '../name';
import { nice } from '../scene/player';
import { app, page } from './app';
import { folds, lifeRow } from './life';
import { drop } from './shell';

/**
 * `s` are the simulations it's about: the ones from that day, or the one the player picked. Notes from before version 4
 * don't have any.
 */
interface Note {
  t: number;
  q: string;
  a: string;
  s?: string[];
  e?: number;
}
const notes = () => S.journal as Note[];
const title = (id: string) => nice(sceneBy(id)?.title || '');
/** Made once, because making one takes longer than using it a thousand times. */
const format = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', o);
const DATE = format({ weekday: 'long', month: 'long', day: 'numeric' }),
  FULL_DATE = format({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
  MONTH = format({ month: 'long', year: 'numeric' }),
  TIME = format({ hour: 'numeric', minute: '2-digit' });
const long = (t: number) => (new Date(t).getFullYear() === new Date().getFullYear() ? DATE : FULL_DATE).format(t);
const month = (t: number) => MONTH.format(t);
const clock = (t: number) => TIME.format(t);
const howMany = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'note' : 'notes'}`;
/** What a search looks through. Kept with the note, so searching thousands of them stays quick. */
const index = new WeakMap<Note, { of: string; text: string }>();
function words(n: Note): string {
  const of = n.a + n.q,
    known = index.get(n);
  if (known?.of === of) return known.text;
  const text = [n.a, n.q, long(n.t), month(n.t), ...(n.s || []).map(title)]
    .join(' ')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');
  index.set(n, { of, text });
  return text;
}
const find = (what: string): Note[] => {
  const W = what
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .split(/\s+/)
      .filter(Boolean),
    L = notes()
      .slice()
      .sort((a, b) => b.t - a.t);
  return W.length
    ? L.filter(n => {
        const t = words(n);
        return W.every(w => t.includes(w));
      })
    : L;
};
/** Notes about one simulation, newest first. */
export const notesAbout = (id: string) =>
  notes()
    .filter(n => n.s?.includes(id))
    .sort((a, b) => b.t - a.t);
/** Simulations somebody might want to write about: the last ones they played. */
const recent = () =>
  Object.entries(S.scenes)
    .map(([id, r]) => [id, r.plays[r.plays.length - 1]?.t || 0] as [string, number])
    .filter(([id]) => sceneBy(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(x => x[0]);

/** All of it as plain text, oldest first. */
export function asText(L: Note[] = notes()): string {
  const line = (n: Note) =>
    [
      `${long(n.t)}, ${clock(n.t)}`,
      n.s?.length ? 'About: ' + n.s.map(title).filter(Boolean).join(', ') : '',
      n.q ? nice(n.q) : '',
      n.a,
    ]
      .filter(Boolean)
      .join('\n');
  return (
    `${GAME}: my journal\n\n` +
    L.slice()
      .sort((a, b) => a.t - b.t)
      .map(line)
      .join('\n\n---\n\n') +
    '\n'
  );
}
function download() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([asText()], { type: 'text/plain;charset=utf-8' }));
  a.download = `${SLUG}-journal.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function print() {
  const sheet = h(
    'div.paper',
    h('h1', 'My journal'),
    notes()
      .slice()
      .sort((a, b) => a.t - b.t)
      .map(n =>
        h(
          'section',
          h('h2', long(n.t)),
          n.s?.length ? h('p.pabout', 'About: ' + n.s.map(title).filter(Boolean).join(', ')) : null,
          n.q ? h('p.pq', nice(n.q)) : null,
          h('p', n.a),
        ),
      ),
  );
  document.body.appendChild(sheet);
  document.body.classList.add('printing');
  const done = () => {
    sheet.remove();
    document.body.classList.remove('printing');
    removeEventListener('afterprint', done);
    deaf();
  };
  // The Mac app opens the print window itself, and says when it's closed
  const deaf = onMac(x => 'printed' in x && done());
  addEventListener('afterprint', done);
  if ((window as any).webkit?.messageHandlers?.game) askMac({ do: 'print' });
  else window.print();
}

export const journalPages = {
  /** `about`: only what was written about that simulation, and the next note is about it too. */
  journal(about?: string) {
    const FEW = 30;
    let what = about ? title(about) : '',
      shown = FEW,
      gone: { n: Note; at: number } | null = null,
      topic = about || '';
    const box = h('div.jlist') as HTMLElement,
      count = h('p.small.jcount', { 'aria-live': 'polite' }) as HTMLElement,
      back = h('div.jundo', { hidden: true, role: 'status' }) as HTMLElement;
    // ---------- writing ----------
    const ta = h('textarea', {
      rows: 3,
      'aria-label': 'Write a note',
      placeholder: 'What\u2019s on your mind?',
      value: (S as any).draft || '',
    }) as HTMLTextAreaElement;
    ta.value = (S as any).draft || '';
    const pick = h(
      'select',
      {
        'aria-label': 'What it\u2019s about',
        onchange: (e: any) => {
          topic = e.target.value;
        },
      },
      h('option', { value: '' }, 'Not about a simulation'),
      recent()
        .concat(about && !recent().includes(about) ? [about] : [])
        .map(id => h('option', { value: id, selected: id === topic }, 'About ' + title(id))),
    ) as HTMLSelectElement;
    const put = h(
      'button.btn.sm',
      {
        disabled: !ta.value.trim(),
        onclick: () => {
          const a = ta.value.trim();
          if (!a) return;
          notes().push({ t: Date.now(), q: '', a, ...(topic ? { s: [topic] } : {}) });
          delete (S as any).draft;
          ta.value = '';
          put.disabled = true;
          save(true);
          A.ui('good');
          say('Saved');
          list();
          ta.focus();
        },
      },
      'Save',
    ) as HTMLButtonElement;
    ta.addEventListener('input', () => {
      put.disabled = !ta.value.trim();
      (S as any).draft = ta.value;
      save();
    }); // half a note is still there after a restart
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) put.click();
    });
    // ---------- one note ----------
    const row = (n: Note): HTMLElement => {
      const li = h('li.jn') as HTMLElement;
      const read = () => {
        clear(li);
        add(li, [
          h(
            'div.jhead',
            h('small', `${long(n.t)}, ${clock(n.t)}${n.e ? ', changed' : ''}`),
            h(
              'div.jdo',
              h('button.link', { 'aria-label': `Change the note from ${long(n.t)}`, onclick: edit }, 'Change'),
              h('button.link', { 'aria-label': `Delete the note from ${long(n.t)}`, onclick: drop1 }, 'Delete'),
            ),
          ),
          n.q ? h('i', nice(n.q)) : null,
          h('p', n.a),
          n.s?.length
            ? h(
                'div.jabout',
                n.s
                  .filter(id => sceneBy(id))
                  .map(id =>
                    h(
                      'button.jtag',
                      { onclick: () => app.journal(id), title: `Everything you wrote about ${title(id)}` },
                      title(id),
                    ),
                  ),
              )
            : null,
        ]);
      };
      const edit = () => {
        const t = h('textarea', {
          rows: Math.min(12, Math.max(3, n.a.split('\n').length + 1)),
          'aria-label': 'Change your note',
        }) as HTMLTextAreaElement;
        t.value = n.a;
        clear(li);
        add(li, [
          h('small', long(n.t)),
          n.q ? h('i', nice(n.q)) : null,
          t,
          h(
            'div.ways.jedit',
            h(
              'button.btn.sm',
              {
                onclick: () => {
                  const a = t.value.trim();
                  if (a && a !== n.a) {
                    n.a = a;
                    n.e = Date.now();
                    save(true);
                    A.ui('tick');
                    say('Saved');
                  }
                  read();
                  (li.querySelector('.jdo button') as HTMLElement)?.focus();
                },
              },
              'Save',
            ),
            h(
              'button.link',
              {
                onclick: () => {
                  read();
                  (li.querySelector('.jdo button') as HTMLElement)?.focus();
                },
              },
              'Never mind',
            ),
          ),
        ]);
        t.focus();
        t.setSelectionRange(t.value.length, t.value.length);
      };
      const drop1 = () => {
        const at = notes().indexOf(n);
        if (at < 0) return;
        notes().splice(at, 1);
        save(true);
        gone = { n, at };
        clear(back);
        back.hidden = false;
        add(back, [
          'Note deleted. ',
          h(
            'button.link',
            {
              onclick: () => {
                notes().splice(gone!.at, 0, gone!.n);
                gone = null;
                back.hidden = true;
                save(true);
                list();
                say('It\u2019s back');
              },
            },
            'Undo',
          ),
        ]);
        list();
        (back.querySelector('button') as HTMLElement).focus();
      };
      read();
      return li;
    };
    // ---------- the list ----------
    const list = () => {
      const L = find(what),
        part = L.slice(0, shown);
      clear(box);
      let m = '';
      const ul = h('ul.plain') as HTMLElement;
      for (const n of part) {
        const k = month(n.t);
        if (k !== m) {
          m = k;
          ul.appendChild(h('li.jmonth', { 'aria-hidden': 'true' }, k));
        }
        ul.appendChild(row(n));
      }
      count.textContent = what
        ? L.length
          ? `${howMany(L.length)} with \u201c${what}\u201d`
          : `Nothing with \u201c${what}\u201d.`
        : L.length
          ? howMany(L.length)
          : '';
      add(box, [
        L.length
          ? ul
          : what
            ? null
            : h('p.empty', 'Nothing here yet. Write something above, or answer the question at the end of a day.'),
        L.length > shown
          ? h(
              'button.btn.sm.ghost',
              {
                onclick: () => {
                  const y = scroll();
                  shown += 60;
                  list();
                  scroll(y);
                },
              },
              `Show more (${(L.length - shown).toLocaleString('en-US')} left)`,
            )
          : null,
      ]);
    };
    const scroll = (y?: number) => {
      const p = document.querySelector('.page.scroll:not(.leaving)') as HTMLElement;
      if (p && y !== undefined) p.scrollTop = y;
      return p?.scrollTop || 0;
    };
    let wait: any;
    const search = h('input', {
      type: 'text',
      placeholder: 'Search your notes',
      'aria-label': 'Search your notes',
      autocomplete: 'off',
      oninput: (e: any) => {
        clearTimeout(wait);
        wait = setTimeout(() => {
          what = e.target.value.trim();
          shown = FEW;
          list();
        }, 120);
      },
    }) as HTMLInputElement;
    search.value = what;
    const open = openPlans(),
      old = [
        ...S.plans
          .filter(p => p.checked || (p as any).off)
          .map(p => ({ t: p.t, text: `When ${p.when}, I will ${p.will}.`, ok: p.done > 0 })),
        ...S.missions.filter(m => m.done || (m as any).off).map(m => ({ t: m.t, text: m.text, ok: m.done })),
      ].sort((a, b) => b.t - a.t);
    page(
      'journal',
      'Journal',
      'jour',
      h('div.jnew', ta, h('div.jbar', pick, put)),
      folds(
        open.plans.length + open.missions.length
          ? drop(
              'Plans and missions',
              `${plural(open.plans.length + open.missions.length, 'thing')} still open`,
              h('ul.plain', [...open.plans, ...open.missions].map(lifeRow)),
            )
          : null,
        old.length
          ? drop(
              'What came of the others',
              plural(old.length, 'thing'),
              h(
                'ul.plain',
                old
                  .slice(0, 60)
                  .map(o =>
                    h(
                      'li.wall',
                      h('span', o.text),
                      h('b', { class: o.ok ? 'p' : '' }, o.ok ? 'Did it' : 'Didn\u2019t'),
                    ),
                  ),
              ),
            )
          : null,
      ),
      h('div.jtop', h('h2', 'Your notes'), search),
      h(
        'div.jline',
        count,
        h(
          'div.ways',
          h('button.link', { onclick: download }, 'Save as a text file'),
          h('button.link', { onclick: print }, 'Print'),
        ),
      ),
      back,
      box,
      h('p.small.jfoot', 'It all stays on this computer.'),
    );
    list();
    if (about) setTimeout(() => document.querySelector('.jtop')?.scrollIntoView({ block: 'start' }), 60);
    else setTimeout(() => ta.focus({ preventScroll: true }), 90);
  },
};
