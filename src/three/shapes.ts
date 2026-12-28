import * as THREE from 'three';
import { rng } from '../core/dom';
import { cloth, Kit, V3 } from './kit';
import { canvasTex } from './looks';
import { blob } from './puppet';
import type { Live } from './things';

/** The shapes, surfaces and small models that the things in things-*.ts are put together from. */
export const PI = Math.PI;
export const v2 = (x: number, y: number) => new THREE.Vector2(x, y);
export const v3 = (p: V3) => new THREE.Vector3(...p);
export const RED = '#b5483a', TEAL = '#3f7480', MUSTARD = '#dba63c', GREEN = '#5f8a58';
export const CREAM = '#efe6d4', INK = '#24262c', WOOD = '#8a5a3c', TAN = '#c79a68';
export const STEEL = '#aeb4b8', PAPER = '#f4efe3';

// ---------- a few more shapes ----------
export const lathe = (
  k: Kit,
  pts: [number, number][],
  c: THREE.Material | string,
  p: V3 = [0, 0, 0],
  r: V3 = [0, 0, 0],
  seg = 26
) => k.mesh(new THREE.LatheGeometry(pts.map(q => v2(q[0], q[1])), seg),
  c, p, r);

export const tube = (k: Kit, pts: V3[], r: number, c: THREE.Material | string, closed = false, seg = 24) => k.mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3), closed), seg, r, 8, closed),
  c
);

export const rod = (k: Kit, a: V3, b: V3, r: number, c: THREE.Material | string, seg = 10) => {
  const A = v3(a), B = v3(b), d = B.clone().sub(A);
  const o = k.mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), c, [
    (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2
  ]);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
};

export const ringOf = (
  k: Kit,
  R: number,
  r: number,
  c: THREE.Material | string,
  p: V3,
  rot: V3 = [0, 0, 0],
  arc = PI * 2
) => k.mesh(new THREE.TorusGeometry(R, r, 10, 34, arc), c, p, rot);

/** A blanket over something big, all the way to the floor. You can tell there's something under it. */
export function drape(k: Kit, on: THREE.Object3D, c = '#6f8794', hang?: number) {
  // how big the thing under it is, seen from that thing's own front
  on.updateMatrixWorld(true);
  const back = on.matrixWorld.clone().invert();
  const size = new THREE.Vector3(), middle = new THREE.Vector3();
  const own = new THREE.Box3(), part = new THREE.Box3();

  on.traverse((o: any) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    own.union(part.copy(o.geometry.boundingBox).applyMatrix4(back.clone().multiply(o.matrixWorld)));
  });

  own.getCenter(middle);
  own.getSize(size);
  const wide = size.x + 0.05, deep = size.z + 0.05, high = size.y + 0.025;
  const reach = hang ?? high * 0.97;
  const across = 64, along = 48, at: number[] = [], index: number[] = [];

  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) {
      const u = (i / across - 0.5) * (wide + reach * 2);
      const v = (j / along - 0.5) * (deep + reach * 2);
      const overX = Math.max(0, Math.abs(u) - wide / 2);
      const overZ = Math.max(0, Math.abs(v) - deep / 2);
      const hang = Math.hypot(overX, overZ);
      const down = Math.min(hang, high - 0.008);
      const lying = hang - down;
      const dx = hang ? (overX / hang) * Math.sign(u) : 0;
      const dz = hang ? (overZ / hang) * Math.sign(v) : 0;
      const folds = Math.sin(u * 17 + 1) * Math.abs(dz) + Math.sin(v * 19) * Math.abs(dx);
      const out = hang ? 0.012 + down * (0.07 + 0.075 * folds) + lying * 0.8 : 0;

      at.push(
        middle.x + Math.max(-wide / 2, Math.min(wide / 2, u)) + dx * out,
        high - down + (hang ? 0 : 0.008 * Math.sin(u * 9) * Math.sin(v * 13)),
        middle.z + Math.max(-deep / 2, Math.min(deep / 2, v)) + dz * out
      );

      if (i && j) {
        const a = (j - 1) * (across + 1) + i - 1, b = a + across + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at.filter((_, i) => i % 3 !== 1).map(q => q * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = cloth(c, 0.95, 0.1).clone();
  m.side = THREE.DoubleSide;
  return k.mesh(g, m);
}

/** A flat band that lies on something round: a seat belt, a sash. It faces away from the line from the floor up. */
export function ribbon(k: Kit, pts: V3[], wide: number, c: THREE.Material | string, seg = 40) {
  const curve = new THREE.CatmullRomCurve3(pts.map(v3));
  const at: number[] = [], index: number[] = [];

  for (let i = 0; i <= seg; i++) {
    const p = curve.getPointAt(i / seg);
    const along = curve.getTangentAt(i / seg);
    const out = new THREE.Vector3(p.x, 0, p.z).normalize();
    const across = along.cross(out).normalize().multiplyScalar(wide / 2);
    at.push(p.x - across.x, p.y - across.y, p.z - across.z, p.x + across.x, p.y + across.y, p.z + across.z);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap((_, i) => (i % 3 ? [] : [0, 0])), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return k.mesh(g, c);
}

export const slab = (
  k: Kit,
  draw: (s: THREE.Shape) => void,
  depth: number,
  c: THREE.Material | string,
  p: V3 = [0, 0, 0],
  r: V3 = [0, 0, 0],
  bevel = 0.006
) => {
  const s = new THREE.Shape();
  draw(s);
  return k.mesh(
    new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 18
    }),
    c, p, r
  );
};

export const clear = (c: string, opacity = 0.32) => new THREE.MeshPhysicalMaterial({
  color: c,
  transparent: true,
  opacity,
  roughness: 0.08,
  clearcoat: 0.6
});

export const shiny = (c: string, rough = 0.32) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });

