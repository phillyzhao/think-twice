/**
 * Tools for sculpting people. - Sdf: shapes given as "how far is this point from the surface". Heads are blended out of these,
 * and hair uses them to stay outside the head. - Clay: collects sheets and tubes into one geometry that never changes (a head, a
 * haircut, a shoe). - Sheet: the same, but laid out again for every frame (clothes, arms, necks), so nothing has a hard joint.
 */
import * as THREE from 'three';

export type Sdf = (x: number, y: number, z: number) => number;
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** 0 before a, 1 after b, smooth in between. Also works with a > b. */
export const soft = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mixn = (a: number, b: number, t: number) => a + (b - a) * t;

/** A bump of height 1 around `at`, about `w` wide on each side. */
export const bump = (x: number, at: number, w: number) => Math.exp(-(((x - at) / w) ** 2));

// ---------- distances ----------
/** Two surfaces melt into each other over a distance of about k. */
export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Takes b out of a, with a soft edge. */
export const carve = (a: number, b: number, k: number) => -smin(-a, b, k);

export function ellipsoid(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
  const k0 = Math.sqrt(a * a + b * b + c * c);
  const d = a / rx, e = b / ry, f = c / rz;
  const k1 = Math.sqrt(d * d + e * e + f * f);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

/** Like an ellipsoid, but boxier the higher p is. Fine for looking up a surface, not an exact distance. */
export function blocky(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  p: number
) {
  const a = Math.abs(x - cx) / rx, b = Math.abs(y - cy) / ry;
  const c = Math.abs(z - cz) / rz;
  const k = Math.pow(a ** p + b ** p + c ** p, 1 / p);
  return (k - 1) * Math.min(rx, ry, rz);
}

/** A stick from a to b that is r0 thick at one end and r1 at the other. */
export function stick(x: number, y: number, z: number, a: V3, b: V3, r0: number, r1: number) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0];
  const py = y - a[1], pz = z - a[2];
  const t = clamp01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));

  const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * t);
}

/** Which way is out, at this point. */
export function outward(f: Sdf, x: number, y: number, z: number, o: THREE.Vector3, e = 0.0015) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e);
  const c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  return o.set(a - b - c + d, -a - b + c + d, -a + b - c + d).normalize();
}

/** Walks from c along direction d to the place where the distance is `off`. The shape has to be visible from c. */
export function reach(f: Sdf, c: V3, d: THREE.Vector3, off = 0, far = 0.5) {
  let lo = 0, hi = far;

  for (let i = 0; i < 7; i++) {
    const m = (lo + hi) / 2;
    if (f(c[0] + d.x * m, c[1] + d.y * m, c[2] + d.z * m) < off) lo = m;
    else hi = m;
  }

  let a = f(c[0] + d.x * lo, c[1] + d.y * lo, c[2] + d.z * lo) - off;
  let b = f(c[0] + d.x * hi, c[1] + d.y * hi, c[2] + d.z * hi) - off;

  for (let i = 0; i < 4; i++) {
    const m = lo + (hi - lo) * (a === b ? 0.5 : clamp01(a / (a - b)));
    const v = f(c[0] + d.x * m, c[1] + d.y * m, c[2] + d.z * m) - off;
    if (v < 0) {
      lo = m;
      a = v;
    } else {
      hi = m;
      b = v;
    }
  }

  return (lo + hi) / 2;
}

// ---------- curves ----------
/** A smooth line through [x, value] points. Flat before the first and after the last. */
export function curve(pts: [number, number][]) {
  const n = pts.length;
  const m = pts.map((_, i) => {
    if (!i || i === n - 1) return 0;
    const a = (pts[i][1] - pts[i - 1][1]) / (pts[i][0] - pts[i - 1][0]);
    const b = (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x: number) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 1;
    while (x > pts[i][0]) i++;
    const h = pts[i][0] - pts[i - 1][0], t = (x - pts[i - 1][0]) / h, t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i - 1][1] +
      (t3 - 2 * t2 + t) * h * m[i - 1] +
      (3 * t2 - 2 * t3) * pts[i][1] +
      (t3 - t2) * h * m[i];
  };
}

// ---------- geometry that stays as it is ----------
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();

/** Normals of a grid from its neighbors: they point along (next row) x (next column), or the other way with `flip`. */
function gridNormals(
  P: ArrayLike<number>,
  first: number,
  rows: number,
  cols: number,
  wrap: boolean,
  out: number[] | Float32Array,
  flip: boolean
) {
  const at = (r: number, c: number) => (first + r * cols + c) * 3;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const c0 = c > 0 ? c - 1 : wrap ? cols - 2 : c;
      const c1 = c < cols - 1 ? c + 1 : wrap ? 1 : c;
      let a = at(r, c0), b = at(r, c1), u = at(Math.max(0, r - 1), c);
      let d = at(Math.min(rows - 1, r + 1), c);

      A.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);

      if (A.lengthSq() < 1e-10) {
        // A pole: borrow the direction from the next ring
        const q = r < rows / 2 ? r + 1 : r - 1;
        a = at(q, c0);
        b = at(q, c1);
        A.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
      }

      B.set(P[d] - P[u], P[d + 1] - P[u + 1], P[d + 2] - P[u + 2]);
      N.crossVectors(B, A);
      if (flip) N.negate();
      const l = N.length() || 1;
      const i = at(r, c);
      out[i] = N.x / l;
      out[i + 1] = N.y / l;
      out[i + 2] = N.z / l;
    }
}

