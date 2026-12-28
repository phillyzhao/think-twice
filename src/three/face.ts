/**
 * Painted faces: one canvas per head, painted again only when something moves. What stays the same (skin, freckles, stubble,
 * wrinkles) is painted once and kept. Eyes, brows, mouth and tears go on top of it. All sizes are in meters on the head, the same
 * ones heads.ts uses.
 */
import { bump, clamp01, mixn, soft } from './clay';
import { FACE } from './heads';

/** One expression. See MOOD for what the letters mean. */
export interface Ex {
  by: number;
  ba: number;
  lid: number;
  lo: number;
  sm: number;
  mo: number;
  mw: number;
  as: number;
  te: number;
  bl: number;
  gx: number;
  gy: number;
  tr: number;
  hp: number;
  hr: number;
  sw: number;
  pr: number;
  ns: number;
}

export const KEYS: (keyof Ex)[] = [
  'by', 'ba', 'lid', 'lo', 'sm', 'mo', 'mw', 'as', 'te', 'bl', 'gx', 'gy', 'tr', 'hp', 'hr', 'sw', 'pr', 'ns'
];

/** Grown-ups have smaller eyes and heads, so their brows and mouths move further. Otherwise their moods would be harder to read. */
const play = (f: FaceSpec) => (isGrown(f.age) ? 1.17 : 1);

const D: Ex = {
  by: 0, ba: 0, lid: 0.86, lo: 0, sm: 0.06, mo: 0, mw: 0, as: 0, te: 0, bl: 0.18, gx: 0, gy: 0, tr: 0, hp: 0, hr: 0, sw: 0,
  pr: 0, ns: 0
};

const e = (o: Partial<Ex>): Ex => ({ ...D, ...o });

/**
 * by brow height, ba brow angle (+ worried, - angry), lid open, lo lower lid, sm smile, mo mouth open, mw mouth width, as one
 * side higher, te teeth, bl blush, gx gy where the eyes go, tr tears, hp head down (+) or up (-), hr head tilted, sw sweat, pr
 * lips pressed together, ns nose wrinkled
 */
export const MOOD: Record<string, Ex> = {
  neutral: e({}),
  warm: e({ sm: 0.5, lo: 0.28, by: 0.12, ba: 0.12, bl: 0.38, hr: 0.05 }),
  happy: e({ sm: 0.85, mo: 0.18, te: 1, lo: 0.42, by: 0.3, bl: 0.5 }),
  excited: e({ sm: 0.95, mo: 0.42, te: 1, by: 0.75, lid: 1.06, lo: 0.18, bl: 0.55 }),
  proud: e({ sm: 0.66, by: 0.32, lid: 0.72, lo: 0.3, hp: -0.13, bl: 0.42 }),
  amused: e({ sm: 0.58, as: 0.38, by: 0.22, lo: 0.36, lid: 0.76, bl: 0.35 }),
  playful: e({ sm: 0.68, as: -0.5, by: 0.4, lid: 0.86, lo: 0.25, hr: 0.12, bl: 0.4 }),
  hopeful: e({ sm: 0.32, by: 0.55, ba: 0.55, lid: 1.04, hr: 0.07, bl: 0.35 }),
  relieved: e({ sm: 0.42, by: 0.12, ba: 0.38, lid: 0.55, lo: 0.2, hp: 0.05 }),
  calm: e({ sm: 0.16, lid: 0.7, by: 0.02 }),
  thoughtful: e({ sm: -0.05, by: 0.12, ba: 0.16, lid: 0.74, gx: 0.42, gy: 0.3, mw: -0.25, hr: 0.09 }),
  curious: e({ sm: 0.16, by: 0.5, as: 0.32, lid: 1, hr: 0.15 }),
  confused: e({ sm: -0.18, by: 0.22, ba: 0.4, as: 0.55, lid: 0.94, mw: -0.25, hr: 0.16 }),
  surprised: e({ sm: 0.05, mo: 0.42, mw: -0.4, by: 0.95, lid: 1.18 }),
  shocked: e({ sm: -0.15, mo: 0.62, mw: -0.35, by: 1.05, ba: 0.42, lid: 1.24, bl: 0.02 }),
  nervous: e({ sm: 0.16, as: 0.25, by: 0.35, ba: 0.68, lid: 0.98, gx: 0.3, te: 0.3, sw: 0.5 }),
  anxious: e({ sm: -0.32, by: 0.42, ba: 0.92, lid: 1.05, mw: 0.12, gx: -0.2, sw: 0.8, bl: 0.06, pr: 0.35 }),
  afraid: e({ sm: -0.42, mo: 0.24, mw: 0.25, by: 0.78, ba: 1, lid: 1.2, te: 0.5, sw: 0.6, bl: 0 }),
  embarrassed: e({ sm: 0.12, as: 0.35, by: 0.15, ba: 0.62, lid: 0.66, gx: 0.5, gy: 0.35, bl: 1, hp: 0.12, hr: -0.08 }),
  ashamed: e({ sm: -0.36, by: -0.02, ba: 0.86, lid: 0.42, gx: 0.2, gy: 0.75, bl: 0.75, hp: 0.3 }),
  guilty: e({ sm: -0.26, by: 0.08, ba: 0.8, lid: 0.58, gx: -0.55, gy: 0.35, bl: 0.5, hp: 0.17, pr: 0.3 }),
  sad: e({ sm: -0.46, by: 0.05, ba: 0.92, lid: 0.6, gy: 0.28, hp: 0.12 }),
  hurt: e({ sm: -0.36, by: 0.2, ba: 1, lid: 0.86, mw: -0.2, hp: 0.05, bl: 0.35 }),
  crying: e({ sm: -0.72, mo: 0.24, by: 0.12, ba: 1.2, lid: 0.36, lo: 0.5, tr: 1, bl: 0.8, hp: 0.16, te: 0.3 }),
  grieving: e({ sm: -0.6, mo: 0.08, by: 0, ba: 1.1, lid: 0.32, tr: 0.7, hp: 0.28, bl: 0.5 }),
  numb: e({ sm: -0.12, by: -0.05, ba: 0.25, lid: 0.55, gy: 0.18, gx: 0.12, bl: 0.02 }),
  tired: e({ sm: -0.12, by: -0.05, ba: 0.34, lid: 0.42, hp: 0.08, bl: 0.08 }),
  pained: e({ sm: -0.52, mo: 0.1, mw: 0.35, by: -0.12, ba: 0.82, lid: 0.32, lo: 0.6, te: 0.8, ns: 0.4 }),
  annoyed: e({ sm: -0.26, as: 0.35, by: -0.25, ba: -0.42, lid: 0.62, hr: -0.06, pr: 0.25 }),
  angry: e({ sm: -0.56, by: -0.52, ba: -0.96, lid: 0.78, lo: 0.32, bl: 0.5, hp: 0.07, pr: 0.4, ns: 0.3 }),
  furious: e({ sm: -0.7, mo: 0.45, mw: 0.35, te: 1, by: -0.62, ba: -1.25, lid: 0.96, lo: 0.4, bl: 0.85, hp: 0.1, ns: 0.8 }),
  cold: e({ sm: -0.2, by: -0.22, ba: -0.32, lid: 0.6, mw: -0.18, hp: -0.09, bl: 0, pr: 0.6 }),
  contempt: e({ sm: -0.06, as: 0.75, by: 0.05, ba: -0.25, lid: 0.5, hp: -0.13 }),
  disgust: e({ sm: -0.5, as: 0.45, by: -0.42, ba: -0.4, lid: 0.5, lo: 0.62, mo: 0.08, ns: 1 }),
  suspicious: e({ sm: -0.18, as: -0.3, by: -0.2, ba: -0.28, lid: 0.46, lo: 0.42, gx: -0.35, hr: -0.1 }),
  stern: e({ sm: -0.3, by: -0.36, ba: -0.52, lid: 0.8, mw: -0.1, pr: 0.45 }),
  sarcastic: e({ sm: 0.3, as: 0.85, by: 0.42, lid: 0.52, hr: 0.1 }),
  pleading: e({ sm: -0.26, mo: 0.14, by: 0.6, ba: 1.15, lid: 1.1, hr: 0.08, tr: 0.22 }),
  jealous: e({ sm: -0.32, as: 0.32, by: -0.12, ba: -0.2, lid: 0.66, gx: 0.55, pr: 0.3 }),
  drunk: e({ sm: 0.5, as: 0.5, mo: 0.14, by: 0.25, ba: 0.3, lid: 0.42, bl: 1, hr: 0.2 }),
  bored: e({ sm: -0.16, by: -0.05, lid: 0.4, gx: 0.6, hr: -0.14 }),
  flirty: e({ sm: 0.5, as: 0.42, by: 0.36, lid: 0.6, lo: 0.2, bl: 0.72, hr: 0.14 }),
  smug: e({ sm: 0.45, as: 0.66, by: 0.3, ba: -0.2, lid: 0.52, hp: -0.12 })
};

