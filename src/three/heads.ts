/**
 * Heads. A head is a few simple shapes melted together (skull, face, jaw, chin, nose), like clay, so every person can have their
 * own. The face itself (eyes, brows, mouth) is painted on by face.ts. Both use the same measurements, in meters, from the middle
 * of the head: x to the person's left, y up, z out of the face.
 */
import * as THREE from 'three';
import {
  blocky, bump, carve, Clay, clamp01, ellipsoid, mixn, outward, reach, Sdf, smin, soft, stick, TAU, V3, Recent
} from './clay';

export interface Nose {
  /** How far it sticks out. */
  len: number;
  /** Half the width at the nostrils. */
  wide: number;
  /** How round the end is. */
  tip: number;
  /** How thick the bridge is. */
  bridge: number;
  /** Turned up (+) or hanging (-). */
  up: number;
  /** A bump on the bridge. */
  hook: number;
  /** How high the end sits. */
  y: number;
  /** Where the bridge starts. */
  top: number;
  /** How wide the bridge gets where it meets the face, compared to its thickness. 0 for the little noses of children. */
  base?: number;
}

export interface HeadShape {
  /** Half the width at the cheekbones, height above and below the middle, and depth. */
  w: number;
  top: number;
  bottom: number;
  deep: number;
  /** Width of the top of the head, cheeks and jaw, compared to w. */
  crown: number;
  cheek: number;
  jaw: number;
  /** How high the corners of the jaw sit, and how square it is (2 round, 4 square). */
  jawY: number;
  square: number;
  chinW: number;
  chinOut: number;
  /** Round cheeks, a double chin, a heavy brow, deep eye sockets, a full mouth. */
  puff: number;
  jowl: number;
  brow: number;
  socket: number;
  muzzle: number;
  /** Where the eyes and the mouth are. */
  eyeX: number;
  eyeY: number;
  mouthY: number;
  nose: Nose;
  ear: { size: number; out: number; y: number };
}

const NOSE: Nose = { len: 0.032, wide: 0.024, tip: 0.0175, bridge: 0.0105, up: 0, hook: 0, y: -0.05, top: 0.022 };

export const HEAD: HeadShape = {
  w: 0.17, top: 0.216, bottom: 0.208, deep: 0.192, crown: 0.99, cheek: 0.94, jaw: 0.62, jawY: -0.122, square: 2.4, chinW: 0.04,
  chinOut: 0, puff: 0.04, jowl: 0, brow: 0, socket: 0.5, muzzle: 0, eyeX: 0.07, eyeY: -0.002, mouthY: -0.109, nose: NOSE,
  ear: { size: 1, out: 0.35, y: -0.012 }
};

/** Seven kinds of faces. Everybody is one of these, plus their own nose, ears and small differences. */
export const FACES: Record<string, Partial<HeadShape>> = {
  oval: {}, round: { w: 0.178, top: 0.208, bottom: 0.19, cheek: 1.0, jaw: 0.74, chinW: 0.044, puff: 0.054, crown: 0.96 },
  square: { w: 0.171, jaw: 0.84, square: 3.1, chinW: 0.057, jawY: -0.128, puff: 0.026, crown: 0.96, brow: 0.35 },
  heart: { w: 0.174, crown: 1.04, jaw: 0.5, chinW: 0.026, bottom: 0.212, puff: 0.04, jawY: -0.112, cheek: 0.96 },
  long: { w: 0.158, top: 0.224, bottom: 0.232, jaw: 0.68, chinW: 0.042, cheek: 0.93, puff: 0.026, jawY: -0.14, square: 2.8 },
  pear: { w: 0.172, crown: 0.9, cheek: 1.0, jaw: 0.92, chinW: 0.056, puff: 0.052, jowl: 0.6, square: 2.6 },
  diamond: { w: 0.175, crown: 0.9, cheek: 1.0, jaw: 0.55, chinW: 0.034, bottom: 0.216, puff: 0.048, brow: 0.2 }
};

