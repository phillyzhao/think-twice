import * as THREE from 'three';
import { rng } from '../core/dom';
import { mix, OUT } from './looks';
import { reveal } from './assemble';

/**
 * What you can see in the distance: through a window, or behind the fence. A few flat layers at different depths,
 * painted in meters, so they shift against each other when the camera moves.
 */
export type Vista = 'city' | 'houses' | 'trees' | 'lot' | 'none';
type Ctx = CanvasRenderingContext2D;

interface Air {
  haze: string;
  near: string;
  dark: boolean;
  k: (depth: number) => string;
  lit: () => string;
  r: () => number;
}

const NEAR: Record<string, string> = {
  morning: '#7f8d86',
  day: '#61777c',
  golden: '#7a5a48',
  dusk: '#3a3150',
  evening: '#141a31',
  night: '#080d1c'
};

const DARK = new Set(['dusk', 'evening', 'night']);
export const isDark = (time: string) => DARK.has(time);

function air(time: string, wx: string, seed: number): Air {
  const wet = wx !== 'clear';
  const gray = isDark(time) && time !== 'dusk' ? '#232b39' : '#9aa6aa';
  const r = rng(seed);
  const haze = mix((OUT[time] || OUT.day).sky[2], gray, wet ? 0.6 : 0);
  const near = mix(NEAR[time] || NEAR.day, gray, wet ? 0.35 : 0);

  return {
    haze,
    near,
    dark: isDark(time),
    k: d => mix(haze, near, wx === 'fog' ? d * 0.45 : d),
    lit: () => (r() > 0.25 ? '#ffd48c' : r() > 0.5 ? '#ffe9c4' : '#b9d6f0'),
    r
  };
}

// ---------- textures, a handful at a time ----------
const kept = new Map<string, THREE.CanvasTexture>(), KEEP = 14;

function painted(key: string, w: number, h: number, draw: (x: Ctx) => void): THREE.CanvasTexture {
  let t = kept.get(key);

  if (t) {
    kept.delete(key);
    kept.set(key, t);
    return t;
  }

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  kept.set(key, t);

  for (const [k, old] of kept) {
    if (kept.size <= KEEP) break;
    kept.delete(k);
    old.dispose();
  }

  return t;
}

/** From here on, x is meters from the left and y is meters above the ground. */
const meters = (x: Ctx, h: number, ppm: number, ground: number) => x.setTransform(ppm, 0, 0, -ppm, 0, h - ground * ppm);

const box = (x: Ctx, c: string, l: number, b: number, w: number, h: number) => {
  x.fillStyle = c;
  x.fillRect(l, b, w, h);
};

const disc = (x: Ctx, c: string, cx: number, cy: number, r: number, ry = r) => {
  x.fillStyle = c;
  x.beginPath();
  x.ellipse(cx, cy, r, ry, 0, 0, 7);
  x.fill();
};

function glow(x: Ctx, cx: number, cy: number, r: number, c: string, a: number) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  const q = new THREE.Color(c);
  const s = q.getStyle(THREE.SRGBColorSpace).replace('rgb', 'rgba');
  g.addColorStop(0, s.replace(')', `,${a})`));
  g.addColorStop(1, s.replace(')', ',0)'));
  x.fillStyle = g;
  x.fillRect(cx - r, cy - r, r * 2, r * 2);
}

// ---------- what stands out there ----------
function tower(x: Ctx, A: Air, l: number, w: number, h: number, depth: number, pane: number) {
  const wall = A.k(depth), { r } = A;
  box(x, wall, l, -2, w, h + 2);
  box(x, A.k(Math.min(1, depth + 0.08)), l, h - 0.35, w, 0.35);
  if (r() > 0.55) box(x, wall, l + w * (0.2 + r() * 0.4), h, w * 0.22, 0.9 + r() * 1.3);
  if (r() > 0.7) box(x, wall, l + w * 0.7, h, 0.12, 2.6);
  const stepX = pane * 1.75, stepY = pane * 2.3;
  const blind = A.dark ? mix(wall, '#000000', 0.35) : mix(wall, '#2c3c48', 0.32);

  for (let y = 1.1; y < h - pane * 1.6; y += stepY)
    for (let q = l + pane * 0.6; q < l + w - pane * 1.2; q += stepX) {
      const on = A.dark && r() < 0.34;
      if (on) {
        x.globalAlpha = 0.55 + r() * 0.45;
        box(x, A.lit(), q, y, pane, pane * 1.45);
        x.globalAlpha = 1;
      } else box(x, blind, q, y, pane, pane * 1.45);
    }
}

