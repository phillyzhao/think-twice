/**
 * Hair, hats and beards. Hair is made of locks: each one starts on the scalp, is combed in some direction, falls, stays outside
 * the head and gets cut off where the haircut ends. A haircut is a choice of where locks start, which way they go and where
 * they're cut. The same person always gets the same hair.
 */
import * as THREE from 'three';
import { hash, rng } from '../core/dom';
import { bump, Clay, clamp01, curve, mixn, reach, Sdf, smin, soft, ellipsoid, stick, TAU, V3, Recent } from './clay';
import { mixc } from './face';
import { Head, jawWeight } from './heads';
import { canvasTex } from './looks';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DOWN = v(0, -1, 0);

/** What a piece of hair or hat is made of. Each kind becomes one mesh. */
export type Stuff = 'strand' | 'coil' | 'plait' | 'scalp' | 'cloth' | 'cloth2' | 'metal';

export interface HairWish {
  style: string;
  hair: string;
  age: string;
  fem: number;
  skin: string;
  hat?: 'cap' | 'hijab' | 'police';
  hatColor?: string;
  seed?: string;
  /** How full it is, 1 is normal. */
  volume?: number;
  beard?: number;
  beardKind?: string;
  lipY?: number;
  earrings?: 'hoops' | 'studs' | 'pearls';
  accent?: string;
}

export interface Piece {
  stuff: Stuff;
  geo: THREE.BufferGeometry;
  /** A beard: follows the jaw, and has a color of its own. */
  jaw?: boolean;
  /** Long enough to lie on the shoulders. The lower part stays with the body when the head turns (see Puppet.hang). */
  hangs?: boolean;
}

// ---------- hairlines: how high the hair starts, going around the head from the forehead (0) to the nape (180 degrees)
// ----------
const deg = (l: [number, number][]) => curve(l.map(([a, y]) => [(a * Math.PI) / 180, y]));

const LINES: Record<string, (a: number) => number> = {
  man: deg([
    [0, 0.124], [22, 0.13], [38, 0.124], [49, 0.088], [58, 0.034], [66, -0.024], [72, -0.046], [77, -0.026], [83, 0.02],
    [92, 0.033], [101, 0.028], [108, 0.008], [116, -0.042], [127, -0.086], [148, -0.106], [180, -0.11]
  ]),
  receding: deg([
    [0, 0.142], [16, 0.152], [32, 0.166], [43, 0.144], [53, 0.08], [62, 0.012], [69, -0.034], [73, -0.042], [78, -0.02],
    [84, 0.022], [92, 0.033], [101, 0.028], [109, 0.008], [118, -0.044], [130, -0.086], [150, -0.104], [180, -0.108]
  ]),
  woman: deg([
    [0, 0.132], [22, 0.13], [42, 0.108], [56, 0.064], [66, 0.018], [73, -0.014], [78, 0.0], [84, 0.024], [93, 0.033],
    [102, 0.027], [110, 0.006], [119, -0.046], [131, -0.086], [150, -0.102], [180, -0.106]
  ]),
  kid: deg([
    [0, 0.136], [24, 0.132], [44, 0.106], [58, 0.056], [68, 0.008], [74, -0.02], [79, -0.004], [85, 0.02], [94, 0.027],
    [103, 0.021], [111, 0.0], [120, -0.046], [132, -0.08], [150, -0.094], [180, -0.098]
  ]),
  fringe: deg([
    [0, 0.23], [58, 0.23], [67, 0.08], [71, 0.012], [75, -0.022], [79, -0.004], [85, 0.022], [94, 0.031], [102, 0.026],
    [110, 0.004], [119, -0.046], [131, -0.088], [150, -0.104], [180, -0.108]
  ])
};

/** Neck, shoulders and chest with clothes on, half as wide, as deep to the front and to the back at each height (see bodies.ts). */
const SIDE = curve([
  [0.15, 0.172], [0.35, 0.176], [0.4, 0.172], [0.43, 0.158], [0.458, 0.128], [0.481, 0.096], [0.5, 0.07], [0.52, 0.06], [0.6, 0.056]
]);
const FRONT = curve([
  [0.15, 0.125], [0.32, 0.128], [0.38, 0.119], [0.43, 0.102], [0.47, 0.08], [0.5, 0.066], [0.52, 0.056], [0.6, 0.052]
]);
const BACK = curve([
  [0.15, 0.115], [0.35, 0.124], [0.41, 0.12], [0.45, 0.105], [0.475, 0.09], [0.5, 0.074], [0.52, 0.064], [0.6, 0.056]
]);

/** The same body seen from the head: how big a head is next to it, how far up, and how wide and deep the body is. */
const PLACE = (kid: boolean) => (
  kid ? { size: 1.27, up: 0.702, wide: 0.76, deep: 0.88 } : { size: 1, up: 0.754, wide: 1, deep: 1 }
);

/**
 * Where a point of long hair lies on a straight body: x, height above the hips, z. `girth` is how wide and deep this person's
 * clothes really are at a height.
 */
export function onBody(x: number, y: number, z: number, kid: boolean, girth: (y: number) => [number, number, number]): V3 {
  const at = PLACE(kid), h = y * at.size + at.up, [a, f, b] = girth(h), k = soft(0.52, 0.46, h);
  const front = z * at.size + 0.014 > 0;
  /** How deep a body of this width and depth is here, beside its middle. */
  const deep = (across: number, wide: number, far: number) =>
    far * Math.pow(Math.max(0, 1 - Math.pow(across / wide, 2.4)), 1 / 2.4);
  const usual = SIDE(h) * at.wide, x1 = x * at.size * mixn(1, Math.min(1.1, Math.max(0.86, a / usual)), k);
  const more = deep(Math.abs(x1), a, front ? f : b) - deep(Math.abs(x) * at.size, usual, (front ? FRONT(h) : BACK(h)) * at.deep);
  return [x1, h, z * at.size + 0.014 + (front ? 1 : -1) * more * k];
}

/** Long hair is combed onto this body. */
const shoulders = (kid: boolean): Sdf => {
  const { size, up, wide, deep } = PLACE(kid);
  return (x0, y0, z0) => {
    const x = Math.abs(x0) * size, y = y0 * size + up, z = z0 * size + 0.014;
    if (y < 0.15) return 1;
    const a = SIDE(y) * wide, d = (z > 0 ? FRONT(y) : BACK(y)) * deep, u = x / a, w = Math.abs(z) / d;
    const body = (Math.pow(Math.pow(u, 2.4) + Math.pow(w, 2.4), 1 / 2.4) - 1) * Math.min(a, d);
    const arm = ellipsoid(x, y, z, 0.176 * wide, 0.372, -0.004, 0.066, 0.072, 0.066);
    return smin(body, arm, 0.02) / size;
  };
};

interface Strand {
  len: number;
  n?: number;
  /** Which way it's combed at the root. */
  go: THREE.Vector3;
  /** How much it falls. */
  fall?: number;
  /** Distance from the scalp along the way. */
  lift: (t: number) => number;
  /** Sticks to that distance until here (0 to 1). */
  hold?: number;
  /** How strongly it's drawn to that distance while it's above the ears. */
  hug?: number;
  /** Cut off below this height. */
  cut?: number;
  steer?: (p: THREE.Vector3, t: number, d: THREE.Vector3) => void;
  long?: boolean;
  /** May hang in front of the face (bangs do). */
  over?: boolean;
  /** How wide the face is kept free. */
  clear?: number;
  /** Goes over the ear and behind it, not across. */
  ears?: boolean;
}

/**
 * Long hair falls straight down beside the neck. Right above the shoulder it parts: it lies on the chest or on the back, whichever
 * side it came down on, but not out over the arm.
 */
const slip = (p: THREE.Vector3, d: THREE.Vector3, front: boolean) => {
  const k = soft(-0.03, -0.22, p.y), part = soft(-0.1, -0.25, p.y);
  if (k <= 0) return;
  const side = Math.sign(p.x || 1), out = Math.abs(p.x);
  const x = side * (front ? Math.min(0.128, Math.max(0.09, out)) : Math.min(0.135, out));
  // in toward the neck, and not further out than the body is: from there the strand slides down along it by itself
  d.x += (x - p.x) * 11 * k;
  d.z += ((front ? 0.045 : -0.06) - p.z) * 6 * part;
  d.y -= 1.5 * k;
};

interface Shape {
  w: number;
  h: number;
  tip?: number;
  root?: number;
  sides?: number;
  curl?: number;
  turns?: number;
  wave?: number;
  waves?: number;
  phase?: number;
  inner?: number;
  shade?: number;
  /** Thick enough on the inside to reach the scalp, so nobody sees through under a lock that stands up. */
  fill?: boolean;
}

class Groom {
  clays = new Map<Stuff, Clay>();
  r: () => number;
  line: (a: number) => number;
  private mid: V3 = [0, 0.02, -0.02];
  private rim = new Map<number, THREE.Vector3>();
  private all: Sdf;

  /** The middle of the hairdo, where the locks come from: a point, or a line if it's parted. */
  crown: (a: number) => THREE.Vector3 = () => v(0, 0.92, -0.3).normalize();

  constructor(public head: Head, seed: string, line: keyof typeof LINES) {
    this.r = rng(hash(seed));
    this.line = LINES[line];
    const body = shoulders(line === 'kid');
    this.all = (x, y, z) => {
      const d = head.skull(x, y, z);
      return y < -0.14 ? smin(d, body(x, y, z), 0.02) : d;
    };
  }

  clay(s: Stuff) {
    let c = this.clays.get(s);
    if (!c) this.clays.set(s, (c = new Clay()));
    return c;
  }

  /** Does something while the hairline is this much lower. */
  lowered(by: (a: number) => number, f: () => void) {
    const line = this.line;
    this.line = a => line(a) - by(a);
    this.rim.clear();
    f();
    this.line = line;
    this.rim.clear();
  }

