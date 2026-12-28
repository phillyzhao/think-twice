/**
 * What a save has to look like, how a damaged one is repaired, and how two of them become one.
 * Nothing in here touches the browser's storage or the running game, so it can be tested anywhere. state.ts does the rest.
 */
type Any = any;

const isObj = (x: Any): x is Record<string, Any> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: Any): x is number => typeof x === 'number' && Number.isFinite(x);
const str = (x: Any): x is string => typeof x === 'string';
const copy = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

// ---------- reading ----------

export type Unreadable = 'nothing' | 'damaged' | 'other' | 'newer';

/** Turns text into a save, or says why it can't be one. It doesn't look at the parts yet: repair() does. */
export function readSave(
  text: string | null | undefined,
): { save: Any; why?: undefined } | { save?: undefined; why: Unreadable } {
  if (!text || !text.trim()) return { why: 'nothing' };
  let o: Any;
  try {
    o = JSON.parse(text);
  } catch {
    // The beginning still looks like one of ours, so it was a save before something cut it off.
    return { why: /^\s*\{\s*"v"\s*:\s*\d+/.test(text) ? 'damaged' : 'other' };
  }
  if (!isObj(o)) return { why: 'other' };
  if (num(o.v) && o.v > 1) return { why: 'newer' };
  if (o.v !== 1 || !('player' in o || 'scenes' in o || 'day' in o)) return { why: 'other' };
  return { save: o };
}

/** The parts of a save that was cut off in the middle, as far as they can be read. Null if there's nothing to get. */
export function salvage(text: string): Any | null {
  if (!/^\s*\{/.test(text)) return null;
  // Walk through it and remember every place where all that's missing is the closing brackets.
  const open: string[] = [],
    places: { at: number; close: string }[] = [];
  let inText = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inText) {
      if (c === '\\') i++;
      else if (c === '"') inText = false;
      continue;
    }
    if (c === '"') inText = true;
    else if (c === '{' || c === '[') open.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') {
      open.pop();
      places.push({ at: i + 1, close: open.slice().reverse().join('') });
    } else if (c === ',') places.push({ at: i, close: open.slice().reverse().join('') });
  }
  for (const p of places.reverse().slice(0, 400)) {
    try {
      const o = JSON.parse(text.slice(0, p.at) + p.close);
      if (isObj(o)) return o;
    } catch {
      // Not a good place to stop. Try a little earlier.
    }
  }
  return null;
}

// ---------- repairing ----------

/** What one entry of a list or a table has to look like. Returns it, tidied up, or undefined when there's nothing to keep. */
type Entry = (x: Any) => Any;

const play: Entry = p =>
  isObj(p) && num(p.t)
    ? {
        ...p,
        score: num(p.score) ? p.score : 0,
        end: str(p.end) ? p.end : '',
        mode: [0, 1, 2].includes(p.mode) ? p.mode : 0,
        bond: isObj(p.bond) ? p.bond : {},
      }
    : undefined;
const scene: Entry = r => {
  if (!isObj(r)) return undefined;
  const plays = (Array.isArray(r.plays) ? r.plays : []).map(play).filter(Boolean);
  if (!plays.length) return undefined;
  const best = num(r.best) ? r.best : Math.max(...plays.map((p: Any) => p.score));
  return {
    ...r,
    plays,
    best,
    runs: [0, 1, 2].map(i => (Array.isArray(r.runs) && num(r.runs[i]) ? r.runs[i] : i ? 0 : plays.length)),
  };
};
const drill: Entry = r => {
  if (!isObj(r)) return undefined;
  const hist = (Array.isArray(r.hist) ? r.hist : []).filter((x: Any) => isObj(x) && num(x.t) && num(x.l));
  const lvl = num(r.lvl) && r.lvl >= 1 ? r.lvl : hist.length ? hist[hist.length - 1].l : 1;
  return { ...r, lvl, best: num(r.best) ? r.best : lvl, plays: num(r.plays) ? r.plays : hist.length, hist };
};
const card: Entry = c => (isObj(c) && [c.due, c.iv, c.ease, c.n].every(num) ? c : undefined);
const dayDone: Entry = d =>
  d
    ? isObj(d)
      ? { ...d, t: num(d.t) ? d.t : 0, items: Array.isArray(d.items) ? d.items : [], mins: num(d.mins) ? d.mins : 0 }
      : { t: 0, items: [], mins: 0 }
    : undefined;
