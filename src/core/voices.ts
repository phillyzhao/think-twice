/** People talking. The lines of a simulation arrive in one pack when it starts. This plays them, over the phone or through a door if need be, faster or
 *  slower without changing the voice, and works out the shape of the mouth. */
import { S } from './state';
import { clamp } from './dom';
import { bytes, desk, duck, gain } from './mixer';

// ---------- packs ----------
/** One recording with every line in it, and where each line starts and how long it is. `even` makes this simulation as loud as the others. */
interface Pack { buf: AudioBuffer; at: Record<string, [number, number]>; even: number; }
const packs = new Map<string, Promise<Pack | null>>(), waiting = new Map<string, (at: Pack['at'], sound: string) => void>();
// Every file in the voices folder calls this with what's in it. (A script tag works without a server, where fetch doesn't.)
(window as any).__voice = (id: string, at: Pack['at'], sound: string) => waiting.get(id)?.(at, sound);

/** The packs were recorded up to 5 dB apart. This measures how loud people talk in one, leaving out the pauses, and says how much louder or softer it should be. */
function evenOut(buf: AudioBuffer): number {
  const d = buf.getChannelData(0), n = Math.floor(buf.sampleRate * 0.1);
  let sum = 0, parts = 0;
  for (let i = 0; i + n < d.length; i += n * 2) {
    let e = 0;
    for (let k = 0; k < n; k += 3) e += d[i + k] * d[i + k];
    e /= n / 3;
    if (e > 1e-4) { sum += e; parts++; }
  }
  return parts ? clamp(0.083 / Math.sqrt(sum / parts), 0.63, 1.6) : 1;
}

export const hasVoice = (id: string): boolean => !!(window as any).__A?.voices?.[id];
export function loadVoice(id: string): Promise<Pack | null> {
  const d = desk;
  if (!d || !hasVoice(id)) return Promise.resolve(null);
  const old = packs.get(id);
  if (old) return old;
  const p = new Promise<Pack | null>(done => {
    const s = document.createElement('script');
    const fail = () => { clearTimeout(late); waiting.delete(id); s.remove(); packs.delete(id); done(null); };
    const late = setTimeout(fail, 12000);
    waiting.set(id, async (at, sound) => {
      clearTimeout(late); waiting.delete(id); s.remove();
      try { const buf = await d.c.decodeAudioData(bytes(sound)); done({ buf, at, even: evenOut(buf) }); } catch { done(null); }
    });
    s.onerror = fail; s.src = `voice/${id}.js`;
    document.head.appendChild(s);
  });
  packs.set(id, p);
  if (packs.size > 3) { const oldest = packs.keys().next().value!; if (oldest !== id) packs.delete(oldest); }
  return p;
}

// ---------- where they are ----------
interface Way { c: BaseAudioContext; into: AudioNode; }
/** The other end of a phone line: no lows, no highs, a little bit of crunch. */
let phone: Way | null = null;
function byPhone(): AudioNode {
  const { c, fader } = desk!;
  if (phone?.c === c) return phone.into;
  const high = c.createBiquadFilter(), low = c.createBiquadFilter(), crunch = c.createWaveShaper(), curve = new Float32Array(257);
  high.type = 'highpass'; high.frequency.value = 380; high.Q.value = 0.8;
  low.type = 'lowpass'; low.frequency.value = 3100; low.Q.value = 0.9;
  for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i / 128 - 1) * 2.2) / Math.tanh(2.2);
  crunch.curve = curve;
  high.connect(low); low.connect(crunch); crunch.connect(gain(0.85, fader.voices.dry));
  phone = { c, into: high };
  return high;
}
/** Somebody talking on the other side of a door. */
let door: Way | null = null;
function byDoor(): AudioNode {
  const { c, fader } = desk!;
  if (door?.c === c) return door.into;
  const low = c.createBiquadFilter();
  low.type = 'lowpass'; low.frequency.value = 1150; low.Q.value = 0.5;
  low.connect(gain(0.95, fader.voices.dry)); low.connect(gain(0.2, fader.voices.wet));
  door = { c, into: low };
  return low;
}

// ---------- how fast ----------
/** Faster or slower, in the same voice. It lays short pieces of the line over each other, closer together or further apart, and picks each piece
 *  so that its waves line up with the piece before. */
