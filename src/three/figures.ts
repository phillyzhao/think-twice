import * as THREE from 'three';
import { modelGeo } from '../core/assets';
import { clamp, rng } from '../core/dom';
import { blob } from './puppet';
import { CS } from './kit';
import type { P2 } from './walk';

/**
 * People and accidents made of points of light: a crowd, a man running past, two cars. They're too many, too fast or
 * too much to stand in a room as solid things, and this is how the game builds everything anyway. They arrive as loose
 * points and settle into a shape.
 */
interface Dots {
  p: number[];
  n: number[];
  c: number[];
  b: number[];
}

const empty = (): Dots => ({ p: [], n: [], c: [], b: [] });

/** How much surface a shape has, added up triangle by triangle. Worked out once for each shape. */
const areas = new WeakMap<THREE.BufferGeometry, Float32Array>();

function area(g: THREE.BufferGeometry): Float32Array {
  const known = areas.get(g);
  if (known) return known;
  const P = g.getAttribute('position'), I = g.index;
  const tris = (I ? I.count : P.count) / 3;
  const acc = new Float32Array(tris);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const at = (t: number, k: number) => (I ? I.getX(t * 3 + k) : t * 3 + k);
  let sum = 0;

  for (let t = 0; t < tris; t++) {
    a.fromBufferAttribute(P, at(t, 0));
    b.fromBufferAttribute(P, at(t, 1)).sub(a);
    c.fromBufferAttribute(P, at(t, 2)).sub(a);
    sum += b.cross(c).length();
    acc[t] = sum;
  }

  areas.set(g, acc);
  return acc;
}

/** The parts of a body. Everybody in a crowd is made of the same ones, so each is built only once. */
const lumps = new Map<string, THREE.BufferGeometry>();

function lump(x: number, y: number, z: number, square: number, segments: number): THREE.BufferGeometry {
  const key = [x, y, z, square, segments].join();
  let g = lumps.get(key);
  if (!g) lumps.set(key, (g = blob(x, y, z, square, segments)));
  return g;
}

/** Points all over a surface, with the way it faces, so edges can shine. */
function scatter(
  out: Dots,
  g: THREE.BufferGeometry,
  count: number,
  color: string,
  bone: number,
  m: THREE.Matrix4 | null,
  r: () => number,
  paint?: (p: THREE.Vector3, n: THREE.Vector3) => string | null
) {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), I = g.index;
  const acc = area(g), tris = acc.length, sum = acc[tris - 1];
  const a = new THREE.Vector3();
  const at = (t: number, k: number) => (I ? I.getX(t * 3 + k) : t * 3 + k);

  const col = new THREE.Color();
  const nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
  const n = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const q = r() * sum;
    let lo = 0, hi = tris - 1;

    while (lo < hi) {
      const k = (lo + hi) >> 1;
      if (acc[k] < q) lo = k + 1;
      else hi = k;
    }

    let u = r(), v = r();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v, [i0, i1, i2] = [at(lo, 0), at(lo, 1), at(lo, 2)];

    a.set(
      P.getX(i0) * w + P.getX(i1) * u + P.getX(i2) * v,
      P.getY(i0) * w + P.getY(i1) * u + P.getY(i2) * v,
      P.getZ(i0) * w + P.getZ(i1) * u + P.getZ(i2) * v
    );

    n.set(N.getX(i0), N.getY(i0), N.getZ(i0)).normalize();
    const own = paint?.(a, n);
    if (own === null) continue;
    if (m) {
      a.applyMatrix4(m);
      n.applyMatrix3(nm!).normalize();
    }
    col.set(own || color);
    out.p.push(a.x, a.y, a.z);
    out.n.push(n.x, n.y, n.z);
    out.c.push(col.r, col.g, col.b);
    out.b.push(bone);
  }
}

const TINT = { value: new THREE.Color('#9fe2ff') };

/** The area's color, shared by everything made of light. */
export const lightTint = (c: THREE.Color) => TINT.value.copy(c).lerp(new THREE.Color('#dff4ff'), 0.45);

