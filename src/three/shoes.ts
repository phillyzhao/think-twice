/** Shoes. The origin is on the floor under the ankle, the toes point along +z. */
import * as THREE from 'three';
import { Clay, curve, TAU } from './clay';
import { mixc } from './face';
import { canvasTex } from './looks';

export type Shoe = 'sneaker' | 'dress' | 'boot' | 'flat' | 'loafer' | 'slipper';

/** Length to the toes and heel, half the width, height at the ankle and the toes, thickness of the sole, heel, how pointed. */
const KINDS: Record<Shoe, { toe: number; heel: number; w: number; top: number; low: number; sole: number; lift: number; point: number }> = {
  sneaker: { toe: 0.166, heel: 0.064, w: 0.0435, top: 0.083, low: 0.046, sole: 0.021, lift: 0, point: 0.42 },
  dress: { toe: 0.176, heel: 0.06, w: 0.039, top: 0.072, low: 0.036, sole: 0.009, lift: 0.014, point: 0.62 },
  boot: { toe: 0.17, heel: 0.066, w: 0.045, top: 0.118, low: 0.05, sole: 0.019, lift: 0.01, point: 0.45 },
  flat: { toe: 0.156, heel: 0.056, w: 0.0365, top: 0.038, low: 0.03, sole: 0.006, lift: 0.004, point: 0.6 },
  loafer: { toe: 0.164, heel: 0.06, w: 0.0405, top: 0.06, low: 0.037, sole: 0.01, lift: 0.009, point: 0.5 },
  slipper: { toe: 0.156, heel: 0.06, w: 0.044, top: 0.052, low: 0.045, sole: 0.012, lift: 0, point: 0.35 }
};

const geos = new Map<string, THREE.BufferGeometry>();

