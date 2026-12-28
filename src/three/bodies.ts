/**
 * Bodies and what they wear. There are no stiff limbs: every sleeve, trouser leg and hem is a sheet that is laid out again for
 * each frame, along the bones. That's why nothing pokes through. A coat or a dress is always drawn around wherever the two legs
 * are right now.
 *
 * The bones are in "body" space: meters, before the person is scaled, feet on y = 0, x to their left, z to the front. Clothes are
 * measured on a person standing straight: y = 0 at the middle of the hips, 0.5 at the bottom of the neck, below 0 along the legs.
 */
import * as THREE from 'three';
import { Clay, clamp01, curve, Flap, mixn, Sheet, soft, TAU } from './clay';
import { mixc } from './face';
import { canvasTex } from './looks';
import { rng } from '../core/dom';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export interface Build {
  /** Length of legs and upper body, compared to an average adult. */
  leg: number;
  torso: number;
  /** Half the width at the shoulder joints, the waist and the hips. */
  shoulders: number;
  waist: number;
  hips: number;
  /** How deep the chest is (1 is normal), then how far bust, belly and seat stand out (0 to 1). */
  chest: number;
  bust: number;
  belly: number;
  seat: number;
  /** Thickness of arms and legs. */
  limb: number;
  thigh: number;
  /** Length and half the thickness of the neck. */
  neck: number;
  neckW: number;
  /** How bent the upper back is, and how much the shoulders hang (0 square, 1 sloping). */
  stoop: number;
  slope: number;
  head: number;
  hand: number;
  foot: number;
}

export const BUILD: Build = {
  leg: 1, torso: 1, shoulders: 0.178, waist: 0.138, hips: 0.15, chest: 1, bust: 0, belly: 0.1, seat: 0.3, limb: 1, thigh: 1,
  neck: 0.075, neckW: 0.056, stoop: 0.05, slope: 0.5, head: 1, hand: 1, foot: 1
};

/** Upper arm, forearm, thigh, shin, and how high the ankle is. */
export const BONE = { arm: 0.262, fore: 0.246, thigh: 0.362, shin: 0.355, ankle: 0.066, joint: 0.035 };
export const standHip = (b: Build) => BONE.ankle + (BONE.thigh + BONE.shin) * b.leg * 0.9985 + BONE.joint;

/** The outline of the body at every height: half width, depth to the front and to the back. */
export interface Outline {
  a: (y: number) => number;
  f: (y: number) => number;
  b: (y: number) => number;
  p: number;
}

export function outline(b: Build): Outline {
  const { hips: H, waist: W, shoulders: S, chest: C, belly: L, bust: B, seat: Q } = b;
  const drop = 0.012 * b.slope;
  return {
    a: curve([
      [-0.14, H * 0.93], [-0.06, H], [0, H * 0.985], [0.06, mixn(H, W, 0.55) + 0.012 * L], [0.13, W + 0.03 * L],
      [0.2, mixn(W, S * 0.92, 0.32) + 0.026 * L], [0.28, mixn(W, S * 0.92, 0.72) + 0.008 * L], [0.345, S * 0.94],
      [0.4, S * 0.945], [0.43 - drop, S * 0.865], [0.458 - drop * 0.6, S * 0.69], [0.481, S * 0.45 + 0.012],
      [0.5, b.neckW + 0.008], [0.52, b.neckW + 0.003]
    ]),
    f: curve([
      [-0.14, 0.096], [-0.06, 0.1 + 0.03 * L], [0, 0.1 + 0.072 * L], [0.06, 0.098 + 0.112 * L], [0.13, 0.096 + 0.132 * L],
      [0.2, 0.1 + 0.108 * L + 0.012 * B], [0.27, 0.106 * C + 0.055 * L + 0.043 * B], [0.32, 0.109 * C + 0.02 * L + 0.054 * B],
      [0.38, 0.101 * C + 0.026 * B], [0.43, 0.08 * C + 0.004 * B], [0.47, 0.062], [0.5, 0.052], [0.52, 0.05]
    ]),
    b: curve([
      [-0.14, 0.098 + 0.014 * Q], [-0.06, 0.11 + 0.036 * Q], [0, 0.106 + 0.026 * Q], [0.06, 0.091 + 0.006 * Q],
      [0.13, 0.085 + 0.012 * L], [0.2, 0.09 + 0.012 * L], [0.28, 0.1 * C], [0.35, 0.108 * C], [0.41, 0.104 * C],
      [0.45, 0.088 * C], [0.475, 0.073], [0.5, 0.062], [0.52, 0.058]
    ]),
    p: 2.4
  };
}

const TILE = 0.25;
const pw = (x: number, k: number) => (x < 0 ? -Math.pow(-x, k) : Math.pow(x, k));

// ---------- the bones of this frame ----------
export type Side = 'L' | 'R';
const STOPS = [0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.5, 0.56];

/** The back: bends in the middle instead of folding at the hips. */
export class Spine {
  p = STOPS.map(() => v());
  x = STOPS.map(() => v());
  y = STOPS.map(() => v());
  z = STOPS.map(() => v());
  q = STOPS.map(() => new THREE.Quaternion());
  breath = 0;
  private e = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private b: Build) { }

  set(hip: THREE.Vector3, hq: THREE.Quaternion, lean: THREE.Vector3, breath: number) {
    this.breath = breath;

    for (let i = 0; i < STOPS.length; i++) {
      const s = STOPS[i], w = soft(-0.03, 0.36, s), u = soft(0.16, 0.47, s);
      this.e.set(lean.x * w + this.b.stoop * u, lean.y * w, lean.z * w);
      this.q[i].setFromEuler(this.e).premultiply(hq);
      this.x[i].set(1, 0, 0).applyQuaternion(this.q[i]);
      this.y[i].set(0, 1, 0).applyQuaternion(this.q[i]);
      this.z[i].set(0, 0, 1).applyQuaternion(this.q[i]);
    }

    this.p[0].copy(hip);
    for (let i = 1; i < STOPS.length; i++) {
      const d = ((STOPS[i] - STOPS[i - 1]) * this.b.torso) / 2;
      this.p[i].copy(this.p[i - 1]).addScaledVector(this.y[i - 1], d).addScaledVector(this.y[i], d);
    }
  }

  /** Which two stops a height lies between. */
  static where(y: number): [number, number] {
    let i = 0;
    while (i < STOPS.length - 2 && y > STOPS[i + 1]) i++;
    return [i, (y - STOPS[i]) / (STOPS[i + 1] - STOPS[i])];
  }

  /** Where a point of the straight body is now. */
  point(x: number, y: number, z: number, o: THREE.Vector3) {
    const [i, t] = Spine.where(y), u = 1 - t, a = this.p[i], b = this.p[i + 1];
    const X = this.x[i], X2 = this.x[i + 1], Z = this.z[i], Z2 = this.z[i + 1];
    return o.set(
      a.x * u + b.x * t + (X.x * u + X2.x * t) * x + (Z.x * u + Z2.x * t) * z,
      a.y * u + b.y * t + (X.y * u + X2.y * t) * x + (Z.y * u + Z2.y * t) * z,
      a.z * u + b.z * t + (X.z * u + X2.z * t) * x + (Z.z * u + Z2.z * t) * z
    );
  }
}

export interface Bones {
  hip: THREE.Vector3;
  hipQ: THREE.Quaternion;
  spine: Spine;
  /** For each side: shoulder, elbow, wrist, which way the elbow points. */
  arm: Record<Side, { s: THREE.Vector3; e: THREE.Vector3; w: THREE.Vector3; pole: THREE.Vector3 }>;
  leg: Record<Side, { h: THREE.Vector3; k: THREE.Vector3; a: THREE.Vector3 }>;
  /** Bottom of the skull, and which way the head points. */
  head: { at: THREE.Vector3; q: THREE.Quaternion };
}

/** A line through a joint with a round bend instead of a corner. */
class Bend {
  a = v();
  b = v();
  c = v();
  d1 = v();
  d2 = v();
  l1 = 1;
  l2 = 1;

  constructor(private r: number) { }

  set(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
    this.a.copy(a);
    this.b.copy(b);
    this.c.copy(c);
    this.d1.subVectors(b, a);
    this.l1 = this.d1.length() || 1e-4;
    this.d1.divideScalar(this.l1);
    this.d2.subVectors(c, b);
    this.l2 = this.d2.length() || 1e-4;
    this.d2.divideScalar(this.l2);
  }

  /** Position and direction at s meters from the start (less than 0 runs on backwards). */
  at(s: number, p: THREE.Vector3, t: THREE.Vector3) {
    const e = s - this.l1, r = this.r;
    if (e < -r) {
      p.copy(this.a).addScaledVector(this.d1, s);
      t.copy(this.d1);
    } else if (e > r) {
      p.copy(this.b).addScaledVector(this.d2, e);
      t.copy(this.d2);
    } else {
      const k = (e + r) / (2 * r), u = 1 - k;
      p.copy(this.b).addScaledVector(this.d1, -r * u * u).addScaledVector(this.d2, r * k * k);
      t.copy(this.d1).multiplyScalar(u).addScaledVector(this.d2, k).normalize();
    }
  }
}

/** Hip to ankle, with the hip itself as a bend too, so sitting down rounds the seat. */
class LegLine {
  private top = new Bend(0.072);
  private knee = new Bend(0.05);
  private up = v();
  len = 1;
  thigh = 1;

  set(h: THREE.Vector3, k: THREE.Vector3, a: THREE.Vector3, hipY: THREE.Vector3) {
    this.up.copy(h).addScaledVector(hipY, 0.3);
    this.top.set(this.up, h, k);
    this.knee.set(h, k, a);
    this.thigh = this.knee.l1;
    this.len = this.knee.l1 + this.knee.l2;
  }

  /** s = 0 at the hip joint, more toward the foot, less toward the waist. */
  at(s: number, p: THREE.Vector3, t: THREE.Vector3) {
    s < this.thigh * 0.5 ? this.top.at(s + 0.3, p, t) : this.knee.at(s, p, t);
  }
}

// ---------- what clothes are cut like ----------
export type Sleeve = 'none' | 'short' | 'roll' | 'long' | 'three';

export interface Cut {
  /** How loose it sits, where it ends (0 hips, below 0 down the legs), how much wider it gets there. */
  ease: number;
  hem: number;
  flare?: number;
  /** Height of the neckline, and how far from the neck it sits. */
  top?: number;
  wide?: number;
  /** Half the angle that stands open in front, at each height. */
  open?: (y: number) => number;
  sleeve: Sleeve;
  /** Thickness of the sleeve and of its end. */
  arm?: number;
  cuff?: number;
  /** How much lower the neckline is in front, and whether it's a V. */
  dip?: number;
  vee?: boolean;
  /** A tighter band at the hem and the cuffs. */
  rib?: boolean;
  /** No sleeves: half the angle that stays open around the arm, at each height. The shirt's own shoulder shows there. */
  armhole?: (y: number) => number;
  pad?: number;
  waist?: number;
}

const D = Math.PI / 180;

