/** Everything that isn't music or a voice: the sounds the interface makes, the sounds in a simulation, and the background of every place. */
import { recorded, rooms, walla } from './assets';
import { decode, desk, gain, isHushed, track } from './mixer';
import { homeKey } from './music';

const hertz = (key: number) => 440 * Math.pow(2, (key - 69) / 12);

// ---------- building blocks ----------
interface Shape { type?: OscillatorType; to?: AudioNode; /** Seconds until it's fully there. */ rise?: number; /** Glide to this pitch. */ glide?: number; wet?: number; }
/** One plain tone that dies away. */
function tone(f: number, t: number, secs: number, v: number, o: Shape = {}) {
  const { c, fader } = desk!, osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(f, t);
  if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + secs);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + (o.rise ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
  osc.connect(g); g.connect(o.to || fader.effects.dry);
  if (o.wet) g.connect(gain(o.wet, fader.effects.wet));
  osc.start(t); osc.stop(t + secs + 0.05);
}
/** A small glass note: a clear tone, and a few quiet overtones that fade sooner. `pan` places it left (-1) to right (1). */
function glass(key: number, t: number, v: number, secs = 0.9, pan = 0, wet = 0.55) {
  const { c, fader } = desk!, f = hertz(key), place = c.createStereoPanner();
  place.pan.value = pan; place.connect(fader.effects.dry);
  for (const [times, loud, long] of [[1, 1, 1], [2.002, 0.3, 0.6], [3.011, 0.12, 0.38], [5.43, 0.045, 0.2]])
    if (f * times < 13000) tone(f * times, t, secs * long, v * loud, { rise: 0.004, wet, to: place });
}
/** Soft air: only the top of the noise, swelling and fading, with nothing rumbling underneath. */
function air(t: number, secs: number, v: number, from: number, to: number, peak = 0.55) {
  const { c, fader, noise } = desk!, src = c.createBufferSource(), high = c.createBiquadFilter(), band = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noise; src.loop = true;
  high.type = 'highpass'; high.frequency.value = 1700;
  band.type = 'bandpass'; band.Q.value = 0.8;
  band.frequency.setValueAtTime(from, t); band.frequency.exponentialRampToValueAtTime(to, t + secs);
  g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v, t, secs * peak * 0.4); g.gain.setTargetAtTime(0, t + secs * peak, secs * (1 - peak) * 0.3);
  src.connect(high); high.connect(band); band.connect(g); g.connect(fader.effects.dry); g.connect(gain(0.6, fader.effects.wet));
  src.start(t, Math.random() * 2); src.stop(t + secs + 0.4);
}
/** A held chord that opens up slowly. Middle of the keyboard and higher, plain round tones. */
function bloom(keys: number[], t: number, secs: number, v: number, rise: number) {
  keys.forEach((key, i) => { for (const off of [0.9985, 1.0015]) tone(hertz(key) * off, t + i * 0.045, secs, (v * (1 - i * 0.12)) / 2, { rise, wet: 0.7 }); });
}
/** One dry tap, for a stamp. */
function tap(t: number, v: number) {
  const { c, fader, noise } = desk!, src = c.createBufferSource(), g = c.createGain(), high = c.createBiquadFilter();
  src.buffer = noise; high.type = 'highpass'; high.frequency.value = 3800;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  src.connect(high); high.connect(g); g.connect(fader.effects.dry);
  src.start(t, Math.random() * 2); src.stop(t + 0.08);
}

