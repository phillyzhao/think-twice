/** The mixing desk: one audio context, and one fader for each kind of sound. Everything that makes a sound plugs in here.
 *
 *  House rules, learned the hard way: no low buzzing waveforms, no low notes that slide, no noise without a clear shape.
 *  They all sound like the same embarrassing thing. */
import { S } from './state';
import { clamp } from './dom';

export type Kind = 'music' | 'effects' | 'rooms' | 'voices';
/** `dry` is the sound itself. What goes into `wet` comes back as echo. The slider moves both, so nothing is left hanging in the air when it's at zero. */
interface Fader { dry: GainNode; wet: GainNode; }
export interface Desk {
  c: BaseAudioContext;
  /** Everything goes through here. hush() closes it. */
  out: GainNode;
  fader: Record<Kind, Fader>;
  /** On the music's way out. It goes down while somebody talks. */
  duck: GainNode;
  /** Listens to whoever is talking, for the mouths. Nobody hears it. */
  ear: AnalyserNode;
  /** Soft noise with less and less in it the higher you go: the raw material for breath and air. */
  noise: AudioBuffer;
}
export let desk: Desk | null = null;
let live: AudioContext | null = null;

/** How loud each kind of sound is when its slider is all the way up. scripts/loud.py measures what that sounds like. */
const LEVEL: Record<Kind, number> = { music: 3, effects: 0.8, rooms: 0.34, voices: 1.25 };

export function gain(v: number, to?: AudioNode, c = desk!.c): GainNode {
  const g = c.createGain();
  g.gain.value = v;
  if (to) g.connect(to);
  return g;
}

/** Echo is noise that dies away. `soft` is how quickly the high part dies, the difference between a bathroom and a concert hall. */
function room(c: BaseAudioContext, sides: 1 | 2, secs: number, power: number, soft = 0): ConvolverNode {
  const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(sides, n, c.sampleRate);
  for (let ch = 0; ch < sides; ch++) {
    const d = b.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n, open = soft ? Math.max(0.04, 1 - soft * Math.min(1, 0.45 + x * 1.6)) : 1;
      low += ((Math.random() * 2 - 1) * Math.pow(1 - x, power) - low) * open;
      d[i] = low / Math.sqrt(open / (2 - open));
    }
  }
  const v = c.createConvolver();
  v.buffer = b;
  return v;
}
/** The hall the music plays in. Echo is the most expensive thing in here, and this one is on all the time, so it's worked out once and not once for each ear.
 *  Then it reaches the left ear a moment before the right one, and comes from a little to the side. That's most of what makes a hall sound wide. */
function hall(c: BaseAudioContext, to: AudioNode): AudioNode {
  const into = c.createGain(), echo = room(c, 1, 2.5, 2.7, 0.86), ears = c.createChannelMerger(2);
  into.channelCount = 1; into.channelCountMode = 'explicit';
  into.connect(echo);
  [0.012, 0.021].forEach((late, side) => {
    const wait = c.createDelay(0.05), tone = c.createBiquadFilter();
    wait.delayTime.value = late;
    tone.type = 'peaking'; tone.frequency.value = side ? 900 : 1500; tone.Q.value = 0.7; tone.gain.value = side ? 2.5 : -2.5;
    echo.connect(wait); wait.connect(tone); tone.connect(ears, 0, side);
  });
  ears.connect(to);
  return into;
}

function softNoise(c: BaseAudioContext): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = buf.getChannelData(0);
  let a = 0, b = 0, e = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    a = 0.997 * a + w * 0.029; b = 0.985 * b + w * 0.032; e = 0.95 * e + w * 0.048;
    d[i] = (a + b + e + w * 0.02) * 2.2;
  }
  return buf;
}

function build(c: BaseAudioContext): Desk {
  // Evens out sudden jumps, and pushes everything else down a little when a voice comes in.
  const press = c.createDynamicsCompressor();
  press.threshold.value = -16; press.ratio.value = 3; press.connect(c.destination);
  const g = (v: number, to: AudioNode) => gain(v, to, c);
  const out = g(1, press), duck = g(1, out);
  const echo = room(c, 2, 2.6, 2.8);
  echo.connect(g(0.5, out));
  const ear = c.createAnalyser();
  ear.fftSize = 1024; ear.smoothingTimeConstant = 0;
  const pair = (to: AudioNode, back: AudioNode): Fader => ({ dry: g(0, to), wet: g(0, back) });
  const fader = { music: pair(duck, hall(c, g(0.55, duck))), effects: pair(out, echo), rooms: pair(out, echo), voices: pair(out, echo) };
  return { c, out, fader, duck, ear, noise: softNoise(c) };
}

/** Browsers only allow sound after a click, so this gets called from one. True the first time. */
export function open(): boolean {
  if (live) { if (live.state !== 'running' && !quiet.size) void live.resume(); return false; }
  try { live = new AudioContext(); } catch { return false; }
  desk = build(live);
  volumes();
  return true;
}

