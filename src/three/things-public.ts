import * as THREE from 'three';
import { rng } from '../core/dom';
import { cloth, Kit, V3 } from './kit';
import { blob } from './puppet';
import {
  CREAM, GREEN, INK, MUSTARD, PAPER, PI, RED, TEAL, clear, lathe, mug, picture, ringOf, rod, shiny, shoe, slab, tube
} from './shapes';
import type { Live, Make, Thing } from './things';

/** An old van that has been around: two colors, rust over the wheels, and one door that came from a different van. */
function van(k: Kit, o: Make) {
  const HALF = 0.93, side = HALF + 0.055, paint = shiny('#8fa8a4', 0.5);
  const cream = shiny('#ddd0ac', 0.55), rust = '#7d4a2e', dark = '#1c1e21';
  const chrome = k.metal('#a7abab', 0.45);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#22323b', roughness: 0.12, clearcoat: 0.8 });

  // Everything is drawn from the side: how far along the van (front is +), and how high. Then it's as wide as the van.
  const turned: V3 = [0, -PI / 2, 0], WHEELS = [1.5, -1.48], ARCH = 0.45;

  slab(
    k, s => {
      const dip = Math.asin(0.1 / ARCH);
      s.moveTo(-2.42, 0.5);
      for (const z of [WHEELS[1], WHEELS[0]]) s.absarc(z, 0.4, ARCH, PI - dip, dip, true);
      const outline = [
        [2.38, 0.5], [2.43, 0.94], [2.36, 1.1], [1.66, 1.26], [1.02, 1.93], [0.82, 2.0], [-2.26, 2.02], [-2.41, 1.92],
        [-2.46, 0.62]
      ];
      for (const [z, y] of outline) s.lineTo(z, y);
    }, HALF * 2, paint, [HALF, 0, 0], turned, 0.05
  );

  for (const s of [-1, 1]) {
    /** A piece of sheet metal or glass on this side of the van. */
    const plate = (pts: [number, number][], c: THREE.Material | string, out = 0) => {
      slab(
        k,
        q => { pts.forEach(([z, y], i) => (i ? q.lineTo(z, y) : q.moveTo(z, y))); },
        0.012, c, [s * (side + out) + 0.006, 0, 0], turned, 0
      );
    };

    plate([[-2.4, 0.89], [2.36, 0.89], [2.36, 1.03], [-2.4, 1.03]], cream);

    if (s > 0)
      plate(
        [[0.42, 0.56], [1.02, 0.56], [1.06, 0.72], [1.2, 0.86], [1.52, 0.9], [1.52, 1.3], [0.42, 1.3]],
        shiny('#a8764a', 0.6),
        0.004
      );

    plate([[0.46, 1.36], [1.5, 1.36], [1.04, 1.86], [0.46, 1.86]], glass, 0.006);

    // gaps around the doors, the rail of the sliding one, handles
    for (const [z, y0, y1] of [[0.4, 0.54, 1.92], [1.54, 0.92, 1.3], [-0.82, 0.54, 1.92]] as V3[])
      k.box(0.014, y1 - y0, 0.012, dark, [s * side, (y0 + y1) / 2, z]);
    k.box(0.02, 0.022, 1.45, '#5f6f6d', [s * (side + 0.004), 1.19, -1.62]);
    k.box(0.03, 0.03, 0.13, chrome, [s * (side + 0.012), 1.24, 0.56], [0, 0, 0], 1);
    k.box(0.03, 0.03, 0.13, chrome, [s * (side + 0.012), 1.24, 0.24], [0, 0, 0], 1);

    // rust, worst over the back wheels
    const r = rng(s > 0 ? 5 : 8);

    for (const z of WHEELS)
      for (let i = 0; i < 9; i++) {
        const a = 0.25 + (i / 8) * (PI - 0.5), far = ARCH + 0.02 + r() * 0.06;
        const big = 0.022 + r() * 0.04;
        k.cyl(
          big, big * 0.9, 0.012, rust, [s * side, 0.4 + Math.sin(a) * far, z + Math.cos(a) * far], [0, 0, PI / 2], 8
        );
      }

    for (let i = 0; i < 12; i++)
      k.box(0.012, 0.02 + r() * 0.05, 0.05 + r() * 0.12, rust, [
        s * side, 0.51 + r() * 0.02, -2.3 + r() * 0.35 + (i % 3) * 1.75
      ]);
    k.box(0.1, 0.2, 0.13, dark, [s * (side + 0.11), 1.45, 1.5], [0, s * 0.2, 0], 1);
    rod(k, [s * side, 1.38, 1.48], [s * (side + 0.09), 1.42, 1.5], 0.012, dark);

    for (const z of WHEELS) {
      const lost = s > 0 && z < 0;
      k.cyl(0.355, 0.355, 0.23, '#26282b', [s * 0.86, 0.355, z], [0, 0, PI / 2], 34);
      k.cyl(0.215, 0.2, 0.02, lost ? '#6b5a4c' : chrome, [s * 0.98, 0.355, z], [0, 0, s * -PI / 2], 26);
      if (lost)
        for (let i = 0; i < 5; i++)
          k.ball(0.018, 0.018, 0.018, dark, [
            s * 0.995, 0.355 + Math.sin(i * 1.257) * 0.09, z + Math.cos(i * 1.257) * 0.09
          ]);
      else k.cyl(0.07, 0.09, 0.03, chrome, [s * 0.995, 0.355, z], [0, 0, s * -PI / 2], 18);
    }

    // lights. One of them has yellowed, one is held together with tape.
    k.cyl(0.095, 0.095, 0.03, s > 0 ? '#e9dfae' : '#eef2f0', [s * 0.7, 0.93, 2.47], [PI / 2, 0, 0], 24);
    ringOf(k, 0.1, 0.012, chrome, [s * 0.7, 0.93, 2.485]);
    k.box(0.09, 0.05, 0.02, '#d98a2c', [s * 0.88, 0.8, 2.45], [0, s * 0.3, 0], 1);
    k.box(0.1, 0.26, 0.03, '#a8322a', [s * 0.86, 1.02, -2.52], [0, 0, 0], 1);
    if (s < 0) k.box(0.12, 0.05, 0.034, '#c9c4b4', [s * 0.86, 1.04, -2.521], [0, 0, 0.3]);
  }

  // front and back
  k.box(1.66, 0.012, 0.9, glass, [0, 1.63, 1.385], [0.81, 0, 0]);
  for (const x of [-0.42, 0.3]) rod(k, [x, 1.33, 1.75], [x + 0.36, 1.6, 1.49], 0.007, dark, 6);
  k.box(1.06, 0.2, 0.03, dark, [0, 0.93, 2.47], [0, 0, 0], 1);
  for (let i = 0; i < 4; i++) k.box(1.04, 0.012, 0.02, chrome, [0, 0.86 + i * 0.046, 2.487]);
  for (const z of [2.52, -2.55]) k.box(1.9, 0.14, 0.1, chrome, [0, 0.55, z], [0, 0, z > 0 ? 0.012 : -0.02], 1);
  for (const s of [-1, 1]) k.box(0.62, 0.46, 0.012, glass, [s * 0.4, 1.6, -2.485], [-0.05, 0, 0], 1);
  k.box(0.012, 1.3, 0.012, dark, [0, 1.26, -2.505]);
  k.box(0.34, 0.16, 0.012, '#e9e6da', [0, 0.78, -2.525]);

  // a vent and a rack on the roof
  k.box(0.42, 0.09, 0.42, cream, [0, 2.11, -0.5], [0, 0, 0], 1);
  for (const z of [0.35, -1.0, -2.0]) rod(k, [-0.8, 2.13, z], [0.8, 2.13, z], 0.014, chrome);
  for (const s of [-1, 1]) rod(k, [s * 0.8, 2.13, 0.45], [s * 0.8, 2.13, -2.1], 0.014, chrome);
  if (!o.says) return;

  // somebody painted this by hand
  const art = picture('van' + o.says, 1000, 340, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.lineCap = x.lineJoin = 'round';
    x.textAlign = 'center';
    x.font = '800 158px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif';

    [...o.says!].forEach((c, i, all) => {
      const px = 120 + (i / (all.length - 1)) * (w - 420);
      const py = 190 + Math.sin(i * 1.9) * 12;
      x.save();
      x.translate(px, py);
      x.rotate(Math.sin(i * 2.7) * 0.09);
      x.lineWidth = 16;
      x.strokeStyle = '#2a2440';
      x.strokeText(c, 0, 0);
      x.fillStyle = ['#f2c14e', '#e8604c', '#f7efe0', '#7fd1c0'][i % 4];
      x.fillText(c, 0, 0);
      x.restore();
    });

    // two stick figures, holding hands
    const person = (px: number, c: string, hair: string) => {
      x.strokeStyle = c;
      x.lineWidth = 11;
      x.beginPath();
      x.moveTo(px, 150);
      x.lineTo(px, 232);
      x.lineTo(px - 24, 300);
      x.moveTo(px, 232);
      x.lineTo(px + 24, 300);
      x.moveTo(px - 42, 204);
      x.lineTo(px, 172);
      x.lineTo(px + 42, 204);
      x.stroke();
      x.fillStyle = '#f7efe0';
      x.beginPath();
      x.arc(px, 112, 34, 0, 7);
      x.fill();
      x.stroke();
      x.fillStyle = hair;
      x.beginPath();
      x.arc(px, 100, 38, PI * 1.02, PI * 1.98);
      x.fill();
    };

    person(w - 188, '#2a2440', o.hair || '#3a2a20');
    person(w - 96, '#2a2440', '#1d1613');
  });

  art.transparent = true;
  for (const s of [-1, 1])
    k.mesh(new THREE.PlaneGeometry(2.2, 0.75), art, [s * (side + 0.02), 1.5, -1.0], [0, (s * PI) / 2, 0]).castShadow =
      false;
}