// ---------- interface ----------
export type Ui = 'tick' | 'open' | 'close' | 'stamp' | 'good' | 'bad' | 'build' | 'fall' | 'gather' | 'page' | 'bell' | 'win' | 'time';
/** D major without the notes that could clash, so any few of them sound right together. */
const SCALE = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95];
const UI: Record<Ui, (t: number) => void> = {
  tick: t => tone(1250, t, 0.045, 0.07, { glide: 1050 }),
  time: t => tone(880, t, 0.05, 0.08),
  page: t => { glass(81, t, 0.045, 0.4); glass(86, t + 0.06, 0.035, 0.5); },
  open: t => { glass(74, t, 0.07, 0.5); glass(81, t + 0.07, 0.06, 0.7); },
  close: t => { glass(81, t, 0.06, 0.4); glass(74, t + 0.07, 0.05, 0.6); },
  stamp: t => { tap(t, 0.12); glass(78, t + 0.01, 0.09, 0.5); glass(86, t + 0.09, 0.08, 0.9); },
  good: t => [74, 78, 81].forEach((key, i) => glass(key, t + i * 0.07, 0.1, 0.7, 0, 0.35)),
  bad: t => { glass(69, t, 0.075, 0.35, 0, 0.2); glass(65, t + 0.13, 0.07, 0.55, 0, 0.2); },
  bell: t => [81, 88].forEach((key, i) => glass(key, t + i * 0.02, 0.12 / (i + 1), 1.7, 0, 0.45)),
  win: t => [62, 66, 69, 74, 78].forEach((key, i) => glass(key, t + i * 0.09, 0.11, 1.3, (i - 2) * 0.25, 0.5)),
  /** The brain's points fly over and start to look like a place: sparks from all sides, climbing, over a breath of air. */
  gather: t => {
    for (let i = 0; i < 34; i++) {
      const x = i / 34, key = SCALE[Math.min(9, Math.floor(x * 7 + Math.random() * 3))];
      glass(key, t + 1.5 * Math.pow(x, 0.82), 0.013 + 0.012 * Math.random(), 0.45 + 0.4 * x, Math.random() * 1.6 - 0.8, 0.7);
    }
    air(t, 1.7, 0.05, 4200, 8200, 0.7); bloom([69, 74, 78, 81], t + 0.7, 2.6, 0.055, 0.8);
  },
  /** The place turns solid: a chord opens, the sparks run up through it, and one clear note says you're there. */
  build: t => {
    bloom([69, 74, 78, 81, 86], t, 3.2, 0.095, 1.1); tone(hertz(62), t + 0.1, 3, 0.03, { rise: 1.2, wet: 0.7 }); air(t, 1.6, 0.05, 3800, 8800, 0.75);
    for (let i = 0; i < 16; i++) glass(SCALE[Math.floor(i * 0.6)], t + 0.3 + i * 0.072, 0.016, 0.5, Math.sin(i * 1.9) * 0.7, 0.7);
    glass(86, t + 1.45, 0.085, 1.8); glass(93, t + 1.5, 0.04, 1.6, 0.3);
  },
  /** And back to points: the same sparks, coming down and thinning out. */
  fall: t => {
    bloom([81, 78, 74, 69], t, 1.8, 0.055, 0.1); air(t, 1.1, 0.035, 8400, 4200, 0.2);
    for (let i = 0; i < 18; i++) glass(SCALE[9 - Math.floor(i * 0.5)], t + 1.15 * Math.pow(i / 18, 1.35), 0.02 * (1 - i / 24), 0.55, Math.random() * 1.6 - 0.8, 0.75);
  },
};
export function ui(k: Ui) { if (desk && !isHushed()) UI[k](desk.c.currentTime); }
export function beat(hi = false) { if (desk && !isHushed()) tone(hi ? 1320 : 880, desk.c.currentTime, 0.06, 0.12); }

