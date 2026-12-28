import * as THREE from 'three';
import { blob } from './puppet';
import { cloth, Kit, Mark } from './kit';
import { canvasTex, planks } from './looks';
import { crowdScene } from './figures';
import { coatHooks, group, kidDrawing, lightSwitch, print, shade, trashBin } from './parts';
import { mark, seat } from './homes';
import type { B } from './sets';
import { put } from './things';

/** Bigger places with rows of seats, shelves or windows going by. */
const PI = Math.PI, INK = '#24262c';

/** A row of cinema-style chairs, drawn in one go. */
function seatRows(k: Kit, at: { x: number; y?: number; z: number; yaw: number }[], c: string) {
  const parts: [THREE.BufferGeometry, string, [number, number, number], number][] = [
    [blob(0.23, 0.045, 0.22, 3.2, 4), c, [0, 0.43, 0.02], 0],
    [blob(0.23, 0.26, 0.035, 3.2, 4), c, [0, 0.74, -0.2], -0.12],
    [new THREE.BoxGeometry(0.42, 0.03, 0.03), '#3a3d42', [0, 0.36, 0], 0],
    [new THREE.BoxGeometry(0.035, 0.38, 0.32), '#3a3d42', [-0.2, 0.19, 0], 0],
    [new THREE.BoxGeometry(0.035, 0.38, 0.32), '#3a3d42', [0.2, 0.19, 0], 0]
  ];
  for (const [g, col, p, rx] of parts)
    for (const a of at) {
      const o = k.mesh(
        g,
        col,
        [
          a.x + p[0] * Math.cos(a.yaw) + p[2] * Math.sin(a.yaw), (a.y || 0) + p[1],
          a.z - p[0] * Math.sin(a.yaw) + p[2] * Math.cos(a.yaw)
        ],
        [rx, a.yaw, 0]
      );
      o.rotation.order = 'YXZ';
    }
}