/** What you see outside of a home: a podium, a hospital, the police. And what went wrong. */
export const PUBLIC: Record<string, Thing> = {
  // in public
  podium: {
    size: [0.66, 1.42, 0.55],
    kind: 'solid',
    at: 'left',
    hold: 'two',
    make(k) {
      const w = '#6e4733', d = '#54331f';
      k.box(0.56, 0.06, 0.44, d, [0, 0.03, 0], [0, 0, 0], 1);
      k.box(0.48, 0.98, 0.36, w, [0, 0.54, 0]);
      for (const x of [-0.12, 0.12]) k.box(0.18, 0.72, 0.012, '#7f553d', [x, 0.56, 0.183], [0, 0, 0], 1);
      k.box(0.66, 0.045, 0.5, d, [0, 1.07, -0.01], [0.2, 0, 0], 1);
      k.box(0.6, 0.03, 0.02, d, [0, 1.045, 0.24]);
      k.box(0.21, 0.004, 0.28, PAPER, [-0.04, 1.103, -0.02], [0.2, 0.03, 0]);
      tube(k, [[0.2, 1.1, -0.06], [0.2, 1.26, -0.08], [0.16, 1.34, -0.13]], 0.0065, INK);
      k.mesh(blob(0.018, 0.034, 0.018, 2.2, 7), INK, [0.15, 1.36, -0.145], [0.6, 0, 0.4]);
    },
  },
  microphone: {
    size: [0.34, 1.52, 0.34],
    kind: 'solid',
    at: 'front',
    hold: 'one',
    grip: { p: [0, 0.11, 0], out: 0.018 },
    make(k, o) {
      const s = k.metal('#4a4d52', 0.35);

      const head = (y: number, z: number, r: V3) => {
        const g = new THREE.Group(), old = k.g;
        k.g = g;
        k.mesh(blob(0.032, 0.036, 0.032, 2.05, 10), k.metal('#8f959a', 0.55), [0, 0.03, 0]);
        k.cyl(0.034, 0.034, 0.008, INK, [0, 0.004, 0], [0, 0, 0], 20);
        k.cyl(0.021, 0.0145, 0.16, INK, [0, -0.08, 0], [0, 0, 0], 16);
        k.g = old;
        k.add(g, [0, y, z], r);
      };

      if (o.place === 'hand') {
        head(0.2, 0, [0, 0, 0]);
        return;
      }
      k.cyl(0.15, 0.17, 0.022, INK, [0, 0.011, 0], [0, 0, 0], 30);
      k.cyl(0.011, 0.011, 1.32, s, [0, 0.67, 0], [0, 0, 0], 12);
      k.cyl(0.018, 0.018, 0.06, INK, [0, 1.33, 0], [0, 0, 0], 12);
      head(1.44, 0.03, [0.9, 0, 0]);
      tube(
        k, [[0, 1.28, 0.01], [0.05, 0.9, 0.05], [0.03, 0.3, 0.06], [0.14, 0.02, 0.14], [0.3, 0.008, 0.05]], 0.004, INK
      );
    },
  },
  casket: {
    size: [2.05, 0.98, 0.76],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k) {
      const w = shiny('#6e3f26', 0.25), b = k.metal('#d2a548', 0.25);
      k.box(1.9, 0.34, 0.6, '#3a2c33', [0, 0.17, 0], [0, 0, 0], 1);
      for (let i = 0; i < 16; i++) k.box(0.1, 0.32, 0.02, '#453540', [-0.88 + i * 0.117, 0.165, 0.302], [0, 0, 0], 1);
      k.mesh(blob(1.0, 0.15, 0.34, 7, 18), w, [0, 0.49, 0]);
      k.box(2.02, 0.03, 0.7, b, [0, 0.62, 0], [0, 0, 0], 0);
      k.mesh(blob(1.0, 0.13, 0.34, 4.2, 18, (q, d) => {
        if (d.y < 0) q.y *= 0.2;
      }), w, [0, 0.65, 0]);
      k.box(0.012, 0.13, 0.66, '#4e2a18', [0.08, 0.71, 0]);
      for (const x of [-0.62, 0, 0.62]) {
        for (const q of [-0.13, 0.13]) k.ball(0.022, 0.022, 0.014, b, [x + q, 0.5, 0.345]);
        k.cyl(0.0125, 0.0125, 0.3, b, [x, 0.475, 0.372], [0, 0, PI / 2], 12);
      }
      const r = rng(6), cs = ['#f6f1e6', '#f3dfe4', '#fbf8f0', '#e9c7d0'];

      for (let i = 0; i < 38; i++) {
        const a = i * 2.4, q = Math.sqrt(i / 38), x = Math.sin(a) * q * 0.34 - 0.18;
        const z = Math.cos(a) * q * 0.16;
        k.mesh(blob(0.042, 0.034, 0.042, 2.2, 6), cs[i % 4], [x, 0.8 + (1 - q) * 0.1, z + 0.02], [r(), r() * 6, r()]);
        if (i % 2)
          k.mesh(blob(0.02, 0.07, 0.006, 2, 6), '#5f8a54', [x * 1.25 + 0.04, 0.79, z * 1.5 + 0.02], [
            Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2
          ]);
      }
    },
  },
  hospitalbed: {
    size: [1.02, 1.0, 2.2],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k, o) { hospitalBed(k, o.color || '#9fc4c8'); },
  },
  monitor: {
    size: [0.5, 1.5, 0.5],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k) {
      const s = k.metal('#b9bfc2', 0.35);
      k.cyl(0.013, 0.013, 1.12, s, [0, 0.6, 0]);

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        rod(k, [0, 0.07, 0], [Math.sin(a) * 0.2, 0.045, Math.cos(a) * 0.2], 0.01, s);
        k.ball(0.022, 0.022, 0.022, INK, [Math.sin(a) * 0.2, 0.022, Math.cos(a) * 0.2]);
      }

      k.box(0.24, 0.02, 0.16, s, [0, 0.72, 0.02]);
      k.box(0.42, 0.33, 0.1, '#e3e7e6', [0, 1.3, 0], [0, 0, 0], 1);
      const l = heartScreen(k, 0.36, 0.25, [0, 1.31, 0.052]);
      for (let i = 0; i < 4; i++)
        k.ball(0.009, 0.009, 0.005, [GREEN, '#e9e9e9', '#e9e9e9', RED][i], [-0.12 + i * 0.045, 1.165, 0.053]);
      tube(k, [[0.17, 1.2, 0.03], [0.24, 0.98, 0.05], [0.14, 0.76, 0.06], [0.2, 0.55, 0.12]], 0.0045, '#5a8f96');
      tube(k, [[0.15, 1.18, 0.03], [0.2, 0.94, 0.08], [0.1, 0.78, 0.08], [0.12, 0.5, 0.15]], 0.004, RED);
      return l;
    },
  },
  wheelchair: {
    size: [0.66, 0.94, 0.98],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k) {
      const s = k.metal('#8f969b', 0.3), c = cloth('#2f4a66', 0.8);

      for (const q of [-1, 1]) {
        ringOf(k, 0.275, 0.018, INK, [q * 0.29, 0.29, -0.08], [0, PI / 2, 0]);
        ringOf(k, 0.24, 0.006, s, [q * 0.32, 0.29, -0.08], [0, PI / 2, 0]);

        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * PI;
          rod(
            k, [q * 0.29, 0.29 - Math.cos(a) * 0.26, -0.08 - Math.sin(a) * 0.26],
            [q * 0.29, 0.29 + Math.cos(a) * 0.26, -0.08 + Math.sin(a) * 0.26], 0.0018, s, 4
          );
        }

        ringOf(k, 0.07, 0.016, INK, [q * 0.24, 0.085, 0.34], [0, PI / 2, 0]);
        rod(k, [q * 0.24, 0.12, 0.34], [q * 0.24, 0.44, 0.3], 0.011, s);
        rod(k, [q * 0.24, 0.44, 0.3], [q * 0.24, 0.44, -0.24], 0.011, s);
        rod(k, [q * 0.24, 0.2, -0.2], [q * 0.24, 0.92, -0.27], 0.011, s);
        rod(k, [q * 0.24, 0.92, -0.27], [q * 0.24, 0.9, -0.38], 0.016, INK);
        k.box(0.055, 0.032, 0.32, INK, [q * 0.25, 0.655, 0.0], [0, 0, 0], 1);
        rod(k, [q * 0.24, 0.44, 0.13], [q * 0.24, 0.64, 0.13], 0.01, s);
        rod(k, [q * 0.2, 0.44, 0.3], [q * 0.17, 0.1, 0.5], 0.01, s);
        k.box(0.13, 0.014, 0.15, INK, [q * 0.12, 0.09, 0.52], [-0.12, 0, 0], 1);
      }

      k.box(0.44, 0.04, 0.42, c, [0, 0.455, 0.06], [0, 0, 0], 1);
      k.box(0.44, 0.4, 0.03, c, [0, 0.69, -0.24], [-0.09, 0, 0], 1);
    },
  },
  walker: {
    size: [0.62, 0.88, 0.52],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k) {
      const s = k.metal('#b9bfc2', 0.28);
      for (const q of [-1, 1]) {
        tube(
          k,
          [
            [q * 0.29, 0.05, 0.22], [q * 0.27, 0.7, 0.16], [q * 0.265, 0.85, 0.08], [q * 0.265, 0.86, -0.08],
            [q * 0.27, 0.72, -0.16], [q * 0.29, 0.05, -0.22]
          ],
          0.0135, s
        );

        rod(k, [q * 0.265, 0.856, -0.07], [q * 0.265, 0.856, 0.07], 0.019, INK);
        rod(k, [q * 0.283, 0.38, 0.185], [q * 0.283, 0.38, -0.185], 0.009, s);
        for (const z of [-0.22, 0.22]) k.ball(0.036, 0.034, 0.036, z > 0 ? '#c9d84a' : INK, [q * 0.29, 0.034, z]);
      }
      for (const y of [0.42, 0.66]) rod(k, [-0.277, y, 0.17], [0.277, y, 0.17], 0.011, s);
    },
  },
  cane: {
    size: [0.16, 0.9, 0.05],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    grip: { p: [0.06, 0.885, 0], s: 0.76 },
    make(k) {
      const w = shiny('#7a4a2c', 0.35);
      tube(
        k,
        [
          [0.0, 0.02, 0], [0, 0.5, 0], [0, 0.8, 0], [0.018, 0.87, 0], [0.065, 0.885, 0], [0.105, 0.86, 0],
          [0.112, 0.82, 0]
        ],
        0.0125, w, false, 40
      );
      k.cyl(0.0165, 0.0185, 0.045, INK, [0, 0.023, 0], [0, 0, 0], 12);
    },
  },
  van: { size: [2.1, 2.15, 5.1], kind: 'solid', at: 'outside', hold: 'two', make: van },
  sign: {
    size: [1.5, 0.72, 0.2],
    kind: 'solid',
    at: 'left',
    hold: 'two',
    wall: true,
    make(k, o) {
      // the big one that hangs out front of a restaurant
      const words = o.says || 'OPEN', g = new THREE.Group(), old = k.g;

      const face = picture('sign' + words, 900, 380, (x, w, h) => {
        x.fillStyle = '#f6ead0';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#a8342a';
        x.lineWidth = 10;
        x.beginPath();
        x.roundRect(34, 34, w - 68, h - 68, 34);
        x.stroke();
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        const size = Math.min(190, 1180 / words.length);
        x.font = `800 ${size}px "Avenir Next Condensed", "Arial Narrow", Atkinson, sans-serif`;
        x.fillStyle = '#5a1c17';
        x.fillText(words, w / 2 + 6, h / 2 - 12);
        x.fillStyle = '#c23b2e';
        x.fillText(words, w / 2, h / 2 - 18);
        x.fillStyle = '#3f7480';
        x.font = '700 38px Atkinson, sans-serif';
        x.fillText('F A M I L Y   K I T C H E N', w / 2, h - 82);
      });

      k.g = g;
      k.box(1.5, 0.64, 0.07, '#7a2a22', [0, 0.32, 0], [0, 0, 0], 1);
      k.mesh(new THREE.PlaneGeometry(1.42, 0.58), face, [0, 0.32, 0.0362]);
      const bulb = k.emit('#ffd98a', 1.25);
      for (let i = 0; i < 17; i++)
        for (const y of [0.022, 0.618]) k.ball(0.0125, 0.0125, 0.0125, bulb, [-0.72 + i * 0.09, y, 0.038]);
      for (let i = 1; i < 7; i++)
        for (const s of [-1, 1]) k.ball(0.0125, 0.0125, 0.0125, bulb, [s * 0.728, 0.022 + i * 0.085, 0.038]);
      if (o.place !== 'wall') for (const s of [-1, 1]) k.box(0.05, 0.6, 0.03, '#5a4636', [s * 0.5, 0.3, -0.05]);
      k.g = old;
      if (o.place === 'wall') k.add(g, [0, 0, 0.04]);
      else k.add(g, [0, 0.012, 0], [-0.17, 0, 0]);
    },
  },
  /** It used to stand on a post by the street. Now it's on a table, in pieces. */
  mailbox: {
    size: [0.62, 0.27, 0.4],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      const metal = new THREE.MeshStandardMaterial({
        color: '#5f7f92', metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide
      });
      const edge = k.metal('#3f5563', 0.4);
      const box = new THREE.Group(), old = k.g;
      k.g = box;
      // half a pipe on a tray, with a dent in the top
      const top = new THREE.CylinderGeometry(0.095, 0.095, 0.4, 26, 10, true, -PI / 2, PI);
      const at = top.getAttribute('position'), q = new THREE.Vector3();
      for (let i = 0; i < at.count; i++) {
        // turned so that it lies along x and the round side is up
        q.fromBufferAttribute(at, i);
        const dent = Math.exp(-(((q.y - 0.06) / 0.05) ** 2)) * Math.max(0, q.z) * 0.36;
        at.setXYZ(i, q.y, q.z - dent, q.x);
      }
      top.computeVertexNormals();
      k.mesh(top, metal, [0, 0.095, 0]);
      for (const s of [-1, 1]) k.box(0.4, 0.095, 0.004, metal, [0, 0.0475, s * 0.095]);
      k.box(0.4, 0.004, 0.19, metal, [0, 0.002, 0]);
      k.box(0.36, 0.003, 0.18, '#26333c', [0, 0.006, 0]);
      const end = new THREE.CircleGeometry(0.095, 24, 0, PI);
      k.mesh(end, metal, [0.2, 0.095, 0], [0, PI / 2, 0]);
      k.box(0.003, 0.095, 0.19, metal, [0.2, 0.0475, 0]);
      k.g = old;
      k.add(box, [-0.06, 0.004, -0.05], [0, -0.6, 0]);

      // the little door came off
      const door = new THREE.Group();
      k.g = door;
      k.mesh(new THREE.CircleGeometry(0.095, 24, 0, PI), metal, [0, 0.095, 0]);
      k.box(0.19, 0.095, 0.003, metal, [0, 0.0475, 0]);
      k.ball(0.012, 0.012, 0.012, edge, [0, 0.165, 0.01]);
      k.g = old;
      k.add(door, [0.17, 0.004, 0.12], [-1.42, 0, 0.5]);

      // and so did the flag, and a piece of the post
      const red = shiny('#d2281e', 0.4);
      k.box(0.12, 0.004, 0.02, red, [-0.17, 0.005, 0.15], [0, 0.35, 0]);
      k.box(0.055, 0.004, 0.052, red, [-0.112, 0.005, 0.13], [0, 0.35, 0]);
      k.box(0.09, 0.09, 0.2, '#8a6a4a', [0.24, 0.045, -0.09], [0, 0.7, 0]);
      for (let i = 0; i < 5; i++)
        rod(k, [0.02 + i * 0.03, 0.004, 0.17], [0.035 + i * 0.03, 0.004, 0.185 - (i % 2) * 0.03], 0.003, edge, 6);
    },
  },
  /** A folding chair somebody put a name on. The person isn't here. */
  namechair: {
    size: [0.48, 0.92, 0.5],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k, o) {
      const words = o.says || 'RESERVED', c = '#efe9dc';
      for (const s of [-1, 1]) {
        k.box(0.035, 0.9, 0.035, c, [s * 0.2, 0.45, -0.19], [-0.08, 0, 0], 1);
        k.box(0.035, 0.45, 0.035, c, [s * 0.2, 0.225, 0.19], [0.05, 0, 0], 1);
      }
      k.box(0.45, 0.04, 0.43, c, [0, 0.45, 0], [0, 0, 0], 1);
      k.box(0.41, 0.36, 0.022, c, [0, 0.71, -0.21], [-0.08, 0, 0], 1);
      const name = picture('namechair-' + words, 420, 260, (x, w, h) => {
        x.fillStyle = '#fffdf5';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#c9a24a';
        x.lineWidth = 9;
        x.strokeRect(14, 14, w - 28, h - 28);
        x.fillStyle = '#2b3040';
        x.textAlign = 'center';
        x.font = `700 ${Math.min(120, 560 / words.length)}px "Snell Roundhand", "Savoye LET", Georgia, serif`;
        x.fillText(words, w / 2, h * 0.62);
      });
      k.mesh(new THREE.PlaneGeometry(0.36, 0.223), name, [0, 0.72, -0.192], [-0.08, 0, 0]);
    },
  },
  policecar: {
    size: [2.0, 1.95, 4.35],
    kind: 'solid',
    at: 'outside',
    hold: 'two',
    make(k) {
      k.put('c_car_police', 0, 0, 0, 1, 0);
      const r = k.emit('#ff3a34', 1), b = k.emit('#3f7dff', 1), g = new THREE.Group();
      const old = k.g;
      k.g = g;
      k.box(0.34, 0.12, 0.2, r, [-0.27, 0, 0], [0, 0, 0], 1);
      k.box(0.34, 0.12, 0.2, b, [0.27, 0, 0], [0, 0, 0], 1);
      k.g = old;
      k.add(g, [0, 1.86, 0.1]);
      const R = r.color.clone(), B = b.color.clone();

      return (_, t) => {
        const q = (t * 1.9) % 1;
        const on = (a: number) => (q > a && q < a + 0.12) || (q > a + 0.2 && q < a + 0.32) ? 2.6 : 0.16;
        r.color.copy(R).multiplyScalar(on(0));
        b.color.copy(B).multiplyScalar(on(0.5));
      };
    },
  },
  // what went wrong
  brokenglass: {
    size: [0.72, 0.05, 0.6],
    kind: 'solid',
    at: 'floor',
    hold: 'two',
    make(k) {
      const g = clear('#d6eef2', 0.62), r = rng(12);
      for (let i = 0; i < 30; i++) {
        const a = i * 2.4, q = Math.sqrt(i / 30) * 0.32;
        const s = 0.05 * (1 - q * 1.7) + 0.012;
        slab(
          k, h => {
            const n = 3 + (i % 2);
            for (let j = 0; j < n; j++) {
              const b = (j / n) * PI * 2 + r(), R = s * (0.6 + r() * 0.8);
              j ? h.lineTo(Math.cos(b) * R, Math.sin(b) * R) : h.moveTo(Math.cos(b) * R, Math.sin(b) * R);
            }
          }, 0.004, g, [Math.sin(a) * q, 0.006, Math.cos(a) * q * 0.85], [-PI / 2 + (r() - 0.5) * 0.35, 0, r() * 6], 0
        );
      }
      lathe(
        k, [[0, 0], [0.036, 0], [0.04, 0.01], [0.042, 0.045], [0.038, 0.05], [0.034, 0.012], [0, 0.01]], g,
        [0.05, 0.0, 0.02], [0.0, 0, 0], 11
      );
    },
  },
  /** Your blue mug, in five pieces, in what was going to be your tea. */
  brokenmug: {
    size: [0.8, 0.2, 0.62],
    kind: 'solid',
    at: 'floor',
    hold: 'two',
    make(k) {
      const tea = new THREE.MeshPhysicalMaterial({
        color: '#a8682c', roughness: 0.05, transparent: true, opacity: 0.74, clearcoat: 1
      });
      const pool = k.mesh(new THREE.CircleGeometry(1, 56), tea, [0, 0.003, 0], [-PI / 2, 0, 0]);
      const at = pool.geometry.getAttribute('position');
      for (let i = 1; i < at.count; i++) {
        const a = Math.atan2(at.getY(i), at.getX(i));
        const far = 1 + 0.15 * Math.sin(a * 3 + 0.6) + 0.1 * Math.sin(a * 5 + 2) + 0.05 * Math.sin(a * 9);
        at.setXY(i, Math.cos(a) * 0.37 * far, Math.sin(a) * 0.27 * far);
      }
      pool.castShadow = false;
      for (const [x, z, r] of [[-0.35, 0.16, 0.022], [0.36, 0.13, 0.026], [0.3, -0.2, 0.014], [-0.31, -0.17, 0.016]])
        k.mesh(new THREE.CircleGeometry(r, 18), tea, [x, 0.003, z], [-PI / 2, 0, 0]).castShadow = false;

      // Each piece is a slice of the same round wall: blue outside, lighter inside, broken at the top. A good bit bigger
      // than a real mug, so you can tell what it was from the door.
      const blue = shiny('#2459b8', 0.22), inside = shiny('#dbe7f7', 0.35), R = 0.105;
      const piece = (from: number, wide: number, high: number, jag: number) => {
        for (const [radius, m] of [[R, blue], [R - 0.009, inside]] as [number, THREE.Material][]) {
          const g = new THREE.CylinderGeometry(radius, radius * 0.95, high, 16, 4, true, from, wide);
          const p = g.getAttribute('position');
          for (let q = 0; q < p.count; q++) {
            const y = p.getY(q), a = Math.atan2(p.getX(q), p.getZ(q));
            if (y > high / 2 - 0.001) p.setY(q, y - jag * (0.5 + 0.5 * Math.sin(a * 4.3 + from * 5)));
          }
          m.side = THREE.DoubleSide;
          k.mesh(g, m, [0, high / 2, 0]);
        }
      };
      const lay = (x: number, z: number, r: V3, build: () => void) => {
        const g = new THREE.Group(), old = k.g;
        k.g = g;
        build();
        k.g = old;
        // however it's turned, it lies on the floor
        g.rotation.set(...r);
        g.updateMatrixWorld(true);
        k.add(g, [x, 0.003 - new THREE.Box3().setFromObject(g, true).min.y, z]);
      };

      // the biggest one still stands: the bottom, one side, and the handle
      lay(-0.12, -0.03, [0, 0.3, 0], () => {
        k.cyl(R * 0.94, R * 0.94, 0.012, blue, [0, 0.006, 0], [0, 0, 0], 26);
        k.cyl(R * 0.84, R * 0.84, 0.013, inside, [0, 0.007, 0], [0, 0, 0], 26);
        piece(-1.6, 6.28, 0.06, 0.03);
        piece(-2.75, 2.35, 0.2, 0.07);
        ringOf(k, 0.05, 0.0155, blue, [-R - 0.008, 0.1, 0], [0, 0, PI / 2], PI).scale.set(1, 1.1, 1);
      });
      // the other four lie around it, and you see the light side of two of them
      lay(0.15, 0.03, [-1.15, 0.5, 0], () => piece(-0.75, 1.5, 0.16, 0.06));
      lay(0.34, 0.06, [2.3, -0.7, -0.15], () => piece(-0.62, 1.24, 0.13, 0.05));
      lay(-0.33, 0.06, [-1.2, -0.6, 0], () => piece(-0.6, 1.2, 0.12, 0.05));
      lay(0.02, 0.24, [2.4, 0.5, 0.1], () => piece(-0.55, 1.1, 0.12, 0.05));
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, far = 0.17 + (i % 3) * 0.055;
        k.box(0.018, 0.009, 0.013, i % 3 ? blue : inside, [Math.cos(a) * far, 0.007, Math.sin(a) * far * 0.7], [0.2, a, 0.1]);
      }
    },
  },
  spill: {
    size: [0.8, 0.09, 0.56],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k, o) {
      const m = new THREE.MeshPhysicalMaterial({
        color: o.says === 'tea' ? '#a8682c' : o.color || '#7a1f30',
        roughness: 0.06,
        transparent: true,
        opacity: 0.86,
        clearcoat: 1
      });

      const c = k.mesh(new THREE.CircleGeometry(1, 44), m, [0.06, 0.004, 0.03], [-PI / 2, 0, 0]);
      const P = c.geometry.getAttribute('position');

      for (let i = 1; i < P.count; i++) {
        const a = Math.atan2(P.getY(i), P.getX(i));
        const R = 1 + 0.17 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 5) + 0.06 * Math.sin(a * 9 + 2);
        P.setXY(i, Math.cos(a) * 0.25 * R, Math.sin(a) * 0.17 * R);
      }

      c.castShadow = false;
      for (const [x, z, r] of [[-0.24, 0.14, 0.02], [-0.3, 0.04, 0.012], [0.35, -0.12, 0.018], [0.33, 0.18, 0.011]]) {
        const d = k.mesh(new THREE.CircleGeometry(r, 16), m, [x, 0.004, z], [-PI / 2, 0, 0]);
        d.castShadow = false;
      }

      if (o.says === 'tea') return;
      lathe(
        k,
        [[0, 0], [0.034, 0], [0.036, 0.008], [0.043, 0.11], [0.04, 0.11], [0.033, 0.01], [0, 0.01]],
        clear('#e6f0f2', 0.45),
        [-0.2, 0.043, -0.05],
        [0, 0.5, -PI / 2 + 0.02]
      );
    },
  },
  mess: {
    size: [1.7, 0.3, 1.1],
    kind: 'solid',
    at: 'floor',
    hold: 'two',
    make(k, o) {
      const r = rng(o.seed + 3);
      const cs = [TEAL, RED, MUSTARD, '#8a6fa0', GREEN, CREAM];

      if (o.place === 'table' || o.place === 'counter') {
        // crumpled paper, crumbs, markers without caps, and something that got spilled
        k.mesh(blob(0.13, 0.004, 0.09, 2.6, 12, (q, d) => { q.x *= 1 + 0.18 * Math.sin(d.z * 5); }), '#8a5a34', [
          0.1, 0.003, 0.05
        ]);
        for (let i = 0; i < 4; i++)
          k.box(0.2, 0.002, 0.27, PAPER, [(r() - 0.5) * 0.42, 0.004 + i * 0.0022, (r() - 0.5) * 0.14], [0, r() * 3, 0]);

        for (let i = 0; i < 4; i++)
          k.mesh(
            blob(0.034, 0.03, 0.034, 2.1, 6, (q, d) => {
              q.multiplyScalar(1 + 0.22 * Math.sin(d.x * 11 + d.y * 7 + i));
            }),
            PAPER,
            [(r() - 0.5) * 0.56, 0.032, (r() - 0.5) * 0.3]
          );

        for (let i = 0; i < 5; i++)
          rod(
            k, [(r() - 0.5) * 0.5, 0.018, (r() - 0.5) * 0.26], [(r() - 0.5) * 0.5, 0.018, (r() - 0.5) * 0.26], 0.0065,
            cs[i], 8
          ).scale.y = 0.42;
        for (let i = 0; i < 16; i++)
          k.ball(0.004, 0.003, 0.004, '#c98a4a', [(r() - 0.5) * 0.6, 0.004, (r() - 0.5) * 0.34]);
        mug(k, MUSTARD, [-0.24, 0, 0.08]);
        return;
      }

      for (let i = 0; i < 6; i++) {
        const x = (r() - 0.5) * 1.35, z = (r() - 0.5) * 0.8, s = 0.12 + r() * 0.08;
        k.mesh(
          blob(s, 0.03 + r() * 0.025, s * 0.72, 2.4, 12, (q, d) => {
            q.y += 0.018 * Math.sin(d.x * 5 + i) * Math.cos(d.z * 4 + i);
          }),
          cloth(cs[i % 6], 0.95, 0.1),
          [x, 0.03, z],
          [0, r() * 6, 0]
        );
        if (i % 2)
          k.mesh(blob(0.032, 0.022, 0.11, 2.4, 7), cloth(cs[i % 6], 0.95, 0.1), [x + s * 0.8, 0.026, z + s * 0.3], [
            0, r() * 3, 0
          ]);
      }

      for (let i = 0; i < 7; i++)
        k.box(0.075, 0.075, 0.075, cs[(i + 2) % 5], [(r() - 0.5) * 1.5, 0.038, (r() - 0.5) * 0.95], [0, r() * 3, 0], 1);
      for (let i = 0; i < 4; i++)
        k.box(0.2, 0.002, 0.27, PAPER, [(r() - 0.5) * 1.4, 0.004 + i * 0.002, (r() - 0.5) * 0.9], [0, r() * 3, 0]);
      shoe(k, 0.55, 0.32, '#c9574a', 1.2);
      mug(k, MUSTARD, [-0.62, 0, 0.36]);
      k.box(0.17, 0.035, 0.23, '#6a4a78', [-0.35, 0.018, -0.36], [0, 0.6, 0]);
    },
  },
};