export class Light {
  pts: THREE.Points;
  u = {
    uT: { value: 0 },
    uTime: { value: 0 },
    uPx: { value: 1 },
    uFade: { value: 1 },
    uUp: { value: 0 },
    uSize: { value: 1 },
    uTint: TINT,
    uMix: { value: 0.3 },
    uHit: { value: 0 },
    uB: { value: [] as THREE.Matrix4[] }
  };

  /** `bones`: every part moves on its own. `crowd`: x, z, turn and rhythm for each person, taken from `who`. */
  constructor(d: Dots, o: { bones?: number; who?: number[]; burst?: boolean; from?: number; seed?: number } = {}) {
    const n = d.p.length / 3, r = rng(o.seed || 7), g = new THREE.BufferGeometry();
    const F = new Float32Array(n * 3), S = new Float32Array(n), far = o.from ?? 0.9;

    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, y = r() * 2 - 0.7, q = far * (0.45 + r());
      F.set([Math.cos(a) * q, y * q * 0.8, Math.sin(a) * q], i * 3);
      S[i] = r();
    }

    const put = (k: string, a: ArrayLike<number>, size: number) => g.setAttribute(
      k,
      new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), size)
    );
    put('position', d.p, 3);
    put('aNor', d.n, 3);
    put('aCol', d.c, 3);
    put('aBone', d.b, 1);
    put('aFrom', F, 3);
    put('aS', S, 1);
    if (o.who) put('aWho', o.who, 4);
    const nb = o.bones || 0;
    for (let i = 0; i < nb; i++) this.u.uB.value.push(new THREE.Matrix4());

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.u,
      defines: { ...(nb ? { BONES: nb } : {}), ...(o.who ? { CROWD: 1 } : {}), ...(o.burst ? { BURST: 1 } : {}) },
      vertexShader: `
        attribute vec3 aNor, aCol, aFrom;
        attribute float aS, aBone;
        uniform float uT, uTime, uPx, uFade, uUp, uSize, uMix, uHit;
        uniform vec3 uTint;
        varying vec3 vC;
        varying float vA;
        #ifdef BONES
        uniform mat4 uB[BONES];
        #endif
        #ifdef CROWD
        attribute vec4 aWho;
        #endif

        void main(){
          vec3 p = position, n = aNor;
          float still = 1.;

          #ifdef BURST
          {
            // A car that gets hit: the front gives way, and some of its points fly off and fall down
            float r1 = fract(aS * 57.), r2 = fract(aS * 91.), h = uHit;
            float near = smoothstep(.2, 1.9, p.z);
            float loose = step(.955, r2) * near;
            p += normalize(vec3(r1 - .5, .5 + r1 * .5, .3 + r1 * .6))
              * loose * (1. - exp(-h * 2.6)) * (.5 + 2.2 * r1) * step(.0001, h);
            p.z -= near * .42 * smoothstep(0., .12, h) * (.75 + .3 * r1);
            p.y += near * .1 * smoothstep(0., .12, h) * sin(p.x * 7.);
            if (loose > 0. && h > 0.) p.y = max(.02, p.y - h * h * 2.4);
          }
          #endif

          #ifdef BONES
          {
            mat4 b = uB[int(aBone + .5)];
            p = (b * vec4(p, 1.)).xyz;
            n = mat3(b) * n;
          }
          #endif

          #ifdef CROWD
          {
            // Everybody in a crowd looks around and shifts their weight at their own pace. aWho: x, z, which way, who
            float ph = aWho.w * 6.283, part = aBone;
            if (part > .5) {
              float a = .5 * sin(uTime * (.23 + .2 * aWho.w) + ph * 3.);
              float c = cos(a), s = sin(a);
              p.xz = mat2(c, -s, s, c) * p.xz;
              n.xz = mat2(c, -s, s, c) * n.xz;
              p.y += .008 * sin(uTime * 1.6 + ph);
            }
            p.x += p.y * .018 * sin(uTime * .7 + ph);
            p.y *= 1. + .006 * sin(uTime * 1.5 + ph);
            float c = cos(aWho.z), s = sin(aWho.z);
            p.xz = mat2(c, -s, s, c) * p.xz;
            n.xz = mat2(c, -s, s, c) * n.xz;
            p += vec3(aWho.x, 0., aWho.y);
          }
          #endif

          // Points arrive from all around, each in its own time, and leave upward
          float k = clamp(uT * 1.7 - aS * .7, 0., 1.);
          k = k * k * (3. - 2. * k);
          float arc = sin(k * 3.14159), a = aS * 61. + uTime * .6;
          vec3 q = p + aFrom * (1. - k) + arc * .1 * vec3(sin(a), .5 + .5 * cos(a * 1.3), cos(a));
          q.y += uUp * (.25 + aS * 1.5);
          q += .0035 * vec3(sin(uTime * 1.9 + aS * 70.), sin(uTime * 1.6 + aS * 40.), cos(uTime * 1.7 + aS * 50.));
          vec4 mv = modelViewMatrix * vec4(q, 1.);
          gl_Position = projectionMatrix * mv;

          // Bright around the edge, dim on the side that faces away: that's what makes them look like bodies
          vec3 nv = normalize(normalMatrix * n), e = normalize(-mv.xyz);
          float d = dot(nv, e), rim = pow(1. - abs(d), 1.7), face = smoothstep(-.2, .15, d);
          gl_PointSize = clamp(
            uPx * uSize * (.95 + .9 * fract(aS * 43.)) * (13. / max(.4, -mv.z)), 1.5 * uPx, 9. * uPx
          );
          vC = mix(aCol, uTint, uMix) * (.95 + 1.15 * rim + .9 * arc) * (.82 + .18 * sin(uTime * 2.6 + aS * 90.));
          vA = uFade * (.4 + .6 * k) * mix(.12, 1., face) * (1. - uUp * .85);
        }`,
      fragmentShader: `
        varying vec3 vC;
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - .5);
          if (d > .5 || vA < .01) discard;
          gl_FragColor = vec4(pow(max(vC, 0.), vec3(.8)) * 1.4 + .012, vA * smoothstep(.5, .28, d));
        }`
    });

    this.pts = new THREE.Points(g, m);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 6;
    this.pts.userData.noscan = true;
  }

  dispose() {
    this.pts.geometry.dispose();
    (this.pts.material as THREE.Material).dispose();
    this.pts.removeFromParent();
  }
}