export const CUTS: Record<string, Cut> = {
  tee: { ease: 0.011, hem: -0.085, sleeve: 'short', arm: 0.013, flare: 0.004 },
  polo: { ease: 0.012, hem: -0.08, sleeve: 'short', arm: 0.013, flare: 0.003 },
  shirt: { ease: 0.013, hem: -0.1, sleeve: 'long', arm: 0.011, cuff: 0.043, flare: 0.004 },
  uniform: { ease: 0.011, hem: 0.04, sleeve: 'long', arm: 0.01, cuff: 0.043 },
  sweater: { ease: 0.02, hem: -0.095, sleeve: 'long', arm: 0.016, cuff: 0.041, rib: true, wide: 0.004 },
  hoodie: { ease: 0.029, hem: -0.095, sleeve: 'long', arm: 0.022, cuff: 0.042, rib: true, wide: 0.012 },
  scrubs: { ease: 0.024, hem: -0.105, sleeve: 'short', arm: 0.02, flare: 0.006 },
  cardigan: {
    ease: 0.024,
    hem: -0.165,
    sleeve: 'long',
    arm: 0.017,
    cuff: 0.043,
    wide: 0.008,
    flare: 0.008,
    open: curve([
      [-0.17, 11 * D], [0.0, 5 * D], [0.13, 3.2 * D], [0.2, 5 * D], [0.32, 15 * D], [0.43, 34 * D], [0.485, 58 * D],
      [0.51, 74 * D]
    ])
  },
  suit: {
    ease: 0.02,
    hem: -0.155,
    sleeve: 'long',
    arm: 0.013,
    cuff: 0.045,
    wide: 0.012,
    pad: 0.012,
    flare: 0.01,
    open: curve([
      [-0.16, 20 * D], [-0.07, 8 * D], [0.03, 0], [0.125, 0], [0.2, 9 * D], [0.32, 19 * D], [0.43, 36 * D],
      [0.485, 58 * D], [0.51, 74 * D]
    ])
  },
  vest: {
    ease: 0.019,
    hem: -0.03,
    sleeve: 'none',
    armhole: curve([
      [0.226, 0], [0.234, 13 * D], [0.25, 23 * D], [0.28, 32 * D], [0.33, 40 * D], [0.38, 43 * D], [0.42, 41 * D], [0.44, 33 * D],
      [0.452, 22 * D], [0.46, 0]
    ]),
    wide: 0.014,
    open: curve([
      [-0.03, 8 * D], [0.02, 0], [0.195, 0], [0.27, 8 * D], [0.36, 20 * D], [0.44, 38 * D], [0.485, 60 * D],
      [0.51, 76 * D]
    ])
  },
  coat: {
    ease: 0.036,
    hem: -0.43,
    sleeve: 'long',
    arm: 0.024,
    cuff: 0.053,
    wide: 0.016,
    pad: 0.008,
    flare: 0.03,
    open: curve([
      [-0.44, 24 * D], [-0.2, 13 * D], [0.0, 6 * D], [0.12, 4 * D], [0.2, 9 * D], [0.32, 20 * D], [0.43, 36 * D],
      [0.485, 60 * D], [0.51, 76 * D]
    ])
  },
  robe: {
    ease: 0.034,
    hem: -0.44,
    sleeve: 'long',
    arm: 0.028,
    cuff: 0.062,
    wide: 0.012,
    flare: 0.028,
    waist: 0.012,
    open: curve([
      [-0.44, 20 * D], [-0.2, 9 * D], [0.0, 2 * D], [0.1, 2 * D], [0.2, 9 * D], [0.32, 19 * D], [0.43, 35 * D], [0.485, 58 * D],
      [0.51, 74 * D]
    ])
  },
  /** A shirt that's worn open, over a T-shirt. */
  overshirt: {
    ease: 0.021,
    hem: -0.135,
    sleeve: 'roll',
    arm: 0.016,
    wide: 0.019,
    flare: 0.01,
    open: curve([
      [-0.14, 21 * D], [0.0, 15 * D], [0.13, 13 * D], [0.25, 15 * D], [0.36, 21 * D], [0.43, 33 * D], [0.485, 55 * D],
      [0.51, 72 * D]
    ])
  },
  /** Knitted, around the shoulders, over a blouse. */
  shawl: {
    ease: 0.034,
    hem: 0.165,
    sleeve: 'short',
    arm: 0.03,
    wide: 0.012,
    flare: 0.004,
    rib: false,
    open: curve([
      [0.16, 33 * D], [0.21, 17 * D], [0.262, 3 * D], [0.3, 2.5 * D], [0.36, 10 * D], [0.43, 29 * D], [0.485, 54 * D],
      [0.51, 72 * D]
    ])
  },
  dress: { ease: 0.009, hem: -0.4, sleeve: 'three', arm: 0.009, cuff: 0.045, flare: 0.085, wide: 0.012 },
  blouse: { ease: 0.014, hem: 0.03, sleeve: 'long', arm: 0.012, cuff: 0.042 }
};

/** Trousers: how wide the leg is at the thigh, the knee and the end. */
const LEGS: Record<string, [number, number, number]> = {
  pants: [0.0815, 0.0625, 0.056], slim: [0.078, 0.057, 0.047], wide: [0.087, 0.075, 0.074], scrubs: [0.087, 0.073, 0.066],
  sweat: [0.085, 0.069, 0.052], tights: [0.073, 0.05, 0.0325]
};

export interface Outfit {
  top: string;
  topColor: string;
  under: string;
  bottom: string;
  bottomColor: string;
  skin: string;
  fem: number;
  extra: string[];
  sleeves?: Sleeve;
  tuck?: boolean;
  tie?: string | null;
  neckline?: 'crew' | 'turtle' | 'vee' | 'scoop' | 'collar';
  pattern?: string;
  bottomPattern?: string;
  belt?: string;
  necklace?: string;
  trimColor?: string;
  /** A long-sleeved shirt under a T-shirt. */
  layer?: string;
  /** Sleeves that hang over the wrists. */
  overWrists?: boolean;
}

type Row = { y: number; a: number; f: number; b: number; open: number };

/** One garment: rows of cloth from the neck to the hem. */
interface Garment {
  flap: Flap;
  sheet: Sheet;
  rows: Row[];
  cols: number;
  from?: number;
  to?: number;
  roll: number[];
  sin: Float32Array;
  cos: Float32Array;
  closed: boolean;
  ease: number;
  /** How much lower each point sits than its row. */
  dy: Float32Array | null;
}

/** How a shirt collar is cut: see collar(). */
interface Collar {
  size: number;
  shade: string;
  from: number;
  round: boolean;
  under: boolean;
  tied: boolean;
}

/** Things sewn on: collars, buttons, ties. They follow the back. */
interface Sewn {
  sheet: Sheet;
  first: number;
  rest: Float32Array;
  nor: Float32Array;
  at: Uint8Array;
  mix: Float32Array;
  /** Points close enough to a shoulder to swell with the cloth under them, and which way the body faces there. */
  near: { i: number; side: Side; y: number; way: [number, number, number] }[];
}

const A = v(), B = v(), P = v(), P2 = v(), T = v(), T2 = v(), X = v(), Z = v();
const N = v(), LOW = [v(), v(), v(), v()];

/** How far sleeve and body reach for each other, in meters, and how much they swell at this distance. */
const WELD = 0.062;
const swell = (d: number) => {
  const h = WELD - Math.abs(d);
  return h > 0 ? (h * h) / (4 * WELD) : 0;
};

/** Up on the shoulders the body faces upward: how much, next to the way it faces outward. */
const rise = (y: number) => (y > 0.4 ? 70 * (y - 0.4) : 0);

export class Figure {
  spine: Spine;
  o: Outline;
  private sheets = new Map<string, Sheet>();
  private garments: Garment[] = [];
  private sewn: Sewn[] = [];
  meshes: THREE.Mesh[] = [];
  private legs = { L: new LegLine(), R: new LegLine() };
  private arms = { L: new Bend(0.05), R: new Bend(0.05) };

  private pants: { f: Flap; s: number[]; off: Float32Array; side: number; sheet: Sheet }[] = [];
  private sleeves: { f: Flap; sheet: Sheet; s: number[]; r: number[]; side: Side; long?: boolean }[] = [];

  /** How far the hands are pulled up into the sleeves, 0 to 1. */
  pulled = 0;

  /** Are there sleeves long enough to hide in? */
  get coversHands() { return this.sleeves.some(q => q.long); }

  private neck!: Flap;
  private body_: Garment | null = null;
  private swatches: string[] = [];
  private legW: [number, number, number];
  private NR = 9;
  private NC = 19;
  skirt = { x: 0, z: 0 };

  constructor(
    public b: Build,
    public w: Outfit,
    cloth: (kind: string, color: string) => THREE.Material,
    skinMat: THREE.Material
  ) {
    this.spine = new Spine(b);
    this.o = outline(b);
    const t = CUTS[w.top] ? w.top : 'tee', cut = { ...CUTS[t] };
    const layered = !!cut.open, vest = t === 'vest', shawl = t === 'shawl';
    if (w.sleeves && !vest && !shawl) cut.sleeve = w.sleeves;
    if (t === 'blouse') cut.hem = -0.07;
    if (w.tuck && !layered) cut.hem = 0.035;
    if (t === 'scrubs') Object.assign(cut, { dip: 0.088, vee: true });
    else if (w.neckline === 'vee' && !layered) Object.assign(cut, { dip: 0.085, vee: true });
    else if (w.neckline === 'scoop' || (t === 'dress' && !w.neckline))
      Object.assign(cut, { dip: 0.056, top: 0.494, wide: (cut.wide || 0) + 0.008 });
    const showsSkin = !!cut.dip;

    this.legW = LEGS[t === 'scrubs' ? 'scrubs' : LEGS[w.bottom] ? w.bottom : 'pants'].map(q =>
      q * mixn(1, b.thigh, 0.9)) as [number, number, number];
    const main = this.sheet('top'), trim = this.sheet('trim');
    const bottom = this.sheet('bottom'), skin = this.sheet('skin');

    // trousers, tights or bare legs
    this.trousers(w.bottom === 'skirt' || w.bottom === 'shorts' ? skin : bottom, w.bottom === 'shorts');
    if (w.tuck || t === 'uniform') this.belt(trim, w.belt || '#2a211c');

    // the shirt under a jacket, then the garment itself
    if (layered) {
      const u = this.sheet('under'), collared = vest || (t === 'suit' && w.fem < 0.5);
      const inner =
        vest ? { ...CUTS.shirt, hem: -0.024 } :
        shawl ? { ...CUTS.blouse, hem: -0.07 } :
        w.neckline === 'collar' || t === 'suit' ? { ...CUTS.blouse, sleeve: 'none' as Sleeve } :
        { ...CUTS.tee, sleeve: 'none' as Sleeve, hem: -0.06, ease: 0.01 };
      this.garment(u, inner, 30);
      if (vest || shawl) {
        this.body_ = this.garments[this.garments.length - 1];
        this.sleeve(u, inner);
      }
      if (collared) {
        // the jacket starts a little lower than usual, so the shirt collar shows above it
        cut.top = 0.497;
        this.collar(trim, inner, { shade: mixc(w.under, '#5a4a3a', 0.09), under: true, tied: !!w.tie });
      } else this.neckband(u, inner);
    }

    // a vest has columns exactly on both edges of the armhole: see garment()
    this.garment(main, cut, cut.armhole ? 58 : 36);
    if (cut.sleeve !== 'none') {
      this.body_ = this.garments[this.garments.length - 1];
      this.sleeve(main, cut);
    }
    if (w.layer && cut.sleeve === 'short') {
      this.sleeve(this.sheet('layer'), { ...CUTS.tee, sleeve: 'long', arm: 0.0045, cuff: 0.033 });
      cut.sleeve = 'long';
    }
    if (cut.sleeve !== 'long' && !vest && !shawl) this.bareArms(skin, cut.sleeve);
    this.details(t, cut, main, trim);
    this.extras(cut, trim);

    this.neck = skin.flap(this.NR, this.NC, true, (r, c) => [c / (this.NC - 1), r / (this.NR - 1)]);
    if (showsSkin) this.chest(skin);
    // the picture on the skin is only for the neck, which is darker under the chin. Everything else takes the plain color at its
    // bottom edge
    for (const f of skin.flaps) if (f !== this.neck) trimUV(skin, f, [0.5, 0.01]);

    for (const [k, s] of this.sheets) {
      if (!s.size) continue;
      s.finish();

      const m =
        k === 'skin' ? skinMat :
        k === 'trim' ? this.palette() :
        k === 'top' ? cloth(w.pattern || FABRIC[t] || 'plain', w.topColor) :
        k === 'layer' ? cloth(w.layer!, w.under) :
        k === 'under' ? cloth('plain', w.under) :
        cloth(w.bottomPattern || 'twill', w.bottomColor);

      const mesh = new THREE.Mesh(s.geo, m);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = k;
      this.meshes.push(mesh);
    }
  }

  /**
   * Dark, wet cloth: a big spot on the front of whatever they have on, or one sleeve from the wrist to the elbow. The
   * shader of the clothes takes how wet each point is from an attribute called "wet" (see assemble.ts).
   */
  soak(where: 'front' | 'sleeve') {
    const mark = (sheet: Sheet, f: Flap, wet: (row: number, col: number) => number) => {
      const old = sheet.geo.getAttribute('wet') as THREE.BufferAttribute | undefined;
      const at = old || new THREE.Float32BufferAttribute(new Float32Array(sheet.size), 1);
      for (let r = 0; r < f.rows; r++)
        for (let c = 0; c < f.cols; c++) {
          const i = f.first + r * f.cols + c;
          at.setX(i, Math.max(at.getX(i), wet(r, c)));
        }
      if (!old) sheet.geo.setAttribute('wet', at);
      at.needsUpdate = true;
    };

    if (where === 'sleeve') {
      for (const q of this.sleeves) if (q.side === 'R') mark(q.sheet, q.f, r => soft(0.2, 0.3, q.s[r]));
      return;
    }

    for (const g of this.garments)
      mark(g.sheet, g.flap, (r, c) => {
        // all the way around is 1, and 0 is the middle of the chest
        const around = g.from !== undefined ? mixn(g.from, g.to!, c / g.cols) / TAU : c / g.cols;
        const side = Math.min(around, 1 - around) * TAU, y = g.rows[r].y;
        const edge = 0.1 * Math.sin(side * 7 + y * 31) + 0.08 * Math.sin(y * 47 + around * 90);
        const far = Math.hypot(side / 1.12, (y - 0.24) / (y < 0.24 ? 0.33 : 0.17)) + edge;
        return soft(1.16, 0.8, far);
      });
  }

  private sheet(k: string) {
    let s = this.sheets.get(k);
    if (!s) this.sheets.set(k, (s = new Sheet()));
    return s;
  }

  /** Small parts share one picture with all their colors in it. */
  private ink(c: string): [number, number] {
    let i = this.swatches.indexOf(c);
    if (i < 0) i = this.swatches.push(c) - 1;
    return [((i % 4) + 0.5) / 4, 1 - (Math.floor(i / 4) + 0.5) / 4];
  }

  private palette() {
    const l = this.swatches;
    const m = new THREE.MeshStandardMaterial({
      roughness: 0.62,
      side: THREE.DoubleSide,
      map: canvasTex('swatch' + l.join(), 64, 64, x => l.forEach((c, i) => {
        x.fillStyle = c;
        x.fillRect((i % 4) * 16, Math.floor(i / 4) * 16, 16, 16);
      }))
    });
    return m;
  }