/** A right answer in a drill: two glass notes, one step higher for every right one in a row. */
export function chime(streak: number) {
  if (!desk || isHushed()) return;
  const t = desk.c.currentTime, i = Math.min(6, Math.max(0, streak - 1));
  glass(SCALE[i], t, 0.1, 0.7, 0, 0.35);
  glass(SCALE[i + 2], t + 0.08, 0.085, 0.8, 0, 0.35);
}
/** Whether the last breath went in, so a hold sounds like the top or the bottom of it. */
let full = true;
/** The notes of one breath, from the bottom to the top. */
const BREATH = [66, 69, 74, 78, 81, 86];
/** Breathing by ear, so you can close your eyes: notes going up and air swelling mean in, notes going down mean out, one soft bell means hold. */
export function breathSound(way: 'in' | 'more' | 'out' | 'hold' | 'end', secs: number) {
  if (!desk || isHushed()) return;
  const t = desk.c.currentTime + 0.03, steps = Math.max(3, Math.min(6, Math.round(secs / 0.8)));
  if (way === 'in') {
    full = true; air(t, secs, 0.08, 2000, 5600, 0.86);
    for (let i = 0; i < steps; i++) glass(BREATH[i], t + (i * secs) / steps, 0.1 + 0.012 * i, 1.7, 0, 0.7);
  } else if (way === 'more') {
    [88, 90].forEach((key, i) => glass(key, t + i * 0.22, 0.09, 1.2, 0, 0.7)); air(t, secs, 0.055, 4200, 6400, 0.8);
  } else if (way === 'out') {
    full = false; air(t, secs, 0.07, 5200, 1900, 0.16);
    for (let i = 0; i < steps; i++) glass(BREATH[steps - 1 - i], t + (i * secs) / steps, 0.124 - 0.01 * i, 1.9, 0, 0.7);
  } else if (way === 'hold') glass(full ? 86 : 69, t, 0.11, 1.6, 0, 0.8);
  else bloom([69, 74, 78, 81], t, 3.2, 0.07, 0.5);
}

/** For the breathing drill: a chord that opens while you breathe in and closes while you breathe out, on the home note of the music. It never slides. */
export function breathTone(up: boolean, secs: number) {
  if (!desk || isHushed()) return;
  const { c, fader } = desk, t = c.currentTime, home = 50 + ((homeKey() + 10) % 12), keys = [home + 7, home + 12, home + 19];
  keys.forEach((key, i) => {
    const osc = c.createOscillator(), g = c.createGain(), v = 0.055 / (1 + i * 0.5), from = t + (up ? (i * secs) / 5 : 0);
    osc.frequency.value = hertz(key); g.gain.setValueAtTime(0, t);
    if (up) { g.gain.setValueAtTime(0, from); g.gain.linearRampToValueAtTime(v, t + secs); g.gain.setTargetAtTime(0, t + secs, 0.12); }
    else { g.gain.linearRampToValueAtTime(v, t + 0.35); g.gain.linearRampToValueAtTime(0, t + secs * (1 - i * 0.18)); }
    osc.connect(g); g.connect(fader.effects.dry); g.connect(gain(0.8, fader.effects.wet));
    osc.start(t); osc.stop(t + secs + 1);
  });
  air(t, secs, 0.03, up ? 2600 : 5200, up ? 5200 : 2400, up ? 0.8 : 0.15);
}