// ---------- one person ----------
export interface Dress {
  skin: string;
  hair: string;
  top: string;
  legs: string;
  shoes: string;
  long?: boolean;
}

/** Joints, from the hips out: how far each one bends. Angles are radians, forward is +. */
export interface Stance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number;
  roll: number;
  hip: number;
  twist: number;
  head: [number, number];
  armL: [number, number, number];
  armR: [number, number, number];
  legL: [number, number];
  legR: [number, number];
}

export const standing = (o: Partial<Stance> = {}): Stance => ({
  x: 0, y: 0, z: 0, yaw: 0, lean: 0, roll: 0, hip: 0.78, twist: 0, head: [0, 0], armL: [0, 0.12, 0.15],
  armR: [0, 0.12, 0.15], legL: [0, 0], legR: [0, 0], ...o
});

const BONES = 11, THIGH = 0.37, SHIN = 0.37, UPPER = 0.25, FORE = 0.25;

const body = (d: Dress, seed: number, dens = 1): Dots => {
  const o = empty(), r = rng(seed);

  const at = (x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion(),
    new THREE.Vector3(...s)
  );

  const n = (k: number) => Math.round(k * dens * 1.7);
  scatter(o, lump(0.155, 0.11, 0.115, 2.6, 8), n(150), d.legs, 0, null, r);
  scatter(o, lump(0.19, 0.27, 0.12, 2.7, 10), n(620), d.top, 1, at(0, 0.24, 0), r);
  scatter(o, lump(0.185, 0.205, 0.185, 2.4, 12), n(420), d.skin, 2, at(0, 0.21, 0), r);
  scatter(o, lump(0.2, 0.15, 0.2, 2.4, 12), n(360), d.hair, 2, at(0, 0.31, -0.03), r, (_, m) => (
    m.y < -0.2 ? null : d.hair
  ));
  if (d.long) scatter(o, lump(0.18, 0.2, 0.08, 2.4, 10), n(260), d.hair, 2, at(0, 0.14, -0.14), r);

  for (const k of [3, 5]) {
    scatter(o, lump(0.052, UPPER / 2 + 0.03, 0.052, 2.6, 7), n(150), d.top, k, at(0, -UPPER / 2, 0), r);
    scatter(o, lump(0.044, FORE / 2 + 0.02, 0.044, 2.6, 7), n(130), d.top, k + 1, at(0, -FORE / 2, 0), r);
    scatter(o, lump(0.042, 0.055, 0.024, 2.4, 6), n(110), d.skin, k + 1, at(0, -FORE - 0.045, 0), r);
  }

  for (const k of [7, 9]) {
    scatter(o, lump(0.08, THIGH / 2 + 0.03, 0.08, 2.6, 7), n(190), d.legs, k, at(0, -THIGH / 2, 0), r);
    scatter(o, lump(0.062, SHIN / 2, 0.062, 2.6, 7), n(150), d.legs, k + 1, at(0, -SHIN / 2, 0), r);
    scatter(o, lump(0.055, 0.042, 0.115, 2.7, 8), n(230), d.shoes, k + 1, at(0, -SHIN - 0.01, 0.045), r);
  }

  return o;
};