export const NOSES: Record<string, Partial<Nose>> = {
  straight: {}, button: { len: 0.026, wide: 0.02, tip: 0.0175, bridge: 0.008, up: 0.25, y: -0.045, top: 0.0 },
  ball: { len: 0.034, wide: 0.025, tip: 0.024, bridge: 0.011, y: -0.05 },
  long: { len: 0.04, wide: 0.0225, tip: 0.017, bridge: 0.012, up: -0.25, y: -0.062, top: 0.03 },
  hook: { len: 0.042, wide: 0.024, tip: 0.0165, bridge: 0.0125, up: -0.45, hook: 0.6, y: -0.058, top: 0.034 },
  broad: { len: 0.03, wide: 0.0335, tip: 0.0215, bridge: 0.0125, y: -0.05, top: 0.012 },
  snub: { len: 0.03, wide: 0.0215, tip: 0.0165, bridge: 0.0085, up: 0.55, y: -0.044, top: 0.006 },
  big: { len: 0.046, wide: 0.032, tip: 0.0255, bridge: 0.015, up: -0.15, y: -0.058, top: 0.028 },
  fine: { len: 0.028, wide: 0.0185, tip: 0.0135, bridge: 0.0085, up: 0.12, y: -0.05, top: 0.016 }
};

export interface Head {
  shape: HeadShape;
  /** The whole head with its nose. */
  sdf: Sdf;
  /** Without the nose. Quicker, and enough for hair. */
  skull: Sdf;
  geo: THREE.BufferGeometry;
  /** The end of the nose. */
  tip: V3;
  /** Point on the skin at this x and y, seen from the front. */
  front(x: number, y: number, off?: number): THREE.Vector3;
  /** Point on the skin at this height, in this direction around the head (0 is the face, PI the back). */
  around(a: number, y: number, off?: number): THREE.Vector3;
  normal(p: THREE.Vector3, o?: THREE.Vector3): THREE.Vector3;
}

/** How much the jaw moves a point down when the mouth opens (0 to 1). */
export const jawWeight = (x: number, y: number, z: number) => soft(-0.075, -0.15, y) * soft(-0.03, 0.05, z);

const smileWeight = (x: number, y: number, z: number) =>
  bump(Math.abs(x), 0.092, 0.05) * bump(y, -0.066, 0.045) * soft(0.0, 0.08, z);

/** The painted face covers this much of the front of the head. Everything outside it is plain skin. */
export const FACE = { x: 0.2, y0: -0.232, y1: 0.168 };

/** Where on the painted face a point of the head finds its color. The back of the head only sees the plain edge. */
export function faceUV(x: number, y: number, z: number): [number, number] {
  const r = Math.hypot(x, z + 0.02) || 1, a = Math.atan2(x, z + 0.02);
  const side = mixn(Math.sin(a), a, 0.35) * r;
  let u = 0.5 + side / (2 * FACE.x), v = (y - FACE.y0) / (FACE.y1 - FACE.y0);
  const back = soft(1.35, 1.75, Math.abs(a));
  if (back > 0) {
    u = mixn(u, a > 0 ? 0.996 : 0.004, back);
    v = mixn(v, 0.997, soft(1.6, 2.1, Math.abs(a)));
  }

  return [Math.min(0.996, Math.max(0.004, u)), Math.min(0.997, Math.max(0.003, v))];
}

const RINGS = [
  0, 1.6, 3.2, 4.8, 6.4, 8, 9.6, 11.2, 13, 15, 17, 19.5, 22, 25, 28, 31.5, 35, 39, 43.5, 48, 53, 58.5, 64.5, 71, 78, 86, 95, 105,
  117, 131, 147, 164, 180
].map(d => (d * Math.PI) / 180);
const AROUND = 54;

const cache = new Recent<Head>(40);