// ---------- what a face is made of ----------
export interface Eyes {
  /** Middle of the eye. */
  x: number;
  y: number;
  /** Half the width, height above and below the corners. */
  w: number;
  up: number;
  low: number;
  /** Outer corner higher (+) or lower (-). */
  tilt: number;
  /** How much the lid hangs over the outside. */
  hood: number;
  lash: number;
  iris: number;
}

export interface Brows {
  /** Above the eye. */
  gap: number;
  w: number;
  thick: number;
  arch: number;
  tilt: number;
  /** 0 neat, 1 bushy. */
  wild: number;
}

export interface Mouth {
  y: number;
  w: number;
  upper: number;
  lower: number;
  bow: number;
}

export interface Mark {
  x: number;
  y: number;
  r: number;
  c?: string;
  kind?: 'mole' | 'scar' | 'dimple';
}

export type Beard = 'stubble' | 'short' | 'full' | 'mustache' | 'goatee';

export interface FaceSpec {
  skin: string;
  hair: string;
  iris: string;
  age: 'baby' | 'kid' | 'teen' | 'adult' | 'older' | 'old';
  fem: number;
  beard?: number;
  lips?: string;
  /** How much make-up, from none (0) to an evening out (1). */
  makeup?: number;
  freckles?: boolean;
  eyes?: Eyes;
  brows?: Brows;
  mouth?: Mouth;
  marks?: Mark[];
  beardKind?: Beard;
  beardColor?: string;
  browColor?: string;
  /** Where the nose ends, for its shadow. */
  nose?: { y: number; wide: number };
}

export const EYES: Record<string, Partial<Eyes>> = {
  almond: {}, round: { w: 0.039, up: 0.034, low: 0.0205, tilt: 0, iris: 0.0232 },
  wide: { w: 0.0445, up: 0.0335, low: 0.02, tilt: 0.001, iris: 0.0232 },
  narrow: { w: 0.041, up: 0.0245, low: 0.0145, tilt: 0.001, iris: 0.0205 },
  hooded: { w: 0.0415, up: 0.0275, low: 0.0168, hood: 0.75, tilt: -0.001 },
  droop: { w: 0.0415, up: 0.029, low: 0.018, tilt: -0.0055, hood: 0.35 },
  cat: { w: 0.0435, up: 0.0295, low: 0.0152, tilt: 0.0065 }, soft: { w: 0.0395, up: 0.0315, low: 0.018, tilt: -0.0028 }
};

export const BROWS: Record<string, Partial<Brows>> = {
  soft: {}, straight: { arch: 0.0005, thick: 1.1 }, arched: { arch: 0.0085, thick: 0.85 }, thick: { thick: 1.55, arch: 0.003 },
  thin: { thick: 0.6, arch: 0.0065 }, bushy: { thick: 1.75, arch: 0.004, wild: 1 },
  heavy: { thick: 1.5, arch: 0.001, tilt: 0.002, gap: 0.0125 }, sad: { thick: 1, arch: 0.003, tilt: -0.004 },
  high: { thick: 0.8, arch: 0.008, gap: 0.021 }
};

export const MOUTHS: Record<string, Partial<Mouth>> = {
  plain: {}, full: { upper: 0.0098, lower: 0.0125, w: 0.037 }, thin: { upper: 0.004, lower: 0.006 },
  wide: { w: 0.0445, upper: 0.0068, lower: 0.0088 }, small: { w: 0.0305, upper: 0.0074, lower: 0.0088 },
  bow: { w: 0.0335, upper: 0.0094, lower: 0.01, bow: 1 }
};

const EYE0: Eyes = { x: 0.07, y: -0.002, w: 0.0415, up: 0.0305, low: 0.017, tilt: 0.0022, hood: 0, lash: 0, iris: 0.0218 };
const BROW0: Brows = { gap: 0.0165, w: 1.08, thick: 1.22, arch: 0.005, tilt: 0, wild: 0.15 };
const MOUTH0: Mouth = { y: -0.109, w: 0.0375, upper: 0.0062, lower: 0.008, bow: 0.4 };

/** Everybody who isn't a baby, a child or a teenager. */
export const isGrown = (age: FaceSpec['age']) => age === 'adult' || age === 'older' || age === 'old';