export class Person {
  light: Light;
  private M = {
    a: new THREE.Matrix4(),
    b: new THREE.Matrix4(),
    c: new THREE.Matrix4(),
    q: new THREE.Quaternion(),
    e: new THREE.Euler(),
    v: new THREE.Vector3(),
    s: new THREE.Vector3(1, 1, 1)
  };

  constructor(d: Dress, private scale = 0.97, seed = 3) {
    this.light = new Light(body(d, seed), { bones: BONES, seed });
    this.set(standing());
  }

  private part(parent: THREE.Matrix4, i: number, x: number, y: number, z: number, rx: number, ry = 0, rz = 0) {
    const { M } = this, o = this.light.u.uB.value[i];
    M.a.compose(M.v.set(x, y, z), M.q.setFromEuler(M.e.set(rx, ry, rz, 'YXZ')), M.s);
    o.multiplyMatrices(parent, M.a);
    return o;
  }

  set(p: Stance) {
    const root = new THREE.Matrix4().compose(
      new THREE.Vector3(p.x, p.y, p.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.yaw, p.roll, 'YXZ')),
      new THREE.Vector3(1, 1, 1).multiplyScalar(this.scale)
    );

    const hips = this.part(root, 0, 0, p.hip, 0, 0);
    const chest = this.part(hips, 1, 0, 0.04, 0, p.lean, p.twist);
    this.part(chest, 2, 0, 0.53, 0, p.head[1] - p.lean * 0.6, p.head[0]);
    for (const [k, s, A] of [[3, 1, p.armL], [5, -1, p.armR]] as [number, number, [number, number, number]][]) {
      const u = this.part(chest, k, s * 0.205, 0.44, 0, -A[0], 0, s * A[1]);
      this.part(u, k + 1, 0, -UPPER, 0, -A[2]);
    }
    for (const [k, s, L] of [[7, 1, p.legL], [9, -1, p.legR]] as [number, number, [number, number]][]) {
      const u = this.part(hips, k, s * 0.088, -0.03, 0, -L[0]);
      this.part(u, k + 1, 0, -THIGH, 0, L[1]);
    }
  }
}