export function makeHead(s: HeadShape): Head {
  const key = JSON.stringify(s);
  const old = cache.get(key);
  if (old) return old;

  const { w, top, bottom, deep } = s;

  const skull: Sdf = (x0, y, z) => {
    const x = Math.abs(x0);
    let d = ellipsoid(x, y, z, 0, top - 0.168, -0.022, w * s.crown, 0.168, deep);

    d = smin(d, ellipsoid(x, y, z, 0, -0.04, 0.014, w * s.cheek, 0.15, 0.156), 0.07);
    d = smin(d, blocky(x, y, z, 0, s.jawY, 0.028, w * s.jaw, 0.072, 0.128, s.square), 0.08);
    return smin(d, blocky(x, y, z, 0, 0.036 - bottom, 0.112 + s.chinOut, s.chinW, 0.036, 0.04, 2.3), 0.085);
  };

  const base: Sdf = (x0, y, z) => {
    const x = Math.abs(x0);
    let d = skull(x, y, z);

    if (s.puff > 0) d = smin(d, ellipsoid(x, y, z, 0.082, -0.066, 0.112, s.puff, s.puff * 0.9, s.puff * 0.92), 0.05);
    if (s.jowl > 0) d = smin(d, ellipsoid(x, y, z, 0.045, 0.022 - bottom, 0.045, 0.07, 0.03 * s.jowl + 0.012, 0.075), 0.05);
    d = smin(d, ellipsoid(x, y, z, 0, s.mouthY - 0.003, 0.122, 0.058, 0.046, 0.05 + s.muzzle), 0.05);

    // rounded in the middle, or the two halves of the brow meet in an edge
    const xm = s.brow > 0 ? Math.hypot(x, 0.016) : x;
    if (s.brow > 0)
      d = smin(
        d,
        stick(xm, y, z, [0, s.eyeY + 0.044, 0.158], [0.08, s.eyeY + 0.043, 0.128], 0.012 + 0.012 * s.brow, 0.01 + 0.01 * s.brow),
        0.035
      );

    if (s.socket > 0) d = carve(d, ellipsoid(xm, y, z, s.eyeX, s.eyeY + 0.004, 0.2, 0.055, 0.04, 0.026 + 0.016 * s.socket), 0.055);
    return d;
  };

  const fwd = new THREE.Vector3(0, 0, 1), n = s.nose;
  const zAt = (y: number) => reach(base, [0, y, 0], fwd);

  const zTop = zAt(n.top), zTip = zAt(n.y) + n.len - n.tip;
  const tip: V3 = [0, n.y + n.up * 0.012, zTip];
  const bump1: V3 = [0, mixn(n.top, n.y, 0.42), mixn(zTop, zTip, 0.42) + n.hook * 0.013];

  const sdf: Sdf = (x0, y, z) => {
    const d = base(x0, y, z);
    if (z < 0.1 || y > 0.1 || y < -0.13 || Math.abs(x0) > 0.085) return d;
    const x = Math.abs(x0);

    let q = stick(x, y, z, [0, n.top, zTop - n.bridge * 0.72], bump1, n.bridge * 0.8, n.bridge);
    q = smin(q, stick(x, y, z, bump1, [0, n.y + n.up * 0.008 + 0.003, zTip - 0.002], n.bridge, n.tip * 0.86), 0.012);

    // a high bridge needs something behind it, or there's air between the nose and the face
    if (n.base) {
      const R = n.bridge * n.base, behind: V3 = [0, bump1[1], bump1[2] - n.bridge - R * 0.5];
      q = smin(q, stick(x, y, z, [0, n.top, zTop - R * 1.1], behind, n.bridge * 0.9, R), 0.012);
      q = smin(q, stick(x, y, z, behind, [0, n.y + 0.004, zTip - n.tip - 0.006], R, n.tip), 0.012);
    }

    q = smin(q, ellipsoid(x, y, z, 0, tip[1], tip[2], n.tip, n.tip * 0.95, n.tip), 0.014);

    q = smin(
      q,
      ellipsoid(x, y, z, n.wide * 0.6, n.y - 0.002 - n.up * 0.002, zTip - 0.012, n.wide * 0.42, n.wide * 0.4, n.wide * 0.56),
      0.013
    );

    return smin(d, q, 0.026);
  };

  const front = (x: number, y: number, off = 0) => {
    const v = new THREE.Vector3(x, y, 0);
    v.z = reach(sdf, [x, y, 0], fwd, off, 0.4);
    return v;
  };

  const dir = new THREE.Vector3();
  const around = (a: number, y: number, off = 0) => {
    dir.set(Math.sin(a), 0, Math.cos(a));
    const r = reach(skull, [0, y, -0.02], dir, off, 0.4);
    return new THREE.Vector3(dir.x * r, y, dir.z * r - 0.02);
  };

  const normal = (p: THREE.Vector3, o = new THREE.Vector3()) => outward(skull, p.x, p.y, p.z, o);

  // The mesh: rings around the end of the nose, close together there and wide apart at the back.
  const g = new Clay();
  const axis = new THREE.Vector3(0, n.y * 0.8, zTip).normalize();
  const side = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3().crossVectors(axis, side).normalize();
  const d = new THREE.Vector3(), o3 = new THREE.Vector3();

  const c0: V3 = [0, 0, 0];
  const H = AROUND / 2, rows: Float32Array[] = [];
  let last = 0.2;

  /** Distance to the skin in direction d. Neighbors are close to each other, so it starts at the last answer. */
  const find = () => {
    let a = last, fa = sdf(d.x * a, d.y * a, d.z * a), b = a - fa * 1.05;
    for (let i = 0; i < 7; i++) {
      const fb = sdf(d.x * b, d.y * b, d.z * b);
      if (Math.abs(fb) < 0.00012) return (last = b);
      const k = (fb - fa) / (b - a || 1e-9), n = b - fb / (k > 0.25 ? k : 1);
      a = b;
      fa = fb;
      b = n;
    }
    return (last = reach(sdf, c0, d, 0, 0.45));
  };

  // the right half is the mirror of the left one
  RINGS.forEach((t, r) => {
    const row = new Float32Array((AROUND + 1) * 6);
    if (r) last = Math.hypot(rows[r - 1][H * 3], rows[r - 1][H * 3 + 1], rows[r - 1][H * 3 + 2]) || last;

    for (let c = 0; c <= H; c++) {
      const u = -Math.PI / 2 + (c / H) * Math.PI, a = u + 0.27 * Math.sin(2 * u);

      // Closer together above and below the nose, where the bridge and the mouth are
      d
        .copy(axis)
        .multiplyScalar(Math.cos(t))
        .addScaledVector(side, Math.sin(t) * Math.cos(a))
        .addScaledVector(up, Math.sin(t) * Math.sin(a));

      const q = find();
      outward(sdf, d.x * q, d.y * q, d.z * q, o3, 0.0045);
      const k = c * 6;
      row[k] = d.x * q;
      row[k + 1] = d.y * q;
      row[k + 2] = d.z * q;
      row[k + 3] = o3.x;
      row[k + 4] = o3.y;
      row[k + 5] = o3.z;
      const m = (AROUND - c) * 6;
      row[m] = -row[k];
      row[m + 1] = row[k + 1];
      row[m + 2] = row[k + 2];
      row[m + 3] = -row[k + 3];
      row[m + 4] = row[k + 4];
      row[m + 5] = row[k + 5];
    }

    rows.push(row);
  });

  let at = 0;

  g.grid(
    RINGS.length, AROUND + 1, true, (r, c, o) => {
      const k = c * 6, q = rows[r];
      o.x = q[k];
      o.y = q[k + 1];
      o.z = q[k + 2];
      [o.u, o.v] = faceUV(o.x, o.y, o.z);
      at = r * 1000 + c;
    }, {
      normal: (o, q) => {
        const r = Math.floor(at / 1000), k = (at % 1000) * 6;
        q.set(rows[r][k + 3], rows[r][k + 4], rows[r][k + 5]);
      }
    }
  );

  const skin = g.count;
  if (s.ear.size > 0) ears(g, s, skull);
  const geo = g.build();
  geo.userData = { skin, rest: new Float32Array(g.pos), ...moves(g.pos, skin) };

  const h: Head = { shape: s, sdf, skull, geo, tip, front, around, normal };
  cache.set(key, h);
  return h;
}

