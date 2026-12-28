import * as THREE from 'three';
import { lerp, rng } from '../core/dom';
import { blob } from './puppet';
import { cloth, Kit, V3 } from './kit';
import { canvasTex } from './looks';
import { hangingCoat, put } from './things';

/**
 * Pieces that more than one room uses: cabinets, a fridge, coat hooks, a radiator, a shop front. All in meters, all
 * facing you.
 */
const PI = Math.PI;
export const shade = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k).getStyle();

const group = (k: Kit, p: V3, ry: number, draw: () => void) => {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  draw();
  k.g = old;
  k.add(g, p, [0, ry, 0]);
  return g;
};

/** A picture painted on a flat piece of something. */
export function print(
  k: Kit,
  key: string,
  w: number,
  h: number,
  p: V3,
  draw: (x: CanvasRenderingContext2D, W: number, H: number) => void,
  o: { ry?: number; rx?: number; lit?: number; px?: number; /** Only the ink, no paper. */ clear?: boolean } = {}
) {
  const px = o.px || 300;
  const t = canvasTex('print-' + key, Math.round(w * px), Math.round(h * px), draw);
  const m =
    o.lit
      ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(o.lit, o.lit, o.lit) })
      : new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  if (o.clear) m.transparent = true;
  const q = k.mesh(new THREE.PlaneGeometry(w, h), m, p, [o.rx || 0, o.ry || 0, 0]);
  q.castShadow = false;
  return q;
}

// ---------- kitchens ----------
export const COUNTER = 0.9;

/** Base cabinets with doors, drawers, a worktop and tiles behind it. `gaps` are left open for a sink or a stove. */
export function counter(
  k: Kit,
  x0: number,
  x1: number,
  back: number,
  c: string,
  top: string,
  o: { gaps?: [number, number][]; tiles?: string; tall?: number; deep?: number } = {}
) {
  const deep = o.deep ?? 0.6, z = back + deep / 2, tall = o.tall ?? COUNTER;
  const knob = k.metal('#b99a5a', 0.35), runs: [number, number][] = [];
  let x = x0;
  for (const [a, b] of (o.gaps || []).slice().sort((p, q) => p[0] - q[0])) {
    if (a > x + 0.05) runs.push([x, a]);
    x = b;
  }
  if (x1 > x + 0.05) runs.push([x, x1]);

  for (const [a, b] of runs) {
    const w = b - a, n = Math.max(1, Math.round(w / 0.5)), q = w / n;
    k.box(w, tall - 0.14, deep - 0.05, shade(c, 0.86), [(a + b) / 2, 0.1 + (tall - 0.14) / 2, z - 0.02]);
    k.box(w, 0.1, deep - 0.12, '#3a332d', [(a + b) / 2, 0.05, z - 0.03]);

    for (let i = 0; i < n; i++) {
      const cx = a + q * (i + 0.5);
      k.box(q - 0.025, 0.15, 0.02, c, [cx, tall - 0.13, z + deep / 2 - 0.035], [0, 0, 0], 1);
      k.box(q - 0.025, tall - 0.36, 0.02, c, [cx, 0.115 + (tall - 0.36) / 2, z + deep / 2 - 0.035], [0, 0, 0], 1);
      k.box(
        q - 0.11, tall - 0.46, 0.008, shade(c, 0.93), [cx, 0.115 + (tall - 0.36) / 2, z + deep / 2 - 0.024], [0, 0, 0],
        1
      );
      k.box(0.09, 0.012, 0.018, knob, [cx, tall - 0.13, z + deep / 2 - 0.014]);
      k.box(0.012, 0.09, 0.018, knob, [cx + (i % 2 ? -1 : 1) * (q / 2 - 0.055), tall - 0.34, z + deep / 2 - 0.014]);
    }

    k.box(w + 0.02, 0.04, deep + 0.03, top, [(a + b) / 2, tall - 0.02, z + 0.005], [0, 0, 0], 0);
  }

  if (o.tiles) {
    const m = k.tex(k.tiles(o.tiles, shade(o.tiles, 0.94), 10), (x1 - x0) / 0.9, 0.55, 0.3);
    k.box(x1 - x0, 0.46, 0.012, m, [(x0 + x1) / 2, tall + 0.23, back + 0.008]);
  }
}

/** Cabinets on the wall, at a height somebody can reach. */
export function cabinets(k: Kit, x0: number, x1: number, back: number, c: string, y = 1.46, h = 0.72) {
  const w = x1 - x0;
  const n = Math.max(1, Math.round(w / 0.45));
  const q = w / n, knob = k.metal('#b99a5a', 0.35);
  k.box(w, h, 0.32, shade(c, 0.86), [(x0 + x1) / 2, y + h / 2, back + 0.17]);

  for (let i = 0; i < n; i++) {
    const cx = x0 + q * (i + 0.5);
    k.box(q - 0.02, h - 0.025, 0.02, c, [cx, y + h / 2, back + 0.335], [0, 0, 0], 1);
    k.box(q - 0.12, h - 0.13, 0.008, shade(c, 0.93), [cx, y + h / 2, back + 0.347], [0, 0, 0], 1);
    k.box(0.012, 0.09, 0.018, knob, [cx + (i % 2 ? -1 : 1) * (q / 2 - 0.05), y + 0.12, back + 0.355]);
  }

  k.box(w + 0.03, 0.03, 0.35, shade(c, 0.95), [(x0 + x1) / 2, y + h + 0.012, back + 0.175]);
}

