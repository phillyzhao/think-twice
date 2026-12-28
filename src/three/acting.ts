/**
 * What people do by themselves: breathe, shift their weight, move their hands while they talk, look away to think, nod while they
 * listen. All of it goes on top of the pose the script asked for. Everything is slow and small. One thing at a time, with pauses,
 * because real people mostly hold still.
 */
import * as THREE from 'three';
import { clamp, hash, lerp, rng } from '../core/dom';
import type { Ex } from './face';
import type { HandPose } from './hands';
import type { V3 } from './clay';
import { HandAt, POSES } from './poses';

export interface Situation {
  mood: string;
  energy: number;
  talking: boolean;
  listening: boolean;
  moving: boolean;
  /** Name of the pose. */
  arms: string;
  posture: string;
  amp: number;
  /** In the middle of a one-off action. */
  acting: boolean;
  old: boolean;
  kid: boolean;
  /** Sitting so high that the feet don't reach the floor. */
  dangling: boolean;
}

export interface Extra {
  lean: THREE.Vector3;
  head: THREE.Vector3;
  up: number;
  /** Which leg they stand on, -1 to 1. */
  weight: number;
  turn: number;
  breath: number;
  /** Looking somewhere else: to the side, down. */
  away: THREE.Vector2;
  face: Partial<Ex>;
  blink: boolean;
  /** Where each hand wants to go instead, one on top of the other, and for how much. Written for the left hand. */
  hand: Record<'L' | 'R', { at: HandAt; k: number }[]>;
  /** Sitting: where the feet go instead, from where they'd normally be. */
  feet: Record<'L' | 'R', V3>;
  /** The pose has been held long enough. */
  relax: boolean;
}

// ---------- gestures ----------
/** Everything is written for the left hand, the other one is its mirror. */
const G = (p: V3, f: V3, n: V3, h: HandPose, e: V3 = [0.6, -1, -0.15], more: Partial<HandAt> = {}): HandAt => ({
  in: 'chest', p, f, n, e, h, ...more
});

const REACH: Record<string, HandAt> = {
  /** Palm up, to the side: explaining. */
  offer: G([0.205, 0.185, 0.27], [0.22, 0.12, 1], [-0.35, 0.92, -0.1], 'open'),
  /** Loosely in front, keeping time. */
  beat: G([0.15, 0.2, 0.26], [-0.22, 0.3, 0.92], [-0.9, -0.1, -0.2], 'rest'),
  /** On the heart: this is about me, and I mean it. */
  self: G([0.03, 0.29, 0.17], [-0.92, 0.36, 0], [0, 0, -1], 'flat', [0.95, -0.75, 0.1], { on: true }),
  /** Brushed aside. */
  away: G([0.3, 0.215, 0.2], [0.75, 0.05, 0.65], [0.1, 0.5, -0.85], 'open'),
  /** Palms down: slow down, listen. */
  down: G([0.16, 0.185, 0.3], [-0.1, 0.05, 1], [0, -1, 0.12], 'flat'),
  finger: G([0.14, 0.24, 0.29], [-0.1, 0.55, 0.82], [-0.72, -0.55, 0.3], 'point'),
  /** Hands apart, up: look at all of this. */
  wide: G([0.27, 0.27, 0.23], [0.4, 0.45, 0.8], [-0.5, 0.7, 0.35], 'open'),
  fist: G([0.155, 0.22, 0.25], [-0.15, 0.4, 0.88], [-0.95, 0, -0.2], 'fist'),
  /** Fingers of both hands meet in front of the belly. */
  clasp: G([0.062, 0.085, 0.185], [-0.86, -0.28, 0.32], [-0.2, 0.55, -0.8], 'cup', [0.9, -0.7, -0.1]),
  /** The other hand holds this arm above the elbow. */
  holdarm: G([-0.06, 0.13, 0.17], [-0.95, 0.22, -0.2], [-0.2, 0, -1], 'grip', [0.95, -0.8, 0.1], { on: true }),
  neck: G([0.185, -0.16, -0.115], [-0.72, 0.5, -0.42], [-0.55, 0.05, 0.85], 'cup', [1, -0.1, -0.15], { in: 'head' }),
  brow: { ...POSES.cry.R, p: [0.045, 0.062, 0.012], f: [-0.5, 0.82, -0.05], n: [-0.1, -0.1, -1], e: [0.7, -1, 0.3] },
  mouth: G([0.034, -0.12, 0.018], [-0.42, 0.88, 0], [-0.1, 0, -1], 'cup', [0.65, -1, 0.25], { in: 'face', palm: true }),
  chin: G([0.03, -0.172, 0.012], [-0.34, 0.9, 0.1], [-0.2, 0.4, -0.88], 'hold', [0.6, -1, 0.2], { in: 'face', palm: true }),
  /** Pushes the glasses back up. */
  specs: G([0.142, -0.022, 0.012], [-0.3, 0.92, -0.1], [-0.85, -0.1, -0.5], 'point', [0.8, -0.9, 0.2], {
    in: 'face',
    palm: true
  }),
  /** Tucks a lock behind the ear. */
  tuck: G([0.172, -0.09, 0.105], [-0.12, 0.8, -0.6], [-0.95, 0, -0.25], 'cup', [0.7, -1, 0.35], { in: 'head' }),
  /** From the lap, small. */
  knee: G([0.17, 0.13, 0.31], [-0.05, 0.1, 1], [-0.45, 0.85, 0], 'rest'),
};