export const picture = (
  key: string,
  w: number,
  h: number,
  draw: (x: CanvasRenderingContext2D, w: number, h: number) => void,
  lit = 0
) => {
  const t = canvasTex('thing-' + key, w, h, draw);
  return lit
      ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(lit, lit, lit) })
      : new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
};

export const sheet = (k: Kit, w: number, h: number, m: THREE.Material, p: V3, r: V3 = [-PI / 2, 0, 0]) => {
  const o = k.mesh(new THREE.PlaneGeometry(w, h, 6, 8), m, p, r);
  m.side = THREE.DoubleSide;
  return o;
};

export const curl = (o: THREE.Mesh, f: (x: number, y: number) => number) => {
  const P = o.geometry.getAttribute('position');
  for (let i = 0; i < P.count; i++) P.setZ(i, f(P.getX(i), P.getY(i)));
  o.geometry.computeVertexNormals();
  return o;
};

/** Lines of writing. */
export const scribble = (
  x: CanvasRenderingContext2D,
  l: number,
  t: number,
  w: number,
  n: number,
  gap: number,
  c = '#4a4f58',
  seed = 3
) => {
  const r = rng(seed);
  x.strokeStyle = c;
  x.lineCap = 'round';

  for (let i = 0; i < n; i++) {
    let q = l;
    const end = l + w * (i === n - 1 ? 0.45 : 0.82 + r() * 0.18);
    while (q < end) {
      const a = 6 + r() * 15;
      x.beginPath();
      x.moveTo(q, t + i * gap);
      x.lineTo(Math.min(end, q + a), t + i * gap + r() * 1.5 - 0.7);
      x.stroke();
      q += a + 5;
    }
  }
};