const test: Entry = x => {
  if (!isObj(x)) return undefined;
  const parts = isObj(x.parts) ? Object.fromEntries(Object.entries(x.parts).filter(([, v]) => num(v))) : undefined;
  if (!x.skip && !(parts && Object.keys(parts).length)) return undefined;
  return { ...x, t: num(x.t) ? x.t : 0, ...(parts ? { parts } : {}) };
};
/** An entry that needs these fields to be text and these to be numbers. */
const with_ =
  (texts: string[], numbers: string[] = []): Entry =>
  x =>
    isObj(x) && texts.every(k => str(x[k])) && numbers.every(k => num(x[k])) ? x : undefined;
const memory: Entry = l => (Array.isArray(l) ? l.filter(with_(['s', 'e'], ['t', 'b'])) : undefined);

/** Lists and tables whose entries are used by the pages, so one bad entry could take a page down. */
const LISTS: Record<string, Entry> = {
  back: with_(['id'], ['due', 'step']),
  plans: with_(['when', 'will'], ['t']),
  missions: with_(['text'], ['t']),
  days: x => (str(x) ? x : undefined),
  gut: with_(['g'], ['t', 'q']),
  journal: with_(['a'], ['t']),
  log: with_(['d']),
  focus: x => (str(x) ? x : undefined),
  moved: with_(['k', 'by'], ['t', 'd']),
};
const TABLES: Record<string, Entry> = {
  scenes: scene,
  drills: drill,
  cards: card,
  done: dayDone,
  tests: test,
  mem: memory,
  pins: x => (num(x) ? x : undefined),
  bond: x => (num(x) ? x : undefined),
  stars: x => (num(x) ? x : undefined),
  cnt: x => (num(x) ? x : undefined),
  mv: x => (num(x) ? x : undefined),
};
/** Settings that only make sense as one of these. */
const ONE_OF: Record<string, Any[]> = {
  answer: ['both', 'lines', 'type'],
  notes: ['quiet', 'live', 'end'],
  quality: ['auto', 'low', 'medium', 'high'],
};
const RANGE: Record<string, [number, number]> = {
  vol: [0, 1],
  music: [0, 1],
  sfx: [0, 1],
  zoom: [0, 1],
  size: [0.5, 2],
  text: [0.2, 4],
  talk: [0.4, 2.5],
  bzoom: [0, 40],
};
/** Parts that aren't in every save. If one is there and isn't what it should be, it comes from a copy, or it goes: whoever needs it makes a new one. */
const listOf = (e: Entry) => (x: Any) => Array.isArray(x) && x.every(y => e(y) !== undefined);
const MAYBE: Record<string, (x: Any) => boolean> = {
  aims: listOf(x => (str(x) ? x : undefined)),
  home: isObj,
  prog: x => isObj(x) && listOf(y => (Array.isArray(y) ? y : undefined))(x.d) && Array.isArray(x.w),
  pace: listOf(x => (Array.isArray(x) && num(x[1]) ? x : undefined)),
  real: listOf(with_([], ['t'])),
  said: listOf(with_(['s', 'w'], ['t'])),
  firsts: listOf(with_(['s'], ['t'])),
  came: isObj,
  shown: isObj,
  own: listOf(x => (isObj(x) && isObj(x.setup) && Array.isArray(x.runs) ? x : undefined)),
  draft: str,
  noTest: num,
  // A test that isn't finished, the questions it used, how the skills were worked out, "Somebody who knows you", and how sure the player was in Confidence
  run: x => isObj(x) && isObj(x.parts),
  asked: isObj,
  way: num,
  knows: x => isObj(x) && Array.isArray(x.people),
  cq: isObj,
  cal: listOf(x => (Array.isArray(x) && x.every(num) ? x : undefined)),
};

const sameKind = (x: Any, like: Any) =>
  Array.isArray(like) ? Array.isArray(x) : isObj(like) ? isObj(x) : num(like) ? num(x) : typeof x === typeof like;

export interface Repaired {
  save: Any;
  /** Parts that had to be put back or thrown out, by name. Empty when the save was fine. */ broken: string[];
}

/**
 * Makes sure everything in a save is there and of the right kind. A part that isn't comes from the first of the `spares` (older copies of the same save)
 * where it's all right, and only then from `blank`, a brand-new save. Parts this version has never heard of stay the way they are.
 */
