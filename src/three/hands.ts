/**
 * Hands with four fingers and a thumb. A pose says how far every joint is bent, and the hand moves from one pose to the next.
 * Inside a hand: the wrist is at the origin, the fingers point down (-y), the palm looks along +z, and the thumb is on the
 * outside (+x for the left hand).
 */
import * as THREE from 'three';
import { Flap, mixn, Sheet, soft, TAU } from './clay';
import { mixc } from './face';
import { canvasTex } from './looks';

export type HandPose = 'rest' | 'open' | 'point' | 'fist' | 'hold' | 'flat' | 'cup' | 'grip' | 'phone';
type P3 = [number, number, number];

/**
 * Bend at the knuckle, the middle joint and the last joint, for index, middle, ring and little finger. Then how far the fingers
 * spread, and where the thumb goes.
 */
interface Bend {
  f: [P3, P3, P3, P3];
  spread: number;
  thumb: [P3, P3, P3];
}

const HANDS: Record<HandPose, Bend> = {
  rest: {
    f: [[0.22, 0.36, 0.18], [0.32, 0.46, 0.24], [0.4, 0.52, 0.26], [0.44, 0.52, 0.26]],
    spread: 0.25,
    thumb: [[0.037, -0.047, 0.013], [0.045, -0.075, 0.021], [0.043, -0.099, 0.029]]
  },
  open: {
    f: [[0.0, 0.12, 0.08], [-0.02, 0.1, 0.06], [0.04, 0.12, 0.08], [0.08, 0.16, 0.1]],
    spread: 1,
    thumb: [[0.042, -0.04, 0.006], [0.066, -0.058, 0.007], [0.087, -0.074, 0.004]]
  },
  point: {
    f: [[0.02, 0.05, 0.02], [1.25, 1.62, 0.8], [1.36, 1.66, 0.85], [1.42, 1.62, 0.85]],
    spread: 0,
    thumb: [[0.034, -0.048, 0.02], [0.027, -0.069, 0.037], [0.009, -0.079, 0.045]]
  },
  fist: {
    f: [[1.32, 1.66, 0.85], [1.36, 1.68, 0.88], [1.4, 1.68, 0.88], [1.46, 1.64, 0.88]],
    spread: 0,
    thumb: [[0.034, -0.048, 0.021], [0.026, -0.069, 0.04], [0.004, -0.075, 0.048]]
  },
  hold: {
    f: [[0.62, 0.92, 0.42], [0.68, 0.96, 0.46], [0.76, 0.98, 0.46], [0.86, 0.98, 0.46]],
    spread: 0.15,
    thumb: [[0.036, -0.043, 0.022], [0.041, -0.064, 0.043], [0.032, -0.08, 0.059]]
  },
  flat: {
    f: [[0.1, 0.12, 0.06], [0.1, 0.12, 0.06], [0.12, 0.13, 0.07], [0.14, 0.15, 0.08]],
    spread: 0.14,
    thumb: [[0.037, -0.047, 0.006], [0.046, -0.073, 0.01], [0.047, -0.097, 0.014]]
  },
  /** Bent a little everywhere, to lie on a face, a shoulder or a knee. */
  cup: {
    f: [[0.26, 0.24, 0.16], [0.28, 0.26, 0.16], [0.3, 0.28, 0.16], [0.34, 0.3, 0.18]],
    spread: 0.3,
    thumb: [[0.041, -0.043, 0.012], [0.057, -0.066, 0.022], [0.064, -0.087, 0.032]]
  },
  /** Around an arm, a wheel or a rail. */
  grip: {
    f: [[0.86, 0.95, 0.5], [0.9, 1.0, 0.5], [0.94, 1.0, 0.5], [1.0, 1.0, 0.5]],
    spread: 0.1,
    thumb: [[0.036, -0.045, 0.019], [0.037, -0.066, 0.038], [0.024, -0.081, 0.05]]
  },
  phone: {
    f: [[0.42, 0.5, 0.3], [0.48, 0.62, 0.36], [0.55, 0.7, 0.4], [0.66, 0.8, 0.45]],
    spread: 0.2,
    thumb: [[0.04, -0.042, 0.018], [0.05, -0.064, 0.034], [0.043, -0.086, 0.043]]
  },
};

const BASE: [number, number, number, number, number][] = [
  [0.0272, -0.082, 0.071, 0.0098, 0.16], [0.0088, -0.087, 0.08, 0.0102, 0.03], [-0.0098, -0.083, 0.073, 0.0098, -0.1],
  [-0.0272, -0.074, 0.057, 0.0086, -0.24]
];

const FR = 11, FC = 9, PR = 8, PC = 13;