/** A small flame that never sits still. */
export function flame(k: Kit, p: V3, s = 1): Live {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc25e').multiplyScalar(1.5) });
  const o = k.mesh(blob(0.011, 0.026, 0.011, 2, 5), m, [p[0], p[1] + 0.024 * s, p[2]], [0, 0, 0], s);
  o.castShadow = o.receiveShadow = false;
  o.userData.live = true;

  const core = k.mesh(
    blob(0.005, 0.012, 0.005, 2, 4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d0').multiplyScalar(1.7) }),
    [p[0], p[1] + 0.014 * s, p[2] + 0.008 * s], [0, 0, 0], s
  );

  core.castShadow = false;
  core.userData.live = true;
  const n = p[0] * 91 + p[2] * 57;

  return (_, t) => {
    const f = Math.sin(t * 11 + n) * 0.5 + Math.sin(t * 17.3 + n * 2) * 0.3;
    o.scale.set(s * (1 - f * 0.1), s * (1 + f * 0.16), s);
    o.rotation.z = f * 0.12;
  };
}

export const many = (...f: Live[]): Live => (dt, t) => f.forEach(g => g(dt, t));

export function mug(k: Kit, c: string, p: V3 = [0, 0, 0], full = '#4a2c1c') {
  lathe(
    k, [[0, 0], [0.036, 0], [0.041, 0.01], [0.043, 0.09], [0.04, 0.094], [0.037, 0.088], [0.035, 0.074]],
    shiny(c, 0.4), p
  );
  k.cyl(0.0355, 0.0355, 0.004, shiny(full, 0.25), [p[0], p[1] + 0.074, p[2]]);
  ringOf(k, 0.026, 0.0065, shiny(c, 0.4), [p[0] + 0.047, p[1] + 0.048, p[2]], [0, 0, -PI / 2], PI * 1.05).rotation.z =
    -PI / 2;
}

export function bottle(k: Kit, m: THREE.Material | string, p: V3, h = 0.24, label?: string, r = 0.033) {
  lathe(
    k,
    [
      [0, 0], [r * 0.92, 0], [r, 0.008], [r, h * 0.58], [r * 0.72, h * 0.72], [r * 0.4, h * 0.82],
      [r * 0.38, h * 0.97], [r * 0.46, h * 0.975], [r * 0.44, h], [0, h]
    ],
    m, p, [0, 0, 0], 20
  );
  if (label) k.cyl(r * 1.02, r * 1.02, h * 0.26, label, [p[0], p[1] + h * 0.33, p[2]], [0, 0, 0], 22);
}

export function plateOf(k: Kit, p: V3, r = 0.13, c = '#f1ece1') {
  lathe(
    k, [[0, 0.004], [r * 0.6, 0], [r * 0.68, 0.004], [r, 0.02], [r * 0.985, 0.025], [r * 0.66, 0.011], [0, 0.01]],
    shiny(c, 0.35), p, [0, 0, 0], 34
  );
}

export function cardboard(k: Kit, w: number, h: number, d: number, p: V3, ry = 0, open = false, word = '') {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  const c = '#b98a5a', dk = '#a57a4d';
  k.box(w, h, d, c, [0, h / 2, 0]);
  k.box(0.055, 0.004, d + 0.004, '#d9c79a', [0, h + 0.001, 0]);
  k.box(0.055, h * 0.3, 0.004, '#d9c79a', [0, h * 0.85, d / 2 + 0.001]);

  if (open) {
    for (const s of [-1, 1]) {
      k.box(w * 0.98, 0.006, d * 0.46, dk, [0, h + 0.05, s * d * 0.68], [s * -0.42, 0, 0]);
      k.box(w * 0.4, 0.006, d * 0.96, dk, [s * w * 0.66, h + 0.03, 0], [0, 0, s * -0.36]);
    }
    k.box(w * 0.92, 0.004, d * 0.92, '#6e4f30', [0, h + 0.002, 0]);
  }

  if (word) {
    const m = picture('box' + word, 256, 96, (x, W, H) => {
      x.fillStyle = c;
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#3a2c22';
      x.font = '700 46px Atkinson, sans-serif';
      x.textAlign = 'center';
      x.fillText(word, W / 2, 62);
    });

    const o = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, w * 0.225), m);
    o.position.set(-w * 0.02, h * 0.42, d / 2 + 0.003);
    g.add(o);
  }

  k.g = old;
  k.add(g, p, [0, ry, 0]);
}

export const shoe = (k: Kit, x: number, z: number, c: string, ry = 0, sole = '#f1eee6') => {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  k.mesh(blob(0.045, 0.014, 0.13, 2.8, 8), sole, [0, 0.014, 0]);
  k.mesh(blob(0.043, 0.045, 0.125, 2.6, 10, (q, d) => {
    if (d.z > 0.1) q.y *= 1 - 0.45 * Math.min(1, (d.z - 0.1) * 1.4);
    if (d.z < 0) q.y *= 1.35;
  }), c, [0, 0.05, 0]);
  k.mesh(blob(0.028, 0.012, 0.035, 2.4, 6), INK, [0, 0.1, -0.055]);
  for (let i = 0; i < 3; i++) k.box(0.05, 0.006, 0.007, sole, [0, 0.088 - i * 0.011, 0.005 + i * 0.026], [0.3, 0, 0]);
  k.g = old;
  k.add(g, [x, 0, z], [0, ry, 0]);
};

