import { content } from './assets';
import { defaultPlayer, Player } from '../data/cast';
import { actOf } from '../data/program';
import { REGIONS } from '../data/regions';
import { AT, OWN, Style, STYLES } from '../data/parenting';
import { SLUG } from '../name';
import { merge, pack, readSave, repair as mend, salvage, setAside, Sum, sumUp, unpack } from './save';
export const HEART = ['notice', 'empathy', 'calm', 'candor', 'limits', 'repair', 'perspective', 'courage'] as const;
export const MIND = ['reasoning', 'memory', 'number', 'language', 'space', 'speed', 'focus', 'judgment'] as const;
export type Skill = (typeof HEART)[number] | (typeof MIND)[number];
export const SKILL: Record<string, { name: string; kind: 'heart' | 'mind'; what: string }> = {
  notice: { name: 'Noticing', kind: 'heart', what: 'picking up on what\u2019s going on with someone' }, empathy: { name: 'Empathy', kind: 'heart', what: 'making people feel like you get it' }, calm: { name: 'Staying calm', kind: 'heart', what: 'keeping steady when things heat up' }, candor: { name: 'Honesty', kind: 'heart', what: 'saying the true thing plainly' }, limits: { name: 'Setting limits', kind: 'heart', what: 'saying no without being mean about it' }, repair: { name: 'Making it right', kind: 'heart', what: 'owning up and fixing it' }, perspective: { name: 'Perspective', kind: 'heart', what: 'seeing it from their side' }, courage: { name: 'Courage', kind: 'heart', what: 'doing it even though it\u2019s scary' },
  reasoning: { name: 'Reasoning', kind: 'mind', what: 'finding the rule and using it' }, memory: { name: 'Working memory', kind: 'mind', what: 'holding things in your head while you use them' }, number: { name: 'Math', kind: 'mind', what: 'numbers, sizes and percentages' }, language: { name: 'Language', kind: 'mind', what: 'reading closely and knowing the words' }, space: { name: 'Spatial', kind: 'mind', what: 'turning things around in your head' }, speed: { name: 'Speed', kind: 'mind', what: 'being fast and still right' }, focus: { name: 'Focus', kind: 'mind', what: 'ignoring what doesn\u2019t matter' }, judgment: { name: 'Judgment', kind: 'mind', what: 'knowing how sure to be' },
};
export interface Pick { p: string; c: string; best: string; q: number; note: string; bestNote: string; typed?: string; /** Said out loud, at this many words a minute (1: too short to tell). */ pace?: number; moves?: string[]; flags?: { t: string; k: string; m: string }[]; mv: string; bmv: string; who?: string; ti?: number; /** A small picture of the moment, for the summary. Never saved. */ pic?: string; }
export interface Play { t: number; score: number; end: string; mode: number; bond: Record<string, number>; gut?: string; gutMove?: string; }
export interface DrillRec { lvl: number; best: number; plays: number; hist: { t: number; s: number; l: number }[]; }
export interface Plan { id: string; t: number; when: string; will: string; src: string; done: number; checked?: number; }
export interface Card { due: number; iv: number; ease: number; n: number; }
export interface Save {
  v: 1;
  born: number;
  player: Player & {
    /** No partner, or no kids: those simulations go to the back. Missing means yes. */ partner?: 'yes' | 'no';
    kids?: 'yes' | 'no';
  };
  seen: {
    intro?: boolean;
    adult?: boolean;
    open?: boolean;
    pins?: boolean;
    tips?: Record<string, boolean>;
    /** The last update the player was told about. See data/help.ts. */ news?: string;
  };
  set: {
    answer: 'both' | 'lines' | 'type';
    voice: boolean;
    vol: number;
    music: number;
    sfx: number;
    quality: 'auto' | 'low' | 'medium' | 'high';
    notes: 'quiet' | 'live' | 'end';
    /** How fast people talk. */ talk?: number;
    /** Write sounds on the screen, even when the voices are on. */ captions?: boolean;
    /** The microphone opens by itself when it's your turn (Mac app). */ aloud?: boolean;
    /** The practice model also reads what you type in simulations (Mac app). */ listen?: boolean;
    unlock: boolean;
    zoom: number;
    size: number;
    text: number;
    skip: string[];
    auto: boolean;
    motion: boolean;
    narr: boolean;
    /** One day of the program per real day, simulations that open up as you go, a test every 30 days. Off means everything is open, all the time. */ limits: boolean;
    /** The clock on some choices. */ clock: boolean;
    /** Color-coded areas. Off shows a plain brain with bright borders. */ colors: boolean;
    /** How far back the brain sits. 0 means nobody has zoomed yet. */ bzoom: number;
  };
  day: number;
  stamp: string;
  done: Record<number, { t: number; items: string[]; mins: number }>;
  today: { day: number; items: string[]; complete: string[] } | null;
  skill: Record<string, { v: number; n: number }>;
  scenes: Record<
    string,
    {
      plays: Play[];
      best: number;
      runs: number[];
      /** What the player did the last time, so people can bring it up. */ flags?: string[];
    }
  >;
  drills: Record<string, DrillRec>;
  cards: Record<string, Card>;
  back: { id: string; due: number; step: number; day?: number }[];
  plans: Plan[];
  missions: { t: number; text: string; src: string; done: boolean }[];
  pins: Record<string, number>;
  xp: number;
  days: string[];
  tests: Record<number, any>;
  gut: { t: number; s: string; g: string; m: string; q: number }[];
  bond: Record<string, number>;
  mem: Record<string, { t: number; s: string; e: string; b: number }[]>;
  journal: { t: number; q: string; a: string }[];
  mins: number;
  last?: string;
  log: { d: string; h: number | null; m: number | null }[];
  /** A simulation that was left halfway: every choice so far, so it can pick up on the same line. */ spot?: {
    id: string;
    mode: 0 | 1 | 2;
    from?: string;
    tape: any[];
    style?: Style;
    t: number;
    v?: number;
  } | null;
  /** How the player parents: what they said in the quiz, and what they do in the simulations. */ par: {
    quiz: Record<Style, number> | null;
    at: number;
    seen: { t: number; s: string; k: Style }[];
  };
  /** Repairs this save has already had. See oldMistakes(). */ fixed?: number;
  /** When it was last written. */ at?: number;
  /** What the player wants to work on: ids of topics. Days asks for it, the program uses it. */ focus: string[];
  /** Saved for later: 'scene:the-call' or 'drill:maths', and when. */ stars: Record<string, number>;
  /** What moved each skill lately: which one, how much, and what did it ('scene:the-call', 'drill:maths', 'test'). */ moved: Move[];
  /** Simulations and drills this version of the game doesn't have. Kept, in case they come back. */ aside?: {
    scenes?: any;
    drills?: any;
    stars?: any;
  };
  // The program (core/plan.ts). None of these are in older saves.
  /** What the player wants to work on, and who they live with. */ aims?: string[];
  home?: { partner: boolean; kids: boolean };
  /** The ninety days as they're planned: a list for each day, themes for each week. */ prog?: {
    sig: string;
    d: string[][];
    w: string[][];
    later: string[];
  };
  /** Days a week the player wants to play, each with the Monday it counts from. */ pace?: [string, number][];
  /** "Did a real conversation happen this week?" */ real?: {
    t: number;
    had: boolean;
    who?: string;
    how?: number;
    diff?: string;
  }[];
  /** What was typed in simulations lately, and how first answers went. */ said?: {
    t: number;
    s: string;
    w: string;
    q: number;
    p: string;
  }[];
  firsts?: { t: number; s: string; n: number; ok: number; typed: number }[];
  /** How often something came back as a new situation, and how often as the same one. */ came?: {
    other: number;
    same: number;
  };
  /** Questions, tips and other small things that were shown already, and when. */ shown?: Record<
    string,
    Record<string, number>
  >;
  /** The time of the daily reminder, like "19:30". */ remind?: string | null;
  /** A note that was started and not saved yet. */ draft?: string;
  /** How often the first baseline test was skipped. */ noTest?: number;
}
export interface Move {
  t: number;
  k: string;
  d: number;
  by: string;
}
/** The game used to be called Understudy, then Dry Run. The key stays, so nobody loses their progress. */
const KEY = 'understudy.save.1';
const fresh = (): Save => ({
  v: 1,
  born: Date.now(),
  player: { ...defaultPlayer },
  seen: { tips: {} },
  set: {
    answer: 'both',
    voice: true,
    vol: 0.9,
    music: 0.5,
    sfx: 0.7,
    quality: 'auto',
    notes: 'quiet',
    talk: 1,
    captions: false,
    unlock: false,
    zoom: 0.42,
    size: 1,
    text: 1,
    skip: [],
    auto: false,
    motion: true,
    narr: false,
    limits: false,
    clock: true,
    colors: true,
    bzoom: 0,
  },
  day: 1,
  stamp: '',
  done: {},
  today: null,
  skill: Object.fromEntries([...HEART, ...MIND].map(s => [s, { v: 40, n: 0 }])),
  scenes: {},
  drills: {},
  cards: {},
  back: [],
  plans: [],
  missions: [],
  pins: {},
  xp: 0,
  days: [],
  tests: {},
  gut: [],
  bond: {},
  mem: {},
  journal: [],
  mins: 0,
  log: [],
  par: { quiz: null, at: 0, seen: [] },
  fixed: 2,
  focus: [],
  stars: {},
  moved: [],
});
// ---------- keeping it safe ----------
// The save itself, and next to it: the last one that was all right, one for each of the last few days, whatever a loaded copy replaced, and a save the
// game couldn't read, exactly as it was found. Only "Erase it all" throws those away.
const LAST = KEY + '.last',
  LAST_DAY = KEY + '.last.day',
  DAYS = KEY + '.days',
  UNDO = KEY + '.undo',
  ODD = KEY + '.damaged',
  KEEP_DAYS = 5;