type Move = string;

// ---------- habits ----------
/**
 * What somebody's hands do when there's nothing to say. Everybody has their own two or three. A hand that isn't named just hangs,
 * or rests on the lap.
 */
interface Habit {
  L?: HandAt;
  R?: HandAt;
  lean?: V3;
  head?: V3;
}

/** Into the front pocket: the hand goes inside the leg, only the wrist shows. */
const inPocket = G([0.147, -0.088, 0.05], [-0.3, -1, -0.34], [-0.4, 0.1, -1], 'flat', [1, 0, -0.75]);

const onThigh = (x: number, y: number, f: V3, z = 0.012): HandAt => ({
  in: 'thigh', p: [x, y, z], palm: true, f, n: [0, 0, -1], e: [1, -0.4, -0.35], h: 'cup'
});

const STANDING: Record<string, Habit> = {
  pockets: { L: inPocket, R: inPocket },
  pocket: { R: inPocket },
  folded: {
    L: G([0.062, -0.022, 0.15], [-0.8, -0.58, 0.1], [0, 0.1, -1], 'cup', [1, -0.2, -0.4], { on: true }),
    R: G([0.05, -0.005, 0.178], [-0.86, -0.5, 0.05], [0, 0.1, -1], 'cup', [1, -0.2, -0.4], { on: true })
  },
  behind: {
    L: G([0.075, 0.0, -0.15], [-0.86, -0.5, -0.1], [0, 0, 1], 'cup', [1, 0, -1]),
    R: G([0.06, 0.03, -0.172], [-0.86, -0.5, -0.1], [0, 0, 1], 'cup', [1, 0, -1]),
    lean: [-0.02, 0, 0]
  },
  hip: { R: G([0.226, 0.075, -0.012], [-0.62, -0.42, 0.66], [-0.78, 0.1, -0.62], 'cup', [1, 0.1, -0.5]) },
  arm: { R: REACH.holdarm }
};

const SITTING: Record<string, Habit> = {
  folded: { L: onThigh(-0.075, 0.4, [-0.86, 0.5, 0]), R: onThigh(-0.07, 0.43, [-0.86, 0.5, 0], 0.036) },
  thighs: { L: onThigh(0.004, 0.72, [-0.14, 1, -0.06]), R: onThigh(0.004, 0.66, [-0.2, 1, -0.06]) },
  onknee: { L: onThigh(0, 0.94, [-0.2, 0.85, -0.45]) },
  /** Leaning in, elbows on the thighs, hands together. */
  forward: {
    L: { ...onThigh(-0.088, 0.9, [-0.62, 0.6, -0.35]), n: [-0.72, -0.35, -0.3], e: [1, -0.7, 0.1] },
    R: { ...onThigh(-0.088, 0.93, [-0.62, 0.6, -0.35]), n: [-0.72, -0.35, -0.3], e: [1, -0.7, 0.1] },
    lean: [0.26, 0, 0], head: [-0.05, 0, 0]
  },
  /** Back, one arm loose on the lap. */
  back: { L: onThigh(0.012, 0.5, [-0.3, 1, -0.05]), lean: [-0.07, 0.03, 0.02] },
};

/** Where the feet go when somebody shifts in their seat: [left, right], in meters from the usual place. */
const FEET: [V3, V3][] = [
  [[0, 0, 0], [0, 0, 0]], [[0, 0, 0.08], [0, 0, -0.022]], [[0, 0, -0.022], [0, 0, 0.08]], [[0.035, 0, 0.05], [-0.03, 0, 0.065]],
  [[0.04, 0, 0.035], [0.045, 0, 0.02]]
];

export const HABITS = { standing: Object.keys(STANDING), sitting: Object.keys(SITTING) };

/** What this person does with their hands. */
export interface Manners {
  stand: string[];
  sit: string[];
  /** Small things in between: rubbing the neck, pushing up the glasses. */
  fidget: Move[];
}