export type Spot = { x: number; y: number; z: number; u: number; v: number };

export class Clay {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];

  get count() { return this.pos.length / 3; }

  /** A sheet of rows x cols points. With `wrap`, the last column has to lie on top of the first one. */
  grid(
    rows: number,
    cols: number,
    wrap: boolean,
    f: (r: number, c: number, o: Spot) => void,
    o: { flip?: boolean; normal?: (p: Spot, n: THREE.Vector3) => void } = {}
  ) {
    const first = this.count;
    const s: Spot = { x: 0, y: 0, z: 0, u: 0, v: 0 };
    const n = new THREE.Vector3();

    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        f(r, c, s);
        this.pos.push(s.x, s.y, s.z);
        this.uv.push(s.u, s.v);
        if (o.normal) {
          o.normal(s, n);
          this.nor.push(n.x, n.y, n.z);
        } else this.nor.push(0, 0, 0);
      }

    if (!o.normal) gridNormals(this.pos, first, rows, cols, wrap, this.nor, !!o.flip);

    for (let r = 1; r < rows; r++)
      for (let c = 1; c < cols; c++) {
        const d = first + r * cols + c, b = d - cols, a = b - 1, e = d - 1;
        if (o.flip) this.idx.push(a, b, e, b, d, e);
        else this.idx.push(a, e, b, b, e, d);
      }

    return first;
  }

  /** Copies another geometry in, moved, turned and scaled. */
  put(g: THREE.BufferGeometry, m = new THREE.Matrix4(), uv?: [number, number]) {
    const first = this.count, P = g.getAttribute('position');
    const Q = g.getAttribute('normal'), U = g.getAttribute('uv');
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3();
    const mirrored = m.determinant() < 0;

    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize();
      this.nor.push(v.x, v.y, v.z);
      if (uv) this.uv.push(uv[0], uv[1]);
      else this.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }

    const I = g.index, n = I ? I.count : P.count;

    for (let i = 0; i < n; i += 3) {
      const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1;
      const c = I ? I.getX(i + 2) : i + 2;
      mirrored ? this.idx.push(first + a, first + c, first + b) : this.idx.push(first + a, first + b, first + c);
    }

    return first;
  }

  /**
   * A round or flat tube along a line of points. `size(t)` gives half the width and half the thickness, `out` the direction the
   * flat side faces. `inner`: how thick the side toward the head is, as a share of the outer side, or in meters for every point.
   */
  tube(
    pts: THREE.Vector3[],
    sides: number,
    size: (t: number, i: number) => [number, number],
    out: (p: THREE.Vector3, t: number, i: number) => THREE.Vector3,
    uv: (t: number, k: number) => [number, number] = (t, k) => [k, t],
    inner: number | ((p: THREE.Vector3, h: number) => number) = 1
  ) {
    const n = pts.length, T = new THREE.Vector3(), O = new THREE.Vector3();
    const W = new THREE.Vector3(), rows: Float32Array[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = pts[i];
      T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      O.copy(out(p, t, i));
      O.addScaledVector(T, -O.dot(T)).normalize();
      W.crossVectors(T, O);
      const [w, h] = size(t, i);
      const under = typeof inner === 'number' ? h * inner : inner(p, h);
      const row = new Float32Array((sides + 1) * 3);

      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * TAU, x = Math.cos(a) * w, q = Math.sin(a);
        const y = q * (q < 0 ? under : h);
        row[k * 3] = p.x + W.x * x + O.x * y;
        row[k * 3 + 1] = p.y + W.y * x + O.y * y;
        row[k * 3 + 2] = p.z + W.z * x + O.z * y;
      }

      rows.push(row);
    }
    return this.grid(n, sides + 1, true, (r, c, o) => {
      const q = rows[r];
      o.x = q[c * 3];
      o.y = q[c * 3 + 1];
      o.z = q[c * 3 + 2];
      const z = uv(r / (n - 1), c / sides);
      o.u = z[0];
      o.v = z[1];
    });
  }

  ball(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    seg = 10,
    uv: [number, number] = [0.5, 0.5],
    deform?: (o: Spot) => void
  ) {
    return this.grid(
      Math.max(4, Math.round(seg * 0.7)) + 1, seg + 1, true, (r, c, o) => {
        const R = Math.max(4, Math.round(seg * 0.7));
        const th = (r / R) * Math.PI, a = (c / seg) * TAU;
        o.x = Math.sin(th) * Math.cos(a);
        o.y = Math.cos(th);
        o.z = Math.sin(th) * Math.sin(a);
        o.u = uv[0];
        o.v = uv[1];
        deform?.(o);
        o.x = cx + o.x * rx;
        o.y = cy + o.y * ry;
        o.z = cz + o.z * rz;
      }, { flip: true }
    );
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}