export function repair(o: Any, blank: Any, spares: Any[] = []): Repaired {
  const broken: string[] = [];
  /** `quiet`: missing isn't broken. It just wasn't there yet in the version that wrote this save. */
  const mend = (x: Any, like: Any, others: Any[], name: string): Any => {
    if (like === null || like === undefined) return x === undefined ? like : x;
    if (!sameKind(x, like)) {
      if (x !== undefined) broken.push(name);
      const good = others.find(s => sameKind(s, like));
      return x === undefined && good === undefined ? copy(like) : copy(good ?? like);
    }
    if (!isObj(like)) return x;
    const out: Any = { ...x };
    for (const k of Object.keys(like))
      out[k] = mend(
        x[k],
        like[k],
        others.map(s => (isObj(s) ? s[k] : undefined)),
        name ? `${name}.${k}` : k,
      );
    return out;
  };
  const s = mend(isObj(o) ? o : {}, blank, spares, '');

  for (const [name, entry] of Object.entries(LISTS)) {
    if (!Array.isArray(s[name])) continue;
    const good = (l: Any[]) => l.map(entry).filter(x => x !== undefined);
    let kept = good(s[name]);
    if (kept.length < s[name].length) {
      broken.push(name);
      // The newest copy where this list is whole still knows what the bad entries were.
      const whole = spares
        .map(q => q?.[name])
        .find(l => Array.isArray(l) && l.length >= s[name].length && good(l).length === l.length);
      if (whole) kept = good(copy(whole));
    }
    s[name] = kept;
  }
  for (const [name, entry] of Object.entries(TABLES)) {
    if (!isObj(s[name])) {
      if (s[name] !== undefined) {
        broken.push(name);
        s[name] = {};
      }
      continue;
    }
    const kept: Any = {};
    let lost = false;
    for (const [k, v] of Object.entries(s[name])) {
      const good = entry(v) ?? entry(spares.find(q => entry(q?.[name]?.[k]) !== undefined)?.[name][k]);
      if (good === undefined) lost = true;
      else kept[k] = good;
    }
    if (lost) {
      broken.push(name);
      const whole = spares.find(q => isObj(q?.[name]))?.[name] || {};
      for (const k of Object.keys(whole))
        if (!(k in kept) && entry(whole[k]) !== undefined) kept[k] = copy(entry(whole[k]));
    }
    s[name] = kept;
  }

  for (const [k, fine] of Object.entries(MAYBE))
    if (s[k] !== undefined && !fine(s[k])) {
      broken.push(k);
      const good = spares.map(q => q?.[k]).find(x => x !== undefined && fine(x));
      if (good === undefined) delete s[k];
      else s[k] = copy(good);
    }

  const realDay = (d: Any) => Number.isInteger(d) && d >= 1;
  if (!realDay(s.day)) {
    broken.push('day');
    // From a copy, or else the day after the last one that was finished.
    s.day =
      spares.map(q => q?.day).find(realDay) ??
      Math.min(90, 1 + Math.max(0, ...Object.keys(s.done).map(Number).filter(realDay)));
  }
  const t = s.today;
  if (t !== null && !(isObj(t) && num(t.day) && [t.items, t.complete].every(l => Array.isArray(l) && l.every(str)))) {
    broken.push('today');
    s.today = null;
  }
  if (s.spot && !(isObj(s.spot) && str(s.spot.id) && Array.isArray(s.spot.tape))) {
    broken.push('spot');
    s.spot = null;
  }

  for (const [k, l] of Object.entries(ONE_OF))
    if (!l.includes(s.set[k])) {
      broken.push('set.' + k);
      s.set[k] = blank.set[k];
    }
  for (const [k, [a, b]] of Object.entries(RANGE))
    if (s.set[k] < a || s.set[k] > b) {
      broken.push('set.' + k);
      s.set[k] = Math.min(b, Math.max(a, s.set[k]));
    }
  s.set.skip = s.set.skip.filter(str);

  const p = s.player;
  if (!['she', 'he', 'they'].includes(p.pron)) p.pron = blank.player.pron;
  for (const k of ['partner', 'kids']) if (p[k] !== undefined && !['yes', 'no'].includes(p[k])) delete p[k];
  for (const [k, n] of [
    ['skin', 6],
    ['pskin', 6],
    ['hair', 7],
  ] as const)
    if (!Number.isInteger(p[k]) || p[k] < 0 || p[k] > n) p[k] = blank.player[k];
  if (!p.parent.trim()) p.parent = blank.player.parent;
  for (const [k, v] of Object.entries(s.skill))
    if (!isObj(v) || !num((v as Any).v) || !num((v as Any).n)) {
      broken.push('skill.' + k);
      s.skill[k] = copy(blank.skill[k] || { v: 40, n: 0 });
    }
  const q = s.par.quiz;
  if (q !== null && !(isObj(q) && ['steady', 'strict', 'easy', 'away'].every(k => num(q[k])))) {
    broken.push('par.quiz');
    s.par.quiz = null;
  }
  s.par.seen = s.par.seen.filter(
    (x: Any) => isObj(x) && num(x.t) && ['steady', 'strict', 'easy', 'away'].includes(x.k),
  );
  if (s.quick !== undefined) s.quick = (Array.isArray(s.quick) ? s.quick : []).filter(with_(['id'], ['v']));
  return { save: s, broken: [...new Set(broken)] };
}