// ---------- sounds in a simulation ----------
/** What each sound is, in a few plain words, for people who can't hear it. Every name a script can use is in here. */
export const CAPTION: Record<string, string> = {
  // at the door, on the phone
  doorbell: 'The doorbell rings', knock: 'Somebody knocks', door: 'A door closes', slam: 'A door slams', keys: 'Keys jingle', creak: 'A floorboard creaks', footsteps: 'Footsteps',
  phone: 'Your phone rings', calling: 'It\u2019s ringing', buzz: 'A phone buzzes',
  // around the house
  kettle: 'The kettle whistles', microwave: 'The microwave beeps', dishes: 'Dishes clatter', water: 'Water\u2019s running', sizzle: 'Something sizzles in a pan', pour: 'Somebody pours a drink',
  clink: 'Glasses clink', glass: 'Glass breaks', drawer: 'A drawer opens and closes', chair: 'A chair scrapes on the floor', clock: 'A clock ticks', alarm: 'An alarm goes off',
  smokealarm: 'The smoke alarm goes off', vacuum: 'Somebody turns on a vacuum', flush: 'A toilet flushes', tv: 'The TV\u2019s on', zipper: 'A zipper', paper: 'Paper rustles', bass: 'Loud music through the wall',
  muffled: 'Voices through the wall',
  // people and animals
  baby: 'A baby cries', kids: 'Kids are playing outside', laugh: 'Everybody laughs', cheer: 'People cheer', applause: 'People clap', crowd: 'A room full of people talking',
  cough: 'Somebody coughs', sneeze: 'Somebody sneezes', heartbeat: 'Your heart\u2019s pounding', dog: 'A dog barks', cat: 'A cat meows',
  // out and about
  siren: 'A police siren', horn: 'A car honks', brakes: 'Tires screech', crash: 'Two cars crash', carstart: 'A car starts', cardoor: 'A car door closes', train: 'A train comes in', thunder: 'Thunder',
  fireworks: 'Fireworks', splash: 'Somebody jumps into the water', whistle: 'Somebody blows a whistle', camera: 'Somebody takes a picture',
  // work, school, stores
  typing: 'Somebody\u2019s typing', printer: 'A printer runs', elevator: 'The elevator dings', register: 'A cash register', monitor: 'A heart monitor beeps',
  bell: 'A bell rings', shopbell: 'The bell on the shop door jingles', schoolbell: 'The school bell rings', churchbell: 'A church bell rings',
};
/** How loud each one plays. The files themselves are all equally loud, so these numbers can be compared. scripts/loud.py checks them against somebody talking: only a slam, thunder, breaking glass and a crash may be louder. */
const LOUD: Record<string, number> = {
  slam: 1.52, thunder: 1.57, glass: 2.05, crash: 1.4, // on purpose
  siren: 0.79, horn: 1.1, brakes: 1.06, smokealarm: 0.85, whistle: 0.77, dog: 0.81, baby: 1.01, cheer: 0.85, applause: 0.8, fireworks: 0.9, train: 0.7, schoolbell: 0.75, alarm: 0.67, laugh: 0.68, cardoor: 0.67, splash: 0.66,
  knock: 0.65, door: 0.71, heartbeat: 0.68, phone: 0.77, doorbell: 0.96, buzz: 0.77, kettle: 0.75, carstart: 0.6, cat: 0.6, sneeze: 0.6, cough: 0.56, bell: 0.6, register: 0.58, churchbell: 0.56, vacuum: 0.56,
  microwave: 0.5, elevator: 0.5, dishes: 0.5, drawer: 0.48, chair: 0.48, clink: 0.6, footsteps: 0.45, flush: 0.45, creak: 0.44, shopbell: 0.42, keys: 0.42, camera: 0.42, bass: 0.42,
  pour: 0.4, printer: 0.4, paper: 0.4, zipper: 0.4, monitor: 0.39, water: 0.38, kids: 0.38, sizzle: 0.35, typing: 0.35, clock: 0.3,
};
const files = new Map<string, Promise<AudioBuffer | null>>();
function file(name: string): Promise<AudioBuffer | null> {
  let p = files.get(name);
  if (!p) { p = recorded[name] ? decode(recorded[name]) : Promise.resolve(null); files.set(name, p); }
  return p;
}
/** The ones that turn up everywhere get unpacked ahead of time. The others take a few milliseconds the first time, and all of them together would take 25 MB. */
export function warmUp() { for (const k of ['buzz', 'phone', 'door', 'slam', 'knock', 'bell', 'heartbeat']) void file(k); }

async function record(name: string) {
  const d = desk!, buf = await file(name);
  if (!buf || desk !== d || isHushed()) return;
  const src = d.c.createBufferSource(), g = gain(LOUD[name] ?? 0.5, d.fader.effects.dry);
  src.buffer = buf; src.connect(g); g.connect(gain(0.12, d.fader.effects.wet));
  src.start();
}
/** What you hear when you call somebody: 440 and 480 together, through a small speaker. */
function calling(t: number) {
  const { c, fader } = desk!;
  for (const at of [t, t + 2.6]) for (const [f, v] of [[440, 0.055], [480, 0.055], [920, 0.006]]) {
    const o = c.createOscillator(), g = gain(0, fader.effects.dry);
    o.frequency.value = f;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.03); g.gain.setValueAtTime(v, at + 1.45); g.gain.linearRampToValueAtTime(0, at + 1.5);
    o.connect(g); o.start(at); o.stop(at + 1.55);
  }
}
/** Voices on top of each other, for a moment: how long, how loud. */
const TALK: Record<string, [number, number]> = { crowd: [2.8, 0.42], tv: [3.2, 0.36], muffled: [3.6, 0.45] };
export function sfx(name: string) {
  if (!desk || isHushed()) return;
  if (recorded[name]) void track(record(name));
  else if (name === 'calling') calling(desk.c.currentTime + 0.01);
  else if (TALK[name]) void track(murmur(name, ...TALK[name]));
}