/** Skin with a little red on the knuckles, and nails. */
const paint = (skin: string, nail: string, old: boolean) => canvasTex(`hand${skin}${nail}${old}`, 128, 128, (x, w) => {
  x.fillStyle = skin;
  x.fillRect(0, 0, w, w);
  const red = mixc(skin, '#b3452f', 0.2), dark = mixc(skin, '#50190c', 0.26);

  // U goes around a finger (the back of it is at 0.25), v from the knuckle (0) to the tip (1)
  for (const y of [0.4, 0.68]) {
    const g = x.createRadialGradient(w * 0.25, w * (1 - y), 0, w * 0.25, w * (1 - y), w * 0.13);
    g.addColorStop(0, red);
    g.addColorStop(1, mixc(skin, '#b3452f', 0) + '00');
    x.fillStyle = g;
    x.fillRect(0, 0, w, w);
    x.strokeStyle = dark;
    x.globalAlpha = old ? 0.6 : 0.3;
    x.lineWidth = 1.2;

    for (const d of [-1.6, 1.6]) {
      x.beginPath();
      x.moveTo(w * 0.16, w * (1 - y) + d);
      x.lineTo(w * 0.34, w * (1 - y) + d);
      x.stroke();
    }

    x.globalAlpha = 1;
  }

  x.fillStyle = nail;
  x.beginPath();
  x.ellipse(w * 0.25, w * 0.105, w * 0.085, w * 0.075, 0, 0, 7);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,.3)';
  x.beginPath();
  x.ellipse(w * 0.22, w * 0.1, w * 0.025, w * 0.05, 0, 0, 7);
  x.fill();
});

const mats = new Map<string, THREE.Material>();

export function handMaterial(skin: string, make: (map: THREE.Texture) => THREE.Material, polish?: string, old = false) {
  const k = skin + (polish || '') + old;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = make(paint(skin, polish || mixc(skin, '#ffd9cf', 0.42), old))));
  return m;
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), T = new THREE.Vector3();
const X = new THREE.Vector3(), Z = new THREE.Vector3();

export class Hand {
  mesh: THREE.Mesh;
  private sh = new Sheet();
  private palm: Flap;
  private fingers: Flap[] = [];
  private thumb: Flap;
  private now: number[];
  private goal: number[];
  pose: HandPose = 'rest';
  private fresh = true;