  // ---------- cutting ----------
  /** The outline of a garment at one height. */
  private row(c: Cut, y: number): Row {
    const o = this.o, e = c.ease, up = soft(0.4, 0.5, y);
    const pad = (c.pad || 0) * soft(0.33, 0.41, y) * soft(0.47, 0.43, y);
    const k = (c.wide || 0) * soft(0.46, 0.5, y);
    const low = soft(0.02, c.hem, y), fl = (c.flare || 0) * low;
    const nip = (c.waist || 0) * Math.exp(-(((y - 0.1) / 0.05) ** 2));
    const ee = mixn(e, c.open ? 0.0135 : 0.007, up) + k + fl - nip;
    return {
      y, a: o.a(Math.max(y, -0.14)) + ee + pad, f: o.f(Math.max(y, -0.14)) + ee, b: o.b(Math.max(y, -0.14)) + ee,
      open: c.open ? Math.max(0, c.open(y)) : 0
    };
  }

  private garment(sheet: Sheet, c: Cut, cols: number, from?: number, to?: number, tops?: number[]) {
    const top = c.top ?? 0.503;
    const ys =
      tops
        ? tops.slice()
        : c.armhole
          ? [
            top, 0.486, 0.474, 0.466, 0.46, 0.456, 0.452, 0.447, 0.44, 0.43, 0.418, 0.405, 0.39, 0.375, 0.358, 0.34, 0.32, 0.3, 0.283,
            0.268, 0.256, 0.247, 0.24, 0.234, 0.23, 0.226, 0.216, 0.205, 0.155, 0.105, 0.055, 0.01
          ]
          : [
            top, top - 0.007, 0.486, 0.474, 0.46, 0.445, 0.428, 0.405, 0.375, 0.34, 0.3, 0.255, 0.205, 0.155, 0.105, 0.055, 0.01
          ];

    for (let y = -0.03; y > c.hem + 0.012; y -= y > -0.16 ? 0.035 : 0.05) ys.push(y);
    const list = ys.filter(y => y > c.hem + 0.008 && y <= top);
    list.push(c.hem);

    const rows = list.map(y => this.row(c, y));

    if (c.rib)
      for (const r of rows)
        if (r.y < c.hem + 0.045) {
          r.a -= c.ease * 0.55;
          r.f -= c.ease * 0.55;
          r.b -= c.ease * 0.55;
        }

    // the last rows turn in and up again, so the hem looks thick and nobody sees inside
    const last = rows[rows.length - 1], roll = [0, 0, 0];

    rows.push(
      { ...last, y: last.y - 0.0025, a: last.a - 0.004, f: last.f - 0.004, b: last.b - 0.004 },
      { ...last, y: last.y + 0.012, a: last.a - 0.0095, f: last.f - 0.0095, b: last.b - 0.0095 },
      { ...last, y: last.y + 0.05, a: last.a - 0.013, f: last.f - 0.013, b: last.b - 0.013 }
    );

    const closed = !c.open && from === undefined, n = cols + 1;
    const sin = new Float32Array(rows.length * n);
    const cos = new Float32Array(rows.length * n);
    const turns = Math.max(2, Math.round((TAU * 0.16) / TILE));

    rows.forEach((r, i) => {
      for (let k = 0; k < n; k++) {
        const t = k / cols;
        let a = from !== undefined ? mixn(from, to!, t) : closed ? t * TAU : 0;
        let edge = 1;

        if (!closed && from === undefined) {
          // The first and last two columns turn in: a front edge with some thickness
          const u = k === 0 ? 0 : k === 1 ? 0.0001 : k === n - 1 ? 1 : k === n - 2 ? 0.9999 : (k - 1) / (cols - 2);
          a = mixn(r.open, TAU - r.open, u);
          edge = k === 0 || k === n - 1 ? 0.955 : 1;

          if (c.armhole) {
            // Front, armhole, back: the same columns make the same edge at every height. Right behind the edge the cloth drops
            // steeply, so that the edge itself lies on the shirt and the rest of the hole is hidden inside
            const w = u > 0.5 ? 1 - u : u, half = Math.max(0.012, c.armhole(r.y)), side = Math.PI * 0.5 + 0.06;
            const A0 = 0.215, A1 = 0.285, hole = w > A0 + 0.001 && w < A1 - 0.001;
            const q =
              hole ? side + (Math.abs(w - 0.25) < 0.005 ? 0 : Math.sign(w - 0.25) * (half - 0.01)) :
              w <= A0 + 0.001 ? mixn(r.open, side - half, Math.min(1, w / A0)) :
              mixn(side + half, Math.PI, Math.max(0, w - A1) / (0.5 - A1));
            a = u > 0.5 ? TAU - q : q;
            if (hole) edge = 1 - 0.15 * soft(0.012, 0.06, half);
          }
        }

        sin[i * n + k] = pw(Math.sin(a), 2 / this.o.p) * edge;
        cos[i * n + k] = pw(Math.cos(a), 2 / this.o.p) * edge;
      }
    });

    const dy = c.dip ? new Float32Array(rows.length * n) : null;

    if (dy) rows.forEach((r, i) => {
        for (let k = 0; k < n; k++) {
          let a = from !== undefined ? mixn(from, to!, k / cols) : (k / cols) * TAU;
          a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

          const w = c.vee ? 0.92 : 1.25;
          const d =
            c.dip! *
            (c.vee ? Math.max(0, 1 - a / w) : Math.pow(Math.cos((Math.min(1, a / w) * Math.PI) / 2), 1.25)) *
            soft(top - 0.02 - c.dip! * 1.5, top - 0.004, r.y);

          if (d < 1e-4) continue;
          const q = this.row(c, r.y - d), j = i * n + k;
          dy[j] = d;
          sin[j] *= q.a / r.a;
          cos[j] *= cos[j] > 0 ? q.f / r.f : q.b / r.b;
        }
      });

    const flap = sheet.flap(rows.length, n, closed, (r, k) => {
      const a =
        from !== undefined ? mixn(from, to!, k / cols) / TAU :
        closed ? k / cols :
        mixn(rows[r].open, TAU - rows[r].open, k / cols) / TAU;
      return [a * turns, rows[r].y / TILE + 2];
    });

    this.garments.push({ flap, sheet, rows, cols: n, from, to, roll, sin, cos, closed, ease: c.ease, dy });
  }

  /** Where the outside of a garment is, in front (or behind with back), at this place. For sewing things on. */
  private on(c: Cut, x: number, y: number, lift = 0.002, back = false): [number, number, number] {
    const r = this.row(c, y);
    const q = Math.min(1, Math.abs(x) / (r.a + lift));
    const d = (back ? r.b : r.f) + lift;
    return [x, y, (back ? -1 : 1) * d * Math.pow(1 - Math.pow(q, this.o.p), 1 / this.o.p)];
  }

  /** The outside of a garment at this angle around the body (0 is the front) and height. */
  private skinAt(c: Cut, t: number, y: number, lift = 0): [number, number, number] {
    const r = this.row(c, y), k = 2 / this.o.p, z = pw(Math.cos(t), k);
    return [pw(Math.sin(t), k) * (r.a + lift), y, z * ((z > 0 ? r.f : r.b) + lift)];
  }

  /**
   * A strip that runs along the front edge, around the neck and down the other side: lapels, collars, bands. `at(u)` gives its
   * two edges as [angle, height] for the left half, u from the bottom (0) to the back of the neck (1).
   */
  private band(
    c: Clay,
    cut: Cut,
    n: number,
    at: (u: number) => [number, number, number, number],
    thick: number,
    lift: number,
    uv: [number, number] | null,
    cols = 5
  ) {
    for (const s of [1, -1])
      c.grid(
        n + 1, cols + 1, false, (r, k, o) => {
          const [t0, y0, t1, y1] = at(r / n), q = k / cols, t = mixn(t0, t1, q);
          const y = mixn(y0, y1, q);
          const e = Math.min(1, Math.min(q, 1 - q) * 3.4);
          const p = this.skinAt(cut, t, y, lift + thick * e);
          o.x = p[0] * s;
          o.y = p[1] + (y > 0.488 ? (y - 0.488) * 0.4 : 0);
          o.z = p[2];

          if (uv) {
            o.u = uv[0];
            o.v = uv[1];
          } else {
            o.u = p[0] / TILE;
            o.v = y / TILE;
          }
        }, { flip: s > 0 }
      );
  }

  private sew(sheet: Sheet, c: Clay) {
    if (!c.count) return;
    const n = c.count;
    const first = sheet.loose(n, c.idx, c.uv);
    const rest = new Float32Array(c.pos), nor = new Float32Array(c.nor);
    const at = new Uint8Array(n), mix = new Float32Array(n), near: Sewn['near'] = [];

    for (let i = 0; i < n; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], [k, t] = Spine.where(y);
      at[i] = k;
      mix[i] = t;

      if (Math.abs(x) > 0.06 && y > 0.2 && y < 0.474) {
        const [a, f, b] = this.girth(y), d = z > 0 ? f : b;
        near.push({ i, side: x > 0 ? 'L' : 'R', y, way: [x / (a * a), rise(y), z / (d * d)] });
      }
    }