export const HALLS: Record<string, B> = {
  chapel(k) {
    k.room(7.8, 6, 3.6, '#d3c5ae', k.wood('#7a5a42'), {
      holes: [[3.3, 0, 0.82, 2.1, '#6b4c38', { look: 'panel', behind: 'home' }]],
      wains: '#6b4c38',
      trim: '#a8865c'
    });

    for (const x of [-2.2, 0, 2.05]) {
      const cs = x ? ['#c9604a', '#e2b04a', '#4f7f92', '#6f9a6a'] : ['#e2b04a', '#4f6f9a', '#c9604a', '#e9dcc0'];
      const w = 0.72, h = 1.7;
      k.box(w + 0.14, h + 0.14, 0.05, '#8a6a4a', [x, 2.1, -2.97]);

      k.mesh(
        new THREE.CylinderGeometry((w + 0.14) / 2, (w + 0.14) / 2, 0.05, 28, 1, false, 0, PI),
        '#8a6a4a',
        [x, 2.1 + (h + 0.14) / 2, -2.97],
        [PI / 2, PI / 2, 0]
      );

      const mats = cs.map(c => k.glows(new THREE.MeshBasicMaterial({ color: c }), 0.42, 0.95));

      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 7; j++)
          k.box(w / 3 - 0.022, h / 6 - 0.022, 0.01, mats[(i + j * 2) % 4], [
            x - w / 3 + (i * w) / 3, 1.38 + (j * h) / 6 + 0.02 - (j === 6 ? 0.03 : 0), -2.94
          ]).castShadow = false;
    }

    k.box(1.9, 0.16, 1.3, '#6b4c38', [0, 0.08, -2.15], [0, 0, 0], 0);
    put(k, 'podium', [-0.95, 0.16, -1.95], 0.25, 0.92);

    for (const s of [-1, 1]) {
      k.cyl(0.13, 0.1, 0.5, '#efe9dc', [s * 1.45, 0.25, -2.2]);
      for (let i = 0; i < 14; i++) {
        k.mesh(
          blob(0.07, 0.055, 0.07, 2.2, 6),
          ['#f4efe4', '#e8d9e0', '#d9a9b4'][i % 3],
          [s * 1.45 + Math.sin(i * 2.4) * 0.2, 0.62 + (i % 4) * 0.09, -2.2 + Math.cos(i * 2.4) * 0.2],
          [i, i, 0]
        );
        if (i % 3 === 0)
          k.mesh(
            blob(0.025, 0.09, 0.006, 2, 5),
            '#6f9a54',
            [s * 1.45 + Math.sin(i * 2.4) * 0.26, 0.66, -2.2 + Math.cos(i * 2.4) * 0.24],
            [0.6, i, 0.4]
          );
      }
    }

    for (const s of [-1, 1])
      for (let r = 0; r < 2; r++) {
        const z = 0.62 + r * 1.15, x = s * 2.3, w = 2.2;
        k.box(w, 0.055, 0.42, '#7d5a42', [x, 0.43, z], [0, 0, 0], 0);
        k.box(w, 0.5, 0.045, '#7d5a42', [x, 0.72, z + 0.21], [-0.1, 0, 0]);
        k.box(w + 0.06, 0.05, 0.09, '#6b4c38', [x, 0.97, z + 0.235], [0, 0, 0], 1);
        for (const q of [-1, 1]) k.box(0.055, 0.98, 0.52, '#6b4c38', [x + q * (w / 2), 0.49, z + 0.04], [0, 0, 0], 1);
        for (let i = 0; i < 3; i++)
          k.box(0.13, 0.03, 0.18, ['#7a3a34', '#3a4a5c'][i % 2], [x - 0.6 + i * 0.6, 0.47, z + 0.05], [0, i, 0], 1);
      }

    k.box(0.95, 0.012, 5, '#8c3f38', [0, 0.006, 0.4]);
    for (const s of [-1, 1]) k.box(0.03, 0.014, 5, '#c9a869', [s * 0.42, 0.007, 0.4]);

    // His picture, on an easel
    for (const s of [-1, 1])
      k.cyl(0.012, 0.012, 1.25, '#5a3c2a', [0.95 + s * 0.16, 0.62 + 0.16, -2.0], [-0.1, 0, s * 0.1], 8);
    k.frame(0.95, 1.12, -1.93, 0.5, 0.6, 8, -0.12);

    for (const s of [-1, 1])
      for (const q of [0, 0.16]) {
        k.cyl(0.02, 0.02, 0.3 - q, '#f4efe0', [s * 0.42 + s * q, 0.31 - q / 2, -1.72]);
        const f = k.mesh(blob(0.011, 0.026, 0.011, 2, 5), k.emit('#ffc26a', 1.6), [s * 0.42 + s * q, 0.49 - q, -1.72]);
        f.castShadow = false;
      }

    k.light([0, 1.25, -1.35], '#ffca8a', 2.6, 4, 0.8);
    for (const x of [-1.15, 1.15]) k.pendant(x, 2.75, -0.6, '#8a6a4a', true, 0.8);

    return k.done({
      view: 'none',
      seats: [
        seat(1.6, 0.6, -2.6, 0.45), seat(-1.6, 0.6, 2.6, 0.45), seat(2.3, 0.6, -2.6, 0.45),
        { ...seat(-1.5, 1.75, 2.75, 0.45), last: true }
      ],
      marks: [mark(0.05, -0.5), mark(1.05, -0.62, -0.3), mark(-1.0, -0.62, 0.3), mark(1.95, -0.85, -0.45)],
      cam: { pos: [0, 1.66, 4.6], look: [0, 1.1, -0.7], fov: 35 },
      amb: 'chapel',
      spots: {
        table: { x: 1.6, z: 0.62, y: 0.46, r: 0.5 },
        counter: { x: -0.95, z: -1.95, y: 1.24, r: 0.2 },
        bed: { x: 1.8, z: 0.62, y: 0.46, r: 0.5 },
        back: { x: 0.12, z: -2.28, y: 0.16, r: 0.35 },
        left: { x: -2.35, z: -1.35, r: 0.8 },
        right: { x: 2.3, z: -1.5, r: 0.8 },
        floor: { x: 0.0, z: 0.9, r: 0.8 },
        front: { x: 0, z: 1.1, r: 0.6 },
        wall: { x: 1.1, z: 0, y: 2.0 }
      }
    });
  },
  classroom(k) {
    k.paint = { wood: '#c39a6d', blue: '#d9833f', yellow: '#d9b04a' };
    k.room(7.4, 5.2, 2.9, '#d8cfae', k.tex(k.tiles('#b9a88d', '#ad9c80', 8), 1.9, 1.3, 0.55), {
      holes: [[3.0, 0, 0.9, 2.1, '#8d5f41', { behind: 'work' }], [-3.0, 0.9, 1.1, 1.4, 'win']]
    });
    k.box(3.3, 1.35, 0.06, '#7a5a42', [0, 1.62, -2.56]);

    print(
      k, 'blackboard', 3.14, 1.2, [0, 1.62, -2.525], (x, W, H) => {
        x.fillStyle = '#2f4a40';
        x.fillRect(0, 0, W, H);
        x.globalAlpha = 0.07;
        x.fillStyle = '#ffffff';
        for (let i = 0; i < 26; i++) x.fillRect((i * 173) % W, (i * 71) % H, 150, 12);
        x.globalAlpha = 0.9;
        x.fillStyle = '#eef1e2';
        x.strokeStyle = '#eef1e2';
        x.font = '700 48px Atkinson';
        x.fillText('Plants eat light.', 46, 78);
        x.font = '600 30px Atkinson';
        x.fillText('7 x 8 = 56', 60, 150);
        x.fillText('Field trip: Friday!', 60, 214);
        x.lineWidth = 4;
        const cx = W * 0.72, cy = H * 0.58;
        x.beginPath();
        x.moveTo(cx, cy + 110);
        x.lineTo(cx, cy - 20);
        x.stroke();

        for (const [a, b] of [[-1, 60], [1, 40], [-1, 10], [1, -10]]) {
          x.beginPath();
          x.ellipse(cx + a * 38, cy + b, 36, 14, a * -0.4, 0, 7);
          x.stroke();
        }

        x.strokeStyle = '#f0d27a';
        x.beginPath();
        x.arc(W * 0.92, H * 0.2, 26, 0, 7);
        x.stroke();

        for (let i = 0; i < 8; i++) {
          const q = (i / 8) * PI * 2;
          x.beginPath();
          x.moveTo(W * 0.92 + Math.cos(q) * 34, H * 0.2 + Math.sin(q) * 34);
          x.lineTo(W * 0.92 + Math.cos(q) * 48, H * 0.2 + Math.sin(q) * 48);
          x.stroke();
        }
      }, { px: 260 }
    );

    k.box(3.2, 0.03, 0.08, '#8a6a4a', [0, 1.0, -2.5]);

    for (let i = 0; i < 4; i++)
      k.cyl(
        0.008, 0.008, 0.07, ['#ffffff', '#f0d27a', '#e8a0a0', '#ffffff'][i], [-0.9 + i * 0.12, 1.025, -2.49],
        [0, 0, PI / 2], 7
      );

    k.box(0.14, 0.035, 0.05, '#3a3d42', [0.9, 1.03, -2.49], [0, 0, 0], 1);
    k.desk(1.65, -1.45, 0, 1.35, '#a97c54', false);
    k.mesh(blob(0.048, 0.05, 0.048, 2.1, 8), '#c23f34', [1.36, 0.8, -1.32]);
    k.books(1.75, 0.753, -1.55, 5);
    put(k, 'papers', [1.42, 0.753, -1.45], 0.2, 0.9);
    put(k, 'coffee', [2.12, 0.753, -1.28], 1, 0.95);
    k.cyl(0.05, 0.07, 0.03, INK, [2.12, 0.765, -1.62]);
    k.mesh(blob(0.115, 0.115, 0.115, 2, 12), '#4f86a0', [2.12, 0.92, -1.62]);

    for (let i = 0; i < 5; i++)
      k.mesh(
        blob(0.04, 0.03, 0.006, 2, 6),
        '#7fa35a',
        [2.12 + Math.sin(i * 1.4) * 0.1, 0.92 + Math.cos(i * 2) * 0.05, -1.62 + Math.cos(i * 1.4) * 0.1],
        [0, i * 1.4, 0]
      );

    const pupil = (x: number, z: number, n: number) => {
      k.box(0.6, 0.03, 0.42, '#d9b483', [x, 0.56, z], [0, 0, 0], 0);
      k.box(0.52, 0.1, 0.36, '#8f979b', [x, 0.49, z]);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) k.cyl(0.012, 0.012, 0.55, '#6a6d70', [x + a * 0.26, 0.28, z + b * 0.17], [0, 0, 0], 8);
      k.put('f_chair_stool_wood', x, z + 0.45, 0, 0.75);
      if (n % 2) put(k, 'book', [x - 0.1, 0.576, z], 0.3, 0.75);
      else kidPage(k, x, 0.577, z);
      if (n === 1) put(k, 'backpack', [x + 0.42, 0, z + 0.2], 0.5, 0.75, { color: '#c9574a' });
    };

    pupil(-1.95, 0.0, 0);
    pupil(1.95, 0.35, 1);
    pupil(-2.05, 1.35, 2);
    for (const [x, r] of [[-0.62, 0.12], [0.5, -0.08], [-1.5, 0.25]]) k.put('f_chair_B_wood', x, -1.12, r, 0.92);
    for (let i = 0; i < 8; i++) kidDrawing(k, -1.6 + i * 0.45, 2.56, -2.588, 0.27, 0.23, i);
    k.shelfUnit(-3.45, -0.85, PI / 2, 1.0, 1.1, '#c39a6d');
    k.plant(-3.45, -0.85, 0.55, 1.12);
    put(k, 'clock', [2.12, 1.98, -2.57], 0, 0.85);
    lightSwitch(k, 2.45, -2.6);

    // The skeleton in the corner
    skeleton(k, -2.2, -2.2);
    coatHooks(k, 3.66, 1.25, -0.4, [], 0.2);
    trashBin(k, 2.45, -2.25, '#5d7a68', 0.36);
    k.tube(-1.5, 2.84, -0.2, 1.6, '#f6f2e2', 0.75);
    k.tube(1.5, 2.84, -0.2, 1.6, '#f6f2e2', 0.75);

    return k.done({
      view: 'trees',
      seats: [seat(-0.6, -1.0, 0.12, 0.37), seat(0.5, -1.0, -0.08, 0.37), seat(-1.47, -1.0, 0.25, 0.37)],
      marks: [mark(0, -0.25), mark(1.05, -0.45, -0.25), mark(-1.05, -0.35, 0.25), mark(2.6, -0.5, -0.5)],
      cam: { pos: [0, 1.6, 4.4], look: [0, 0.98, -0.6], fov: 35 },
      amb: 'room',
      spots: {
        table: { x: 1.35, z: -1.3, y: 0.753, r: 0.5 },
        counter: { x: 1.35, z: -1.3, y: 0.753, r: 0.5 },
        bed: { x: 1.35, z: -1.3, y: 0.753, r: 0.5 },
        left: { x: -2.9, z: 0.4, r: 0.7 },
        right: { x: 2.85, z: -0.8, r: 0.7 },
        floor: { x: 0.55, z: 0.75, r: 0.9 },
        back: { x: -2.0, z: -1.8, r: 0.7 },
        wall: { x: 2.05, z: 0, y: 2.1 },
        // on the front of the blackboard, on the right
        chart: { x: 1.04, z: -2.5, y: 2.24 }
      }
    });
  },
  store(k, o) {
    k.paint = { wood: '#a98158' };
    k.room(7.8, 5.4, 2.9, '#dcd8c8', k.tex(k.tiles('#d9d6ca', '#c6c9c0', 8), 2, 1.4, 0.35), {
      holes: [[3.0, 0, 1.3, 2.15, '#8f979b', { look: 'sliding', behind: 'out' }]]
    });
    const cs = ['#c9563f', '#e2b04a', '#4f7f92', '#6f9a6a', '#f0e8d6', '#7a5a8a', '#d98a4a'];

    const baking = o.prop === 'baking';
    const rack = (x: number, z: number, ry: number, w: number, h: number) => group(k, [x, 0, z], ry, () => {
      k.box(w, h, 0.05, '#c9c4b6', [0, h / 2, -0.2]);
      for (const s of [-1, 1]) k.box(0.03, h, 0.42, '#d5d1c4', [s * w / 2, h / 2, 0]);
      for (let i = 0; i < 4; i++) {
        const y = 0.12 + i * 0.42;
        k.box(w, 0.03, 0.4, '#e6e1d3', [0, y, 0]);
        k.box(w, 0.045, 0.008, '#f4f1e6', [0, y + 0.002, 0.204]);
        for (let q = -w / 2 + 0.2; q < w / 2 - 0.1; q += 0.42)
          k.box(0.07, 0.034, 0.004, i % 2 ? '#c9483a' : '#f0c04c', [q, y + 0.002, 0.21]);
        let q = -w / 2 + 0.07;

        // in the baking aisle the shelves at the height of your eyes are full of flour and sugar
        if (baking && !ry && i > 0) {
          const [word, c] = i === 3 ? ['FLOUR', '#2f62b5'] : i === 2 ? ['SUGAR', '#d2436a'] : ['CAKE MIX', '#a85a2a'];
          for (; q < w / 2 - 0.2; q += 0.245) bakingBag(k, q + 0.11, y + 0.015, 0.05, word, c);
          continue;
        }

        while (q < w / 2 - 0.12) {
          const c = cs[Math.floor(k.r() * 7)], n = 1 + Math.floor(k.r() * 3);
          const ww = 0.09 + k.r() * 0.07, hh = 0.14 + k.r() * 0.18, round = hh > 0.24;
          const tone = shade(c, 0.86 + k.r() * 0.2);

          for (let j = 0; j < n && q < w / 2 - 0.1; j++) {
            const X = q + ww / 2;
            if (round) {
              k.cyl(ww * 0.42, ww * 0.42, hh, tone, [X, y + 0.015 + hh / 2, 0.06], [0, 0, 0], 12);
              k.cyl(ww * 0.43, ww * 0.43, hh * 0.45, '#f6f1e2', [X, y + 0.015 + hh / 2, 0.06], [0, 0, 0], 12);
            } else {
              k.box(ww * 0.9, hh, 0.16, tone, [X, y + 0.015 + hh / 2, 0.06]);
              k.box(ww * 0.62, hh * 0.32, 0.004, '#f6f1e2', [X, y + 0.015 + hh * 0.6, 0.142]);
            }
            q += ww + 0.012;
          }

          q += k.r() > 0.88 ? 0.16 : 0.02;
        }
      }
    });

    rack(-1.35, -2.42, 0, 3.4, 1.85);
    rack(1.2, -2.42, 0, 1.5, 1.85);
    rack(-3.55, -0.6, PI / 2, 2.8, 1.75);
    if (baking) {
      // lower than usual, so it's in the picture
      for (const x of [-1.95, -0.75]) k.cyl(0.004, 0.004, 0.72, '#8f979b', [x, 2.58, -2.0], [0, 0, 0], 5);
      k.sign('9  BAKING', -1.35, 2.08, -2.0, 1.45, 0.34, '#2c5a4a', '#f4efe2');
    } else {
      for (const x of [-1.55, -1.15]) k.cyl(0.004, 0.004, 0.42, '#8f979b', [x, 2.86, -2.0], [0, 0, 0], 5);
      k.sign('9', -1.35, 2.45, -2.0, 0.5, 0.42, '#2c5a4a', '#f4efe2');
    }
    k.sign('2 FOR $5', 0.35, 1.98, -2.18, 0.42, 0.2, '#c9483a', '#fff4dc');

    // Checkout
    group(k, [2.7, 0, -0.45], -0.35, () => {
      k.box(1.9, 0.9, 0.65, '#7d9a96', [0, 0.46, 0], [0, 0, 0], 0);
      k.box(1.2, 0.03, 0.42, INK, [-0.3, 0.925, 0.02]);
      k.box(2.0, 0.05, 0.1, '#c9a071', [0, 0.94, 0.3], [0, 0, 0], 1);
      k.box(0.36, 0.24, 0.32, '#3a3d42', [0.62, 1.05, 0.02], [0, 0, 0], 1);
      k.box(0.26, 0.17, 0.02, k.emit('#9fd0c8', 0.9), [0.58, 1.27, 0.08], [-0.25, 0, 0]);
      k.box(0.03, 0.12, 0.03, INK, [0.6, 1.18, 0.02]);
      k.box(0.09, 0.05, 0.13, INK, [0.24, 0.975, 0.24], [-0.4, 0, 0], 1);
      for (let i = 0; i < 8; i++)
        k.box(0.05, 0.1, 0.02, cs[i % 7], [-0.86 + (i % 4) * 0.06, 0.55 + Math.floor(i / 4) * 0.16, 0.345]);
      k.cyl(0.014, 0.014, 0.6, '#8f979b', [-0.85, 1.22, -0.15], [0, 0, 0], 8);

      k.box(
        0.2, 0.16, 0.06,
        k.glows(new THREE.MeshBasicMaterial({ color: '#ffe9b0' }), 1.3, 1.05),
        [-0.85, 1.58, -0.15], [0, 0, 0], 1
      );
    });

    // A cart somebody left
    cart(k, -2.35, 0.75, 0.6);
    for (let i = 0; i < 3; i++) {
      k.box(0.44, 0.24, 0.32, '#b98a5a', [2.05, 0.12 + i * 0.245, -2.25], [0, 0.05 * i, 0]);
    }
    for (const x of [-1.6, 1.4]) k.tube(x, 2.86, -0.7, 1.8, '#f3f6f0', 1.05, 0.2);
    k.box(1.4, 0.014, 0.9, '#3a4a4f', [3.0, 0.007, -2.0], [0, 0, 0], 0);

    return k.done({
      view: 'lot',
      floor: { x: 0.05, z: 0.1, yaw: 1.2 },
      seats: [seat(0, 0, 0, 0.1), seat(0.6, 0, 0, 0.1)],
      marks: [mark(-0.1, -0.5), mark(0.9, -0.7, -0.25), mark(-1.15, -0.6, 0.25), mark(1.85, -1.15, -0.4)],
      cam: { pos: [0, 1.66, 4.6], look: [0, 1.0, -0.6], fov: 35 },
      amb: 'store',
      spots: {
        table: { x: 2.35, z: -0.32, y: 0.94, r: 0.6 },
        counter: { x: 2.35, z: -0.32, y: 0.94, r: 0.6 },
        bed: { x: 2.35, z: -0.32, y: 0.94, r: 0.6 },
        left: { x: -2.2, z: -0.9, r: 0.8 },
        right: { x: 1.9, z: 0.6, r: 0.8 },
        floor: { x: 0.7, z: 0.75, r: 1 },
        back: { x: -1.2, z: -1.75, r: 0.9 },
        wall: { x: 2.1, z: 0, y: 2.4 }
      }
    });
  },
  stage(k, o) {
    k.floor(10, 6.4, k.tex(planks('#7a5740', 12, 21), 2.6, 1.7, 0.5), 0);
    k.box(10, 3.7, 0.12, '#4f5d68', [0, 1.85, -3.06]);
    for (let i = 0; i < 33; i++) k.box(0.07, 3.5, 0.05, i % 2 ? '#a67f58' : '#94704c', [-4.8 + i * 0.3, 1.8, -2.98]);
    k.box(10.1, 0.12, 0.22, '#2c353d', [0, 3.72, -3.0]);
    k.box(10, 0.14, 0.05, '#2c353d', [0, 0.07, -2.95]);

    // People step out from behind these
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++) {
        k.box(0.9, 3.5, 0.08, '#3a4650', [s * (3.95 + i * 0.35), 1.75, -1.9 + i * 1.5]);
        for (let j = 0; j < 3; j++)
          k.box(0.06, 3.4, 0.03, '#8a6a4a', [s * (3.65 + i * 0.35 + j * 0.3), 1.72, -1.84 + i * 1.5]);
      }

    put(k, 'podium', [-1.95, 0, -0.45], 0.3, 1);
    put(k, 'microphone', [1.75, 0, -0.35], -0.3, 1);
    put(k, 'piano', [3.05, 0, -1.95], -0.42, 1);
    k.put('f_chair_stool', -2.9, -1.7, 0, 1);

    for (let i = 0; i < 2; i++) {
      group(k, [-3.1 + i * 0.75, 0, -2.3], 0.2 - i * 0.3, () => {
        k.cyl(0.012, 0.012, 1.05, INK, [0, 0.52, 0], [0, 0, 0], 8);
        k.box(0.46, 0.32, 0.012, INK, [0, 1.12, 0.02], [-0.35, 0, 0]);
        k.box(0.4, 0.26, 0.003, '#f4efe3', [0, 1.125, 0.032], [-0.35, 0, 0]);

        for (let j = 0; j < 3; j++)
          k.cyl(
            0.009, 0.009, 0.34, INK, [Math.sin(j * 2.1) * 0.12, 0.08, Math.cos(j * 2.1) * 0.12],
            [Math.cos(j * 2.1) * 1.15, 0, -Math.sin(j * 2.1) * 1.15], 6
          );
      });
    }

    if (o.time === 'night') {
      // a bare bulb on a stand, off to the side so it never ends up right over somebody's head
      k.cyl(0.015, 0.015, 1.65, '#2a2a2c', [-1.32, 0.83, -2.0]);
      k.cyl(0.17, 0.2, 0.03, '#2a2a2c', [-1.32, 0.02, -2.0]);
      k.ball(0.055, 0.07, 0.055, k.emit('#ffdf9f', 1.7), [-1.32, 1.72, -2.0]).castShadow = false;
      k.light([-1.2, 1.75, -1.6], '#ffcf8a', 5, 7, 1);
    }

    k.light([-1.8, 3.2, 1.2], '#fff1dc', 5, 6.5, 1);
    k.light([1.8, 3.2, 1.2], '#fff1dc', 5, 6.5, 1);
    const mk: Mark[] = [
      mark(0, -0.3), mark(0.95, -0.55, -0.2), mark(-0.95, -0.55, 0.2), mark(2.16, -0.95, -0.3),
      mark(-1.85, -1.35, 0.3), mark(0.5, -1.5, -0.1), mark(-0.45, -1.75, 0.1), mark(1.72, -1.75, -0.2),
      mark(-0.95, -2.35, 0.2)
    ];

    return k.done({
      indoor: true,
      wallZ: -2.95,
      gapZ: -3.0,
      seats: [seat(0, 0.3, 0, 0.1), seat(0.8, 0.2, -0.1, 0.1)],
      marks: mk,
      from: [{ x: -4.7, z: -1.25 }, { x: 4.7, z: -1.25 }],
      cam: { pos: [0, 1.72, 5.4], look: [0, 1.12, -0.6], fov: 36 },
      est: { pos: [0, 3.2, 10.5], look: [0, 1.3, -0.6] },
      amb: 'theatre',
      spots: {
        counter: { x: 2.95, z: -1.95, y: 1.15, r: 0.4 },
        left: { x: -2.6, z: 0.4, r: 1 },
        right: { x: 2.7, z: 0.1, r: 1 },
        floor: { x: 0.8, z: 0.75, r: 1.2 },
        back: { x: -0.2, z: -2.2, r: 1.2 },
        wall: { x: 0.6, z: 0, y: 2.2 }
      }
    });
  },
  /**
   * The same hall from the other side: you're up at the podium, and everybody is looking at you. People you know are
   * solid, the rest are made of light. Nine seats in one row are empty.
   */
  townhall(k) {
    const D = 13, back = -D / 2 - 2.4, wall = '#7f8f98';
    k.floor(13, D + 3, k.tex(k.tiles('#5a646c', '#545e66', 8), 3.6, 4, 0.95), -2.2);
    k.box(13, 4.2, 0.12, wall, [0, 2.1, back]);

    for (const s of [-1, 1]) {
      const w = k.box(0.12, 4.2, D + 3, wall, [s * 6.5, 2.1, -2.2]);
      w.castShadow = false;
      for (let i = 0; i < 6; i++) k.box(0.06, 3.0, 0.9, '#a98158', [s * 6.42, 1.9, 1.4 - i * 1.9], [0, 0, 0], 0);
    }

    for (let i = 0; i < 9; i++)
      k.box(0.9, 1.1, 0.05, i % 2 ? '#8d9da6' : '#97a7b0', [-5.4 + i * 1.35, 2.9, back + 0.08]);
    k.gapZ = back;
    k.door(-4.4, 1.7, 2.3, back, '#6b5a48', '#d9dcd6', { look: 'double', behind: 'work', wall });
    k.door(4.4, 1.7, 2.3, back, '#6b5a48', '#d9dcd6', { look: 'double', behind: 'work', wall });
    k.sign('EXIT', -4.4, 2.72, back + 0.1, 0.5, 0.2, '#2f8a58', '#f4fff6', true);
    k.sign('EXIT', 4.4, 2.72, back + 0.1, 0.5, 0.2, '#2f8a58', '#f4fff6', true);
    put(k, 'clock', [0, 3.0, back + 0.12], 0, 1.7);

    // Rows of seats, an aisle down the middle, rising toward the back
    const seats: { x: number; y: number; z: number; yaw: number; row: number }[] = [];

    for (let r = 0; r < 8; r++) {
      const z = -0.55 - r * 0.94, y = Math.max(0, r - 1) * 0.13;
      if (y) k.box(11.4, y, 0.96, '#4c555c', [0, y / 2, z - 0.04]);
      for (const s of [-1, 1])
        for (let i = 0; i < 8; i++) {
          const x = s * (0.72 + i * 0.56);
          seats.push({ x, y, z, yaw: Math.atan2(-x, 5.4 - z) * 0.75, row: r });
        }
    }

    seatRows(k, seats, '#6a3a40');
    const named = [{ x: -1.28, row: 2 }, { x: 1.84, row: 3 }, { x: 3.52, row: 1 }, { x: -2.96, row: 1 }];
    const gone = (s: any) => s.row === 4 && s.x > 0.5;
    const mine = (s: any) => named.some(n => n.row === s.row && Math.abs(n.x - s.x) < 0.05);
    const full = seats.filter(s => !gone(s) && !mine(s));
    const c = crowdScene(full.map(s => ({ x: s.x, y: s.y, z: s.z + 0.02, yaw: s.yaw })),
      true, 0, 0, 11, 0.36);
    c.g.userData.noscan = c.g.userData.live = true;
    k.g.add(c.g);
    const u = c.lights[0].u;
    u.uMix.value = 0.34;
    u.uSize.value = 0.8;
    u.uT.value = 1;
    k.ups.push((_, t) => { u.uTime.value = t; });
    for (const s of seats.filter(gone)) k.box(0.2, 0.003, 0.27, '#f4efe3', [s.x, s.y + 0.478, s.z], [0, 0.2, 0]);

    // The podium, and the microphone that's on
    k.box(0.66, 0.035, 0.44, '#54331f', [0, 1.02, 3.42], [0.24, 0, 0], 1);
    k.box(0.5, 1.0, 0.3, '#6e4733', [0, 0.5, 3.36]);
    k.box(0.21, 0.004, 0.27, '#fbf8ee', [-0.08, 1.05, 3.42], [0.24, 0.05, 0]);
    for (let i = 0; i < 7; i++)
      k.box(0.15 - (i === 3 ? 0.06 : 0), 0.0015, 0.006, '#5a5e66', [-0.085, 1.0795 - i * 0.0062, 3.34 + i * 0.025], [
        0.24, 0.05, 0
      ]);

    k.mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          [[0.17, 1.0, 3.3], [0.17, 1.16, 3.3], [0.13, 1.25, 3.38]].map(q => new THREE.Vector3(
            ...(q as [number, number, number])
          ))
        ),
        16, 0.007, 7
      ),
      INK
    );

    k.mesh(blob(0.021, 0.034, 0.021, 2.1, 8), INK, [0.12, 1.268, 3.4], [-0.9, 0, 0.3]);
    k.ball(0.006, 0.006, 0.006, k.emit('#ff5a4a', 1.6), [0.17, 1.075, 3.309]);
    for (const x of [-2.6, 2.6]) for (const z of [0.4, -4.2]) k.tube(x, 3.9, z, 2.2, '#f2f5ee', 1.15);
    const spot = [mark(-2.6, 1.05, 0.55), mark(2.5, 0.95, -0.55), mark(-3.6, 0.6, 0.6), mark(3.6, 0.6, -0.6)];

    return k.done({
      own: ['podium', 'microphone', 'crowd'],
      indoor: true,
      view: 'none',
      gaps: [],
      midZ: -2.2,
      seats: named.map(n => {
        const s = seats.find(q => q.row === n.row && Math.abs(q.x - n.x) < 0.05)!;
        return seat(s.x, s.z, s.yaw, s.y + 0.47);
      }),
      marks: spot,
      arrive: id => {
        const at = { emiko: 0, tunde: 1, farah: 2, luis: 3 }[id];
        if (at === undefined) return null;
        const n = named[at];
        const s = seats.find(q => q.row === n.row && Math.abs(q.x - n.x) < 0.05)!;
        return { x: s.x, z: s.z, yaw: s.yaw, h: s.y + 0.47 };
      },
      cam: { pos: [0, 1.72, 4.75], look: [0, 0.96, -1.4], fov: 44 },
      est: { pos: [3.4, 3.1, 6.4], look: [0, 0.9, -2.4] },
      amb: 'theatre',
      keyX: -1.4,
      spots: {
        table: { x: 0.1, z: 3.42, y: 1.05, r: 0.2 },
        counter: { x: 0.1, z: 3.42, y: 1.05, r: 0.2 },
        left: { x: -3.2, z: 1.3, r: 0.9 },
        right: { x: 3.2, z: 1.3, r: 0.9 },
        floor: { x: 1.2, z: 1.3, r: 1.2 },
        back: { x: 0, z: 0.4, r: 1 },
        front: { x: 1.4, z: 1.7, r: 0.9 }
      }
    });
  },
  platform(k) {
    k.floor(12, 5.2, k.tex(k.tiles('#a7a396', '#9d998c', 8), 3.8, 1.7, 0.8), 0);
    k.box(12, 0.012, 0.32, '#e2b43f', [0, 0.008, 2.1]);
    for (let i = 0; i < 60; i++)
      k.cyl(
        0.02, 0.022, 0.012, '#c99a30', [-5.8 + (i % 30) * 0.4, 0.018, 2.02 + Math.floor(i / 30) * 0.13], [0, 0, 0], 8
      );
    k.box(12, 3.1, 0.15, k.tex(k.tiles('#d9dcd2', '#d2d6cb', 16), 3.2, 1.05, 0.35), [0, 1.55, -2.6]);
    k.box(12, 0.32, 0.17, '#8c3f38', [0, 1.95, -2.6]);
    k.box(12, 0.05, 0.18, '#6a2f2a', [0, 1.77, -2.6]);
    k.sign('PENN  &  FIFTH', -0.2, 1.95, -2.5, 2.2, 0.34, '#f4efe2', '#2c2a2a');
    k.box(12, 0.12, 0.6, '#7d8a86', [0, 3.04, -2.3]);

    for (const x of [-3.5, 3.5]) {
      k.box(0.42, 3.1, 0.42, '#7d8a86', [x, 1.55, -0.7], [0, 0, 0], 1);
      k.box(0.5, 0.18, 0.5, '#5f6b68', [x, 0.09, -0.7]);
      k.box(0.44, 0.2, 0.44, '#8c3f38', [x, 1.95, -0.7]);
    }

    k.box(1.9, 0.07, 0.42, '#8a6346', [0.2, 0.45, -1.85], [0, 0, 0], 1);
    k.box(1.9, 0.36, 0.05, '#8a6346', [0.2, 0.8, -2.07], [-0.1, 0, 0], 1);
    for (const s of [-1, 1]) k.box(0.06, 0.45, 0.4, '#4a4d50', [0.2 + s * 0.8, 0.22, -1.85]);
    k.box(0.03, 0.14, 0.38, '#4a4d50', [0.2, 0.54, -1.85]);

    // Vending machine
    k.box(0.9, 1.85, 0.66, '#c9563f', [-2.25, 0.93, -2.12], [0, 0, 0], 0);
    k.box(0.64, 1.25, 0.01, k.glows(new THREE.MeshBasicMaterial({ color: '#cfe6ea' }), 1.0, 0.95), [
      -2.33, 1.12, -1.787
    ]).castShadow = false;

    for (let j = 0; j < 4; j++) {
      k.box(0.62, 0.015, 0.012, '#8f979b', [-2.33, 0.62 + j * 0.3, -1.778]);
      for (let i = 0; i < 5; i++)
        k.box(
          0.08, 0.17, 0.014, ['#e2b04a', '#4f7f92', '#6f9a6a', '#c9483a', '#7a5a8a'][(i + j * 2) % 5],
          [-2.57 + i * 0.12, 0.72 + j * 0.3, -1.776], [0, 0, 0], 0
        );
    }

    k.box(0.12, 0.3, 0.014, INK, [-1.9, 1.2, -1.785], [0, 0, 0], 1);
    k.box(0.09, 0.05, 0.004, k.emit('#7fe0b0', 1.1), [-1.9, 1.29, -1.776]);
    k.box(0.46, 0.14, 0.02, INK, [-2.33, 0.24, -1.783], [0, 0, 0], 1);
    trashBin(k, 1.75, -2.0, '#4d5f5a', 0.62);

    print(k, 'metro', 0.9, 0.62, [2.35, 1.35, -2.515], (x, W, H) => {
      x.fillStyle = '#f4f2ea';
      x.fillRect(0, 0, W, H);
      x.lineWidth = 7;
      x.lineCap = 'round';

      [
        ['#c9483a', [[20, 40], [110, 60], [180, 140], [250, 150]]],
        ['#3f7f86', [[30, 160], [110, 120], [160, 60], [240, 30]]], ['#e2a63a', [[20, 100], [140, 100], [250, 90]]]
      ].forEach(([c, p]: any) => {
        x.strokeStyle = c;
        x.beginPath();
        p.forEach((q: number[], i: number) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])));
        x.stroke();

        for (const q of p) {
          x.fillStyle = '#ffffff';
          x.beginPath();
          x.arc(q[0], q[1], 5, 0, 7);
          x.fill();
        }
      });
    });

    k.box(0.96, 0.68, 0.03, '#6a6d70', [2.35, 1.35, -2.535]);

    print(k, 'poster', 0.62, 0.86, [-0.98, 1.24, -2.515], (x, W, H) => {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#f0a184');
      g.addColorStop(1, '#a865c9');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff4dc';
      x.beginPath();
      x.arc(W * 0.5, H * 0.42, 40, 0, 7);
      x.fill();
      x.fillStyle = '#2c2a3a';
      x.beginPath();
      x.moveTo(0, H * 0.75);
      x.lineTo(W * 0.4, H * 0.5);
      x.lineTo(W * 0.7, H * 0.68);
      x.lineTo(W, H * 0.55);
      x.lineTo(W, H);
      x.lineTo(0, H);
      x.fill();
      x.fillStyle = '#ffffff';
      x.font = '800 26px Atkinson';
      x.fillText('GET OUT', 18, H - 46);
      x.fillText('OF TOWN', 18, H - 18);
    });

    put(k, 'newspaper', [0.78, 0.485, -1.85], 0.4, 0.8);
    for (const x of [-2.5, 0, 2.5]) k.tube(x, 2.92, -1.2, 1.4, '#eef4f0', 0.9);

    return k.done({
      indoor: true,
      wallZ: -2.52,
      gapZ: -2.6,
      seats: [seat(0.0, -1.76, 0, 0.485), seat(0.65, -1.76, -0.1, 0.485), seat(0.5, -0.3, 0, 0.1)],
      cam: { pos: [0, 1.64, 4.4], look: [0, 1.0, -0.6], fov: 35 },
      amb: 'train',
      from: [{ x: -5.2, z: -0.25 }, { x: 5.2, z: -0.25 }],
      marks: [
        mark(0, 0), mark(0.92, -0.22, -0.22), mark(-0.92, -0.22, 0.22), mark(1.72, -0.55, -0.4),
        mark(-1.72, -0.55, 0.4)
      ],
      spots: {
        table: { x: 0.5, z: -1.82, y: 0.485, r: 0.6 },
        counter: { x: 0.5, z: -1.82, y: 0.485, r: 0.6 },
        bed: { x: 0.5, z: -1.82, y: 0.485, r: 0.6 },
        left: { x: -2.2, z: 0.2, r: 1 },
        right: { x: 2.3, z: 0.1, r: 1 },
        floor: { x: 0.8, z: 0.75, r: 1 },
        back: { x: 1.4, z: -1.5, r: 0.7 },
        wall: { x: 1.25, z: 0, y: 1.75 }
      }
    });
  },
  bus: k => vehicle(k, false),
  train: k => vehicle(k, true),
};