  /** side: 1 for the left hand, -1 for the right one. */
  constructor(private side: 1 | -1, mat: THREE.Material, private size = 1, private chub = 1) {
    const flip = side < 0;
    this.palm = this.sh.flap(PR, PC, true, (r, c) => [0.1 + 0.3 * (c / (PC - 1)), 0.05], flip);
    for (let i = 0; i < 4; i++)
      this.fingers.push(this.sh.flap(FR, FC, true, (r, c) => [c / (FC - 1), Math.max(0, (r - 1) / (FR - 2))], flip));
    this.thumb = this.sh.flap(FR, FC, true, (r, c) => [c / (FC - 1), Math.max(0, (r - 1) / (FR - 2))], flip);

    this.sh.finish();
    this.sh.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.08, 0), 0.2);
    this.mesh = new THREE.Mesh(this.sh.geo, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.now = Hand.flat(HANDS.rest);
    this.goal = this.now.slice();
    this.lay();
  }

  private static flat(h: Bend) { return [...h.f.flat(), h.spread, ...h.thumb.flat()]; }

  set(p: HandPose, snap = false) {
    if (p !== this.pose) {
      this.pose = p;
      this.goal = Hand.flat(HANDS[p]);
      this.fresh = true;
    }
    if (snap) {
      this.now = this.goal.slice();
      this.lay();
    }
  }

  /** Small movements on top of the pose: every finger bends a little more or less. */
  private live = 0;

  stir(x: number) {
    if (Math.abs(x - this.live) > 0.012) {
      this.live = x;
      this.fresh = true;
    }
  }

  update(dt: number) {
    if (!this.fresh) return;
    const k = 1 - Math.exp(-dt * 11);
    let d = 0;

    for (let i = 0; i < this.now.length; i++) {
      const q = this.goal[i] - this.now[i];
      this.now[i] += q * k;
      d += Math.abs(q);
    }

    this.lay();
    if (d < 0.01) this.fresh = false;
  }

  /** Where the middle of the palm is, and the end of the pointing finger, in the hand's own space. */
  get palmAt() { return 0.056 * this.size; }

  private ring(f: Flap, r: number, p: THREE.Vector3, w: number, h: number) {
    const P = this.sh.P, m = this.side;
    for (let c = 0; c < f.cols; c++) {
      const t = (c / (f.cols - 1)) * TAU, x = Math.cos(t) * w, z = Math.sin(t) * h;
      const i = (f.first + r * f.cols + c) * 3;
      P[i] = (p.x + X.x * x + Z.x * z) * m;
      P[i + 1] = p.y + X.y * x + Z.y * z;
      P[i + 2] = p.z + X.z * x + Z.z * z;
    }
  }

  private lay() {
    const s = this.size, n = this.now, fat = this.chub;
    const R = [0.7, 1.06, 1, 0.97, 1.0, 0.95, 0.9, 0.92, 0.86, 0.6, 0.02];
    // palm: narrow at the wrist, thick at the thumb, thin at the fingers
    const PY = [0.022, 0, -0.018, -0.04, -0.062, -0.08, -0.092, -0.097];
    const PW = [0.022, 0.0225, 0.0282, 0.0365, 0.039, 0.0385, 0.034, 0.02];
    const PH = [0.0165, 0.0165, 0.0175, 0.0175, 0.0155, 0.0135, 0.0105, 0.004];

    X.set(1, 0, 0);
    Z.set(0, 0, -1);
    for (let r = 0; r < PR; r++) {
      a.set((r > 1 ? 0.002 : 0) * s, PY[r] * s, (r > 1 && r < 5 ? 0.0015 : 0) * s);
      this.ring(this.palm, r, a, PW[r] * s * mixn(1, fat, 0.6), PH[r] * s * fat);
    }

    {
      const P = this.sh.P;
      // The pad of the thumb
      for (let r = 2; r < 5; r++)
        for (let c = 0; c < PC; c++) {
          const i = (this.palm.first + r * PC + c) * 3, x = P[i] * this.side;
          if (P[i + 2] > 0 && x > 0) P[i + 2] += 0.0075 * s * soft(0, 0.02 * s, x) * (r === 4 ? 0.5 : 1);
        }
    }

    for (let i = 0; i < 4; i++) {
      const [bx, by, len, rad, fan] = BASE[i];
      const [k0, k1, k2] = [n[i * 3] + this.live * (0.5 + i * 0.16), n[i * 3 + 1] + this.live * 0.7, n[i * 3 + 2]];
      const sp = fan * n[12];
      const seg = [0.44 * len, 0.31 * len, 0.25 * len];
      const cs = Math.cos(sp), sn = Math.sin(sp);
      const f = this.fingers[i];
      let th = k0;
      a.set(bx * s, (by + 0.018) * s, 0);

      const dir = (t: number, o: THREE.Vector3) => o.set(sn * Math.cos(t), -cs * Math.cos(t), Math.sin(t));
      let r = 0;

      const put = (t: number, k: number, wide = 1) => {
        dir(t, T);
        X.set(cs, sn, 0);
        Z.crossVectors(T, X).negate();
        this.ring(f, r, a, rad * s * fat * R[r] * wide, rad * s * fat * R[r] * 0.95);
        r++;
        void k;
      };

      T.set(0, -1, 0);
      put(k0 * 0.3, 0);
      a.y -= 0.018 * s;
      put(k0 * 0.6, 0);
      dir(th, b);
      a.addScaledVector(b, seg[0] * 0.5 * s);
      put(th, 0);
      a.addScaledVector(b, seg[0] * 0.42 * s);
      put(th + k1 * 0.25, 0);
      a.addScaledVector(b, seg[0] * 0.08 * s);
      th += k1;
      dir(th, b);
      a.addScaledVector(b, seg[1] * 0.1 * s);
      put(th - k1 * 0.3, 0);
      a.addScaledVector(b, seg[1] * 0.55 * s);
      put(th, 0);
      a.addScaledVector(b, seg[1] * 0.35 * s);
      th += k2;
      dir(th, b);
      put(th - k2 * 0.5, 0);
      a.addScaledVector(b, seg[2] * 0.5 * s);
      put(th, 0);
      a.addScaledVector(b, seg[2] * 0.3 * s);
      put(th, 0);
      a.addScaledVector(b, seg[2] * 0.17 * s);
      put(th, 0);
      a.addScaledVector(b, seg[2] * 0.05 * s);
      put(th, 0);
    }

    {
      // the thumb goes through three points
      const f = this.thumb;
      const q = (i: number) => new THREE.Vector3(n[13 + i * 3] * s, n[14 + i * 3] * s, n[15 + i * 3] * s);
      const p0 = new THREE.Vector3(0.012 * s, -0.012 * s, 0.004 * s);
      const p1 = q(0), p2 = q(1), p3 = q(2);
      const L = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'centripetal');
      const TT = [0, 0.16, 0.32, 0.46, 0.58, 0.68, 0.78, 0.87, 0.94, 0.985, 1];
      const RR = [1.05, 1.32, 1.34, 1.18, 1.1, 1.06, 1.1, 1.08, 0.94, 0.6, 0.02];

      for (let r = 0; r < FR; r++) {
        L.getPoint(TT[r], a);
        L.getTangent(TT[r], T);
        X.set(0.55, 0.1, 0.85);
        X.addScaledVector(T, -X.dot(T)).normalize();
        Z.crossVectors(T, X).negate();
        this.ring(f, r, a, 0.0108 * s * fat * RR[r], 0.0098 * s * fat * RR[r]);
      }
    }

    this.sh.laid();
  }

  dispose() { this.sh.geo.dispose(); }
}