export function sink(k: Kit, x: number, back: number, c: string, top: string, w = 0.72) {
  const z = back + 0.3, s = k.metal('#b9bfc2', 0.3);
  k.box(w, COUNTER - 0.3, 0.55, shade(c, 0.86), [x, 0.1 + (COUNTER - 0.3) / 2, z - 0.02]);
  k.box(w, 0.1, 0.48, '#3a332d', [x, 0.05, z - 0.03]);

  for (const q of [-1, 1]) {
    k.box(
      w / 2 - 0.02, COUNTER - 0.24, 0.02, c, [x + q * w * 0.25, 0.115 + (COUNTER - 0.24) / 2, z + 0.265], [0, 0, 0], 1
    );
    k.box(0.012, 0.09, 0.018, k.metal('#b99a5a', 0.35), [x + q * 0.05, 0.62, z + 0.285]);
  }

  k.box(w + 0.02, 0.04, 0.1, top, [x, COUNTER - 0.02, z + 0.265]);
  k.box(w + 0.02, 0.04, 0.09, top, [x, COUNTER - 0.02, z - 0.255]);
  for (const q of [-1, 1]) k.box(0.075, 0.04, 0.44, top, [x + q * (w / 2 - 0.028), COUNTER - 0.02, z]);
  k.box(w - 0.14, 0.012, 0.42, s, [x, COUNTER - 0.2, z]);
  for (const q of [-1, 1]) {
    k.box(0.012, 0.2, 0.42, s, [x + q * (w / 2 - 0.066), COUNTER - 0.1, z]);
    k.box(w - 0.14, 0.2, 0.012, s, [x, COUNTER - 0.1, z + q * 0.212]);
  }
  k.cyl(0.02, 0.024, 0.05, s, [x, COUNTER + 0.02, back + 0.075]);

  k.mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        [[0, 0, 0], [0, 0.2, 0], [0, 0.29, 0.05], [0, 0.28, 0.14], [0, 0.22, 0.165]].map(q => new THREE.Vector3(
          ...(q as V3)
        ))
      ),
      18, 0.011, 8
    ),
    s,
    [x, COUNTER + 0.02, back + 0.075]
  );

  for (const q of [-1, 1]) {
    k.cyl(0.013, 0.013, 0.035, s, [x + q * 0.09, COUNTER + 0.018, back + 0.075]);
    k.box(0.045, 0.01, 0.012, s, [x + q * 0.09, COUNTER + 0.04, back + 0.085], [0, q * 0.4, 0]);
  }
}

export function stove(k: Kit, x: number, back: number, hood = true, w = 0.66) {
  const z = back + 0.31, c = '#d9dcda', dk = '#2b2d31';
  const s = k.metal('#b9bfc2', 0.3);
  k.box(w, COUNTER - 0.04, 0.6, c, [x, (COUNTER - 0.04) / 2 + 0.02, z], [0, 0, 0], 0);
  k.box(w - 0.08, 0.36, 0.014, dk, [x, 0.42, z + 0.305], [0, 0, 0], 1);
  k.box(w - 0.2, 0.22, 0.004, k.glows(new THREE.MeshBasicMaterial({ color: '#5a3018' }), 1.1, 0.55), [
    x, 0.42, z + 0.314
  ]);
  k.cyl(0.011, 0.011, w - 0.12, s, [x, 0.635, z + 0.34], [0, 0, PI / 2], 10);
  k.box(w, 0.09, 0.02, dk, [x, 0.8, z + 0.3]);
  for (let i = 0; i < 4; i++)
    k.cyl(0.018, 0.018, 0.022, s, [x - w * 0.33 + i * w * 0.22, 0.8, z + 0.32], [PI / 2, 0, 0], 14);
  k.box(w, 0.02, 0.6, dk, [x, COUNTER - 0.008, z], [0, 0, 0], 0);

  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      k.mesh(
        new THREE.TorusGeometry(0.075, 0.009, 8, 22),
        '#15161a',
        [x + a * w * 0.24, COUNTER + 0.012, z + b * 0.14],
        [PI / 2, 0, 0]
      );
      k.box(0.17, 0.01, 0.01, '#15161a', [x + a * w * 0.24, COUNTER + 0.014, z + b * 0.14]);
      k.box(0.01, 0.01, 0.17, '#15161a', [x + a * w * 0.24, COUNTER + 0.014, z + b * 0.14]);
    }

  k.box(w, 0.13, 0.03, c, [x, COUNTER + 0.06, back + 0.02], [0, 0, 0], 1);
  k.box(0.12, 0.05, 0.004, k.emit('#7fe0b0', 0.8), [x, COUNTER + 0.065, back + 0.037]);

  // A towel over the handle
  k.box(0.16, 0.3, 0.012, '#c9574a', [x - 0.12, 0.5, z + 0.358], [0, 0, 0], 1);
  k.box(0.16, 0.022, 0.014, '#f1ead8', [x - 0.12, 0.4, z + 0.36]);

  if (hood) {
    const t = new THREE.CylinderGeometry(0.17, 0.44, 0.24, 4, 1);
    t.rotateY(PI / 4);
    k.mesh(t, s, [x, 1.72, back + 0.24], [0, 0, 0], [w / 0.62, 1, 0.72]);
    k.box(w, 0.05, 0.46, s, [x, 1.585, back + 0.24]);
    k.box(0.22, 0.9, 0.2, s, [x, 2.26, back + 0.12]);
  }
}