// ---------- geometry that is laid out again for every frame ----------
/** Part of a Sheet: a grid of points somebody writes into every frame. */
export interface Flap {
  first: number;
  rows: number;
  cols: number;
  wrap: boolean;
  flip: boolean;
}

export class Sheet {
  P!: Float32Array;
  N!: Float32Array;
  private uv: number[] = [];
  private idx: number[] = [];
  private n = 0;
  flaps: Flap[] = [];
  geo = new THREE.BufferGeometry();
  private pa!: THREE.BufferAttribute;
  private na!: THREE.BufferAttribute;

  /** Reserve a grid. The uv never changes, the places do. */
  flap(rows: number, cols: number, wrap: boolean, uv: (r: number, c: number) => [number, number], flip = false): Flap {
    const f: Flap = { first: this.n, rows, cols, wrap, flip };

    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const q = uv(r, c);
        this.uv.push(q[0], q[1]);
      }

    for (let r = 1; r < rows; r++)
      for (let c = 1; c < cols; c++) {
        const d = f.first + r * cols + c, b = d - cols, a = b - 1, e = d - 1;
        if (flip) this.idx.push(a, b, e, b, d, e);
        else this.idx.push(a, e, b, b, e, d);
      }

    this.n += rows * cols;
    this.flaps.push(f);
    return f;
  }

  /** Points that belong to something stiff (a button, a badge). Their normals are written by hand. */
  loose(count: number, idx: number[], uv: number[]): number {
    const first = this.n;
    for (const i of idx) this.idx.push(first + i);
    this.uv.push(...uv);
    this.n += count;
    return first;
  }

  get size() { return this.n; }

  finish() {
    this.P = new Float32Array(this.n * 3);
    this.N = new Float32Array(this.n * 3);
    this.pa = new THREE.BufferAttribute(this.P, 3);
    this.na = new THREE.BufferAttribute(this.N, 3);
    this.pa.setUsage(THREE.DynamicDrawUsage);
    this.na.setUsage(THREE.DynamicDrawUsage);

    this.geo.setAttribute('position', this.pa);
    this.geo.setAttribute('normal', this.na);
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    this.geo.setIndex(this.idx);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.4);
    this.uv = [];
    this.idx = [];
    return this;
  }

  /** Call after all the points of this frame are written. */
  laid() {
    for (const f of this.flaps) sheetNormals(this.P, this.N, f);
    this.pa.needsUpdate = true;
    this.na.needsUpdate = true;
  }
}

/** The same as gridNormals, written for speed: this runs for every person and every frame. */
function sheetNormals(P: Float32Array, N: Float32Array, f: Flap) {
  const { rows, cols, wrap } = f, s = f.flip ? 1 : -1, W = cols * 3;
  let i = f.first * 3;
  for (let r = 0; r < rows; r++) {
    const up = r > 0 ? -W : 0, dn = r < rows - 1 ? W : 0;
    for (let c = 0; c < cols; c++, i += 3) {
      const l = c > 0 ? -3 : wrap ? (cols - 2) * 3 : 0;
      const k = c < cols - 1 ? 3 : wrap ? -(cols - 2) * 3 : 0;
      let ax = P[i + k] - P[i + l], ay = P[i + k + 1] - P[i + l + 1];
      let az = P[i + k + 2] - P[i + l + 2];

      if (ax * ax + ay * ay + az * az < 1e-10) {
        const q = r < rows / 2 ? W : -W;
        ax = P[i + q + k] - P[i + q + l];
        ay = P[i + q + k + 1] - P[i + q + l + 1];
        az = P[i + q + k + 2] - P[i + q + l + 2];
      }

      const bx = P[i + dn] - P[i + up];
      const by = P[i + dn + 1] - P[i + up + 1];
      const bz = P[i + dn + 2] - P[i + up + 2];

      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const m = s / (Math.sqrt(x * x + y * y + z * z) || 1);
      N[i] = x * m;
      N[i + 1] = y * m;
      N[i + 2] = z * m;
    }
  }
}

/** Remembers the last few things that were made, and forgets the oldest. Whatever is still on screen stays alive there. */
export class Recent<T> {
  private kept = new Map<string, T>();

  constructor(private most: number) { }

  get(key: string): T | undefined {
    const v = this.kept.get(key);
    if (v !== undefined) {
      this.kept.delete(key);
      this.kept.set(key, v);
    }
    return v;
  }

  set(key: string, v: T) {
    this.kept.set(key, v);
    if (this.kept.size > this.most) this.kept.delete(this.kept.keys().next().value!);
  }
}