  /** Direction to the hairline at this angle around the head. */
  private edge(a: number) {
    const k = Math.round(a * 400), old = this.rim.get(k);
    if (old) return old;
    const p = this.head.around(a, this.line(Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))));
    p.x -= this.mid[0];
    p.y -= this.mid[1];
    p.z -= this.mid[2];
    p.normalize();
    this.rim.set(k, p);
    return p;
  }

  /** A place on the scalp: q = 0 at the hairline, 1 at the crown or the parting. */
  at(a: number, q: number, off = 0) {
    const e = this.edge(a), c = this.crown(a);
    const w = Math.acos(Math.max(-1, Math.min(1, e.dot(c)))) || 1e-4;
    const s = Math.sin(w) || 1e-4;
    const d = v().addScaledVector(e, Math.sin((1 - q) * w) / s).addScaledVector(c, Math.sin(q * w) / s).normalize();
    const r = this.find(d, off);
    return v(this.mid[0] + d.x * r, this.mid[1] + d.y * r, this.mid[2] + d.z * r);
  }

  private lastR = 0.2;

  /** The same as reach(), but it starts at the last answer: neighbors are close to each other. */
  private find(d: THREE.Vector3, off: number) {
    const f = this.head.skull, m = this.mid;
    let a = this.lastR;
    let fa = f(m[0] + d.x * a, m[1] + d.y * a, m[2] + d.z * a) - off;
    let b = a - fa * 1.05;

    for (let i = 0; i < 6; i++) {
      const fb = f(m[0] + d.x * b, m[1] + d.y * b, m[2] + d.z * b) - off;
      if (Math.abs(fb) < 0.0001) return (this.lastR = b);
      const s = (fb - fa) / (b - a || 1e-9), n = b - fb / (s > 0.3 ? s : 1);
      a = b;
      fa = fb;
      b = n;
    }

    return (this.lastR = reach(f, m, d, off, 0.45));
  }

  /** From the crown toward the hairline, along the scalp. */
  away(a: number, q: number) {
    return this.at(a, Math.max(0, q - 0.06)).sub(this.at(a, Math.min(1, q + 0.06))).normalize();
  }

  /** Long enough to lie on the body. */
  long = false;

  /** Which way is out: away from the head, and further down away from the shoulders and the chest. */
  out(p: THREE.Vector3, o = v()) {
    const low = this.long ? soft(-0.15, -0.27, p.y) : 0;
    if (low < 1) this.head.normal(p, o);
    if (low <= 0) return o;
    const q = v();
    this.near(this.all, p, q);
    return low < 1 ? o.lerp(q, low).normalize() : o.copy(q);
  }

  /** One lock's way from the scalp to its end. */
  strand(root: THREE.Vector3, s: Strand): THREE.Vector3[] {
    const n = s.n || 11, ds = s.len / (n - 1), p = root.clone();
    const d = s.go.clone().normalize(), N = v(), pts = [p.clone()];
    const f = s.long ? this.all : this.head.skull;
    const side = Math.sign(d.x * 0.02 + p.x) || 1;
    const fall = s.fall ?? 0.3;
    let front: boolean | null = null;

    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      d.lerp(DOWN, fall * (0.35 + 0.9 * t));
      s.steer?.(p, t, d);
      if (s.long && p.y < -0.05) {
        front ??= p.z > -0.012;
        slip(p, d, front);
      }
      this.near(f, p, N);
      const hold = t < (s.hold ?? 0);
      const into = d.dot(N);
      if (into < 0 || hold) d.addScaledVector(N, -into);
      d.normalize();
      const o = p.clone();
      p.addScaledVector(d, ds);

      let want = mixn(0.002, s.lift(t), soft(0, 0.2, t));
      // full around the head, but on the clothes it lies flat
      if (front !== null) want = mixn(want, Math.min(want, 0.0095), soft(-0.14, -0.24, p.y));
      if (front !== null && p.y < -0.17) {
        // on the shoulders it gives way to the front or to the back, but never sideways: it would stand out over the arm
        p.x = Math.sign(p.x || 1) * Math.min(Math.abs(p.x), Math.abs(o.x));
        for (let q = 0; q < 5; q++) p.z += (front ? 1 : -1) * Math.max(0, want - f(p.x, p.y, p.z));
      }
      const h = f(p.x, p.y, p.z);
      this.near(f, p, N);
      if (h < want) p.addScaledVector(N, want - h);
      else if (hold) p.addScaledVector(N, (want - h) * 0.85);
      else if (s.hug && p.y > -0.1) p.addScaledVector(N, (want - h) * s.hug * soft(-0.1, 0.0, p.y));
      // what has reached the chest or the back stays there and doesn't hang in the air in front of it
      else if (front !== null) p.addScaledVector(N, (want - h) * 0.6 * soft(-0.24, -0.31, p.y));
      d.subVectors(p, o).normalize();

      if (!s.over && p.z > 0.02) {
        // The face stays free: whatever comes near it goes around
        const y = (p.y + 0.045) / 0.178;
        const edge = y * y < 1 ? this.head.shape.w * (s.clear ?? 0.9) * Math.sqrt(1 - y * y) * soft(0.02, 0.07, p.z) : 0;
        if (Math.abs(p.x) < edge) {
          p.x = side * edge;
          const q = f(p.x, p.y, p.z);
          if (q < want) {
            this.near(f, p, N);
            p.addScaledVector(N, want - q);
          }
        }
      }

      if (s.ears) {
        const e = this.head.shape.ear, k = (p.z + 0.012) / (0.036 + 0.02 * e.size);
        if (Math.abs(k) < 1 && Math.abs(p.x) > 0.08) {
          const rim = e.y + 0.046 * e.size + 0.006 - 0.02 * k * k;
          if (p.y < rim) {
            p.y += (rim - p.y) * 0.8;
            const q = f(p.x, p.y, p.z);
            this.near(f, p, N);
            p.addScaledVector(N, want - q);
          }
        }
      }

      if (s.cut !== undefined && p.y < s.cut && i > 2) {
        const a = pts[pts.length - 1];
        if (a.y > s.cut + 0.002) {
          const k = (a.y - s.cut) / (a.y - p.y || 1);
          pts.push(a.clone().lerp(p, k));
        }
        break;
      }

      pts.push(p.clone());
    }

    // over the shoulder it bends softly, without a kink
    if (s.long)
      for (let pass = 0; pass < 3; pass++)
        for (let i = 2; i < pts.length - 1; i++) {
          const k = 0.5 * soft(-0.1, -0.18, pts[i].y);
          if (k > 0) pts[i].lerp(N.addVectors(pts[i - 1], pts[i + 1]).multiplyScalar(0.5), k);
        }

    return pts;
  }

  /** Just below the hairline, for short hair that mustn't hang over ears and neck. */
  edgeAt = (a: number) => this.line(wrapA(a)) - 0.007;

  private near(f: Sdf, p: THREE.Vector3, N: THREE.Vector3) {
    const e = 0.002, h = f(p.x, p.y, p.z);
    N.set(f(p.x + e, p.y, p.z) - h, f(p.x, p.y + e, p.z) - h, f(p.x, p.y, p.z + e) - h);
    if (N.lengthSq() < 1e-12) N.set(0, 1, 0);
    N.normalize();
  }

  /** Turns a line of points into a lock with body: widest in the first half, thin at the end. */
  lock(pts: THREE.Vector3[], s: Shape, stuff: Stuff = 'strand') {
    if (pts.length < 3) return;
    pts = pts.map((q, i) => (
      i && i < pts.length - 1 ? q.clone().multiplyScalar(2).add(pts[i - 1]).add(pts[i + 1]).multiplyScalar(0.25) : q
    ));
    const c = this.clay(stuff), u0 = s.shade ?? this.r() * 0.86, tip = s.tip ?? 0.12;
    const root = s.root ?? 0.42, N = v();
    let P = pts;

    if (s.wave || s.curl) {
      // bend it into waves, or wind it into a spiral
      let long = 0;
      for (let i = 1; i < pts.length; i++) long += pts[i].distanceTo(pts[i - 1]);
      const m = s.curl ? Math.max(9, Math.round((s.turns || 3) * 9)) : Math.max(10, Math.min(23, Math.round(long / 0.026)));
      const line = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const raw = line.getPoints(m);
      const ph = s.phase ?? this.r() * TAU;
      const T = v(), O = v(), W = v();

      P = raw.map((q, i) => {
        const t = i / m;
        T.subVectors(raw[Math.min(m, i + 1)], raw[Math.max(0, i - 1)]).normalize();
        this.out(q, O);
        O.addScaledVector(T, -O.dot(T)).normalize();
        W.crossVectors(T, O);
        const o = q.clone();

        if (s.curl) {
          const a = ph + t * (s.turns || 3) * TAU;
          const k = s.curl * soft(0, 0.22, t) * (1 - 0.35 * t);
          o.addScaledVector(W, Math.cos(a) * k).addScaledVector(O, (Math.sin(a) + 0.75) * k);
        } else {
          const a = ph + t * (s.waves || 2) * TAU, flat = this.long ? soft(-0.18, -0.3, q.y) : 0;
          const k = s.wave! * soft(0.05, 0.4, t) * mixn(1, 0.45, flat);
          o.addScaledVector(W, Math.sin(a) * k).addScaledVector(O, Math.max(0, Math.cos(a)) * k * 0.7);
        }

        return o;
      });
    } else if (pts.length > 6 && stuff === 'strand') P = bends(pts);

    const prof = (t: number) => (t < 0.32 ? mixn(root, 1, soft(0, 0.32, t)) : mixn(1, tip, Math.pow((t - 0.32) / 0.68, 2.4)));

    c.tube(
      P, s.sides || 6, t => {
        const k = prof(t), y = P[Math.round(t * (P.length - 1))].y;
        // where a long, flat lock turns from the side of the head to the chest it's gathered, or its edge would stick out there
        const turn = this.long ? soft(-0.12, -0.2, y) * soft(-0.34, -0.25, y) : 0;
        return [s.w * 0.5 * k * (1 - 0.45 * turn), s.h * 0.5 * Math.min(1, k * 1.15) * (1 + 0.35 * turn)];
      }, p => this.out(p, N), (t, k) => [u0 + (k < 0.5 ? k * 0.24 : (1 - k) * 0.24), 0.02 + t * 0.96],
      s.fill
        ? (p, h) => Math.max(h * 0.45, (Math.min(0.1, this.head.skull(p.x, p.y, p.z)) - 0.004) * soft(-0.05, 0.02, p.y))
        : s.inner ?? 0.45
    );
    // close the end
  }

  /** The layer right on the scalp, so no skin shows between the locks. `thick(q, a)` is how high it stands. */
  cap(
    thick: (q: number, a: number) => number,
    stuff: Stuff = 'strand',
    o: { rows?: number; cols?: number; top?: number; uv?: (a: number, q: number) => [number, number] } = {}
  ) {
    const R = o.rows || 13, C = o.cols || 72, Q = [0, 0.02, 0.06, 0.12, 0.2];
    for (let i = 0; i < R - 5; i++) Q.push(mixn(0.3, o.top ?? 1, i / (R - 6)));
    const c = this.clay(stuff);

    c.grid(
      R, C + 1, true, (r, k, s) => {
        const a = ((k % C) / C) * TAU - Math.PI, q = Q[r];
        const p = this.at(a, q, r === 0 ? 0.0012 : 0.0016 + thick(q, a) * soft(0, 0.2, q));
        s.x = p.x;
        s.y = p.y;
        s.z = p.z;
        const u = o.uv ? o.uv(((k / C) * 2 - 1) * Math.PI, q) : [(k / C) * 6, 0.12 + q * 0.3] as [number, number];
        s.u = u[0];
        s.v = u[1];
      }, { flip: true }
    );
  }

  /** Roots spread evenly over the scalp in rings, each ring shifted against the next. */
  roots(rows: [number, number][], f: (a: number, q: number, i: number, row: number) => void, jitter = 0.5) {
    rows.forEach(([q, n], j) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + (j % 2) * 0.5 + (this.r() - 0.5) * jitter) / n) * TAU - Math.PI;
        f(a, clamp01(q + (this.r() - 0.5) * 0.05), i, j);
      }
    });
  }
}

/** The same line with the points where they're needed: close together where it bends, far apart where it's straight. */
function bends(pts: THREE.Vector3[]): THREE.Vector3[] {
  const fine = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(pts.length * 3);
  const cost = [0], a = v(), b = v();

  for (let i = 1; i < fine.length; i++) {
    a.subVectors(fine[i], fine[i - 1]);
    const l = a.length();
    cost.push(cost[i - 1] + l / 0.036 + (i > 1 && l > 1e-6 && b.lengthSq() > 1e-12 ? a.angleTo(b) / 0.24 : 0));
    b.copy(a);
  }

  const all = cost[cost.length - 1];
  const n = Math.max(7, Math.min(17, Math.round(all)));
  const o: THREE.Vector3[] = [];

  for (let i = 0, k = 1; i <= n; i++) {
    const c = (i / n) * all;
    while (k < cost.length - 1 && cost[k] < c) k++;
    o.push(fine[k - 1].clone().lerp(fine[k], clamp01((c - cost[k - 1]) / (cost[k] - cost[k - 1] || 1))));
  }

  return o;
}

const wrapA = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

// ---------- the haircuts ----------
type Cut = (g: Groom, w: HairWish) => void;

/** How a whole layer of locks falls. `a` goes around the head, `q` from the hairline (0) to the crown (1), `t` along the lock. */
interface Falling {
  /** Rings of locks: how far up they start, and how many. */
  rows: [number, number][];
  len: (a: number, q: number) => number;
  /** The height where the scissors went. */
  cut: (a: number) => number;
  w: number;
  h: number;
  /** Distance from the scalp. */
  lift: (t: number, a: number, q: number) => number;
  fall?: number;
  hold?: number;
  hug?: number;
  /** How uneven the ends are. */
  jag?: number;
  wave?: number;
  waves?: number;
  curl?: number;
  turns?: number;
  sides?: number;
  steer?: Strand['steer'];
  go?: (a: number, q: number, d: THREE.Vector3) => void;
  long?: boolean;
  over?: boolean;
  tip?: number;
  skip?: (a: number, q: number) => boolean;
  n?: number;
  fill?: boolean;
}