export function fridge(k: Kit, x: number, back: number, c = '#c9574a', family = true) {
  const w = 0.78, h = 1.82, z = back + 0.36, s = k.metal('#d5dadc', 0.25);
  k.box(w, h, 0.66, c, [x, h / 2 + 0.02, z - 0.02], [0, 0, 0], 1);
  k.box(w * 0.985, 0.012, 0.02, shade(c, 0.5), [x, h * 0.66, z + 0.318]);
  for (const [y, l] of [[h * 0.78, 0.26], [h * 0.46, 0.4]])
    k.box(0.022, l, 0.035, s, [x + w * 0.38, y, z + 0.335], [0, 0, 0], 1);
  const r = rng(k.r() * 999);

  if (family) {
    kidDrawing(k, x - 0.14, 1.42, z + 0.324, 0.2, 0.16, 1 + Math.floor(r() * 3));
    kidDrawing(k, x + 0.08, 0.98, z + 0.324, 0.17, 0.2, 4 + Math.floor(r() * 3));

    print(k, 'calendar', 0.2, 0.26, [x - 0.18, 0.92, z + 0.323], (g, W, H) => {
      g.fillStyle = '#fbfaf4';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#4f7f92';
      g.fillRect(0, 0, W, H * 0.22);
      g.fillStyle = '#8b929a';
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 7; i++)
          g.fillRect(6 + i * (W - 12) / 7, H * 0.29 + j * H * 0.135, (W - 12) / 7 - 2, H * 0.11);
      g.fillStyle = '#c9483a';
      g.beginPath();
      g.arc(W * 0.65, H * 0.62, 5, 0, 7);
      g.fill();
    });

    for (let i = 0; i < 6; i++)
      k.ball(0.013, 0.013, 0.007, ['#f0c04c', '#4b7f8a', '#5d8a56', '#f4efe2'][i % 4], [
        x - 0.24 + r() * 0.46, 0.8 + r() * 0.8, z + 0.327
      ]);
  } else {
    print(k, 'fridgenote', 0.16, 0.12, [x - 0.1, 1.4, z + 0.323], (g, W, H) => {
      g.fillStyle = '#f7e27a';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#3a3d42';
      g.font = '700 9px Atkinson';
      g.fillText('Whose yogurt', 4, 14);
      g.fillText('is this??', 4, 26);
    });
    k.ball(0.012, 0.012, 0.006, '#c9483a', [x - 0.1, 1.455, z + 0.328]);
  }
}

