/** "What's going on in your life?" The way in for somebody who comes with a problem and not with a part of the brain. */
import { embed } from '../core/reader';
import { add, clear, h, Kid, plural, say } from '../core/dom';
import * as A from '../core/audio';
import { content } from '../core/assets';
import { Search } from '../core/search';
import { byOrder, forLater, listed, S, starred } from '../core/state';
import { COMPANY, NAMES, WHO } from '../data/cast';
import { AREAS, REAL_HELP } from '../data/topics';
import { DRILLS } from '../drills';
import { app, page } from './app';
import { drillRow, sceneRow } from './hub';
import { helpList } from './shell';

let index: Search | null = null;
const search = () => (index ||= new Search(content.scenes, DRILLS, embed));
/** Gets ready in the background, a few simulations at a time, so the first search is as quick as the next one. */
export function getReady() {
  const some = () => {
    if (!search().read(6)) setTimeout(some, 60);
  };
  setTimeout(some, 2500);
}
/** What fits these words, best first: 'scene:the-call', 'drill:breath'... Tests use it too. */
export const findIds = (q: string, n = 5) =>
  search()
    .find(q)
    .slice(0, n)
    .map(x => x.id);

/** What the player was looking for. It's still there when they come back from a simulation. */
const want = { text: '', area: '', fresh: false, quick: false, saved: false, who: '', heavy: 0 };
const anyFilter = () => want.fresh || want.quick || want.saved || !!want.who || !!want.heavy;
const FIRST = 8;
/** "Quick" is three minutes or less. As long as there are no simulations that short, it's the shortest ones there are. */
const quickest = () => Math.max(3, Math.min(...content.scenes.map((s: any) => (s.quick ? 3 : s.minutes))));
const isQuick = (s: any) => !!s.quick || s.minutes <= quickest();

type Found = { kind: 'scene'; s: any } | { kind: 'drill'; d: (typeof DRILLS)[number] };
const keep = (x: Found): boolean => {
  if (x.kind === 'drill')
    return (
      !(want.fresh && S.drills[x.d.id]?.plays) &&
      !(want.quick && x.d.mins > 3) &&
      !(want.saved && !starred('drill:' + x.d.id)) &&
      !want.who &&
      !want.heavy
    );
  const s = x.s;
  return (
    listed(s) &&
    !(want.fresh && S.scenes[s.id]) &&
    !(want.quick && !isQuick(s)) &&
    !(want.saved && !starred('scene:' + s.id)) &&
    !(want.heavy && s.level !== want.heavy) &&
    !(want.who && !s.cast.some((c: any) => c.id === want.who))
  );
};
const row = (x: Found) => (x.kind === 'drill' ? drillRow(x.d.id, 'find') : sceneRow(x.s, undefined, 'find'));

/** What to show: the ones that really fit, and the ones that are a bit further off. */
function results(): { fit: Found[]; rest: Found[] } | null {
  const area = AREAS.find(a => a.id === want.area),
    drills = want.area === 'drills',
    inArea = (x: Found) =>
      drills ? x.kind === 'drill' : !area || (x.kind === 'scene' && search().about(x.s.id, area.has));
  if (want.text.trim()) {
    const L = search()
      .find(want.text)
      .map(q => ({
        q,
        x: (q.kind === 'drill'
          ? { kind: 'drill', d: DRILLS.find(d => d.id === q.id)! }
          : { kind: 'scene', s: content.scenes.find(s => s.id === q.id) }) as Found,
      }))
      .filter(({ x }) => inArea(x) && keep(x));
    const top = L[0]?.q.score || 0,
      good = Math.max(0.95, Math.min(0.55 * top, 1.6));
    const back = (l: Found[]) => [
      ...l.filter(x => x.kind === 'drill' || !forLater(x.s)),
      ...l.filter(x => x.kind === 'scene' && forLater(x.s)),
    ];
    return {
      fit: back(L.filter(({ q }) => q.score >= good).map(({ x }) => x)),
      rest: L.filter(({ q }) => q.score < good && q.score > 0.5)
        .slice(0, 8)
        .map(({ x }) => x),
    };
  }
  if (!want.area && !anyFilter()) return null;
  const scenes: Found[] = content.scenes
    .slice()
    .sort(
      (a, b) =>
        +forLater(a) - +forLater(b) ||
        (want.quick ? a.minutes - b.minutes : 0) ||
        +!!S.scenes[a.id] - +!!S.scenes[b.id] ||
        byOrder(a, b),
    )
    .map(s => ({ kind: 'scene', s }));
  const all: Found[] = [...(drills ? [] : scenes), ...(area ? [] : DRILLS.map(d => ({ kind: 'drill', d }) as Found))];
  return { fit: all.filter(x => inArea(x) && keep(x)), rest: [] };
}