export function features(
  kind: { eyes?: string; brows?: string; mouth?: string },
  at: { eyeX: number; eyeY: number; mouthY?: number },
  age: FaceSpec['age'],
  fem: number,
  own: { eyes?: Partial<Eyes>; brows?: Partial<Brows>; mouth?: Partial<Mouth> } = {}
) {
  const eyes = { ...EYE0, x: at.eyeX, y: at.eyeY, lash: fem > 0.5 ? 1 : 0.1, ...EYES[kind.eyes || 'almond'] } as Eyes;
  const brows = { ...BROW0, ...BROWS[kind.brows || 'soft'] } as Brows;
  const mouth = { ...MOUTH0, ...MOUTHS[kind.mouth || 'plain'] } as Mouth;

  if (fem > 0.5) {
    brows.thick *= 0.74;
    brows.gap += 0.0015;
    brows.arch += 0.0015;
    mouth.upper *= 1.2;
    mouth.lower *= 1.18;
  } else {
    mouth.upper *= 0.86;
    mouth.lower *= 0.92;
  }

  // grown-ups: eyes that are a good bit smaller than a child's and not as round, lower brows, a wider mouth
  if (isGrown(age)) {
    const man = fem <= 0.5;
    eyes.w *= man ? 0.93 : 0.95;
    eyes.up *= man ? 0.82 : 0.81;
    eyes.low *= man ? 0.85 : 0.82;
    eyes.iris *= man ? 0.88 : 0.85;
    eyes.hood = Math.max(eyes.hood, man ? 0.3 : 0.15);
    brows.thick *= man ? 1.1 : 1.05;
    brows.gap *= man ? 0.86 : 1;
    mouth.w *= 1.05;
    mouth.upper *= man ? 1 : 1.2;
    mouth.lower *= man ? 1 : 1.2;
    mouth.y = at.mouthY ?? mouth.y;
  }

  if (age === 'kid' || age === 'baby') {
    eyes.w *= 1.05;
    eyes.up *= 1.12;
    eyes.low *= 1.1;
    eyes.iris *= 1.14;
    eyes.hood = 0;
    eyes.lash *= 0.6;
    brows.thick *= 0.82;
    brows.gap += 0.004;
    mouth.w *= 0.86;
    mouth.y = -0.107;
    mouth.upper *= 0.8;
    mouth.lower *= 0.85;
  }

  if (age === 'teen') {
    eyes.up *= 1.05;
    eyes.iris *= 1.05;
  }

  if (age === 'older') {
    mouth.upper *= 0.8;
    mouth.lower *= 0.88;
    eyes.hood = Math.max(eyes.hood, 0.3);
    eyes.up *= 0.96;
  }

  if (age === 'old') {
    mouth.upper *= 0.62;
    mouth.lower *= 0.72;
    eyes.hood = Math.max(eyes.hood, 0.55);
    eyes.up *= 0.92;
    eyes.low *= 0.95;
  }

  return { eyes: { ...eyes, ...own.eyes }, brows: { ...brows, ...own.brows }, mouth: { ...mouth, ...own.mouth } };
}

// ---------- colors ----------
const part = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

export function mixc(a: string, b: string, t: number) {
  const p = part(a), q = part(b);
  return '#' + p.map((v, i) => Math.round(v * (1 - t) + q[i] * t).toString(16).padStart(2, '0')).join('');
}

const alpha = (hex: string, a: number) => {
  const [r, g, b] = part(hex);
  return `rgba(${r},${g},${b},${a})`;
};
const lum = (hex: string) => {
  const [r, g, b] = part(hex);
  return (r * 0.35 + g * 0.5 + b * 0.15) / 255;
};

/** Everything a face is painted with comes from the color of the skin. Its shadows get warmer as they get darker, never gray. */
export function tones(skin: string) {
  const L = lum(skin), deep = L < 0.5;
  return {
    L, deep, shade: mixc(skin, deep ? '#220c08' : '#8c3a24', deep ? 0.5 : 0.36),
    dark: mixc(skin, deep ? '#120605' : '#5c2415', deep ? 0.68 : 0.62), light: mixc(skin, '#fff0e0', deep ? 0.16 : 0.3),
    line: mixc(skin, deep ? '#0c0504' : '#2c120c', deep ? 0.86 : 0.84),
    rose: mixc(skin, deep ? '#b0382a' : '#f0604e', deep ? 0.42 : 0.55),
    // eye shadow
    lid: mixc(skin, deep ? '#3a1520' : '#7a4038', deep ? 0.62 : 0.6),
    // on dark skin the lips have to be lighter than the skin, not darker, or the mouth disappears in dim light
    lip: mixc(skin, deep ? '#bd6152' : '#b8463e', deep ? 0.5 : 0.4)
  };
}

// ---------- painting ----------
export const S = 640;
const K = S / (2 * FACE.x);
const X = (m: number) => (m + FACE.x) * K;
const Y = (m: number) => (FACE.y1 - m) * K;

type Pen = CanvasRenderingContext2D;
type Pt = [number, number];

/** How the mouth is held while talking, 0 to 1 each. */
export interface Voice {
  open: number;
  wide: number;
  round: number;
}

function glow(x: Pen, cx: number, cy: number, r: number, c: string, a: number, sy = 1) {
  if (a <= 0.004) return;
  x.save();
  x.translate(X(cx), Y(cy));
  x.scale(1, sy);
  const R = r * K, g = x.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, alpha(c, a));
  g.addColorStop(0.55, alpha(c, a * 0.42));
  g.addColorStop(1, alpha(c, 0));
  x.fillStyle = g;
  x.fillRect(-R, -R, R * 2, R * 2);
  x.restore();
}

const bez = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t;
  const s = t * t * t;
  return [a[0] * p + b[0] * q + c[0] * r + d[0] * s, a[1] * p + b[1] * q + c[1] * r + d[1] * s];
};

function trace(x: Pen, p: Pt[], close = false) {
  x.beginPath();
  p.forEach((q, i) => (i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1]))));
  if (close) x.closePath();
}

/** A line that swells and thins out again, like a brush. */
function brush(x: Pen, p: Pt[], w: (t: number) => number, c: string, a = 1) {
  const L: Pt[] = [], R: Pt[] = [], n = p.length;

  for (let i = 0; i < n; i++) {
    const q = p[Math.min(n - 1, i + 1)], o = p[Math.max(0, i - 1)], dx = q[0] - o[0];
    const dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, k = w(i / (n - 1)) / 2;
    L.push([p[i][0] - (dy / l) * k, p[i][1] + (dx / l) * k]);
    R.push([p[i][0] + (dy / l) * k, p[i][1] - (dx / l) * k]);
  }

  x.globalAlpha = a;
  x.fillStyle = c;
  trace(x, [...L, ...R.reverse()], true);
  x.fill();
  x.globalAlpha = 1;
}

const line = (n: number, f: (t: number) => Pt) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

const kept = new WeakMap<FaceSpec, HTMLCanvasElement>();