/** What a seven-year-old thinks a house, a dog or a family looks like. */
export function kidDrawing(k: Kit, x: number, y: number, z: number, w = 0.22, h = 0.17, n = 1, ry = 0) {
  return print(
    k, 'kid' + (n % 6), w, h, [x, y, z], (g, W, H) => {
      const r = rng(n * 13 + 1);

      const line = (c: string, p: number[][], fill = false) => {
        g.strokeStyle = g.fillStyle = c;
        g.lineWidth = 2.4;
        g.lineCap = 'round';
        g.beginPath();
        p.forEach((q, i) => (i ? g.lineTo(q[0] * W + r() * 1.6, q[1] * H + r() * 1.6) : g.moveTo(q[0] * W, q[1] * H)));
        fill ? g.fill() : g.stroke();
      };

      g.fillStyle = '#fdfbf4';
      g.fillRect(0, 0, W, H);
      line('#6fb36a', [[0, 0.88], [0.3, 0.86], [0.7, 0.9], [1, 0.87]]);
      g.fillStyle = '#f0c04c';
      g.beginPath();
      g.arc(W * 0.86, H * 0.16, 6, 0, 7);
      g.fill();

      if (n % 3 === 1) {
        line('#c9483a', [[0.2, 0.85], [0.2, 0.5], [0.55, 0.5], [0.55, 0.85]]);
        line('#8a5a3c', [[0.14, 0.52], [0.375, 0.24], [0.61, 0.52], [0.14, 0.52]]);
        line('#4f7f92', [[0.33, 0.85], [0.33, 0.65], [0.43, 0.65], [0.43, 0.85]]);
      }

      const man = (cx: number, s: number, c: string) => {
        g.strokeStyle = '#3a221b';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx * W, H * (0.8 - s * 0.5), H * s * 0.13, 0, 7);
        g.stroke();
        line(c, [[cx, 0.8 - s * 0.36], [cx, 0.8 - s * 0.1]]);
        line(c, [[cx - s * 0.1, 0.8 - s * 0.26], [cx + s * 0.1, 0.8 - s * 0.26]]);
        line(c, [[cx, 0.8 - s * 0.1], [cx - s * 0.07, 0.86]]);
        line(c, [[cx, 0.8 - s * 0.1], [cx + s * 0.07, 0.86]]);
      };

      if (n % 3 === 1) {
        man(0.74, 0.62, '#8a6fc0');
      } else if (n % 3 === 2) {
        man(0.2, 1, '#4f7f92');
        man(0.42, 0.9, '#c9483a');
        man(0.62, 0.7, '#6fb36a');
        man(0.8, 0.5, '#e2a63a');
      } else {
        line('#a5703f', [[0.25, 0.6], [0.65, 0.6], [0.65, 0.84], [0.6, 0.62], [0.3, 0.62], [0.28, 0.84]]);
        g.beginPath();
        g.arc(W * 0.72, H * 0.5, 8, 0, 7);
        g.fillStyle = '#a5703f';
        g.fill();
        line('#a5703f', [[0.25, 0.6], [0.16, 0.42]]);
      }
    }, { ry }
  );
}

// ---------- in bed ----------
/**
 * A throw blanket over the back of something, with two stripes and a fringe. `over` is what it lies on, seen from the
 * side: [z, height] from the lower edge in front, over the top, and down behind.
 */
export function throwOver(k: Kit, x0: number, x1: number, over: [number, number][], c: string, stripe: string) {
  const path = new THREE.CatmullRomCurve3(over.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
  const up = new THREE.Vector3(1, 0, 0), across = 26;

  const at = (u: number, v: number) => {
    const p = path.getPointAt(v), out = path.getTangentAt(v).cross(up).negate();
    // it lies flat on top and falls into folds toward the edge
    const loose = Math.max(0, 1 - v * 2.4);
    const fold = 0.012 + 0.011 * loose * Math.sin(u * 21 + v * 3) + 0.004 * Math.sin(u * 9 + v * 11);
    const slack = 0.02 * Math.sin(v * 5 + 0.6);
    return p.addScaledVector(out, fold).setX(x0 + (x1 - x0) * u * (1 - 0.05 * loose) + slack);
  };

  for (const [from, to, color] of [
    [0, 0.05, c], [0.05, 0.085, stripe], [0.085, 0.12, c], [0.12, 0.155, stripe], [0.155, 1, c]
  ] as [number, number, string][]) {
    const along = Math.max(2, Math.round((to - from) * 44));
    const pts: number[] = [], index: number[] = [], uv: number[] = [];

    for (let j = 0; j <= along; j++)
      for (let i = 0; i <= across; i++) {
        const v = from + ((to - from) * j) / along;
        pts.push(...at(i / across, v).toArray());
        uv.push((i / across) * 2.4, v * 6);
        if (i && j) {
          const a = (j - 1) * (across + 1) + i - 1, b = a + across + 1;
          index.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = cloth(color, 0.97, 0.12).clone();
    m.side = THREE.DoubleSide;
    k.mesh(g, m);
  }

  for (let i = 0; i <= 20; i++) {
    const p = at(i / 20, 0);
    k.cyl(
      0.0035, 0.0045, 0.045, stripe, [p.x, p.y - 0.02, p.z + 0.004],
      [0.1 * Math.sin(i * 2.1), 0, 0.12 * Math.sin(i * 3.7)], 5
    );
  }
}

/** A blanket with somebody under it: flat on the bed at the sides, up over the body, and turned down at the chest. */
export function quilt(q: number, color: string): THREE.Group {
  const at = (k: [number, number][], v: number) => {
    for (let i = 1; i < k.length; i++)
      if (v <= k[i][0]) {
        const t = (v - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
        return lerp(k[i - 1][1], k[i][1], t * t * (3 - 2 * t));
      }
    return k[k.length - 1][1];
  };

  const TOP: [number, number][] = [
    [0, 0.3], [0.22, 0.29], [0.36, 0.265], [0.52, 0.2], [0.7, 0.165], [0.8, 0.17], [0.885, 0.215], [0.945, 0.17],
    [1, 0]
  ];
  const WIDE: [number, number][] = [[0, 0.37], [0.3, 0.36], [0.52, 0.3], [0.72, 0.26], [0.89, 0.25], [1, 0.2]];
  const z0 = -0.36 * q, z1 = 0.99 * q, W = 0.372 * q;
  const H = (x: number, v: number) =>
    at(TOP, v) * q * Math.pow(1 - Math.pow(Math.min(1, Math.abs(x) / (at(WIDE, v) * q)), 2.5), 1.1);
  const G = new THREE.Group();
  const g = new THREE.PlaneGeometry(2 * W, 1, 34, 52);
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), v = 0.5 - P.getY(i), h = H(x, v);
    P.setXYZ(i, x, h + 0.012 + 0.0055 * Math.sin(x * 27 + v * 11) * Math.sin(v * 23 + x * 6), lerp(z0, z1, v));
  }
  g.computeVertexNormals();

  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = o.receiveShadow = true;
    G.add(o);
  };

  const m = cloth(color, 0.9);
  (m as THREE.Material).side = THREE.DoubleSide;
  add(g, m);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i++) {
    const x = lerp(-W, W, i / 26);
    pts.push(new THREE.Vector3(x, H(x, 0) + 0.016, z0 + 0.012));
  }
  const hem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.026 * q + 0.004, 10);
  hem.scale(1, 1, 1);
  add(hem, cloth('#' + new THREE.Color(color).lerp(new THREE.Color('#fff6ea'), 0.5).getHexString(), 0.9));
  return G;
}