// ---------- voices on top of each other ----------
/** The game's own voices, dozens at once (scripts/walla.py), as a loop. The ends are blended, so there's no gap when it comes around. */
const talk = new Map<string, Promise<AudioBuffer | null>>();
function voicesLoop(name: string): Promise<AudioBuffer | null> {
  let p = talk.get(name);
  if (!p) { p = track(decode(walla[name] || '').then(b => b && blend(b))); talk.set(name, p); }
  return p;
}
function blend(b: AudioBuffer): AudioBuffer {
  const sr = b.sampleRate, x = Math.floor(sr * 0.6), skip = Math.floor(sr * 0.12), n = b.length - skip * 2 - x;
  const out = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }), from = b.getChannelData(0), to = out.getChannelData(0);
  for (let i = 0; i < n; i++) to[i] = from[skip + i];
  for (let i = 0; i < x; i++) { const k = i / x; to[i] = from[skip + i] * Math.sqrt(k) + from[skip + n + i] * Math.sqrt(1 - k); }
  return out;
}
async function murmur(name: string, secs: number, v: number) {
  const d = desk!, buf = await voicesLoop(name);
  if (!buf || desk !== d) return;
  const src = d.c.createBufferSource(), g = gain(0, d.fader.effects.dry), t = d.c.currentTime + 0.01;
  src.buffer = buf; src.loop = true;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.35); g.gain.setValueAtTime(v, t + secs * 0.6); g.gain.linearRampToValueAtTime(0, t + secs);
  src.connect(g); src.start(t, Math.random() * buf.duration * 0.6); src.stop(t + secs + 0.05);
}

// ---------- the background of every place ----------
/** One layer of a background. `cut` takes away everything above that many hertz: through a wall, or far away. */
interface Layer { loop: string; loud: number; cut?: number; }
/** A sound that turns up now and then, far away: how often (seconds between two), and how loud. */
interface Far { sound: string; every: [number, number]; loud: number; cut: number; }
interface Place { layers: Layer[]; far?: Far[]; }
const PLACES: Record<string, Place> = {
  birds: { layers: [{ loop: 'birds', loud: 0.7 }, { loop: 'birds2', loud: 0.5 }, { loop: 'street', loud: 0.14, cut: 500 }] },
  crickets: { layers: [{ loop: 'crickets', loud: 0.6 }] },
  street: { layers: [{ loop: 'street', loud: 0.8 }] },
  car: { layers: [{ loop: 'car', loud: 0.7 }] },
  bus: { layers: [{ loop: 'bus', loud: 0.8 }] },
  train: { layers: [{ loop: 'train', loud: 0.8 }] },
  office: {
    layers: [{ loop: 'air', loud: 0.45, cut: 1500 }],
    far: [{ sound: 'typing', every: [7, 20], loud: 0.1, cut: 2600 }, { sound: 'printer', every: [50, 120], loud: 0.06, cut: 1500 }],
  },
  store: { layers: [{ loop: 'air', loud: 0.4, cut: 2000 }, { loop: 'room', loud: 0.12, cut: 900 }] },
  hospital: {
    layers: [{ loop: 'air', loud: 0.45, cut: 1600 }],
    far: [{ sound: 'monitor', every: [9, 22], loud: 0.05, cut: 1800 }, { sound: 'footsteps', every: [18, 45], loud: 0.1, cut: 1400 }],
  },
  restaurant: {
    layers: [{ loop: 'room', loud: 0.4 }],
    far: [{ sound: 'clink', every: [6, 18], loud: 0.07, cut: 6000 }, { sound: 'dishes', every: [25, 60], loud: 0.05, cut: 2500 }],
  },
  bar: { layers: [{ loop: 'crowd', loud: 0.33 }], far: [{ sound: 'clink', every: [5, 15], loud: 0.08, cut: 7000 }] },
  chapel: { layers: [{ loop: 'air', loud: 0.27, cut: 900 }] },
  /** The room where the brain floats. */
  lab: { layers: [{ loop: 'air', loud: 0.24, cut: 1400 }] },
  /** Anywhere indoors: hardly anything, and the outside through the windows. */
  room: {
    layers: [{ loop: 'air', loud: 0.24, cut: 1000 }, { loop: 'birds2', loud: 0.12, cut: 3500 }, { loop: 'street', loud: 0.2, cut: 350 }],
  },
  /** The same at night. */
  night: {
    layers: [{ loop: 'air', loud: 0.24, cut: 1000 }, { loop: 'crickets', loud: 0.09, cut: 4200 }, { loop: 'street', loud: 0.12, cut: 300 }],
  },
};
PLACES.cafe = PLACES.restaurant;
const OUTSIDE = ['birds', 'street', 'crickets'];