/** The bed in a hospital or a nursing home, used by those rooms too. */
export function hospitalBed(k: Kit, blanket: string) {
  const s = k.metal('#b9bfc2', 0.35);
  k.box(0.94, 0.07, 2.0, '#d5dadb', [0, 0.36, 0], [0, 0, 0], 1);
  k.box(0.92, 0.14, 1.94, '#f4f3ee', [0, 0.47, 0], [0, 0, 0], 1);
  k.box(0.97, 0.1, 1.24, blanket, [0, 0.53, 0.36], [0, 0, 0], 1);
  k.box(0.975, 0.045, 0.2, '#fbfaf5', [0, 0.572, -0.2], [0, 0, 0], 1);
  k.mesh(blob(0.32, 0.075, 0.19, 2.5, 12, (q, d) => {
    const e = Math.max(Math.abs(d.x), Math.abs(d.z));
    q.y *= 1 - 0.3 * e * e;
  }), '#fbfaf5', [0, 0.6, -0.72]);
  for (const z of [-1.0, 1.0]) {
    k.box(0.98, z < 0 ? 0.56 : 0.4, 0.05, '#d9c7a8', [0, z < 0 ? 0.68 : 0.52, z], [0, 0, 0], 1);
    k.box(0.6, 0.05, 0.056, s, [0, z < 0 ? 0.86 : 0.64, z], [0, 0, 0], 1);
  }

  for (const q of [-1, 1]) {
    for (const y of [0.62, 0.76]) rod(k, [q * 0.5, y, -0.74], [q * 0.5, y, 0.1], 0.0125, s);
    for (const z of [-0.74, -0.32, 0.1]) rod(k, [q * 0.5, 0.4, z], [q * 0.5, 0.76, z], 0.0125, s);
    for (const z of [-0.84, 0.84]) {
      rod(k, [q * 0.4, 0.09, z], [q * 0.4, 0.34, z], 0.018, s);
      ringOf(k, 0.042, 0.018, INK, [q * 0.4, 0.06, z], [0, PI / 2, 0]);
    }
  }
}