// ---------- on the wall and by the door ----------
export function lightSwitch(k: Kit, x: number, z: number, y = 1.15) {
  k.box(0.08, 0.12, 0.012, '#f4f1e8', [x, y, z + 0.006], [0, 0, 0], 1);
  k.box(0.03, 0.05, 0.012, '#e6e2d6', [x, y, z + 0.014], [0.12, 0, 0], 1);
}

export function outlet(k: Kit, x: number, z: number, y = 0.32) {
  k.box(0.075, 0.115, 0.01, '#f4f1e8', [x, y, z + 0.005], [0, 0, 0], 1);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) k.box(0.006, 0.018, 0.004, '#3a3d42', [x + q * 0.011, y + s * 0.026, z + 0.011]);
}

export function radiator(k: Kit, x: number, z: number, w = 0.8, ry = 0, h = 0.58) {
  group(k, [x, 0, z], ry, () => {
    const n = Math.round(w / 0.085);
    for (let i = 0; i < n; i++)
      k.mesh(blob(0.036, h / 2, 0.055, 3.4, 7), '#e9e5da', [-w / 2 + (i + 0.5) * (w / n), 0.09 + h / 2, 0]);
    k.cyl(0.012, 0.012, 0.1, '#c9c4b8', [-w / 2 - 0.02, 0.05, 0]);
  });
}

/** A board with hooks, and coats that look like coats. */
export function coatHooks(k: Kit, x: number, y: number, z: number, coats: (string | null)[], step = 0.31) {
  const w = coats.length * step + 0.12, m = k.metal('#8d7a4a', 0.35);
  k.box(w, 0.1, 0.028, '#6b4a34', [x, y, z + 0.014], [0, 0, 0], 1);
  coats.forEach((c, i) => {
    const X = x - ((coats.length - 1) / 2) * step + i * step;
    k.box(0.018, 0.06, 0.02, m, [X, y - 0.012, z + 0.036], [0, 0, 0], 1);
    k.cyl(0.006, 0.006, 0.055, m, [X, y - 0.03, z + 0.06], [PI / 2 - 0.35, 0, 0], 8);
    k.ball(0.01, 0.01, 0.01, m, [X, y - 0.02, z + 0.088]);
    if (c)
      group(k, [X, y - 0.05 - 0.9 * (0.8 + (i % 2) * 0.12), z + 0.085], (i % 2 ? 1 : -1) * 0.05, () => hangingCoat(
        k, c, 0.9 * (0.8 + (i % 2) * 0.12), 0.66
      ));
  });
}

export function doormat(k: Kit, x: number, z: number, c = '#6f5a44', w = 0.72, d = 0.42) {
  k.box(w, 0.016, d, c, [x, 0.008, z], [0, 0, 0], 1);
  k.box(w - 0.08, 0.004, d - 0.08, shade(c, 1.25), [x, 0.017, z]);
}

export function noticeBoard(k: Kit, x: number, y: number, z: number, w = 1.1, h = 0.72, seed = 3) {
  const r = rng(seed);
  k.box(w, h, 0.03, '#8a6a4a', [x, y, z + 0.015]);
  k.box(w - 0.06, h - 0.06, 0.01, '#c9a06a', [x, y, z + 0.028]);

  for (let i = 0; i < 9; i++) {
    const pw = 0.13 + r() * 0.08, ph = 0.14 + r() * 0.08;
    const X = x - w / 2 + 0.14 + ((i % 5) / 4) * (w - 0.28) + (r() - 0.5) * 0.04;
    const Y = y + (i < 5 ? 0.15 : -0.16) + (r() - 0.5) * 0.06;

    k.box(
      pw,
      ph,
      0.003,
      ['#f4efe2', '#f7e27a', '#cfe0e6', '#f0c0b0', '#d9e6c8'][Math.floor(r() * 5)],
      [X, Y, z + 0.035 + i * 0.0006],
      [0, 0, (r() - 0.5) * 0.16]
    );

    for (let j = 0; j < 3; j++)
      k.box(pw * 0.6, 0.006, 0.002, '#8b929a', [X, Y + ph * 0.2 - j * 0.026, z + 0.0375 + i * 0.0006]);
    k.ball(0.009, 0.009, 0.007, ['#c9483a', '#3f7f86', '#e2a63a'][i % 3], [X, Y + ph * 0.42, z + 0.041]);
  }
}