/** Which points of the head follow the jaw, and which ones a smile pushes up. */
function moves(P: number[], n: number) {
  const id: number[] = [], jaw: number[] = [], smile: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], j = jawWeight(x, y, z);
    const s = smileWeight(x, y, z);
    if (j > 0.004 || s > 0.02) {
      id.push(i);
      jaw.push(j);
      smile.push(s);
    }
  }
  return { id: new Uint16Array(id), jaw: new Float32Array(jaw), smile: new Float32Array(smile) };
}

/** Opens the jaw and lifts the cheeks. `geo` has to be this person's own copy. */
export function moveFace(geo: THREE.BufferGeometry, jaw: number, smile: number) {
  const u = geo.userData;
  const P = geo.getAttribute('position') as THREE.BufferAttribute;
  const a = P.array as Float32Array, R = u.rest as Float32Array;
  for (let k = 0; k < u.id.length; k++) {
    const i = u.id[k] * 3, j = u.jaw[k] * jaw, s = u.smile[k] * smile;
    a[i] = R[i] * (1 + 0.05 * s);
    a[i + 1] = R[i + 1] - 0.026 * j + 0.006 * s;
    a[i + 2] = R[i + 2] - 0.006 * j + 0.007 * s;
  }
  P.needsUpdate = true;
}