/** Locks from the crown or parting, down over the head to a cutting line. The base of most haircuts. */
function falling(g: Groom, o: Falling) {
  g.roots(o.rows, (a, q, i, row) => {
    if (o.skip?.(a, q)) return;
    const p = g.at(a, q, 0.004), d = g.away(a, q);
    o.go?.(a, q, d);
    const k = 0.85 + g.r() * 0.3;

    const pts = g.strand(p, {
      len: o.len(a, q) * k,
      n: o.n || 12,
      go: d,
      fall: o.fall,
      hold: o.hold,
      hug: o.hug ?? 0.75,
      lift: t => o.lift(t, a, q) + row * 0.0006 + (i % 2) * o.h * 0.16 * Math.min(1, t * 4),
      cut: o.cut(a) + (g.r() - 0.5) * (o.jag ?? 0.03),
      steer: o.steer,
      long: o.long,
      over: o.over,
      /* half the lock's width on top, so its edge doesn't hang over an eye either */ clear:
        (o.curl ? 1.12 : 0.9) + (o.w * 0.4) / g.head.shape.w
    });

    g.lock(pts, {
      w: o.w * k, h: o.h * (0.85 + g.r() * 0.3), tip: o.tip, wave: o.wave, waves: o.waves, curl: o.curl, turns: o.turns,
      sides: o.sides, fill: o.fill
    });
  });
}

const parted = (x: number, front = 0.72, back = -0.5) => (a: number) => v(
  x,
  0.92,
  mixn(front, back, (1 - Math.cos(a)) / 2)
).normalize();

/** Hair combed back from the hairline to one place, close to the head. */
function gathered(
  g: Groom,
  to: THREE.Vector3,
  o: { n?: number; w?: number; lift?: number; puff?: number; skip?: (a: number) => boolean } = {}
) {
  const n = o.n || 46;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU - Math.PI + (g.r() - 0.5) * 0.05;
    if (o.skip?.(a)) continue;
    const p = g.at(a, 0.012, 0.001), d = to.clone().sub(p), L = d.length();
    const lift = (o.lift ?? 0.008) + g.r() * 0.003;

    const pts = g.strand(p, {
      len: L * 1.32,
      n: 12,
      go: d,
      over: true,
      fall: 0,
      hold: 1,
      lift: t => mixn(
        0.003,
        lift + (o.puff || 0) * Math.sin(Math.PI * Math.min(1, t * 1.1)) * soft(2.4, 0.6, wrapA(a)),
        soft(0, 0.25, t)
      ),
      steer: (q, t, e) => { e.lerp(v().subVectors(to, q).normalize(), 0.45); }
    });

    const end = pts.findIndex(q => q.distanceTo(to) < 0.03);
    g.lock(end > 3 ? pts.slice(0, end + 1) : pts, { w: o.w || 0.03, h: 0.0095, tip: 0.5, root: 0.62 });
  }
}

/** A ball of hair, wound up. */
function knot(g: Groom, c: THREE.Vector3, r: number, axis: THREE.Vector3, flat = 0.82) {
  const X = v(1, 0, 0).cross(axis).normalize(), Y = v().crossVectors(axis, X);
  if (X.lengthSq() < 0.5) X.set(0, 0, 1);
  const clay = g.clay('strand');

  clay.ball(0, 0, 0, 1, 1, 1, 14, [0.4, 0.4], o => {
    const p = v()
      .addScaledVector(X, o.x * r * 0.9)
      .addScaledVector(Y, o.z * r * 0.9)
      .addScaledVector(axis, o.y * r * flat * 0.9)
      .add(c);

    o.x = p.x;
    o.y = p.y;
    o.z = p.z;
  });

  for (let i = 0; i < 13; i++) {
    const ph = (i / 13) * TAU, pts: THREE.Vector3[] = [];

    for (let k = 0; k <= 12; k++) {
      const t = k / 12, th = mixn(0.18, 2.5, t), a = ph + t * 2.7;
      pts.push(
        v()
          .addScaledVector(X, Math.sin(th) * Math.cos(a) * r)
          .addScaledVector(Y, Math.sin(th) * Math.sin(a) * r)
          .addScaledVector(axis, Math.cos(th) * r * flat)
          .add(c)
      );
    }

    const u0 = g.r() * 0.86;
    clay.tube(
      pts, 6, t => [r * 0.27 * Math.sin(Math.PI * mixn(0.18, 0.9, t)), r * 0.2 * Math.sin(Math.PI * mixn(0.2, 0.9, t))],
      p => v().subVectors(p, c), (t, k) => [u0 + (k < 0.5 ? k * 0.24 : (1 - k) * 0.24), t], 0.4
    );
  }
}

/** Loose hairs at the temples and the neck. */
function wisps(g: Groom, list: [number, number, number][], w = 0.009) {
  for (const [a, q, len] of list) {
    const p = g.at(a, q, 0.002);
    g.lock(
      g.strand(p, { len, n: 10, go: g.away(a, q).add(v(0, -0.6, 0.15)), fall: 0.35, over: true, lift: t => 0.003 + 0.016 * t }),
      { w, h: w * 0.55, tip: 0.05, wave: 0.006, waves: 1.1 }
    );
  }
}

/** Three strands over each other, along a line. */
function plait(g: Groom, pts: THREE.Vector3[], r: number, taper = 0.75) {
  const N = v();
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  const line = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const n = Math.max(8, r > 0.02 ? Math.round(len / (r * 0.5)) : Math.min(17, Math.round(len / 0.03)));
  const P = line.getSpacedPoints(n);
  const turns = len / (r * 4.6);

  g.clay('plait').tube(
    P, r > 0.02 ? 10 : 5, t => {
      // it grows out of the scalp instead of starting as a blunt end
      const k = r * mixn(1, taper, t) * (t > 0.96 ? 0.6 : 1) * mixn(0.3, 1, soft(0, r > 0.02 ? 0.02 : 0.1, t));
      const b = r > 0.02 ? 1 + 0.13 * Math.cos(t * turns * TAU * 2) : 1;
      return [k * 1.12 * b, k * 0.86 * b];
    }, p => g.out(p, N), (t, k) => [k * 2, t * turns]
  );
}