/** Fur, ears and a tail. Dogs and cats are the same kit with different numbers. */
export function animal(k: Kit, c: string, belly: string, cat: boolean): Live {
  const s = cat ? 0.62 : 1;
  const fur = (x: string) => cloth(x, 0.95, 0.1);
  const M = fur(c), B = fur(belly), body = new THREE.Group(), old = k.g;
  k.g.add(body);
  k.g = body;
  body.scale.setScalar(s);

  // Sitting, front legs straight
  k.mesh(blob(0.15, 0.24, 0.17, 2.3, 12, (q, d) => {
    q.z -= 0.05 * d.y;
    q.x *= 1 - 0.22 * Math.max(0, d.y);
  }), M, [0, 0.27, -0.06], [0.28, 0, 0]);
  k.mesh(blob(0.09, 0.15, 0.05, 2.2, 8), B, [0, 0.29, 0.08], [0.24, 0, 0]);

  for (const q of [-1, 1]) {
    k.mesh(blob(0.07, 0.1, 0.13, 2.3, 8), M, [q * 0.13, 0.1, -0.02]);
    k.mesh(blob(0.042, 0.03, 0.08, 2.3, 7), B, [q * 0.14, 0.03, 0.12]);
    k.mesh(blob(0.036, 0.16, 0.038, 2.4, 8), M, [q * 0.065, 0.17, 0.1]);
    k.mesh(blob(0.042, 0.028, 0.055, 2.3, 7), B, [q * 0.065, 0.028, 0.125]);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.55, 0.07);
  body.add(head);
  k.g = head;
  const eye = shiny('#17120f', 0.15);

  if (cat) {
    k.mesh(blob(0.135, 0.12, 0.115, 2.4, 12), M, [0, 0.03, 0]);
    k.mesh(blob(0.055, 0.038, 0.035, 2.2, 7), B, [0, -0.02, 0.105]);

    for (const q of [-1, 1]) {
      k.mesh(new THREE.ConeGeometry(0.05, 0.1, 12), M, [q * 0.082, 0.155, -0.01], [0, 0, q * -0.24], [1, 1, 0.5]);
      k.mesh(blob(0.017, 0.022, 0.012, 2, 6), eye, [q * 0.052, 0.045, 0.107]);
      for (const w of [-1, 1])
        rod(k, [q * 0.04, -0.018, 0.12], [q * 0.15, -0.012 + w * 0.018, 0.1], 0.0014, '#f2ece2', 5);
    }

    k.mesh(blob(0.012, 0.008, 0.008, 2, 5), '#d98a8a', [0, 0.002, 0.137]);
  } else {
    k.mesh(blob(0.125, 0.12, 0.125, 2.4, 12), M, [0, 0.03, 0]);
    k.mesh(blob(0.062, 0.052, 0.085, 2.4, 9), B, [0, -0.012, 0.13]);
    k.mesh(blob(0.026, 0.02, 0.016, 2.1, 6), eye, [0, 0.022, 0.212]);
    k.mesh(blob(0.022, 0.006, 0.03, 2, 5), '#c9696b', [0, -0.05, 0.165], [0.3, 0, 0]);

    for (const q of [-1, 1]) {
      k.mesh(
        blob(0.035, 0.095, 0.02, 2.3, 8),
        fur(new THREE.Color(c).multiplyScalar(0.7).getStyle()),
        [q * 0.128, 0.035, 0.0],
        [0.1, 0, q * 0.24]
      );
      k.mesh(blob(0.015, 0.018, 0.01, 2, 6), eye, [q * 0.05, 0.062, 0.118]);
    }
  }

  k.g = body;
  ringOf(k, 0.088, 0.013, cat ? TEAL : RED, [0, 0.45, 0.045], [PI / 2 - 0.25, 0, 0]);
  k.ball(0.016, 0.016, 0.008, k.metal('#d8b04c'), [0, 0.425, 0.142]);
  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.2);
  body.add(tail);
  k.g = tail;
  if (cat) {
    tube(k, [[0, 0, 0.04], [0.1, -0.05, 0.02], [0.21, -0.04, 0.06], [0.27, 0.05, 0.08], [0.25, 0.14, 0.07]], 0.024, M);
    k.ball(0.026, 0.028, 0.026, B, [0.25, 0.145, 0.07]);
  } else for (let i = 0; i < 6; i++) k.ball(0.03 - i * 0.003, 0.036, 0.036, M, [0, i * 0.035, -i * 0.034]);
  k.g = old;
  head.userData.live = tail.userData.live = true;
  return (_, t) => {
    tail.rotation.y = cat ? Math.sin(t * 1.3) * 0.3 : Math.sin(t * 8) * 0.5 * (0.6 + 0.4 * Math.sin(t * 0.7));
    head.rotation.set(Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.43) * 0.35, cat ? 0 : Math.sin(t * 0.31) * 0.12);
  };
}