/** A shell with a rim that curls over, a hollow, and a lobe. */
function ears(g: Clay, s: HeadShape, skull: Sdf) {
  const R = 9, C = 18, k = s.ear.size;
  const z0 = -0.012, y0 = s.ear.y, d = new THREE.Vector3(1, 0, 0);
  const x0 = reach(skull, [0, y0, z0], d, 0, 0.4) - 0.004;
  const uv = faceUV(0, 0.16, -0.2);

  // from the hollow in the middle, up over the rim, and back down behind it
  const RAD = [0, 0.22, 0.45, 0.62, 0.78, 0.92, 1.0, 0.92, 0.6];
  const OUT = [0.0045, 0.0042, 0.0055, 0.0085, 0.0145, 0.0165, 0.0115, 0.003, -0.008];

  const outline = (a: number) => {
    const c = Math.cos(a), q = Math.sin(a);
    // Wide on top, narrow at the lobe
    return { z: -c * 0.0245 * (1 + 0.22 * q) - 0.004 * q, y: q * 0.0385 - 0.004 * soft(0.2, 1, -q) };
  };

  for (const m of [1, -1])
    g.grid(
      R, C + 1, true, (r, c, o) => {
        const a = ((c % C) / C) * TAU, q = outline(a), f = RAD[r] * k;
        const lobe = soft(-0.45, -0.9, Math.sin(a));
        const h = (OUT[r] * (1 - 0.45 * lobe * (r > 3 && r < 7 ? 1 : 0)) + 0.006) * k;
        const flare = (0.012 + 0.02 * s.ear.out) * k * soft(-0.3, 1, Math.cos(a)) * RAD[r];
        o.x = m * (x0 + h + flare);
        o.y = y0 + q.y * f;
        o.z = z0 + q.z * f - 0.004 * RAD[r];
        o.u = uv[0];
        o.v = uv[1];
      }, { flip: m < 0 }
    );
}

/** Everybody's numbers in one go: a kind of face, a kind of nose, and whatever is special about this person. */
export function headShape(
  face = 'oval',
  nose = 'straight',
  own: Partial<Omit<HeadShape, 'nose' | 'ear'>> & { nose?: Partial<Nose>; ear?: Partial<HeadShape['ear']> } = {}
): HeadShape {
  const f = FACES[face] || {}, { nose: n2, ear, ...rest } = own;
  return {
    ...HEAD, ...f, ...rest, nose: { ...NOSE, ...(NOSES[nose] || {}), ...(n2 || {}) }, ear: { ...HEAD.ear, ...(ear || {}) }
  };
}