const CUTS: Record<string, Cut> = {
  bald: (g, w) => {
    if (w.age === 'old' || w.age === 'older') {
      // a soft band from ear to ear around the back. Its edge is a line of its own, just under the skin, so it's never ragged
      g.line = LINES.fringe;
      const R = 9, C = 56, a0 = 1.36, top = (a: number) => mixn(0.3, 0.52, soft(a0, 2.3, wrapA(a)));
      g.clay('strand').grid(R + 1, C + 1, false, (r, k, o) => {
        const u = r / R, a = mixn(a0, TAU - a0, k / C), q = mixn(0, top(a), u);
        const rim = Math.min(1, Math.min(u, 1 - u) * 5) * Math.min(1, Math.min(k, C - k) * 0.45);
        const p = g.at(a, q, r === 0 || r === R || k === 0 || k === C ? -0.002 : 0.004 + 0.0085 * Math.sqrt(rim));
        o.x = p.x;
        o.y = p.y;
        o.z = p.z;
        o.u = (k / C) * 5;
        o.v = 0.3 + 0.4 * (1 - u);
      }, { flip: true });
      falling(g, {
        rows: [[0.3, 34], [0.17, 38], [0.06, 40]],
        len: () => 0.07,
        cut: a => mixn(-0.03, -0.112, soft(1.6, 2.6, wrapA(a))),
        w: 0.036,
        h: 0.012,
        lift: t => 0.0115 + 0.003 * t,
        fall: 0.42,
        jag: 0.012,
        tip: 0.4,
        skip: a => wrapA(a) < 1.62
      });
    }
  },
  buzz: g => {
    g.cap((q, a) => 0.0055 + 0.004 * q, 'coil', { uv: (a, q) => [a * 5, q * 7] });
  },
  short: (g, w) => {
    const k = w.volume ?? 1;
    g.crown = () => v(0.07, 0.9, -0.4).normalize();
    g.cap((q, a) => mixn(0.0085, 0.017 * k, soft(0.12, 0.62, q)));

    // from the crown forward and a little to one side. Every lock runs all the way to the hairline, so there are no rows to see
    const lay = (rows: [number, number][], base: number, h: number) => g.roots(rows, (a, q) => {
      if (wrapA(a) > 1.5) return;
      const p = g.at(a, q, 0.006), b = wrapA(a);
      const d = g.away(a, q).add(v(0.3 * Math.cos(a) + (g.r() - 0.5) * 0.22, 0, 0.1));
      const end = g.line(b) + mixn(-0.004, 0.02, soft(0.5, 1.1, b)) + (g.r() - 0.5) * 0.018;

      g.lock(
        g.strand(p, {
          len: 0.27,
          n: 15,
          go: d,
          fall: 0.1,
          hug: 0.8,
          over: true,
          lift: t => base + (0.008 + 0.009 * soft(1.1, 0.3, b)) * k * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)),
          cut: end
        }),
        { w: 0.05, h, tip: 0.14, root: 0.4 }
      );
    });

    lay([[0.5, 24], [0.72, 20]], 0.011, 0.015);
    lay([[0.9, 14], [0.62, 18]], 0.016, 0.018);
  },
  part: (g, w) => {
    const k = w.volume ?? 1, px = 0.46;
    g.cap((q, a) => mixn(0.0075, 0.014, q));
    g.crown = parted(px, 0.72, -0.55);

    // from the parting over the top to the other side, highest in front
    const m: V3 = [0, 0.02, -0.02];

    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 15; i++) {
        const f = (i + 0.5 + j * 0.5) / 15.5, z = mixn(0.98, -0.8, f);
        const c = v(px - 0.05 - j * 0.2, 0.92 - 0.16 * soft(0.45, 1, z), z).normalize();
        const r = reach(g.head.skull, m, c, 0.004, 0.45);
        const p = v(c.x * r, 0.02 + c.y * r, c.z * r - 0.02);
        const front = soft(0.0, 0.8, z);
        g.lock(
          g.strand(p, {
            len: 0.215 - j * 0.03 + 0.025 * g.r(),
            n: 13,
            go: v(-1, 0.3 + 0.55 * front, 0.2 * front - 0.3 * (1 - front)),
            fall: 0.16,
            hug: 0.75,
            over: true,
            lift: t => 0.012 + j * 0.004 + (0.016 + 0.024 * front) * k * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.9)),
            cut: 0.03 + g.r() * 0.022
          }),
          { w: 0.056, h: 0.02, tip: 0.24, fill: true }
        );
      }

    for (let i = 0; i < 8; i++) {
      const a = mixn(0.38, -0.95, (i + 0.5) / 8), p = g.at(a, 0.015, 0.002);
      g.lock(
        g.strand(p, {
          len: 0.13,
          n: 10,
          go: v(-0.8, 0.8, 0.25),
          fall: 0.05,
          hug: 0.6,
          over: true,
          lift: t => 0.01 + 0.026 * k * Math.sin(Math.PI * Math.min(1, t * 0.8))
        }),
        { w: 0.055, h: 0.02, tip: 0.25, fill: true }
      );
    }

    for (let i = 0; i < 9; i++) {
      const z = mixn(0.82, -0.7, (i + 0.5) / 9);
      const c = v(px, 0.92, z).normalize();
      const r = reach(g.head.skull, m, c, 0.004, 0.45);
      const p = v(c.x * r, 0.02 + c.y * r, c.z * r - 0.02);
      g.lock(g.strand(p, { len: 0.115, n: 9, go: v(1, -0.1, -0.12), fall: 0.28, hold: 1, lift: () => 0.0115, cut: 0.02 }), {
        w: 0.05,
        h: 0.012,
        tip: 0.3
      });
    }
  },
  mop: (g, w) => {
    const k = w.volume ?? 1;
    g.crown = () => v(0.06, 0.93, -0.24).normalize();
    g.cap(q => 0.012 + 0.006 * q);

    const cut = (a: number) => {
      const b = wrapA(a);
      return b < 0.8 ? mixn(0.052, 0.036, b / 0.8) :
        b < 1.25 ? mixn(0.036, -0.048, soft(0.8, 1.25, b)) :
        mixn(-0.058, -0.142, soft(1.5, 2.4, b));
    };

    const lay = (rows: [number, number][], base: number, puff: number, wd: number, h: number) => falling(g, {
      rows,
      len: (a, q) => 0.125 + 0.115 * q,
      cut,
      w: wd,
      h,
      fall: 0.2,
      jag: 0.034,
      over: true,
      lift: (t, a) => base + puff * k * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.05)) + 0.012 * soft(0.75, 1, t),
      wave: 0.0075,
      waves: 0.8,
      tip: 0.05,
      go: (a, q, d) => {
        d.x += 0.34 * Math.cos(a) * (0.6 + g.r());
        d.x += (g.r() - 0.5) * 0.55;
        d.z += (g.r() - 0.5) * 0.3;
      }
    });

    lay([[0.1, 20], [0.24, 20], [0.4, 18]], 0.012, 0.012, 0.036, 0.017);
    lay([[0.56, 15], [0.72, 12], [0.88, 8]], 0.02, 0.021, 0.04, 0.021);
    lay([[0.8, 9], [0.95, 6]], 0.027, 0.03, 0.036, 0.021);
  },
  wavy: (g, w) => {
    const k = w.volume ?? 1;
    g.crown = parted(0.24, 0.8, -0.4);
    g.cap(q => 0.011 + 0.004 * q);
    const cut = (a: number) => mixn(-0.385, -0.415, soft(0.9, 2.2, wrapA(a)));
    const steer: Strand['steer'] = (p, t, d) => {
      if (p.y > 0.0 && p.z > 0.06) d.x += Math.sign(p.x || 1) * 0.36;
    };

    falling(g, {
      rows: [[0.06, 19], [0.22, 19], [0.4, 18]],
      len: () => 0.6,
      cut,
      w: 0.072,
      h: 0.021,
      fall: 0.32,
      lift: t => 0.011 + 0.007 * Math.sin(Math.PI * t),
      wave: 0.012,
      waves: 1.7,
      jag: 0.05,
      long: true,
      n: 16,
      tip: 0.2,
      steer,
      skip: a => wrapA(a) < 0.62
    });

    falling(g, {
      rows: [[0.7, 17], [0.95, 17]],
      len: () => 0.68,
      cut: a => cut(a) + 0.015,
      w: 0.074,
      h: 0.024,
      fall: 0.26,
      lift: t => 0.018 + 0.016 * k * Math.sin(Math.PI * Math.min(1, t * 1.1)),
      wave: 0.016,
      waves: 1.9,
      jag: 0.07,
      long: true,
      n: 17,
      tip: 0.1,
      steer
    });
  },
  long: (g, w) => {
    const k = w.volume ?? 1;
    g.crown = parted(0.0, 0.8, -0.4);
    g.cap(q => 0.01 + 0.003 * q);
    const cut = (a: number) => mixn(-0.4, -0.45, soft(0.9, 2.2, wrapA(a)));
    const steer: Strand['steer'] = (p, t, d) => {
      if (p.y > 0.0 && p.z > 0.06) d.x += Math.sign(p.x || 1) * 0.42;
    };

    falling(g, {
      rows: [[0.06, 19], [0.22, 19], [0.4, 18]],
      len: () => 0.66,
      cut,
      w: 0.07,
      h: 0.018,
      fall: 0.34,
      lift: t => 0.01 + 0.004 * t,
      wave: 0.004,
      waves: 1,
      jag: 0.025,
      long: true,
      n: 16,
      tip: 0.3,
      steer,
      skip: a => wrapA(a) < 0.62
    });

    falling(g, {
      rows: [[0.7, 17], [0.95, 18]],
      len: () => 0.72,
      cut: a => cut(a) + 0.01,
      w: 0.066,
      h: 0.018,
      fall: 0.28,
      lift: t => 0.015 + 0.009 * k * Math.sin(Math.PI * Math.min(1, t * 1.2)),
      wave: 0.005,
      waves: 1.1,
      jag: 0.045,
      long: true,
      n: 17,
      tip: 0.16,
      steer
    });
  },
  bob: (g, w) => {
    const k = w.volume ?? 1;
    g.crown = parted(0.3, 0.8, -0.35);
    g.cap(q => 0.011 + 0.004 * q);

    const cut = (a: number) => mixn(-0.158, -0.142, soft(1.2, 2.6, wrapA(a)));
    const steer: Strand['steer'] = (p, t, d) => {
      if (p.y > 0.0 && p.z > 0.05) d.x += Math.sign(p.x || 1) * 0.34;
      if (p.y < -0.08) d.x -= p.x * 1.6;
    };

    falling(g, {
      rows: [[0.06, 20], [0.22, 20], [0.4, 18]],
      len: () => 0.4,
      cut,
      w: 0.068,
      h: 0.02,
      fall: 0.32,
      lift: t => 0.013 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.3)),
      jag: 0.012,
      tip: 0.5,
      n: 13,
      steer,
      skip: a => wrapA(a) < 0.6
    });

    falling(g, {
      rows: [[0.66, 17], [0.95, 18]],
      len: () => 0.46,
      cut: a => cut(a) + 0.006,
      w: 0.068,
      h: 0.022,
      fall: 0.26,
      lift: t => 0.02 + 0.02 * k * Math.sin(Math.PI * Math.min(1, t * 1.15)),
      jag: 0.024,
      tip: 0.32,
      n: 14,
      steer,
      fill: true
    });
  },
  bun: (g, w) => {
    const top = v(0, 0.205, -0.115);
    gathered(g, top, { puff: 0.008 });
    g.cap(() => 0.008);
    const c = v(0, 0.262, -0.128);
    knot(g, c, w.fem > 0.5 ? 0.078 : 0.056, v(0, 0.9, -0.32).normalize());

    wisps(
      g,
      w.fem > 0.5
        ? [[1.12, 0.03, 0.15], [-1.16, 0.03, 0.135], [1.3, 0.05, 0.1], [-0.5, 0.02, 0.07], [2.8, 0.02, 0.05], [-2.6, 0.02, 0.05]]
        : [[1.2, 0.03, 0.05]]
    );
  },
  updo: g => {
    gathered(g, v(0, 0.172, -0.168), { puff: 0.034, w: 0.036 });
    g.cap(q => 0.01 + 0.018 * q);
    knot(g, v(0, 0.224, -0.172), 0.09, v(0, 0.8, -0.6).normalize());
    wisps(g, [[1.1, 0.03, 0.14], [-1.12, 0.03, 0.15], [0.62, 0.02, 0.08], [2.8, 0.02, 0.05]]);
  },
  pony: (g, w) => {
    const to = v(0, 0.188, -0.158);
    gathered(g, to, { puff: 0.009 });
    g.cap(() => 0.009);
    g.clay('cloth').ball(0, 0.206, -0.176, 0.03, 0.03, 0.027, 10);

    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      const p = v(Math.cos(a) * 0.014, 0.212 + Math.sin(a) * 0.012, -0.182);
      g.lock(
        g.strand(p, {
          len: 0.36 + g.r() * 0.06,
          n: 14,
          go: v(0.3 + Math.cos(a) * 0.5, 1.1 + Math.sin(a) * 0.3, -0.75),
          fall: 0.27,
          lift: () => 0.03,
          long: true,
          over: true
        }),
        { w: 0.048, h: 0.024, tip: 0.08, wave: 0.011, waves: 1.3, root: 0.5 }
      );
    }

    wisps(
      g,
      w.fem > 0.5 ? [[1.1, 0.03, 0.16], [-1.13, 0.03, 0.15], [0.6, 0.02, 0.07], [-0.66, 0.02, 0.08], [2.7, 0.02, 0.06]] : []
    );
  },
  pigtails: g => {
    g.crown = parted(0, 0.8, -0.6);
    g.cap(() => 0.009);

    for (const s of [1, -1]) {
      const to = v(s * 0.178, 0.03, -0.075);
      gathered(g, to, { n: 44, w: 0.028, skip: a => Math.sin(a) * s < -0.02 });
      g.clay('cloth').ball(s * 0.194, 0.028, -0.078, 0.02, 0.024, 0.024, 9);

      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * TAU;
        const p = v(s * 0.2, 0.028 + Math.sin(a) * 0.011, -0.08 + Math.cos(a) * 0.011);
        g.lock(
          g.strand(p, {
            len: 0.2 + g.r() * 0.04,
            n: 12,
            go: v(s, 0.12 + Math.sin(a) * 0.3, Math.cos(a) * 0.35),
            fall: 0.27,
            lift: () => 0.03,
            long: true
          }),
          { w: 0.032, h: 0.019, tip: 0.07, wave: 0.01, waves: 1.2, root: 0.5 }
        );
      }
    }

    fringe(g, 0.055, 13);
  },
  puffs: g => {
    g.crown = parted(0, 0.8, -0.6);
    g.cap(() => 0.007, 'coil', { uv: (a, q) => [a * 4, q * 6] });
    for (const s of [1, -1]) {
      const c = v(s * 0.158, 0.19, -0.055);
      fuzz(g, c, 0.105, 26);
      g.clay('cloth').ball(s * 0.112, 0.166, -0.045, 0.03, 0.03, 0.03, 10);
    }
  },
  topknot: g => {
    g.cap(() => 0.0075, 'coil', { uv: (a, q) => [a * 4, q * 6] });
    fuzz(g, v(0, 0.262, -0.07), 0.112, 28);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU;
      pts.push(v(Math.cos(a) * 0.066, 0.196 + 0.012 * Math.sin(a), -0.055 + Math.sin(a) * 0.066));
    }
    g.clay('cloth').tube(pts, 7, () => [0.0085, 0.0085], p => v(p.x, 0, p.z + 0.055).normalize());
  },
  curly: (g, w) => {
    const k = w.volume ?? 1;
    g.cap((q, a) => (0.012 + 0.022 * q) * k, 'coil', { uv: (a, q) => [a * 3.2, q * 4] });
    g.roots([[0.03, 23], [0.16, 25], [0.31, 23], [0.47, 19], [0.63, 15], [0.8, 10], [0.96, 5]], (a, q) => {
      // in front of the ears they're short and lie close, or they'd seem to float beside the face
      const temple = soft(0.42, 0.06, q) * soft(0.62, 0.86, wrapA(a)) * soft(1.95, 1.6, wrapA(a));
      one(
        g, a, q, 0.064 * (0.8 + g.r() * 0.5) * mixn(1, 0.6, temple),
        0.0195 * k * (0.8 + g.r() * 0.4) * mixn(1, 0.72, temple), 0.0185,
        (0.006 + 0.026 * q) * k * mixn(1, 0.25, temple), temple
      );
    });
  },
  curlylong: (g, w) => {
    const k = w.volume ?? 1, kid = w.age === 'kid';
    g.crown = parted(kid ? 0.1 : 0.22, 0.6, -0.35);
    g.cap(q => 0.016 + 0.02 * q, 'coil', { uv: (a, q) => [a * 3.2, q * 4] });
    const end = kid ? -0.19 : -0.32;
    const cut = (a: number) => mixn(end, end - 0.03, soft(0.9, 2.2, wrapA(a)));
    const out: Strand['steer'] = (p, t, d) => { d.x += Math.sign(p.x || 1) * 0.12; };

    falling(g, {
      rows: [[0.06, 18], [0.32, 17]],
      len: () => 0.52,
      cut,
      w: 0.034,
      h: 0.028,
      fall: 0.3,
      hug: 0.5,
      lift: t => (0.02 + 0.03 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.1))) * k,
      curl: 0.0185,
      turns: 4.2,
      jag: 0.07,
      long: true,
      n: 13,
      tip: 0.5,
      sides: 5,
      skip: a => wrapA(a) < 0.66,
      steer: out
    });

    falling(g, {
      rows: [[0.58, 16], [0.84, 13]],
      len: () => 0.5,
      cut: a => cut(a) + 0.03,
      w: 0.035,
      h: 0.029,
      fall: 0.24,
      hug: 0.4,
      lift: t => (0.034 + 0.044 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.1))) * k,
      curl: 0.02,
      turns: 4,
      jag: 0.1,
      long: true,
      n: 13,
      tip: 0.5,
      sides: 5,
      // not over the forehead: they'd have to turn sideways above the eyes and lie there like a headband
      skip: a => wrapA(a) < 0.55,
      steer: out
    });

    // short ones at the hairline and on top, so it starts at the forehead and nowhere is flat
    g.roots([[0.04, 22], [0.18, 18]], (a, q) => {
      if (wrapA(a) < 0.95) one(g, a, q, 0.052, 0.018, 0.028, 0.026 * k);
    });
    g.roots([[0.5, 12], [0.7, 9], [0.92, 5]], (a, q) => one(g, a, q, 0.085, 0.021, 0.031, 0.045 * k));
    // and a few on the back of the head, where the long ones part
    g.roots([[0.3, 26], [0.46, 22], [0.62, 18]], (a, q) => {
      if (wrapA(a) > 1.75) one(g, a, q, 0.095, 0.021, 0.031, 0.034 * k);
    });
  },
  afro: (g, w) => {
    const k = w.volume ?? 1, R = 30, C = 72, c = g.clay('coil');
    const m: V3 = [0, 0.02, -0.02];
    const round = (d: THREE.Vector3) => {
      // A big round cloud around the skull
      const ry = d.y > 0 ? 0.252 : 0.21, x = d.x / (0.262 * k), y = d.y / (ry * k);
      const z = d.z / ((d.z > 0 ? 0.222 : 0.262) * k);
      return 1 / Math.sqrt(x * x + y * y + z * z);
    };
    c.grid(
      R, C + 1, true, (r, j, s) => {
        const a = ((j % C) / C) * TAU - Math.PI, q = Math.pow(r / (R - 1), 1.25);
        const p = g.at(a, q, 0.0014);
        const d = v(p.x - m[0], p.y - m[1], p.z - m[2]);
        const l = d.length();
        d.divideScalar(l);
        const e = Math.pow(soft(-0.02, 0.4, q), 0.62);
        const f = r === 0 ? l : mixn(l + 0.003, Math.max(l + 0.02, round(d)), e);
        p.set(m[0] + d.x * f, m[1] + d.y * f, m[2] + d.z * f);
        const n = noise(p.x * 34, p.y * 34, p.z * 34) * 0.012 + noise(p.x * 78, p.y * 78, p.z * 78) * 0.0085;
        p.addScaledVector(d, n * soft(0, 0.12, q));
        s.x = p.x;
        s.y = p.y;
        s.z = p.z;
        s.u = (j / C) * 9;
        s.v = q * 6;
      }, { flip: true }
    );
  },
  braids: (g, w) => {
    g.crown = parted(0.3, 0.7, -0.4);
    // Over the forehead the braids sink a little before they turn to the side. The scalp reaches down behind them, or skin would
    // show above them
    g.lowered(a => 0.008 * soft(1.15, 0.75, a), () => g.cap(() => 0.0065, 'scalp', { uv: (a, q) => [(a / TAU + 0.5) * 2, q] }));
    const rows: [number, number][] = [[0.03, 25], [0.2, 23], [0.4, 20], [0.6, 17], [0.79, 15], [0.95, 13]];

    // a thin layer underneath, or strips of skin would show between the braids behind the ears and at the neck
    falling(g, {
      rows: [[0.08, 17]],
      len: () => 0.44,
      cut: () => -0.27,
      w: 0.074,
      h: 0.006,
      fall: 0.32,
      lift: () => 0.004,
      jag: 0.02,
      long: true,
      n: 12,
      tip: 0.6,
      skip: a => wrapA(a) < 1.05
    });

    g.roots(
      rows,
      (a, q, i, row) => {
        const p = g.at(a, q, 0.004), d = g.away(a, q), face = wrapA(a) < 0.75;

        const pts = g.strand(p, {
          len: 0.62,
          n: 18,
          go: d,
          fall: 0.3,
          hug: 0.85,
          lift: t => 0.0115 + row * 0.0028 + 0.004 * Math.sin(Math.PI * t),
          cut: (face ? -0.37 : -0.4) + (g.r() - 0.5) * 0.04,
          long: true,
          steer: (o, t, e) => {
            if (o.y > -0.02 && o.z > 0.04) e.x += Math.sign(o.x - 0.02 || 1) * (0.34 + 0.25 * soft(0.1, 0.02, o.y));
          }
        });

        plait(g, pts, 0.0116);
        const z = pts[pts.length - 1];
        if (z && (i * 7 + row) % 5 === 0) g.clay('metal').ball(z.x, z.y + 0.028, z.z, 0.0125, 0.011, 0.0125, 8);
      },
      0.25
    );
  },
  locs: g => {
    g.cap(() => 0.008, 'coil', { uv: (a, q) => [a * 4, q * 6] });
    g.roots([[0.04, 24], [0.22, 22], [0.42, 19], [0.62, 15], [0.84, 10]], (a, q, i, row) => {
      const p = g.at(a, q, 0.005);
      const pts = g.strand(p, {
        len: 0.34,
        n: 13,
        go: g.away(a, q).add(v((g.r() - 0.5) * 0.4, 0, (g.r() - 0.5) * 0.3)),
        fall: 0.28,
        hug: 0.7,
        over: true,
        lift: t => 0.012 + row * 0.004 + 0.006 * t,
        cut: (wrapA(a) < 0.8 ? 0.028 : -0.17) + (g.r() - 0.5) * 0.06,
        long: true,
        steer: (o, t, e) => {
          if (o.y > 0 && o.z > 0.08) e.x += Math.sign(o.x || 1) * 0.55;
        }
      });
      g.lock(pts, { w: 0.0235, h: 0.0235, tip: 0.72, root: 0.85, inner: 1, wave: 0.004, waves: 1.5 }, 'coil');
    });
  },
  /**
   * Big, blown out and sprayed: Gloria. A side parting, one long wave across the forehead and down past the cheek, the other side
   * swept back, and a round, full back. Everything lies on one dome that turns in at the bottom, so nothing stands out like a tent.
   */
  bouffant: (g, w) => {
    const k = w.volume ?? 1, part = 0.052;
    g.crown = parted(0.26, 0.62, -0.5);
    g.cap(q => 0.012 + 0.036 * soft(0, 0.6, q));
    /** A place on the dome: `a` around the head, `th` from the top (0) down, `up` above it. */
    const dome = (a: number, th: number, up = 0) => v(
      Math.sin(a) * Math.sin(th) * (0.22 * k + up), 0.036 + Math.cos(th) * (0.256 * k + up),
      -0.03 + Math.cos(a) * Math.sin(th) * (0.214 * k + up)
    );

    // the back, in two layers: from the crown down and in under the ears
    for (const [n, up, shift] of [[23, 0, 0], [22, 0.009, 0.5]])
      for (let i = 0; i < n; i++) {
        const a = mixn(1.5, TAU - 1.5, (i + shift) / (n - 1 + shift)), end = 2.36 + (g.r() - 0.5) * 0.1;
        const pts: THREE.Vector3[] = [];
        for (let t = 0; t <= 14; t++) {
          const u = t / 14;
          pts.push(dome(a + 0.12 * Math.sin(Math.PI * u) * Math.sin(a), mixn(0.2, end, u), up + 0.004 * Math.sin(i * 2.4)));
        }
        g.lock(pts, { w: 0.07, h: 0.026, tip: 0.42, root: 0.45, fill: true });
      }

    // both sides of the parting, from the front to the crown: up out of the parting, over, and down beside the face
    for (const s of [-1, 1])
      for (const [n, up] of [[9, 0.004], [8, 0.016]])
        for (let i = 0; i < n; i++) {
          const f = i / (n - 1), long = s < 0 ? 1 : 0.86, pts: THREE.Vector3[] = [];
          const to = s * mixn(1.1, 1.95, Math.pow(f, 0.8)), end = mixn(2.3, 2.4, f) * mixn(1, long, 1 - f) + (g.r() - 0.5) * 0.12;
          const from = mixn(1.0, -0.2, Math.pow(f, 0.8));
          for (let t = 0; t <= 16; t++) {
            // the roots reach a little across the parting, so the two halves mesh
            const u = t / 16, a = to * (1 - Math.pow(1 - u, 2.1)) - s * 0.16 * (1 - soft(0, 0.22, u));
            const th = mixn(Math.abs(from), end, Math.pow(u, mixn(1.5, 1.12, f)));
            // a soft wave: out at the temple, in at the cheek, and the end turns back in
            const wave = 0.014 * Math.sin(u * 7.2 + 0.4) * soft(0.15, 0.4, u);
            const p = dome(a, th, up + wave + 0.018 * Math.sin(Math.PI * Math.min(1, u * 2.2)) * (1 - 0.6 * f));
            p.x += part * (1 - soft(0, 0.55, u));
            // the front ones begin further forward, the last ones at the crown
            p.z += mixn(0.012, -0.05, f) * (1 - soft(0, 0.4, u));
            pts.push(p);
          }
          g.lock(pts, { w: 0.07, h: 0.027, tip: 0.3, root: 0.22, fill: true });
        }
  },
  /** Washed, rolled and combed out every Friday: Mom. Rows of big soft curls that all roll the same way. */
  set: (g, w) => {
    const k = w.volume ?? 1, clay = g.clay('strand');
    g.crown = () => v(0.04, 0.94, -0.2).normalize();
    g.cap(q => (0.014 + 0.016 * q) * k);

    g.roots(
      [[0.02, 21], [0.15, 22], [0.29, 20], [0.44, 17], [0.6, 13], [0.77, 9], [0.94, 4]], (a, q) => {
        const p = g.at(a, q, 0.01), out = g.out(p), b = wrapA(a);
        // back from the forehead, down everywhere else
        const way = g.away(a, q).multiplyScalar(b < 0.85 && q < 0.35 ? -1 : 1);
        way.addScaledVector(v((g.r() - 0.5) * 0.5, 0, (g.r() - 0.5) * 0.5), 1).addScaledVector(out, -way.dot(out)).normalize();
        const r = 0.0215 * k * (0.86 + g.r() * 0.26), c = p.clone().addScaledVector(out, r * 0.82);
        const side = v().crossVectors(out, way);
        const pts: THREE.Vector3[] = [], u0 = g.r() * 0.8, lean = (g.r() - 0.5) * 0.02;

        for (let i = 0; i <= 13; i++) {
          const t = i / 13, f = -2.6 + t * 6.6, R = r * mixn(1.06, 0.5, t * t);
          const q = c.clone().addScaledVector(way, Math.sin(f) * R).addScaledVector(out, Math.cos(f) * R);
          pts.push(q.addScaledVector(side, lean * t));
        }

        clay.tube(
          pts, 6, t => [0.0265 * k * Math.sin(Math.PI * mixn(0.2, 0.86, t)) ** 0.7, 0.0062], q2 => v().subVectors(q2, c),
          (t, e) => [u0 + (e < 0.5 ? e * 0.24 : (1 - e) * 0.24), 0.05 + t * 0.9], 0.5
        );
      }, 0.3
    );
  },
  /**
   * Parted in the middle, combed down over the temples and back behind the ears, with a braid over the top of the head, a hand
   * behind the hairline: Mirela.
   */
  crown: g => {
    g.cap(() => 0.0085);
    const mid: V3 = [0, 0.02, -0.02];
    /** On the scalp: `a` around the head, `th` from the top down. */
    const on = (d: THREE.Vector3, lift: number) => {
      const r = reach(g.head.skull, mid, d, lift, 0.45);
      return v(mid[0] + d.x * r, mid[1] + d.y * r, mid[2] + d.z * r);
    };
    const way = (a: number, th: number) => v(Math.sin(a) * Math.sin(th), Math.cos(th), Math.cos(a) * Math.sin(th));

    for (const s of [-1, 1])
      for (const [n, up] of [[11, 0.009], [10, 0.0135]])
        for (let i = 0; i < n; i++) {
          const f = i / (n - 1), from = way(s * 0.03, mixn(0.94, -1.5, f)), to = way(s * mixn(1.86, 2.7, f), mixn(1.72, 1.85, f));
          const pts: THREE.Vector3[] = [];
          for (let t = 0; t <= 13; t++) {
            const u = t / 13, d = from.clone().lerp(to, soft(-0.08, 1.05, u)).normalize();
            pts.push(on(d, up * soft(0, 0.12, u) + 0.004 + 0.009 * Math.sin(Math.PI * Math.min(1, u * 1.25)) * (1 - 0.5 * f)));
          }
          g.lock(pts, { w: 0.05, h: 0.014, tip: 0.5, root: 0.6 });
        }
    knot(g, v(0, -0.035, -0.206), 0.05, v(0, -0.12, -1).normalize(), 0.62);

    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = mixn(-1, 1, i / 24), b = t * 2.0;
      pts.push(on(v(Math.sin(b), Math.cos(b), -0.17 - 0.1 * Math.cos(b)).normalize(), 0.029));
    }
    plait(g, pts, 0.026, 0.92);
    wisps(g, [[1.12, 0.02, 0.06], [-1.14, 0.02, 0.07], [2.7, 0.02, 0.05], [-2.7, 0.02, 0.05]], 0.006);
  },
  /** Short and brushed up in front. */
  quiff: (g, w) => {
    const k = w.volume ?? 1;
    g.cap((q, a) => mixn(0.0055, 0.016, soft(0.15, 0.6, q)));
    // up from the forehead and over to the back
    for (const [q, n, len, high] of [
      [0.7, 7, 0.115, 0.02], [0.44, 8, 0.125, 0.03], [0.2, 8, 0.14, 0.042], [0.03, 8, 0.15, 0.05]
    ] as [number, number, number, number][])
      for (let i = 0; i < n; i++) {
        const a = mixn(-0.98, 0.98, (i + 0.5 + (g.r() - 0.5) * 0.3) / n) * (1 + 0.4 * q);
        const p = g.at(a, q, 0.005);
        g.lock(g.strand(p, {
          len: len * (0.9 + 0.2 * g.r()),
          n: 12,
          go: v(0.22 + Math.sin(a) * 0.3 + (g.r() - 0.5) * 0.25, 1.1 - q * 0.5, 0.5 - q * 0.9),
          fall: 0,
          hug: 0.6,
          over: true,
          lift: t => 0.01 + high * k * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.06)),
          steer: (o, t, d) => {
            d.z -= 0.2 + 0.3 * t;
            d.x += 0.05;
          }
        }), { w: 0.06, h: 0.023, tip: 0.14, root: 0.5, fill: true });
      }
  },
  /** Straight back from the forehead. */
  swept: (g, w) => {
    const k = w.volume ?? 1;
    const rim = g.head.shape.ear.y + 0.03 * g.head.shape.ear.size;
    g.cap((q, a) => mixn(0.008, 0.014, q));

    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 20; i++) {
        const a = mixn(-1.42, 1.42, (i + 0.5 + (j % 2) * 0.5) / 20);
        const q = j * 0.31, p = g.at(a, q + 0.012, 0.003);
        const mid = soft(1.3, 0.2, Math.abs(a));
        if (p.y < rim && p.z < 0.06) continue;
        g.lock(
          g.strand(p, {
            len: 0.185,
            n: 13,
            go: v(Math.sin(a) * 0.35, 0.5 * mid + 0.05, -1),
            fall: 0.1,
            hold: 0.9,
            ears: true,
            lift: t => 0.008 + (0.012 + 0.018 * mid * (j ? 0.8 : 1)) * k * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.06))
          }),
          { w: 0.053, h: 0.0165, tip: 0.24, root: 0.55, fill: true }
        );
      }

    falling(g, {
      rows: [[0.12, 26], [0.38, 22]],
      len: () => 0.1,
      cut: a => g.edgeAt(a) + 0.004,
      w: 0.044,
      h: 0.011,
      lift: () => 0.0095,
      fall: 0.25,
      hold: 1,
      skip: a => wrapA(a) < 1.5,
      go: (a, q, d) => { d.z -= 0.6; }
    });
  },
  /** Cut in one line like `blunt`, but parted on one side, so the forehead shows, and tucked behind the ear there: Emiko. */
  sidebob: (g, w) => {
    const k = w.volume ?? 1, cut = -0.158;
    g.crown = parted(0.36, 0.8, -0.35);
    g.cap(() => 0.013);

    // from the parting across to the other side, and all the way around the back
    const lay = (rows: [number, number][], wide: number, high: number, base: number, puff: number) => falling(g, {
      rows,
      len: () => 0.48,
      cut: () => cut,
      w: wide,
      h: high,
      fall: 0.32,
      // straight hair stands off a little further down, too: that's what makes it a bob
      lift: t => base + puff * k * Math.sin(Math.PI * Math.min(1, t * 1.2)) + 0.013 * k * soft(0.45, 0.8, t),
      jag: 0.004,
      tip: 0.74,
      n: 15,
      steer: (p, t, d) => {
        if (p.y > 0.02 && p.z > 0.05) d.x -= 0.4;
        if (p.y < -0.07) d.x -= p.x * 0.8;
      },
      skip: a => a > -0.2 && a < 1.9
    });
    lay([[0.06, 34], [0.24, 32], [0.44, 28]], 0.056, 0.017, 0.013, 0.007);
    lay([[0.68, 26], [0.92, 22]], 0.056, 0.019, 0.021, 0.016);

    // on the short side it's combed back over the ear and falls down behind it
    for (const [q, n, base] of [[0.045, 18, 0.008], [0.2, 12, 0.013], [0.42, 11, 0.017], [0.66, 9, 0.022], [0.88, 7, 0.026]])
      for (let i = 0; i < n; i++) {
        const a = mixn(-0.2, 1.88, (i + 0.5) / n), p = g.at(a, q, 0.004);
        g.lock(
          g.strand(p, {
            len: 0.44,
            n: 17,
            go: g.away(a, q).add(v(0, 0.1, -1)),
            fall: 0.1,
            hug: 0.9,
            over: true,
            ears: true,
            lift: t => base + 0.012 * k * soft(0.5, 0.85, t),
            steer: (o, t, d) => {
              if (o.z > -0.045) d.z -= 0.5;
              else d.y -= 0.75;
            },
            cut
          }),
          { w: 0.052, h: 0.016, tip: 0.7 }
        );
      }
  },
  /** Straight, with bangs, cut in one line. */
  blunt: g => {
    g.crown = () => v(0, 0.95, -0.2).normalize();
    g.cap(() => 0.012);
    const cut = (a: number) => (wrapA(a) < 0.72 ? 0.052 : -0.15);
    const steer: Strand['steer'] = (p, t, d) => {
      if (p.y < -0.07) d.x -= p.x * 1.1;
    };

    falling(g, {
      rows: [[0.06, 32], [0.24, 30], [0.44, 26]],
      len: () => 0.42,
      cut,
      over: true,
      w: 0.056,
      h: 0.016,
      fall: 0.34,
      lift: t => 0.012 + 0.006 * Math.sin(Math.PI * t),
      jag: 0.004,
      tip: 0.72,
      n: 13,
      steer
    });

    falling(g, {
      rows: [[0.68, 24], [0.92, 20]],
      len: () => 0.46,
      cut: a => cut(a) + 0.002,
      over: true,
      w: 0.054,
      h: 0.018,
      fall: 0.27,
      lift: t => 0.018 + 0.011 * Math.sin(Math.PI * Math.min(1, t * 1.2)),
      jag: 0.008,
      tip: 0.62,
      n: 14,
      steer
    });
  },
};