    this.sewn.push({ sheet, first, rest, nor, at, mix, near });
  }

  /** A flat piece on the front: rows of [height, left, right], a little thicker in the middle. */
  private patch(
    c: Clay,
    cut: Cut,
    rows: [number, number, number][],
    lift: number,
    uv: [number, number] | ((x: number, y: number) => [number, number]),
    cols = 6,
    thick = 0.004
  ) {
    // Enough rows to follow every curve underneath
    const fine: [number, number, number][] = [rows[0]];

    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1], b = rows[i];
      const n = Math.max(1, Math.ceil(Math.abs(a[0] - b[0]) / 0.018));
      for (let k = 1; k <= n; k++) fine.push([mixn(a[0], b[0], k / n), mixn(a[1], b[1], k / n), mixn(a[2], b[2], k / n)]);
    }

    rows = fine;

    c.grid(rows.length, cols + 1, false, (r, k, o) => {
      const [y, x0, x1] = rows[r], t = k / cols, x = mixn(x0, x1, t);
      const e = Math.min(1, Math.min(t, 1 - t) * 5) * (r === 0 || r === rows.length - 1 ? 0 : 1);
      const p = this.on(cut, x, y, lift + thick * (e - 1));
      o.x = p[0];
      o.y = p[1];
      o.z = p[2];
      const q = typeof uv === 'function' ? uv(x, y) : uv;
      o.u = q[0];
      o.v = q[1];
    });
  }

  private own = (x: number, y: number): [number, number] => [x / TILE, y / TILE + 2];

  /** Moves a point out until it's `lift` above the clothes, unless it already is. */
  private above(cut: Cut, p: [number, number, number], lift: number) {
    const r = this.row(cut, Math.min(0.5, p[1])), n = this.o.p;
    const e = Math.pow(
      Math.pow(Math.abs(p[0]) / (r.a + lift), n) + Math.pow(Math.abs(p[2]) / ((p[2] > 0 ? r.f : r.b) + lift), n),
      1 / n
    );
    if (e < 1 && e > 1e-4) {
      p[0] /= e;
      p[2] /= e;
    }
    return p;
  }

  /**
   * A shirt collar: a stand around the neck, folded over into two points, or two `round` halves. `from` is the angle where the
   * fold starts: close to 0 when it's buttoned, further around when the shirt hangs open. `under` a jacket it's narrower at the
   * sides and behind, so that it stays inside the jacket's own collar. `tied` closes it for a tie.
   */
  private collar(
    sheet: Sheet,
    cut: Cut,
    { size = 1, shade, from = 0.085, round = false, under = false, tied = false }: Partial<Collar> = {}
  ) {
    if (tied) from = 0.03;
    const c = new Clay(), hangsOpen = from > 0.5, w = this.b.neckW + (hangsOpen ? (cut.wide || 0) * 0.8 : 0);
    const uv = shade ? this.ink(shade) : null;
    const own = { ...cut, open: undefined, pad: 0, wide: hangsOpen ? cut.wide : 0 };
    const N = 22, F = 8, lift = under ? 0.0045 : 0.008, half = Math.PI / 2;
    // How far down the fold reaches at the sides and behind, how far out that is, and where the point is
    const low = under ? 0.4875 : 0.4795, out = this.row(own, low).a + lift;
    const tip = hangsOpen ? [out + 0.004, 0.428] : [w + 0.015 * size, 0.4795 - 0.046 * size];

    /** The lower edge of the fold. */
    const edge = (t: number): [number, number, number] => {
      if (round) {
        // widest a little to the side
        const hang =
          Math.sin(Math.PI * Math.min(1, 0.22 + 0.62 * (t - from))) ** 0.7 * soft(from + 2.2, from + 1.2, t);
        return this.skinAt(own, t + 0.126 * Math.pow(soft(from + 1.175, from + 0.025, t), 1.4), low - 0.043 * hang * size, lift);
      }
      if (t >= half) return this.skinAt(own, t, low, lift);
      // seen from the front it's a straight line, from the point up to the shoulder
      const u = (t - from) / (half - from);
      return this.on(own, mixn(tip[0], out, u), mixn(tip[1], low, u), lift);
    };

    for (const s of [1, -1])
      c.grid(
        N + 1, 4 + F, false, (r, k, o) => {
          // Up from the neckline: closed at the bottom and a little open at the top, unless there's a tie. When the whole shirt
          // hangs open, the stand hides behind the fold
          const start = k > 3 ? from : hangsOpen ? from + 0.15 + 0.1 * (3 - k) : tied ? -0.03 : mixn(0.02, from, k / 3);
          const t = mixn(start, Math.PI, Math.pow(r / N, 1.35)), drop = 0.013 * soft(from + 1.175, from + 0.025, t);
          const [R, y] = [
            [w + 0.0045, 0.482], [w + 0.0065, 0.5], [w + 0.0085, 0.5135], [w + 0.0115, 0.5145]
          ][k] || [w + 0.0125, 0.5135];
          let q: [number, number, number] = [Math.sin(t) * R * 1.03, y - drop, Math.cos(t) * R * 0.97];

          if (k > 3) {
            // Over the fold and down to the edge, a little puffed up
            const u = (k - 3) / F, e = edge(t), puff = 0.005 * Math.sin(Math.PI * Math.pow(u, 0.6));
            q = [
              mixn(q[0], e[0], u) + Math.sin(t) * puff, mixn(q[1], e[1], u) + 0.4 * puff,
              mixn(q[2], e[2], u) + Math.cos(t) * puff
            ];
            q = this.above(own, q, lift);
          }

          o.x = q[0] * s;
          o.y = q[1];
          o.z = q[2];

          if (uv) {
            o.u = uv[0];
            o.v = uv[1];
          } else {
            o.u = t * 0.6;
            o.v = k * 0.03;
          }
        }, { flip: s > 0 }
      );

    this.sew(sheet, c);
  }

  /** The round band of a T-shirt or sweater. */
  private neckband(sheet: Sheet, cut: Cut, r = 0.0075, tall = 0, shade?: string) {
    const c = new Clay(), n = 26;
    const w = this.b.neckW + (cut.wide || 0) + 0.0065;
    const uv = shade ? this.ink(shade) : null;
    const S =
      tall
        ? [[0, 0], [0.55, 0.0], [1, 0.25], [1.05, 0.6], [0.8, 0.92], [0.2, 1], [-0.3, 0.9]]
        : [[-0.4, 0.2], [0.3, 0.0], [1, 0.3], [1, 0.75], [0.35, 1.05], [-0.5, 0.9]];

    c.grid(
      S.length, n + 1, true, (q, k, o) => {
        const a = ((k % n) / n) * TAU, front = Math.cos(a);
        const R = w + S[q][0] * r + (tall ? 0.002 * Math.sin(a * 5) : 0);
        const y = 0.494 - r * 0.7 + S[q][1] * (tall || r * 1.9) - (tall ? 0.004 : 0.0125) * front;
        const p: [number, number, number] = [Math.sin(a) * R * 1.03, y, Math.cos(a) * R * 0.95 - 0.001];
        // its lower half lies on the shirt, not in it
        if (!tall && q > 0 && q < 5) this.above(cut, p, [0, -0.0015, 0.0025, 0.003, 0.002][q]);
        [o.x, o.y, o.z] = p;

        if (uv) {
          o.u = uv[0];
          o.v = uv[1];
        } else {
          o.u = (k / n) * 3;
          o.v = q * 0.02;
        }
      }, { flip: true }
    );

    this.sew(sheet, c);
  }

  /** A thin edge along a neckline that's cut lower in front. */
  private hem(c: Clay, cut: Cut, r: number, color: string) {
    const n = 44, uv = this.ink(color), top = cut.top ?? 0.503;
    const pts: THREE.Vector3[] = [];

    for (let i = 0; i <= n; i++) {
      const t = (i / n) * TAU;
      const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
      const w = cut.vee ? 0.92 : 1.25;
      const d = cut.dip! * (cut.vee ? Math.max(0, 1 - a / w) : Math.pow(Math.cos((Math.min(1, a / w) * Math.PI) / 2), 1.25));
      pts.push(v(...this.skinAt(cut, t, top - d, 0.0008)));
    }

    c.tube(pts, 6, () => [r * 0.55, r], p => v(p.x, 0.02, p.z).normalize(), () => uv);
  }

  private buttons(c: Clay, cut: Cut, ys: number[], color: string, x = 0, r = 0.0072) {
    const uv = this.ink(color);
    for (const y of ys) {
      const p = this.on(cut, x, y, 0.004);
      c.ball(p[0], p[1], p[2], r, r, r * 0.55, 8, uv);
    }
  }

  private details(t: string, cut: Cut, main: Sheet, trim: Sheet) {
    const w = this.w;
    const dk = (k: number) => mixc(w.topColor, '#000000', k);
    const m = new Clay(), q = new Clay(), own = this.own;
    const open = cut.open;

    /** Lapels and collar in one piece. `notch` is how high the cut between them sits (0: none, a shawl collar). */
    const lapels = (y1: number, wide: number, notch: number, color: string) => this.band(
      q, cut, 34, u => {
        const V = 0.66, top = 0.492, end = (cut.top ?? 0.503) + 0.004;

        if (u < V) {
          const k = u / V, y = mixn(y1, top, k), t = open!(y);
          const w =
            wide *
            (
              notch
                ? (k < notch ? mixn(0.1, 1.2, Math.pow(k / notch, 0.85)) : k < notch + 0.09 ? 0.66 : 0.84)
                : mixn(0.42, 0.95, soft(0, 0.5, k))
            );
          return [
            t - 0.012, y, t + w / 0.15, y + (notch && k < notch ? 0.014 * Math.pow(k / notch, 3) : -0.018 * soft(0.75, 1, k))
          ];
        }

        const k = (u - V) / (1 - V), t = mixn(open!(top), Math.PI, k);
        return [t, mixn(top, end, soft(0, 0.5, k)), t + 0.16 * (1 - k), mixn(top - 0.03, 0.4695, soft(0, 0.6, k))];
      }, 0.0062, 0.0035, this.ink(color)
    );

    if (t === 'shirt' || t === 'uniform' || t === 'polo') {
      this.collar(trim, cut, { size: t === 'polo' ? 0.8 : 1, shade: dk(w.pattern ? 0.17 : 0.125) });
      const y1 = t === 'polo' ? 0.32 : cut.hem + 0.012;
      const rows: [number, number, number][] = [];
      for (let i = 0; i <= 10; i++) rows.push([mixn(0.466, y1, i / 10), -0.0135, 0.0135]);
      this.patch(m, cut,
        rows.filter(r => r[0] > -0.02),
        0.0032, own, 3, 0.0032);
      const ys: number[] = [];
      for (let y = 0.435; y > Math.max(y1, -0.01) + 0.01; y -= t === 'polo' ? 0.045 : 0.078) ys.push(y);
      this.buttons(q, cut, ys, t === 'uniform' ? '#c9a24a' : w.trimColor || mixc(w.topColor, '#fff6e8', 0.7));

      if (t !== 'polo')
        this.patch(
          m, cut,
          [[0.372, 0.052, 0.112], [0.366, 0.052, 0.112], [0.33, 0.052, 0.112], [0.306, 0.054, 0.11], [0.298, 0.068, 0.096]],
          0.0032, own, 5, 0.003
        );
    }

    if (t === 'blouse' || t === 'shawl') {
      const b = t === 'blouse' ? cut : { ...CUTS.blouse }, white = mixc(t === 'blouse' ? '#f6efe2' : w.under, '#8a7a6a', 0.05);
      this.collar(trim, b, { size: t === 'blouse' ? 1.05 : 0.8, shade: white, from: 0.075, round: true });
      const ys: number[] = [];
      for (let y = 0.42; y > (t === 'blouse' ? 0 : 0.33); y -= 0.062) ys.push(y);
      if (t === 'blouse') {
        const rows: [number, number, number][] = [];
        for (let i = 0; i <= 10; i++) rows.push([mixn(0.462, -0.05, i / 10), -0.0115, 0.0115]);
        this.patch(m, cut, rows.filter(r => r[0] > -0.02), 0.003, own, 3, 0.003);
      }
      this.buttons(q, b, ys, w.trimColor || '#f4ecdc', 0, 0.0062);
    }

    if (t === 'overshirt') {
      this.collar(main, cut, { from: 0.93 });
      // the two front edges, one with buttons and one with the holes for them
      this.band(
        m, cut, 30, u => {
          const y = mixn(-0.018, 0.482, u), a = open!(y);
          return [a - 0.012, y, a + 0.017 / 0.15, y];
        }, 0.0035, 0.0018, null, 4
      );
      const ys = [0.36, 0.285, 0.21, 0.135, 0.06, -0.01];
      for (const y of ys) {
        const r = this.row(cut, y);
        this.buttons(q, cut, [y], w.trimColor || '#efe6d6', r.a * pw(Math.sin(open!(y)), 2 / this.o.p) + 0.0095, 0.0058);
      }
      this.patch(
        m, cut,
        [[0.352, 0.086, 0.142], [0.346, 0.086, 0.142], [0.31, 0.086, 0.142], [0.286, 0.088, 0.14], [0.278, 0.101, 0.127]],
        0.0032, own, 5, 0.003
      );
    }

    if (t === 'shawl') {
      // a lighter edge all the way around, and a pin that holds it
      const edge = this.ink(mixc(w.topColor, '#f4ead2', 0.42));
      this.band(
        q, cut, 34, u => {
          const V = 0.74, top = 0.494;
          if (u < V) {
            const y = mixn(cut.hem - 0.002, top, u / V), a = open!(y);
            return [a - 0.012, y, a + 0.024 / 0.15, y];
          }
          const k = (u - V) / (1 - V), a = mixn(open!(top), Math.PI, k);
          return [a, mixn(top, 0.506, k), a, mixn(top - 0.016, 0.484, k)];
        }, 0.006, 0.002, edge, 4
      );
      this.ring(q, cut, cut.hem + 0.006, 0.018, 0.003, edge, open!(cut.hem + 0.006));
      const p = this.on(cut, 0, 0.283, 0.009);
      q.ball(p[0], p[1], p[2], 0.0165, 0.0165, 0.0065, 12, this.ink('#c79a45'));
      q.ball(p[0], p[1], p[2] + 0.005, 0.008, 0.008, 0.006, 10, this.ink('#8f2f3a'));
    }

    if (t === 'uniform') {
      const g = this.ink('#d8b04c'), p = this.on(cut, -0.082, 0.372, 0.004);
      q.ball(p[0], p[1], p[2], 0.019, 0.023, 0.006, 10, g);
      const uv = this.ink(dk(0.3));

      for (const s of [-1, 1])
        q.grid(
          5, 4, false, (r, k, o) => {
            const u = r / 4;
            const x = s * mixn(0.082, this.b.shoulders + 0.01, u);
            const z = mixn(-0.02, 0.022, k / 3);
            o.x = x;
            o.y = 0.4735 - 0.052 * u * u - 0.012 * this.b.slope * u + 0.01 * Math.cos((k / 3 - 0.5) * 2);
            o.z = z - 0.004;
            o.u = uv[0];
            o.v = uv[1];
          }, { flip: s > 0 }
        );
    }

    if (cut.dip) this.hem(q, cut, t === 'dress' ? 0.0045 : 0.0065, dk(0.12));
    else if (t === 'tee') this.neckband(main, cut);
    else if (t === 'dress') this.neckband(main, cut, 0.006);
    if (t === 'sweater' && !cut.dip)
      w.neckline === 'turtle' ? this.neckband(main, cut, 0.011, 0.05) : this.neckband(main, cut, 0.0105);

    if (t === 'scrubs') {
      this.patch(
        m, cut, [[0.33, 0.05, 0.115], [0.324, 0.05, 0.115], [0.27, 0.05, 0.115], [0.255, 0.052, 0.113]], 0.0035, own, 5, 0.003
      );
    }

    if (t === 'hoodie') {
      this.neckband(main, cut, 0.016, 0.034);
      const n = 26;

      // The hood, lying on the back
      m.grid(9, n + 1, false, (r, k, o) => {
        const a = mixn(0.5, TAU - 0.5, k / n), u = r / 8;
        const back = soft(0.55, -1, Math.cos(a));
        const R = this.b.neckW + 0.02 + 0.062 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.1)) * (0.35 + 0.65 * back);
        o.x = Math.sin(a) * R * 1.15;
        o.z = Math.cos(a) * R * 1.02 - 0.024 * back;
        o.y = mixn(0.516, 0.428 - 0.055 * back, u) - 0.018 * Math.max(0, Math.cos(a)) + 0.012 * back * Math.sin(Math.PI * u);
        o.u = (k / n) * 2;
        o.v = u * 0.5;
      });

      this.patch(
        m, cut,
        [
          [0.135, -0.07, 0.07], [0.128, -0.078, 0.078], [0.09, -0.105, 0.105], [0.05, -0.115, 0.115], [0.012, -0.117, 0.117],
          [0.0, -0.115, 0.115]
        ],
        0.0075, own, 10, 0.007
      );

      const uv = this.ink(w.trimColor || '#ece6da');

      for (const s of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 7; i++) {
          const p = this.on(cut, s * (0.03 + 0.003 * Math.sin(i)), 0.468 - i * 0.0175, 0.007);
          pts.push(v(...p));
        }
        q.tube(pts, 6, u => [0.0032 + (u > 0.9 ? 0.0015 : 0), 0.0032 + (u > 0.9 ? 0.0015 : 0)], () => v(0, 0, 1), () => uv);
      }
    }

    if (t === 'suit') {
      lapels(0.135, 0.05, 0.72, dk(0.12));
      this.buttons(q, cut, [0.112, 0.03], dk(0.5), 0.012, 0.0085);
      if (w.tie) {
        const u = { ...CUTS.blouse }, uv = this.ink(w.tie);
        this.patch(
          q, u, [[0.488, -0.0145, 0.0145], [0.482, -0.0185, 0.0185], [0.461, -0.014, 0.014], [0.452, -0.011, 0.011]], 0.0135, uv,
          4, 0.009
        );
        this.patch(
          q, u,
          [
            [0.456, -0.0105, 0.0105], [0.42, -0.0145, 0.0145], [0.36, -0.0185, 0.0185], [0.28, -0.0225, 0.0225],
            [0.2, -0.0245, 0.0245], [0.152, -0.0235, 0.0235]
          ],
          0.0085, uv, 4, 0.006
        );
      }
    }

    if (t === 'vest') {
      this.buttons(q, cut, [0.175, 0.105, 0.035], mixc(w.topColor, '#000000', 0.45), 0.008);
      if (w.tie) {
        const u = { ...CUTS.shirt }, uv = this.ink(w.tie);
        this.patch(
          q, u, [[0.488, -0.0145, 0.0145], [0.482, -0.0185, 0.0185], [0.461, -0.014, 0.014], [0.452, -0.011, 0.011]], 0.0135, uv,
          4, 0.009
        );
        this.patch(
          q, u, [[0.456, -0.0105, 0.0105], [0.42, -0.0145, 0.0145], [0.36, -0.0185, 0.0185], [0.208, -0.0222, 0.0222]], 0.0085,
          uv, 4, 0.006
        );
      }
    }

    if (t === 'cardigan') {
      this.band(
        q, cut, 34, u => {
          const V = 0.72, top = 0.494, w = 0.0195;
          if (u < V) {
            const y = mixn(-0.018, top, u / V), t = open!(y);
            return [t - 0.012, y, t + w / 0.15, y];
          }
          const k = (u - V) / (1 - V), t = mixn(open!(top), Math.PI, k);
          return [t, mixn(top, 0.505, k), t, mixn(top - 0.012, 0.486, k)];
        }, 0.005, 0.002, this.ink(dk(0.1)), 4
      );
      for (const y of [0.155, 0.08, 0.005]) {
        const r = this.row(cut, y);
        this.buttons(
          q, cut, [y], w.trimColor || mixc(w.topColor, '#2a1a12', 0.55), r.a * pw(Math.sin(open!(y)), 2 / this.o.p) + 0.0085,
          0.0088
        );
      }
      for (const s of [-1, 1])
        this.patch(
          m, cut,
          [
            [0.075, s * 0.095 - 0.036, s * 0.095 + 0.036], [0.068, s * 0.095 - 0.036, s * 0.095 + 0.036],
            [0.03, s * 0.095 - 0.036, s * 0.095 + 0.036], [0.0, s * 0.095 - 0.034, s * 0.095 + 0.034]
          ],
          0.0042, own, 5, 0.004
        );
    }

    if (t === 'coat') {
      lapels(0.17, 0.064, 0.7, dk(0.08));
      this.buttons(q, cut, [0.145, 0.05], w.trimColor || dk(0.45), 0.022, 0.0105);
      for (const s of [-1, 1])
        this.patch(
          q, cut,
          [
            [0.062, s * 0.1 - 0.042, s * 0.1 + 0.042], [0.055, s * 0.1 - 0.042, s * 0.1 + 0.042],
            [0.036, s * 0.1 - 0.042, s * 0.1 + 0.042]
          ],
          0.0065, this.ink(dk(0.1)), 5, 0.005
        );
    }

    if (t === 'robe') {
      lapels(0.12, 0.05, 0, dk(0.16));
      const uv = this.ink(dk(0.24));
      this.ring(q, cut, 0.1, 0.02, 0.006, uv);

      for (const s of [-1, 1])
        this.patch(
          q, cut,
          [
            [0.1, s * 0.016 - 0.012, s * 0.016 + 0.012], [0.05, s * 0.026 - 0.012, s * 0.026 + 0.012],
            [0.0, s * 0.032 - 0.013, s * 0.032 + 0.013]
          ],
          0.012, uv, 3, 0.004
        );
    }

    if (t === 'dress') this.ring(q, cut, 0.125, 0.013, 0.004, this.ink(w.trimColor || dk(0.35)));
    if (t === 'scrubs' || w.extra.includes('stethoscope')) this.scope(q, cut);

    if (w.necklace) {
      const uv = this.ink(w.necklace), n = 22, big = t === 'dress';
      for (let i = 0; i <= n; i++) {
        const a = mixn(-1.9, 1.9, i / n);
        const x = Math.sin(a) * (this.b.neckW + 0.019);
        const y = 0.494 - 0.034 * Math.max(0, Math.cos(a)) ** 1.5;
        const p = Math.abs(a) < 1.2 ? this.on(cut, x, y, 0.004) : [x, y, Math.cos(a) * (this.b.neckW + 0.012)];
        q.ball(p[0], p[1], p[2], big ? 0.0072 : 0.0048, big ? 0.0072 : 0.0048, big ? 0.0072 : 0.0048, 7, uv);
      }
    }

    this.sew(main, m);
    this.sew(trim, q);
  }

  /** A band around the waist, or along a hem that stands open in front: `open` is half that angle. */
  private ring(c: Clay, cut: Cut, y: number, tall: number, out: number, uv: [number, number], open = 0) {
    const n = 34;
    c.grid(5, n + 1, !open, (r, k, o) => {
      const a = open ? mixn(open, TAU - open, k / n) : ((k % n) / n) * TAU;
      const yy = y + [tall, tall, 0, -tall, -tall][r];
      const q = this.row(cut, yy);
      const e = [-0.004, out, out + 0.002, out, -0.004][r];
      o.x = pw(Math.sin(a), 2 / this.o.p) * (q.a + e);
      o.z = pw(Math.cos(a), 2 / this.o.p) * ((Math.cos(a) > 0 ? q.f : q.b) + e);
      o.y = yy;
      o.u = uv[0];
      o.v = uv[1];
    });
  }

  private belt(trim: Sheet, color: string) {
    const c = new Clay(), cut = { ...CUTS.shirt, ease: 0.0165, flare: 0 };
    this.ring(c, cut, 0.045, 0.0145, 0.0045, this.ink(color));
    const p = this.on(cut, 0, 0.045, 0.0085), uv = this.ink('#c9b06a');
    c.ball(p[0], p[1], p[2], 0.0185, 0.0135, 0.004, 8, uv);
    this.sew(trim, c);
  }

  private scope(c: Clay, cut: Cut) {
    const uv = this.ink('#2b3036'), W = this.b.neckW + 0.026;
    const pts: THREE.Vector3[] = [];

    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      if (t < 0.24) {
        const p = this.on(cut, -0.066 + 0.01 * Math.sin(t * 9), mixn(0.3, 0.455, t / 0.24), 0.0085);
        pts.push(v(...p));
      } else if (t < 0.7) {
        const a = mixn(-1.05, -TAU + 1.05, (t - 0.24) / 0.46);
        pts.push(v(Math.sin(a) * W * 1.05, 0.492 + 0.012 * (1 - Math.cos(a)) * 0.5, Math.cos(a) * W * 0.98));
      } else {
        const p = this.on(cut, 0.066, mixn(0.455, 0.27, (t - 0.7) / 0.3), 0.0085);
        pts.push(v(...p));
      }
    }

    c.tube(
      new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(44),
      6,
      () => [0.0044, 0.0044],
      p => v(p.x, 0, p.z).normalize(),
      () => uv
    );

    const p = this.on(cut, 0.066, 0.262, 0.009);
    c.ball(p[0], p[1], p[2], 0.0145, 0.0145, 0.006, 10, this.ink('#c8ced2'));
  }

  private extras(cut: Cut, trim: Sheet) {
    const w = this.w, c = new Clay();

    if (w.extra.includes('lanyard')) {
      const uv = this.ink('#3f6f8c');

      for (const s of [-1, 1])
        this.patch(
          c, cut,
          [
            [0.488, s * 0.066 - 0.0045, s * 0.066 + 0.0045], [0.44, s * 0.06 - 0.0045, s * 0.06 + 0.0045],
            [0.36, s * 0.044 - 0.0045, s * 0.044 + 0.0045], [0.28, s * 0.022 - 0.0045, s * 0.022 + 0.0045],
            [0.215, s * 0.004 - 0.0045, s * 0.004 + 0.0045]
          ],
          0.0065, uv, 2, 0.003
        );

      this.patch(
        c, cut,
        [[0.212, -0.027, 0.027], [0.208, -0.027, 0.027], [0.16, -0.027, 0.027], [0.134, -0.027, 0.027], [0.13, -0.027, 0.027]],
        0.011, this.ink('#f1efe8'), 5, 0.004
      );
      this.patch(
        c, cut, [[0.198, -0.012, 0.012], [0.19, -0.013, 0.013], [0.17, -0.012, 0.012]], 0.0135, this.ink('#7f97a8'), 3, 0.002
      );
    }

    if (w.extra.includes('patch')) {
      this.patch(
        c, cut,
        [[0.375, -0.042, 0.042], [0.366, -0.052, 0.052], [0.32, -0.057, 0.057], [0.275, -0.05, 0.05], [0.268, -0.042, 0.042]],
        0.0035, this.ink('#f7e6b8'), 8, 0.003
      );
      this.patch(
        c, cut,
        [[0.35, -0.012, 0.012], [0.342, -0.026, 0.026], [0.32, -0.03, 0.03], [0.3, -0.018, 0.018], [0.289, -0.004, 0.004]],
        0.0062, this.ink('#d2543d'), 6, 0.0025
      );
    }

    if (w.extra.includes('apron')) {
      const col = w.trimColor || '#c8c0ae', uv = this.ink(col);

      // The bib is sewn on, the rest hangs around the legs like a skirt
      this.patch(
        c, cut,
        [
          [0.375, -0.07, 0.07], [0.369, -0.075, 0.075], [0.3, -0.083, 0.083], [0.22, -0.1, 0.1], [0.15, -0.128, 0.128],
          [0.1, -0.138, 0.138]
        ],
        0.0105, uv, 10, 0.004
      );

      for (const s of [-1, 1])
        this.patch(
          c, cut,
          [
            [0.49, s * 0.071 - 0.009, s * 0.071 + 0.009], [0.44, s * 0.071 - 0.009, s * 0.071 + 0.009],
            [0.365, s * 0.064 - 0.009, s * 0.064 + 0.009]
          ],
          0.0085, uv, 2, 0.003
        );

      this.ring(c, cut, 0.1, 0.0085, 0.0075, uv);
      const u2 = this.ink(mixc(col, '#000000', 0.12));
      this.patch(
        c, cut, [[0.062, -0.06, 0.06], [0.055, -0.06, 0.06], [0.0, -0.06, 0.06], [-0.005, -0.058, 0.058]], 0.0135, u2, 6, 0.003
      );
      const f = { ...cut, ease: cut.ease + 0.011, hem: -0.36, flare: 0.006, open: undefined, rib: false };
      const g0 = this.garments.length;
      this.garment(trim, f, 18, -1.12, 1.12, [0.118, 0.112, 0.09, 0.055, 0.02]);
      const g = this.garments[g0];
      for (let i = 0; i < g.flap.rows * g.cols; i++) {
        // One flat color
      }
      trimUV(trim, g.flap, uv);
    }

    this.sew(trim, c);
  }

  // ---------- legs, arms, neck ----------
  private trousers(sheet: Sheet, shorts: boolean) {
    const o = this.o, len = BONE.thigh + BONE.shin, k = this.b.leg;
    const S = [
      -0.105, -0.075, -0.045, -0.015, 0.015, 0.045, 0.075, 0.105, 0.145, 0.195, 0.25, 0.3, 0.335, 0.362, 0.39, 0.425, 0.475,
      0.535, 0.6, 0.66, 0.7, 0.7035, 0.69
    ].map(s => (s < 0.12 ? s : s * k));
    const C = 20;

    void len;
    const [w0, w1, w2] = this.legW, tight = this.w.bottom === 'tights';

    if (tight) {
      S[S.length - 3] = 0.712 * k;
      S[S.length - 2] = 0.716 * k;
      S[S.length - 1] = 0.705 * k;
    }

    const rad = curve([
      [0.1, w0], [0.2 * k, w0 * 0.93], [0.32 * k, w1 * 1.02], [0.362 * k, w1], [0.44 * k, mixn(w1, w2, 0.2) * 1.03],
      [0.6 * k, mixn(w1, w2, 0.85)], [0.67 * k, w2]
    ]);
    this.legR = rad;

    for (const side of [1, -1]) {
      const off = new Float32Array(S.length * (C + 1) * 2);

      S.forEach((s, r) => {
        const y = -s - BONE.joint, a = o.a(y) + 0.004, f = o.f(y) * 0.985 + 0.003;
        const b = o.b(y) + 0.004, cx = this.hipX;
        const leg = soft(0.035, 0.135, s), R = rad(Math.max(0.1, s));
        const roll = r === S.length - 1 ? 0.0085 : 0;
        const calf =
          tight ? 0.012 * Math.exp(-(((s / k - 0.46) / 0.08) ** 2)) : 0.004 * Math.exp(-(((s / k - 0.46) / 0.09) ** 2));

        for (let c = 0; c <= C; c++) {
          const t = ((c % C) / C) * TAU, dx = Math.cos(t), dz = Math.sin(t);
          // The hip half: out to the side of the body, flat against the other half in the middle
          let lo = 0, hi = 0.35;

          for (let i = 0; i < 16; i++) {
            const m = (lo + hi) / 2, x = cx + dx * m, z = dz * m;
            const inside = Math.pow(Math.abs(x) / a, 2.3) + Math.pow(Math.abs(z) / (z > 0 ? f : b), 2.3) < 1 && x > -0.004;
            inside ? (lo = m) : (hi = m);
          }

          const rr = mixn(lo, R, leg) - roll;
          off[(r * (C + 1) + c) * 2] = dx * rr;
          off[(r * (C + 1) + c) * 2 + 1] = dz * rr * mixn(1, 1.04, leg) - (dz < 0 ? calf : 0);
        }
      });

      const end = shorts ? S.findIndex(s => s > 0.3) : S.length;
      const sh = shorts ? this.sheet('bottom') : sheet;

      if (shorts) {
        const rows = S.slice(0, end), wide = off.slice(0, end * (C + 1) * 2);
        for (let i = 8 * (C + 1) * 2; i < wide.length; i++) wide[i] *= 1.14;
        this.pants.push({
          f: sh.flap(end, C + 1, true, (r, c) => [(c / C) * 2, rows[r] / TILE], side > 0),
          s: rows,
          off: wide,
          side,
          sheet: sh
        });
      }

      this.pants.push({
        f: sheet.flap(S.length, C + 1, true, (r, c) => [(c / C) * 2, -S[r] / TILE + 2], side > 0),
        s: S,
        off,
        side,
        sheet
      });
    }
  }

  legR: (s: number) => number = () => 0.07;

  get hipX() { return 0.084 * (this.b.hips / 0.15); }

  /** Thickness of a bare arm: shoulder, upper arm, elbow, forearm, wrist. */
  private armR = (s: number) => {
    const l = this.b.limb, q = s / (BONE.arm + BONE.fore);
    return this.armC(q) * l;
  };
  private armC = curve([
    [-0.1, 0.03], [0, 0.047], [0.12, 0.0465], [0.3, 0.042], [0.48, 0.0365], [0.6, 0.0378], [0.78, 0.0315], [0.95, 0.0232],
    [1.02, 0.0225]
  ]);

  private sleeve(sheet: Sheet, c: Cut) {
    const L = BONE.arm + BONE.fore, l = this.b.limb, e = c.arm ?? 0.012;
    const k = c.sleeve;

    const end =
      k === 'short' ? BONE.arm * 0.66 :
      k === 'roll' ? BONE.arm + 0.06 :
      k === 'three' ? BONE.arm + 0.12 :
      L - 0.004 + (this.w.overWrists ? 0.045 : 0);
    const cuff = k === 'long' ? Math.max(this.w.overWrists ? 0.0465 : 0, (c.cuff ?? 0.043) * mixn(1, l, 0.5)) : 0;

    const S = [-0.05, -0.046, -0.034, -0.016, 0.008, 0.04, 0.085, 0.135, 0.185, 0.225, 0.262, 0.3, 0.35, 0.4, 0.445, 0.48].filter(
      s => s < end - 0.03
    );
    const cap = [0.0008, 0.017, 0.0325, 0.0452, 0.0535, 0.058];
    const puff = (s: number) => Math.max(
      this.armR(s) + e * (0.75 + 0.35 * soft(0.05, 0.4, s)),
      k === 'long' ? mixn(0, cuff + (c.rib ? 0.008 : 0.001), soft(0.25, 0.46, s)) : 0
    );

    const R = S.map((s, i) => (
      i < 6
        ? cap[i] * mixn(1, l, 0.85) + e * 0.6 * Math.min(1, i / 4)
        : puff(s) + (c.rib ? 0.004 * Math.sin(s * 60) * soft(0.1, 0.3, s) : 0)
    ));

    const er = k === 'long' ? cuff : puff(end) + (k === 'short' ? 0.004 : 0.002);

    if (k === 'long') {
      S.push(end - 0.036, end - 0.03, end - 0.004, end, end - 0.004, end - 0.03);
      R.push(
        c.rib ? cuff + 0.009 : cuff + 0.001, c.rib ? cuff - 0.003 : cuff + 0.0035, c.rib ? cuff - 0.004 : cuff + 0.0035,
        cuff - 0.004, cuff - 0.01, 0.022 * l
      );
    } else if (k === 'roll') {
      S.push(end - 0.028, end - 0.024, end - 0.004, end, end - 0.006, end - 0.03);
      R.push(er, er + 0.0075, er + 0.0075, er + 0.002, er - 0.004, this.armR(end) - 0.004);
    } else {
      S.push(end - 0.012, end, end - 0.001, end - 0.03);
      R.push(er, er + 0.001, er - 0.004, this.armR(end) - 0.004);
    }

    for (const side of ['L', 'R'] as Side[])
      this.sleeves.push({
        f: sheet.flap(S.length, 15, true, (r, q) => [(q / 14) * 1.5, S[r] / TILE], false),
        sheet,
        s: S,
        r: R,
        side,
        long: k === 'long'
      });
  }

  private bareArms(sheet: Sheet, k: Sleeve) {
    const L = BONE.arm + BONE.fore;
    const S = (k === 'none' ? [-0.05, -0.044, -0.03, -0.01, 0.02] : [0.05]).concat([
      0.09, 0.135, 0.18, 0.222, 0.262, 0.3, 0.345, 0.395, 0.445, 0.485, L, L + 0.014
    ]);
    const R = S.map((s, i) => (k === 'none' && i < 4 ? [0.001, 0.021, 0.039, 0.047][i] : this.armR(s)));
    for (const side of ['L', 'R'] as Side[])
      this.sleeves.push({ f: sheet.flap(S.length, 13, true, (r, q) => [q / 12, 0.5], false), sheet, s: S, r: R, side });
  }

  /** Skin showing in a V-neck. */
  private chest(sheet: Sheet) {
    this.garment(sheet, { ease: -0.001, hem: 0.3, sleeve: 'none' }, 20, -1.5, 1.5, [
      0.503, 0.495, 0.482, 0.465, 0.445, 0.42, 0.39, 0.36, 0.33
    ]);
  }

  // ---------- laying it all out ----------
  pose(j: Bones) {
    const { spine } = j;
    const hy = v(0, 1, 0).applyQuaternion(j.hipQ);
    const hx = v(1, 0, 0).applyQuaternion(j.hipQ);
    this.legs.L.set(j.leg.L.h, j.leg.L.k, j.leg.L.a, hy);
    this.legs.R.set(j.leg.R.h, j.leg.R.k, j.leg.R.a, hy);
    this.arms.L.set(j.arm.L.s, j.arm.L.e, j.arm.L.w);
    this.arms.R.set(j.arm.R.s, j.arm.R.e, j.arm.R.w);

    for (const p of this.pants) {
      const line = p.side > 0 ? this.legs.L : this.legs.R;
      const C = p.f.cols, arr = p.sheet.P;
      const k = line.len / ((BONE.thigh + BONE.shin) * this.b.leg);
      let i = p.f.first * 3;
      for (let r = 0; r < p.s.length; r++) {
        line.at(p.s[r] * (p.s[r] > 0.12 ? k : 1), P, T);
        X.copy(hx).addScaledVector(T, -hx.dot(T)).normalize();
        Z.crossVectors(T, X);

        for (let c = 0; c < C; c++, i += 3) {
          const ox = p.off[(r * C + c) * 2] * p.side, oz = p.off[(r * C + c) * 2 + 1];
          arr[i] = P.x + X.x * ox + Z.x * oz;
          arr[i + 1] = P.y + X.y * ox + Z.y * oz;
          arr[i + 2] = P.z + X.z * ox + Z.z * oz;
        }
      }
    }

    for (const g of this.garments) this.layGarment(g, j, hx);

    for (const s of this.sleeves) {
      const line = this.arms[s.side], arm = j.arm[s.side], arr = s.sheet.P;
      const C = s.f.cols, m = s.side === 'L' ? 1 : -1;
      let i = s.f.first * 3;
      const cx = spine.x[6], long = (line.l1 + line.l2) / (BONE.arm + BONE.fore);
      const in_ = s.long ? this.pulled : 0, n0 = s.s.length;
      const plane = this.armPlane(arm);

      for (let r = 0; r < s.s.length; r++) {
        let d = s.s[r], fat = 1;

        if (in_ > 0 && r >= n0 - 7) {
          // The end hangs over a fist and is held shut from the inside
          const q = (r - n0 + 7) / 6;
          d += in_ * (0.018 + 0.052 * q);
          fat = mixn(1, [1.02, 1.12, 1.14, 1.05, 0.84, 0.56, 0.12][r - n0 + 7], in_);
        }

        line.at(Math.max(0, d) * long, P, T);
        if (d < 0) {
          // The round of the shoulder leans in toward the neck, high enough to carry on the slope that comes down from there
          P.addScaledVector(T, d * 1.02).addScaledVector(cx, m * d * 0.86);
        }
        X.crossVectors(plane, T).normalize();
        Z.crossVectors(X, T);
        const R = s.r[r] * fat;

        for (let c = 0; c < C; c++, i += 3) {
          const a = (c / (C - 1)) * TAU, x = Math.cos(a) * R, z = Math.sin(a) * R;
          arr[i] = P.x + X.x * x + Z.x * z;
          arr[i + 1] = P.y + X.y * x + Z.y * z;
          arr[i + 2] = P.z + X.z * x + Z.z * z;
        }
      }
    }

    for (const s of this.sleeves) this.crease(s);

    if (!this.folded) this.weld(j);
    this.layNeck(j);
    if (this.folded) this.tuckAway();
    for (const s of this.sewn) this.laySewn(s, spine);
    if (!this.folded) this.swellSewn(j);
    for (const s of this.sheets.values()) if (s.size) s.laid();
    this.soften();
  }

  private plane = v();

  /** Square to the plane the arm bends in. Laid around this, a sleeve can't twist, however sharp the elbow is. */
  private armPlane(arm: Bones['arm']['L']) {
    const along = A.subVectors(arm.w, arm.s).normalize();
    const out = X.subVectors(arm.e, arm.s);
    out.addScaledVector(along, -out.dot(along));

    // a straight arm has no elbow to go by, so the pose decides
    const pole = Z.copy(arm.pole).addScaledVector(along, -arm.pole.dot(along)).normalize();
    return this.plane.crossVectors(along, out.addScaledVector(pole, 0.03)).normalize();
  }

  /**
   * In a sharp elbow the two halves of a sleeve would go through each other. Where they meet, both stop at the same plane, like
   * cloth that's pressed together.
   */
  private crease(s: Figure['sleeves'][number]) {
    const line = this.arms[s.side], arr = s.sheet.P, cols = s.f.cols;
    if (line.d1.dot(line.d2) > 0.5) return;
    T.addVectors(line.d1, line.d2);
    if (T.lengthSq() < 0.02) return;
    T.normalize();
    line.at(line.l1, P, X);
    const long = (line.l1 + line.l2) / (BONE.arm + BONE.fore), at = P.dot(T);
    let i = s.f.first * 3;

    for (const d of s.s) {
      const side = d * long < line.l1 ? 1 : -1;
      for (let c = 0; c < cols; c++, i += 3) {
        const over = (arr[i] * T.x + arr[i + 1] * T.y + arr[i + 2] * T.z - at) * side;
        if (over <= 0) continue;

        arr[i] -= T.x * over * side;
        arr[i + 1] -= T.y * over * side;
        arr[i + 2] -= T.z * over * side;
      }
    }
  }

  private layGarment(g: Garment, j: Bones, hx: THREE.Vector3) {
    const S = j.spine, arr = g.sheet.P, n = g.cols, up = S.breath;
    let i = g.flap.first * 3;
    for (let r = 0; r < g.rows.length; r++) {
      const q = g.rows[r];
      if (q.y < 0) {
        i = this.layLow(g, r, i, hx);
        continue;
      }
      const chest = Math.exp(-(((q.y - 0.32) / 0.13) ** 2)) * up;
      const f = q.f + 0.0065 * chest, b = q.b + 0.002 * chest, a = q.a + 0.002 * chest;

      const [k, t] = Spine.where(q.y);
      P.copy(S.p[k]).lerp(S.p[k + 1], t);
      X.copy(S.x[k]).lerp(S.x[k + 1], t);
      Z.copy(S.z[k]).lerp(S.z[k + 1], t);
      const dip = g.dy && q.y > 0.2;

      for (let c = 0; c < n; c++, i += 3) {
        const x = g.sin[r * n + c] * a, z0 = g.cos[r * n + c], z = z0 * (z0 > 0 ? f : b);

        if (dip && g.dy![r * n + c]) {
          S.point(x, q.y - g.dy![r * n + c], z, A);
          arr[i] = A.x;
          arr[i + 1] = A.y;
          arr[i + 2] = A.z;
          continue;
        }

        arr[i] = P.x + X.x * x + Z.x * z;
        arr[i + 1] = P.y + X.y * x + Z.y * z;
        arr[i + 2] = P.z + X.z * x + Z.z * z;
      }
    }
  }

  /**
   * A row below the hips. Its front lies along whichever leg is in front, its back along the other one, and the sides hang in
   * between.
   */
  private layLow(g: Garment, r: number, i: number, hx: THREE.Vector3) {
    const q = g.rows[r], n = g.cols, arr = g.sheet.P, s = -q.y - BONE.joint;
    const ease = Math.max(0.004, g.ease * 0.7);
    const leg = this.legR(Math.max(0.1, s)) + ease;
    const w = soft(0.02, 0.1, s);
    this.legs.L.at(s, P, T);
    this.legs.R.at(s, P2, T2);

    // the front of each leg
    const [x1, z1, x2, z2] = LOW;
    x1.copy(hx).addScaledVector(T, -hx.dot(T)).normalize();
    z1.crossVectors(T, x1);
    x2.copy(hx).addScaledVector(T2, -hx.dot(T2)).normalize();
    z2.crossVectors(T2, x2);

    A.subVectors(P, P2);

    const side = Math.abs(A.dot(hx)), zz = B.addVectors(z1, z2);
    const ahead = zz.lengthSq() > 0.05 ? A.dot(zz) / zz.length() : A.y;
    const left = ahead >= 0, pf = left ? P : P2, pb = left ? P2 : P;
    const zf = left ? z1 : z2, zb = left ? z2 : z1;
    const gap = A.addScaledVector(hx, -A.dot(hx)).length();

    const midX = (P.dot(hx) + P2.dot(hx)) / 2;
    const a = Math.max(q.a, (side / 2 + leg) * w);
    const f = Math.max(q.f - gap / 2, leg * w);
    const b = Math.max(q.b - gap / 2, leg * w);
    const sway = this.skirt;

    for (let c = 0; c < n; c++, i += 3) {
      const sn = g.sin[r * n + c], cs = g.cos[r * n + c];
      const k = gap < 0.004 ? 0.5 : soft(-0.75, 0.75, cs);
      const u = 1 - k;
      let zx = zb.x * u + zf.x * k, zy = zb.y * u + zf.y * k;
      let zz0 = zb.z * u + zf.z * k;
      const l = Math.sqrt(zx * zx + zy * zy + zz0 * zz0) || 1;
      zx /= l;
      zy /= l;
      zz0 /= l;
      const d = cs * (cs > 0 ? f : b) + sway.z * s;
      let px = pb.x * u + pf.x * k, py = pb.y * u + pf.y * k;
      let pz = pb.z * u + pf.z * k;
      const e = midX - (px * hx.x + py * hx.y + pz * hx.z) + sn * a + sway.x * s;
      px += hx.x * e + zx * d;
      py += hx.y * e + zy * d;
      pz += hx.z * e + zz0 * d;
      arr[i] = px;
      arr[i + 1] = py;
      arr[i + 2] = pz;
    }

    return i;
  }

  private laySewn(s: Sewn, S: Spine) {
    const P0 = s.sheet.P, N0 = s.sheet.N, R = s.rest, Q = s.nor;
    let i = s.first * 3;
    for (let k = 0; k < s.at.length; k++, i += 3) {
      const a = s.at[k], t = s.mix[k], u = 1 - t, x = R[k * 3], y = R[k * 3 + 1];
      const z = R[k * 3 + 2] * (1 + 0.05 * S.breath * Math.exp(-(((y - 0.32) / 0.13) ** 2)));
      const p = S.p[a], p2 = S.p[a + 1], X1 = S.x[a], X2 = S.x[a + 1], Z1 = S.z[a];
      const Z2 = S.z[a + 1];
      const Y1 = t < 0.5 ? S.y[a] : S.y[a + 1];
      const nx = Q[k * 3], ny = Q[k * 3 + 1], nz = Q[k * 3 + 2];

      const ax = X1.x * u + X2.x * t, ay = X1.y * u + X2.y * t;
      const az = X1.z * u + X2.z * t, bx = Z1.x * u + Z2.x * t;
      const by = Z1.y * u + Z2.y * t, bz = Z1.z * u + Z2.z * t;
      P0[i] = p.x * u + p2.x * t + ax * x + bx * z;
      P0[i + 1] = p.y * u + p2.y * t + ay * x + by * z;
      P0[i + 2] = p.z * u + p2.z * t + az * x + bz * z;
      N0[i] = ax * nx + Y1.x * ny + bx * nz;
      N0[i + 1] = ay * nx + Y1.y * ny + by * nz;
      N0[i + 2] = az * nx + Y1.z * ny + bz * nz;
    }
  }

  /**
   * Where sleeve and body meet, both swell a little toward each other, so shoulder and armpit are one round shape instead of two
   * that cross. The light has to agree with that: near the seam each one takes on part of the direction the other one faces
   * (see soften).
   */
  private weld(j: Bones) {
    this.seams = 0;
    const g = this.body_;
    if (!g) return;
    // a vest lies on top of the shirt and swells with it, or the shirt would push through
    const over = this.w.top === 'vest' ? this.garments[this.garments.length - 1] : null;

    for (const side of ['L', 'R'] as Side[]) {
      const sl = this.sleeves.find(q => q.side === side && q.sheet === g.sheet);
      if (!sl) continue;
      this.swellBody(g, j.arm[side], sl.r[6] ?? 0.058, side === 'L' ? 1 : -1);
      if (over) this.swellBody(over, j.arm[side], sl.r[6] ?? 0.058, side === 'L' ? 1 : -1);
      this.swellSleeve(sl);
    }
  }

  /** The body near an arm. `R` is how thick the arm is there, `m` which side it's on. */
  private swellBody(g: Garment, arm: Bones['arm']['L'], R: number, m: number) {
    const S = this.spine, arr = g.sheet.P, n = g.cols, s = arm.s;
    const ax = arm.e.x - s.x, ay = arm.e.y - s.y, az = arm.e.z - s.z;
    const l2 = ax * ax + ay * ay + az * az, far = (R + WELD) ** 2;

    for (let r = 2; r < g.rows.length; r++) {
      const q = g.rows[r], y = q.y;
      if (y < 0.2) break;
      if (y > 0.478) continue;
      const [a, u] = Spine.where(y);
      X.copy(S.x[a]).lerp(S.x[a + 1], u);
      Z.copy(S.z[a]).lerp(S.z[a + 1], u);
      const Y = S.y[a], ry = rise(y);
      let i = (g.flap.first + r * n) * 3;

      for (let c = 0; c < n; c++, i += 3) {
        const sn = g.sin[r * n + c];
        if (sn * m < 0.25) continue;
        const bx = arr[i] - s.x, by = arr[i + 1] - s.y, bz = arr[i + 2] - s.z;
        const t = Math.max(-0.12, Math.min(1, (bx * ax + by * ay + bz * az) / l2));
        const ex = bx - ax * t, ey = by - ay * t, ez = bz - az * t;
        const d2 = ex * ex + ey * ey + ez * ez;
        if (d2 > far) continue;
        const long = Math.sqrt(d2) || 1e-6, d = long - R;
        this.seam(g.sheet, i, ex / long, ey / long, ez / long, d);
        // not up at the collar, or the cloth would come through it
        const k = swell(d) * soft(0.474, 0.438, y);
        if (k <= 0) continue;
        const cs = g.cos[r * n + c], px = sn / q.a, pz = cs / (cs > 0 ? q.f : q.b);
        N.set(
          X.x * px + Z.x * pz + Y.x * ry,
          X.y * px + Z.y * pz + Y.y * ry,
          X.z * px + Z.z * pz + Y.z * ry
        ).normalize();
        arr[i] += N.x * k;
        arr[i + 1] += N.y * k;
        arr[i + 2] += N.z * k;
      }
    }
  }

  /** Lapels, pockets and collars near an arm: they swell with the cloth they lie on, or it would come through them. */
  private swellSewn(j: Bones) {
    const g = this.body_, sl = this.sleeves.find(q => q.sheet === g?.sheet);
    if (!g || !sl) return;
    const S = this.spine, R = sl.r[6] ?? 0.058;

    for (const s of this.sewn) {
      const arr = s.sheet.P;

      for (const { i: k, side, y, way } of s.near) {
        const { s: from, e: to } = j.arm[side], i = (s.first + k) * 3;
        A.subVectors(to, from);
        B.set(arr[i], arr[i + 1], arr[i + 2]).sub(from);
        B.addScaledVector(A, -Math.max(-0.12, Math.min(1, B.dot(A) / A.lengthSq())));
        const out = swell(B.length() - R) * soft(0.474, 0.438, y);
        if (out <= 0) continue;
        const a = s.at[k] + (s.mix[k] > 0.5 ? 1 : 0);
        N.set(0, 0, 0).addScaledVector(S.x[a], way[0]).addScaledVector(S.y[a], way[1]).addScaledVector(S.z[a], way[2]);
        N.normalize();
        arr[i] += N.x * out;
        arr[i + 1] += N.y * out;
        arr[i + 2] += N.z * out;
      }
    }
  }

  /** The sleeve near the body. */
  private swellSleeve(sl: Figure['sleeves'][number]) {
    const arr = sl.sheet.P, C = sl.f.cols;

    for (let r = 1; r < sl.s.length && sl.s[r] < 0.24; r++) {
      let i = (sl.f.first + r * C) * 3, cx = 0, cy = 0, cz = 0;

      for (let c = 0; c < C - 1; c++) {
        cx += arr[i + c * 3];
        cy += arr[i + c * 3 + 1];
        cz += arr[i + c * 3 + 2];
      }

      cx /= C - 1;
      cy /= C - 1;
      cz /= C - 1;

      for (let c = 0; c < C; c++, i += 3) {
        const d = this.outside(arr[i], arr[i + 1], arr[i + 2]);
        if (d < WELD) this.seam(sl.sheet, i, N.x, N.y, N.z, d);
        const k = swell(d);
        if (k <= 0) continue;
        const nx = arr[i] - cx, ny = arr[i + 1] - cy, nz = arr[i + 2] - cz;
        const l = k / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        arr[i] += nx * l;
        arr[i + 1] += ny * l;
        arr[i + 2] += nz * l;
      }
    }
  }

  /** Points near a seam: where they are in their sheet, which way the other surface faces there, and how far away that is. */
  private seamAt: { sheet: Sheet; i: number; x: number; y: number; z: number; k: number }[] = [];
  private seams = 0;

  private seam(sheet: Sheet, i: number, x: number, y: number, z: number, d: number) {
    const k = clamp01(0.5 - (0.5 * d) / WELD);
    if (k <= 0) return;
    const q = this.seamAt[this.seams] || (this.seamAt[this.seams] = { sheet, i, x, y, z, k });
    this.seams++;
    q.sheet = sheet;
    q.i = i;
    q.x = x;
    q.y = y;
    q.z = z;
    q.k = k;
  }

  /** After the light directions of every sheet are worked out: right at the seam both surfaces share the same one. */
  private soften() {
    for (let q = 0; q < this.seams; q++) {
      const { sheet, i, x, y, z, k } = this.seamAt[q], n = sheet.N;
      const nx = n[i] * (1 - k) + x * k, ny = n[i + 1] * (1 - k) + y * k, nz = n[i + 2] * (1 - k) + z * k;
      const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      n[i] = nx * l;
      n[i + 1] = ny * l;
      n[i + 2] = nz * l;
    }
  }

  private near: Float32Array | null = null;

  /** Half width and depths of the clothes every centimeter up. */
  private table() {
    if (this.near) return this.near;
    const t = (this.near = new Float32Array(51 * 3));
    const c = { ...CUTS.tee, ease: this.body_!.ease };

    for (let i = 0; i <= 50; i++) {
      const q = this.row(c, i / 100);
      t[i * 3] = q.a;
      t[i * 3 + 1] = q.f;
      t[i * 3 + 2] = q.b;
    }

    return t;
  }

  /** Roughly how far a point near the chest is from the body's clothes. Leaves the way they face there in N. */
  private outside(x0: number, y0: number, z0: number) {
    const S = this.spine, c = S.p[6], X = S.x[6], Y = S.y[6], Z = S.z[6];
    const dx = x0 - c.x, dy = y0 - c.y, dz = z0 - c.z;
    const y = 0.42 + (dx * Y.x + dy * Y.y + dz * Y.z) / this.b.torso;
    if (y > 0.49 || y < 0) return 1;
    const t = this.table(), i = Math.round(y * 100) * 3;
    const x = Math.abs(dx * X.x + dy * X.y + dz * X.z);
    const z = dx * Z.x + dy * Z.y + dz * Z.z;
    const a = t[i], d = z > 0 ? t[i + 1] : t[i + 2], u = x / a, w = Math.abs(z) / d;
    const sx = Math.sign(dx * X.x + dy * X.y + dz * X.z) * (u / a), sz = z / (d * d), ry = rise(y);
    N.set(X.x * sx + Z.x * sz + Y.x * ry, X.y * sx + Z.y * sz + Y.y * ry, X.z * sx + Z.z * sz + Y.z * ry).normalize();

    // Between an ellipse and a box, like the clothes
    const e = Math.sqrt(u * u + w * w) * (1 - 0.13 * Math.min(u, w) / (Math.max(u, w) || 1));
    return (e - 1) * Math.min(a, d) * (x > Math.abs(z) ? 1.25 : 1);
  }

  private layNeck(j: Bones) {
    const S = j.spine, w = this.b.neckW, arr = this.sheets.get('skin')!.P;
    let i = this.neck.first * 3;
    S.point(0, 0.43, -0.006, A);
    S.point(0, 0.505, 0, B);
    const top = j.head.at, D1 = N.set(0, 1, 0).applyQuaternion(j.head.q);
    const xx = v(1, 0, 0).applyQuaternion(j.head.q);

    for (let r = 0; r < this.NR; r++) {
      const t = r / (this.NR - 1), u = 1 - t;
      // From inside the collar up into the skull
      const p0 = u * u * u, p1 = 3 * u * u * t, p2 = 3 * u * t * t, p3 = t * t * t;
      P2.copy(top).addScaledVector(D1, -0.035);

      P.set(
        A.x * p0 + B.x * p1 + P2.x * p2 + top.x * p3,
        A.y * p0 + B.y * p1 + P2.y * p2 + top.y * p3,
        A.z * p0 + B.z * p1 + P2.z * p2 + top.z * p3
      );

      T
        .copy(B)
        .sub(A)
        .multiplyScalar(u * u)
        .addScaledVector(P2, 2 * u * t)
        .addScaledVector(B, -2 * u * t)
        .addScaledVector(D1, 0.035 * t * t)
        .normalize();

      X.copy(S.x[7]).lerp(xx, t);
      X.addScaledVector(T, -X.dot(T)).normalize();
      Z.crossVectors(X, T);
      const R = w * (1.22 - 0.24 * soft(0, 0.45, t) + 0.05 * soft(0.6, 1, t));

      for (let c = 0; c < this.NC; c++, i += 3) {
        const a = (c / (this.NC - 1)) * TAU, x = Math.cos(a) * R;
        const z = Math.sin(a) * R * 0.96;
        arr[i] = P.x + X.x * x + Z.x * z;
        arr[i + 1] = P.y + X.y * x + Z.y * z;
        arr[i + 2] = P.z + X.z * x + Z.z * z;
      }
    }
  }

  /** How far a point has to move out to be clear of the clothes around the chest and belly. For arms and hands. */
  clear(p: THREE.Vector3, r: number, S = this.spine) {
    const y = Math.max(
      0,
      Math.min(
        0.46,
        STOPS.reduce((best, s, i) => (Math.abs(S.p[i].y - p.y) < Math.abs(S.p[best].y - p.y) ? i : best), 0) * 1 && this.height(p)
      )
    );
    const q = CUTS[this.w.top] || CUTS.tee, row = this.row(q, y);

    const [k, t] = Spine.where(y);
    P.copy(S.p[k]).lerp(S.p[k + 1], t);
    X.copy(S.x[k]).lerp(S.x[k + 1], t);
    Z.copy(S.z[k]).lerp(S.z[k + 1], t);
    A.subVectors(p, P);
    const x = A.dot(X), z = A.dot(Z), a = row.a + r, d = (z > 0 ? row.f : row.b) + r;
    const e = Math.pow(Math.pow(Math.abs(x) / a, 2.4) + Math.pow(Math.abs(z) / d, 2.4), 1 / 2.4);
    if (e < 1 && e > 1e-4) {
      const g = 1 / e - 1;
      p.addScaledVector(X, x * g).addScaledVector(Z, z * g);
    }
    return p;
  }

  private height(p: THREE.Vector3) {
    const S = this.spine;
    let best = 0, d = 1e9;

    for (let i = 0; i < STOPS.length - 1; i++) {
      A.subVectors(S.p[i + 1], S.p[i]);
      const l = A.lengthSq();
      const t = clamp01(B.subVectors(p, S.p[i]).dot(A) / l);
      const q = B.addScaledVector(A, -t).lengthSq();
      if (q < d) {
        d = q;
        best = mixn(STOPS[i], STOPS[i + 1], t);
      }
    }

    return best;
  }

  /** Half the width of the clothes at this height, and how deep they are to the front and to the back. */
  girth(y: number): [number, number, number] {
    const r = this.row(CUTS[this.w.top] || CUTS.tee, Math.min(0.52, y));
    return [r.a, r.f, r.b];
  }

  /** The front of the clothes at this height, on a straight body. */
  frontAt(x: number, y: number, lift = 0) { return this.on(CUTS[this.w.top] || CUTS.tee, x, y, lift); }

  private folded = false;

  /** Under a blanket: arms and legs are put away. */
  fold(on: boolean) { this.folded = on; }

  private tuckAway() {
    const p = this.spine.p[1];

    const all = (f: Flap, arr: Float32Array) => {
      for (let i = f.first * 3, n = i + f.rows * f.cols * 3; i < n; i += 3) {
        arr[i] = p.x;
        arr[i + 1] = p.y;
        arr[i + 2] = p.z;
      }
    };

    for (const q of this.pants) all(q.f, q.sheet.P);
    for (const q of this.sleeves) all(q.f, q.sheet.P);
  }

  dispose() {
    for (const s of this.sheets.values()) s.geo.dispose();
  }
}