/** A coat with sleeves, a collar and buttons, hanging from the back of its neck at the top. */
export function hangingCoat(k: Kit, c: string, len = 0.92, wide = 1) {
  const m = cloth(c, 0.92, 0.1);
  const dk = cloth(new THREE.Color(c).multiplyScalar(0.72).getStyle(), 0.92);

  const fold = (q: THREE.Vector3, d: THREE.Vector3) => {
    const low = Math.max(0, -d.y * 0.5 + 0.5);
    q.x *= 0.72 + 0.34 * low;
    q.z += 0.012 * low * Math.sin(d.x * 9 + 1) + 0.008 * low * Math.sin(d.x * 17);
    q.z *= 0.7 + 0.5 * low;
  };

  k.mesh(blob(0.215 * wide, len / 2, 0.062, 3.2, 18, fold), m, [0, len / 2, 0]);

  for (const s of [-1, 1]) {
    k.mesh(blob(0.052, len * 0.33, 0.048, 2.6, 10, (q, d) => {
      q.x += s * 0.03 * d.y * -1;
      q.z += 0.012 * Math.sin(d.y * 5);
    }), m, [s * 0.195 * wide, len * 0.6, 0.012], [0.04, 0, s * 0.09]);
    k.mesh(blob(0.05, 0.022, 0.046, 2.8, 7), dk, [s * 0.225 * wide, len * 0.3, 0.02], [0, 0, s * 0.09]);
    k.mesh(blob(0.045, 0.1, 0.012, 2.6, 7), dk, [s * 0.048, len * 0.86, 0.054], [0.1, 0, s * 0.42]);
    k.box(0.1, 0.012, 0.01, dk, [s * 0.11 * wide, len * 0.36, 0.066], [0, 0, s * -0.1]);
  }

  k.box(0.006, len * 0.66, 0.006, dk, [0, len * 0.4, 0.064]);
  for (let i = 0; i < 4; i++) k.ball(0.009, 0.009, 0.005, INK, [0.022, len * (0.68 - i * 0.14), 0.068]);
  ringOf(k, 0.05, 0.02, dk, [0, len * 0.965, -0.012], [PI / 2 - 0.35, 0, 0]).scale.set(1.1, 0.8, 1);
}

/** A teddy bear. */
export function bear(k: Kit, c = '#a9744a', s = 1) {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  const m = cloth(c, 0.98, 0.12), l = cloth('#dcb98d', 0.98, 0.1);
  k.mesh(blob(0.115, 0.13, 0.1, 2.2, 10), m, [0, 0.13, 0]);
  k.mesh(blob(0.07, 0.085, 0.03, 2.2, 8), l, [0, 0.125, 0.082]);
  k.mesh(blob(0.105, 0.095, 0.092, 2.2, 10), m, [0, 0.31, 0.01]);
  k.mesh(blob(0.045, 0.035, 0.035, 2.1, 7), l, [0, 0.287, 0.09]);
  k.mesh(blob(0.014, 0.01, 0.01, 2, 5), INK, [0, 0.302, 0.124]);

  for (const q of [-1, 1]) {
    k.ball(0.036, 0.036, 0.02, m, [q * 0.082, 0.39, 0]);
    k.ball(0.02, 0.02, 0.012, l, [q * 0.082, 0.388, 0.014]);
    k.mesh(blob(0.036, 0.075, 0.038, 2.3, 7), m, [q * 0.125, 0.165, 0.035], [-0.5, 0, q * 0.55]);
    k.mesh(blob(0.045, 0.045, 0.085, 2.3, 7), m, [q * 0.07, 0.045, 0.09], [0, q * 0.3, 0]);
    k.ball(0.028, 0.03, 0.01, l, [q * 0.093, 0.048, 0.172]);
    k.ball(0.01, 0.012, 0.008, shiny('#17120f', 0.2), [q * 0.038, 0.325, 0.096]);
  }

  k.box(0.09, 0.022, 0.02, RED, [0, 0.222, 0.09], [0, 0, 0], 1);
  k.g = old;
  k.add(g, [0, 0, 0], [0, 0, 0], s);
}

export function gift(k: Kit, w: number, h: number, c: string, r: string, p: V3, ry = 0) {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  k.box(w, h, w, c, [0, h / 2, 0]);
  k.box(w + 0.014, h * 0.2, w + 0.014, c, [0, h * 0.92, 0]);
  k.box(w * 0.16, h + 0.02, w + 0.018, r, [0, h / 2 + 0.004, 0]);
  k.box(w + 0.018, h + 0.02, w * 0.16, r, [0, h / 2 + 0.004, 0]);

  for (const s of [-1, 1]) {
    const o = ringOf(k, w * 0.15, w * 0.045, r, [s * w * 0.14, h * 1.06 + w * 0.06, 0], [0, 0.35 * s, 0]);
    o.scale.set(1.15, 0.72, 0.7);
    k.box(w * 0.1, w * 0.012, w * 0.3, r, [s * w * 0.14, h * 1.035, w * 0.17], [0.1, s * 0.5, 0]);
  }

  k.ball(w * 0.06, w * 0.05, w * 0.05, r, [0, h * 1.05 + w * 0.05, 0]);
  k.g = old;
  k.add(g, p, [0, ry, 0]);
}