/** Bangs. */
function fringe(g: Groom, y: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = mixn(-0.72, 0.72, (i + 0.5) / n), p = g.at(a, 0.2, 0.006);
    g.lock(
      g.strand(p, {
        len: 0.13,
        n: 9,
        go: g.away(a, 0.2),
        fall: 0.2,
        lift: t => 0.012 + 0.01 * Math.sin(Math.PI * t),
        cut: y + (g.r() - 0.5) * 0.015,
        over: true
      }),
      { w: 0.031, h: 0.014, tip: 0.3 }
    );
  }
}

/** A little spiral that stands off the scalp, or lies `flat` (0 to 1). */
function one(g: Groom, a: number, q: number, len: number, r: number, w: number, lift: number, flat = 0) {
  const p = g.at(a, q, 0.004), n = g.out(p);
  const d = g
    .away(a, q)
    .multiplyScalar(0.55 + 0.5 * flat)
    .addScaledVector(n, 0.55 * (1 - 0.8 * flat))
    .add(v((g.r() - 0.5) * 1.3, 0.25 + (g.r() - 0.5) * 0.7, (g.r() - 0.5) * 1.3).multiplyScalar(1 - 0.75 * flat));
  g.lock(g.strand(p, { len, n: 7, go: d, fall: 0.16, over: true, lift: t => 0.006 + lift * soft(0, 0.4, t) }), {
    w, h: w * 0.9, curl: r, turns: 1.7 + g.r() * 0.7, tip: 0.4, root: 0.8, sides: 5, inner: 0.8
  });
}