/** Gives a whole flap one color of the small-parts picture. The uv list is still open until the sheet is finished. */
function trimUV(s: Sheet, f: Flap, uv: [number, number]) {
  const l = (s as any).uv as number[];
  for (let i = 0; i < f.rows * f.cols; i++) {
    l[(f.first + i) * 2] = uv[0];
    l[(f.first + i) * 2 + 1] = uv[1];
  }
}

// ---------- cloth ----------
const FABRIC: Record<string, string> = {
  sweater: 'knit', cardigan: 'knit', hoodie: 'fleece', suit: 'twill', coat: 'wool', robe: 'terry', polo: 'pique', dress: 'plain',
  shirt: 'plain', tee: 'plain', scrubs: 'plain', uniform: 'twill'
};

/** One piece of cloth, 25 by 25 centimeters, that repeats. `kind` can carry colors: "plaid:#a03c2c,#2c3a4a". */
export function weave(kind: string, color: string): THREE.Texture {
  const [k, more] = kind.split(':');
  const c2 = more?.split(',')[0] || mixc(color, '#000000', 0.3);
  const c3 = more?.split(',')[1] || mixc(color, '#ffffff', 0.4);
  return canvasTex(`weave${kind}${color}`, 256, 256, (x, w) => {
    const r = rng(11);
    const dark = (t: number) => mixc(color, '#120a08', t);
    const light = (t: number) => mixc(color, '#fff6ea', t);
    x.fillStyle = color;
    x.fillRect(0, 0, w, w);

    const speck = (a: number) => {
      const d = x.getImageData(0, 0, w, w);
      for (let i = 0; i < d.data.length; i += 4) {
        const n = (r() - 0.5) * 255 * a;
        d.data[i] += n;
        d.data[i + 1] += n;
        d.data[i + 2] += n;
      }
      x.putImageData(d, 0, 0);
    };

    if (k === 'knit') {
      const n = 16, s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const a = i * s, b = j * s;
          x.strokeStyle = light(0.1 + r() * 0.06);
          x.lineWidth = 5.2;
          x.lineCap = 'round';
          x.beginPath();
          x.moveTo(a + 2.5, b + 1);
          x.lineTo(a + s / 2, b + s - 2);
          x.lineTo(a + s - 2.5, b + 1);
          x.stroke();
          x.strokeStyle = dark(0.26);
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(a, b - 1);
          x.lineTo(a + s / 2, b + s - 6);
          x.lineTo(a + s, b - 1);
          x.stroke();
          x.beginPath();
          x.moveTo(a, b);
          x.lineTo(a, b + s);
          x.stroke();
        }
      speck(0.03);
    } else if (k === 'cable') {
      for (let j = 0; j < 4; j++) {
        const x0 = j * 64;
        x.fillStyle = dark(0.16);
        x.fillRect(x0, 0, 13, w);

        for (let i = -1; i < 9; i++)
          for (const s of [0, 1]) {
            x.strokeStyle = s ? light(0.12) : light(0.04);
            x.lineWidth = 13;
            x.lineCap = 'round';
            x.beginPath();
            const y = i * 32 + s * 16;
            x.moveTo(x0 + (s ? 24 : 53), y);
            x.lineTo(x0 + (s ? 53 : 24), y + 26);
            x.stroke();
            x.strokeStyle = dark(0.22);
            x.lineWidth = 1.5;
            x.beginPath();
            x.moveTo(x0 + (s ? 24 : 53), y + 8);
            x.lineTo(x0 + (s ? 53 : 24), y + 34);
            x.stroke();
          }
      }
      speck(0.04);
    } else if (k === 'denim') {
      for (let i = 0; i < 128; i++) {
        x.strokeStyle = i % 2 ? light(0.1) : dark(0.12);
        x.lineWidth = 1.3;
        x.beginPath();
        x.moveTo(i * 4 - w, 0);
        x.lineTo(i * 4, w);
        x.stroke();
      }
      speck(0.09);
    } else if (k === 'twill') {
      for (let i = 0; i < 128; i++) {
        x.strokeStyle = dark(0.09);
        x.lineWidth = 1.1;
        x.beginPath();
        x.moveTo(i * 4 - w, 0);
        x.lineTo(i * 4, w);
        x.stroke();
      }
      speck(0.05);
    } else if (k === 'pinstripe') {
      speck(0.05);
      for (let i = 0; i < 8; i++) {
        x.fillStyle = light(0.22);
        x.fillRect(i * 32 + 15, 0, 1.6, w);
      }
    } else if (k === 'cord') {
      for (let i = 0; i < 32; i++) {
        const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0);
        g.addColorStop(0, dark(0.3));
        g.addColorStop(0.5, light(0.12));
        g.addColorStop(1, dark(0.3));
        x.fillStyle = g;
        x.fillRect(i * 8, 0, 8, w);
      }
      speck(0.05);
    } else if (k === 'plaid') {
      x.globalAlpha = 0.55;

      for (const [p, q, c] of [
        [0, 46, c2], [128, 46, c2], [70, 9, c3], [198, 9, c3], [96, 5, '#1a1210'], [224, 5, '#1a1210']
      ] as [number, number, string][]) {
        x.fillStyle = c;
        x.fillRect(p, 0, q, w);
        x.fillRect(0, p, w, q);
      }

      x.globalAlpha = 1;
      speck(0.06);
    } else if (k === 'stripe') {
      x.fillStyle = c2;
      for (let i = 0; i < 8; i++) x.fillRect(0, i * 32, w, 13);
      speck(0.045);
    } else if (k === 'wide') {
      x.fillStyle = c2;
      for (let i = 0; i < 2; i++) x.fillRect(0, i * 128, w, 50);
      speck(0.045);
    } else if (k === 'check') {
      x.globalAlpha = 0.42;
      x.fillStyle = c2;
      for (let i = 0; i < 16; i += 2) {
        x.fillRect(i * 16, 0, 16, w);
        x.fillRect(0, i * 16, w, 16);
      }
      x.globalAlpha = 1;
      speck(0.04);
    } else if (k === 'dots') {
      x.fillStyle = c2;
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          x.beginPath();
          x.arc(i * 32 + (j % 2) * 16 + 8, j * 32 + 16, 5.4, 0, 7);
          x.fill();
        }
      speck(0.04);
    } else if (k === 'floral') {
      for (let i = 0; i < 22; i++) {
        const a = r() * w, b = r() * w, s = 7 + r() * 5, c = [c2, c3, light(0.5)][i % 3];
        for (const dx of [0, -w, w])
          for (const dy of [0, -w, w]) {
            x.fillStyle = mixc(color, '#1f4a35', 0.55);
            x.beginPath();
            x.ellipse(a + dx + s * 1.3, b + dy + s, s * 0.9, s * 0.4, 0.7, 0, 7);
            x.fill();
            x.fillStyle = c;

            for (let p = 0; p < 5; p++) {
              x.beginPath();
              x.ellipse(
                a + dx + Math.cos(p * 1.257) * s * 0.7, b + dy + Math.sin(p * 1.257) * s * 0.7, s * 0.62, s * 0.45, p * 1.257, 0,
                7
              );
              x.fill();
            }

            x.fillStyle = '#f0c24a';
            x.beginPath();
            x.arc(a + dx, b + dy, s * 0.34, 0, 7);
            x.fill();
          }
      }
      speck(0.035);
    } else if (k === 'fleece' || k === 'terry' || k === 'wool') {
      for (let i = 0; i < 1500; i++) {
        x.fillStyle = r() > 0.5 ? light(r() * 0.13) : dark(r() * 0.16);
        x.beginPath();
        x.arc(r() * w, r() * w, (k === 'terry' ? 2.6 : 1.8) * (0.6 + r()), 0, 7);
        x.fill();
      }
      speck(k === 'wool' ? 0.1 : 0.05);
    } else if (k === 'pique') {
      for (let i = 0; i < 64; i++)
        for (let j = 0; j < 64; j++)
          if ((i + j) % 2) {
            x.fillStyle = dark(0.08);
            x.fillRect(i * 4, j * 4, 4, 4);
          }
      speck(0.03);
    } else speck(0.06);
  });
}