function tree(x: Ctx, c: string, cx: number, h: number, r: () => number) {
  box(x, c, cx - h * 0.025, 0, h * 0.05, h * 0.55);
  for (let i = 0; i < 9; i++) disc(x, c, cx + (r() - 0.5) * h * 0.5, h * (0.5 + r() * 0.36), h * (0.13 + r() * 0.09));
}

function bush(x: Ctx, c: string, from: number, to: number, h: number, r: () => number) {
  box(x, c, from, -2, to - from, 2 + h * 0.4);
  for (let q = from; q < to; q += h * 0.5) disc(x, c, q, h * 0.35 + r() * h * 0.2, h * (0.35 + r() * 0.3));
}

const SIDING = ['#c9b79a', '#9fb0a6', '#b98f77', '#8fa0b4', '#d8cfb8'];

function house(x: Ctx, A: Air, l: number, w: number, depth: number, i: number) {
  const { r } = A;
  const wall = mix(A.k(depth), SIDING[i % SIDING.length], A.dark ? 0.1 : 0.42);
  const roof = mix(A.k(Math.min(1, depth + 0.15)), '#4a3a38', A.dark ? 0.1 : 0.4);
  const h = 2.9 + r() * 0.5, two = r() > 0.45 ? 2.6 : 0;
  box(x, wall, l, -2, w, h + two + 2);
  x.fillStyle = roof;
  x.beginPath();
  x.moveTo(l - 0.5, h + two);
  x.lineTo(l + w / 2, h + two + 2.1 + r() * 0.5);
  x.lineTo(l + w + 0.5, h + two);
  x.fill();
  box(x, roof, l + w * 0.68, h + two + 0.4, 0.55, 1.7);
  const trim = mix(wall, '#ffffff', A.dark ? 0.08 : 0.5);

  for (let f = 0; f <= (two ? 1 : 0); f++)
    for (const q of [0.14, 0.62]) {
      const on = A.dark && r() > 0.42, X = l + w * q, Y = 0.95 + f * 2.6;
      box(x, trim, X - 0.08, Y - 0.08, w * 0.2 + 0.16, 1.41);
      box(x, on ? A.lit() : mix(wall, '#1c2a36', A.dark ? 0.7 : 0.5), X, Y, w * 0.2, 1.25);
      box(x, trim, X + w * 0.1 - 0.03, Y, 0.06, 1.25);
      if (on) glow(x, X + w * 0.1, Y + 0.6, 2.4, '#ffcf8a', 0.22);
    }

  box(x, mix(wall, '#5a2f28', 0.6), l + w * 0.42, 0, 0.95, 2.05);
  if (A.dark) {
    disc(x, '#fff0cf', l + w * 0.42 + 1.25, 1.9, 0.1);
    glow(x, l + w * 0.42 + 1.25, 1.9, 1.7, '#ffd08a', 0.4);
  }
}

function pole(x: Ctx, A: Air, cx: number, h: number) {
  const c = A.k(0.95);
  box(x, c, cx, -2, 0.12, h + 2);
  box(x, c, cx - 1.1, h, 1.2, 0.1);
  if (A.dark) {
    disc(x, '#fff3da', cx - 1, h - 0.05, 0.16, 0.09);
    glow(x, cx - 1, h - 0.1, 3, '#ffd9a0', 0.4);
  }
}

type Layer = 'far' | 'near';