/** Skin, freckles, stubble and wrinkles: everything that doesn't move. */
function under(f: FaceSpec, E: Eyes, M: Mouth): HTMLCanvasElement {
  let c = kept.get(f);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!, T = tones(f.skin);
  x.fillStyle = f.skin;
  x.fillRect(0, 0, S, S);
  x.lineCap = 'round';
  x.lineJoin = 'round';
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const kid = f.age === 'kid' || f.age === 'baby';

  // the redness every face has: cheeks, end of the nose, ears, chin
  for (const q of [-1, 1]) {
    glow(x, q * 0.092, -0.056, 0.062, T.rose, kid ? 0.3 : 0.2, 0.85);
    glow(x, q * E.x * 0.62, E.y + 0.004, 0.034, T.shade, T.deep ? 0.34 : 0.2);
    glow(x, q * E.x, E.y + E.up + 0.004, 0.044, T.shade, T.deep ? 0.22 : 0.13, 0.5);
  }

  const ny = f.nose?.y ?? -0.05, nw = f.nose?.wide ?? 0.024;
  glow(x, 0, ny + 0.002, 0.034, T.rose, 0.26);
  glow(x, 0, -0.176, 0.05, T.rose, 0.1);
  glow(x, 0, 0.1, 0.12, T.light, 0.2, 0.55);
  glow(x, 0, M.y - 0.026, 0.03, T.shade, 0.3, 0.42);

  // under the nose
  glow(x, 0, ny - 0.0175, nw * 1.35, T.dark, T.deep ? 0.42 : 0.3, 0.42);

  for (const q of [-1, 1]) {
    x.save();
    x.translate(X(q * nw * 0.42), Y(ny - 0.0145));
    x.rotate(q * 0.35);
    x.fillStyle = alpha(T.dark, 0.62);
    x.beginPath();
    x.ellipse(0, 0, nw * 0.25 * K, nw * 0.13 * K, 0, 0, 7);
    x.fill();
    x.restore();
  }

  if (f.freckles)
    for (let i = 0; i < 46; i++) {
      const a = r() * 7, d = Math.sqrt(r()) * 0.036, q = i % 2 ? 1 : -1, nose = i > 40;
      x.fillStyle = alpha(T.shade, (0.32 + r() * 0.32) * (isGrown(f.age) ? 0.72 : 1));
      x.beginPath();
      x.arc(
        X(nose ? (r() - 0.5) * 0.04 : q * 0.07 + Math.cos(a) * d * 1.25), Y((nose ? -0.034 : -0.052) + Math.sin(a) * d * 0.62),
        (0.0012 + r() * 0.0011) * K, 0, 7
      );
      x.fill();
    }

  // Stubble, or the roots of a beard. A man who shaved this morning still has a bit of a shadow there
  const man = isGrown(f.age) && f.fem <= 0.5, shaved = !f.beard;
  if (f.beard || man) {
    const kind = f.beardKind || ((f.beard || 0) < 0.6 ? 'stubble' : 'short');
    const thick = kind !== 'stubble';
    const hair = f.beardColor || f.hair;
    const col =
      shaved ? mixc(T.deep ? '#0d0908' : '#5b6068', f.skin, 0.3) :
      thick ? mixc(hair, T.deep ? '#000000' : f.skin, 0.12) :
      mixc(hair, f.skin, 0.16);

    const where = (px: number, py: number) => {
      const ax = Math.abs(px), edge = mixn(-0.062, -0.018, soft(0.075, 0.16, ax));
      const cheek = soft(edge + (thick ? -0.012 : 0.016), edge - (thick ? 0.04 : man ? 0.05 : 0.022), py);
      const stache = bump(py, M.y + 0.0185, 0.011) * soft(0.05, 0.034, ax);
      const chin = soft(-0.128, -0.15, py) * soft(0.055, 0.03, ax);
      const bare = bump(ax, 0.03, 0.017) * bump(py, M.y - 0.026, 0.012) * 0.7;
      const lips = kind === 'short' || kind === 'full' ? 0.012 : 0;

      // The corners of the mouth stay free: that's where you see a smile
      const jaw = Math.max(cheek * soft(0.034 + lips, 0.062 + lips, ax + (M.y - py) * 0.7), soft(-0.142, -0.172, py));
      if (kind === 'mustache') return Math.max(stache, jaw * 0.2, chin * 0.2);
      if (kind === 'goatee')
        return Math.max(stache, chin, bump(ax, 0.042, 0.011) * soft(-0.09, -0.105, py) * soft(-0.17, -0.15, py));
      return Math.max(stache * (kind === 'short' ? 0.5 : 0.95), jaw, chin) * (1 - bare);
    };

    const at = (px: number, py: number) => where(px, py) * soft(0.192, 0.15, Math.abs(px));

    {
      const n = 112, small = document.createElement('canvas');
      small.width = small.height = n;
      const sx = small.getContext('2d')!, img = sx.createImageData(n, n);
      const [R0, G0, B0] = part(col), full = thick ? 0.86 : shaved ? 0.19 : 0.22 + 0.45 * clamp01((f.beard || 0) - 0.05);

      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = (j * n + i) * 4;
          img.data[k] = R0;
          img.data[k + 1] = G0;
          img.data[k + 2] = B0;
          const px = ((i + 0.5) / n) * 2 * FACE.x - FACE.x, py = FACE.y1 - ((j + 0.5) / n) * (FACE.y1 - FACE.y0);
          // on the cheeks some skin shows between the hairs, or it's a flat dark patch
          const dense = thick ? mixn(0.52, 1, soft(-0.075, -0.135, py)) : 1;
          img.data[k + 3] = 255 * full * dense * Math.min(1, at(px, py));
        }

      sx.putImageData(img, 0, 0);
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      x.drawImage(small, 0, 0, S, S);
    }

    x.lineWidth = (thick ? 0.0015 : 0.0012) * K;

    for (let i = 0; i < (thick ? 3800 : shaved ? 0 : 3000); i++) {
      const px = (r() - 0.5) * 0.4, py = -0.23 + r() * 0.24, w = at(px, py);
      if (r() > (kind === 'mustache' && w < 0.3 ? 0 : w * 1.15)) continue;
      const len = (thick ? 0.0092 : 0.0017) * (0.6 + r() * 0.7);
      const a = -Math.PI / 2 + Math.max(-0.9, Math.min(0.9, px * 6)) + (r() - 0.5) * 0.5;
      const lit = r() > 0.5;
      x.strokeStyle = alpha(mixc(col, lit ? T.light : '#1a0f0c', r() * (lit && thick ? 0.46 : 0.24)), thick ? 0.75 : 0.56);
      x.beginPath();
      x.moveTo(X(px), Y(py));
      x.lineTo(X(px + Math.cos(a) * len), Y(py + Math.sin(a) * len));
      x.stroke();
    }
  }

  // Age. From their late twenties on everybody has a few lines, but only faint ones
  const w = f.age === 'old' ? 1.15 : f.age === 'older' ? 0.9 : f.age === 'adult' ? (man ? 0.52 : 0.36) : 0;

  if (isGrown(f.age))
    for (const q of [-1, 1]) {
      // cheekbones: light on top of them, a hollow underneath
      glow(x, q * 0.098, -0.034, 0.036, T.light, man ? 0.16 : 0.34, 0.6);
      glow(x, q * 0.104, -0.092, 0.046, T.shade, man ? 0.24 : 0.27, 0.75);
      // the edge of the jaw
      glow(x, q * 0.092, -0.158, 0.046, T.shade, man ? 0.16 : 0.12, 0.8);
      // make-up: color on the cheeks, and around the eyes
      const paint = f.makeup || 0;
      glow(x, q * 0.1, -0.05, 0.044, T.rose, 0.26 * paint, 0.62);
      glow(x, q * (E.x + E.w * 0.22), E.y + E.up * 0.98, 0.036, T.lid, 0.5 * paint, 0.52);
    }
  if (isGrown(f.age)) {
    // a chin of its own, with a dent between it and the lip
    glow(x, 0, M.y - 0.031, 0.026, T.shade, 0.24, 0.36);
    glow(x, 0, M.y - 0.062, 0.034, T.light, man ? 0.2 : 0.26, 0.62);
  }

  /** A crease: a soft shadow, darker in the middle. A thin line alone looks like it was drawn with a pencil. */
  const crease = (p: Pt[], k: number, a: number) => {
    for (const [wide, much] of [[3.6, 0.13], [2.3, 0.2], [1.3, 0.3], [0.7, 0.36]])
      brush(x, p, t => k * wide * Math.sin(Math.PI * (0.06 + t * 0.9)), T.shade, a * much * (T.deep ? 0.78 : 1));
  };

  if (w) {
    const old = f.age !== 'adult', side = E.x + E.w;
    for (const q of [-1, 1]) {
      // from the side of the nose to above the corner of the mouth, and past it later on
      const end = old ? M.y - 0.006 : M.y + 0.014;
      crease(
        line(14, t => bez(
          [q * nw * 1.06, ny - 0.001], [q * (nw + 0.014), ny - 0.008], [q * (M.w + 0.013), mixn(ny, end, 0.5)],
          [q * (M.w + (old ? 0.016 : 0.014)), end], t
        )),
        0.0036, w
      );

      // under the eyes: from the inner corner outward
      const far = old ? 0.85 : 0.1;
      crease(
        line(12, t => bez(
          [q * (E.x - E.w * 0.82), E.y - E.low * 0.75 - 0.003], [q * (E.x - E.w * 0.45), E.y - E.low - 0.0095],
          [q * (E.x + E.w * far * 0.5), E.y - E.low - 0.0125], [q * (E.x + E.w * far), E.y - E.low - (old ? 0.004 : 0.0105)], t
        )),
        0.0028, w * 0.95
      );

      // beside the eyes
      for (let i = old ? -1 : 0; i < 2; i++)
        crease(
          line(6, t => [q * (side + 0.007 + t * 0.015), E.y + E.tilt + i * (0.004 + t * 0.006) - 0.003]),
          0.0016, w * (old ? 0.7 : 0.6)
        );

      if (f.age === 'old') {
        crease(
          line(8, t => bez(
            [q * (M.w + 0.015), M.y - 0.02], [q * (M.w + 0.018), M.y - 0.032], [q * (M.w + 0.017), M.y - 0.042],
            [q * (M.w + 0.011), M.y - 0.052], t
          )),
          0.0028, 0.6
        );
        crease(line(6, t => [q * (0.0055 + t * 0.001), E.y + 0.026 + t * 0.016]), 0.0016, 0.5);
      }
    }

    for (let i = 0; i < (f.age === 'old' ? 3 : 2); i++)
      crease(
        line(14, t => [
          mixn(-0.056, 0.056, t) * (1 - i * 0.12),
          E.y + E.up + 0.064 + i * 0.0165 + Math.sin(t * Math.PI) * 0.004 + Math.sin(t * 9 + i * 2) * 0.0009
        ]),
        0.002, w * (old ? 0.62 : man ? 0.6 : 0.4)
      );
  }

  for (const m of f.marks || []) {
    if (m.kind === 'scar') {
      brush(
        x,
        line(6, t => [m.x + t * m.r * 0.4, m.y - t * m.r]),
        t => 0.0032 * Math.sin(Math.PI * (0.1 + 0.8 * t)), T.light, 0.75
      );
      continue;
    }

    x.fillStyle = m.c || T.dark;
    x.beginPath();
    x.arc(X(m.x), Y(m.y), m.r * K, 0, 7);
    x.fill();
    x.fillStyle = alpha(T.light, 0.4);
    x.beginPath();
    x.arc(X(m.x - m.r * 0.3), Y(m.y + m.r * 0.35), m.r * 0.34 * K, 0, 7);
    x.fill();
  }

  kept.set(f, c);
  return c;
}