/** A round cloud of tight curls. */
function fuzz(g: Groom, c: THREE.Vector3, r: number, seg: number) {
  g.clay('coil').ball(c.x, c.y, c.z, r, r, r, seg, [0, 0], o => {
    const n =
      1 +
      noise((c.x + o.x * r) * 40, (c.y + o.y * r) * 40, (c.z + o.z * r) * 40) * 0.13 +
      noise((c.x + o.x * r) * 85, (c.y + o.y * r) * 85, (c.z + o.z * r) * 85) * 0.07;
    o.u = Math.atan2(o.z, o.x) * 2;
    o.v = o.y * 2.5;
    o.x *= n;
    o.y *= n;
    o.z *= n;
  });
}

/** Smooth random bumps between -1 and 1. */
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const a = f(x - X), b = f(y - Y), c = f(z - Z);

  const h = (i: number, j: number, k: number) => {
    let n = (i * 374761393 + j * 668265263 + k * 1274126177) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };

  const l = mixn;

  return l(
    l(l(h(X, Y, Z), h(X + 1, Y, Z), a), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), a), b),
    l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), a), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), a), b),
    c
  );
}

// ---------- hats and scarves ----------
const BAND = 0.07;

/** How high the edge of a hat sits: lower at the back. */
const brim = (a: number) => BAND + 0.018 * Math.cos(a) - 0.004;

/**
 * A baseball cap: six panels that follow the head, a taller front, a button and a curved bill. Or a police cap: a stiff band, a
 * wide flat top that rises in front, and a short black visor.
 */
