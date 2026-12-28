/** What the game can do: play something, run a drill, open a page. The pages themselves are in days.ts, you.ts, tests.ts and hub.ts. */
import { h, hash, Kid, pick, plural, wait } from '../core/dom';
import * as A from '../core/audio';
import { content } from '../core/assets';
import { REGIONS } from '../data/regions';
import { dueBacks, exportSave, forLater, hidden, noteMoves, S, save, sceneBy, SKILL, skillNow, unlocked } from '../core/state';
import { drill, regionOf } from '../drills';
import { Ctx, finish, Left, Out } from '../drills/core';
import { setBreathHook } from '../drills/heart';
import { commit, Gains, reportPage } from '../scene/report';
import { Result, ScenePlayer, Tape } from '../scene/player';
import { skillDrop } from './charts';
import { days } from './days';
import { practice } from '../practice/page';
import { wake } from '../practice/model';
import { mac } from '../core/mac';
import { find } from './find';
import { help } from './help';
import { getBrain, hub, itemName, nav, sceneSheet, takeReady, toBrain } from './hub';
import { drop, drops, fav, modal, pageName, show, toast } from './shell';
import * as T from './tests';
import { parentingPage, quizPage, runTest, testsPage } from './tests';
import { you } from './you';
/** False in a build without the replies in content/typed (TYPED=0). */
declare const __TYPED__: boolean;
let busy = false;
let now: { id: string; mode: 0 | 1 | 2; from?: string; p: ScenePlayer } | null = null;
/** Changes whenever the script does, so an old saved spot never lands in the wrong place. */
const edition = (id: string) => hash(JSON.stringify(sceneBy(id)?.beats || ''));
/** The part of the brain a drill belongs to. "Due today" isn't on the map, so it borrows the place of another one. */
const areaOf = (id: string) => REGIONS.find(r => r.drills.includes((drill(id) as any).home || id))!;
export const back = () => { const b = toBrain(); b.setShift(0); b.select(null); };
export const sheet = (cls: string, ...k: Kid[]) => h('div', { class: 'sheet wide ' + cls }, ...k);
const ink = (id: string) => { const r = REGIONS.find(x => x.id === id)!; return { '--rp': r.paint, '--rl': r.lite, '--rd': r.deep }; };
export function page(name: string, title: string, cls: string, ...k: Kid[]) { back(); show(name, h('div.doc', nav(name), sheet(cls, h('h1', title), ...k)), 'dim scroll'); }
/** Counts the time somebody is really playing: not while the window is hidden, not on pause, and not once nobody has touched anything for three minutes. */
let touched = performance.now();
for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel'])
  addEventListener(e, () => (touched = performance.now()), { passive: true, capture: true });
class Minutes {
  private ms = 0;
  private last = performance.now();
  private timer = setInterval(() => this.count(), 1000);
  constructor() {
    touched = performance.now();
  }
  private count() {
    const now = performance.now(),
      d = Math.min(2500, now - this.last);
    this.last = now;
    if (!document.hidden && !document.querySelector('.scene.paused') && now - touched < 180000) this.ms += d;
  }
  stop() {
    this.count();
    clearInterval(this.timer);
    return this.ms / 60000;
  }
}
/** The skills that have a number. The first time one shows up isn't a move. */
const levels = (): Record<string, number> =>
    Object.fromEntries(Object.keys(S.skill).flatMap(k => (skillNow(k) === null ? [] : [[k, skillNow(k)!]]))),
  moved = (was: Record<string, number>) =>
    Object.fromEntries(Object.entries(levels()).flatMap(([k, v]) => (k in was ? [[k, v - was[k]]] : [])));
/** Where a simulation or a drill was opened from, and the way back there. */
const goBack = (from: string | undefined, area?: string): [string, () => void] =>
  from === 'today'
    ? ['Back to today', () => app.hub()]
    : from === 'find'
      ? ['Back to what you found', () => app.find()]
      : from === 'progress'
        ? ['Back to your progress', () => app.progress()]
        : [`Back to ${REGIONS.find(x => x.id === area)?.stage || 'the brain'}`, () => app.hub(area)];

/** "Practice your own": src/practice. */
const own = practice({ page, back, hub: () => app.hub(), sheet, busy: on => { if (on && busy) return false; busy = on; return true; } });