/**
 * What the hands do in each mood: single gestures, ones with both hands, how often (0 to 1), and where the hands like to be in
 * between.
 */
interface Way {
  one: Move[];
  two: Move[];
  often: number;
  idle?: Move;
  idleOne?: boolean;
  idleShare?: number;
  /** Seconds between breaths. */
  breath: number;
  /** How much of the time they look you in the eye while they talk. */
  gaze: number;
  lean?: number;
  up?: number;
}

const way = (one: string, two: string, often: number, breath: number, gaze: number, more: Partial<Way> = {}): Way => ({
  one: one.split(' ').filter(Boolean) as Move[], two: two.split(' ').filter(Boolean) as Move[], often, breath, gaze, ...more
});

const NERVES = way('beat self neck', 'clasp', 0.55, 2.9, 0.5, { idle: 'clasp', idleShare: 0.65, up: 0.014 });
const LOW = way('beat self', 'clasp', 0.22, 5, 0.42, { idle: 'clasp', idleShare: 0.4, lean: 0.04, up: -0.014 });
const HARD = way('finger beat down away', 'down wide', 0.7, 3, 0.92, { lean: 0.035, up: 0.01 });
const BRIGHT = way('offer beat self wide', 'wide offer', 0.8, 3.6, 0.74);

const WAYS: Record<string, Way> = {
  neutral: way('offer beat beat', 'offer', 0.45, 4.4, 0.68), warm: way('offer self beat', 'offer', 0.5, 4.6, 0.8), happy: BRIGHT,
  excited: way('wide offer beat', 'wide wide offer', 1, 2.8, 0.82),
  proud: way('self offer beat', 'wide', 0.5, 4.4, 0.78, { lean: -0.03 }),
  amused: way('offer away beat', 'offer', 0.55, 4, 0.72), playful: way('away offer finger', 'wide', 0.75, 3.8, 0.74),
  hopeful: way('offer self', 'clasp offer', 0.5, 3.8, 0.76),
  relieved: way('self offer', 'offer', 0.4, 5.4, 0.6, { up: -0.012 }),
  calm: way('down offer beat', 'down', 0.3, 5.4, 0.74), thoughtful: way('beat mouth offer', 'offer', 0.36, 4.8, 0.34),
  curious: way('offer beat', 'offer', 0.45, 4.2, 0.82, { lean: 0.035 }),
  confused: way('offer away', 'offer wide', 0.6, 4, 0.52),
  surprised: way('self wide', 'wide', 0.6, 3.2, 0.9, { lean: -0.03, up: 0.014 }),
  shocked: way('mouth self', '', 0.45, 2.8, 0.88, { lean: -0.045, up: 0.02 }),
  nervous: NERVES, anxious: { ...NERVES, often: 0.7, breath: 2.4, gaze: 0.46 },
  afraid: way('self mouth', 'clasp', 0.4, 2.1, 0.62, { idle: 'clasp', idleShare: 0.8, lean: -0.05, up: 0.03 }),
  embarrassed: way('neck brow beat', 'clasp', 0.6, 4, 0.34, { idle: 'holdarm', idleOne: true, idleShare: 0.55, up: 0.01 }),
  ashamed: { ...LOW, one: ['neck', 'brow'], gaze: 0.2 },
  guilty: { ...LOW, one: ['neck', 'beat', 'self'], often: 0.35, gaze: 0.28 }, sad: LOW,
  hurt: way('self beat', 'clasp', 0.36, 4.4, 0.52, { idle: 'holdarm', idleOne: true, idleShare: 0.6, lean: 0.02 }),
  crying: { ...LOW, one: ['self', 'brow', 'mouth'], breath: 2.2, often: 0.34 }, grieving: { ...LOW, often: 0.12, breath: 5.6 },
  numb: way('beat', '', 0.06, 5.8, 0.36, { up: -0.012 }),
  tired: way('brow neck away beat', '', 0.28, 5.8, 0.48, { lean: 0.045, up: -0.018 }),
  pained: way('brow self', '', 0.3, 2.6, 0.4, { lean: 0.06, idle: 'holdarm', idleOne: true, idleShare: 0.7 }),
  annoyed: way('away beat offer', 'offer', 0.6, 3.8, 0.68), angry: HARD,
  furious: { ...HARD, one: ['finger', 'fist', 'away'], two: ['wide', 'down'], often: 1, breath: 2, lean: 0.06 },
  cold: way('beat', '', 0.1, 5, 0.86, { lean: -0.02 }),
  contempt: way('away', '', 0.25, 4.8, 0.7, { lean: -0.03 }),
  disgust: way('away', '', 0.35, 4, 0.5, { lean: -0.04 }),
  suspicious: way('beat finger', '', 0.25, 4.4, 0.85), stern: way('down finger beat', 'down', 0.45, 4.2, 0.92),
  sarcastic: way('away offer', 'offer', 0.6, 4.2, 0.6),
  pleading: way('self offer', 'clasp offer', 0.85, 2.8, 0.9, { lean: 0.055, idle: 'clasp', idleShare: 0.7 }),
  jealous: way('beat away', '', 0.4, 3.6, 0.45), drunk: way('offer away wide', 'wide', 0.8, 4.4, 0.6),
  bored: way('away', '', 0.14, 5.4, 0.3),
  flirty: way('offer neck self', '', 0.45, 4.2, 0.78, { lean: 0.03 }),
  smug: way('offer away', 'offer', 0.45, 4.6, 0.74, { lean: -0.035 })
};