/**
 * Grown-ups. What makes a face look like a child's is a big skull over a small face, eyes low down, round cheeks and hardly any jaw. So
 * all of that gets less here, and everything that grows until you're twenty gets more: the lower face, the nose, the jaw and the chin.
 * `man` is 1 for men and 0 for women, because most of it grows further on men.
 */
export function grown(s: HeadShape, man: number): HeadShape {
  const m = (his: number, hers: number) => mixn(hers, his, man), n = s.nose;
  return {
    ...s,
    w: s.w * m(0.955, 0.945),
    top: s.top * 0.95,
    bottom: s.bottom + m(0.018, 0.015),
    deep: s.deep * 0.975,
    crown: s.crown * m(0.985, 0.98),
    // a narrow jaw and a small pointed chin are a child's, too
    jaw: Math.min(0.94, Math.max(m(0.75, 0.57), s.jaw + m(0.08, 0.05))),
    jawY: s.jawY - m(0.009, 0.006),
    square: Math.max(m(3, 2.4), s.square + m(0.5, 0.15)),
    chinW: Math.max(m(0.05, 0.035), s.chinW + m(0.008, 0.005)),
    chinOut: s.chinOut + m(0.008, 0.003),
    puff: s.puff * m(0.7, 0.78),
    brow: Math.min(1, s.brow + m(0.42, 0.06)),
    socket: s.socket + m(0.3, 0.2),
    eyeX: s.eyeX * 0.965,
    eyeY: s.eyeY + 0.008,
    mouthY: s.mouthY - 0.008,
    nose: {
      ...n, len: Math.min(0.05, Math.max(m(0.034, 0.03), n.len * m(1.18, 1.14))), wide: n.wide * m(1.08, 1),
      bridge: n.bridge * m(1.18, 1.08),
      up: n.up * 0.8 - m(0.08, 0.03), hook: n.hook * 0.85, y: Math.min(-0.053, n.y - 0.006),
      top: Math.max(0.016, n.top + 0.008), base: m(1.35, 1.2)
    },
    ear: { ...s.ear, size: s.ear.size * m(1.05, 0.97), y: s.ear.y + 0.002 }
  };
}

/** Children: a big round skull over a small face, soft cheeks, hardly any nose or chin. */
export function young(s: HeadShape, age: 'baby' | 'kid' | 'teen'): HeadShape {
  const k = age === 'teen' ? 0.35 : age === 'kid' ? 1 : 1.25;
  const m = (a: number, b: number) => mixn(a, b, clamp01(k));
  const n = s.nose;
  return {
    ...s,
    w: m(s.w, 0.182),
    top: m(s.top, 0.226),
    bottom: m(s.bottom, 0.182),
    deep: m(s.deep, 0.202),
    crown: m(s.crown, 1.03),
    jaw: m(s.jaw, 0.62),
    square: m(s.square, 2.2),
    chinW: m(s.chinW, 0.03),
    puff: m(s.puff, 0.055),
    jowl: 0,
    brow: 0,
    muzzle: m(s.muzzle, 0),
    socket: m(s.socket, 0.15),
    eyeY: m(s.eyeY, -0.022),
    eyeX: m(s.eyeX, 0.075),
    jawY: m(s.jawY, -0.118),
    nose: {
      ...n, len: m(n.len, 0.0225), wide: m(n.wide, 0.0185), tip: m(n.tip, 0.0155), bridge: m(n.bridge, 0.006), hook: 0,
      up: m(n.up, 0.35), y: m(n.y, -0.056), top: m(n.top, -0.016)
    },
    ear: { ...s.ear, y: m(s.ear.y, -0.022) }
  };
}