/** The page that's open, and what it was opened with. After the graphics stop, or when another window changed something, that's where the player ends up again. */
let at: [string, ...any[]] = ['front'];
const LAST_REPORT = 'game.report';
/** The game just got their words wrong. In the Mac app there's something that helps, and this is the one time to say so. */
async function offerListening() {
  const tips = (S.seen.tips ||= {});
  if (!mac.model || S.set.listen || tips.listen) return;
  tips.listen = true;
  const got = await modal(
    done => [
      h('h2', 'It can listen better'),
      h('p', 'The model that plays people in \u201cPractice your own\u201d can read what you type here, too. ' + (__TYPED__ ? 'Right now, the game understands about 86 of 100 answers. With the model, it\u2019s about 96, and people answer what you really said.' : 'Then people answer what you really said.')),
      h('p.dim', 'It runs on this Mac only, and it takes about 5 GB of memory while you play. You can change it in Settings, under \u201cHow you answer.\u201d'),
      h('div.col', h('button.btn', { onclick: () => done('yes') }, 'Turn it on'), h('button.quiet', { onclick: () => done('no') }, 'Not now')),
    ],
    'no',
  );
  if (got === 'yes') {
    S.set.listen = true;
    wake();
  }
  save();
}

export const app = {
  at(...where: [string, ...any[]]) {
    at = where;
  },
  where: (): [string, ...any[]] => (now ? ['resume'] : at),
  /** Opens the page from where() again. */
  reopen(where: [string, ...any[]] = at) {
    const [go, ...a] = where,
      f = (app as any)[go];
    if (typeof f === 'function') f(...a);
    else app.hub();
  },
  /** Stops a running simulation while something else is open on top of it. */
  hold(on: boolean) {
    (now?.p as any)?.stop?.(on);
  },
  hub(f?: string) {
    hub(f);
    app.greet();
  },
  own: () => own.home(),
  scene: (id: string, from?: string) => { void sceneSheet(id, { from }); },
  // ---------- playing ----------
  /** Remember every choice made so far, to pick up on the same line later. Called after each choice. */
  keepSpot() { if (now && now.p.tape.length) { S.spot = { id: now.id, mode: now.mode, from: now.from, tape: now.p.tape.slice(), style: now.p.style, t: Date.now(), v: edition(now.id) }; save(); } },
  /** Back into the simulation that was left halfway. */
  resume() { const x = S.spot; if (!x || !sceneBy(x.id)) return; if (x.v !== edition(x.id)) { S.spot = null; save(); toast('That simulation changed since you left, so it starts from the top.'); return app.play(x.id, x.mode, x.from); } return app.play(x.id, x.mode, x.from, x.tape, x.style); },
  /**
   * `how`: played again from a moment in the summary, only watching somebody else's answers, or back because the game got
   * the player's words wrong (`redo` is what they typed).
   */
  async play(
    id: string,
    mode: 0 | 1 | 2 = 0,
    from?: string,
    tape?: Tape[],
    style?: any,
    how: { rewound?: boolean; watch?: () => void; redo?: string } = {},
  ) {
    if (busy) {
      // Still in one, and it's on the screen: a second click doesn't start another one. But if somebody went to another page in the middle of it, that one is over.
      if (!now || document.body.dataset.page === 'play') return;
      now.p.leave();
      for (let k = 0; k < 60 && busy; k++) await wait(50);
      if (busy) return;
    }
    busy = true;
    A.unlock();
    const sc = sceneBy(id),
      pre = tape ? null : takeReady(id),
      p = pre || new ScenePlayer(sc, mode, tape ? tape.slice() : [], ...(tape ? [style] : []));
    p.mode = mode;
    p.rewound = !!how.rewound;
    p.watch = !!how.watch;
    p.redone = how.redo || '';
    const host = show('play', h('div', { 'data-title': sc.title }), 'clear')!;
    now = { id, mode, from, p };
    p.onMark = () => app.keepSpot();
    const played = new Minutes(),
      r = await p.play(host),
      mins = played.stop();
    now = null;
    busy = false;
    if (how.watch) return how.watch();
    if (!r) {
      S.mins += mins; // leaving halfway was still playing
      save();
      if (p.redo) {
        await offerListening();
        return app.play(id, mode, from, p.redo.tape, p.style, { rewound: p.rewound, redo: p.redo.said });
      }
      if (p.again) {
        S.spot = null;
        return app.play(id, mode, from);
      }
      goBack(from, sc.region)[1]();
      return;
    }
    S.spot = null;
    const m0 = S.mins,
      was = levels(),
      g = commit(r);
    S.mins = m0 + mins;
    noteMoves('scene:' + id, moved(was));
    save();
    const onList = S.today?.items.find(i => i.split(':')[1] === id && !S.today!.complete.includes(i));
    if (onList) app.tick(onList); // also when it was found somewhere else
    try {
      sessionStorage.setItem(
        LAST_REPORT,
        JSON.stringify({ r: { ...r, picks: r.picks.map(x => ({ ...x, pic: undefined })) }, g, from }),
      );
    } catch {
      /* too big to remember. Then it's just gone after a reload */
    }
    app.report(r, g, from);
  },
  /** The summary. Without anything, it's the last one again. */
  report(r?: Result, g?: Gains, from?: string) {
    if (!r) {
      try {
        ({ r, g, from } = JSON.parse(sessionStorage.getItem(LAST_REPORT)!));
      } catch {
        /* there isn't one */
      }
      if (!r || !sceneBy(r.id)) return app.hub();
    }
    const id = r.id,
      sc = sceneBy(id),
      nx = from === 'today' ? app.peek() : null,
      res = r,
      gains = g!;
    back();
    getBrain().select(sc.region);
    A.music('hub');
    A.ambience('lab');
    const el = reportPage(res, gains, {
      again: m => app.play(id, m, from),
      rewind: ti => app.play(id, res.mode as any, from, res.tape.slice(0, ti), res.style, { rewound: true }),
      watch: w => app.play(id, 0, from, w.tape, res.style, { watch: () => app.report(res, gains, from) }),
      next: () => (from === 'today' ? app.runToday() : goBack(from, sc.region)[1]()),
      nextLabel: nx ? `Next: ${itemName(nx)[0]}` : goBack(from, sc.region)[0],
      back: from === 'today' ? () => app.hub() : undefined,
      parenting: () => app.parenting(),
    });
    el.querySelector('.rgl')?.appendChild(fav('scene:' + id, sc.title, true));
    show('report', h('div.doc', el), 'dim scroll');
    at = ['report'];
  },
  async drill(id: string, from?: string) {
    if (busy) return;
    busy = true;
    A.unlock();
    const d = drill(id);
    const rec = (S.drills[id] ||= {
      lvl: d.id === 'nback' ? 2 : Math.max(1, d.max * 0.18),
      best: 0,
      plays: 0,
      hist: [],
    });
    const played = new Minutes(),
      out = await app.runDrill(d.id, rec, d.name),
      mins = played.stop();
    busy = false;
    const there = areaOf(id).id;
    if (!out) {
      goBack(from, there)[1]();
      return;
    }
    const lv0 = rec.lvl,
      m0 = S.mins;
    const f = finish(d, out);
    S.mins = m0 + mins;
    noteMoves('drill:' + id, { [d.skill]: f.d });
    save();
    app.tick(id === 'breath' ? 'breath' : 'drill:' + id);
    app.at('hub', ...(from === 'today' ? [] : [there]));
    const nx = from === 'today' ? app.peek() : null;
    const lab = d.id === 'nback' ? `${out.level}-back` : String(Math.round(out.level)),
      before = Math.round(lv0);
    const reg = areaOf(id),
      flat = (d as any).flat || id === 'breath'; // it has no level
    back();
    show(
      'dres',
      h(
        'div.doc',
        h(
          'div.sheet.dres',
          { style: ink(reg.id) },
          h('p.eyebrow', d.name),
          h(
            'h1',
            (out as any).head
              ? (out as any).head
              : d.id === 'breath'
                ? 'That\u2019s two minutes.'
                : out.acc >= 0.85
                  ? 'Nice, that was sharp.'
                  : out.acc >= 0.65
                    ? 'Right about where it should be.'
                    : out.acc >= 0.45
                      ? 'That was a tough one.'
                      : 'Rough round. It happens.',
          ),
          out.show || null,
          h(
            'div.statrow',
            out.stats.map(([a, b]) => h('div', h('b', b), h('span', a))),
            !flat
              ? h('div', h('b', lab), h('span', f.up && Math.round(out.level) > before ? 'Level, up from ' + before : 'Level'))
              : null,
          ),
          !flat
            ? h(
                'p.small',
                out.acc > 0.92
                  ? 'That was too easy, so next time it\u2019ll be harder.'
                  : out.acc < 0.6
                    ? 'That was too hard, so it\u2019ll ease off.'
                    : 'Right where it should be. You got most of them, and you had to work for it.',
              )
            : null,
          h(
            'div.runs.row2',
            h(
              'button.btn',
              { 'data-focus': '1', onclick: () => (from === 'today' ? app.runToday() : goBack(from, reg.id)[1]()) },
              nx ? `Next: ${itemName(nx)[0]}` : goBack(from, reg.id)[0],
            ),
            h('button.btn.ghost', { onclick: () => app.drill(id, from) }, 'Again'),
            reg.drills.includes(id) ? fav('drill:' + id, d.name, true) : null,
          ),
          drops(
            drop(
              'To do better next time',
              plural(out.tips.length, 'tip'),
              h(
                'ul.work',
                out.tips.map(t => h('li', t)),
              ),
            ),
            out.missed?.length ? drop('What you missed', String(out.missed.length), h('ul.miss', out.missed)) : null,
            d.proof ? drop('What the research says', null, h('p', d.proof)) : null,
            skillDrop(d.skill, f.d),
          ),
        ),
      ),
      'dim scroll',
    );
  },
  /** Runs any drill on the board and hands back its result, or null if the player left. */
  async runDrill(id: string, rec: any, title: string, sub?: string): Promise<Out | null> {
    const d = drill(id);
    back();
    if (id === 'breath') getBrain().setOpen(false);
    else getBrain().select(areaOf(id).id);
    const host = h('div.dhost');
    let ctx: Ctx;
    const reg = areaOf(id);
    show(
      'drill',
      h(
        'div',
        { class: 'dpage' + (id === 'breath' ? ' bare' : ''), 'data-title': title },
        h(
          'header.dhead',
          h('div', h('b', title), h('span', sub || SKILL[d.skill].name)),
          h('button.quiet', { onclick: () => ctx.leave() }, 'Leave'),
        ),
        h('div', { class: id === 'breath' ? 'dsheet' : 'sheet dsheet', style: ink(reg.id) }, host),
      ),
      id === 'breath' ? 'clear hit' : 'dim',
    );
    ctx = new Ctx(d, host, rec);
    if (id === 'breath') {
      const b = getBrain();
      b.select(null);
      b.breath = 0;
      setBreathHook(v => {
        b.breath = v;
      });
    }
    try {
      const o = (await Promise.race([d.run(ctx), ctx.gone])) as Out;
      (o as any).items ||= (ctx as any).items;
      return o;
    } catch (e) {
      if (!(e instanceof Left)) {
        console.error(e);
        toast('That drill broke, sorry. Your level didn\u2019t change.');
      }
      return null;
    } finally {
      ctx.end();
      setBreathHook(null);
      getBrain().breath = -1;
      A.music('hub');
    }
  },
  // ---------- play anything ----------
  surprise() {
    const l = content.scenes.filter((s: any) => unlocked(s.id) && !hidden(s) && !forLater(s));
    const un = l.filter((s: any) => !S.scenes[s.id]);
    const due = dueBacks()[0];
    app.scene(due ? due.id : pick(un.length ? un : (l as any[])).id);
  },
  // ---------- tests ----------
  tests: () => testsPage(),
  async test(day?: number) {
    const was = levels(),
      m0 = S.mins,
      played = new Minutes();
    await runTest(day);
    const mins = played.stop();
    noteMoves('test', moved(was));
    if (S.mins === m0 && mins > 1) S.mins += mins;
    save();
  },
  quiz: (then?: () => void) => quizPage(then),
  parenting: () => parentingPage(),
  page,
  back,
  ...((T as any).tests || {}),
  ...days,
  ...you,
  ...find,
  ...help,
};