/** Poses that leave the hands free. */
const FREE = new Set(['rest', 'sitrest', 'lean', 'floorrest', 'floorhug']);

/** Moods that keep a face shut, make it hard, or leave room for a smile. */
const SHUT = /^(cold|numb|furious|contempt|grieving|disgust)$/;
const HARSH = /^(angry|annoyed|suspicious|stern|jealous|sarcastic)$/;
const OPEN = /^(warm|happy|amused|playful|relieved|proud|calm|hopeful|neutral|curious|flirty)$/;
const SLOW = new Set<Move>(['self', 'neck', 'brow', 'mouth', 'chin', 'specs', 'tuck']);
type Side = 'L' | 'R';
const SIDES: Side[] = ['L', 'R'];
const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Something that swells and fades again: a nod, a glance, a raised brow. */
class Swell {
  t = 9;
  d = 1;
  size = 0;
  private hold = 0.4;

  go(size: number, d: number, hold = 0.4) {
    this.t = 0;
    this.d = d;
    this.size = size;
    this.hold = hold;
  }

  at(dt: number) {
    if (this.t >= this.d) return 0;
    this.t += dt;
    const q = this.t / this.d, e = (1 - this.hold) / 2;
    return this.size * ss(0, e, q) * ss(1, 1 - e, q);
  }

  get on() { return this.t < this.d; }
}

const system = matchMedia('(prefers-reduced-motion: reduce)');

export class Actor {
  /**
   * Less motion, please. People still breathe, blink, nod and talk with their hands, but they don't sway, bounce or swing their
   * legs. The settings page has its own switch for this (ui/shell.ts).
   */
  static calm: () => boolean = () => system.matches;

  private r: () => number;
  private t = 0;
  private air = 0;
  private held = 0;
  private side = 1;
  private weight = 0;
  private weightTo = 0;
  private turn = 0;
  private turnTo = 0;
  private nextShift = 3;
  private tilt = 0;
  private tiltTo = 0;
  private nextTilt = 2;
  private leanV = 0;
  private upV = 0;

  private look = new THREE.Vector2();
  private lookTo = new THREE.Vector2();
  private lookLeft = 0;
  private nextLook = 3;
  private nod = 9;
  private nodSize = 0;
  private nodN = 2;
  private nextNod = 2;
  private brow = new Swell();
  private lips = new Swell();
  private smile = new Swell();
  private nextFace = 3;
  private loud = 0;
  private quiet = 0;
  private beatV = 0;

  private g: { L: Move | null; R: Move | null; t: number; rise: number; hold: number; fall: number; shift: V3 } | null = null;
  private nextG = 0.5;
  private last = '';
  private was = false;
  private stirV = 0;

  private habit: Habit | null = null;
  private habitName = '';
  private want = '';
  private habitK = 0;
  private nextHabit = 2;
  private nextFidget = 8;
  private feet = FEET[0];
  private step = 1;
  private from = { L: [0, 0, 0] as V3, R: [0, 0, 0] as V3 };
  private seat = 0;
  private seatTo = 0;
  private sat = false;
  private o: Extra = {
    lean: new THREE.Vector3(), head: new THREE.Vector3(), up: 0, weight: 0, turn: 0, breath: 0, away: new THREE.Vector2(),
    face: {}, blink: false, hand: { L: [], R: [] }, feet: { L: [0, 0, 0], R: [0, 0, 0] }, relax: false
  };

  constructor(
    public lively: number,
    seed: string,
    private manners: Manners = { stand: ['folded'], sit: ['folded', 'thighs'], fidget: ['neck'] }
  ) {
    this.r = rng(hash(seed) ^ 0x51ab);
    this.t = this.r() * 30;
    this.air = this.r() * 6;
    this.nextShift = 2 + this.r() * 6;
    this.nextLook = 2 + this.r() * 4;
    this.nextNod = 1 + this.r() * 3;
    this.side = this.r() > 0.5 ? 1 : -1;
    this.weight = this.weightTo = this.side * (0.35 + 0.4 * this.r());
    this.nextHabit = 0.5 + this.r() * 5;
    this.nextFidget = 5 + this.r() * 18;
  }