/** Legs and arms at a run (or a walk, with a smaller `k`). */
export function running(phase: number, k = 1, o: Partial<Stance> = {}): Stance {
  const s = Math.sin(phase), c = Math.cos(phase);
  return standing({
    hip: 0.76 - 0.03 * k + 0.045 * k * Math.abs(s),
    lean: 0.3 * k,
    twist: 0.22 * k * s,
    legL: [0.2 * k + 0.95 * k * s, 0.35 * k + 0.95 * k * Math.max(0, -c)],
    legR: [0.2 * k - 0.95 * k * s, 0.35 * k + 0.95 * k * Math.max(0, c)],
    armL: [-1.0 * k * s, 0.16, 0.25 + 1.25 * k],
    armR: [1.0 * k * s, 0.16, 0.25 + 1.25 * k],
    ...o
  });
}

// ---------- what stuff.ts can put in a room ----------
export interface Scene {
  g: THREE.Group;
  lights: Light[];
  /** `t` counts seconds since it was shown. */
  update: (dt: number, t: number) => void;
}

const DRESS: Dress[] = [
  { skin: '#d8a077', hair: '#3b2720', top: '#5d7391', legs: '#3a4150', shoes: '#2f2826' },
  { skin: '#74462f', hair: '#1d1718', top: '#b5684a', legs: '#4d4438', shoes: '#e8e4da' },
  { skin: '#f0cdb0', hair: '#d9b067', top: '#6f8a78', legs: '#2f3236', shoes: '#5a3a2a' },
  { skin: '#99623f', hair: '#1f1819', top: '#dba63c', legs: '#39404d', shoes: '#26201e' },
  { skin: '#ebbd9b', hair: '#a9a59d', top: '#75607e', legs: '#4b4a45', shoes: '#3b2e28' }
];

/** A way to run, measured in meters, so that somebody keeps the same speed around a corner. */
function track(corners: P2[]) {
  const curve = new THREE.CatmullRomCurve3(corners.map(c => new THREE.Vector3(c.x, 0, c.z)), false, 'centripetal');
  const long = curve.getLength();
  return {
    long,
    at(meters: number) {
      const u = clamp(meters / long), p = curve.getPointAt(u);
      const d = curve.getTangentAt(u);
      return { x: p.x, z: p.z, yaw: Math.atan2(d.x, d.z) };
    },
  };
}

/**
 * Somebody runs past and is gone. What stays is what you'd remember: a few pale pictures of him along the way, white
 * sneakers, a loose lace on the left one.
 */
export function runnerScene(way: P2[]): Scene {
  const g = new THREE.Group(), path = track(way), SPEED = 4.6, STEPS = 11.5;
  const dress = { ...DRESS[0], top: '#4a4f5c', legs: '#39404c', shoes: '#ffffff' };
  const man = new Person(dress, 1, 5);
  const echoes = [0.2, 0.4, 0.6, 0.8].map((at, i) => ({ at: at * path.long, who: new Person(dress, 1, 7 + i) }));
  for (const p of [man,
    ...echoes.map(e => e.who)]) g.add(p.light.pts);

  const lace = (() => {
    const o = empty(), turned = new THREE.Matrix4().makeRotationZ(1.2);
    scatter(o, new THREE.CylinderGeometry(0.005, 0.005, 0.17, 5), 60, '#ffffff', 0, turned, rng(3));
    const l = new Light(o);
    l.u.uMix.value = 0;
    l.u.uSize.value = 0.8;
    g.add(l.pts);
    return l;
  })();

  const stride = (meters: number) => running((meters / SPEED) * STEPS, 1, { ...path.at(meters), head: [0.05, 0.05] });

  return {
    g,
    lights: [man.light, lace,
      ...echoes.map(e => e.who.light)],
    update(_, t) {
      const far = t * SPEED, here = clamp(t * 6) * clamp((path.long - far) * 1.6);
      man.set(stride(far));
      man.light.u.uFade.value = here;
      lace.pts.position.set(0.03, -SHIN - 0.02, 0.1).applyMatrix4(man.light.u.uB.value[8]);
      lace.pts.rotation.set(0, t * 9, Math.sin(t * 25) * 0.7);
      lace.u.uFade.value = here;

      for (const e of echoes) {
        const since = (far - e.at) / SPEED;
        e.who.set(stride(e.at));
        e.who.light.u.uFade.value = since < 0.08 ? 0 : 0.36 + 0.34 * Math.exp(-since * 1.4);
      }
    },
  };
}