// ---------- nothing takes the whole game down ----------
/** A page broke. The player gets told in plain words, and can still save a copy and go somewhere else. */
function oops(e: any) {
  console.error(e);
  busy = false;
  now = null;
  back();
  show(
    'oops',
    h(
      'div.doc',
      sheet(
        'notes',
        h('h1', 'That page didn\u2019t work'),
        h(
          'p.lead',
          'Something in it broke. Your progress is still there. Go somewhere else, or save a copy first to be safe.',
        ),
        h(
          'div.runs',
          h('button.btn', { 'data-focus': '1', onclick: () => location.reload() }, 'Start the game again'),
          h('button.btn.ghost', { onclick: exportSave }, 'Save a copy'),
          h('button.btn.ghost', { onclick: () => (app as any).copies() }, 'Get an earlier copy back'),
        ),
      ),
    ),
    'dim scroll',
  );
}
/** Pages somebody can be on, and come back to. */
const PLACES = new Set([
  'front',
  'hub',
  'scene',
  'drill',
  'program',
  'tests',
  'company',
  'progress',
  'journal',
  'settings',
  'sources',
  'find',
  'own',
  'parenting',
  'who',
  'people',
  'dayNotes',
  'weekNotes',
]);
for (const k of Object.keys(app)) {
  const f = (app as any)[k];
  if (typeof f !== 'function' || k === 'at' || k === 'where') continue;
  (app as any)[k] = (...a: any[]) => {
    if (PLACES.has(k) && !busy) at = [k, ...a.filter(x => typeof x !== 'function')];
    try {
      const r = f(...a);
      return typeof r?.catch === 'function' ? r.catch(oops) : r;
    } catch (e) {
      return oops(e);
    }
  };
}
/** Another window did something, and this one just took it over. Show the page the way it is now, unless somebody's in the middle of something here. */
addEventListener('save-changed', () => {
  const typing = document.activeElement as HTMLInputElement;
  if (
    now ||
    busy ||
    ['play', 'drill', 'quiz', 'test', 'knows', 'tres', 'report', 'dres'].includes(pageName) ||
    (typing?.matches?.('input[type=text],textarea') && typing.value)
  )
    return;
  if (S.seen.intro) {
    app.reopen();
    toast('You did something in another window. This one just caught up.');
  } else app.front();
});