  /** The script asked for a new pose. */
  posed() {
    this.held = 0;
    this.g = null;
    this.habitK = 0;
    this.nextG = 0.7 + this.r() * 0.6;
    this.nextHabit = 2.5 + this.r() * 5;
  }

  /** Small life in the fingers. */
  stir(left: boolean) {
    return this.stirV * (left ? 0.8 : 1) + 0.025 * Math.sin(this.t * 0.8 + (left ? 0 : 2.2));
  }

  update(dt: number, s: Situation): Extra {
    const o = this.o, W = WAYS[s.mood] || WAYS.neutral, r = this.r;
    const t = (this.t += dt);
    const k = (x: number) => 1 - Math.exp(-dt * x);
    const free = FREE.has(s.arms) && !s.acting && !s.moving;
    const busy = s.acting || s.moving;

    o.lean.set(0, 0, 0);
    o.head.set(0, 0, 0);
    o.face = {};
    o.blink = false;
    o.relax = false;
    o.hand.L.length = o.hand.R.length = 0;
    const temper = 0.45 + 0.8 * this.lively;

    // breath: deeper when somebody's worn out or upset, quicker when they're scared or furious
    this.air += (dt / W.breath) * Math.PI * 2;
    const deep = W.breath < 2.7 ? 1.35 : W.breath > 5 ? 1.25 : 0.9;
    o.breath = Math.sin(this.air) * deep;
    o.lean.x += 0.0055 * Math.sin(this.air) * deep;

    // on the other leg, now and then
    if ((this.nextShift -= dt) < 0) {
      this.side = -this.side;
      const calm = s.mood === 'cold' || s.mood === 'numb' || s.mood === 'stern';
      this.weightTo = this.side * (calm ? 0.25 : 0.45 + 0.55 * r());
      this.turnTo = (r() - 0.5) * 0.14;
      this.nextShift = (calm ? 10 : W.breath < 3 ? 3 : 4.5) + r() * 6;
      if (s.posture === 'sit') this.shiftSeat(calm);
    }

    this.weight = lerp(this.weight, this.weightTo, k(1.5));
    this.turn = lerp(this.turn, this.turnTo, k(1.2));
    o.weight = this.weight;
    o.turn = this.turn;

    // how the mood sits in the back and shoulders
    this.leanV = lerp(this.leanV, (W.lean || 0) + (s.listening ? 0.025 : 0), k(1.8));
    this.upV = lerp(this.upV, W.up || 0, k(1.8));
    o.lean.x += this.leanV;
    o.up = this.upV;

    if ((this.nextTilt -= dt) < 0) {
      this.tiltTo = (r() - 0.5) * (s.listening ? 0.13 : 0.07);
      this.nextTilt = 3.5 + r() * 5;
    }
    this.tilt = lerp(this.tilt, this.tiltTo, k(1.6));
    o.head.z += this.tilt;
    o.head.y += 0.012 * Math.sin(t * 0.43);

    const calm = Actor.calm();

    if (s.mood === 'drunk' && !calm) {
      o.lean.z += 0.055 * Math.sin(t * 1.1);
      o.weight += 0.8 * Math.sin(t * 1.1 + 0.4);
      o.head.z += 0.05 * Math.sin(t * 0.9 + 1);
    }

    if (s.mood === 'excited' && !busy && !calm && s.posture === 'stand')
      o.lean.x += 0.014 * Math.sin(t * 5.2) * (0.5 + 0.5 * Math.sin(t * 0.8));

    // the voice: where it's strong, the head and the hand go with it
    this.loud = lerp(this.loud, s.talking ? s.amp : 0, k(16));
    this.quiet = lerp(this.quiet, s.talking ? s.amp : 0, k(2.2));
    const stress = clamp((this.loud - this.quiet) * 2.6);
    this.beatV = lerp(this.beatV, stress, k(stress > this.beatV ? 11 : 4.5));

    if (s.talking) {
      const e = 0.45 + 0.55 * s.energy;
      o.head.x += 0.05 * this.beatV * e;
      o.face.by = 0.2 * this.beatV * e;
      o.head.y += 0.035 * e * Math.sin(t * 1.3) * Math.sin(t * 0.47 + 1);
    }

    if (s.talking && !this.was) {
      this.nextG = Math.min(this.nextG, 0.2 + r() * 0.5);
      // People look away while they find the first words
      if (r() > W.gaze - 0.25) this.glance(W, 0.5 + r() * 0.8);
    }

    this.was = s.talking;

    this.eyes(dt, s, W);
    if (!busy) {
      if (s.listening) this.attend(dt, s);
      if (!s.talking) this.mien(dt, s);
    }
    o.away.copy(this.look);

    // nods, already on their way
    if (this.nod < 1) {
      this.nod = Math.min(1, this.nod + dt / (0.34 * this.nodN));
      o.head.x += this.nodSize * (0.5 - 0.5 * Math.cos(this.nod * Math.PI * 2 * this.nodN)) * (1 - 0.45 * this.nod);
    }
    o.face.by = (o.face.by || 0) + this.brow.at(dt);
    o.face.pr = this.lips.at(dt);
    const sm = this.smile.at(dt);
    if (sm) {
      o.face.sm = sm;
      o.face.lo = sm * 0.5;
    }

    if (s.posture === 'sit') this.seated(dt, s);

    if (free) this.hands(dt, s, W, temper);
    else {
      this.g = null;
      this.habitK = 0;
      this.stirV = lerp(this.stirV, 0, k(3));
    }

    // a pose somebody was put in doesn't last forever
    this.held += dt * (s.talking || s.listening ? 1 : 0.3);
    const p = POSES[s.arms];
    if (p?.lasts && !s.moving && this.held > 2 + p.lasts * 3.4) o.relax = true;
    return o;
  }