/** Every part of the game holds on to S itself, so what's inside gets swapped, and never S. */
export const S: Save = fresh();
/** What's in storage, word for word, as far as this window knows. If something else is there, another window was at it. */
let known: string | null = null;
/** S at the moment it matched what's in storage. If S looks different now, something happened in this window. */
let clean = JSON.stringify(S);
const changed = () => JSON.stringify(S) !== clean;

let isDrill: null | ((id: string) => boolean) = null;
const sortOut = () => {
  if (isDrill) setAside(S, new Set(content.scenes.map((s: any) => s.id)), { has: isDrill });
};
/** Once the simulations and drills are loaded: moves everything in the save that this version doesn't have out of the way. */
export function onlyReal(drill: (id: string) => boolean) {
  isDrill = drill;
  sortOut();
}
function become(o: Save) {
  for (const k of Object.keys(S)) delete (S as any)[k];
  Object.assign(S, o);
  oldMistakes();
  sortOut();
}
/** Fills in and repairs a save somebody already played. Old mistakes in it still have to be looked for, so it starts at `fixed: 0`. */
const whole = (o: any, spares: any[] = []) => mend(o, { ...fresh(), fixed: 0 }, spares);

/** Why nothing can be saved right now. The page shows a warning for as long as this is set. */
export let trouble: null | 'full' | 'blocked' = null;
/** What was wrong with the save this time, for the first page. */
export let found: null | { what: 'restored' | 'mended' | 'partly' | 'lost' | 'newer'; missing?: boolean; sum?: Sum } =
  null;