const slider = (k: Kind): number => (k === 'music' ? S.set.music : k === 'voices' ? (S.set.voice ? S.set.vol : 0) : S.set.sfx);
/** Puts the sliders into effect. */
export function volumes() {
  if (!desk) return;
  for (const k of Object.keys(LEVEL) as Kind[]) for (const g of [desk.fader[k].dry, desk.fader[k].wet])
    g.gain.setTargetAtTime(slider(k) * LEVEL[k], desk.c.currentTime, k === 'music' || k === 'rooms' ? 0.2 : 0.05);
}

// ---------- making room for voices ----------
let talking = false, share = 0, since = 0;
/** After this many seconds it has mostly forgotten how much people talked. */
const MEMORY = 9;
function settle(t: number) {
  const now = talking ? 1 : 0;
  share = now + (share - now) * Math.exp(-Math.max(0, t - since) / MEMORY);
  since = t;
}
/** Somebody starts or stops talking: the music steps back within a fifth of a second, and takes its time coming back. */
export function duck(on: boolean) {
  if (!desk || on === talking) return;
  const t = desk.c.currentTime, g = desk.duck.gain;
  settle(t); talking = on;
  g.cancelScheduledValues(t);
  if (!on) { g.setTargetAtTime(1, t + 0.35, 1.1); return; }
  // With the music turned up or the voices turned down there's less room between them, so it steps back further.
  const space = clamp(S.set.vol, 0.15, 1) / Math.max(0.05, S.set.music);
  g.setTargetAtTime(clamp(0.4 * Math.min(1, space / 1.2), 0.1, 0.4), t, 0.05);
}
/** How much of the last while somebody was talking, 0 to 1. Under a conversation the music plays fewer tunes. */
export function chatter(): number {
  if (!desk) return 0;
  settle(desk.c.currentTime);
  return share;
}

// ---------- quiet ----------
/** Why it's quiet right now: the window is hidden, somebody is talking into the microphone. It stays quiet until none of them is left. */
const quiet = new Set<string>();
let sleep: any = 0;
/** Fades everything out and stops the clock. When it's over, everything goes on where it was, without a click. */
export function hush(on: boolean, why = 'asked') {
  const was = quiet.size > 0;
  if (on) quiet.add(why); else quiet.delete(why);
  const is = quiet.size > 0, c = live;
  if (was === is || !c || !desk) return;
  const g = desk.out.gain;
  clearTimeout(sleep);
  if (is) {
    g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(0, c.currentTime, 0.06);
    sleep = setTimeout(() => { if (quiet.size) void c.suspend(); }, 380);
    return;
  }
  const back = () => { if (quiet.size) return; g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(1, c.currentTime, 0.12); };
  c.resume().then(back, () => { /* the next click brings it back */ });
}
/** While it's quiet, new sounds aren't even started, or they'd all go off at once afterwards. */
export const isHushed = () => quiet.size > 0;

// ---------- sound files ----------
/** Files that are still being unpacked. offline() waits for them. */
const busy = new Set<Promise<unknown>>();
export function track<T>(p: Promise<T>): Promise<T> {
  busy.add(p);
  const done = () => { busy.delete(p); };
  p.then(done, done);
  return p;
}
export function bytes(text: string): ArrayBuffer {
  const bin = atob(text), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}
/** A sound file that arrived as text. What comes out works in any audio context. Null if it can't be read. */
export function decode(text: string): Promise<AudioBuffer | null> {
  const c = desk!.c;
  return track((async () => { try { return await c.decodeAudioData(bytes(text)); } catch { return null; } })());
}

/** For tests: whatever `f` plays goes into plain samples instead of the speakers, with the sliders where a new player has them.
 *  `only` leaves out everything but one kind of sound. `later` does more things at certain seconds, as if time was passing. */
export async function offline(f: () => unknown, secs = 4, only?: Kind, sliders: Partial<Record<Kind, number>> = {}, later: [number, () => unknown][] = []): Promise<Float32Array> {
  const was = { desk, talking, share, since }, c = new OfflineAudioContext(1, Math.ceil(44100 * secs), 44100), d = build(c);
  const at: Record<Kind, number> = { music: 0.5, effects: 0.7, rooms: 0.7, voices: 0.9, ...sliders };
  const settled = async () => { while (busy.size) { await Promise.all([...busy]); await new Promise(r => setTimeout(r, 0)); } };
  desk = d; talking = false; share = since = 0;
  for (const k of Object.keys(at) as Kind[]) for (const g of [d.fader[k].dry, d.fader[k].wet]) g.gain.value = only && k !== only ? 0 : at[k] * LEVEL[k];
  try {
    await f(); await settled();
    for (const [t, go] of later) void c.suspend(t).then(async () => { try { await go(); await settled(); } finally { void c.resume(); } });
    return (await c.startRendering()).getChannelData(0);
  } finally { ({ desk, talking, share, since } = was); }
}