/** Flour, sugar or cake mix, with the word big enough to read from the other end of the aisle. */
function bakingBag(k: Kit, x: number, y: number, z: number, word: string, c: string) {
  const box = word.includes(' '), high = 0.29 + 0.012 * Math.sin(x * 9);
  const front = canvasTex('baking' + word, 210, 290, (g, w, h) => {
    g.fillStyle = box ? c : '#fdfaf2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = box ? '#f7e6c4' : c;
    g.fillRect(0, h * 0.24, w, h * 0.36);
    g.fillStyle = box ? c : '#ffffff';
    g.textAlign = 'center';
    const lines = word.split(' '), size = box ? 54 : 57;
    g.font = `800 ${size}px "Arial Narrow", Atkinson, sans-serif`;
    lines.forEach((l, i) => g.fillText(l, w / 2, h * (box ? 0.38 : 0.485) + i * 48));
    g.fillStyle = box ? '#f7e6c4' : c;
    g.beginPath();
    g.arc(w / 2, h * 0.79, 22, 0, 7);
    g.fill();
  });
  k.box(0.212, high, 0.13, box ? c : '#f6f1e4', [x, y + high / 2, z], [0, 0.03 * Math.sin(x * 31), 0], 1);
  if (!box) k.box(0.17, 0.03, 0.05, '#ece5d3', [x, y + high + 0.01, z]);
  const label = new THREE.MeshStandardMaterial({ map: front, roughness: 0.85 });
  k.mesh(new THREE.PlaneGeometry(0.2, high * 0.96), label, [x, y + high / 2, z + 0.0665]).castShadow = false;
}