const PAINT: Record<Exclude<Vista, 'none'>, (x: Ctx, A: Air, w: number, layer: Layer) => void> = {
  city(x, A, w, layer) {
    const { r } = A;
    if (layer === 'far') {
      for (let q = -2; q < w;) {
        const b = 2.6 + r() * 4.5;
        tower(x, A, q, b, 6 + r() * 11, 0.22 + r() * 0.2, 0.42);
        q += b + r() * 0.8;
      }
      return;
    }
    for (let q = -3; q < w;) {
      const b = 7 + r() * 5;
      tower(x, A, q, b, 5.5 + r() * 5, 0.66 + r() * 0.24, 0.95);
      q += b + 1.2 + r() * 3.4;
    }
  },
  houses(x, A, w, layer) {
    const { r } = A;

    if (layer === 'far') {
      bush(x, A.k(0.3), 0, w, 3.6, r);
      for (let q = 1; q < w; q += 9 + r() * 5) house(x, A, q, 6.5, 0.42, Math.floor(q));
      for (let q = 0; q < w; q += 4 + r() * 5)
        tree(x, mix(A.k(0.4), '#6b8a5c', A.dark ? 0.05 : 0.45), q, 5 + r() * 3, r);
      return;
    }

    let i = 0;
    for (let q = 1.5; q < w; q += 12.5 + r() * 2.5) {
      house(x, A, q, 7.6, 0.74, i++);
      tree(x, mix(A.k(0.7), '#5d7d48', A.dark ? 0.08 : 0.6), q + 9.9, 3.9 + r() * 1.3, r);
    }
    bush(x, mix(A.k(0.8), '#547544', A.dark ? 0.06 : 0.6), 0, w, 0.62, r);
  },
  trees(x, A, w, layer) {
    const { r } = A;

    if (layer === 'far') {
      x.fillStyle = mix(A.k(0.16), '#8fa58a', A.dark ? 0.05 : 0.45);
      x.beginPath();
      x.moveTo(0, -2);
      for (let q = 0; q <= w; q += 1) x.lineTo(q, 3.6 + 1.7 * Math.sin(q * 0.13) + 0.9 * Math.sin(q * 0.31 + 1));
      x.lineTo(w, -2);
      x.fill();
      bush(x, mix(A.k(0.3), '#7d9a72', A.dark ? 0.05 : 0.5), 0, w, 2.6, r);
      return;
    }

    for (let q = 0; q < w; q += 1.7 + r() * 2.2)
      tree(
        x, mix(A.k(0.5 + r() * 0.16), ['#5f8050', '#6d8c52', '#557848'][Math.floor(r() * 3)], A.dark ? 0.07 : 0.62), q,
        3.4 + r() * 2.6, r
      );

    bush(x, mix(A.k(0.62), '#557848', A.dark ? 0.05 : 0.62), 0, w, 1.3, r);
  },
  lot(x, A, w, layer) {
    const { r } = A;

    if (layer === 'far') {
      bush(x, A.k(0.3), 0, w, 3, r);
      for (let q = 2; q < w; q += 15 + r() * 6) tower(x, A, q, 9 + r() * 4, 5 + r() * 5, 0.34, 0.6);
      return;
    }

    for (let q = 1; q < w; q += 19 + r() * 5) {
      const c = A.k(0.7);
      box(x, c, q, -2, 12, 6);
      box(x, A.k(0.85), q - 0.2, 3.6, 12.4, 0.7);

      for (let i = 0; i < 6; i++)
        box(
          x, A.dark ? (r() > 0.4 ? A.lit() : mix(c, '#000000', 0.4)) : mix(c, '#22333f', 0.45), q + 0.6 + i * 1.9, 0.7,
          1.4, 1.9
        );
    }

    for (let q = 4; q < w; q += 9) pole(x, A, q, 6.2);
  },
};