export function sconce(k: Kit, x: number, y: number, z: number, c = '#ffcf94', bright = 1) {
  const b = k.metal('#b9975a', 0.35);
  k.cyl(0.045, 0.045, 0.02, b, [x, y, z + 0.01], [PI / 2, 0, 0], 20);
  k.cyl(0.008, 0.008, 0.08, b, [x, y, z + 0.05], [PI / 2, 0, 0], 8);

  const m = new THREE.MeshStandardMaterial({
    color: '#f0ddbd',
    side: THREE.DoubleSide,
    roughness: 0.9,
    emissive: new THREE.Color(c)
  });

  k.glows(m, 0.85);
  k.mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.15, 22, 1, true), m, [x, y + 0.06, z + 0.1]).castShadow = false;
  k.lamps.push({ p: [x, y + 0.12, z + 0.24], c, i: 1.7 * bright, d: 3.4 });
}

export function trashBin(k: Kit, x: number, z: number, c = '#6d7478', h = 0.42) {
  k.cyl(0.15, 0.12, h, c, [x, h / 2, z], [0, 0, 0], 22);
  k.cyl(0.138, 0.138, 0.01, '#2b2d31', [x, h - 0.012, z]);
  k.mesh(blob(0.05, 0.04, 0.045, 2.2, 6), '#f1ede2', [x + 0.03, h, z], [0.4, 0.3, 0]);
}

export function basket(k: Kit, x: number, z: number, full: string[], r = 0.2, h = 0.26) {
  k.cyl(r, r * 0.86, h, '#c29a62', [x, h / 2, z], [0, 0, 0], 24);
  for (let i = 0; i < 4; i++)
    k.mesh(new THREE.TorusGeometry(r * (0.9 + i * 0.033), 0.011, 6, 26), '#a57f4c', [x, 0.03 + i * h * 0.3, z], [
      PI / 2, 0, 0
    ]);
  full.forEach((c, i) => k.mesh(
    blob(r * 0.52, 0.055, r * 0.42, 2.4, 9),
    c,
    [x + Math.sin(i * 2.2) * r * 0.36, h + 0.01 + (i % 2) * 0.03, z + Math.cos(i * 2.2) * r * 0.36],
    [0.2 * Math.sin(i), i, 0.15]
  ));
}

/** Round table on one leg. */
export function roundTable(k: Kit, x: number, z: number, r: number, h: number, c: string, leg = '#4a3a30') {
  k.cyl(r, r - 0.012, 0.035, c, [x, h - 0.018, z], [0, 0, 0], 44);
  k.cyl(r - 0.05, r - 0.06, 0.03, shade(c, 0.8), [x, h - 0.05, z], [0, 0, 0], 36);
  k.cyl(0.045, 0.06, h - 0.08, leg, [x, (h - 0.06) / 2, z], [0, 0, 0], 16);
  k.mesh(blob(r * 0.5, 0.025, r * 0.5, 2.3, 10), leg, [x, 0.028, z]);
}

export function squareTable(
  k: Kit,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  c: string,
  legs = shade(c, 0.8)
) {
  k.box(w, 0.04, d, c, [x, h - 0.02, z], [0, 0, 0], 1);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      k.box(
        0.055, h - 0.04, 0.055, legs, [x + a * (w / 2 - 0.06), (h - 0.04) / 2, z + b * (d / 2 - 0.06)], [0, 0, 0], 1
      );
  k.box(w - 0.14, 0.07, 0.02, legs, [x, h - 0.075, z + d / 2 - 0.06]);
}

// ---------- outside ----------
/** A street lamp that lights the ground under it. `side` is where the arm points. */
export function streetLamp(k: Kit, x: number, z: number, h = 3.6, side = 1, c = '#ffcf94', bright = 1) {
  const m = '#3d4448';
  k.cyl(0.1, 0.13, 0.24, m, [x, 0.12, z], [0, 0, 0], 14);
  k.cyl(0.035, 0.055, h, m, [x, h / 2, z], [0, 0, 0], 12);
  k.box(0.62, 0.05, 0.05, m, [x + side * 0.3, h, z], [0, 0, side * 0.08], 1);
  k.mesh(blob(0.17, 0.05, 0.085, 2.8, 8), m, [x + side * 0.6, h + 0.03, z]);
  const g = k.glows(new THREE.MeshBasicMaterial({ color: '#ffe3b4' }), 1.7, 0.75);
  k.mesh(blob(0.13, 0.022, 0.06, 2.6, 7), g, [x + side * 0.6, h - 0.012, z]).castShadow = false;
  k.lamps.push({ p: [x + side * 0.6, h - 0.35, z + 0.25], c, i: 13 * bright, d: 9 });
}

