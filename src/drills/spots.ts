/**
 * Finds out where the light has to go: reads a part of the page and returns window positions on its letters, lines,
 * pictures and edges.
 */
export interface Spots {
  n: number;
  /** x, y in window pixels, one pair after the other. */ xy: Float32Array;
  /** Red, green, blue from 0 to 1, when the thing has colors of its own (a face, a picture). */ col: Float32Array | null;
}
interface Bag {
  x: number[];
  c: number[] | null;
  w: number;
}

let pad: CanvasRenderingContext2D | null = null;
const paper = (w: number, h: number) => {
  if (!pad) pad = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const c = pad.canvas;
  if (c.width < w) c.width = w;
  if (c.height < h) c.height = h;
  pad.setTransform(1, 0, 0, 1, 0, 0);
  pad.clearRect(0, 0, c.width, c.height);
  return pad;
};
const linear = (v: number) => {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
const seen = (r: DOMRect) =>
  r.width > 0.5 && r.height > 0.5 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;

/** Every word, drawn again at the place where the browser put it, so the light lands exactly on the letters. */
function words(root: Element, bags: Bag[]) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let node: Node | null;
  const list: { t: string; r: DOMRect; font: string; stretch: string }[] = [];
  while ((node = w.nextNode())) {
    const t = node.textContent || '';
    if (!t.trim()) continue;
    const e = node.parentElement!;
    if (e.closest('.sr,[hidden],[data-quiet]')) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden') continue;
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const re = /\S+/g;
    let m: RegExpExecArray | null;
    let k = 0;
    while ((m = re.exec(t)) && k++ < 140) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const r = range.getBoundingClientRect();
      if (seen(r)) list.push({ t: m[0], r, font, stretch: cs.fontStretch });
    }
  }
  if (!list.length) return;
  const x0 = Math.floor(Math.min(...list.map(l => l.r.left))) - 4,
    y0 = Math.floor(Math.min(...list.map(l => l.r.top))) - 4,
    x1 = Math.ceil(Math.max(...list.map(l => l.r.right))) + 4,
    y1 = Math.ceil(Math.max(...list.map(l => l.r.bottom))) + 4;
  const W = Math.min(2600, x1 - x0),
    H = Math.min(1600, y1 - y0);
  const c = paper(W, H);
  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  for (const l of list) {
    c.font = l.font;
    if ('fontStretch' in c)
      try {
        (c as any).fontStretch = Object.entries({
          '75%': 'condensed',
          '100%': 'normal',
          '125%': 'expanded',
          '150%': 'extra-expanded',
        }).reduce((a, b) =>
          Math.abs(parseFloat(b[0]) - parseFloat(l.stretch)) < Math.abs(parseFloat(a[0]) - parseFloat(l.stretch))
            ? b
            : a,
        )[1];
      } catch {
        /* not in this browser */
      }
    const m = c.measureText(l.t),
      as = m.fontBoundingBoxAscent,
      ds = m.fontBoundingBoxDescent;
    const base = l.r.top - y0 + (l.r.height - as - ds) / 2 + as;
    c.save();
    c.translate(l.r.left - x0, base);
    if (m.width > 0) c.scale(l.r.width / m.width, 1);
    c.fillText(l.t, 0, 0);
    c.restore();
  }
  const d = c.getImageData(0, 0, W, H).data,
    on: number[] = [];
  const step = W * H > 500000 ? 2 : 1;
  for (let y = 0; y < H; y += step)
    for (let x = 0; x < W; x += step) if (d[(y * W + x) * 4 + 3] > 110) on.push(x + x0, y + y0);
  if (on.length) bags.push({ x: on, c: null, w: Math.min(3, 0.6 + list.length * 0.12) });
}
/** Lines and shapes: points along the outline, wherever the drawing is on the page. */
function shapes(root: Element, bags: Bag[]) {
  const L = [
    ...root.querySelectorAll('svg path,svg circle,svg rect,svg polygon,svg line,svg polyline,svg ellipse'),
  ] as SVGGeometryElement[];
  const on: number[] = [];
  for (const s of L.slice(0, 260)) {
    if (s.closest('[data-quiet],defs')) continue;
    const m = s.getScreenCTM();
    if (!m) continue;
    let len = 0;
    try {
      len = s.getTotalLength();
    } catch {
      continue;
    }
    const k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)),
      n = Math.min(160, Math.max(6, Math.round((len * k) / 3)));
    for (let i = 0; i < n; i++) {
      const p = s.getPointAtLength((len * (i + 0.5)) / n);
      on.push(p.x * m.a + p.y * m.c + m.e, p.x * m.b + p.y * m.d + m.f);
    }
  }
  if (on.length) bags.push({ x: on, c: null, w: Math.min(4, 0.8 + L.length * 0.05) });
}
/** Pictures: the points take their colors. */
function pictures(root: Element, bags: Bag[]) {
  for (const e of [...root.querySelectorAll('img,canvas')] as (HTMLImageElement | HTMLCanvasElement)[]) {
    if (e.closest('[data-quiet]')) continue;
    const r = e.getBoundingClientRect();
    if (!seen(r)) continue;
    const W = 110,
      H = Math.max(1, Math.round((110 * r.height) / r.width));
    const c = paper(W, H);
    try {
      c.drawImage(e, 0, 0, W, H);
      const d = c.getImageData(0, 0, W, H).data,
        round = getComputedStyle(e).borderRadius.includes('50%');
      const on: number[] = [],
        col: number[] = [];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (d[i + 3] < 120 || (round && Math.hypot(x / W - 0.5, y / H - 0.5) > 0.5)) continue;
          if (d[i] + d[i + 1] + d[i + 2] < 60) continue;
          on.push(r.left + ((x + Math.random()) / W) * r.width, r.top + ((y + Math.random()) / H) * r.height);
          col.push(linear(d[i]) * 1.15, linear(d[i + 1]) * 1.15, linear(d[i + 2]) * 1.15);
        }
      if (on.length) bags.push({ x: on, c: col, w: 3 });
    } catch {
      /* a picture that can't be read just appears */
    }
  }
}
/** Edges of boxes, for keys and cells. */
function edges(list: Element[], bags: Bag[]) {
  const on: number[] = [];
  for (const e of list) {
    const r = e.getBoundingClientRect();
    if (!seen(r)) continue;
    const L = 2 * (r.width + r.height),
      n = Math.min(420, Math.round(L / 2.4));
    for (let i = 0; i < n; i++) {
      let q = (i / n) * L;
      if (q < r.width) on.push(r.left + q, r.top);
      else if ((q -= r.width) < r.height) on.push(r.right, r.top + q);
      else if ((q -= r.height) < r.width) on.push(r.right - q, r.bottom);
      else on.push(r.left, r.bottom - (q - r.width));
    }
  }
  if (on.length) bags.push({ x: on, c: null, w: 1.2 });
}