export function drawFace(x: CanvasRenderingContext2D, f: FaceSpec, p: Ex, t: number, blink: number, voice: number | Voice) {
  const T = tones(f.skin);

  if (!f.eyes) {
    const q = features({}, { eyeX: 0.066, eyeY: f.age === 'kid' ? -0.022 : -0.004 }, f.age, f.fem);
    f.eyes = q.eyes;
    f.brows = q.brows;
    f.mouth = q.mouth;
  }

  const E = f.eyes!, B = f.brows!, M = f.mouth!;

  const v: Voice = typeof voice === 'number' ? { open: voice, wide: 0.3, round: 0.15 } : voice;

  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalAlpha = 1;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  x.drawImage(under(f, E, M), 0, 0);

  for (const s of [-1, 1]) {
    glow(x, s * 0.092, -0.055, 0.056, T.rose, Math.max(0, p.bl - 0.12) * 0.62, 0.82);
    if (p.lid < 0.55) glow(x, s * E.x, E.y - E.low - 0.006, 0.03, T.shade, (0.55 - p.lid) * 0.9, 0.5);
  }
  if (p.bl > 0.5) glow(x, 0, f.nose?.y ?? -0.05, 0.03, T.rose, (p.bl - 0.5) * 0.7);
  for (const s of [-1, 1]) eye(x, f, E, T, p, s, blink);

  // the skin between the brows
  if (p.ba < -0.5)
    for (const s of [-1, 1])
      brush(
        x,
        line(7, k => [s * (0.0085 - k * 0.0028), E.y + 0.045 - k * 0.018]),
        k => 0.0024 * Math.sin(Math.PI * (0.15 + 0.75 * k)), T.shade, Math.min(0.8, -p.ba * 0.62)
      );

  if (p.ba > 0.7)
    brush(
      x,
      line(8, k => [mixn(-0.012, 0.012, k), E.y + 0.071 + Math.sin(k * Math.PI) * 0.0022]),
      k => 0.0022 * Math.sin(Math.PI * k), T.shade, (p.ba - 0.7) * 0.8
    );

  if (p.by > 0.45 && f.age !== 'kid')
    for (let i = 0; i < 2; i++)
      brush(
        x,
        line(12, k => [mixn(-0.055, 0.055, k), 0.079 + i * 0.013 + p.by * 0.006 + Math.sin(k * Math.PI) * 0.004]),
        k => 0.0018 * Math.sin(Math.PI * k), T.shade, (p.by - 0.45) * (f.age === 'teen' ? 0.4 : 0.75)
      );

  if (p.ns > 0.15)
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++)
        brush(
          x,
          line(6, k => [s * (0.008 + k * 0.011), E.y - 0.004 - i * 0.008 + k * 0.006]),
          k => 0.0021 * Math.sin(Math.PI * k), T.shade, p.ns * 0.75
        );

  for (const s of [-1, 1]) brow(x, f, E, B, T, p, s);
  mouth(x, f, M, T, p, v);
  tears(x, E, p, t, T);
}