export interface Shop {
  name: string;
  x: number;
  w: number;
  paint: string;
  awning?: [string, string];
  sign?: string;
  ink?: string;
  door?: 'l' | 'r';
  glow?: string;
  goods?: 'books' | 'food' | 'phones' | 'pills' | 'none';
  cross?: boolean;
  slide?: boolean;
}

/**
 * One shop in a row of them: brick above, a lit window you can look into, a door that opens. The wall stands at `z`,
 * facing you.
 */
export function shopFront(k: Kit, s: Shop, z: number, main = false) {
  const H = 4.6, G = 2.75, dw = s.slide ? 1.25 : 0.95;
  const dx = s.door === 'l' ? s.x - s.w / 2 + dw / 2 + 0.28 : s.x + s.w / 2 - dw / 2 - 0.28;
  const wl = s.door === 'l' ? dx + dw / 2 + 0.2 : s.x - s.w / 2 + 0.28;
  const wr = s.door === 'l' ? s.x + s.w / 2 - 0.28 : dx - dw / 2 - 0.2;
  const ww = wr - wl, wx = (wl + wr) / 2, wall = cloth(s.paint, 0.92, 0.06);
  const trim = shade(s.paint, 0.66);
  const brick = k.tex(bricks(shade(s.paint, 1.0)), s.w / 1.6, (H - G) / 1.6, 0.92);
  const l = s.x - s.w / 2, r = s.x + s.w / 2, T = 0.18;
  const mid = (a: number, b: number) => (a + b) / 2;
  k.box(s.w, H - G, T, brick, [s.x, (H + G) / 2, z - T / 2]);
  k.box(s.w, G - 2.35, T, wall, [s.x, (G + 2.35) / 2, z - T / 2]);
  const post = (a: number, b: number) => {
    if (b - a > 0.02) k.box(b - a, 2.35, T, wall, [mid(a, b), 1.175, z - T / 2]);
  };
  const D: [number, number] = [dx - dw / 2, dx + dw / 2];
  const W: [number, number] = [wl, wr];
  const order = s.door === 'l' ? [D, W] : [W, D];
  post(l, order[0][0]);
  post(order[0][1], order[1][0]);
  post(order[1][1], r);
  k.box(ww, 0.55, T, wall, [wx, 0.275, z - T / 2]);
  k.box(ww + 0.08, 0.06, 0.26, trim, [wx, 0.57, z - 0.04]);

  for (let i = 0; i < Math.max(1, Math.round(s.w / 1.7)); i++) {
    const n = Math.max(1, Math.round(s.w / 1.7));
    const X = l + ((i + 0.5) / n) * s.w, on = k.r() > 0.4;
    k.box(0.86, 1.16, 0.05, trim, [X, 3.62, z + 0.005]);
    k.box(0.74, 1.04, 0.05, k.farWindow(on), [X, 3.62, z + 0.012]);
    k.box(0.03, 1.04, 0.06, trim, [X, 3.62, z + 0.012]);
  }

  // What you see inside
  const glow = s.glow || '#ffe6bd', back = z - 1.5;
  const inside = new THREE.MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.95, emissive: new THREE.Color(glow) });
  k.glows(inside, 0.42, 0.14);
  const g0 = new THREE.Group(), old = k.g;
  g0.userData.beyond = true;
  k.add(g0, [0, 0, 0]);
  k.g = g0;
  k.box(s.w - 0.1, 2.6, 0.04, inside, [s.x, 1.3, back]);
  for (const e of [l + 0.03, r - 0.03]) k.box(0.05, 2.6, 1.4, inside, [e, 1.3, z - 0.85]);
  k.box(s.w, 0.04, 1.6, inside, [s.x, 2.52, z - 0.85]);
  k.box(s.w, 0.04, 1.6, '#8a7a66', [s.x, -0.02, z - 0.85]);
  const cs =
    s.goods === 'pills'
      ? ['#f4f2ea', '#8fc0c8', '#e9e2d0', '#6fa9a0', '#d98a7a']
      : ['#c9563f', '#e2b04a', '#4f7f92', '#6f9a6a', '#f0e8d6', '#7a5a8a'];

  if (s.goods !== 'none')
    for (let j = 0; j < 4; j++) {
      const y = 0.66 + j * 0.42;
      k.box(ww, 0.025, 0.24, '#c9bfa8', [wx, y, back + 0.16]);
      let q = wl + 0.05;

      while (q < wr - 0.16) {
        const w1 = 0.06 + k.r() * 0.1, h1 = 0.13 + k.r() * 0.19;
        k.box(w1, h1, 0.14, cs[Math.floor(k.r() * cs.length)], [q + w1 / 2, y + 0.014 + h1 / 2, back + 0.16]);
        q += w1 + 0.012 + (k.r() > 0.86 ? 0.12 : 0);
      }
    }

  k.g = old;

  const glass = new THREE.MeshPhysicalMaterial({
    color: '#cfe6ee',
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    clearcoat: 1
  });

  const pane = k.box(ww, 1.75, 0.02, glass, [wx, 1.47, z - 0.05]);
  pane.castShadow = false;
  pane.userData.scan = true;
  for (let i = 1; i < Math.round(ww / 1.1); i++)
    k.box(0.04, 1.75, 0.06, trim, [wl + (i * ww) / Math.round(ww / 1.1), 1.47, z - 0.05]);
  k.sign(
    s.name, s.x, 2.56, z + 0.05, Math.min(s.w - 0.3, 0.5 + s.name.length * 0.2), 0.32, s.sign || trim,
    s.ink || '#f6ecd6', k.night
  );

  if (s.awning) {
    const n = Math.round(s.w / 0.3);
    for (let i = 0; i < n; i++) {
      const X = l + ((i + 0.5) / n) * s.w, c = s.awning[i % 2];
      k.box(s.w / n, 0.02, 0.8, c, [X, 2.2, z + 0.38], [0.42, 0, 0]);
      k.box(s.w / n, 0.14, 0.015, c, [X, 1.99, z + 0.75], [0, 0, 0], 1);
    }
  }

  if (s.cross) {
    const m = k.glows(new THREE.MeshBasicMaterial({ color: '#3fd07a' }), 1.5, 0.95);
    const cz = z + 0.42;
    k.box(0.05, 0.05, 0.4, '#4a4d52', [r - 0.5, 2.95, z + 0.2]);
    k.box(0.52, 0.18, 0.1, m, [r - 0.5, 2.95, cz]);
    k.box(0.18, 0.52, 0.1, m, [r - 0.5, 2.95, cz]);
  }

  k.lamps.push({ p: [wx, 1.6, z + 0.55], c: glow, i: 4.2, d: 4.6 });

  const d = k.door(dx, dw, 2.12, z - T / 2, s.slide ? '#8f979b' : trim, trim, {
    look: s.slide ? 'sliding' : 'glass',
    behind: 'dark',
    hinge: 'r'
  });

  k.box(dw + 0.16, 0.24, T, wall, [dx, 2.29, z - T / 2]);
  if (!main) k.doors.pop();
  return { door: d, dx, wx };
}