/** Sky, from the horizon up: clouds by day, stars and a moon at night. */
function sky(time: string, wx: string) {
  return painted(`sky|${time}|${wx}`, 1024, 512, x => {
    const M = OUT[time] || OUT.day, wet = wx !== 'clear', dark = isDark(time);
    const gray = (c: string) => mix(c, dark && time !== 'dusk' ? '#2a3240' : '#93a0a6', wet ? 0.55 : 0);
    const r = rng(9);
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, gray(M.sky[0]));
    g.addColorStop(0.55, gray(M.sky[1]));
    g.addColorStop(1, gray(M.sky[2]));
    x.fillStyle = g;
    x.fillRect(0, 0, 1024, 512);

    if (!wet && (time === 'night' || time === 'evening')) {
      for (let i = 0; i < 150; i++) {
        x.globalAlpha = 0.25 + r() * 0.65;
        box(x, '#eaf2ff', r() * 1024, r() * 380, 1.4, 1.4);
      }
      x.globalAlpha = 1;
      disc(x, '#f4f1e2', 640, 150, 17);
      disc(x, gray(mix(M.sky[0], M.sky[1], 0.35)), 632, 145, 14);
    }

    if (!dark || time === 'dusk' || wet) {
      x.filter = 'blur(7px)';

      for (let i = 0; i < 9; i++) {
        const cx = r() * 1024, cy = 60 + r() * 300, s = 26 + r() * 40;
        x.globalAlpha = wet ? 0.3 : 0.5;
        for (let j = 0; j < 6; j++)
          disc(
            x, wet ? mix(gray(M.sky[1]), dark ? '#10151f' : '#dfe6e8', 0.5) : mix(M.sky[2], '#ffffff', 0.55),
            cx + (j - 2.5) * s * 0.7, cy + (r() - 0.5) * s * 0.4, s, s * 0.42
          );
      }

      x.filter = 'none';
      x.globalAlpha = 1;
    }
  });
}

function layer(
  kind: Exclude<Vista, 'none'>,
  which: Layer,
  time: string,
  wx: string,
  w: number,
  h: number,
  ppm: number,
  ground: number,
  seed: number
) {
  return painted([kind, which, time, wx, w, seed].join('|'), Math.round(w * ppm), Math.round(h * ppm), x => {
    meters(x, h * ppm, ppm, ground);
    PAINT[kind](x, air(time, wx, seed), w, which);
  });
}

const flat = (t: THREE.Texture, k = 1, see = true) => new THREE.MeshBasicMaterial({
  map: t,
  color: new THREE.Color(k, k, k),
  transparent: see,
  fog: false,
  depthWrite: !see
});

/** Behind a wall with windows in it. `z` is the wall, `floor` how high up this room is. */
export function windowView(kind: Vista, time: string, wx: string, z: number, floor = 0, seed = 3): THREE.Group {
  const g = new THREE.Group(), k = isDark(time) ? 1 : 1.12;
  g.userData.noscan = true;

  const plane = (m: THREE.Material, w: number, h: number, y: number, dz: number, order: number) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    o.position.set(0, y, z - dz);
    o.renderOrder = order;
    g.add(o);
  };

  plane(flat(sky(time, wx), k, false), 110, 46, 17, 34, -4);
  if (kind !== 'none') {
    plane(flat(layer(kind, 'far', time, wx, 44, 18, 40, 1, seed), k), 44, 18, 8 - floor, 19, -3);
    plane(flat(layer(kind, 'near', time, wx, 30, 13, 64, 1, seed + 4), k), 30, 13, 5.5 - floor, 8.5, -2);
  }
  reveal(g, 'outside');
  return g;
}

/** Around a place that's outdoors, 30 meters away, where the ground meets the sky. */
export function horizonRing(kind: Vista, time: string, wx: string, seed = 5): THREE.Group {
  const g = new THREE.Group();
  g.userData.noscan = true;
  if (kind === 'none') return g;
  const arc = 4.1;

  const ring = (which: Layer, R: number, w: number, h: number, ppm: number, order: number) => {
    const m = flat(layer(kind, which, time, wx, w, h, ppm, 1, seed));
    m.side = THREE.BackSide;
    m.map!.wrapS = THREE.ClampToEdgeWrapping;
    const o = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, 64, 1, true, Math.PI - arc / 2, arc), m);
    o.position.y = h / 2 - 1.25;
    o.renderOrder = order;
    o.frustumCulled = false;
    g.add(o);
  };

  ring('far', 38, 128, 20, 30, -8);
  ring('near', 27, 92, 13, 42, -7);
  return g;
}