  private glance(W: Way, d: number) {
    const down = W.gaze < 0.4 ? 0.34 : 0.1;
    const a = (this.r() > 0.5 ? 1 : -1) * (0.22 + 0.3 * this.r());
    this.lookTo.set(a, down * (0.5 + this.r()) - (W.gaze > 0.5 && this.r() > 0.6 ? 0.22 : 0));
    this.lookLeft = d;
  }

  /** Where the eyes go. Mostly to the other person, more so while listening. With nothing going on, they wander. */
  private eyes(dt: number, s: Situation, W: Way) {
    const r = this.r, idle = !s.talking && !s.listening;
    if (idle) this.nextLook = Math.min(this.nextLook, 4);

    if (this.lookLeft > 0) {
      this.lookLeft -= dt;
      if (this.lookLeft <= 0) {
        this.lookTo.set(0, 0);
        this.nextLook = idle ? 1.2 + r() * 2.6 : (s.listening ? 5 : 1.6 + 5 * W.gaze) + r() * 4;
        if (r() < 0.6) this.o.blink = true;
      }
    } else if ((this.nextLook -= dt) < 0 && !s.acting) {
      const long = idle ? 0.9 + r() * 0.9 : s.listening ? 0.6 : 0.7 + 1.3 * (1 - W.gaze);
      this.glance(W, long + r() * 0.9);
      if (s.listening) {
        this.lookTo.multiplyScalar(0.7);
        this.lookTo.y = 0.22 + 0.1 * r();
      }
      if (r() < 0.5) this.o.blink = true;
    }

    this.look.lerp(this.lookTo, 1 - Math.exp(-dt * 7));
  }

  /** Somebody's talking to them: nod now and then. */
  private attend(dt: number, s: Situation) {
    const r = this.r;
    if ((this.nextNod -= dt) > 0) return;
    const shut = SHUT.test(s.mood), hard = HARSH.test(s.mood);
    this.nextNod = (shut ? 11 : hard ? 7 : 3.2) + r() * 4.5;
    if (shut && r() < 0.6) return;
    this.nod = 0;
    this.nodN = r() > 0.55 ? 2 : 1;
    this.nodSize = (hard ? 0.045 : 0.075) + 0.045 * r();
    if (r() > 0.5) this.o.blink = true;
  }

  /** What goes over a face by itself: a raised brow, lips pressed together, almost a smile. */
  private mien(dt: number, s: Situation) {
    const r = this.r;
    if ((this.nextFace -= dt) > 0) return;
    this.nextFace = (s.listening ? 3 : 4) + r() * 4.5;
    const q = r(), hard = HARSH.test(s.mood);
    if (q < 0.4) this.brow.go((hard ? -0.2 : 0.24) + 0.12 * r(), 0.7 + r() * 0.5);
    else if (q < 0.7) this.lips.go(0.5 + 0.3 * r(), 0.9 + r() * 0.7);
    else if (OPEN.test(s.mood)) this.smile.go(0.2 + 0.18 * r(), 1.3 + r());
    else this.brow.go(0.16, 0.8);
  }