export const foundRead = () => {
  found = null;
};
/** There's a save here that this game can't read and can't keep a copy of. Until somebody decides what to do about it, nothing gets written over it. */
let handsOff = false;

const get = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const drop = (k: string) => {
  try {
    localStorage.removeItem(k);
  } catch {
    /* blocked, so there's nothing there either */
  }
};
const set = (k: string, v: string): boolean => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    return false;
  }
};
/** For what matters: when there's no room, the game's own older copies go first. */
function put(k: string, v: string): boolean {
  while (!set(k, v)) {
    const l = earlier();
    if (l.length) {
      l.pop();
      drop(DAYS);
      if (l.length) set(DAYS, JSON.stringify(l));
    } else if (get(UNDO) !== null) drop(UNDO);
    else if (get(LAST) !== null && k !== LAST) drop(LAST);
    else return false;
  }
  return true;
}

interface Earlier {
  day: string;
  z: string;
}
function earlier(): Earlier[] {
  try {
    const l = JSON.parse(get(DAYS) || '[]');
    return Array.isArray(l) ? l.filter(c => typeof c?.day === 'string' && typeof c?.z === 'string') : [];
  } catch {
    return [];
  }
}
/** Puts the last save of a day that's over on the shelf. */
async function shelve(text: string, day: string) {
  const z = await pack(text),
    l = [{ day, z }, ...earlier().filter(c => c.day !== day)]
      .sort((a, b) => (a.day < b.day ? 1 : -1))
      .slice(0, KEEP_DAYS);
  while (l.length && !set(DAYS, JSON.stringify(l))) l.pop();
}
export interface Copy {
  day: string;
  save: any;
  sum: Sum;
  /** The one that's written every time the game saves. */ last?: boolean;
  /** From the folder the Mac app keeps. */ file?: boolean;
}
/** Earlier versions of this save, newest first. */
export async function copies(): Promise<Copy[]> {
  const out: Copy[] = [],
    add = (day: string, text: string | null, more = {}) => {
      const r = readSave(text);
      if (r.save) out.push({ day, save: r.save, sum: sumUp(r.save), ...more });
    };
  add(get(LAST_DAY) || '', get(LAST), { last: true });
  for (const c of earlier()) add(c.day, await unpack(c.z));
  return out;
}