function eye(x: Pen, f: FaceSpec, E: Eyes, T: ReturnType<typeof tones>, p: Ex, s: number, blink: number) {
  const w = E.w;
  const IN: Pt = [s * (E.x - w), E.y - 0.0022];
  const OUT: Pt = [s * (E.x + w), E.y + E.tilt];
  const adult = isGrown(f.age);
  const q = Math.max(0, p.lid * (1 - blink) * (adult ? 0.96 : 1));
  const fear = Math.max(0, p.lid - 1);

  const lo1 = (E.low / 0.75) * (1 - p.lo * 1.2);
  const lo2 = (E.low / 0.75) * (1 - p.lo * 1.05);
  const lower = (t: number) => bez(
    IN, [s * (E.x - w * 0.42), E.y - lo1 * 0.92], [s * (E.x + w * 0.5), E.y - lo2 * 1.02 + E.tilt * 0.4], OUT, t
  );

  const h = E.up / 0.75, sad = Math.max(0, p.ba), mad = Math.max(0, -p.ba);
  const u1 = h * 1.02 - mad * 0.0105 + sad * 0.0012;
  const u2 = h * 0.98 - sad * 0.0085 * (1 - fear * 2) - E.hood * 0.005 + mad * 0.001;
  const upper = (t: number) => bez(IN, [s * (E.x - w * 0.62), E.y + u1], [s * (E.x + w * 0.42), E.y + u2 + E.tilt * 0.6], OUT, t);

  const lid = (k: number) => line(18, t => {
    const a = lower(t), b = upper(t);
    return [mixn(a[0], b[0], k), mixn(a[1], b[1], k)] as Pt;
  });
  const bottom = line(18, lower), top = lid(q);

  if (q < 0.13) {
    // shut
    const joy = soft(0.3, 0.7, p.sm) * soft(0.1, 0.35, p.lo + 0.15);
    const shut = line(18, t => {
      const a = lower(t);
      return [a[0], mixn(a[1], E.y + 0.006 * Math.sin(Math.PI * t) + 0.004, joy)] as Pt;
    });

    fillLid(x, [...lid(1.05), ...shut.slice().reverse()], E, s, T, f.makeup);
    brush(x, shut, t => (0.0026 + E.lash * 0.0014) * (0.55 + 0.6 * t), T.line);
    if (E.lash > 0.4) lashes(x, shut, s, T.line, -1, E.lash);
    else brush(x, lid(0.98), t => 0.0013 * Math.sin(Math.PI * t), T.shade, 0.5);
    return;
  }

  x.save();
  trace(x, [...top, ...bottom.slice().reverse()], true);
  x.clip();

  const g = x.createLinearGradient(0, Y(E.y + E.up), 0, Y(E.y - E.low));
  g.addColorStop(0, '#cbbdb2');
  g.addColorStop(0.45, T.deep ? '#f3eae0' : '#fbf6f0');
  g.addColorStop(1, T.deep ? '#eadfd4' : '#f3e9e1');
  x.fillStyle = g;
  x.fillRect(X(s * E.x) - w * K * 1.2, Y(E.y + E.up * 1.6), w * K * 2.4, (E.up * 1.6 + E.low * 1.6) * K);

  glow(x, IN[0], IN[1], 0.011, '#d9796c', 0.55);
  if (p.tr > 0.1) glow(x, s * E.x, E.y - E.low, 0.034, '#f0897c', 0.5 * p.tr, 0.7);

  const R = E.iris * K * (1 - fear * 0.14);
  const ix = X(s * E.x + p.gx * 0.0125);
  const iy = Y(E.y + 0.002 - p.gy * 0.0085);

  x.fillStyle = mixc(f.iris, '#0d0705', 0.62);
  x.beginPath();
  x.arc(ix, iy, R, 0, 7);
  x.fill();
  const ig = x.createRadialGradient(ix, iy + R * 0.5, R * 0.1, ix, iy, R);
  ig.addColorStop(0, mixc(f.iris, '#ffe6bd', 0.38));
  ig.addColorStop(0.62, f.iris);
  ig.addColorStop(1, mixc(f.iris, '#120a08', 0.4));
  x.fillStyle = ig;
  x.beginPath();
  x.arc(ix, iy, R * 0.88, 0, 7);
  x.fill();

  x.fillStyle = '#0c0706';
  x.beginPath();
  x.arc(ix, iy, R * (0.47 - fear * 0.35), 0, 7);
  x.fill();

  // the lid throws a shadow on the eye
  brush(x,
    top.map(a => [a[0], a[1] - 0.0012] as Pt),
    () => 0.0095, '#2a1510', 0.2);
  brush(x,
    top.map(a => [a[0], a[1] - 0.0004] as Pt),
    () => 0.0045, '#2a1510', 0.22);

  x.fillStyle = 'rgba(255,255,255,.96)';
  x.beginPath();
  x.arc(ix - R * 0.34, iy - R * 0.36, R * (adult ? 0.215 : 0.255), 0, 7);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,.5)';
  x.beginPath();
  x.arc(ix + R * 0.36, iy + R * 0.38, R * 0.13, 0, 7);
  x.fill();

  if (p.tr > 0.1) {
    x.strokeStyle = `rgba(255,255,255,${0.75 * Math.min(1, p.tr * 1.6)})`;
    x.lineWidth = 0.0024 * K;
    trace(x, bottom.map(a => [a[0], a[1] + 0.0016] as Pt));
    x.stroke();
  }

  x.restore();
  fillLid(x, [...lid(Math.max(1.06, q + 0.1)), ...top.slice().reverse()], E, s, T, f.makeup);

  const L = E.lash, liner = f.makeup || 0;
  brush(
    x, L > 0.4 ? [...top, [OUT[0] + s * (0.0055 + 0.002 * liner), OUT[1] + 0.0026 + 0.0014 * liner] as Pt] : top,
    k => (0.0022 + 0.002 * soft(0, 0.6, k)) * (1 + L * 0.35 + liner * 0.35) * (k > 0.93 ? 1 - (k - 0.93) * 8 : 1), T.line
  );
  if (L > 0.4) lashes(x, top, s, T.line, 1, L);

  brush(x, bottom.slice(3), k => (0.0017 + 0.0008 * liner) * Math.sin(Math.PI * (0.05 + 0.85 * k)), T.dark, 0.5 + 0.3 * liner);

  if (p.lo > 0.15) brush(x,
      line(12, k => {
        const a = lower(0.14 + k * 0.74);
        return [a[0], a[1] - 0.0052] as Pt;
      }),
      k => 0.0022 * Math.sin(Math.PI * k), T.shade, Math.min(0.75, p.lo * 1.1));
}

/** The skin of the upper lid, from the crease down to the lashes. */
function fillLid(x: Pen, shape: Pt[], E: Eyes, s: number, T: ReturnType<typeof tones>, paint = 0) {
  const n = 18;
  x.save();
  trace(x, shape, true);
  x.clip();
  x.fillStyle = mixc(mixc(T.shade, T.light, T.deep ? 0.36 : 0.62), T.lid, paint * 0.75);
  x.fillRect(X(s * E.x) - E.w * K * 1.3, Y(E.y + E.up * 2.2), E.w * K * 2.6, E.up * 4.4 * K);
  glow(x, s * E.x, E.y + E.up * 0.72, 0.024, T.light, 0.42 * (1 - paint * 0.6), 0.55);
  x.restore();
  const crease = shape.slice(0, n);
  brush(x, crease.slice(1, n - 1), t => (0.0016 + E.hood * 0.0022 * t) * Math.sin(Math.PI * (0.1 + 0.82 * t)), T.shade, 0.75);
  if (E.hood > 0.2) glow(x, s * (E.x + E.w * 0.62), E.y + E.up * 1.1, 0.02, T.shade, 0.3 * E.hood, 0.5);
}

function lashes(x: Pen, top: Pt[], s: number, c: string, dir: number, k: number) {
  for (let i = 0; i < 4; i++) {
    const a = top[Math.round(9 + i * 2.6)], len = (0.0052 + i * 0.0011) * k;
    const an = 1.25 - i * 0.24;
    brush(
      x,
      [
        a, [a[0] + s * Math.cos(an) * len * 0.55, a[1] + dir * Math.sin(an) * len * 0.62],
        [a[0] + s * Math.cos(an) * len * 1.1, a[1] + dir * Math.sin(an) * len]
      ],
      t => 0.0019 * (1 - t * 0.85), c
    );
  }
}