  /** Nobody sits still for long: a little forward, back or to one side, and the feet go somewhere else. */
  private seated(dt: number, s: Situation) {
    const o = this.o, t = this.t;
    this.seat = lerp(this.seat, this.seatTo, 1 - Math.exp(-dt * 1.5));
    o.lean.x += this.seat;
    o.lean.y += this.turn * 0.5;
    o.lean.z += this.weight * 0.03;

    if (s.dangling) {
      // a child on a grown-up's chair swings its legs
      const a = s.kid && !Actor.calm() ? 0.012 + 0.085 * s.energy : 0.008;
      o.feet.L = [0, 0, a * Math.sin(t * 2.7)];
      o.feet.R = [0, 0, a * Math.sin(t * 2.7 + 2.5)];
      return;
    }

    this.step = Math.min(1, this.step + dt / 0.55);
    const e = ss(0, 1, this.step), up = 0.02 * Math.sin(Math.PI * this.step);
    for (const q of SIDES) {
      const from = this.from[q], to = this.feet[q === 'L' ? 0 : 1];
      o.feet[q] = [lerp(from[0], to[0], e), up, lerp(from[2], to[2], e)];
    }
  }

  /** Time to sit differently. */
  private shiftSeat(calm: boolean) {
    const r = this.r;
    this.seatTo = (r() - 0.55) * (calm ? 0.05 : 0.12);
    if (r() > 0.6) return;
    for (const q of SIDES) this.from[q] = [...this.o.feet[q]];
    this.feet = FEET[Math.floor(r() * FEET.length)];
    this.step = 0;
  }

  /**
   * Gestures come one at a time: up, a beat or two, and down again. In between the hands are where this person likes to keep
   * them.
   */
  private hands(dt: number, s: Situation, W: Way, temper: number) {
    const r = this.r;
    this.stirV = lerp(this.stirV, s.talking ? 0.12 * this.beatV : 0, 1 - Math.exp(-dt * 6));
    this.keep(dt, s, W);

    // hands behind the back have to come out to the side before they can do anything in front
    const tied = this.habitName === 'behind' && this.habitK > 0.25;

    const g = this.g;

    if (g) {
      const end = g.rise + g.hold;
      g.t += dt;

      if (g.t > end + g.fall) {
        this.g = null;
        this.nextG = (0.35 + 2.4 * (1 - W.often * Math.min(1, temper))) * (0.6 + 0.9 * r());
        return;
      }

      // it stays up a little longer while the voice is strong
      if (g.t > g.rise && g.t < end && s.talking && this.beatV > 0.5 && g.hold < 1.7) g.hold += dt * 0.5;
      const k = ss(0, g.rise, g.t) * ss(end + g.fall, end, g.t);
      for (const q of SIDES) if (g[q]) this.put(q, g[q]!, k, g.shift, s.posture !== 'stand');
    } else if (s.talking) {
      if ((this.nextG -= dt) > 0 || tied) return;
      if (r() > W.often * temper * 1.25 + 0.12) this.nextG = 0.8 + r() * 1.2;
      else this.start(W, temper);
    } else if ((this.nextFidget -= dt) < 0 && !tied) this.fidget(s, W);
  }

  /** Where the hands stay. A mood can decide it, because scared people hold on to themselves. Otherwise it's habit. */
  private keep(dt: number, s: Situation, W: Way) {
    const r = this.r, sit = s.posture === 'sit', up = s.posture === 'stand';

    if (sit !== this.sat) {
      this.sat = sit;
      this.habitName = this.want = '';
      this.habit = null;
      this.habitK = 0;
      this.nextHabit = 0.3 + r() * 2;
    }

    if ((this.nextHabit -= dt) < 0) {
      this.nextHabit = 6 + r() * 12;
      const mine = sit ? this.manners.sit : up ? this.manners.stand : [];
      if (W.idle) this.want = r() < (W.idleShare ?? 0.5) && !(sit && W.idle === 'holdarm') ? W.idle : '';
      else this.want = r() < 0.8 ? mine[Math.floor(r() * mine.length)] || '' : '';
    }

    if (s.talking && this.want === 'behind') this.want = '';

    // one has to be over before the next one starts
    const over = this.habitName !== this.want;
    this.habitK = lerp(this.habitK, over ? 0 : 1, 1 - Math.exp(-dt * (over ? 3.6 : 2.6)));

    if (over && this.habitK < 0.03) {
      this.habitK = 0;
      this.habitName = this.want;
      const m = REACH[this.want];
      this.habit = m ? (W.idleOne ? { R: m } : { L: m, R: m }) : (sit ? SITTING : STANDING)[this.want] || null;
    }

    const h = this.habit, k = ss(0, 1, this.habitK);
    if (!h || k < 0.01) return;
    const rub = REACH[this.habitName] ? 0.006 * Math.sin(this.t * 2.1) * (W.breath < 3 ? 1 : 0.4) : 0;
    const out = this.habitName === 'behind' ? 0.2 * Math.sin(Math.PI * k) : 0;

    for (const q of SIDES) {
      const at = h[q];
      if (at)
        this.o.hand[q].push({
          at: rub || out ? { ...at, p: [at.p[0] + out, at.p[1] + (q === 'L' ? -rub : rub), at.p[2]] } : at,
          k
        });
    }

    if (h.lean) this.o.lean.add(new THREE.Vector3(...h.lean).multiplyScalar(k));
    if (h.head) this.o.head.add(new THREE.Vector3(...h.head).multiplyScalar(k));
  }