/** Says whether this version of the game has something. */
interface Known {
  has(id: string): boolean;
}
/** What's on the list for today and comes with the id of a simulation. */
const SCENE_ITEMS = ['scene', 'back', 'again', 'moment'];
/**
 * Simulations and drills that aren't in this version of the game. Nothing on the pages can deal with them, so they move to `aside`.
 * They aren't thrown away: if a later version has them again, they come back.
 */
export function setAside(s: Any, scenes: Known, drills: Known): number {
  let n = 0;
  const known: Record<string, Known> = { scenes, drills };
  for (const kind of ['scenes', 'drills']) {
    const away = ((s.aside ||= {})[kind] ||= {});
    for (const id of Object.keys(away))
      if (known[kind].has(id) && !s[kind][id]) {
        s[kind][id] = away[id];
        delete away[id];
      }
    for (const id of Object.keys(s[kind]))
      if (!known[kind].has(id)) {
        away[id] = s[kind][id];
        delete s[kind][id];
        n++;
      }
  }
  const real = (item: string) => {
    const [kind, id] = item.split(':');
    return SCENE_ITEMS.includes(kind) ? scenes.has(id) : kind === 'drill' ? drills.has(id) : true;
  };
  if (s.today && (!s.today.items.every(real) || !s.today.items.length)) {
    n++;
    s.today.items = s.today.items.filter(real);
    // Nothing real left on the list. The day makes itself a new one.
    if (!s.today.items.some((i: string) => /^(scene|back|again|moment|drill):/.test(i))) s.today = null;
  }
  s.back = s.back.filter((b: Any) => scenes.has(b.id));
  if (s.spot && !scenes.has(s.spot.id)) s.spot = null;
  for (const k of Object.keys(s.stars || {}))
    if (!real(k)) {
      (s.aside.stars ||= {})[k] = s.stars[k];
      delete s.stars[k];
    }
  for (const k of Object.keys(s.aside.stars || {}))
    if (real(k)) {
      s.stars[k] = s.aside.stars[k];
      delete s.aside.stars[k];
    }
  return n;
}

// ---------- two windows, one save ----------

/** Numbers that count something, and tables and lists full of those. What both windows added adds up, also when it's the same amount. */
const COUNTS = new Set(['xp', 'mins', 'n', 'plays', 'runs', 'bond', 'cnt', 'mv', 'came', 'cal']);
/** Numbers that say how far something got. The further one counts. With every other number (settings, for one) this window's counts. */
const FURTHEST = new Set(['best', 'day', 't', 'due', 'at', 'born', 'lvl', 'checked', 'fixed', 'way']);
/** Lists where one thing has one entry, and what tells them apart. Every other list just gets everybody's new entries. */
const ONE_EACH: Record<string, (x: Any) => string> = {
  log: x => x.d,
  back: x => x.id,
  plans: x => x.t + x.when,
  missions: x => x.t + x.text,
};
const text = (x: Any) => JSON.stringify(x);