export function shoe(kind: Shoe): THREE.BufferGeometry {
  let g = geos.get(kind);
  if (g) return g;
  const k = KINDS[kind], c = new Clay(), len = k.toe + k.heel;
  const up: [number, number] = [0.125, 0.5];
  const so: [number, number] = [0.375, 0.5];
  const ac: [number, number] = [0.625, 0.5];

  const wide = (t: number) =>
    k.w *
    Math.pow(
      Math.max(
        0,
        1 - Math.pow(Math.abs(t < 0.42 ? (0.42 - t) / 0.42 : (t - 0.42) / 0.58), t < 0.42 ? 2.3 : 2.05 + (1 - k.point))
      ),
      0.5
    ) *
    (0.8 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.12)));

  const tall = curve([
    [0, k.top * 0.8], [0.06, k.top], [0.3, k.top], [0.46, k.top * 0.72 + k.low * 0.2], [0.68, k.low], [0.88, k.low * 0.9],
    [1, k.low * 0.55]
  ]);
  const bend = (t: number) => (t - 0.3) * -0.006;

  // the upper
  const R = 13, C = 12;

  c.grid(
    R + 1, C + 1, true, (r, q, o) => {
      const t0 = r / R;
      const t = 0.5 - Math.cos(t0 * Math.PI) / 2;
      const a = ((q % C) / C) * TAU, w = wide(t), s = Math.sin(a), x = Math.cos(a);
      const h = tall(t);
      const taper = s > 0 ? 1 - 0.42 * Math.pow(s, 2.2) * (h > 0.055 ? 1 : 0.55) : 1;
      o.x = Math.sign(x) * Math.pow(Math.abs(x), 0.8) * w * taper * (r === 0 || r === R ? 0.05 : 1) + bend(t);
      o.y =
        k.sole +
        k.lift * (1 - t) +
        (
          s > 0
            ? Math.pow(s, 0.75) * (h - k.sole) * (r === 0 || r === R ? 0.3 : Math.min(1, Math.sin(Math.PI * t) * 3.2))
            : s * 0.004
        );
      o.z = -k.heel + t * len;
      o.u = up[0];
      o.v = up[1];
    }, {}
  );

  // the sole, a little wider than the shoe
  c.grid(
    5, C * 2 + 1, true, (r, q, o) => {
      const a = ((q % (C * 2)) / (C * 2)) * TAU;
      const t = 0.5 - Math.cos(a) / 2, sgn = Math.sin(a) >= 0 ? 1 : -1;
      const e = [-0.004, 0.0036, 0.0036, 0.002, -1][r];
      const w = e === -1 ? 0 : wide(t) + e, back = Math.max(0, 1 - t / 0.36);
      const y = [k.sole + 0.004, k.sole + 0.002, 0.004, 0, 0][r];
      o.x = sgn * w + bend(t);
      o.z = -k.heel + t * len + (e === -1 ? 0 : e * (t - 0.5) * 2);
      o.y = y + (r < 2 ? k.lift * (1 - t) : 0) + (r >= 2 && k.lift && back <= 0 ? 0.0 : 0);
      o.u = so[0];
      o.v = so[1];
    }, { flip: false }
  );

  if (kind === 'sneaker' || kind === 'boot')
    for (let i = 0; i < 4; i++) {
      const t = 0.44 + i * 0.066, y = tall(t) + 0.001, z = -k.heel + t * len;
      const w = wide(t) * 0.42;
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 6; j++) {
        const u = j / 3 - 1;
        pts.push(new THREE.Vector3(u * w + bend(t), y - 0.006 * u * u + (k.top - y) * 0.02, z + 0.004 * u));
      }
      c.tube(pts, 5, () => [0.0036, 0.0026], () => new THREE.Vector3(0, 1, 0.3), () => ac);
    }

  if (kind === 'sneaker') {
    // The rubber cap
    c.grid(
      4, 13, false, (r, q, o) => {
        const a = Math.PI * (q / 12), t = 1 - 0.13 * (r / 3), w = wide(t);
        o.x = Math.cos(a) * w * 1.03 + bend(t);
        o.y =
          k.sole +
          0.001 +
          Math.pow(Math.sin(a), 0.75) * (tall(t) - k.sole) * Math.min(1, Math.sin(Math.PI * Math.min(0.985, t)) * 3.2) * 1.03;
        o.z = -k.heel + t * len + 0.002;
        o.u = so[0];
        o.v = so[1];
      }, { flip: true }
    );
  }

  if (kind === 'loafer' || kind === 'dress') {
    const t = 0.5, z = -k.heel + t * len, w = wide(t) * 0.86;
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 8; j++) {
      const a = Math.PI * (0.12 + 0.76 * (j / 8));
      pts.push(
        new THREE.Vector3(Math.cos(a) * w + bend(t), k.sole + Math.pow(Math.sin(a), 0.75) * (tall(t) - k.sole) + 0.0005, z)
      );
    }
    if (kind === 'loafer') c.tube(pts, 6, () => [0.008, 0.0025], p => new THREE.Vector3(p.x, 0.04, 0), () => ac);
  }

  {
    const so2: [number, number] = [0.875, 0.5], pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 4; i++) pts.push(new THREE.Vector3(0, 0.022 + i * 0.03, -0.006));
    c.tube(pts, 14, t => [0.0315 + 0.003 * t, 0.034 + 0.002 * t], () => new THREE.Vector3(0, 0, 1), () => so2);
  }

  g = c.build();
  geos.set(kind, g);
  return g;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();

export function shoeMaterial(kind: Shoe, color: string, sock = '#2c2c34', soleColor?: string) {
  const sole =
    soleColor ||
    (kind === 'sneaker' ? '#f1eee6' : kind === 'slipper' ? mixc(color, '#e8ddcb', 0.5) : mixc(color, '#120b08', 0.62));
  const accent = kind === 'sneaker' ? mixc(color, '#ffffff', 0.72) : mixc(color, '#120b08', 0.35);
  const k = kind + color + sole + sock;
  let m = mats.get(k);

  if (!m) {
    m = new THREE.MeshStandardMaterial({
      roughness: kind === 'dress' || kind === 'loafer' ? 0.42 : 0.72,
      side: THREE.DoubleSide,
      map: canvasTex('shoe' + k, 64, 16, x => [color, sole, accent, sock].forEach((c, i) => {
        x.fillStyle = c;
        x.fillRect(i * 16, 0, 16, 16);
      }))
    });
    mats.set(k, m);
  }

  return m;
}