  private start(W: Way, temper: number) {
    const r = this.r;
    const both = W.two.length > 0 && r() < 0.16 + 0.3 * W.often * this.lively;
    const list = both ? W.two : W.one;
    if (!list.length) {
      this.nextG = 1.5;
      return;
    }
    let m = list[Math.floor(r() * list.length)];
    if (m === this.last && list.length > 1) m = list[(list.indexOf(m) + 1) % list.length];
    this.last = m;
    const slow = SLOW.has(m), right = r() < 0.68;

    this.g = {
      L: both || !right ? m : null, R: both || right ? m : null, t: 0, rise: (slow ? 0.62 : 0.4) + 0.14 * r(),
      hold: (slow ? 0.9 : 0.32) + 0.75 * r(), fall: (slow ? 0.75 : 0.55) + 0.2 * r(),
      shift: [(r() - 0.5) * 0.05, (r() - 0.45) * 0.055 * temper, (r() - 0.5) * 0.04]
    };
  }

  /** Small things people do without noticing: rub the neck, push the glasses up, tuck some hair away. */
  private fidget(s: Situation, W: Way) {
    const r = this.r, list = this.manners.fidget;
    this.nextFidget = ((15 + r() * 20) / (0.6 + this.lively)) * (W.breath < 3 ? 0.55 : 1);
    if (!list.length || SHUT.test(s.mood) || s.mood === 'stern') return;
    const m = list[Math.floor(r() * list.length)], right = r() < 0.7;
    this.g = {
      L: right ? null : m, R: right ? m : null, t: 0, rise: 0.62 + 0.1 * r(), hold: 0.45 + 0.8 * r(), fall: 0.75,
      shift: [0, 0, 0]
    };
  }

  /** Hands start from the lap when somebody's sitting, so there they're held a little higher. */
  private put(q: Side, m: Move, k: number, d: V3, sit: boolean) {
    const a = REACH[m], b = this.beatV;
    if (a.in !== 'chest' || a.on) {
      this.o.hand[q].push({ at: a, k });
      return;
    }
    const p: V3 = [a.p[0] + d[0], a.p[1] + d[1] - 0.026 * b + (sit ? 0.045 : 0), a.p[2] + d[2] + 0.012 * b + (sit ? 0.035 : 0)];
    this.o.hand[q].push({ at: { ...a, p }, k });
  }
}

/** What somebody has to do with their hands: written down for the regulars (cast.ts), picked by name for everybody else. */
export function mannersOf(
  o: { seed: string; age: string; fem: number; pockets: boolean; glasses: boolean; loose: boolean; covered: boolean; formal: boolean },
  own: Partial<Manners> = {}
): Manners {
  const r = rng(hash(o.seed) ^ 0x2f1d);
  const pick = (l: string[], n: number) => {
    const from = l.slice(), out: string[] = [];
    while (from.length && out.length < n) out.push(from.splice(Math.floor(r() * from.length), 1)[0]);
    return out;
  };

  const kid = o.age === 'kid' || o.age === 'baby';
  const old = o.age === 'old' || o.age === 'older';

  const stand =
    kid
      ? ['behind', 'folded']
      : [
        'folded', 'hip', ...(o.pockets ? ['pockets', 'pocket', 'pocket'] : ['folded']),
        ...(o.formal || (old && o.fem < 0.5) ? ['behind'] : []), ...(o.fem > 0.5 ? ['arm'] : [])
      ];

  const sit = kid ? ['thighs', 'folded'] : ['folded', 'thighs', 'onknee', ...(o.fem > 0.5 ? ['folded'] : ['forward', 'back'])];
  const fidget =
    o.covered ? ['chin'] :
    kid ? ['neck'] :
    ['neck', 'chin', ...(o.glasses ? ['specs', 'specs'] : []), ...(o.loose ? ['tuck', 'tuck'] : [])];
  return { stand: own.stand || pick(stand, 2), sit: own.sit || pick(sit, 3), fidget: own.fidget || (pick(fidget, 3) as Move[]) };
}