export async function load() {
  try {
    localStorage.getItem(KEY);
  } catch {
    trouble = 'blocked';
    return;
  }
  const raw = get(KEY),
    day = get(LAST_DAY),
    last = get(LAST);
  if (last && day && day !== dkey()) await shelve(last, day);
  if (raw === null && last === null) return; // somebody new
  known = raw;
  const r = readSave(raw),
    first = r.save ? whole(r.save) : null;
  if (first && !first.broken.length) {
    become(first.save);
    clean = JSON.stringify(S);
    return;
  }
  if (r.why === 'newer') {
    handsOff = true;
    found = { what: 'newer' };
    return;
  }

  // Something's wrong with it. Keep it the way it is, and get as much back as possible: from the newest copy that's all right, or from what can still be read.
  const older = await copies(),
    spares = older.map(c => c.save),
    kept = !raw?.trim() || set(ODD, raw);
  clean = '';
  if (r.save) {
    become(whole(r.save, spares).save);
    found = { what: 'mended', sum: sumUp(S) };
    return;
  }
  if (older.length) {
    become(whole(spares[0], spares.slice(1)).save);
    found = { what: 'restored', missing: !older[0].last, sum: older[0].sum };
    return;
  }
  handsOff = !kept;
  const part = raw ? salvage(raw) : null;
  if (part) {
    become(whole({ ...part, v: 1 }).save);
    found = { what: 'partly', sum: sumUp(S) };
  } else if (raw?.trim()) found = { what: 'lost' };
}

