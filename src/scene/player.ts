import { $, add, clamp, clear, clock, h, hash, lerp, rng, say as announce, shuffle, wait } from '../core/dom'; import { nice } from '../core/dom'; export { nice };
import * as A from '../core/audio';
import { closest as nearest, flagText, readAnswer, worry } from '../core/reader';
import { firstTime, Time, timeIn, usualTime } from './clock';
import { Closeup } from './closeup';
import { Heard, listen, listening } from '../practice/listen';
import { rest, wake } from '../practice/model';
import { mac } from '../core/mac';
import { offScript, Spare, saysItAll } from './offscript';
import { pauseMenu } from './pausemenu';
import { Mic } from './mic';
import { parenting, Pick, S, save, sceneBy, SKILL } from '../core/state';
import * as plan from '../core/plan';
import { partnerLook, theyWords } from '../core/they';
import type { Style } from '../data/parenting';
import { bump, bumpMove } from '../data/pins';
import { NAMES } from '../data/cast';
import { region } from '../data/regions';
import { engine } from '../three/engine';
import { OUTSIDE, World } from '../three/world';
import { UNGRADED } from '../data/program';
import { calm, modal, helpLines, scale } from '../ui/shell';
import { content } from '../core/assets';
export interface Result { id: string; score: number; end: string; later: string; picks: Pick[]; gut?: string; gutMove?: string; gutQ?: number; skills: Record<string, { got: number; max: number }>; bond: Record<string, number>; mode: number; secs: number; looks: number; tape: Tape[]; /** What kind of parent each choice was, for the simulations about kids. */ styles: Style[]; style?: Style; /** What happened, for people to remember in other simulations. */ flags: string[]; /** Played from the top for the first time, not a replay or a rewind. */ first: boolean; /** How in sync you started out, because of how it went before. */ start: number; /** Just watching how it could have gone. */ watched?: boolean; }
/** What the player did at each decision, in order. Playing it back is how a rewind works. */
export type Tape = { k: 'choice'; i: number; typed?: string; moves?: string[] } | { k: 'look'; sel: number[] } | { k: 'hold'; ok: boolean } | { k: 'calc'; v: number } | { k: 'gut'; v: string | null } | { k: 'spare'; s: Spare; said: string; /** What the practice model had them say. */ line?: string; /** What the script had them say to exactly this. */ say?: Said[]; /** And what that makes true for later. */ set?: string[] };
/** One step of a reply: somebody says something, or the narrator does. */
type Said = { who?: string; mood?: string; text: string };
class Quit extends Error { }
/** How much help there is on this day of the program. */
const helpFor = (day: number): 'none' | 'big' | 'all' => plan.typeFirst(day);
const total = (s: any) => Object.values(s || {}).reduce((a: number, b: any) => a + b, 0) as number;
export function fill(t: string): string { const p = S.player, she = partnerLook(p) === 'she'; if ((p.pron as string) === 'they') t = theyWords(t); const M: Record<string, string> = { he: she ? 'she' : 'he', him: she ? 'her' : 'him', his: she ? 'her' : 'his', hisp: she ? 'hers' : 'his', himself: she ? 'herself' : 'himself', husband: she ? 'wife' : 'husband', parent: p.parent.toLowerCase(), Parent: p.parent, name: p.name || 'you' }; M.He = cap(M.he); M.Him = cap(M.him); M.His = cap(M.his); M.Himself = cap(M.himself); return t.replace(/\{(\w+)\}/g, (m, k) => M[k] ?? m); }
/** A number the way people type it: "$96,000", "96k", "96 thousand". If the answer is a round 96,000, plain "96" means the same thing. */
export function amount(text: string, answer: number): number {
  const t = text.toLowerCase().replace(/[,$\s]/g, ''), m = t.match(/-?\d*\.?\d+/); if (!m) return NaN;
  const x = parseFloat(m[0]) * (/\d(?:k|thousand|grand)/.test(t) ? 1000 : /\d(?:m|million)$/.test(t) ? 1e6 : 1);
  return answer >= 10000 && answer % 1000 === 0 && x * 1000 === answer ? answer : x;
}
/** Typographic quotes, for the screen only. Voices are looked up by the plain text. */
export const tell = (t: string) => nice(fill(t)); const quoted = (o: any) => (o.said ? '\u201c' + tell(o.text) + '\u201d' : tell(o.text));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1); /** Voices depend on who the player made: Remy and dates by pronoun, the player's double by build. Must match scripts/voice_lines.mjs. */
export const voiceKey = (who: string, text: string) => hash(who + (who === 'remy' || who === 'date' ? ':' + partnerLook(S.player) : who === 'avatar' ? ':' + (S.player.fem ? 'she' : 'he') : '') + '|' + text).toString(36);
export const castName = (sc: any, id: string) => { const c = sc.cast.find((x: any) => x.id === id); return fill(c?.as || NAMES[id] || cap(id)); };
let world: World | null = null; export const getWorld = () => (world ||= new World(S.player));
const AGAIN = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M15.500 7.500A6.500 6.500 0 1 0 16.500 11"/><path d="M16 3.500v4.300h-4.300"/></svg>', SKIP = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M3 4.500l7 5.500-7 5.500zM10.500 4.500l7 5.500-7 5.500z"/></svg>';
const ICON = { face: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="8" r="4.600"/><path d="M2.500 19c.8-4 3.700-5.600 7.500-5.600s6.700 1.600 7.500 5.600"/></svg>', room: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round" aria-hidden="true"><path d="M10 2l8 4.300v7.400L10 18l-8-4.300V6.300z"/><path d="M2 6.300l8 4.200 8-4.200M10 10.500V18"/></svg>' };
/** The parts are `protected`, not `private`, because "Practice your own" (src/practice/live.ts) is the same thing without a script. */
export class ScenePlayer {
  t = getWorld(); st = { flags: {} as Record<string, boolean>, bond: {} as Record<string, number> }; picks: Pick[] = []; skills: Result['skills'] = {}; dead = false; protected root!: HTMLElement; protected cap!: HTMLElement; protected pan!: HTMLElement; protected slip!: HTMLElement; protected ears!: HTMLElement; protected tags!: HTMLElement; protected next: (() => void) | null = null; protected gut?: string; protected gutMove?: string; protected gutQ?: number; protected later = ''; protected endT = ''; /** The photo or paper that's up close right now. */ protected near: Closeup | null = null; protected explicit: string | null = null; protected run_ = 0; protected lastWho = ''; protected looks = 0; /** A rewind: the answers before it have been given before. (Picking up where you left off doesn't count as one.) */ rewound = false; protected paused = false; protected rnd = rng(Date.now()); protected talkTo = 0; protected frame: (dt: number) => void; protected keyH: (e: KeyboardEvent) => void; protected bonds: { id: string; el: HTMLElement; t: number }[] = []; protected skipping = false; protected sync = 0.6; protected syncS = 0.6; protected wave!: HTMLCanvasElement; protected ph = 0; protected said = 0; tape: Tape[] = []; /** Fast-forwarding through a tape: no waiting, no sound, nothing drawn. */ protected ff = false; /** Called after every choice, so the game can remember where the player is. */ onMark?: () => void; protected styles: Style[] = []; /** Everything said so far, for "What's going on?". */ protected log: { who: string | null; text: string; me?: boolean }[] = []; protected cue: { who: string | null; text: string } | null = null; protected song = ''; staged = false; protected cx: HTMLInputElement | null = null; /** Jumping ahead to the next decision: lines go to the record, nobody waits. */ protected rush = false; protected start = 0.6; protected active = 0; protected spare: any = null; protected spared = 0; protected lastLine: { s: any; via: '' | 'phone' | 'door' } | null = null; /** Set when the player picks "Start over" from the pause menu. */ again = false; /** Only watching: the tape runs to its last choice, and that one plays out in front of you. */ watch = false; protected quiet: { t: string; q: number; word?: { t: string; m: string } } | null = null; protected drag: { x: number; y: number; m: number } | null = null; protected wh = (e: WheelEvent) => { if ((e.target as HTMLElement).closest('.modal,.eyes,.cues')) return; this.zoomTo(this.t.zoom + clamp(e.deltaY, -60, 60) * 0.0016); };
  /** Play one choice, after winding forward to it, and stop there. */ one = false;
  constructor(public sc: any, public mode: 0 | 1 | 2, public script: Tape[] = [], public style: Style | undefined = sc.role === 'parent' ? parenting()?.top : undefined) { this.frame = dt => this.tick(dt); this.keyH = e => this.key(e); }
  static flags(): Record<string, boolean> { const f: Record<string, boolean> = {}; for (const s of content.scenes) { const r = S.scenes[s.id], k = s.id.replace(/-/g, '_'); if (r) { f['did_' + k] = true; if (r.best >= 0.66) f['good_' + k] = true; if (r.best < 0.45) f['poor_' + k] = true; for (const x of (r as any).flags || []) f[k + ':' + x] = true; } } for (const id in S.bond) { if (S.bond[id] >= 1) f['close_' + id] = true; if (S.bond[id] <= -1) f['far_' + id] = true; } return f; }
  /** Put the place and the people where they start, before anything is switched on. */
  stage() { if (this.staged) return; this.staged = true; Closeup.ready(this.sc.id); const sc = this.sc; this.st.flags = ScenePlayer.flags(); if (this.style) this.st.flags['style_' + this.style] = true; for (const c of sc.cast) this.st.bond[c.id] = 0; /* how things are with whoever matters most here */ const near = sc.cast.map((c: any) => S.bond[c.id] || 0).sort((a: number, b: number) => Math.abs(b) - Math.abs(a))[0] || 0; this.start = this.sync = this.syncS = UNGRADED.has(sc.id) ? 0.6 : clamp(0.6 + near * 0.045, 0.42, 0.78); this.t.player = S.player; this.t.tint.set(region(sc.region).paint); const off = new Set<string>(), all = this.flat(), cut = all.findIndex((s: any) => s.k === 'set'), here = cut < 0 ? all : all.slice(0, cut); /* anybody who's only used in a later place isn't in this one */ for (const c of sc.cast) { const a = this.mention(c.id, here); if (a === 'enter' || (!a && this.mention(c.id, all))) off.add(c.id); } if (sc.set.name === 'car') for (const c of sc.cast) if (OUTSIDE.has(c.id) && this.flat().some((s: any) => s.k === 'pose' && s.who === c.id && s.id === 'enter')) off.add(c.id); this.t.me = sc.playing || null; this.t.calm = calm(); this.t.holding = sc.id; /* before the first room: some of them look a little different in one simulation */ this.t.load(sc.set, hash(sc.id) % 97, ['boss', 'colleague'].includes(sc.role)); this.wall(firstTime(here) || timeIn(sc.before || ''), sc.set.time); this.t.addCast(sc.cast, off, this.standers(this.flat())); this.preset(sc.beats[sc.order[0]]); this.t.holding = sc.id; this.t.sync = 1; this.t.zoom = S.set.zoom; this.t.lookReset(); }
  async play(host: HTMLElement): Promise<Result | null> {
    const sc = this.sc, t = this.t, R = region(sc.region), graded = !UNGRADED.has(sc.id); const fresh = !this.staged || engine.view !== t; this.stage();
    const zoom = (this.cx = h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(t.zoom * 100), 'aria-label': 'Camera distance', title: 'Camera distance', oninput: (e: any) => this.zoomTo(+e.target.value / 100, true), onkeydown: (e: Event) => e.stopPropagation() }) as HTMLInputElement);
    this.root = h('div.scene', { style: { '--rp': R.paint, '--rl': R.lite, '--rd': R.deep } }, h('div.scrim'), (this.tags = h('div.tags')), h('div.scenebar', h('div.sbl', h('button.quiet', { onclick: () => this.pause(), 'aria-label': 'Pause' }, 'Pause'), h('button.quiet.wgo', { onclick: () => this.recap(), title: 'What\u2019s going on? (R)' }, 'What\u2019s going on?'), h('button.quiet.skipb', { onclick: () => this.skipAhead(), title: 'Skip to the next choice (S)', 'aria-label': 'Skip to the next choice', html: SKIP }), h('div.scenename', nice(sc.title))), graded && S.set.notes !== 'end' ? h('div.sync', { title: 'How in sync you are with them. It moves after every choice.' }, h('span', 'In sync'), (this.wave = h('canvas', { width: 340, height: 56, 'aria-hidden': 'true' }) as HTMLCanvasElement)) : h('span'), h('div.sbr', h('button.quiet.vo', { onclick: () => { S.set.voice = !S.set.voice; A.volumes(); this.voLabel(); } }, ''), h('div.cam', h('button', { 'aria-label': 'Zoom in', title: 'Zoom in', onclick: () => this.zoomTo(this.t.zoom - 0.14), html: ICON.face }), zoom, h('button', { 'aria-label': 'Zoom out', title: 'Zoom out', onclick: () => this.zoomTo(this.t.zoom + 0.14), html: ICON.room })))), (this.slip = h('div.slipbox', { 'aria-live': 'polite' })), h('div.low', (this.ears = h('div.soundcap', { 'aria-hidden': 'true' })), (this.cap = h('div.cap')), (this.pan = h('div.pan')))) as HTMLElement; host.appendChild(this.root); if (mac.partner && S.set.listen && S.set.answer !== 'lines' && sc.id !== 'practice') { this.woke = true; wake(); } this.voLabel(); this.hands(); addEventListener('keydown', this.keyH);
    try {
      if (fresh) { t.preview(); t.scan(null); engine.show(t); void t.gather(calm() ? 1 : 900); } t.hush(false); engine.onFrame.push(this.frame); const v = A.loadVoice(sc.id); A.ambience(t.set!.amb, sc.set.weather, sc.set.time); this.song = A.openingMood(sc); A.music(this.song, sc.id); A.heat(this.warmth()); const ready = engine.r.compileAsync?.(t.scene, t.camera).catch(() => { }); await Promise.race([Promise.all([v, ready]), wait(2500)]); if (fresh && !this.script.length) await wait(calm() ? 60 : 700); if (this.dead) throw new Quit(); this.ff = !!this.script.length; if (!this.ff) await this.arriveIn();
      const abort = new Promise<never>((_, rej) => { this.onAbort = () => rej(new Quit()); }); await Promise.race([this.main(), abort]);
      this.cap.replaceChildren(); t.speak(null); A.stopVoice(); A.ui('fall'); await t.dissolve(calm() ? 160 : 1000); return this.result();
    } catch (e) { if (!(e instanceof Quit)) { console.error(e); } A.stopVoice(); /* if another page is up already, nobody would ever finish drawing this */ if (engine.view === t) await t.dissolve(calm() ? 1 : 420); return null; } finally { this.close(); }
  }
  /** The practice model is up because of this simulation. */ protected woke = false;
  /** The points turn into a place. */
  protected async arriveIn(mid = false) { A.ui('build'); this.root.classList.add('on'); await this.t.solidify(calm() || this.rush ? 180 : mid ? 900 : 1900); this.alive(); if (!mid) { this.camHint(); await this.idle(this.sc.playing ? 500 : 700); } }
  protected camHint() { const n = (S.seen.tips ||= {}) as any; if ((n.cam || 0) >= 2) return; n.cam = (n.cam || 0) + 1; save(); const el = h('div.camtip', 'Click or press space to skip ahead. Scroll to zoom. Drag to look around.'); this.root.appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, 5200); }
  protected zoomTo(z: number, slider = false) { this.t.setZoom(z); S.set.zoom = this.t.zoom; if (this.cx && !slider) this.cx.value = String(Math.round(this.t.zoom * 100)); save(); }
  /** Click moves things along, drag turns the camera, scroll or pinch zooms. */
  protected hands() { const r = this.root; const free = (e: Event) => !(e.target as HTMLElement).closest('button,input,textarea,.pan,.cam,.modal'); r.addEventListener('pointerdown', e => { if (free(e) && !e.button) this.drag = { x: e.clientX, y: e.clientY, m: 0 }; }); r.addEventListener('pointermove', e => { const d = this.drag; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.m += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY; if (d.m > 6) { this.t.look(dx, dy); r.style.cursor = 'grabbing'; } }); const up = (e: Event) => { const d = this.drag; this.drag = null; r.style.cursor = ''; if (d && d.m <= 6 && free(e)) this.advance(); }; r.addEventListener('pointerup', up); r.addEventListener('pointerleave', () => { this.drag = null; }); r.addEventListener('wheel', this.wh, { passive: true }); }
  protected async main() {
    const sc = this.sc; if (sc.playing && !this.ff) { const who = castName({ cast: [sc.playing] }, sc.playing.id), first = sc.beats[sc.order[0]].slice(0, 6).find((x: any) => x.k === 'nar')?.text || ''; /* most of them say it themselves, right away */ if (!(/\byou(\u2019|')re\b/i.test(first) && fill(first).includes(who))) { this.caption(null, `In this one, you\u2019re ${who}.`, true, true); await this.hold(2400); } }
    let b: string | null = sc.order[0]; let guard = 0; while (b && guard++ < 60) { this.explicit = null; this.beat = b; const r = await this.steps(sc.beats[b]); if (r === 'end') break; if (r) { b = r; continue; } b = sc.order[sc.order.indexOf(b) + 1] || null; }
  }
  /** Next decision on the tape, if we are still winding forward. When the tape runs out, this is the moment to come back to. */
  protected push(x: Tape) { this.tape.push(x); if (!this.ff && !this.watch) this.onMark?.(); }
  protected async taped<K extends Tape['k']>(k: K): Promise<Extract<Tape, { k: K }> | null> { if (!this.ff) return null; const x = this.script.shift(); if (x && x.k === k) { this.tape.push(x); if (this.watch && !this.script.some(y => y.k === 'choice' || y.k === 'hold') && (k === 'choice' || k === 'hold')) await this.land(); return x as any; } this.script = []; await this.land(); return null; }
  protected async land() { this.ff = false; const t = this.t; t.places(); t.scan(null); t.swarm.u.uT.value = 1; t.sync = clamp(0.25 + 0.85 * this.sync); this.syncS = this.sync; t.shot('wide', null, { cut: true }); A.music(this.song); A.heat(this.warmth()); await this.arriveIn(true); if (this.cue) this.caption(this.cue.who, this.cue.text, !this.cue.who); }
  /** Somebody you only hear, out of somebody else's phone. */
  protected onSpeaker = new Set<string>();
  /** The microphone at the current question, and how fast the last answer was spoken (0: it was typed). */
  protected mic: Mic | null = null; protected pace = 0;
  protected close() { if (this.woke) rest(); this.dead = true; this.mic?.stop(); this.t.holding = ''; removeEventListener('keydown', this.keyH); engine.onFrame = engine.onFrame.filter(f => f !== this.frame); this.t.speak(null); this.t.lookReset(); this.t.hush(false); this.root.remove(); A.ambience(null); }
  protected pre = new WeakSet<any>();
  /** Take up opening positions before anybody is watching. */
  protected preset(list: any[]) {
    const later = new Set<string>(); for (const s of list) { if (['say', 'nar', 'gut', 'choice', 'look', 'hold', 'calc', 'go', 'end', 'later', 'set'].includes(s.k)) break; if (s.k === 'car') { this.t.drive(s.on, true); continue; } if (s.k !== 'pose' || (s.if && !this.test(s.if))) continue; if (this.t.isOff(s.who) || later.has(s.who) || ['enter', 'call', 'texts', 'unseen', 'speaker', 'exit', 'cartwheel', 'cartwheelfail', 'jump', 'wave', 'clap', 'laugh', 'nod', 'shakehead', 'flinch', 'slam', 'shrug', 'hug', 'pace'].includes(s.id)) { later.add(s.who); continue; } this.t.pose(s.who, s.id); this.pre.add(s); } this.t.places();
  }
  protected flat(): any[] { return this.sc.order.flatMap((b: string) => this.sc.beats[b]); }
  /** How does the script first use this person? 'enter' means they start somewhere else. */
  protected mention(id: string, steps: any[]): 'enter' | 'other' | null { for (const s of steps) { if (s.if && !this.test(s.if)) continue; /* only what's true right now: a line that isn't going to happen doesn't put anybody in the room */ if (s.k === 'pose' && s.who === id && !s.id.endsWith('shades')) return s.id === 'enter' || s.id === 'call' || s.id === 'texts' || s.id === 'unseen' || s.id === 'speaker' ? 'enter' : 'other'; if (s.k === 'say' && s.who === id) return 'other'; if (s.k === 'cam' && s.who === id) return 'other'; if (s.opts || s.held || s.right) { const inner = [...(s.opts || []).flatMap((o: any) => (o.if && !this.test(o.if) ? [] : o.steps || [])), ...['held', 'left', 'right', 'wrong'].flatMap(k => s[k]?.steps || [])]; const r = this.mention(id, inner); if (r) return r; } } return null; }
  /** Anyone the script first uses on their feet stays on their feet, even at a table. */
  protected standers(steps: any[]): Set<string> { const seen = new Set<string>(), up = new Set<string>(); const go = (l: any[]) => { for (const s of l) if (s.k === 'pose' && !seen.has(s.who) && (!s.if || this.test(s.if))) { seen.add(s.who); if (['stand', 'enter', 'pace', 'kneel', 'lie', 'hips', 'cartwheel', 'jump', 'closer', 'back', 'turnaway'].includes(s.id)) up.add(s.who); } }; go(steps); return up; }
  /** What they typed, for every flag it set. Nothing in here means they picked the option as it's written. */ protected words: Record<string, string> = {};
  protected test(cond: any[]) { return cond.every(c => { const r = c.has ? !!this.st.flags[c.v] && (this.words[c.v] ?? c.has).includes(c.has) : c.op ? (v => (c.op === '>=' ? v >= c.n : c.op === '<=' ? v <= c.n : c.op === '>' ? v > c.n : c.op === '<' ? v < c.n : v === c.n))(this.st.bond[c.v] || 0) : !!this.st.flags[c.v]; return c.neg ? !r : r; }); }
  protected apply(o: any, quietly = false) { for (const b in o.bond || {}) { this.st.bond[b] = (this.st.bond[b] || 0) + o.bond[b]; if (o.bond[b] && !quietly) this.bondTag(b, o.bond[b]); } (o.set || []).forEach((f: string) => (this.st.flags[f] = true)); (o.unset || []).forEach((f: string) => delete this.st.flags[f]); }
  protected alive() { if (this.dead) throw new Quit(); }
  protected at: { l: any[]; i: number }[] = []; protected beat = '';
  /** What happens from here until the player has to do something, as far as anybody can tell right now. */
  protected ahead(): any[] {
    const out: any[] = []; const take = (l: any[]): string | null => { for (const s of l) { if (s.if && !this.test(s.if)) continue; if (s.k === 'go') return s.to; if (s.k === 'set' || s.k === 'end') return '.'; out.push(s); if (['choice', 'gut', 'look', 'hold', 'calc'].includes(s.k)) return '.'; } return null; };
    let to: string | null = null; for (let k = this.at.length - 1; k >= 0 && !to; k--) to = take(this.at[k].l.slice(this.at[k].i + 1)); const after = (b: string) => this.sc.order[this.sc.order.indexOf(b) + 1] || null; let b = to || after(this.beat); for (let n = 0; b && b !== '.' && n < 4; n++) { to = take(this.sc.beats[b]); b = to || after(b); } return out;
  }
  protected async steps(list: any[]): Promise<string | 'end' | null> { const here = { l: list, i: 0 }; this.at.push(here); try { return await this.walk(list, here); } finally { this.at.pop(); } }
  protected async walk(list: any[], here: { i: number }): Promise<string | 'end' | null> {
    for (let i = 0; i < list.length; i++) {
      here.i = i; this.alive(); const s = list[i]; if (s.if && !this.test(s.if)) continue;
      switch (s.k) {
        case 'say': await this.line(s); break; case 'nar': await this.narrate(s.text); break; case 'go': return s.to; case 'end': this.endT = tell(s.title); return 'end';
        case 'remember': this.st.flags[s.id] = true; break; case 'spare': this.spare = s; this.spared = 0; break; case 'show': this.t.show(s.id, s.at, s.who, s.says); if (!this.ff) await this.idle(350); break; case 'hide': this.t.hide(s.id); break; case 'door': this.t.door(s.how); if (this.ff) break; if (s.how !== 'open') this.hear(s.how === 'slam' ? 'slam' : 'door'); await this.idle(s.how === 'slam' ? 700 : 300); break;
        case 'later': this.later = tell(s.text); if (this.ff) break; this.t.hush(true); this.t.shot('wide', null, { dur: 3.2 }); this.caption(null, this.later, true, true); await this.hold(1800 + this.later.length * 52, true); this.t.hush(false); break;
        case 'cam': if (this.ff) { this.explicit = s.who || s.shot; break; } this.t.shot(s.shot, s.who || (s.shot === 'close' || s.shot === 'push' ? this.t.onstage[0] : null)); this.explicit = s.who || s.shot; await this.idle(260); break;
        case 'pose': { if (this.pre.has(s) || (this.t.isOff(s.who) && s.id === 'exit' && !this.t.isUnseen(s.who))) break; if (s.id === 'speaker') this.onSpeaker.add(s.who); else if (['enter', 'exit', 'call', 'unseen'].includes(s.id)) this.onSpeaker.delete(s.who); if (s.slam) this.t.leave(s.who, true); else this.t.pose(s.who, s.id === 'speaker' ? 'unseen' : s.id); if (this.ff) { this.t.places(); break; } if (s.id === 'call' || s.id === 'texts') { this.t.shot(this.t.onstage.length > 1 ? 'two' : 'close', s.who); await this.idle(350); } else if (s.id === 'enter') { if (this.t.onstage.length > 1 || this.t.shotKind !== 'wide') this.t.shot('wide'); await this.arrive(s.who); } else if (s.id.startsWith('cartwheel') || s.id === 'jump') { if (s.id !== 'jump') { this.t.shot('wide', null, {}); await this.idle(s.id === 'cartwheel' ? 1700 : 1900); } } else if (s.id === 'exit') await this.idle(700); else await this.idle(130); break; }
        case 'sfx': if (this.ff) break; this.hear(s.id); await this.idle(['doorbell', 'thunder', 'knock', 'slam', 'glass', 'phone', 'siren', 'brakes', 'buzz'].includes(s.id) ? 650 : 200); break; case 'music': this.song = s.id; if (!this.ff) A.music(s.id); break; case 'light': this.t.light(s.id); await this.idle(300); break; case 'car': if (!this.pre.has(s)) { this.t.drive(s.on); A.ambience(s.on ? 'car' : 'street', this.t.weather); } break; case 'weather': this.t.light(this.t.time, s.id); A.ambience(this.t.set!.amb, s.id, this.t.time); break; case 'wait': await this.idle(Math.min(4, s.s) * 1000); break;
        case 'set': { this.cap.replaceChildren(); if (!this.ff) { A.ui('fall'); await this.t.dissolve(calm() || this.rush ? 120 : 520, 0.4); this.alive(); } const next = this.ahead(), to = list.findIndex((x, k) => k > i && x.k === 'set'), rest = list.slice(i + 1, to < 0 ? undefined : to); /* who's here: anyone who does something in the rest of this part, before it moves somewhere else, or before the player's next decision */ const keep = this.sc.cast.filter((c: any) => c.id !== 'baby').map((c: any) => c.id).filter((id: string) => (this.mention(id, rest) || this.mention(id, next)) === 'other'); this.t.load({ name: s.name, time: s.time, weather: s.weather, prop: s.name === this.sc.set.name ? this.sc.set.prop : undefined }, hash(this.sc.id) % 97, ['boss', 'colleague'].includes(this.sc.role)); this.wall(firstTime(rest), s.time); this.t.addCast(this.sc.cast, new Set(this.sc.cast.map((c: any) => c.id).filter((id: string) => !keep.includes(id))), this.standers(rest.concat(next))); this.preset(rest); this.slip.replaceChildren(); this.bonds.forEach(b => b.el.remove()); this.bonds = []; this.t.shot('wide', null, { cut: true }); this.explicit = null; if (this.ff) break; A.ambience(this.t.set!.amb, s.weather, s.time); this.t.scan(null); void engine.r.compileAsync?.(this.t.scene, this.t.camera); await this.arriveIn(true); break; }
        case 'gut': await this.gutMoment(s); break; case 'choice': { const r = await this.choice(s); if (r || (this.one && !this.ff)) return r || 'end'; break; } case 'look': await this.look(s); break; case 'hold': { const r = await this.holdMoment(s); if (r) return r; break; } case 'calc': { const r = await this.calc(s); if (r) return r; break; }
      }
    } return null;
  }
  // ---------- lines ----------
  protected camFor(who: string) { const t = this.t; if (who === 'you') return; const n = t.onstage.length; if (t.name === 'car' ? t.subject !== who : t.shotKind !== 'close' && !t.clear(who)) { this.run_ = 0; this.explicit = null; t.shot('close', who); return; } if (this.explicit === who || (this.explicit && this.explicit !== who && ['two', 'wide'].includes(t.shotKind) && this.run_ < 2)) { this.run_++; if (this.run_ < 5) return; } if (t.subject === who && t.shotKind !== 'wide') { this.run_++; if (this.run_ > 4 && n > 1) { t.shot('two'); this.run_ = 0; } else if (this.run_ > 6) { t.shot('push', who); this.run_ = 0; } return; } this.run_ = 0; this.explicit = null; t.shot(n > 1 && this.rnd() < 0.3 ? 'two' : this.rnd() < 0.14 ? 'over' : 'close', who); if (t.shotKind !== 'close' && !t.clear(who)) t.shot('close', who); }
  /** Not in the room, so they'd have to walk in to say anything. */
  protected gone(id: string) { return this.t.isOff(id) && !this.t.isUnseen(id) && !(this.t.name === 'car' && OUTSIDE.has(id)); }
  protected async line(s: any) {
    const text = fill(s.text); const you = s.who === 'you'; this.cue = { who: you ? 'You' : castName(this.sc, s.who), text }; if (this.ff) { this.note_(this.cue.who, text); if (!you) { if (this.gone(s.who)) { this.t.enter(s.who); this.t.places(); } this.t.mood(s.who, s.mood); } return; } const unseen = !you && this.t.isUnseen(s.who); if (!you) { if (this.gone(s.who)) { this.t.enter(s.who); this.t.shot('wide'); await this.arrive(s.who); } this.t.mood(s.who, s.mood); if (!unseen) this.camFor(s.who); else if (this.t.shotKind !== 'wide') this.t.shot('wide'); this.t.talkTo(s.who, s.to || null); if (this.lastWho !== s.who) await this.idle(150); } this.lastWho = s.who; const onCall = !you && this.t.isCall(s.who) && !this.t.isText(s.who), speaker = unseen && this.onSpeaker.has(s.who), from = speaker ? ', on speaker' : you || !this.t.isCall(s.who) ? '' : !onCall ? ', by text' : this.sc.id === 'the-voicemail' && s.who === 'dad' ? ', on the voicemail' : ', on the phone', far = unseen ? ', out of sight' : '', via: '' | 'phone' | 'door' = onCall || speaker ? 'phone' : unseen ? 'door' : ''; this.caption(you ? 'You' : castName(this.sc, s.who) + (from || far), text, false); if (!you) this.lastLine = { s, via }; if (this.rush) return; this.t.speak(you ? null : s.who, you); let v: Awaited<ReturnType<typeof A.speak>> = null; if (!you) v = await A.speak(this.sc.id, voiceKey(s.who, text), via); this.alive(); if (v) { this.talkTo = 0; for (;;) { const how: string = await Promise.race([v.done, this.click().then(() => 'click')]); this.alive(); if (how === 'end') await Promise.race([wait(280), this.click()]); if (how !== 'cut' || !this.paused) break; while (this.paused) { await wait(80); this.alive(); } this.t.speak(s.who); const again = await A.speak(this.sc.id, voiceKey(s.who, text), via); this.alive(); if (!again) break; v = again; } A.stopVoice(); if (!S.set.auto || this.skipping) { /* flows on */ } else await this.click(); } else { const d = 420 + text.length * 34; this.talkTo = performance.now() + d; await this.hold(Math.max(1500, (700 + text.length * 58) * S.set.text)); } this.t.speak(null); this.skipping = false;
  }
  /** Plays a sound. For anybody who can't hear it, or has the voices off, it's also written on the screen for a moment. */
  protected hear(id: string) { A.sfx(id); const say = A.CAPTION[id]; if (!say || (S.set.voice && !S.set.captions)) return; const el = h('p', say); this.ears.replaceChildren(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3400); }
  /** The clock on the wall. */ protected wall(at: Time | null, time = 'day') { const [hour, minute] = at || usualTime(time); (this.t as any).setClock?.(hour, minute); }
  protected async narrate(text: string) { const t = fill(text), at = timeIn(t); if (at) this.wall(at); this.cue = { who: null, text: t }; if (this.ff) { this.note_(null, t); return; } this.t.speak(null); this.lastWho = ''; this.caption(null, t, true); await this.hold(Math.max(1700, (800 + t.length * 54) * S.set.text)); }
  protected caption(who: string | null, text: string, nar = false, big = false) { this.note_(who, text); const el = h('div', { class: 'line' + (nar ? ' nar' : '') + (big ? ' big' : '') + (who === 'You' ? ' me' : '') }, who ? h('div.who', who, who !== 'You' && S.set.voice && A.hasVoice(this.sc.id) ? h('button.again', { title: 'Hear it again (A)', 'aria-label': 'Hear it again', onclick: () => void this.sayAgain(), html: AGAIN }) : null) : null, h('p', nice(text)), h('span.more', { 'aria-hidden': 'true' })); this.cap.replaceChildren(el); announce((who ? who + ': ' : '') + text); }
  /** Add a line to the record. A rewind goes through here too, so the record is complete afterwards. */
  /** Their own words, small, and under them how that sounds in the story. Everybody reacts to the second one, now and later, so it has to be on the screen. */
  protected retell(typed: string, line: string, said: boolean) {
    const last = this.log[this.log.length - 1]; if (last?.me && last.text === typed) this.log.pop(); this.note_(said ? 'You' : null, line);
    this.cap.replaceChildren(h('div', { class: 'line retold' + (said ? ' me' : ' nar') }, h('div.who', 'You'), h('p.typed', '\u201c' + typed + '\u201d'), h('p', nice(line)), h('span.more', { 'aria-hidden': 'true' }))); announce((said ? 'You: ' : '') + line);
  }
  /** They picked this one from "Which one's closest?" and know what it says. */ protected straight = false;
  protected note_(who: string | null, text: string) { const l = this.log[this.log.length - 1]; if (!l || l.text !== text || l.who !== who) this.log.push({ who, text, me: who === 'You' }); }
  /** Straight to the next decision (or the end). Everything on the way goes into the record. */
  protected skipAhead() { if (this.paused || this.pan.childElementCount) return; this.rush = true; this.skipping = true; A.stopVoice(); const n = this.next; this.next = null; n?.(); }
  /** The last thing somebody said, once more. */
  protected async sayAgain() { const l = this.lastLine; if (!l || this.paused || A.speaking() || !S.set.voice) return; this.t.speak(l.s.who); const v = await A.speak(this.sc.id, voiceKey(l.s.who, fill(l.s.text)), l.via); if (v) await v.done; if (!A.speaking()) this.t.speak(null); }
  /** A decision is on the screen: stop jumping ahead, read it out for people who can't see it, and put the keyboard next to it. */
  protected open(label: string, choices: string[] = []) { this.rush = false; this.skipping = false; this.root.classList.add('deciding'); this.pan.setAttribute('role', 'group'); this.pan.setAttribute('aria-label', label); this.pan.tabIndex = -1; if (!(document.activeElement as HTMLElement)?.closest?.('.pan input')) this.pan.focus({ preventScroll: true }); announce([label, ...choices.map((c, i) => `${i + 1}: ${c}`)].join('. ')); }
  protected click(): Promise<void> { return new Promise(r => (this.next = r)); } protected advance() { if (this.paused) return; const n = this.next; this.next = null; if (n) { this.skipping = true; n(); } }
  /** Wait for a reading pause, or for a click if the player prefers that. */
  protected async hold(ms: number, force = false) { if (this.ff || this.rush) { this.alive(); return; } const c = this.click(); if (S.set.auto || force) { if (force && !S.set.auto) await Promise.race([c, wait(ms)]); else await c; } else await Promise.race([c, this.pwait(ms)]); this.next = null; this.alive(); }
  protected async pwait(ms: number) { if (this.ff || this.rush) return; let left = ms, t = performance.now(); while (left > 0) { await wait(Math.min(50, left)); if (this.dead) return; const n = performance.now(), d = Math.min(n - t, 400) / clock.k; t = n; if (!this.paused && !document.hidden) left -= Math.max(1, d); } }
  protected async idle(ms: number) { if (this.skipping) ms *= 0.45; await this.pwait(ms); this.alive(); }
  protected async arrive(id: string) { if (this.ff) { this.t.places(); return; } const p = this.t.cast.get(id); for (let i = 0; i < 14 && p?.walking; i++) await this.idle(120); }
  // ---------- gut ----------
  protected async gutMoment(s: any) { const tp = await this.taped('gut'); if (tp) { this.gut = tp.v ? tell(tp.v) : undefined; return; } this.t.hush(true); this.t.speak(null); A.sfx('heartbeat'); const opts = shuffle(s.opts as string[], this.rnd); /* the clock follows the setting, and stops while the game is paused */ const timed = S.set.clock || this.mode === 2; this.rush = false; const got = await new Promise<string | null>(res => { let done = false; const end = (x: string | null) => { if (!done) { done = true; run?.stop(); res(x); } }; const run = timed ? this.clock(6, () => end(null)) : null; clear(this.pan); add(this.pan, [h('div.gut', h('p.ask', 'First instinct?'), h('div.gutrow', opts.map((o, i) => h('button.gutbtn', { onclick: () => end(o), 'data-k': i + 1 }, tell(o)))), timed ? h('div.fuse', h('i', { style: { animationDuration: '6s' } })) : null)]); this.open('First instinct?' + (timed ? ' You have six seconds.' : ''), opts.map(o => tell(o))); }); this.root.classList.remove('deciding'); this.alive(); this.push({ k: 'gut', v: got }); this.gut = got ? tell(got) : undefined; clear(this.pan); if (got) A.ui('tick'); }
  // ---------- choice ----------
  /** The options that make sense right now. Some only exist if something else happened first. */
  protected visible(s: any): any[] { return s.opts.filter((o: any) => !o.if || this.test(o.if)); }
  /** A clock that stops while the game is paused. */
  protected clock(secs: number, done: () => void) { let left = secs * 1000, t = performance.now(); const iv = setInterval(() => { const n = performance.now(); if (!this.paused && !this.thinking && !document.hidden) left -= n - t; t = n; if (left <= 0) { clearInterval(iv); done(); } }, 80); return { stop: () => clearInterval(iv), left: () => Math.max(0, left / 1000) }; }
  protected async choice(s: any): Promise<string | 'end' | null> {
    this.spared = 0; while (this.ff && this.script[0]?.k === 'spare') this.replaySpare(this.script.shift() as any);
    const tp = await this.taped('choice'), all = this.visible(s); if (tp && s.opts[tp.i]) { if (this.watch && !this.ff) { this.caption(null, 'This time: ' + quoted(s.opts[tp.i]), true, true); await this.hold(2600); } return this.settle(s, all, s.opts[tp.i], tp.typed, tp.moves); }
    const opts = shuffle(all, this.rnd), t = this.t; this.to = this.toWhom(all); t.speak(null); if (t.onstage.length === 1 && t.shotKind === 'wide') t.shot('close', t.onstage[0]); const best = opts.reduce((b, o) => (total(o.score) > total(b.score) ? o : b), opts[0]);
    const canType = S.set.answer !== 'lines' || this.mode > 0, typeFirst = this.mode > 0 || S.set.answer === 'type' || (S.set.answer === 'both' && (s.typed || this.helpFades(s))); const secs = this.mode === 2 ? Math.max(24, (s.timer || 0) * 2.5) : s.timer && S.set.clock ? s.timer * 1.55 : 0; if (secs) t.hush(true);
    /* back here because the game got their words wrong: the words are still in the box, and the options are open */ const back = this.ff ? '' : this.redone; if (back) this.redone = ''; this.guess = false;
    /* what people say here to things that aren't an option, as long as they're still in the room */ const replies: { say: Said[]; ways: string[]; set?: string[] }[] = (s.back || []).filter((b: any) => b.say.every((q: Said) => !q.who || !this.gone(q.who))), /* nobody gives the same answer twice: the second time it asks which option comes closest */ told = new Set<number>(); let show = !typeFirst || !!back, last = back, o: any = null, typed: string | undefined, moves: string[] | undefined, late = false, cut = () => { }; const fuse = secs ? this.clock(secs, () => { late = true; cut(); }) : null;
    try {
      while (!o) {
        const r = await new Promise<{ o?: any; text?: string; show?: boolean }>(res => { cut = () => res({ o: opts.find(x => x.silent) || opts[0] }); if (late) return cut(); this.ask(s, opts, show, canType, fuse?.left() ?? 0, res, last); }); this.pick_ = null; this.alive();
        if (r.show) { show = true; if (this.mode) this.peeked++; A.ui('page'); continue; } if (r.o) { o = r.o; break; }
        const said = r.text!; if (worry(said) && best.move !== 'ask') await helpLines('988', 'If any part of that was about you, and not the story, there are people who\u2019ll pick up right now.');
        const rd = await readAnswer(said, opts.map(x => ({ text: tell(x.text), alts: (x.alts || []).map(tell), more: (x.more || []).map(tell), move: x.move, said: !!x.said, silent: !!x.silent })), tell(s.prompt), this.lastLine ? tell(this.lastLine.s.text) : '', replies.map(b => b.ways.map(tell))); this.alive(); bump('typed'); if (rd.reply >= 0 && !told.has(rd.reply) && !(rd.conf < 0.9 && listening())) { told.add(rd.reply); await this.answerThat(replies[rd.reply], said); last = ''; continue; } const odd = offScript(said, rd, replies.length > 0), heard = listening() && !(rd.go && rd.conf >= 0.9) ? await this.takeIn(said, opts, s, replies.map(b => b.ways.map(tell))) : null; if (heard?.told !== undefined && !told.has(heard.told)) { told.add(heard.told); await this.answerThat(replies[heard.told], said, true); last = ''; continue; } if (heard?.n) { o = opts[heard.n - 1]; typed = said; moves = rd.moves; this.guess = heard.sure < 0.95; break; } if (heard?.reply && await this.sayBack(heard.reply, said, odd)) { last = ''; if (this.spared > 3) show = true; continue; } /* the model couldn't tell either: then it's better to ask, unless it's plainly nothing, nonsense or an insult */ if (odd && (!heard?.near || ['rude', 'huh', 'quiet'].includes(odd)) && await this.offScriptLine(odd, said)) { last = ''; continue; } let k = 0; const near = heard?.near?.map(i => opts[i - 1]) || rd.probs.map((p, i) => [p, i]).sort((x, y) => y[0] - x[0]).slice(0, 3).map(x => opts[x[1]]);
        // When it isn't sure what they meant, it asks. The other person should never answer something the player didn't say.
        if (!rd.go || (heard && !heard.n)) { k = await new Promise<number>(res => { cut = () => res(0); if (late) return cut(); this.closest(said, near, rd.likely >= 0 && !told.has(rd.likely), res); }); this.pick_ = null; this.alive(); } if (k === -2) { /* none of these three: then it's probably one of the things people have an answer for */ if (rd.likely >= 0 && !told.has(rd.likely)) { told.add(rd.likely); await this.answerThat(replies[rd.likely], said); last = ''; } else if (!await this.offScriptLine(odd || 'off', said)) last = said; continue; } if (k < 0) { show = true; last = said; continue; } o = near[k]; typed = said; moves = rd.moves; this.straight = !rd.go || !!heard; /* it went ahead on its own, and it may be wrong */ this.guess = rd.go && !heard && rd.conf < 0.9;
      }
    } finally { fuse?.stop(); }
    clear(this.pan); this.root.classList.remove('deciding'); t.hush(false); A.ui('tick'); this.push({ k: 'choice', i: s.opts.indexOf(o), typed, moves }); if (typed && (this.guess || !saysItAll(typed, tell(o.text)))) this.oops(typed); return this.settle(s, all, o, typed, moves);
  }
  /** In the second month the big moments ask for your own words first, in the third all of them do. */
  /** What the player typed at the question they're coming back to. */
  redone = ''; /** Set when they say the game got them wrong: where to go back to, and what they'd typed. */ redo: { tape: Tape[]; said: string } | null = null; protected guess = false;
  /** While the other person reacts: one click takes it back if that isn't what the player meant. */
  protected oops(said: string) {
    const at = this.tape.length - 1, el = h('button.oops', { title: 'Go back and say it differently (Z)', onclick: () => { this.redo = { tape: this.tape.slice(0, at), said }; this.abort(); } }, 'That\u2019s not what I meant') as HTMLElement;
    this.root.querySelectorAll('.oops').forEach(x => x.remove()); /* right above the text: it never covers a word, and nothing moves when it goes away */ this.cap.parentElement!.prepend(el); const iv = setInterval(() => { if (this.dead || this.root.classList.contains('deciding')) { clearInterval(iv); el.remove(); } }, 150); setTimeout(() => { clearInterval(iv); el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 12000);
  }
  protected helpFades(s: any) { const how = helpFor(S.day); return how === 'all' || (how === 'big' && plan.isBig(s, this.sc)); }
  /** Can somebody answer something that isn't one of the options? Twice per decision at most, and only if they're in the room. */
  protected get canSpare() { return !!this.spare && this.spared < 2 && !this.gone(this.spare.who) && (!this.to || this.to === this.spare.who); }
  /** Who the player is talking to at this question. Only that person can answer something that isn't in the script. */
  protected to: string | null = null;
  /** Whoever reacts first to most of the answers. If nobody says anything, whoever spoke last. */
  protected toWhom(opts: any[]): string | null {
    const n: Record<string, number> = {};
    for (const o of opts) { const s = (o.steps || []).find((x: any) => x.k === 'say' && x.who !== 'you' && (!x.if || this.test(x.if))); if (s) n[s.who] = (n[s.who] || 0) + 1; }
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || this.lastLine?.s.who || null;
  }
  /** They answer what the player really typed, even though the story has no branch for it. Then the question is still there. */
  protected async offScriptLine(kind: Spare, said: string): Promise<boolean> {
    if (!this.canSpare || !this.spare.lines[kind]) return false; const { who, lines } = this.spare, l = lines[kind];
    clear(this.pan); this.root.classList.remove('deciding'); this.spared++; this.push({ k: 'spare', s: kind, said }); this.caption('You', said); await this.hold(Math.max(1000, 500 + said.length * 32));
    if (kind === 'rude') this.st.bond[who] = (this.st.bond[who] || 0) - 1; await this.line({ who, mood: l.mood, text: l.text }); if (kind === 'rude') { this.bondTag(who, -1); this.tune(Math.max(0, this.sync - 0.3)); } return true;
  }
  /** The script has something for exactly what they typed, even though it isn't one of the options. Then the question is still there. */
  protected async answerThat({ say, set }: { say: Said[]; set?: string[] }, said: string, shown = false) {
    clear(this.pan); this.root.classList.remove('deciding'); this.push({ k: 'spare', s: 'off', said, say, set }); for (const f of set || []) this.st.flags[f] = true; if (!shown) { this.caption('You', said); await this.hold(Math.max(1000, 500 + said.length * 32)); }
    for (const q of say) { if (q.who) await this.line({ who: q.who, mood: q.mood, text: q.text }); else await this.narrate(q.text); }
  }
  /** The practice model is reading what they typed. No clock runs meanwhile. */ protected thinking = false; /** Those words have been on the screen already. */ protected taken = '';
  /** Whoever the player is talking to, if they're still here. */
  protected get facing() { return this.to && this.to !== 'you' && !this.gone(this.to) ? this.to : null; }
  /** "Really listen": the practice model reads what they typed. Meanwhile the other person looks like they're thinking about it. */
  protected async takeIn(said: string, opts: any[], s: any, replies: string[][]): Promise<Heard | null> {
    const who = this.facing, name = who && castName(this.sc, who), last = this.lastLine?.s;
    const log = this.log.slice(-8).map((l, i, L) => ({ who: l.who, text: l.text, mood: i === L.length - 1 && last && l.who === name ? last.mood : undefined }));
    clear(this.pan); this.root.classList.remove('deciding'); this.thinking = true; this.caption('You', said); await this.pwait(700);
    if (who) this.t.mood(who, 'thoughtful');
    this.cap.replaceChildren(h('div.line', name ? h('div.who', name) : null, h('p.thinking', { 'aria-label': name ? `${name} is thinking` : 'One moment' }, h('i'), h('i'), h('i'))));
    const got = await listen({ before: tell(this.sc.before || ''), log, who: name, prompt: tell(s.prompt), opts: opts.map(o => ({ text: tell(o.text), said: !!o.said })), replies: replies.map(L => nearest(said, L, 3).ways) }, said);
    this.thinking = false; this.taken = got?.n ? said : ''; this.cap.replaceChildren(); this.alive(); return got;
  }
  /** They answer in their own words. Where it's about somebody's life, only lines a person wrote are good enough. */
  protected async sayBack({ line: text, mood }: { line: string; mood: string }, said: string, odd: Spare | null): Promise<boolean> {
    if (this.sc.help || this.spared > 4) return false;
    const who = this.facing; if (!who) return false; this.spared++; this.push({ k: 'spare', s: odd || 'off', said, line: text });
    if (odd === 'rude') this.st.bond[who] = (this.st.bond[who] || 0) - 1;
    await this.line({ who, mood, text });
    if (odd === 'rude') { this.bondTag(who, -1); this.tune(Math.max(0, this.sync - 0.3)); }
    return true;
  }
  protected replaySpare(x: { k: 'spare'; s: Spare; said: string; line?: string; say?: Said[]; set?: string[] }) { this.tape.push(x); if (x.say) { for (const f of x.set || []) this.st.flags[f] = true; this.note_('You', x.said); for (const q of x.say) { this.note_(q.who ? castName(this.sc, q.who) : null, fill(q.text)); if (q.who && !this.gone(q.who)) this.t.mood(q.who, q.mood!); } return; } if (x.line) { this.note_('You', x.said); this.note_(this.spare ? castName(this.sc, this.spare.who) : null, x.line); return; } if (!this.spare) return; const { who, lines } = this.spare; this.note_('You', x.said); if (x.s === 'rude') this.st.bond[who] = (this.st.bond[who] || 0) - 1; if (lines[x.s]) { this.cue = { who: castName(this.sc, who), text: fill(lines[x.s].text) }; this.note_(this.cue.who, this.cue.text); } }
  protected ask(s: any, opts: any[], show: boolean, canType: boolean, left: number, res: (x: { o?: any; text?: string; show?: boolean }) => void, last = '') {
    clear(this.pan); this.mic?.stop(); this.mic = null; const pass = res; res = x => { this.mic?.stop(); pass(x); }; const inp = canType ? (h('input', { type: 'text', value: last, maxlength: 220, autocomplete: 'off', spellcheck: true, placeholder: show ? 'Or type your own' : 'Type what you\u2019d say or do', 'aria-label': 'Your own words' }) as HTMLInputElement) : null; const send = () => { const v = inp!.value.trim(); if (v.length > 1) { this.pace = this.mic?.spoken === inp!.value ? this.mic!.pace || 1 : 0; res({ text: v }); } else inp!.focus(); }; const mic = (this.mic = inp && Mic.here ? new Mic(inp, this.sc.cast.map((c: any) => castName(this.sc, c.id)).concat(S.player.name || []), send) : null); this.pick_ = i => { if (show && i < opts.length) res({ o: opts[i] }); };
    add(this.pan, [h('div.choice', h('p.ask', tell(s.prompt)), left ? h('div.fuse', h('i', { style: { animationDuration: Math.max(0.1, left) + 's' } })) : null, show ? h('div.cues', opts.map((o, i) => h('button', { class: 'cue' + (o.said ? '' : ' act'), onclick: () => res({ o }) }, h('b', String(i + 1)), h('span', quoted(o))))) : null, inp ? h('form.own', { onsubmit: (e: Event) => { e.preventDefault(); send(); } }, inp, mic?.button, h('button.say', { type: 'submit' }, 'Say it')) : null, mic?.note, !show ? h('button.peek', { onclick: () => res({ show: true }) }, this.mode ? 'I\u2019m stuck. Show me some options.' : 'Show me some options') : null)]);
    this.open(tell(s.prompt) + (show ? '' : ' Type your answer.') + (left ? ' There is a clock.' : ''), show ? opts.map(quoted) : []);
    if (mic && S.set.aloud && !last) mic.start(); if (inp && (!show || last)) setTimeout(() => { inp.focus(); inp.setSelectionRange(last.length, last.length); }, 60); inp?.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  }
  /** "Which of these is closest?" The best guess comes first and Enter takes it, so it only costs one more key. */
  protected closest(said: string, L: any[], more: boolean, res: (i: number) => void) {
    clear(this.pan); this.pick_ = i => { if (i < L.length) res(i); }; add(this.pan, [h('div.choice', h('p.mine', '\u201c' + said + '\u201d'), h('p.ask', 'Which one\u2019s closest to what you mean?'), h('div.cues.near', L.map((o, i) => h('button', { class: 'cue' + (o.said ? '' : ' act'), onclick: () => res(i) }, h('b', String(i + 1)), h('span', quoted(o))))), h('div.ways.mid', more || this.canSpare ? h('button.peek', { onclick: () => res(-2) }, 'Say it anyway') : null, h('button.peek', { onclick: () => res(-1) }, 'Let me try again')))]); this.open('Which one\u2019s closest to what you mean?', L.map(quoted)); setTimeout(() => (this.pan.querySelector('.near .cue') as any)?.focus({ preventScroll: true }), 260);
  }
  /** What a choice does, once it has been made: scores, relationships, their reaction, the note. */
  protected async settle(s: any, all: any[], o: any, typed?: string, moves?: string[]): Promise<string | 'end' | null> {
    const best = all.reduce((b, x) => (total(x.score) > total(b.score) ? x : b), all[0]); const fl = typed ? flagText(typed) : undefined; let q = total(best.score) ? Math.min(1, total(o.score) / total(best.score)) : 1; const bad = fl?.filter(f => f.k === 'bad').length || 0; if (bad && q > 0.5) q = Math.max(0.45, q - 0.2 * bad); /* right move, wrong wording */ if (!this.ff) bumpMove(o.move);
    for (const k of new Set([...Object.keys(o.score || {}), ...Object.keys(best.score || {})])) { const m = Math.max(...all.map(x => x.score?.[k] || 0)); if (!m) continue; const r = (this.skills[k] ||= { got: 0, max: 0 }); r.got += o.score?.[k] || 0; r.max += m; }
    if (o.style && !this.ff && this.sc.role === 'parent' && !this.sc.playing) this.styles.push(o.style);
    if (this.gut && !this.gutMove) { this.gutMove = o.move; this.gutQ = q; } this.picks.push({ p: tell(s.prompt), c: quoted(o), best: quoted(best), q, note: tell(o.note || ''), bestNote: tell(best.note || ''), typed, pace: typed ? this.pace || undefined : undefined, moves, flags: fl, mv: o.move, bmv: best.move, ti: this.tape.length - 1 }); this.said = 1;
    const line = tell(o.text), retell = !!typed && !saysItAll(typed, line), straight = this.straight; this.straight = false; if (typed && typed === this.taken) this.taken = ''; else if (retell && straight) { /* they've just picked it from a list */ } else if (typed || o.said) { this.caption('You', typed || line); await this.hold(Math.max(1000, 500 + (typed || line).length * 32)); } else { this.caption(null, line, true); await this.hold(900); } if (retell) { this.retell(typed!, line, !!o.said); await this.hold(Math.max(1500, 700 + line.length * 36)); } for (const f of o.set || []) if (typed && !retell) this.words[f] = typed.toLowerCase(); else delete this.words[f]; this.apply(o, true); this.t.hangUp(); const pick = this.picks[this.picks.length - 1]; const r = await this.steps(o.steps || []); this.after(o.bond, q, pick); if (o.note) await this.feedback(o.note, q, fl?.find(f => f.k === 'bad')); return r;
  }
  /** For the music: how it's going, -1 to 1. You start out a little above the middle. */
  protected warmth() { return clamp((this.sync - 0.55) * 2.3, -1, 1); }
  /** After every decision the two signals move closer together or further apart, and the room with them. */
  protected tune(q: number) { if (UNGRADED.has(this.sc.id)) return; this.sync = lerp(this.sync, q, 0.45); if (!this.ff) A.heat(this.warmth()); this.t.sync = clamp(0.25 + 0.85 * this.sync); if (q >= 0.85 && !this.ff) this.t.ring(); }
  protected drawSync(dt: number) { const c = this.wave; if (!c) return; this.syncS = lerp(this.syncS, this.sync, 1 - Math.exp(-dt * 1.8)); this.said = Math.max(0, this.said - dt * 0.7); this.ph += dt; const x = c.getContext('2d')!, W = c.width, H = c.height, k = this.syncS, lv = A.speaking() ? A.level() : 0; x.clearRect(0, 0, W, H); x.lineWidth = 3.4; x.lineCap = 'round'; const wave = (col: string, amp: number, off: number, f: number, j: number) => { x.strokeStyle = col; x.beginPath(); for (let i = 0; i <= 85; i++) { const u = i / 85, env = Math.sin(u * Math.PI); const y = H / 2 + env * amp * Math.sin(u * 15 * f - this.ph * 4.2 + off) + env * j * Math.sin(u * 61 + this.ph * 9); i ? x.lineTo(u * W, y) : x.moveTo(0, y); } x.stroke(); }; const gap = 1 - k; x.globalAlpha = 0.95; wave('#9fe2ff', 11 + lv * 14, gap * 2.9, 1 + gap * 0.42, gap * 5); wave('#ffe08a', 11 + this.said * 9, 0, 1, 0); }
  /** They've reacted. Now, and not before: what it did to how things are between you. */
  protected after(bond: Record<string, number> | undefined, q: number, pick?: Pick) { if (!this.ff && pick) pick.pic = this.t.snapshot(480, 270) || undefined; for (const b in bond || {}) if (bond![b]) this.bondTag(b, bond![b]); this.tune(q); }
  /** How that went: a quiet line you can open, the big card, or nothing until the end. It's a setting. */
  protected async feedback(t: string, q: number, word?: { t: string; m: string }) { if (this.ff || this.watch || S.set.notes === 'end') return; if (S.set.notes === 'live') return this.note(t, q, word); this.nudge(t, q, word); }
  protected verdict(q: number) { const un = UNGRADED.has(this.sc.id); return { cls: un ? 'mid un' : q >= 0.85 ? 'hi' : q >= 0.5 ? 'mid' : 'lo', say: un ? 'What happened' : q >= 0.85 ? 'That worked' : q >= 0.5 ? 'Sort of' : 'That didn\u2019t work' }; }
  protected nudge(t: string, q: number, word?: { t: string; m: string }) {
    this.quiet = { t, q, word }; const v = this.verdict(q), el = h('button', { class: 'nudge ' + v.cls, onclick: () => void this.why(), title: 'Why? (W)' }, h('span.sl', v.say), h('span', 'Why?')); this.root.querySelectorAll('.nudge').forEach(x => x.remove()); this.root.appendChild(el); announce(v.say); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 9000);
  }
  /** Why it went the way it did. The simulation waits while this is open. */
  protected async why() { const w = this.quiet; if (!w || this.paused) return; this.stop(true); const v = this.verdict(w.q); await modal((done: (x: string) => void) => [h('h2', { class: 'why2 ' + v.cls }, v.say), h('p', tell(w.t)), w.word ? h('p.word1', 'The wording cost you a little. ', h('b', '\u201c' + w.word.t + '\u201d'), ' ', w.word.m) : null, h('div.col', h('button.btn', { onclick: () => done('go') }, 'Go on'))], 'go'); this.stop(false); }
  protected pick_: ((i: number) => void) | null = null; protected peeked = 0;
  /** What that did, right after it happened. Time stops for it, so nobody has to read one thing while hearing another. */
  protected async note(t: string, q: number, word?: { t: string; m: string }) {
    if (this.ff || this.rush) return; const v = this.verdict(q); this.t.speak(null); this.t.hush(true); A.ui('page'); this.cap.replaceChildren(); this.root.classList.add('frozen');
    const el = h('div', { class: 'slip ' + v.cls }, h('span.sl', v.say), h('p', tell(t)), word ? h('p.word1', 'The wording cost you a little. ', h('b', '\u201c' + word.t + '\u201d'), ' ', word.m) : null, h('span.goon', 'Click or press space to go on')); this.slip.replaceChildren(el);
    try { await this.hold(Math.max(3000, (1500 + (t.length + (word ? word.m.length + 40 : 0)) * 56) * S.set.text)); } finally { this.root.classList.remove('frozen'); this.t.hush(false); el.classList.add('out'); setTimeout(() => el.remove(), 260); } this.skipping = false;
  }
  protected bondTag(id: string, d: number) { if (this.ff) return; const n = castName(this.sc, id); if (this.sc.id === 'three-twelve') return; const w = d >= 3 ? `${n} will remember that` : d > 0 ? `${n} trusts you a little more` : d <= -3 ? `${n} will remember that` : `${n} trusts you a little less`; const el = h('div', { class: 'btag ' + (d > 0 ? 'up' : 'dn') }, h('i', { 'aria-hidden': 'true' }), w); this.tags.appendChild(el); this.bonds.push({ id, el, t: 0 }); }
  // ---------- look, hold, calc ----------
  protected async look(s: any) {
    const tp = await this.taped('look');
    this.t.speak(null);
    if (!tp) this.t.shot('wide');
    const opts = tp ? (s.opts as any[]) : shuffle(s.opts as any[], this.rnd), n = s.pick || 2;
    const sel = new Set<number>(tp?.sel || []);
    // When it's about something flat (a photo, a bill, a screen), they get to see it up close
    const near = (this.near = tp || !Closeup.has(this.sc.id) ? null : new Closeup(this.sc.id, opts.map(o => o.text), this.root, this.pan, i => this.pick_?.(i)));
    if (!tp) {
      await new Promise<void>(res => {
        clear(this.pan);
        const go = h('button.btn.sm', { disabled: true, onclick: () => res() }, tell(s.go || 'That\u2019s what I noticed'));
        const cards = opts.map((o, i) =>
          h('button.eye', {
            'aria-pressed': 'false',
            onpointerenter: () => near?.over(i),
            onpointerleave: () => near?.over(-1),
            onfocus: () => near?.over(i),
            onblur: () => near?.over(-1),
            onclick: (e: any) => {
              const el = e.currentTarget;
              if (sel.has(i)) sel.delete(i);
              else if (sel.size < n) sel.add(i);
              el.setAttribute('aria-pressed', String(sel.has(i)));
              (go as any).disabled = sel.size === 0;
              A.ui('tick');
              near?.mark(sel);
              this.pan.querySelector('.left')!.textContent = `${n - sel.size} left`;
            }
          }, tell(o.text))
        );
        this.pick_ = i => (cards[i] as any)?.click();
        add(this.pan, [h('div.choice', h('p.ask', tell(s.prompt), h('span.left', `${n} left`)), h('div.eyes', cards), go)]);
        this.open(tell(s.prompt) + ` Pick ${n}.`, opts.map(o => tell(o.text)));
      });
    }
    this.root.classList.remove('deciding');
    this.alive();
    this.pick_ = null;
    if (!tp) this.push({ k: 'look', sel: [...sel].map(i => s.opts.indexOf(opts[i])) });
    const keys = opts.filter(o => o.key).length, hit = opts.filter((o, i) => o.key && sel.has(i)).length;
    if (!tp) bump('look', hit);
    this.looks += hit;
    opts.forEach((o, i) => { if (sel.has(i)) this.apply(o); });
    const r = (this.skills.notice ||= { got: 0, max: 0 });
    r.got += hit * 1.5;
    r.max += Math.min(n, keys) * 1.5;
    const q = hit / Math.min(n, keys), some = (f: (o: any, i: number) => boolean, w: 'text' | 'note') => opts.filter(f).map(o => tell(o[w])).join(' ');
    this.picks.push({
      p: tell(s.prompt), c: some((_, i) => sel.has(i), 'text'), best: opts.filter(o => o.key).slice(0, n).map(o => tell(o.text)).join(' '), q,
      note: some((_, i) => sel.has(i), 'note'), bestNote: some(o => o.key, 'note'), mv: 'look', bmv: 'look', ti: this.tape.length - 1
    });
    this.tune(q);
    if (tp) return;
    near?.reveal(new Set(opts.flatMap((o, i) => (o.key ? [i] : []))), sel);
    await new Promise<void>(res => {
      clear(this.pan);
      const told = opts.map((o, i) =>
        h('div', { class: 'eye told' + (o.key ? ' key' : '') + (sel.has(i) ? ' mine' : ''), onpointerenter: () => near?.over(i), onpointerleave: () => near?.over(-1) },
          h('b', tell(o.text)), sel.has(i) || o.key ? h('p', tell(o.note)) : null)
      );
      add(this.pan, [h('div.choice', h('div.eyes.told', told), h('button.btn.sm', { onclick: () => res() }, 'Go on'))]);
      this.next = res;
    });
    this.next = null;
    near?.shut();
    this.near = null;
    clear(this.pan);
    this.alive();
  }
  protected async holdMoment(s: any): Promise<string | null> { const tp = await this.taped('hold'); this.t.speak(null); if (!tp) { this.t.hush(true); A.music((this.song = 'tender')); } const secs = s.secs; const ok = tp ? tp.ok : await new Promise<boolean>(res => { let down = false, p = 0, done = false, wt = 0; const ring = h('div.holdring', { role: 'button', tabindex: 0, 'aria-label': 'Press and hold' }); const lab = h('p.hint', 'Press and hold, or hold the space bar.'); const fin = (x: boolean) => { if (done) return; done = true; clearInterval(iv); removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); removeEventListener('pointerup', up); res(x); }; const dn = (e?: Event) => { e?.preventDefault(); if (down) return; down = true; wt = 0; ring.classList.add('on'); lab.textContent = s.say ? 'Keep holding.' : 'Stay.'; A.sfx('heartbeat'); }; const up = () => { if (!down) return; down = false; ring.classList.remove('on'); if (p > secs - 0.35) fin(true); else lab.textContent = 'Hold it down until the ring is full.'; }; const kd = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) dn(); } }; const ku = (e: KeyboardEvent) => { if (e.code === 'Space') { e.stopPropagation(); up(); } }; ring.addEventListener('pointerdown', dn); ring.addEventListener('contextmenu', (e: Event) => e.preventDefault()); addEventListener('pointerup', up); addEventListener('keydown', kd, true); addEventListener('keyup', ku, true); const iv = setInterval(() => { if (this.dead) return fin(false); if (this.paused) return; if (down) { p += 0.05; ring.style.setProperty('--p', String(clamp(p / secs))); if (p >= secs) fin(true); } else { p = Math.max(0, p - 0.08); ring.style.setProperty('--p', String(clamp(p / secs))); wt += 0.05; if (wt > 14) fin(!s.say); } }, 50); clear(this.pan); add(this.pan, [h('div.choice.center', h('p.ask', tell(s.prompt)), ring, lab, h('button.peek', { onclick: () => fin(false) }, tell(s.say?.[2] || 'Say something instead')))]); this.open(tell(s.prompt) + ' Press and hold, or hold the space bar.'); }); this.root.classList.remove('deciding'); this.alive(); clear(this.pan); this.t.hush(false); if (!tp) this.push({ k: 'hold', ok }); const o = ok ? s.held : s.left; if (ok && !tp) bump('hold'); this.apply(o, true); const best = s.held.score || {}; for (const k in best) { const r = (this.skills[k] ||= { got: 0, max: 0 }); r.got += Math.min(best[k], (o.score || {})[k] || 0); r.max += best[k]; } const q = ok ? 1 : 0.35; this.picks.push({ p: tell(s.prompt), c: tell(ok ? s.say?.[0] || 'You stayed and didn\u2019t say anything.' : s.say?.[1] || 'You said something to fill the silence.'), best: tell(s.say?.[0] || 'Stay, and don\u2019t say anything.'), q, note: tell(o.note || ''), bestNote: tell(s.held.note || ''), mv: ok ? 'stay' : 'deflect', bmv: 'stay', ti: this.tape.length - 1 }); const pick = this.picks[this.picks.length - 1]; const r = await this.steps(o.steps || []); this.after(o.bond, q, pick); if (o.note) await this.feedback(o.note, q); return r; }
  protected async calc(s: any): Promise<string | null> { const tp = await this.taped('calc'); this.t.speak(null); const v = tp ? tp.v : await new Promise<number>(res => { const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Your answer' }) as HTMLInputElement; const go = () => { const x = amount(inp.value, s.answer); if (Number.isFinite(x)) res(x); else inp.focus(); }; clear(this.pan); add(this.pan, [h('div.choice.center', h('p.ask', tell(s.prompt)), h('form.own.num', { onsubmit: (e: Event) => { e.preventDefault(); go(); } }, inp, s.unit ? h('span.unit', s.unit) : null, h('button.say', { type: 'submit' }, 'That\u2019s my answer')), h('p.hint', 'You can use paper or a calculator. Take your time.'))]); inp.addEventListener('keydown', e => e.stopPropagation()); this.open(tell(s.prompt)); setTimeout(() => inp.focus(), 60); }); this.root.classList.remove('deciding'); this.alive(); clear(this.pan); const ok = Math.abs(v - s.answer) <= s.tol + 1e-9; const o = ok ? s.right : s.wrong; if (!tp) { this.push({ k: 'calc', v }); A.ui(ok ? 'good' : 'bad'); } this.apply(o, true); const r0 = (this.skills.number ||= { got: 0, max: 0 }); r0.got += ok ? 3 : 0; r0.max += 3; const note = tell(s.note || o.note || s.right.note || s.wrong.note || ''); const A2 = `${s.answer.toLocaleString('en-US')} ${s.unit}`.trim(); this.picks.push({ p: tell(s.prompt), c: `${v.toLocaleString('en-US')} ${s.unit}`.trim(), best: A2, q: ok ? 1 : 0.2, note: ok ? 'Right. ' + note : note, bestNote: note, mv: 'calc', bmv: 'calc', ti: this.tape.length - 1 }); const pick = this.picks[this.picks.length - 1]; const r = await this.steps(o.steps || []); this.after(o.bond, ok ? 1 : 0.2, pick); if (note && this.sc.id !== 'the-dose') await this.feedback(ok ? 'Right. ' + note : `It\u2019s ${A2}. ${note}`, ok ? 1 : 0.2); return r; }
  // ---------- frame loop ----------
  protected tick(dt: number) { this.drawSync(dt); if (!this.paused) this.active += dt; this.t.waiting = this.paused || (this.pan.childElementCount > 0 && !A.speaking()); if (A.speaking()) this.t.mouth(A.mouth()); const ph = this.pan.childElementCount ? (this.pan.offsetHeight + this.cap.offsetHeight) / engine.h : 0; this.t.panel(ph); this.t.amp(A.speaking() ? A.level() : performance.now() < this.talkTo ? Math.max(0, Math.sin(performance.now() * 0.021) * 0.55 + Math.sin(performance.now() * 0.013) * 0.45) : 0); for (const b of this.bonds) { b.t += dt; const p = this.t.headScreen(b.id); const i = this.bonds.filter(x => x.id === b.id).indexOf(b); if (p) { b.el.style.transform = `translate(${clamp(p.x, 130, engine.w - 150)}px,${clamp(p.y - 14 - b.t * 9 - i * 36 * scale, 122, engine.h * 0.6)}px) translate(-50%,-100%)`; b.el.style.opacity = String(Math.min(1, b.t * 3) * clamp((3.4 - b.t) * 1.4)); } else b.el.style.opacity = '0'; if (b.t > 3.6) b.el.remove(); } this.bonds = this.bonds.filter(b => b.t <= 3.6); }
  protected voLabel() { const b = $('.vo', this.root); if (b) { b.textContent = !A.hasVoice(this.sc.id) ? '' : S.set.voice ? 'Voices on' : 'Voices off'; b.style.display = A.hasVoice(this.sc.id) ? '' : 'none'; } }
  protected key(e: KeyboardEvent) { if (this.paused) return; const tag = (e.target as HTMLElement)?.tagName; /* a key that's being held down isn't somebody pressing it again and again */ if (e.repeat && (e.key === ' ' || e.key === 'Enter')) { if (tag !== 'INPUT' && tag !== 'BUTTON') e.preventDefault(); return; } if (e.key === 'Escape') { e.preventDefault(); if (this.near?.near) this.near.closer(false); else this.pause(); return; } if (tag === 'INPUT' || tag === 'TEXTAREA') return; if (/^[1-9]$/.test(e.key)) { const g = this.pan.querySelectorAll('.gutbtn'); if (g.length) { (g[+e.key - 1] as any)?.click(); return; } this.pick_?.(+e.key - 1); return; } if (/^[rsawmzl]$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) { const k = e.key.toLowerCase(); if (k === 'l') this.near?.closer(); else if (k === 'r') void this.recap(); else if (k === 's') this.skipAhead(); else if (k === 'a') void this.sayAgain(); else if (k === 'm') this.mic?.button.click(); else if (k === 'z') (this.root.querySelector('.oops') as HTMLElement | null)?.click(); else void this.why(); return; } if (e.key === '-' || e.key === '_') { this.zoomTo(this.t.zoom + 0.1); return; } if (e.key === '=' || e.key === '+') { this.zoomTo(this.t.zoom - 0.1); return; } if ((e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') && tag !== 'BUTTON') { e.preventDefault(); this.advance(); } }
  async pause() { if (this.paused) return; this.stop(true); const r = await pauseMenu(this.sc.title, this.tape.length > 0); this.stop(false); if (r === 'again') { this.again = true; this.abort(); } else if (r === 'quit') this.abort(); else if (r === 'recap') void this.recap(); }
  protected stop(on: boolean) { this.paused = on; this.root.classList.toggle('paused', on); if (on) A.stopVoice(); }
  /** Who's who, what you want, and everything anybody has said so far. The simulation waits while it's open. */
  async recap() {
    if (this.paused) return; this.stop(true); A.ui('open'); const sc = this.sc, box = h('div.record', { tabindex: 0 }, this.log.map(l => h('p', { class: l.me ? 'me' : l.who ? '' : 'nar' }, l.who ? h('b', l.who + ': ') : null, l.text))) as HTMLElement; setTimeout(() => (box.scrollTop = box.scrollHeight), 40);
    await modal((done: (x: string) => void) => [h('h2', 'What\u2019s going on'), sc.whatif ? h('p.whatif', tell(sc.whatif)) : null, h('p', tell(sc.before || sc.logline)), sc.goal ? h('p.goal', tell(sc.goal)) : null, this.log.length ? h('h3', 'What happened so far') : null, box, h('div.col', h('button.btn', { onclick: () => done('go') }, 'Go on'))], 'go', 'tall'); this.stop(false);
  }
  /** Ends it from the outside, like "Leave" in the pause. */
  leave() { this.abort(); }
  protected abort() { this.dead = true; this.onAbort?.(); } onAbort?: () => void;
  protected result(): Result { const ps = this.picks; const score = ps.length ? ps.reduce((a, p) => a + p.q, 0) / ps.length : 1; return { id: this.sc.id, score: UNGRADED.has(this.sc.id) ? 1 : score, end: this.endT, later: this.later, picks: ps, gut: this.gut, gutMove: this.gutMove, gutQ: this.gutQ, skills: this.skills, bond: this.st.bond, mode: this.mode && this.peeked < 2 ? this.mode : 0, secs: Math.round(this.active), looks: this.looks, tape: this.tape, styles: this.styles, style: this.style, flags: Object.keys(this.st.flags).filter(k => this.st.flags[k] && !/^(?:did|good|poor|close|far|style)_|:/.test(k)), first: !this.rewound && !S.scenes[this.sc.id], start: this.start, watched: this.watch }; }
}
export const skillName = (k: string) => SKILL[k]?.name || k; export { sceneBy };