const kidPage = (k: Kit, x: number, y: number, z: number) => print(
  k, 'worksheet', 0.2, 0.27, [x - 0.06, y, z], (g, W, H) => {
    g.fillStyle = '#fdfbf4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#8b929a';

    for (let i = 0; i < 6; i++) {
      g.fillRect(10, 12 + i * 11, 26, 3);
      g.strokeStyle = '#4f7f92';
      g.strokeRect(42, 8 + i * 11, 10, 8);
    }
  }, { rx: -PI / 2 }
);

function skeleton(k: Kit, x: number, z: number) {
  const b = '#ece5d2';
  group(k, [x, 0, z], 0.35, () => {
    k.cyl(0.13, 0.15, 0.03, INK, [0, 0.015, 0]);
    k.cyl(0.01, 0.01, 1.62, '#8f979b', [0, 0.82, -0.05], [0, 0, 0], 8);
    k.mesh(blob(0.075, 0.092, 0.085, 2.2, 10), b, [0, 1.62, 0]);

    for (const s of [-1, 1]) {
      k.ball(0.018, 0.02, 0.012, INK, [s * 0.028, 1.625, 0.075]);
      for (const [a, c, r] of [
        [[s * 0.14, 1.42, 0], [s * 0.18, 1.14, 0.01], 0.011], [[s * 0.18, 1.14, 0.01], [s * 0.17, 0.88, 0.04], 0.009],
        [[s * 0.06, 0.84, 0], [s * 0.07, 0.46, 0.01], 0.013], [[s * 0.07, 0.46, 0.01], [s * 0.075, 0.12, 0], 0.011]
      ] as any) {
        const A = new THREE.Vector3(...(a as [number, number, number]));
        const C = new THREE.Vector3(...(c as [number, number, number]));
        const d = C.clone().sub(A);
        const o = k.mesh(new THREE.CylinderGeometry(r, r, d.length(), 7), b, [
          (A.x + C.x) / 2, (A.y + C.y) / 2, (A.z + C.z) / 2
        ]);
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      }
      k.mesh(blob(0.03, 0.016, 0.06, 2.4, 6), b, [s * 0.075, 0.1, 0.03]);
    }

    for (let i = 0; i < 5; i++)
      k.mesh(
        new THREE.TorusGeometry(0.1 - i * 0.006, 0.008, 6, 20),
        b,
        [0, 1.38 - i * 0.055, 0],
        [PI / 2 + 0.2, 0, 0],
        [1, 0.72, 1]
      );
    for (let i = 0; i < 9; i++) k.ball(0.014, 0.014, 0.014, b, [0, 1.5 - i * 0.07, -0.035]);
    k.mesh(blob(0.09, 0.045, 0.05, 2.6, 8), b, [0, 0.88, 0]);
  });
}