/** Puts together what two windows did since `base`, the last save they both knew. */
export function merge(base: Any, mine: Any, theirs: Any): Any {
  return text(mine) === text(theirs) ? mine : both(base, mine, theirs, '', false);
}
function both(base: Any, mine: Any, theirs: Any, name: string, inCounts: boolean): Any {
  if (text(mine) === text(base)) return theirs;
  if (text(theirs) === text(base)) return mine;
  const counts = inCounts || COUNTS.has(name);
  if (Array.isArray(mine) && Array.isArray(theirs))
    return counts ? mine.map((x, i) => both(base?.[i], x, theirs[i], name, true)) : bothLists(base, mine, theirs, name);
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {},
      out: Any = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      // If one window took something out and the other one didn't touch it, it's gone. If the other one did something to it, it stays.
      if (!(k in mine)) {
        if (!(k in b) || text(theirs[k]) !== text(b[k])) out[k] = theirs[k];
      } else if (!(k in theirs)) {
        if (!(k in b) || text(mine[k]) !== text(b[k])) out[k] = mine[k];
      } else
        out[k] = name === 'skill' ? bothSkills(b[k], mine[k], theirs[k]) : both(b[k], mine[k], theirs[k], k, counts);
    }
    return out;
  }
  if (num(mine) && num(theirs)) {
    if (FURTHEST.has(name)) return Math.max(mine, theirs);
    if (counts) return theirs + mine - (num(base) ? base : 0);
  }
  return mine;
}
function bothLists(base: Any, mine: Any[], theirs: Any[], name: string): Any[] {
  const before = new Set((Array.isArray(base) ? base : []).map(text)),
    here = new Set(mine.map(text));
  const out = theirs.filter(x => !before.has(text(x)) || here.has(text(x))),
    there = new Set(out.map(text));
  for (const x of mine) if (!before.has(text(x)) && !there.has(text(x))) out.push(x);
  const who = ONE_EACH[name],
    one = who ? [...new Map(out.map(x => [who(x), x])).values()] : out;
  return one.every(x => num(x?.t)) ? one.sort((a, b) => a.t - b.t) : one;
}
/** One skill after both windows played something. What there was to get and what they got adds up, and the number comes from all of it (see score.ts). */
function bothSkills(base: Any, mine: Any, theirs: Any): Any {
  if (text(mine) === text(base)) return theirs;
  if (text(theirs) === text(base)) return mine;
  const out: Any = { ...theirs };
  for (const k of ['n', 'got', 'best', 'seen'])
    if (num(mine[k]) || num(theirs[k])) out[k] = Math.max(0, (theirs[k] || 0) + (mine[k] || 0) - (base?.[k] || 0));
  // Skills from drills only have a number. The window that played more knows it better.
  out.v =
    num(out.best) && num(out.got)
      ? out.best > 0
        ? Math.min(100, (out.got / out.best) * 100)
        : 0
      : (mine.n > theirs.n ? mine : theirs).v;
  return out;
}

// ---------- telling people what's in one ----------

export interface Sum {
  day: number;
  scenes: number;
  notes: number;
  drills: number;
  t: number;
  empty: boolean;
}

/** What's in a save, for the questions the game asks before it replaces one. */
export function sumUp(s: Any): Sum {
  const plays = Object.values(s.scenes || {}).flatMap((r: Any) => r?.plays || []) as Any[],
    hist = Object.values(s.drills || {}).flatMap((r: Any) => r?.hist || []) as Any[];
  const scenes = Object.keys(s.scenes || {}).length,
    notes = (s.journal || []).length,
    drills = Object.keys(s.drills || {}).length;
  const t = Math.max(0, s.at || 0, ...[...plays, ...hist, ...(s.journal || [])].map((x: Any) => (num(x?.t) ? x.t : 0)));
  const empty =
    !scenes &&
    !notes &&
    !drills &&
    (s.day || 1) <= 1 &&
    !Object.keys(s.done || {}).length &&
    !Object.keys(s.tests || {}).length;
  return { day: num(s.day) ? s.day : 1, scenes, notes, drills, t, empty };
}

// ---------- small copies ----------

const canZip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
const through = async (bytes: Uint8Array, by: any) =>
  new Uint8Array(await new Response(new Blob([bytes as any]).stream().pipeThrough(by)).arrayBuffer());

/** A save is mostly words that repeat, so it packs down to about an eighth. */
export async function pack(s: string): Promise<string> {
  if (!canZip()) return '0' + s;
  const z = await through(new TextEncoder().encode(s), new CompressionStream('gzip'));
  let b = '';
  for (let i = 0; i < z.length; i += 8192) b += String.fromCharCode(...z.subarray(i, i + 8192));
  return '1' + btoa(b);
}

export async function unpack(s: string): Promise<string | null> {
  if (s[0] === '0') return s.slice(1);
  try {
    const b = atob(s.slice(1)),
      z = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) z[i] = b.charCodeAt(i);
    return new TextDecoder().decode(await through(z, new DecompressionStream('gzip')));
  } catch {
    return null;
  }
}