function hat(g: Groom, w: HairWish) {
  const c = g.clay('cloth'), C = 48, police = w.hat === 'police', h = g.head;
  const m: V3 = [0, 0.03, -0.02], topY = h.shape.top;

  if (police) {
    // [distance from the head, height above the edge]: up the band, out to the rim of the top, and in
    const P: [number, number][] = [
      [0.006, 0], [0.0125, 0.001], [0.0135, 0.036], [0.032, 0.066], [0.052, 0.092], [0.0555, 0.101], [0.048, 0.109]
    ];

    const edge = (a: number, k: number) => {
      const [off, up] = P[k], y0 = brim(a), front = 0.5 + 0.5 * Math.cos(a);
      const p = h.around(a, y0 + Math.min(up, 0.045), off);
      p.y = y0 + up * (1 + 0.3 * front * soft(1, 5, k));
      return p;
    };

    c.grid(
      P.length + 5, C + 1, true, (r, k, s) => {
        const a = ((k % C) / C) * TAU - Math.PI, n = P.length - 1;
        const p = edge(a, Math.min(r, n));

        if (r > n) {
          const q = (r - n) / 5;
          p.lerp(v(0, topY + 0.03, -0.03), 1 - (1 - q) * 0.999);
          p.y = mixn(edge(a, n).y, topY + 0.03, soft(0, 0.7, q));
        }

        s.x = p.x;
        s.y = p.y;
        s.z = p.z;
        s.u = (k / C) * 4;
        s.v = r * 0.16;
      }, { flip: true }
    );

    const band = g.clay('cloth2');

    band.grid(
      4, C + 1, true, (r, k, s) => {
        const a = ((k % C) / C) * TAU - Math.PI;
        const p = h.around(a, brim(a) + [0.003, 0.004, 0.025, 0.026][r], [0.012, 0.0155, 0.0155, 0.012][r]);
        s.x = p.x;
        s.y = p.y;
        s.z = p.z;
        s.u = k / 6;
        s.v = r / 3;
      }, { flip: true }
    );

    const b0 = edge(0, 4);
    g.clay('metal').ball(0, b0.y - 0.008, b0.z - 0.004, 0.02, 0.0235, 0.008, 10);
  } else {
    const R = 13;
    c.grid(
      R + 2, C + 1, true, (r, k, s) => {
        const a = ((k % C) / C) * TAU - Math.PI, q = Math.max(0, (r - 1) / R);
        const e = h.around(a, brim(a)), d = e.sub(v(...m)).normalize();
        const top = v(0, 1, -0.16).normalize();
        const an = Math.acos(clamp01(d.dot(top))) || 1e-3;
        const sn = Math.sin(an);

        const o = d.multiplyScalar(Math.sin((1 - q) * an) / sn).addScaledVector(top, Math.sin(q * an) / sn).normalize();
        const front = soft(1.15, 0.2, wrapA(a));

        const f = reach(
          h.skull, m, o,
          r === 0
            ? 0.006
            : 0.0125 +
            0.012 * Math.sin(Math.PI * Math.min(1, q * 0.85 + 0.08)) +
            0.017 * front * Math.sin(Math.PI * clamp01(q * 1.25)),
          0.45
        );

        const u = (((a / TAU) * 6 + 60.5) % 1) - 0.5;
        const seam = 1 - 0.006 * Math.exp(-u * u * 700) * soft(0, 0.1, q);
        s.x = m[0] + o.x * f * seam;
        s.y = m[1] + o.y * f * seam;
        s.z = m[2] + o.z * f * seam;
        s.u = (k / C) * 4;
        s.v = q * 2;
      }, { flip: true }
    );
    c.ball(0, topY + 0.026, -0.052, 0.0105, 0.0065, 0.0105, 8);
  }

  // the bill: curved, with a little thickness
  const bill = police ? g.clay('cloth2') : c;
  const U = 9, V = 19, wide = police ? 0.98 : 0.84;

  const shape = (u: number, t: number, lift: number, s: { x: number; y: number; z: number }) => {
    const a = mixn(-wide, wide, t);
    const e = h.around(a, brim(a) + 0.004, 0.0105);
    const q = Math.cos((a / wide) * 1.35);
    const len = (police ? 0.066 : 0.112) * Math.pow(Math.max(0, q), 0.6);
    s.x = e.x * (1 + 0.05 * u);
    s.z = e.z + len * u;
    s.y = e.y - (police ? 0.55 : 0.2) * len * u - (police ? 0.9 : 1.9) * e.x * e.x * u + lift;
  };

  for (const [lift, flip] of [[0.003, false], [-0.003, true]] as [number, boolean][])
    bill.grid(
      U, V, false, (r, k, s) => {
        const u = r / (U - 1);
        shape(u, k / (V - 1), lift * Math.sqrt(Math.max(0, 1 - u ** 6)), s);
        s.u = k / 6;
        s.v = u;
      }, { flip }
    );
}

/** Which locks a hat lets out: only what starts below the band. */
const underHat = (p: THREE.Vector3) => p.y < BAND - 0.03;

/**
 * A hijab, in the order somebody would put it on: a snug cap whose edge shows at the forehead, the scarf laid over the head and
 * around the face, its long side falling over the back and shoulders, and the other end drawn across under the chin, over the
 * shoulder, held by a small pin.
 */
function hijab(g: Groom, w: HairWish) {
  const h = g.head, c = g.clay('cloth'), s0 = h.shape, C = 64;

  const face = (a: number) => {
    // The opening, an oval seen from the front, a little narrower at the chin
    const up = Math.cos(a) > 0;
    return [
      Math.sin(a) * s0.w * (0.835 - (up ? 0 : 0.03 * -Math.cos(a))), Math.cos(a) * (up ? 0.122 : s0.bottom * 0.955) - 0.006
    ] as [number, number];
  };

  const cap = g.clay('cloth2');

  cap.grid(4, C + 1, true, (r, k, s) => {
    const a = ((k % C) / C) * TAU, [x, y] = face(a);
    const f = [0.968, 0.985, 1.0, 1.05][r];
    const p = h.front(x * f, (y + 0.006) * f - 0.006, [-0.003, 0.0032, 0.004, 0.003][r]);
    s.x = p.x;
    s.y = p.y;
    s.z = p.z;
    s.u = k / 4;
    s.v = r / 3;
  });

  // over the head: from the face back to a point that the long side covers
  const pole = v(0, -0.05, -1).normalize(), mid: V3 = [0, 0, -0.02], R = 20;

  c.grid(R + 1, C + 1, true, (r, k, s) => {
    const a = ((k % C) / C) * TAU, [x, y] = face(a), q = r / R;
    const low = soft(0.1, -0.85, Math.cos(a));
    const e = h.front(x * 1.012, (y + 0.006) * 1.014 - 0.006, 0);
    e.x -= mid[0];
    e.y -= mid[1];
    e.z -= mid[2];
    e.normalize();
    const d = e.lerp(pole, Math.pow(q, 1.1) * 0.999).normalize();

    // Soft creases that start at the temples and run back
    const crease = 0.0028 * Math.sin(q * 15 + 2.6 * Math.sin(a) ** 2) * soft(0.05, 0.3, q) * soft(1, 0.6, q);
    const f = reach(
      h.skull, mid, d,
      (r === 0 ? 0.0028 : r === 1 ? 0.0095 : 0.0105 + 0.0055 * soft(0, 0.3, q)) + crease + 0.006 * low * soft(1, 0.55, q), 0.5
    );
    s.x = mid[0] + d.x * f;
    s.y = mid[1] + d.y * f;
    s.z = mid[2] + d.z * f;
    s.u = (k / C) * 5;
    s.v = q * 3;
  });

  // the long side: from a line across the top of the head down over the back and the shoulders. No neck shows, the cloth hangs
  // free of it
  const V = 22, back = 1.62;

  c.grid(
    V, 45, false, (r, k, s) => {
      const t = (k / 44) * 2 - 1, a = Math.PI + t * back, q = r / (V - 1);
      const side = Math.abs(t);
      const y = mixn(0.155 - 0.09 * side ** 2, -0.4 + 0.05 * side, Math.pow(q, 0.86));
      const on = h.around(a, Math.min(0.2, Math.max(-0.05, y)), 0.0205 + 0.004 * side);
      const R0 = Math.hypot(on.x, on.z + 0.02);
      const drop = soft(0.02, -0.36, y), Rx = mixn(R0, 0.262, drop);
      const Rz = mixn(R0, 0.172, drop);
      const fold = (0.0035 + 0.0095 * drop) * Math.sin(a * 7.5 + q * 2.4) + 0.006 * drop * Math.sin(a * 13 - q * 3);
      const lift = side > 0.93 ? -0.005 * (side - 0.93) / 0.07 : 0;

      s.x = Math.sin(a) * (Rx + fold + lift);
      s.z = Math.cos(a) * (Rz + fold + lift) - 0.022;
      s.y = y;
      s.u = k / 9;
      s.v = q * 3.2;
    }, { flip: false }
  );

  // under the chin and down the chest, in slanting folds
  const D = 20;

  c.grid(D, C + 1, true, (r, k, s) => {
    const a = ((k % C) / C) * TAU, q = r / (D - 1), fx = Math.sin(a);
    const fz = Math.cos(a), front = soft(-0.3, 0.9, fz), open = soft(0.0, 0.8, q);
    const y = mixn(-0.1 - 0.03 * front, -0.375 - 0.125 * front - 0.022 * Math.sin(a + 0.7), Math.pow(q, 0.92));
    const rx = mixn(0.138, 0.245, open);
    const rz = mixn(fz > 0 ? 0.142 : 0.12, front > 0.5 ? 0.172 : 0.152, open);
    const fold =
      (0.004 + 0.0085 * open) * Math.sin(a * 6 + q * 6.5 + 0.8 * Math.sin(a * 2 + 0.7)) + 0.005 * open * Math.sin(a * 11 - q * 5);
    s.x = fx * (rx + fold);
    s.z = fz * (rz + fold) - 0.02 + 0.01 * front;
    s.y = y + 0.03 * open * Math.abs(fx) ** 3;
    s.u = (k / C) * 6;
    s.v = 3 + q * 2;
  });

  // the other end: from beside the cheek, across under the chin, over the shoulder
  const way = new THREE.CatmullRomCurve3(
    [
      v(-0.172, 0.0, -0.005), v(-0.158, -0.105, 0.062), v(-0.082, -0.2, 0.135), v(0.03, -0.246, 0.156), v(0.138, -0.246, 0.122),
      v(0.214, -0.278, 0.03), v(0.216, -0.33, -0.075)
    ],
    false,
    'centripetal'
  );
  const P = way.getPoints(34);

  const N = v();

  for (const [off, wd, dy] of [[0, 0.043, 0], [0.006, 0.03, 0.016]] as V3[])
    c.tube(
      P.map(p => v(p.x * (1 + off * 2), p.y + dy, p.z + off)),
      10,
      t => [wd * mixn(0.5, 1, Math.pow(Math.sin(Math.PI * mixn(0.06, 0.94, t)), 0.6)), 0.0095],
      p => N.set(p.x * 0.7, 0.05, p.z + 0.02).normalize(),
      (t, k) => [k * 2, t * 4]
    );

  // a round pin on the shoulder: a ring with a little ball in the middle
  const at = way.getPoint(0.77), face_ = v(at.x * 0.9, 0.05, at.z + 0.05).normalize(), m = g.clay('metal');
  const px = v(0, 1, 0).cross(face_).normalize(), py = v().crossVectors(face_, px), c0 = at.clone().addScaledVector(face_, 0.0215);
  const ring: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * TAU;
    ring.push(c0.clone().addScaledVector(px, Math.cos(a) * 0.0135).addScaledVector(py, Math.sin(a) * 0.0135));
  }
  m.tube(ring, 7, () => [0.0032, 0.0032], p => v().subVectors(p, c0));
  m.ball(c0.x, c0.y, c0.z, 0.0068, 0.0068, 0.0068, 9);
}