interface Playing { stop(): void; }
let playing: Playing[] = [], here = '', askedFor: [string | null, string, string?] = [null, 'clear'];
const roomFiles = new Map<string, Promise<AudioBuffer | null>>();

async function layer(l: Layer) {
  const d = desk!, key = here, room = rooms[l.loop], voices = !room && !!walla[l.loop];
  if (!room && !voices) return;
  let p = roomFiles.get(l.loop);
  if (!p) { p = voices ? voicesLoop(l.loop) : decode(room.audio); roomFiles.set(l.loop, p); }
  const buf = await p;
  if (!buf || desk !== d || here !== key) return;
  const { c, fader } = d, src = c.createBufferSource(), g = gain(0, fader.rooms.dry), t = c.currentTime;
  src.buffer = buf; src.loop = true;
  const [a, b] = room ? room.loop : [0, buf.duration];
  src.loopStart = a; src.loopEnd = b;
  if (l.cut) { const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = l.cut; low.Q.value = 0.5; src.connect(low); low.connect(g); } else src.connect(g);
  g.gain.setTargetAtTime(l.loud, t, 0.9);
  src.start(t, a + Math.random() * (b - a));
  playing.push({ stop() { const now = c.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.45); src.stop(now + 3); } });
}
/** Somewhere down the hall. */
async function distant(f: Far) {
  const d = desk, key = here, buf = d && !isHushed() ? await file(f.sound) : null;
  if (!buf || !d || desk !== d || here !== key) return;
  const src = d.c.createBufferSource(), low = d.c.createBiquadFilter(), place = d.c.createStereoPanner(), g = gain(f.loud * (0.6 + Math.random() * 0.5));
  src.buffer = buf; low.type = 'lowpass'; low.frequency.value = f.cut; place.pan.value = Math.random() * 1.4 - 0.7;
  src.connect(low); low.connect(place); place.connect(g); g.connect(gain(0.5, d.fader.rooms.dry)); g.connect(gain(1.2, d.fader.rooms.wet));
  src.start();
}
/** The background of a place, or null for none. `time` is the time of day in the simulation: at night, houses sound different. */
export function ambience(kind: string | null, weather = 'clear', time?: string) {
  askedFor = [kind, weather, time];
  if (!desk) return;
  const late = time === 'night' || time === 'evening', indoors = !!kind && !OUTSIDE.includes(kind);
  const name = !kind ? '' : kind !== 'room' && PLACES[kind] ? kind : late ? 'night' : 'room', key = kind ? `${name} ${weather}` : '';
  if (key === here) return;
  here = key;
  for (const p of playing) p.stop();
  playing = [];
  if (!kind) return;
  const place = PLACES[name];
  // Birds and crickets stop when it rains.
  for (const l of place.layers) if (!(weather === 'rain' && /birds|crickets/.test(l.loop))) void track(layer(l));
  if (weather === 'rain') void track(layer(kind === 'car' || kind === 'bus' ? { loop: 'rainin', loud: 0.6 } : indoors ? { loop: 'rainin', loud: 0.32, cut: 2600 } : { loop: 'rain', loud: 0.6 }));
  for (const f of place.far || []) {
    let timer: any;
    const next = () => { timer = setTimeout(() => { void distant(f); next(); }, (f.every[0] + Math.random() * (f.every[1] - f.every[0])) * 1000); };
    next();
    playing.push({ stop: () => clearTimeout(timer) });
  }
}
/** Starts the background that was asked for before there was any sound. */
export function again() { if (askedFor[0]) { here = ''; ambience(...askedFor); } }