function brow(x: Pen, f: FaceSpec, E: Eyes, B: Brows, T: ReturnType<typeof tones>, p: Ex, s: number) {
  const much = play(f), mad = Math.max(0, -p.ba), one = (s > 0 ? 1 : -1) * p.as;
  const y = E.y + E.up * 0.86 + B.gap + (p.by * 0.0142 + one * 0.0068) * much;
  const hw = 0.036 * B.w;
  const a: Pt = [s * (E.x - hw + 0.001 - mad * 0.0045), y - 0.0024 + p.ba * (p.ba > 0 ? 0.0112 : 0.0128) * much];
  const d: Pt = [s * (E.x + hw + 0.004), y - 0.0045 - p.ba * (p.ba > 0 ? 0.0062 : 0.002) * much + B.tilt];

  const arch = B.arch + Math.max(0, p.by) * 0.0035;
  const b: Pt = [mixn(a[0], d[0], 0.34), mixn(a[1], d[1], 0.3) + arch * 1.1 + (p.ba < 0 ? p.ba * 0.0015 : 0)];
  const c: Pt = [mixn(a[0], d[0], 0.7), mixn(a[1], d[1], 0.68) + arch * 1.45];
  const P = line(26, t => bez(a, b, c, d, t));

  const col =
    f.browColor ||
    (f.age === 'old' ? mixc(f.hair, '#e4ded6', 0.25) : T.deep ? mixc(f.hair, '#000000', 0.45) : mixc(f.hair, '#2a1a14', 0.28));
  const th = 0.0088 * B.thick;
  const wd = (t: number) => th * 1.1 * Math.sqrt(clamp01(t / 0.16 + 0.03)) * (1 - 0.88 * soft(0.42, 1, t));
  brush(x, P, wd, col, f.age === 'kid' ? 0.86 : 0.94);

  // hairs, so it isn't a sticker
  const n = Math.round(9 + 14 * B.wild), W = B.wild;
  x.strokeStyle = col;
  x.lineWidth = 0.0013 * K;

  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const q = P[Math.min(25, Math.round(t * 25))];
    const up = i % 2 ? 1 : -0.7;
    const l = wd(t) * (0.62 + 0.5 * W * ((i * 7) % 5) / 5);
    const an = mixn(1.25, 0.15, t);

    x.globalAlpha = 0.8;
    x.beginPath();
    x.moveTo(X(q[0]), Y(q[1] + up * wd(t) * 0.22));
    x.lineTo(X(q[0] + s * Math.cos(an) * l), Y(q[1] + up * Math.sin(an) * l));
    x.stroke();
  }

  x.globalAlpha = 1;
}

function mouth(x: Pen, f: FaceSpec, M: Mouth, T: ReturnType<typeof tones>, p: Ex, v: Voice) {
  const talk = clamp01(v.open * 3 + v.wide * 0.0);
  const open = clamp01(Math.max(p.mo, 0) * (1 - 0.35 * talk) + v.open * 0.72);
  const wide = v.wide * talk;
  const round = Math.max(v.round * talk, clamp01(-p.mw * 2.1) * soft(0.12, 0.4, p.mo) * (1 - talk));
  const joy = Math.max(0, p.sm), low = Math.max(0, -p.sm);

  const press = p.pr * (1 - clamp01(open * 6));

  const hw = M.w * (1 + p.mw * 0.3 + joy * 0.26 - low * 0.02) * (1 + wide * 0.17 - round * 0.44);
  const much = play(f), lift = p.sm * (p.sm > 0 ? 0.0132 : 0.0122) * (1 - round * 0.6) * much;
  const la = p.as * 0.0068 * much, base = M.y + joy * 0.002;
  const Ly = base + lift - (p.as < 0 ? la : 0);
  const Ry = base + lift + (p.as > 0 ? la : 0);

  const mid = (Ly + Ry) / 2;
  const sag = joy * 0.0125 * much + open * 0.001 - round * 0.004;
  const rise = low * 0.0108 * much;
  const topC = base + lift * 0.2 - sag * 0.62 + rise * 0.95 + open * 0.0055;
  const botC = topC - open * (0.036 + joy * 0.007) - (open > 0.02 ? 0.001 : 0);

  const eT = mixn(1, 0.56, Math.max(round, wide * 0.6));
  const eB = mixn(0.8, 0.52, Math.max(round, wide * 0.7, open * 0.5));
  const sn = (t: number, k: number) => Math.pow(Math.max(0, Math.sin(Math.PI * t)), k);
  const at = (t: number) => mixn(-hw, hw, t);
  const ends = (t: number) => mixn(Ly, Ry, t);

  const calm = clamp01(1 - open * 8) * (1 - press * 0.6) * (0.35 + 0.65 * M.bow);
  const top = (t: number) =>
    ends(t) + (topC - mid) * sn(t, eT) + calm * 0.0019 * (bump(t, 0.5, 0.09) - 0.62 * (bump(t, 0.33, 0.1) + bump(t, 0.67, 0.1)));
  const bot = (t: number) =>
    ends(t) + (botC - mid) * sn(t, open > 0.03 ? eB : eT) + (open > 0.03 ? 0 : top(t) - ends(t) - (topC - mid) * sn(t, eT));
  const N = 25;

  const stretch = 1 - 0.28 * joy - 0.62 * press + round * 0.38;
  const up = M.upper * stretch;
  const dn = M.lower * stretch * (1 - 0.1 * open);
  const inT = line(N, t => [at(t), top(t)]);
  const inB = line(N, t => [at(t), bot(t)]);

  const outT = line(N, t => [
    at(t) * 1.015,
    top(t) + up * sn(t, 0.62) * (1 - M.bow * 0.42 * bump(t, 0.5, 0.075) + M.bow * 0.1 * (bump(t, 0.36, 0.1) + bump(t, 0.64, 0.1)))
  ] as Pt);
  const outB = line(N, t => [at(t) * 1.015, bot(t) - dn * sn(t, 0.72)] as Pt);

  const beard = !!f.beard && f.beard >= 0.6 && f.beardKind !== 'mustache';

  // Lips in a beard need more color, or nobody can read them
  const natural = !f.lips;
  const hers = isGrown(f.age) && f.fem > 0.5;
  const col = f.lips || (beard ? mixc(T.lip, '#b8493e', T.deep ? 0.2 : 0.32) : hers ? mixc(T.lip, '#a83c3a', 0.26) : T.lip);
  const a = natural ? (f.fem > 0.5 || beard || T.deep ? 0.95 : 0.72) : 0.96;
  const dark = T.deep ? '#1d0807' : '#4a1614';

  // the skin around the mouth catches a little light, which sets it apart
  if (T.deep) glow(x, 0, (topC + botC) / 2, hw * 1.75, T.light, 0.5, 0.62);

  // lips
  x.globalAlpha = a;
  x.fillStyle = mixc(col, T.dark, natural ? 0.14 : 0.2);
  trace(x, [...outT, ...inT.slice().reverse()], true);
  x.fill();
  const lg = x.createLinearGradient(0, Y(botC), 0, Y(botC - dn));
  lg.addColorStop(0, mixc(col, T.dark, 0.08));
  lg.addColorStop(0.45, mixc(col, '#ffd9cc', T.deep ? 0.26 : 0.2));
  lg.addColorStop(1, col);
  x.fillStyle = lg;
  trace(x, [...inB, ...outB.slice().reverse()], true);
  x.fill();
  x.globalAlpha = 1;

  if (open > 0.03) {
    x.save();
    trace(x, [...inT, ...inB.slice().reverse()], true);
    x.fillStyle = dark;
    x.fill();
    x.clip();
    const H = topC - botC;

    x.fillStyle = '#c4574f';
    x.beginPath();
    x.ellipse(X(0), Y(botC - 0.002), hw * 0.66 * K, Math.min(0.0155, H * 0.5) * K, 0, 0, 7);
    x.fill();
    x.fillStyle = 'rgba(255,190,176,.35)';
    x.beginPath();
    x.ellipse(X(0), Y(botC - 0.0005), hw * 0.36 * K, Math.min(0.009, H * 0.3) * K, 0, 0, 7);
    x.fill();

    const show = Math.max(p.te, open > 0.12 ? 0.45 : 0, wide * 0.9) * (1 - round * 0.85);

    if (show > 0.05) {
      const th = Math.min(0.0042 + show * 0.0062, H * 0.62);
      x.fillStyle = '#fbf4e9';

      trace(
        x,
        [
          ...line(N, t => [at(t), top(t) + 0.004] as Pt),
          ...line(N, t => [at(t), top(t) - th * Math.min(1, sn(t, 0.5) * 1.15)] as Pt).reverse()
        ],
        true
      );

      x.fill();
      if (f.age === 'kid') {
        x.fillStyle = dark;
        x.fillRect(X(0.003), Y(topC + 0.004), 0.0075 * K, (th + 0.005) * K);
      }
    }

    const grit = Math.max(p.te > 0.7 && p.sm < 0 ? 0.9 : 0, wide * soft(0.5, 0.15, open));

    if (grit > 0.25 && H > 0.008) {
      x.fillStyle = '#efe6d8';
      trace(
        x,
        [
          ...line(N, t => [at(t), bot(t) - 0.004] as Pt),
          ...line(N, t => [at(t), bot(t) + Math.min(0.0062 * grit, H * 0.32) * sn(t, 0.5)] as Pt).reverse()
        ],
        true
      );
      x.fill();
    }

    brush(x,
      inT.map(q => [q[0], q[1] - 0.001] as Pt),
      () => 0.005, '#1c0605', 0.3);
    x.restore();
  } else
    brush(
      x, inT, t => (0.0025 + 0.0016 * Math.sin(Math.PI * t)) * (1 + press * 0.25) * (beard || T.deep ? 1.25 : 1),
      mixc(T.line, beard ? '#2c0806' : '#5a1512', beard ? 0.6 : 0.35), 0.95
    );

  // corners: a dent beside a smile, a small fold under a frown
  const deepC = Math.min(1, Math.abs(p.sm) * 1.25 + press * 0.7);

  if (deepC > 0.2)
    for (const [q, s] of [[inT[0], -1], [inT[N - 1], 1]] as [Pt, number][])
      brush(
        x,
        line(8, t => [
          q[0] + s * (0.0032 + Math.sin(Math.PI * t) * 0.0028),
          q[1] + (p.sm > 0 ? 0.0052 : 0.0022) - t * (p.sm > 0 ? 0.0104 : 0.0092)
        ]),
        t => 0.0023 * Math.sin(Math.PI * t), T.shade, 0.75 * deepC
      );

  if (joy > 0.45 && f.age !== 'kid')
    for (const s of [-1, 1])
      brush(
        x,
        line(10, t => bez(
          [s * 0.03, M.y + 0.052], [s * 0.05, M.y + 0.044], [s * (hw + 0.021), M.y + 0.028], [s * (hw + 0.02), M.y + 0.006], t
        )),
        t => 0.0026 * Math.sin(Math.PI * t), T.shade, (joy - 0.45) * 0.85
      );

  glow(x, 0, botC - dn - 0.007, 0.024, T.shade, 0.22 + 0.16 * low, 0.36);

  if (low > 0.45) {
    x.fillStyle = alpha(T.shade, (low - 0.45) * 0.9);
    for (let i = 0; i < 7; i++) {
      x.beginPath();
      x.arc(X(Math.cos(i * 0.9) * 0.0125), Y(M.y - 0.052 + Math.sin(i * 2.1) * 0.0065), 0.0022 * K, 0, 7);
      x.fill();
    }
  }
}