// ---------- beards ----------
/** Short hair on the jaw and chin that keeps clear of the lips, or a mustache. */
function beard(g: Groom, w: HairWish) {
  const kind = w.beardKind || ((w.beard || 0) >= 0.6 ? 'short' : 'stubble');
  if (kind === 'stubble') return;
  const h = g.head, full = kind === 'full', lip = w.lipY ?? -0.108;

  if (kind !== 'mustache') {
    const c = g.clay('strand'), C = 40, R = 11, goatee = kind === 'goatee';
    const wide = goatee ? 0.62 : 1.5;
    const thick = full ? 0.022 : 0.0105;

    c.grid(R, C + 1, false, (r, k, s) => {
      const a = mixn(-wide, wide, k / C), b = Math.abs(a), q = r / (R - 1);
      const up =
        goatee ? mixn(lip - 0.03, lip - 0.018, soft(0.2, 0.55, b)) :
        b < 0.34 ? lip - 0.0285 :
        mixn(lip - 0.0285, mixn(full ? -0.062 : -0.05, 0.026, soft(0.85, 1.4, b)), soft(0.34, 0.72, b));
      const low = -h.shape.bottom + 0.012 + 0.05 * soft(0.5, 1.4, b);
      const under = soft(0.62, 1, q);

      const y = mixn(up, low, Math.min(1, q * 1.18));
      let p: THREE.Vector3;

      const th =
        thick *
        soft(0, 0.4, q) *
        soft(1.02, 0.8, q) *
        soft(wide, wide * 0.6, b) *
        (goatee ? 1 : mixn(1, 0.6, soft(0.5, 1.15, b))) *
        (full ? 1 + 0.5 * soft(0.5, 0.0, b) * q : 1) -
        0.0022;

      if (under > 0) {
        const a0 = h.around(a, mixn(up, low, 0.75), th);
        p = a0.lerp(v(a0.x * 0.62, low - th, a0.z * 0.55), under * 0.9);
        const f = h.skull(p.x, p.y, p.z);
        p.addScaledVector(h.normal(p), th - f);
      } else p = h.around(a, y, th);

      const n = noise(p.x * 150, p.y * 60, p.z * 150) * 0.0016;
      p.addScaledVector(h.normal(p), n);
      s.x = p.x;
      s.y = p.y;
      s.z = p.z;
      s.u = a * 2.4;

      // Dark at the edges, like the roots painted on the skin around it
      s.v = 0.02 + (0.1 + q * 0.66) * soft(wide, wide * 0.55, b) * soft(0, 0.3, q);
    });

    // tufts, so the edge isn't a mask. A short beard is trimmed: they lie close, in three rows, and none hangs below the chin
    const rows = full ? 4 : 3;
    for (let i = 0; i < (full ? 64 : 66); i++) {
      const per = full ? 20 : 22, row = Math.floor(i / per), a = mixn(-wide * 0.86, wide * 0.86, (i % per + g.r()) / per);
      if (full && row >= 2 && Math.abs(a) > 0.62) continue;
      const q = full ? 0.12 + 0.22 * row + g.r() * 0.1 : 0.1 + 0.25 * row + g.r() * 0.12;
      const y = mixn(lip - 0.03, -h.shape.bottom + 0.02, q);
      const p = h.around(a, y, 0.004);
      const side = goatee ? 0 : soft(0.5, 1.1, Math.abs(a));

      // Down at the chin, back along the jaw
      g.lock(
        g.strand(p, {
          len: (full ? 0.066 : 0.044) * (1 - 0.35 * side),
          n: 6,
          go: v(p.x * 0.6, -1 + 0.35 * side, 0.35 - 0.95 * side),
          fall: 0.2 * (1 - side),
          over: true,
          hold: side > 0.5 || !full ? 1 : 0,
          lift: t => thick * mixn(full ? 0.62 + 0.6 * t : 0.8 + 0.12 * t, 0.5, side),
          cut: full ? undefined : -h.shape.bottom + 0.001
        }),
        {
          w: full ? 0.034 : 0.024, h: (full ? 0.012 : 0.0066) * (1 - 0.35 * side), tip: full ? 0.06 : row === rows - 1 ? 0.45 : 0.18,
          root: 0.3
        }
      );
    }
  }

  // the mustache: hairs from under the nose out over the lip, above the red of it
  // It stays inside the corners of the mouth and above the red of the lips: those are what people read.
  const big = kind === 'mustache' ? 1 : full ? 0.7 : 0.25;
  const high = kind === 'short' ? 0.0028 : 0;

  for (const s of [1, -1])
    for (let i = 0; i < 8; i++) {
      const t0 = i / 7, x0 = s * (0.003 + t0 * 0.0215);
      const y0 = lip + 0.0325 + high - t0 * 0.0045;
      const p = h.front(x0, y0, 0.0015);
      g.lock(
        g.strand(p, {
          len: (0.0205 + 0.003 * (1 - t0)) * mixn(0.8, 1.12, big),
          n: 7,
          go: v(s * (0.5 + t0 * 0.95), -0.62 + 0.3 * t0, 0.2),
          fall: 0.03,
          over: true,
          lift: t => (0.003 + 0.0055 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))) * mixn(0.75, 1.15, big),
          cut: lip + 0.0125 + high
        }),
        { w: 0.0125 * mixn(0.75, 1.15, big), h: 0.0072 * mixn(0.75, 1.15, big), tip: 0.2, root: 0.7 }
      );
    }
}

/** Hoops, studs or pearls. */
function earrings(g: Groom, w: HairWish) {
  const e = g.head.shape.ear;
  const x0 = g.head.around(Math.PI / 2, e.y - 0.036 * e.size).x;
  for (const s of [1, -1]) {
    const x = s * (x0 + 0.016 * e.size), y = e.y - 0.045 * e.size, z = -0.006;
    const c = g.clay('metal');
    if (w.earrings === 'hoops') {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const a = (i / 18) * TAU;
        pts.push(v(x + s * 0.004, y - 0.021 + Math.cos(a) * 0.022, z + Math.sin(a) * 0.022));
      }
      c.tube(pts, 6, () => [0.0026, 0.0026], () => v(1, 0, 0));
    } else
      c.ball(
        x + s * 0.003, y - (w.earrings === 'pearls' ? 0.005 : 0), z, w.earrings === 'pearls' ? 0.0088 : 0.0055,
        w.earrings === 'pearls' ? 0.0088 : 0.0055, w.earrings === 'pearls' ? 0.0088 : 0.0055, 9
      );
  }
}

/** The people of a few simulations. Making a head of hair takes a while, and the same people come back. */
const cache = new Recent<Piece[]>(40);

/** Everything on somebody's head that isn't skin. Made once for each person and kept. */
export function makeHair(head: Head, w: HairWish): Piece[] {
  const key = JSON.stringify([
    w.style, w.age, w.fem > 0.5, w.hat, w.seed, w.volume, w.beard && w.beard >= 0.6 ? w.beardKind || 'short' : w.beardKind,
    w.earrings, w.lipY, head.shape
  ]);
  const old = cache.get(key);
  if (old) return old;

  const line =
    w.age === 'kid' || w.age === 'baby' ? 'kid' :
    w.fem > 0.5 ? 'woman' :
    (w.age === 'older' || w.age === 'old') && w.style !== 'mop' ? 'receding' :
    'man';

  const g = new Groom(head, w.style + (w.seed || ''), line);
  const hangs = w.hat === 'hijab' || /^(wavy|long|curlylong|braids|locs)$/.test(w.style);
  g.long = hangs;

  if (w.hat === 'hijab') hijab(g, w);
  else {
    if (w.hat) {
      const lock = g.lock.bind(g);
      g.lock = (pts, s, stuff) => {
        if (pts.length && underHat(pts[0])) lock(pts, s, stuff);
      };
      const cap = g.cap.bind(g);
      g.cap = (t, stuff, o) => cap((q, a) => Math.min(0.009, t(q, a)), stuff, { ...o, top: 0.8 });
      hat(g, w);
    }
    (CUTS[w.style] || CUTS.short)(g, w);
  }

  if (w.earrings && w.hat !== 'hijab') earrings(g, w);
  const out: Piece[] = [...g.clays].filter(([, c]) => c.count).map(([stuff, c]) => ({
    // earrings stay with the ears, but beads and pins belong to what hangs
    stuff, geo: c.build(), hangs: hangs && stuff !== 'scalp' && (stuff !== 'metal' || !w.earrings || w.hat === 'hijab')
  }));

  if (w.beard || w.beardKind) {
    const b = new Groom(head, 'beard' + (w.seed || ''), 'man');
    beard(b, w);
    for (const [stuff, c] of b.clays)
      if (c.count) {
        const geo = c.build(), n = c.count, id = new Uint16Array(n);
        const jaw = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          id[i] = i;
          jaw[i] =
            jawWeight(c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]) * (c.pos[i * 3 + 1] > (w.lipY ?? -0.108) + 0.004 ? 0 : 1);
        }
        geo.userData = { rest: new Float32Array(c.pos), id, jaw, smile: new Float32Array(n) };
        out.push({ stuff, geo, jaw: true });
      }
  }

  cache.set(key, out);
  return out;
}

// ---------- what hair is painted with ----------
/** Fine lines along the lock, darker at the root, lighter at the end. */
export const strands = (c: string) => canvasTex('strands' + c, 512, 128, (x, w, h) => {
  const r = rng(hash(c)), fine = rng(hash(c) + 1);
  // gray and white hair has soft, warm shadows. With black ones it looks scratched
  const pale = clamp01((parseInt(c.slice(3, 5), 16) / 255 - 0.5) / 0.25), low = mixc('#0a0505', '#6a5848', pale);
  x.fillStyle = c;
  x.fillRect(0, 0, w, h);
  let slow = 0;

  for (let i = 0; i < w; i++) {
    if (i % 2 === 0) slow = slow * 0.72 + (r() - 0.5) * 0.62;
    const k = slow + (fine() - 0.5) * 0.34;
    x.fillStyle = k > 0 ? mixc(c, '#fff2dc', Math.min(0.32, k * 0.55)) : mixc(c, low, Math.min(0.5, -k * (0.85 - 0.2 * pale)));
    x.fillRect(i, 0, 1, h);
  }

  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, `rgba(10,4,2,${0.42 - 0.2 * pale})`);
  g.addColorStop(0.28, 'rgba(10,4,2,.06)');
  g.addColorStop(0.7, 'rgba(255,240,220,.02)');
  g.addColorStop(1, 'rgba(255,240,220,.14)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
});

/** Tight coils. */
export const coils = (c: string) => canvasTex('coils' + c, 256, 256, (x, w) => {
  const r = rng(hash(c) + 3);
  x.fillStyle = mixc(c, '#050303', 0.25);
  x.fillRect(0, 0, w, w);
  x.lineCap = 'round';

  for (let i = 0; i < 900; i++) {
    const a = r() * w, b = r() * w, q = 3 + r() * 4.5, s = r() * 7;
    x.lineWidth = 1.4 + r() * 1.5;
    x.strokeStyle = r() > 0.42 ? mixc(c, '#fff0dc', r() * 0.22) : mixc(c, '#050202', r() * 0.55);

    for (const dx of [0, -w, w])
      for (const dy of [0, -w, w]) {
        if (a + dx < -9 || a + dx > w + 9 || b + dy < -9 || b + dy > w + 9) continue;
        x.beginPath();
        x.arc(a + dx, b + dy, q, s, s + 3.6);
        x.stroke();
      }
  }
});

/** The over and under of a braid: slanted strands that meet in the middle. */
export const plaits = (c: string) => canvasTex('plaits' + c, 128, 128, (x, w) => {
  const pale = parseInt(c.slice(1, 3), 16) > 140;
  const gap = pale ? mixc(c, '#6e5a48', 0.5) : mixc(c, '#050202', 0.55);
  const low = pale ? mixc(c, '#8a7663', 0.3) : mixc(c, '#050202', 0.25);
  x.fillStyle = gap;
  x.fillRect(0, 0, w, w);
  x.lineCap = 'round';
  const n = 2;

  for (const side of [0, 1])
    for (let i = -1; i <= n + 1; i++) {
      const y = ((i + side * 0.5) / n) * w, x0 = side ? w : 0, x1 = w / 2;
      for (let k = -8; k <= 8; k++) {
        x.strokeStyle = k % 3 ? mixc(c, '#fff0dc', 0.05 + 0.12 * (1 - Math.abs(k) / 8)) : low;
        x.lineWidth = 3.4;
        x.beginPath();
        x.moveTo(x0, y + k * 3.4 - 14);
        x.quadraticCurveTo((x0 + x1) / 2, y + k * 3.1 - 4, x1 + (side ? -5 : 5), y + k * 2.3 + 20);
        x.stroke();
      }
    }
});

/** A scalp with the parts showing between the braids. */
export const parts = (c: string, skin: string) => canvasTex('parts' + c + skin, 512, 256, (x, w, h) => {
  x.fillStyle = mixc(c, skin, 0.08);
  x.fillRect(0, 0, w, h);
  x.strokeStyle = mixc(skin, c, 0.22);
  x.lineWidth = 3.2;
  const rows = [0, 0.12, 0.3, 0.5, 0.71, 0.92], n = [13, 12, 10.5, 8.5, 6.5];

  for (let i = 0; i < 5; i++) {
    const y0 = h - rows[i] * h, y1 = h - rows[i + 1] * h;
    x.beginPath();
    x.moveTo(0, y1);
    x.lineTo(w, y1);
    x.stroke();

    for (let k = 0; k <= n[i]; k++) {
      const a = ((k + (i % 2) * 0.5) / n[i]) * w;
      x.beginPath();
      x.moveTo(a, y0);
      x.lineTo(a, y1);
      x.stroke();
    }
  }
});