/** 1: until version 3.0.1 the pattern puzzles counted most right answers as wrong. Nothing they said about anybody is worth keeping, so it goes, and the Tests page offers that part again. */
function oldMistakes() {
  if ((S.fixed || 0) < 2) {
    S.set.notes = S.set.notes === 'live' ? 'quiet' : S.set.notes;
  } // 2: feedback became a quiet line, the big cards are still a setting
  if ((S.fixed || 0) < 1) {
    const q = S.skill.reasoning;
    if (S.drills.matrices) {
      delete S.drills.matrices;
      q.v = Math.max(40, q.v);
      q.n = Math.min(5, q.n);
    }
    const L = (S as any).quick;
    if (L) (S as any).quick = L.filter((x: any) => x.id !== 'matrices');
    for (const x of Object.values(S.tests) as any[])
      if (x?.parts && x.parts.matrices !== undefined) {
        delete x.parts.matrices;
        const M = ['series', 'spans', 'symbols', 'line'].map(k => x.parts[k]).filter(v => v !== undefined);
        if (M.length) x.mind = M.reduce((a, b) => a + b, 0) / M.length;
        x.redo = true;
        q.v = Math.max(40, q.v);
        q.n = Math.min(5, q.n);
      }
  }
  S.fixed = 2;
}

let timer: any;
export function save(now = false) {
  clearTimeout(timer);
  if (now) write();
  else timer = setTimeout(write, 250);
}
/** `mine`: this window decided something (erase, load a copy), so whatever another window did doesn't matter. */
function write(mine = false): boolean {
  if (handsOff && !mine) return false;
  if (!mine && !trouble && !changed()) return true; // nothing happened here, so there's nothing to say
  const there = get(KEY);
  if (!mine && there !== null && there !== known) join(there);
  S.at = Date.now();
  const text = JSON.stringify(S),
    ok = put(KEY, text);
  warn(ok ? null : blocked() ? 'blocked' : 'full');
  if (!ok) return false;
  known = clean = text;
  handsOff = false;
  wrote = true;
  keepGood(text);
  toFolder();
  return true;
}
let wrote = false;
const blocked = () => {
  try {
    return !localStorage.length && !set(KEY + '.try', '1');
  } catch {
    return true;
  } finally {
    drop(KEY + '.try');
  }
};
function warn(now: typeof trouble) {
  if (now === trouble) return;
  trouble = now;
  dispatchEvent(new Event('save-trouble'));
}
/** Writes the same thing a second time. If it's a new day, the last one of the day before goes on the shelf first. */
function keepGood(text: string) {
  const today = dkey(),
    day = get(LAST_DAY),
    last = get(LAST);
  if (last && day && day !== today) void shelve(last, day);
  if (set(LAST, text)) set(LAST_DAY, today);
  else {
    drop(LAST);
    drop(LAST_DAY);
  }
}

/** Another window saved something since this one last looked. Keep what both of them did. */
function join(there: string) {
  const r = readSave(there);
  if (!r.save) return;
  const theirs = whole(r.save).save;
  // Erased, or another copy loaded: that's a decision, and it goes for this window too.
  const both = changed() && theirs.born === S.born && clean;
  become(both ? merge(JSON.parse(clean), JSON.parse(JSON.stringify(S)), theirs) : theirs);
  known = there;
  clean = JSON.stringify(both ? theirs : S); // from here on, only what this window did after that is new
  dispatchEvent(new Event('save-changed'));
}
addEventListener('storage', e => {
  const there = e.key === KEY ? get(KEY) : null;
  if (there === null || there === known || handsOff) return;
  join(there);
  if (changed()) save();
});
addEventListener('pagehide', () => {
  save(true);
  toFolder(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save(true);
    toFolder(true);
  }
});
export const storageBroken = () => trouble === 'blocked';

// ---------- the Mac app keeps real files ----------
const folder = () => (window as any).webkit?.messageHandlers?.game;
export const hasFolder = () => !!folder();
let sent: string | null = null,
  sentAt = 0;