/** A heartbeat drawing itself across a dark screen. */
export function heartScreen(k: Kit, w: number, h: number, p: V3, r: V3 = [0, 0, 0]): Live {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 180;
  const x = c.getContext('2d')!, t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  x.fillStyle = '#0c1719';
  x.fillRect(0, 0, 256, 180);
  const o = k.mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: t }),
    p, r);
  o.castShadow = false;
  o.userData.live = true;
  let px = 0, ly = 74, ly2 = 142, shown = -1;

  return (dt, T) => {
    const nx = (px + dt * 92) % 256, ph = (T * 1.12) % 1;
    x.fillStyle = '#0c1719';
    x.fillRect(px, 0, 15, 180);
    if (nx < 15) x.fillRect(0, 0, 15, 180);

    const y =
      74 -
      (
        ph < 0.06 ? ph * 900 :
        ph < 0.1 ? 54 - (ph - 0.06) * 2200 :
        ph < 0.14 ? -34 + (ph - 0.1) * 850 :
        ph > 0.3 && ph < 0.42 ? Math.sin(((ph - 0.3) / 0.12) * PI) * 12 :
        0
      );

    const y2 = 142 - 16 * Math.max(0, Math.sin(ph * PI * 2)) ** 1.5;
    x.lineWidth = 3;

    if (nx > px) {
      x.strokeStyle = '#6fe0a8';
      x.beginPath();
      x.moveTo(px, ly);
      x.lineTo(nx, y);
      x.stroke();
      x.strokeStyle = '#ffd67a';
      x.beginPath();
      x.moveTo(px, ly2);
      x.lineTo(nx, y2);
      x.stroke();
    }

    const n = 96 + (Math.floor(T / 4) % 3);
    if (n !== shown || (nx > 176 && px <= 176)) shown = n;
    x.fillStyle = '#0c1719';
    x.fillRect(192, 4, 60, 34);
    x.fillStyle = '#6fe0a8';
    x.font = '700 30px AtkinsonMono, monospace';
    x.fillText(String(n), 198, 32);
    px = nx;
    ly = y;
    ly2 = y2;
    t.needsUpdate = true;
  };
}