export function stretch(line: Float32Array, sr: number, speed: number): Float32Array {
  const COARSE = 8, half = Math.round((sr * 0.016) / COARSE) * COARSE, reach = Math.round((sr * 0.009) / COARSE) * COARSE, pad = half + reach + COARSE;
  const n = Math.round(line.length / speed), out = new Float32Array(n), up = new Float32Array(half);
  for (let i = 0; i < half; i++) up[i] = 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / half);
  // Silence on both sides, so nothing below has to check where the line ends. And a small copy, eight times shorter, to find a good match quickly.
  const x = new Float32Array(line.length + pad * 2 + half * 2), small = new Float32Array(Math.ceil(x.length / COARSE));
  x.set(line, pad);
  for (let i = 0; i < x.length; i++) small[(i / COARSE) | 0] += x[i];
  /** How different two places sound for the length of half a piece. Gives up as soon as it's worse than the best so far. */
  const differ = (from: Float32Array, a: number, b: number, count: number, step: number, best: number) => {
    let sum = 0;
    for (let i = 0; i < count && sum < best; i += step) sum += Math.abs(from[a + i] - from[b + i]);
    return sum;
  };
  const few = half / COARSE, last = x.length - half * 2 - 1;
  let before = pad;
  for (let i = 0; i < half && i < n; i++) out[i] = x[pad + i];
  for (let to = 0, k = 0; to < n; k++, to = k * half) {
    if (k) {
      // `next` is what would have come if nothing was changed. The piece that goes here has to begin the way that would have.
      const goal = Math.min(last - reach, pad + Math.round(to * speed)), next = Math.min(last, before + half), nextSmall = (next / COARSE) | 0;
      let best = goal, least = Infinity;
      const look = (at: number) => { const d = differ(small, at, nextSmall, few, 1, least); if (d < least) { least = d; best = at * COARSE; } };
      for (let at = Math.ceil((goal - reach) / COARSE); at * COARSE <= goal + reach; at += 2) look(at);
      const rough = (best / COARSE) | 0;
      look(rough - 1); look(rough + 1);
      const middle = best + (next % COARSE); least = Infinity;
      for (let at = middle - COARSE; at <= middle + COARSE; at++) { const d = differ(x, at, next, half, 6, least); if (d < least) { least = d; best = at; } }
      before = Math.max(0, best);
      for (let i = 0; i < half && to + i < n; i++) out[to + i] += x[before + i] * up[i];
    }
    // The second half of the piece fades out, under the start of the next one.
    for (let i = 0; i < half && to + half + i < n; i++) out[to + half + i] = x[before + half + i] * (1 - up[i]);
  }
  return out;
}
/** Somebody's own setting, or 1. (`speed` in the settings; it used to be called `talk`.) */
const usual = (): number => { const s = S.set as { speed?: number; talk?: number }; return s.speed ?? s.talk ?? 1; };

// ---------- talking ----------
let now: AudioBufferSourceNode | null = null, lips: GainNode | null = null, cut: (() => void) | null = null;
export const speaking = (): boolean => !!now;
export function stopVoice() {
  if (now) {
    // Cut off in the middle of a word, but over a few hundredths of a second, or it clicks.
    const t = now.context.currentTime;
    now.onended = null; lips?.gain.setTargetAtTime(0, t, 0.012);
    try { now.stop(t + 0.08); } catch { /* it hadn't started */ }
    now = null; duck(false);
  }
  const f = cut; cut = null; f?.();
}
/** Plays one line. `dur` is how long it takes, and `done` says how it ended. Null if there's no recording, or voices are off. */
export async function speak(scene: string, key: string, how: '' | 'phone' | 'door' = '', speed = usual()): Promise<{ dur: number; done: Promise<'end' | 'cut'> } | null> {
  if (!desk || !S.set.voice) return null;
  const pack = await loadVoice(scene), line = pack?.at[key], d = desk;
  if (!pack || !line || !d) return null;
  stopVoice();
  const [from, secs] = line, src = d.c.createBufferSource(), sr = pack.buf.sampleRate, rate = clamp(speed, 0.7, 1.5), plain = Math.abs(rate - 1) < 0.02;
  if (plain) src.buffer = pack.buf;
  else {
    const y = stretch(pack.buf.getChannelData(0).subarray(Math.floor(from * sr), Math.floor((from + secs) * sr)), sr, rate);
    src.buffer = new AudioBuffer({ length: y.length, sampleRate: sr, numberOfChannels: 1 });
    src.buffer.copyToChannel(y as Float32Array<ArrayBuffer>, 0);
  }
  const voice = gain(pack.even, how === 'phone' ? byPhone() : how === 'door' ? byDoor() : d.fader.voices.dry);
  src.connect(voice);
  if (!how) voice.connect(gain(0.05, d.fader.voices.wet));
  src.connect(d.ear);
  now = src; lips = voice; loudest = 0.02; duck(true);
  const done = new Promise<'end' | 'cut'>(end => {
    cut = () => end('cut');
    src.onended = () => { if (now === src) { now = null; cut = null; duck(false); } end('end'); };
  });
  const t = d.c.currentTime + 0.02;
  if (plain) src.start(t, from, secs); else src.start(t);
  return { dur: plain ? secs : src.buffer!.duration, done };
}