/** Picks up to `max` spots on a part of the page. With `box`, only on its edge. */
export function spotsOf(root: HTMLElement, max: number, r: () => number, box = false): Spots {
  const bags: Bag[] = [];
  if (box) edges([root], bags);
  else {
    words(root, bags);
    shapes(root, bags);
    pictures(root, bags);
    edges([...(root.matches('[data-box]') ? [root] : []), ...root.querySelectorAll('[data-box]')], bags);
  }
  const tot = bags.reduce((a, b) => a + b.w, 0);
  if (!tot) return { n: 0, xy: new Float32Array(0), col: null };
  const any = bags.some(b => b.c),
    n = max,
    xy = new Float32Array(n * 2),
    col = any ? new Float32Array(n * 3) : null;
  let k = 0;
  bags.forEach((b, q) => {
    const end = q === bags.length - 1 ? n : Math.min(n, k + Math.round((b.w / tot) * n)),
      m = b.x.length / 2;
    for (; k < end; k++) {
      const j = Math.floor(r() * m);
      xy[k * 2] = b.x[j * 2] + (r() - 0.5) * 0.8;
      xy[k * 2 + 1] = b.x[j * 2 + 1] + (r() - 0.5) * 0.8;
      if (col) for (let a = 0; a < 3; a++) col[k * 3 + a] = b.c ? b.c[j * 3 + a] : 0.85;
    }
  });
  return { n, xy, col };
}