export function bricks(c: string) {
  return canvasTex('bricks' + c, 256, 256, (x, w, h) => {
    const r = rng(6);
    x.fillStyle = shade(c, 0.72);
    x.fillRect(0, 0, w, h);

    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 8; i++) {
        const q = 0.84 + r() * 0.26;
        x.fillStyle = shade(c, q);
        x.fillRect(i * 34 + (j % 2) * 17 + 1.5, j * 16 + 1.5, 31, 13);
      }
  });
}

/** A leafy tree with more than one green in it. */
export function leafy(k: Kit, x: number, z: number, s = 1, c = '#5f8a4c', y = 0) {
  const r = k.r, t = cloth('#6d4c36', 0.95, 0.12);
  k.cyl(0.07 * s, 0.13 * s, 1.5 * s, t, [x, y + 0.75 * s, z], [0, 0, 0], 12);
  for (const q of [-1, 1])
    k.cyl(0.03 * s, 0.05 * s, 0.75 * s, t, [x + q * 0.2 * s, y + 1.6 * s, z], [0, 0, q * -0.6], 8);
  const cs = [c, shade(c, 1.18), shade(c, 0.86), new THREE.Color(c).lerp(new THREE.Color('#a9b04a'), 0.25).getStyle()];
  const leaf = blob(1, 0.86, 1, 2.05, 9, (q, d) => q.multiplyScalar(
    1 + 0.05 * Math.sin(d.x * 9 + d.y * 7) + 0.04 * Math.sin(d.z * 11)
  ));

  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, q = i < 6 ? 0.52 : 0.2, R = (0.44 + r() * 0.16) * s;
    k.mesh(
      leaf, cloth(cs[i % 4], 0.95, 0.14),
      [x + Math.sin(a) * q * s, y + (1.75 + (i % 3) * 0.26 + (i > 5 ? 0.35 : 0)) * s, z + Math.cos(a) * q * s],
      [0, i, 0], R
    );
  }
}

export function hedge(k: Kit, x0: number, x1: number, z: number, h = 0.9, c = '#4f7a48') {
  const g = blob(0.36, h / 2, 0.3, 3, 10, (q, d) => q.multiplyScalar(
    1 + 0.05 * Math.sin(d.x * 8 + d.y * 9) + 0.03 * Math.sin(d.z * 13)
  ));
  for (let x = x0, i = 0; x <= x1; x += 0.56, i++)
    k.mesh(g, cloth(i % 2 ? c : shade(c, 1.12), 0.96, 0.15), [x, h / 2 - 0.03, z + (i % 2) * 0.05], [0, i, 0]);
}

export { group, put };