/** Sends today's copy to the app, which keeps one file for each day. Every few minutes, and whenever the window goes away. */
function toFolder(now = false) {
  if (!folder() || !wrote || !known || known === sent || (!now && Date.now() - sentAt < 180000)) return;
  try {
    folder().postMessage({ do: 'backup', day: dkey(), text: known });
    sent = known;
    sentAt = Date.now();
  } catch {
    /* an older app that doesn't know about this */
  }
}
/** Asks the app for its files. It answers by calling window.__backups with a list of { day, text }. */
export function folderCopies(): Promise<Copy[]> {
  if (!folder()) return Promise.resolve([]);
  return new Promise(res => {
    const done = (l: any) => {
      clearTimeout(late);
      delete (window as any).__backups;
      try {
        if (typeof l === 'string') l = JSON.parse(l);
      } catch {
        l = [];
      }
      const out: Copy[] = [];
      for (const c of Array.isArray(l) ? l : []) {
        const r = readSave(typeof c?.text === 'string' ? c.text : null);
        if (r.save) out.push({ day: String(c.day ?? ''), save: r.save, sum: sumUp(r.save), file: true });
      }
      res(out.sort((a, b) => (a.day < b.day ? 1 : -1)));
    };
    const late = setTimeout(() => done([]), 4000);
    (window as any).__backups = done;
    try {
      folder().postMessage({ do: 'backups' });
    } catch {
      done([]);
    }
  });
}