export const find = {
  /** The search page. `text` fills in the box. */
  find(text?: string) {
    if (text !== undefined)
      Object.assign(want, { text, area: '', fresh: false, quick: false, saved: false, who: '', heavy: 0 });
    const box = h('input.findbox', {
      type: 'text',
      role: 'searchbox',
      value: want.text,
      maxlength: 120,
      autocomplete: 'off',
      spellcheck: false,
      placeholder: 'My boss yells at me',
      'aria-label': 'What\u2019s going on in your life?',
      'data-focus': '1',
    }) as HTMLInputElement;
    const list = h('div.found'),
      areas = h('div.ways.areas', { role: 'group', 'aria-label': 'Parts of your life' }),
      filters = h('div.ways.filters', { role: 'group', 'aria-label': 'Only show' });
    let shown = FIRST,
      timer: any;

    const chip = (name: Kid, on: boolean, f: () => void, title?: string) =>
      h(
        'button.chip',
        {
          class: on ? 'on' : '',
          'aria-pressed': String(on),
          title,
          onclick: () => {
            A.ui('tick');
            f();
            shown = FIRST;
            draw();
          },
        },
        name,
      );
    const pick = (label: string, now: string, options: Kid[], f: (v: string) => void) =>
      h(
        'select.pick',
        {
          'aria-label': label,
          class: now ? 'on' : '',
          onchange: (e: any) => {
            f(e.target.value);
            shown = FIRST;
            draw();
          },
        },
        options,
      ) as HTMLSelectElement;
    const option = (v: string, name: string, now: string) => h('option', { value: v, selected: v === now }, name);

    const draw = () => {
      const saved = Object.keys(S.stars).length;
      const focused = [areas, filters].map(g => [...g.children].indexOf(document.activeElement as any));
      clear(areas);
      add(
        areas,
        [...AREAS, { id: 'drills', name: 'Drills' }].map(a =>
          chip(a.name, want.area === a.id, () => (want.area = want.area === a.id ? '' : a.id)),
        ),
      );
      clear(filters);
      add(filters, [
        chip('New to me', want.fresh, () => (want.fresh = !want.fresh)),
        chip('Quick', want.quick, () => (want.quick = !want.quick), `${quickest()} minutes or less`),
        chip(
          ['Saved', saved ? h('small', String(saved)) : null],
          want.saved,
          () => (want.saved = !want.saved),
          'The ones with a star',
        ),
        pick(
          'With whom',
          want.who,
          [option('', 'With anybody', want.who), COMPANY.map(id => option(id, `${NAMES[id]}, ${WHO[id]}`, want.who))],
          v => (want.who = v),
        ),
        pick(
          'How heavy',
          want.heavy ? String(want.heavy) : '',
          [
            option('0', 'Any weight', String(want.heavy)),
            ['Everyday', 'Hard', 'Heavy'].map((n, i) => option(String(i + 1), n, String(want.heavy))),
          ],
          v => (want.heavy = +v),
        ),
        anyFilter() || want.area || want.text
          ? h(
              'button.link',
              {
                onclick: () => {
                  box.value = '';
                  Object.assign(want, {
                    text: '',
                    area: '',
                    fresh: false,
                    quick: false,
                    saved: false,
                    who: '',
                    heavy: 0,
                  });
                  draw();
                  box.focus();
                },
              },
              'Clear',
            )
          : null,
      ]);
      [areas, filters].forEach((g, i) => {
        if (focused[i] >= 0) (g.children[Math.min(focused[i], g.children.length - 1)] as HTMLElement)?.focus();
      });

      clear(list);
      const q = want.text.toLowerCase().replace(/[\u2018\u2019]/g, "'"),
        real = REAL_HELP.filter(([r]) => r.test(q))
          .map(([, id]) => id)
          .join(','),
        r = results();
      if (real) add(list, [helpList(real)]);
      if (!r) {
        add(list, start());
        return;
      }
      if (!r.fit.length) {
        add(list, [
          h(
            'p.empty',
            anyFilter() || want.area
              ? 'Nothing fits all of that. Take one of the filters off.'
              : 'Nothing in here fits that well yet. Try it in other words.',
          ),
        ]);
      } else {
        add(list, [
          h('p.small.nfound', plural(r.fit.length, 'match', 'matches')),
          h('ul.rows', r.fit.slice(0, shown).map(row)),
          r.fit.length > shown
            ? h(
                'button.btn.sm.ghost.showall',
                {
                  onclick: () => {
                    const at = shown;
                    shown = r.fit.length;
                    draw();
                    (list.querySelectorAll('.rows .row')[at] as HTMLElement)?.focus({ preventScroll: true });
                  },
                },
                `Show ${r.fit.length - shown} more`,
              )
            : null,
        ]);
      }
      if (r.rest.length && r.fit.length <= FIRST)
        add(list, [
          h(
            'details.drop.farther',
            h('summary', h('span.dt0', 'A bit further off'), h('span.dh', String(r.rest.length))),
            h('div.db', h('ul.rows', r.rest.map(row))),
          ),
        ]);
      if ((app as any).own)
        add(list, [
          h(
            'p.small.ownlink',
            'Not what you\u2019re looking for? ',
            h('button.link', { onclick: () => (app as any).own() }, 'Practice your own conversation'),
          ),
        ]);
    };
    /** Before anything's been typed or picked. */
    const start = (): Kid[] => {
      const L = Object.entries(S.stars)
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k.split(':'))
        .map(
          ([kind, id]) =>
            (kind === 'drill'
              ? { kind, d: DRILLS.find(d => d.id === id) }
              : { kind, s: content.scenes.find(s => s.id === id) }) as any,
        )
        .filter(x => x.d || (x.s && listed(x.s)))
        .slice(0, 5);
      const example = (t: string) =>
        h(
          'button.link',
          {
            onclick: () => {
              box.value = want.text = t;
              draw();
              box.focus();
            },
          },
          t,
        );
      return [
        h(
          'p.small.tryit',
          'Try ',
          ['my dad', 'breakup', 'money with friends', 'I can\u2019t sleep'].map((t, i) => [i ? ', ' : '', example(t)]),
          '. Or ',
          h('button.link', { onclick: () => app.surprise() }, 'let it surprise you'),
          '.',
        ),
        L.length ? [h('h2', 'Saved for later'), h('ul.rows', L.map(row))] : null,
      ];
    };

    box.addEventListener('input', () => {
      want.text = box.value;
      clearTimeout(timer);
      timer = setTimeout(() => {
        shown = FIRST;
        draw();
        const r = results();
        if (r) say(plural(r.fit.length, 'match', 'matches'));
      }, 160);
    });
    box.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'Enter') return;
      const first = list.querySelector('.rows .row') as HTMLElement | null;
      if (!first) return;
      e.preventDefault();
      if (e.key === 'ArrowDown') first.focus();
      else if (want.text.trim()) first.click();
    });
    page('find', 'What\u2019s going on in your life?', 'findp', h('div.findbar', box), areas, filters, list);
    draw();
    if (want.text) box.select();
  },
};