function cart(k: Kit, x: number, z: number, ry: number) {
  group(k, [x, 0, z], ry, () => {
    const s = k.metal('#b9bfc2', 0.3);

    const r = (a: number[], b: number[], w = 0.007) => {
      const A = new THREE.Vector3(...(a as [number, number, number]));
      const B = new THREE.Vector3(...(b as [number, number, number]));
      const d = B.clone().sub(A);
      const o = k.mesh(new THREE.CylinderGeometry(w, w, d.length(), 6), s, [
        (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2
      ]);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };

    for (const q of [-1, 1]) {
      for (let i = 0; i < 6; i++) r([q * 0.24, 0.5 + i * 0.07, -0.36], [q * 0.2, 0.5 + i * 0.07, 0.38], 0.0045);
      for (let i = 0; i < 9; i++)
        r(
          [q * (0.24 - i * 0.005), 0.48, -0.36 + i * 0.0925],
          [q * (0.24 - i * 0.005), 0.86, -0.36 + i * 0.0925],
          0.0045
        );
      r([q * 0.22, 0.12, -0.32], [q * 0.22, 0.98, -0.44], 0.011);
      r([q * 0.22, 0.14, -0.32], [q * 0.17, 0.14, 0.34], 0.011);
      for (const Z of [-0.32, 0.34])
        k.cyl(0.045, 0.045, 0.025, INK, [q * (Z > 0 ? 0.17 : 0.22), 0.05, Z], [0, 0, PI / 2]);
    }

    for (let i = 0; i < 6; i++) r([-0.2, 0.5 + i * 0.07, 0.38], [0.2, 0.5 + i * 0.07, 0.38], 0.0045);
    k.box(0.46, 0.008, 0.74, s, [0, 0.48, 0.01]);
    k.cyl(0.018, 0.018, 0.48, '#c9483a', [0, 0.98, -0.44], [0, 0, PI / 2], 12);
    k.box(0.16, 0.24, 0.1, '#e2b04a', [-0.06, 0.61, 0.1], [0, 0.3, 0]);
    k.box(0.1, 0.18, 0.14, '#4f7f92', [0.1, 0.58, 0.2], [0, -0.2, 0]);
    k.mesh(blob(0.09, 0.055, 0.06, 2.3, 7), '#e2c04a', [0.02, 0.54, -0.12]);
  });
}

/** A bus or a subway car, seen from the aisle, with doors in the middle and the city going past. */
function vehicle(k: Kit, train: boolean) {
  const body = train ? '#5a6a72' : '#3f6a78';
  const sc = train ? '#3f6a8a' : '#b9563f';
  const wm = cloth(train ? '#d3d6d0' : '#c9cfc8', 0.6);
  k.floor(8.8, 3.2, k.tex(k.tiles('#4e545a', '#484e54', 10), 3, 1.1, 0.6), -0.2);
  const DX = -0.42, DW = 1.12, zb = -1.55;

  const run = (y: number, h: number, d: number, m: THREE.Material | string, z = zb) => {
    const l = DX - DW / 2 + 4.4, r = 4.4 - (DX + DW / 2);
    k.box(l, h, d, m, [-4.4 + l / 2, y, z]);
    k.box(r, h, d, m, [4.4 - r / 2, y, z]);
  };

  run(0.47, 0.95, 0.1, wm);
  k.box(8.8, 0.56, 0.1, wm, [0, 2.46, zb]);
  run(0.93, 0.16, 0.12, body, zb + 0.01);
  for (const x of [-4.3, -2.75, -1.12, 0.28, 1.95, 3.55]) k.box(0.13, 1.24, 0.12, wm, [x, 1.56, zb]);
  k.box(8.8, 0.06, 3.1, '#dfe0d8', [0, 2.76, -0.2]);

  // The doors
  k.gapZ = zb;
  k.door(DX, DW, 2.14, zb, body, body, { look: 'sliding', behind: 'out' });
  k.box(DW + 0.2, 0.05, 0.03, '#e2b43f', [DX, 0.025, zb + 0.1]);
  k.box(0.36, 0.09, 0.03, INK, [DX, 2.3, zb + 0.07], [0, 0, 0], 1);

  print(
    k, train ? 'nextT' : 'nextB', 0.34, 0.075, [DX, 2.3, zb + 0.087], (x, W, H) => {
      x.fillStyle = '#1c1e22';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#ffb46a';
      x.font = '700 13px AtkinsonMono, monospace';
      x.fillText(train ? 'NEXT PENN' : 'STOP REQ.', 6, 16);
    }, { lit: 1.4 }
  );

  // Seats, poles, straps
  for (const x of [-2.72, -2.12, -1.52, 0.42, 1.02, 1.62, 2.22]) {
    k.mesh(blob(0.27, 0.05, 0.23, 3.2, 8), sc, [x, 0.43, -1.0]);
    k.mesh(blob(0.27, 0.27, 0.05, 3.2, 8), sc, [x, 0.75, -1.3], [-0.1, 0, 0]);
    k.box(0.05, 0.42, 0.3, '#5a5f63', [x, 0.21, -1.05]);
  }

  const pm = k.metal(train ? '#c9cdd0' : '#e2b04a', 0.25);
  for (const x of [-1.16, 0.12, 2.6]) k.cyl(0.02, 0.02, 2.74, pm, [x, 1.37, -0.68], [0, 0, 0], 12);
  k.cyl(0.018, 0.018, 8.4, pm, [0, 2.12, -0.5], [0, 0, PI / 2], 12);

  for (let i = 0; i < 9; i++) {
    const x = -3.2 + i * 0.8, g = new THREE.Group();
    g.position.set(x, 2.12, -0.5);
    g.userData.live = g.userData.loose = true;
    k.g.add(g);
    const old = k.g;
    k.g = g;
    k.box(0.018, 0.13, 0.006, INK, [0, -0.065, 0]);
    k.mesh(new THREE.TorusGeometry(0.055, 0.011, 8, 18), '#efece2', [0, -0.185, 0]);
    k.g = old;
    k.ups.push((_, t) => {
      g.rotation.set(Math.sin(t * 2.1 + i) * 0.12, 0, Math.sin(t * 1.3 + i * 0.5) * 0.06);
    });
  }

  k.tube(0, 2.7, -0.3, 7.6, '#f2f6f0', 0.9, 0.22);
  k.lamps.pop();

  k.lamps.push({ p: [-1.6, 2.3, 0.3], c: '#eef3ea', i: 5.5, d: 5, day: 0.5 }, {
    p: [1.6, 2.3, 0.3],
    c: '#eef3ea',
    i: 5.5,
    d: 5,
    day: 0.5
  });

  for (let i = 0; i < 4; i++)
    print(k, 'ad' + i, 0.72, 0.26, [-2.6 + i * 1.55 + (i > 1 ? 0.5 : 0), 2.44, zb + 0.056], (x, W, H) => {
      x.fillStyle = ['#e2b65a', '#c56b4e', '#7d9aa0', '#a865c9'][i];
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#fffaf0';
      x.font = '800 24px Atkinson';
      x.fillText(['HURT AT WORK?', 'EAT A PEACH', 'NIGHT SCHOOL', 'CALL YOUR MOM'][i], 10, 46);
    });

  put(k, 'newspaper', [1.02, 0.482, -0.98], 0.3, 0.75);
  k.mesh(blob(0.04, 0.05, 0.04, 2.2, 6), '#efe9dc', [2.42, 0.05, -1.2], [1.4, 0.3, 0]);

  // The world going by
  const mv: THREE.Object3D[] = [], root = k.g;

  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    g.userData.live = g.userData.loose = true;
    const old = k.g;
    k.g = g;

    if (train) {
      const c = k.emit(i % 3 ? '#ffd9a0' : '#8fc0ff', 1.3);
      k.box(0.62, 0.1, 0.05, c, [0, 1.62 + (i % 3) * 0.22, 0]).castShadow = false;
      k.box(0.24, 2.6, 0.2, '#2a3238', [1.1, 1.2, -0.2]);
    } else if (i % 2) k.put(`c_building_${'ABCDEFGHB'[i]}_withoutBase`, 0, 0, 0, 0.7, -0.6);
    else k.put('c_streetlight', 0, 0, 0, 0.8, -0.4);

    k.g = old;
    g.position.set(-10.4 + i * 2.6, 0, train ? -2.7 : -4.6 - (i % 3) * 0.8);
    k.g.add(g);
    mv.push(g);
  }

  if (train) k.box(30, 4, 0.1, '#161c22', [0, 1.4, -3.2]).userData.loose = true;
  const sp = train ? 6.5 : 2.6, roll = { v: 1, goal: 1 };

  k.ups.push((dt, t) => {
    const stop = k.doors[0].open > 0.02 || roll.goal < 0.5;
    roll.v += ((stop ? 0 : 1) - roll.v) * (1 - Math.exp(-dt * (stop ? 5 : 0.9)));
    mv.forEach(m => {
      m.position.x -= dt * sp * roll.v;
      if (m.position.x < -11.7) m.position.x += 23.4;
    });
    root.position.y = (Math.sin(t * 9) * 0.0025 + Math.sin(t * 2.3) * 0.004) * roll.v;
  });

  return k.done({
    fixed: true,
    indoor: false,
    view: train ? 'none' : 'city',
    roll,
    gaps: [],
    seats: [
      seat(0.42, -0.94, -0.05, 0.47), seat(-1.52, -0.94, 0.15, 0.47), seat(1.02, -0.94, -0.1, 0.47),
      seat(-2.12, -0.94, 0.2, 0.47)
    ],
    marks: [mark(0.05, -0.05), mark(0.95, -0.12, -0.3), mark(-0.95, -0.12, 0.3), mark(1.75, -0.2, -0.4)],
    cam: { pos: [0, 1.62, 3.5], look: [0, 1.05, -0.6], fov: 40 },
    est: { pos: [3.6, 2.6, 5.4], look: [0, 0.9, -0.6] },
    amb: train ? 'train' : 'bus',
    spots: {
      table: { x: 1.62, z: -0.98, y: 0.48, r: 0.3 },
      counter: { x: 1.62, z: -0.98, y: 0.48, r: 0.3 },
      bed: { x: 1.62, z: -0.98, y: 0.48, r: 0.3 },
      left: { x: -2.2, z: 0.1, r: 0.8 },
      right: { x: 2.3, z: 0.1, r: 0.8 },
      floor: { x: 0.6, z: 0.6, r: 0.9 },
      back: { x: -0.42, z: -0.95, r: 0.4 },
      front: { x: 0.8, z: 0.8, r: 0.7 }
    }
  });
}