/** People standing around, or sitting in rows if you give them seats. */
export function crowdScene(
  seats?: { x: number; y?: number; z: number; yaw: number }[],
  sitting = false,
  wide = 4.6,
  deep = 2.0,
  seed = 5,
  dens = 0.42
): Scene {
  const r = rng(seed);
  const who: { x: number; y?: number; z: number; yaw: number }[] = seats || [];

  if (!seats)
    for (let j = 0; j < 4; j++) {
      const n = 9 + (j % 2);
      for (let i = 0; i < n; i++)
        who.push({
          x: ((i + 0.5) / n - 0.5) * wide + (r() - 0.5) * 0.2,
          z: deep / 2 - (j / 3) * deep + (r() - 0.5) * 0.16,
          yaw: (r() - 0.5) * 0.7
        });
    }

  const all = empty(), W: number[] = [];

  who.forEach((w, i) => {
    const d = DRESS[Math.floor(r() * 5)], long = r() > 0.55;

    const one = body(
      { ...d, hair: ['#3b2720', '#1f1819', '#a9713f', '#9d9a95', '#6a4530'][Math.floor(r() * 5)], long },
      seed * 31 + i,
      dens
    );

    const k = 0.9 + r() * 0.12, tmp = new Person0();

    tmp.pose(
      sitting
        ? standing({
          hip: 0.5,
          legL: [1.45, 1.42],
          legR: [1.42, 1.4],
          armL: [0.55, 0.1, 0.75],
          armR: [0.5, 0.1, 0.8],
          head: [0, 0.03]
        })
        : standing({ armL: [0.1 + r() * 0.3, 0.12, r() * 0.9], armR: [0.1 + r() * 0.3, 0.12, r() * 0.9] }),
      k
    );

    const v = new THREE.Vector3(), n = new THREE.Vector3(), ph = r();

    for (let j = 0; j < one.b.length; j++) {
      const b = tmp.m[one.b[j]];
      v.set(one.p[j * 3], one.p[j * 3 + 1], one.p[j * 3 + 2]).applyMatrix4(b);
      n.set(one.n[j * 3], one.n[j * 3 + 1], one.n[j * 3 + 2]).transformDirection(b);
      all.p.push(v.x, v.y + (w.y || 0), v.z);
      all.n.push(n.x, n.y, n.z);
      all.c.push(one.c[j * 3], one.c[j * 3 + 1], one.c[j * 3 + 2]);
      all.b.push(one.b[j] === 2 ? 1 : 0);
      W.push(w.x, w.z, w.yaw, ph);
    }
  });

  const l = new Light(all, { who: W, seed }), g = new THREE.Group();
  l.u.uSize.value = 0.85;
  g.add(l.pts);

  return {
    g,
    lights: [l],
    update() {
      // It moves in the shader
    },
  };
}

/** The joints of one person, worked out once and not on every frame. */
class Person0 {
  m: THREE.Matrix4[] = Array.from({ length: BONES }, () => new THREE.Matrix4());

  pose(p: Stance, scale: number) {
    const o: any = Object.create(Person.prototype);
    o.light = { u: { uB: { value: this.m } } };
    o.scale = scale;

    o.M = {
      a: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      e: new THREE.Euler(),
      v: new THREE.Vector3(),
      s: new THREE.Vector3(1, 1, 1)
    };

    Person.prototype.set.call(o, p);
  }
}

/** Where a car stands after the crash, and which way it was going. */
export interface Wreck extends P2 {
  yaw: number;
}