/** Water that wells up on the lower lid, runs down and leaves a wet track. */
function tears(x: Pen, E: Eyes, p: Ex, t: number, T: ReturnType<typeof tones>) {
  if (p.tr > 0.12)
    for (const s of [-1, 1]) {
      const x0 = s * (E.x + 0.006), y0 = E.y - E.low - 0.001;
      const path = (k: number): Pt => [x0 + s * (0.012 * soft(0, 0.7, k) + 0.002 * Math.sin(k * 7 + s)), y0 - k * 0.092];
      const a = Math.min(1, p.tr * 1.25);

      if (p.tr > 0.4) {
        brush(x, line(14, path), k => 0.0052 * (1 - 0.45 * k), T.light, 0.34 * a);
        brush(x,
          line(14, k => {
            const q = path(k);
            return [q[0] - 0.0011, q[1]] as Pt;
          }),
          k => 0.0014 * (1 - 0.4 * k), '#ffffff', 0.55 * a);
      }

      for (let i = 0; i < (p.tr > 0.4 ? 2 : 1); i++) {
        const k = (t * 0.2 + i * 0.5 + (s > 0 ? 0.31 : 0)) % 1;
        const q = path(p.tr > 0.4 ? k * k * 0.4 + k * 0.6 : 0.03 + 0.04 * k);
        const r = 0.0045 * (0.6 + 0.4 * soft(0, 0.2, k)) * K;
        const X0 = X(q[0]), Y0 = Y(q[1]);
        x.globalAlpha = a * soft(0, 0.08, k) * soft(1, 0.88, k);
        x.fillStyle = '#d8eef8';
        x.beginPath();
        x.moveTo(X0, Y0 - r * 2.1);
        x.bezierCurveTo(X0 + r * 0.5, Y0 - r, X0 + r, Y0 - r * 0.4, X0 + r, Y0 + r * 0.2);
        x.arc(X0, Y0 + r * 0.2, r, 0, Math.PI);
        x.bezierCurveTo(X0 - r, Y0 - r * 0.4, X0 - r * 0.5, Y0 - r, X0, Y0 - r * 2.1);
        x.fill();
        x.fillStyle = '#ffffff';
        x.beginPath();
        x.arc(X0 - r * 0.32, Y0 + r * 0.05, r * 0.3, 0, 7);
        x.fill();
        x.globalAlpha = 1;
      }
    }
  if (p.sw > 0.45) {
    const k = (t * 0.12) % 1, r = 0.0036 * K, X0 = X(0.112);
    const Y0 = Y(0.068 - k * 0.03);
    x.globalAlpha = (p.sw - 0.3) * soft(0, 0.15, k) * soft(1, 0.75, k);
    x.fillStyle = '#d6ecf6';
    x.beginPath();
    x.moveTo(X0, Y0 - r * 2);
    x.quadraticCurveTo(X0 + r * 1.3, Y0, X0, Y0 + r);
    x.quadraticCurveTo(X0 - r * 1.3, Y0, X0, Y0 - r * 2);
    x.fill();
    x.globalAlpha = 1;
  }
}