// ---------- copies by hand ----------
function download(text: string, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export function exportSave() {
  download(JSON.stringify(S), `${SLUG}-day-${S.day}.json`);
}
/** The save the game couldn't read, as a file, for somebody who wants to look at it themselves. */
export function exportDamaged() {
  const t = get(ODD);
  if (t) download(t, `${SLUG}-damaged.json`);
}
export const hasDamaged = () => get(ODD) !== null;

/** What's in a file. `why` is set when there's no save to get out of it, and then the rest isn't. `broken` lists the parts that are damaged. */
export interface Look {
  save?: any;
  sum?: Sum;
  broken: string[];
  why?: 'other' | 'newer' | 'damaged' | 'empty';
}
/** Looks at a file and says what's in it. Touches nothing. */
export function lookAt(text: string): Look {
  const r = readSave(text),
    o = r.save || (r.why === 'damaged' ? salvage(text) : null);
  if (!o) return { broken: [], why: r.why === 'nothing' ? 'other' : r.why! };
  const m = whole({ ...o, v: 1 }),
    sum = sumUp(m.save);
  if (sum.empty) return { broken: [], why: r.save ? 'empty' : 'damaged' };
  return { save: m.save, sum, broken: r.save ? m.broken : [...m.broken, 'the end of it'] };
}
let undone: string | null = null;
/** Puts another save in the place of this one. False means it didn't fit, and then everything is still the way it was. */
export async function replaceWith(o: any): Promise<boolean> {
  write();
  const before = JSON.stringify(S),
    last = get(LAST);
  become(whole(JSON.parse(JSON.stringify(o))).save);
  S.at = Date.now();
  // Straight in, without throwing any older copies away to make room for it.
  const text = JSON.stringify(S),
    fits = set(KEY, text) || (drop(LAST), set(KEY, text));
  if (!fits) {
    become(JSON.parse(before));
    if (last) set(LAST, last);
    return false;
  }
  known = clean = text;
  handsOff = false;
  found = null;
  wrote = true;
  warn(null);
  keepGood(text);
  undone = before;
  set(UNDO, JSON.stringify({ t: Date.now(), z: await pack(before) }));
  toFolder(true);
  return true;
}
/** What the last loaded copy replaced, for a week. */
export async function canUndo(): Promise<{ save: any; sum: Sum } | null> {
  let text = undone;
  if (!text)
    try {
      const u = JSON.parse(get(UNDO) || 'null');
      if (u && Date.now() - u.t < 7 * 864e5) text = await unpack(u.z);
      else if (u) drop(UNDO);
    } catch {
      drop(UNDO);
    }
  const r = readSave(text);
  return r.save && !sumUp(r.save).empty ? { save: r.save, sum: sumUp(r.save) } : null;
}
export async function undoLoad(): Promise<boolean> {
  const u = await canUndo();
  return u ? replaceWith(u.save) : false;
}
/** Everything, and all the copies in here too. Files in the Mac app's folder stay: those are the player's. */
export function reset() {
  become(fresh());
  for (const k of [LAST, LAST_DAY, DAYS, UNDO, ODD]) drop(k);
  undone = null;
  found = null;
  write(true);
}
/** A day ends at four in the morning, not at midnight. Somebody who plays until half past twelve is still having the same evening. */
const DAY_ENDS = 4;
export function dkey(when = new Date()): string {
  const d = new Date(when.getTime());
  d.setHours(d.getHours() - DAY_ENDS);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Four in the morning, n days from now. Changing the clocks doesn't move it. */
export function daysFromNow(n: number): number {
  const d = new Date();
  d.setHours(d.getHours() - DAY_ENDS);
  d.setDate(d.getDate() + Math.round(n));
  d.setHours(DAY_ENDS, 0, 0, 0);
  return d.getTime();
}
export const sceneBy = (id: string) => content.scenes.find((s: any) => s.id === id);
export const RANKS: [number, string, string][] = [[0, 'Version 0.1', 'You just got here.'], [350, 'Version 0.2', 'You\u2019re starting to catch things.'], [1000, 'Version 0.3', 'You stop yourself before you say it. Sometimes.'], [2200, 'Version 0.4', 'People are starting to notice.'], [4200, 'Version 0.6', 'The hard conversations aren\u2019t as hard anymore.'], [7000, 'Version 0.7', 'People come to you when something\u2019s wrong.'], [10500, 'Version 0.9', 'You barely have to think about it now.'], [15000, 'Version 1.0', 'This is just you now.']];
export const rank = (xp = S.xp) => { let i = 0; RANKS.forEach((r, k) => { if (xp >= r[0]) i = k; }); return { i, name: RANKS[i][1], line: RANKS[i][2], from: RANKS[i][0], to: RANKS[i + 1]?.[0] ?? RANKS[i][0], next: RANKS[i + 1]?.[1] }; };
export function touchDay() {
  const k = dkey();
  if (!S.days.includes(k)) S.days.push(k);
  const one = (x: number | null) => (x === null ? null : +x.toFixed(1));
  /* nothing to go on yet */ const e = { d: k, h: one(heartScore()), m: one(mindScore()) };
  const l = S.log[S.log.length - 1];
  if (l && l.d === k) Object.assign(l, e);
  else S.log.push(e);
}
export const TOPICS: { id: string; name: string; test: RegExp }[] = [{ id: 'suicide', name: 'Suicide', test: /suicid|better off without/i }, { id: 'death', name: 'Death and dying', test: /death|dying|died|dies|terminal|end.of.life|resuscitat|grief|funeral/i }, { id: 'preg', name: 'Pregnancy loss and new parents in crisis', test: /miscarr|pregnan|baby|postpartum|newborn/i }, { id: 'abuse', name: 'Abuse and harassment', test: /abus|harass|unwanted|violen|touching|coerc/i }, { id: 'sex', name: 'Sex and infidelity', test: /sex|affair|infidel|intima|porn/i }, { id: 'race', name: 'Racism and bigotry', test: /racis|bigot|slur|police stop|prejud|islamoph|homoph|transph/i }, { id: 'drink', name: 'Alcohol, drugs and gambling', test: /alcohol|drink|relaps|addict|drug|gambl|vap/i }];
export const topicsOf = (sc: any) => TOPICS.filter(t => t.test.test(sc.notes || '')).map(t => t.id);
export const hidden = (sc: any) => topicsOf(sc).some(t => S.set.skip.includes(t));
// ---------- saved for later, and what moved what ----------
/** `k` is 'scene:the-call' or 'drill:maths'. */
export const starred = (k: string) => !!S.stars[k];
export function star(k: string): boolean {
  if (S.stars[k]) delete S.stars[k];
  else S.stars[k] = Date.now();
  save();
  return !!S.stars[k];
}
/** Remembers what changed the skills, for the Progress page. */
export function noteMoves(by: string, changes: Record<string, number>) {
  for (const [k, d] of Object.entries(changes))
    if (Math.abs(d) >= 0.05) S.moved.push({ t: Date.now(), k, d: +d.toFixed(2), by });
  if (S.moved.length > 400) S.moved.splice(0, S.moved.length - 400);
}
const hasPartner = (sc: any) => sc.role === 'partner' || sc.cast.some((c: any) => c.id === 'remy'),
  hasKids = (sc: any) => sc.role === 'parent' || sc.cast.some((c: any) => c.id === 'dot' || c.id === 'cal');
/** About a partner or kids this player says they don't have. Still there, but at the back, as practice for later. The last day has everybody in it. */
export const forLater = (sc: any): boolean =>
  sc.id !== 'opening-night' &&
  !sc.playing &&
  ((S.player.partner === 'no' && hasPartner(sc)) || (S.player.kids === 'no' && hasKids(sc)));
/** Simple spaced repetition for words and cues. */
export function review(id: string, good: boolean, easy = false) { const c = (S.cards[id] ||= { due: 0, iv: 0, ease: 2.3, n: 0 }); c.n++; if (!good) { c.iv = 0; c.ease = Math.max(1.4, c.ease - 0.2); c.due = Date.now() + 10 * 6e4; } else { c.iv = c.iv === 0 ? (easy ? 4 : 1) : Math.min(120, c.iv * c.ease * (easy ? 1.25 : 1)); c.ease = Math.min(2.8, c.ease + (easy ? 0.08 : 0)); c.due = daysFromNow(c.iv); } }
export function gainXp(n: number) { const a = rank().i; S.xp += Math.round(n); const b = rank().i; if (b > a) dispatchEvent(new CustomEvent('rankup', { detail: rank() })); }
export const totals = () => ({ scenes: Object.keys(S.scenes).length, all: content.scenes.length, drills: Object.values(S.drills).reduce((a, d) => a + d.plays, 0), stages: REGIONS.filter(r => regionStats(r.id).done > 0).length });
// ---------- how you parent ----------
/** The mix right now: the quiz counts for as much as ten choices, and newer choices count more than old ones. Null until there is enough to go on. */
export function parenting(): { top: Style; mix: Record<Style, number>; at: [number, number]; n: number } | null {
  const w = { steady: 0, strict: 0, easy: 0, away: 0 } as Record<Style, number>, q = S.par.quiz, L = S.par.seen.slice(-60); if (!q && L.length < 6) return null;
  if (q) { const t = STYLES.reduce((a, k) => a + q[k], 0) || 1; for (const k of STYLES) w[k] += (10 * q[k]) / t; } L.forEach((x, i) => (w[x.k] += 0.35 + (0.65 * (i + 1)) / L.length));
  const t = STYLES.reduce((a, k) => a + w[k], 0), mix = Object.fromEntries(STYLES.map(k => [k, w[k] / t])) as Record<Style, number>; const top = STYLES.reduce((a, k) => (mix[k] > mix[a] ? k : a), STYLES[0]);
  return { top, mix, at: [STYLES.reduce((a, k) => a + mix[k] * AT[k][0], 0), STYLES.reduce((a, k) => a + mix[k] * AT[k][1], 0)], n: L.length };
}
/** Every baseline test taken so far, oldest first. */
export const testsTaken = (): { key: string; label: string; t: number; parts: Record<string, number>; mind: number; heart: number }[] => Object.entries(S.tests).filter(([, x]: any) => x && !x.skip && x.parts).map(([k, x]: any) => ({ key: k, label: +k <= 90 && +k > 0 ? 'Day ' + k : new Date(x.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), ...x })).sort((a, b) => a.t - b.t);
export const actName = () => { const a = actOf(S.day); return `Part ${a.n}: ${a.name}`; };
import { heartScore, mindScore } from './score';
import { regionStats } from './plan';
export * from './score';
export * from './plan';