/** Two cars that don't stop in time. The first one runs into the side of the second. */
export function crashScene(first: Wreck, second: Wreck): Scene {
  const g = new THREE.Group(), r = rng(8), HIT = 0.55;

  const car = (name: string, c: string, seed: number) => {
    const o = empty(), m = new THREE.Matrix4().makeScale(CS, CS, CS);

    const paint = (p: THREE.Vector3) => {
      const y = p.y * CS, z = p.z * CS;
      if (y < 0.42) return '#5b636c';
      if (y > 0.98 && y < 1.5) return '#cfeefb';
      if (Math.abs(z) > 1.95 && y > 0.55 && y < 0.85) return z > 0 ? '#fff4cf' : '#ff5a48';
      return c;
    };

    scatter(o, modelGeo(name), 15000, c, 0, m, r, paint);
    const l = new Light(o, { burst: true, seed, from: 1.2 });
    l.u.uMix.value = 0.04;
    l.u.uSize.value = 1.5;
    g.add(l.pts);
    return l;
  };

  const cars: [Light, Wreck, number, number][] = [
    [car('c_car_sedan', '#ff6a4e', 3), first, 9, 0.1], [car('c_car_hatchback', '#4fb0f0', 4), second, 6.5, -0.22]
  ];

  // pieces of glass on the road, and smoke
  const middle = { x: (first.x + second.x) / 2, z: (first.z + second.z) / 2 };

  const glass = (() => {
    const o = empty();
    scatter(
      o, new THREE.PlaneGeometry(3.4, 2.6), 520, '#e8fbff', 0, new THREE.Matrix4().makeRotationX(-Math.PI / 2), r
    );
    const l = new Light(o, { seed: 9, from: 0.8 });
    l.u.uMix.value = 0;
    l.pts.position.set(middle.x, 0.03, middle.z);
    g.add(l.pts);
    return l;
  })();

  const smoke = (() => {
    const o = empty();
    scatter(o, new THREE.SphereGeometry(0.5, 12, 8), 900, '#cfe0ea', 0, null, r);
    const l = new Light(o, { seed: 6 });
    g.add(l.pts);
    return l;
  })();

  return {
    g,
    lights: [glass, smoke,
      ...cars.map(c => c[0])],
    update(_, t) {
      const since = Math.max(0, t - HIT), slide = 1 - Math.exp(-since * 5);

      for (const [light, end, speed, spin] of cars) {
        // it comes in at full speed, gets pushed half a meter and turns a little
        const back = t < HIT ? (HIT - t) * speed : 0, push = 0.5 * (slide - 1);
        const x = end.x - Math.sin(end.yaw) * (back - push);
        const z = end.z - Math.cos(end.yaw) * (back - push);
        light.pts.position.set(x, 0, z);
        light.pts.rotation.y = end.yaw + spin * slide;
        light.u.uHit.value = since;
      }

      glass.u.uFade.value = clamp(since * 3) * 0.9;
      smoke.pts.position.set(middle.x, 0.9 + Math.min(1.3, since * 0.3), middle.z);
      smoke.pts.scale.setScalar(0.5 + Math.min(1.9, since * 0.45));
      smoke.u.uFade.value = clamp(since * 1.2) * 0.34 * (0.75 + 0.25 * Math.sin(t * 1.3));
    },
  };
}

/** A solid thing on its way in or out: the same points it's going to be made of. */
export function thingDots(c: { p: Float32Array; c: Float32Array; n: number }, size: number): Light {
  const n = new Float32Array(c.n * 3);
  for (let i = 0; i < c.n; i++) n[i * 3 + 2] = 1;
  const l = new Light({ p: Array.from(c.p), n: Array.from(n), c: Array.from(c.c), b: new Array(c.n).fill(0) }, {
    from: clamp(size * 1.1, 0.25, 1.4)
  });
  l.u.uMix.value = 0.12;
  l.u.uSize.value = clamp(0.32 + size * 0.3, 0.36, 0.8);
  return l;
}