// ---------- the mouth ----------
// This runs on every frame, so nothing in here makes anything new: the same arrays and the same answer are used over and over.
const wave = new Float32Array(1024), bands = new Float32Array(512), shape = { open: 0, wide: 0, round: 0 };
let heard = 0, loudest = 0.02, looked = 0;
/** 0 below a, 1 above b, and a smooth bend in between. */
const rise = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dB = (x: number, y: number) => 10 * Math.log10(x / y);
/** How much sound there is between two pitches. `step` is the width of one band in hertz. */
function between(lo: number, hi: number, step: number): number {
  let e = 1e-14;
  for (let i = Math.ceil(lo / step); i * step < hi; i++) e += Math.pow(10, bands[i] / 10);
  return e;
}
/** Moves toward a value: quickly up, a bit slower down. */
const ease = (from: number, to: number, dt: number, up: number, down: number) => from + (to - from) * (1 - Math.exp(-dt / (to > from ? up : down)));

/** Looks at the last fiftieth of a second of the voice. Once per frame is enough, however often somebody asks. */
function listen() {
  const t = desk ? desk.c.currentTime : 0, dt = Math.min(0.1, Math.abs(t - looked));
  if (dt < 0.004) return;
  looked = t;
  let open = 0, wide = 0, round = 0;
  heard = 0;
  if (desk && now) {
    const { ear, c } = desk;
    ear.getFloatTimeDomainData(wave);
    let sum = 0, size = 0;
    for (let i = 0; i < wave.length; i++) { sum += wave[i] * wave[i]; size += Math.abs(wave[i]); }
    const loud = Math.sqrt(sum / wave.length);
    heard = size / wave.length;
    loudest = Math.max(loud, loudest * Math.exp(-dt * 0.25), 0.02);
    // Compared with the loudest moment of this line, so somebody whispering moves their lips too.
    const voice = rise(20 * Math.log10(loud / loudest + 1e-5), -30, -3);
    if (voice > 0.02) {
      ear.getFloatFrequencyData(bands);
      const step = c.sampleRate / ear.fftSize, low = between(150, 480, step), mid = between(480, 1150, step), front = between(1750, 3600, step), top = between(4300, 9000, step);
      const hiss = rise(dB(top, low + mid + front + top), -14, -4), jaw = rise(dB(mid, low), -22, 4), bright = dB(front, mid);
      wide = Math.max(hiss, rise(bright, -6, 8));                                          // ee, s: made at the front, behind the teeth
      round = rise(-bright, 8, 22) * (1 - 0.75 * rise(dB(mid, low), -8, 5)) * (1 - hiss);  // oo, w: nothing from the front, and the jaw hardly open
      open = voice * (0.3 + 0.7 * jaw) * (1 - 0.5 * hiss);                                 // ah: the jaw is down
      const there = Math.min(1, voice * 1.6);
      wide *= there; round *= there;
    }
  }
  shape.open = ease(shape.open, open, dt, 0.028, 0.06);
  shape.wide = ease(shape.wide, wide, dt, 0.05, 0.08);
  shape.round = ease(shape.round, round, dt, 0.06, 0.09);
  if (!now && shape.open < 0.004) shape.open = shape.wide = shape.round = 0;
}
/** How the mouth is shaped right now, 0 to 1 each. It's always the same object, so copy it if you want to keep it. */
export function mouth(): { open: number; wide: number; round: number } { listen(); return shape; }
/** How loud the voice is right now, 0 to 1. */
export function level(): number { if (!now) return 0; listen(); return clamp(heard * 7.5); }
