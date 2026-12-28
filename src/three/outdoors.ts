import * as THREE from 'three';
import { rng } from '../core/dom';
import { blob } from './puppet';
import { cloth, Kit, Mark } from './kit';
import { canvasTex } from './looks';
import {
  bricks, doormat, group, hedge, leafy, print, sconce, shade, Shop, shopFront, streetLamp, trashBin
} from './parts';
import { mark, seat } from './homes';
import type { B } from './sets';
import { put } from './things';

/** Everywhere that has weather, and the parking garage. */
const PI = Math.PI, INK = '#24262c';

const asphalt = (c = '#4b4d50') => canvasTex('asphalt' + c, 256, 256, (x, s) => {
  const r = rng(2);
  x.fillStyle = c;
  x.fillRect(0, 0, s, s);
  for (let i = 0; i < 3600; i++) {
    x.fillStyle = r() > 0.5 ? shade(c, 1.22) : shade(c, 0.78);
    x.fillRect(r() * s, r() * s, 1.6, 1.6);
  }
  x.strokeStyle = 'rgba(20,20,24,.5)';
  x.lineWidth = 1.4;

  for (let i = 0; i < 3; i++) {
    let a = r() * s, b = r() * s;
    x.beginPath();
    x.moveTo(a, b);

    for (let j = 0; j < 6; j++) {
      a += (r() - 0.5) * 50;
      b += r() * 30;
      x.lineTo(a, b);
    }

    x.stroke();
  }
});

const paving = () => canvasTex('paving', 256, 256, (x, s) => {
  const r = rng(5);
  x.fillStyle = '#a7a49a';
  x.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = r() > 0.5 ? '#b3b0a6' : '#99968c';
    x.fillRect(r() * s, r() * s, 1.8, 1.8);
  }
  x.fillStyle = '#7f7c74';
  x.fillRect(0, 0, s, 3);
  x.fillRect(0, 0, 3, s);

  for (let i = 0; i < 7; i++) {
    x.fillStyle = 'rgba(90,86,80,.35)';
    x.beginPath();
    x.arc(r() * s, r() * s, 2 + r() * 3, 0, 7);
    x.fill();
  }
});

const flat = (k: Kit, t: THREE.Texture, w: number, d: number, tile: number, rough = 0.95) => {
  const m = k.tex(t, w / tile, d / tile, rough);
  return m;
};

const duck = (k: Kit, drake: boolean) => {
  k.mesh(blob(0.09, 0.055, 0.13, 2.1, 8), drake ? '#cfc6b4' : '#a58a68', [0, 0.05, 0]);
  k.mesh(blob(0.03, 0.02, 0.05, 2.1, 6), drake ? '#5a4a3a' : '#8a7050', [0, 0.07, -0.13], [0.6, 0, 0]);
  k.mesh(blob(0.045, 0.045, 0.05, 2.1, 8), drake ? '#3f6a55' : '#a58a68', [0, 0.14, 0.1]);
  k.mesh(blob(0.02, 0.012, 0.035, 2.1, 5), '#e2963f', [0, 0.13, 0.16]);
  for (const s of [-1, 1]) k.ball(0.006, 0.006, 0.004, INK, [s * 0.034, 0.152, 0.125]);
};

/**
 * The corner outside the pharmacy. A side street runs away from you on the right, and that's where the cars meet. The
 * man who runs past you goes around the corner of the pharmacy, and when you look up he's gone.
 */
function corner(k: Kit) {
  const zw = -2.05, fy = 0.06, END = 1.62, CURB = 2.85;
  const road = flat(k, asphalt(), 16, 10, 2.4);
  const side = flat(k, paving(), 8.6, 3.4, 1.5, 0.9);
  k.box(17, 0.02, 9, road, [0.5, -0.07, 5.4]).castShadow = false;
  k.box(9, 0.02, 18, road, [CURB + 4.5, -0.072, -8.1]).castShadow = false;

  // the sidewalk goes around the corner
  k.box(CURB + 7.4, 0.13, 3.5, side, [(CURB - 7.4) / 2, 0, -0.35]).castShadow = false;
  k.box(CURB - END + 0.3, 0.13, 13, side, [(CURB + END - 0.3) / 2, -0.0005, -8.4]).castShadow = false;
  const stone = '#c5c1b4';
  k.box(CURB + 7.4, 0.15, 0.16, stone, [(CURB - 7.4) / 2, 0.0, 1.42]);
  k.box(0.16, 0.15, 16.4, stone, [CURB, 0.0, -6.75]);
  for (let i = 0; i < 6; i++) k.box(1.5, 0.005, 0.11, '#d9c46a', [-6 + i * 2.6, -0.056, 4.1]);
  for (let i = 0; i < 5; i++) k.box(0.11, 0.005, 1.5, '#d9c46a', [CURB + 3.0, -0.058, -3.4 - i * 2.7]);
  for (let i = 0; i < 7; i++) k.box(0.42, 0.005, 1.9, '#e9e4d6', [CURB + 0.5 + i * 0.82, -0.057, 0.1]);

  const shops: Shop[] = [
    {
      name: 'PHARMACY', x: -0.6, w: 4.4, paint: '#8fa79c', sign: '#2f6a48', ink: '#f2fbf4', door: 'l', goods: 'pills',
      cross: true, slide: true, glow: '#eafff2'
    },
    {
      name: 'PHONES',
      x: -4.4,
      w: 3.2,
      paint: '#7a6a8a',
      awning: ['#d9583f', '#f0e6d2'],
      door: 'l',
      goods: 'phones',
      glow: '#cfe0ff'
    },
    { name: 'DELI', x: -7.4, w: 2.8, paint: '#a5604a', door: 'l', goods: 'food' }
  ];

  const main = shops.map((s, i) => shopFront(k, s, zw, i === 0))[0];
  k.gaps = [];
  k.box(END + 8.8, 0.2, 0.3, '#5a5650', [(END - 8.8) / 2, 4.7, zw - 0.1]);

  // the side of the building
  k.box(0.2, 4.7, 9.5, k.tex(bricks('#7f8f86'), 6, 3, 0.92), [END - 0.1, 2.35, zw - 4.9]);

  // houses across the side street, and one that closes it off
  const far = (x: number, z: number, wide: number, high: number, paint: string, turned: boolean) => {
    const g = new THREE.Group(), old = k.g, wall = cloth(paint, 0.92, 0.06);
    const trim = shade(paint, 0.68);
    k.g = g;
    k.box(wide, high, 0.3, wall, [0, high / 2, -0.15]);
    k.box(wide + 0.1, 0.18, 0.44, trim, [0, high - 0.1, -0.1]);
    const n = Math.max(2, Math.round(wide / 1.6));

    for (let j = 0; j < Math.floor(high / 1.7); j++)
      for (let i = 0; i < n; i++) {
        const lit = k.r() > 0.5, px = ((i + 0.5) / n - 0.5) * wide, py = 1.25 + j * 1.65;
        k.box(0.9, 1.15, 0.04, trim, [px, py, 0.005]);
        k.box(0.78, 1.03, 0.04, k.farWindow(lit), [px, py, 0.012]);
      }

    k.g = old;
    k.add(g, [x, -0.06, z], [0, turned ? -PI / 2 : 0, 0]);
  };

  far(8.6, -3.6, 5.2, 5.4, '#9a6a52', true);
  far(8.6, -9.0, 5.4, 6.4, '#7a8894', true);
  far(5.4, -16.2, 6.6, 6.8, '#a58a6a', false);
  far(0.6, -16.2, 3.4, 5.2, '#8a7068', false);
  k.box(0.42, 0.95, 0.4, '#c9483a', [1.12, fy + 0.48, -1.72], [0, 0, 0], 1);
  k.box(0.32, 0.3, 0.01, '#f4efe3', [1.12, fy + 0.7, -1.515]);
  streetLamp(k, -3.35, 1.08, 3.5, 1);
  streetLamp(k, CURB - 0.3, -11.5, 3.6, 1);
  k.put('c_firehydrant', 2.35, 0.95, 0, 0.72, fy);

  // the traffic light he should have looked at
  k.cyl(0.045, 0.055, 2.9, '#3f464b', [2.62, 1.45, 0.95], [0, 0, 0], 12);
  k.box(0.22, 0.6, 0.2, '#2b3035', [2.62, 2.75, 1.05], [0, 0, 0], 1);
  ['#ff5a48', '#5a4a20', '#1f4a30'].forEach((c, i) => {
    const lamp = i ? c : k.glows(new THREE.MeshBasicMaterial({ color: c }), 1.5, 1.1);
    k.cyl(0.06, 0.06, 0.02, lamp, [2.62, 2.93 - i * 0.18, 1.155], [PI / 2, 0, 0], 18);
  });
  k.box(0.8, 0.02, 0.8, '#5a4636', [-4.9, fy + 0.005, 0.85]);
  leafy(k, -4.9, 0.85, 1.15, '#6f8f4c', fy);

  return k.done({
    indoor: false,
    view: 'city',
    floorY: fy,
    land: { m: road, y: -0.085, tile: 2.4 },
    wallZ: zw + 0.02,
    from: [{ x: -4.9, z: 0.1 }, { x: 4.6, z: 0.4 }],
    reach: { x: 15, z: 27 },
    stage: {
      run: [
        { x: 0.7, z: 5.9 }, { x: 1.35, z: 2.4 }, { x: 2.0, z: -1.2 }, { x: 2.15, z: -3.1 }, { x: 1.2, z: -4.3 },
        { x: -0.6, z: -4.6 }
      ],
      crash: [{ x: 3.95, z: -4.4, yaw: PI - 0.62 }, { x: 5.1, z: -7.5, yaw: -PI / 2 + 0.12 }]
    },
    seats: [seat(main.wx, -1.72, 0, 0.16), seat(0.8, 0.4, 0, 0.1)],
    marks: [
      mark(0, 0), mark(0.95, -0.15, -0.22), mark(-0.95, -0.15, 0.22), mark(1.9, -0.45, -0.42), mark(-1.9, -0.45, 0.42)
    ],
    cam: { pos: [0.1, 1.66, 5.0], look: [0.25, 1.05, -0.4], fov: 35 },
    est: { pos: [4.4, 4.2, 8.6], look: [0.8, 0.8, -1.6] },
    amb: 'street',
    spots: {
      counter: { x: 1.12, z: -1.72, y: 1.0, r: 0.1 },
      left: { x: -1.95, z: -0.7, r: 1 },
      right: { x: 1.9, z: -0.8, r: 0.8 },
      floor: { x: 0.75, z: 0.85, r: 1.1 },
      back: { x: -0.3, z: -1.2, r: 1.2 },
      outside: { x: -3.55, z: 2.75, y: -0.06 },
      wall: { x: 0.3, z: 0, y: 1.8 }
    }
  });
}

export const OUTDOORS: Record<string, B> = {
  backyard(k, o) {
    const g = k.grass(10, 7.4);
    k.fence(-4.9, 1.25, -3.2, 1.45);
    k.fence(2.05, 4.9, -3.2, 1.45);

    // A gate, for when somebody comes around the house
    group(k, [1.65, 0, -3.18], 0, () => {
      for (let i = 0; i < 4; i++) k.box(0.17, 1.3, 0.03, i % 2 ? '#b08459' : '#9a7150', [-0.29 + i * 0.19, 0.68, 0]);
      k.box(0.74, 0.07, 0.04, '#8a6346', [0, 0.35, 0.03]);
      k.box(0.74, 0.07, 0.04, '#8a6346', [0, 1.05, 0.03]);
      k.box(0.07, 0.8, 0.035, '#8a6346', [0, 0.7, 0.032], [0, 0, 0.72]);
    });

    leafy(k, -3.3, -2.1, 1.25);
    leafy(k, 4.2, -2.9, 1.0, '#7a9a4c');

    // The shed
    k.box(1.7, 1.75, 1.3, '#8c4f3c', [3.0, 0.87, -2.3]);
    for (let i = 0; i < 9; i++) k.box(1.72, 0.012, 1.32, '#7a4233', [3.0, 0.18 + i * 0.19, -2.3]);
    k.mesh(new THREE.ConeGeometry(1.35, 0.75, 4), '#4e4744', [3.0, 2.1, -2.3], [0, PI / 4, 0], [1, 1, 0.8]);
    k.box(0.66, 1.34, 0.04, '#6d3b2d', [2.85, 0.69, -1.64]);
    for (const a of [-1, 1]) k.box(0.05, 1.42, 0.05, '#e9dcc4', [2.85 + a * 0.36, 0.72, -1.635]);
    k.box(0.77, 0.05, 0.05, '#e9dcc4', [2.85, 1.42, -1.635]);
    k.ball(0.022, 0.022, 0.022, '#c9a24a', [3.08, 0.7, -1.61]);
    k.box(0.3, 0.3, 0.02, '#9fb9c4', [3.52, 1.2, -1.645]);

    for (let i = 0; i < 16; i++) {
      const x = -2.5 + i * 0.235 + k.r() * 0.08;
      if (x > 1.1) break;
      const c = ['#e2664a', '#f0c04c', '#d98ab0', '#f4efe2'][i % 4];
      k.cyl(0.008, 0.008, 0.3, '#567a42', [x, 0.15, -2.92]);

      for (let p = 0; p < 5; p++)
        k.mesh(
          blob(0.026, 0.011, 0.018, 2, 3),
          c,
          [x + Math.cos(p * 1.257) * 0.032, 0.32, -2.92 + Math.sin(p * 1.257) * 0.032],
          [0, -p * 1.257, 0]
        );

      k.ball(0.018, 0.015, 0.018, '#e2a63a', [x, 0.325, -2.92]);
      k.mesh(blob(0.02, 0.07, 0.006, 2, 5), '#6f9a54', [x + 0.03, 0.13, -2.92], [0, 0, -0.5]);
    }

    k.box(3.7, 0.09, 0.42, '#5a4030', [-0.75, 0.02, -2.92], [0, 0, 0], 1);
    k.box(0.5, 0.03, 1.4, '#a9a294', [2.2, 0.012, -0.55], [0, 0.1, 0], 1);
    k.box(0.5, 0.03, 0.8, '#a9a294', [2.0, 0.012, 0.75], [0, 0.25, 0], 1);
    k.cyl(0.24, 0.2, 0.34, '#7a9aa3', [-1.9, 0.17, -1.5]);
    k.cyl(0.215, 0.215, 0.01, '#4f8fa8', [-1.9, 0.31, -1.5]);
    k.ball(0.15, 0.15, 0.15, '#d2543d', [1.45, 0.15, 0.8]);
    k.mesh(new THREE.TorusGeometry(0.1505, 0.012, 7, 30), '#f4efe2', [1.45, 0.15, 0.8], [0.5, 0.4, 0]);
    k.box(1.5, 0.07, 0.36, '#a67c56', [-2.45, 0.42, -0.4], [0, 0.5, 0], 1);
    for (const s of [-1, 1]) k.box(0.08, 0.4, 0.3, '#8a6346', [-2.45 + s * 0.55, 0.2, -0.4 - s * 0.3], [0, 0.5, 0]);

    // A swing, and the grill under its cover
    for (const s of [-1, 1]) k.cyl(0.006, 0.006, 1.5, '#c9b48a', [-2.75 + s * 0.17, 1.25, -1.95], [0, 0, 0], 5);
    k.box(0.42, 0.03, 0.17, '#c9574a', [-2.75, 0.5, -1.95], [0, 0, 0], 1);

    group(k, [1.0, 0, -2.45], -0.2, () => {
      for (let i = 0; i < 3; i++)
        k.cyl(
          0.013, 0.013, 0.55, INK, [Math.sin(i * 2.1) * 0.15, 0.27, Math.cos(i * 2.1) * 0.15],
          [Math.cos(i * 2.1) * -0.2, 0, Math.sin(i * 2.1) * 0.2], 7
        );

      k.mesh(new THREE.SphereGeometry(0.25, 24, 14), '#33363c', [0, 0.66, 0], [0, 0, 0], [1, 0.78, 1]);
      k.mesh(new THREE.TorusGeometry(0.25, 0.012, 6, 30), '#8f979b', [0, 0.67, 0], [PI / 2, 0, 0]);
      k.cyl(0.03, 0.03, 0.02, WOOD, [0, 0.875, 0]);
    });

    k.mesh(new THREE.TorusGeometry(0.17, 0.022, 7, 26), '#4f8f5a', [4.1, 0.6, -1.63], [0, 0, 0]);
    const wire = k.glows(new THREE.MeshBasicMaterial({ color: '#ffd38a' }), 1.6, 0.55);

    k.mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 15 }, (_, i) => new THREE.Vector3(
            -4 + i * 0.6,
            1.98 - Math.sin((i / 14) * PI * 2 + PI / 2) * 0.12,
            -3.12
          ))
        ),
        60, 0.005, 5
      ),
      INK
    );

    for (let i = 0; i < 14; i++)
      k.ball(0.03, 0.036, 0.03, wire, [
        -3.9 + i * 0.6, 1.93 - Math.sin((i / 14) * PI * 2 + PI / 2) * 0.12, -3.1
      ]).castShadow = false;
    k.light([0, 2, -1.8], '#ffcf94', 5, 7);

    return k.done({
      indoor: false,
      view: 'houses',
      land: { m: g, y: -0.014, tile: 2.2 },
      wallZ: -3.17,
      from: [{ x: -4.6, z: 0.4 }, { x: 4.6, z: -0.1 }],
      seats: [seat(-2.7, -0.27, 0.6, 0.45), seat(-2.15, -0.56, 0.5, 0.45), seat(0.1, 0.1, 0, 0.0)],
      marks: [
        mark(0, 0), mark(0.92, -0.22, -0.22), mark(-0.92, -0.22, 0.22), mark(1.75, -0.4, -0.45),
        mark(-1.75, 0.35, 0.45)
      ],
      cam: { pos: [0.1, 1.45, 5.2], look: [0, 0.78, -0.3], fov: 34 },
      est: { pos: [4.6, 3.6, 8.2], look: [0, 0.5, -0.6] },
      amb: o.time === 'night' || o.time === 'evening' ? 'crickets' : 'birds',
      spots: {
        left: { x: -1.6, z: -1.0, r: 1.2 },
        right: { x: 1.6, z: -1.2, r: 1.1 },
        floor: { x: 0.8, z: 0.8, r: 1.3 },
        back: { x: -0.2, z: -1.9, r: 1.3 },
        outside: { x: -0.5, z: -5.6 },
        wall: { x: 0.6, z: 0, y: 1.3 }
      }
    });
  },
  porch(k, o) {
    const W = 9.4, zw = -2.0;
    k.floor(W, 3.4, k.wood('#8c7a68', 2.2, 1), -0.3);
    const wide = (a: number, b: number, y0: number, y1: number) => {
      k.box(b - a, y1 - y0, 0.12, '#c9cfc6', [(a + b) / 2, (y0 + y1) / 2, zw - 0.06]);
      for (let y = 0.14; y < y1; y += 0.21)
        if (y > y0) k.box(b - a, 0.02, 0.03, '#aeb6ac', [(a + b) / 2, y, zw + 0.012]);
    };

    // The front door opens into the house
    k.gapZ = zw - 0.06;
    const dx = 0.25;
    wide(-W / 2, dx - 0.475, 0, 3.4);
    wide(dx + 0.475, W / 2, 0, 3.4);
    wide(dx - 0.475, dx + 0.475, 2.15, 3.4);

    k.door(dx, 0.95, 2.15, zw - 0.005, '#a4513f', '#efe6d6', {
      look: 'front',
      behind: 'home',
      swing: -1,
      hinge: 'r',
      wall: '#d8c2a0'
    });

    // A window with somebody's lamp in it
    k.box(1.5, 1.3, 0.08, '#efe6d6', [-1.95, 1.5, zw + 0.03]);
    k.box(1.7, 0.06, 0.16, '#efe6d6', [-1.95, 0.84, zw + 0.07], [0, 0, 0], 1);

    const pane = print(
      k, 'warmwindow', 1.32, 1.12, [-1.95, 1.5, zw + 0.075], (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#f6cf96');
        g.addColorStop(1, '#d99a5a');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
        const q = x.createRadialGradient(w * 0.7, h * 0.45, 4, w * 0.7, h * 0.45, 110);
        q.addColorStop(0, 'rgba(255,246,214,1)');
        q.addColorStop(1, 'rgba(255,230,170,0)');
        x.fillStyle = q;
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(120,70,40,.8)';
        x.fillRect(w * 0.655, h * 0.52, 14, h * 0.3);
        x.beginPath();
        x.moveTo(w * 0.62, h * 0.52);
        x.lineTo(w * 0.79, h * 0.52);
        x.lineTo(w * 0.755, h * 0.34);
        x.lineTo(w * 0.655, h * 0.34);
        x.fill();
        x.fillStyle = 'rgba(110,64,40,.55)';
        x.fillRect(0, h * 0.8, w, h);
        x.fillRect(w * 0.1, h * 0.2, 70, 90);
        x.fillStyle = 'rgba(140,90,60,.5)';
        x.beginPath();
        x.ellipse(w * 0.35, h * 0.86, 90, 34, 0, 0, 7);
        x.fill();
      }, { lit: 1 }
    );

    k.glows(pane.material as THREE.Material, 0.98, 0.42);
    k.box(0.045, 1.12, 0.03, '#efe6d6', [-1.95, 1.5, zw + 0.085]);
    k.box(1.32, 0.045, 0.03, '#efe6d6', [-1.95, 1.55, zw + 0.085]);
    k.box(1.2, 0.2, 0.2, '#7a5138', [-1.95, 0.72, zw + 0.16], [0, 0, 0], 1);

    for (let i = 0; i < 9; i++) {
      k.mesh(blob(0.05, 0.045, 0.05, 2.1, 6), ['#e2664a', '#f0c04c', '#d98ab0'][i % 3], [
        -2.45 + i * 0.125, 0.87 + (i % 2) * 0.03, zw + 0.17
      ]);
      k.mesh(blob(0.025, 0.06, 0.01, 2, 5), '#5f8a4a', [-2.4 + i * 0.125, 0.84, zw + 0.21], [0.3, i, 0]);
    }

    for (const x of [-3.05, 3.05]) {
      k.box(0.17, 3.1, 0.17, '#efe9dc', [x, 1.55, 1.2]);
      k.box(0.25, 0.14, 0.25, '#efe9dc', [x, 0.07, 1.2]);
    }
    k.box(W, 0.2, 0.22, '#efe9dc', [0, 2.96, 1.2]);
    k.box(W, 0.05, 3.5, '#d9d4c6', [0, 3.08, -0.3]);

    for (const s of [-1, 1]) {
      k.box(1.6, 0.06, 0.09, '#efe9dc', [s * 2.25, 0.87, 1.2]);
      k.box(1.6, 0.05, 0.05, '#efe9dc', [s * 2.25, 0.12, 1.2]);
      for (let i = 0; i < 8; i++) k.box(0.045, 0.76, 0.045, '#efe9dc', [s * (1.52 + i * 0.205), 0.48, 1.2]);
    }

    k.put('f_chair_B_wood', 1.75, -0.95, -0.45, 1.08, 0, { wood: '#8d6a4c' });
    k.put('f_chair_B_wood', -1.35, -0.95, 0.45, 1.08, 0, { wood: '#8d6a4c' });
    k.put('f_table_small', 2.5, -1.25, 0, 0.62, 0, { wood: '#8d6a4c' });
    put(k, 'coffee', [2.45, 0.446, -1.12], 1, 0.95);
    put(k, 'pillow', [1.72, 0.47, -1.0], -0.45, 0.62, { color: '#c98b4a' });
    k.plant(-2.95, -1.45, 1.15);
    k.plant(3.35, -0.9, 0.95);

    // A lamp that lights the door and nothing else
    sconce(k, 1.08, 1.98, zw, '#ffc27a', 1.5);
    k.box(0.2, 0.3, 0.12, '#3f4a52', [-0.62, 1.32, zw + 0.06], [0, 0, 0], 1);
    k.box(0.14, 0.012, 0.13, '#5a666e', [-0.62, 1.4, zw + 0.065]);

    // You live at number 47. Other people's houses are in says.ts
    const number = /^\d*$/.test(o.prop ?? 'x') ? o.prop! : '47';
    print(
      k, 'house' + number, 0.3, 0.12, [1.08, 1.55, zw + 0.02], (x, w, h) => {
        x.clearRect(0, 0, w, h);
        x.fillStyle = '#3a3d42';
        x.font = '800 32px Atkinson';
        x.textAlign = 'center';
        x.fillText(number, w / 2, 30);
      }, { clear: true }
    );

    doormat(k, dx, -1.55, '#6f5a44', 0.78, 0.46);
    put(k, 'shoes', [0.98, 0, -1.68], 0.2, 0.95, { color: '#7a5a3f' });
    put(k, 'umbrella', [1.32, 0, -1.86], 0, 1, { place: 'wall', color: '#7a4a5a' });
    const g = k.turf();

    return k.done({
      indoor: false,
      sheltered: true,
      view: 'houses',
      land: { m: g, y: -0.2, tile: 2.2 },
      wallZ: zw + 0.03,
      seats: [seat(1.7, -0.82, -0.4, 0.43), seat(-1.3, -0.82, 0.4, 0.43), seat(0.1, 0.8, 0, 0.1)],
      marks: [
        mark(0, 0), mark(0.92, -0.1, -0.22), mark(-0.92, -0.05, 0.22), mark(2.15, 0.1, -0.45), mark(-2.05, 0.1, 0.45)
      ],
      cam: { pos: [0.1, 1.62, 4.7], look: [0.1, 1.0, -0.5], fov: 34 },
      amb: o.time === 'night' || o.time === 'evening' ? 'crickets' : 'birds',
      keyX: -3.4,
      spots: {
        table: { x: 2.55, z: -1.28, y: 0.446, r: 0.22 },
        counter: { x: 2.55, z: -1.28, y: 0.446, r: 0.22 },
        bed: { x: 2.55, z: -1.28, y: 0.446, r: 0.22 },
        left: { x: -2.2, z: -0.2, r: 0.8 },
        right: { x: 2.45, z: 0.2, r: 0.8 },
        floor: { x: 0.8, z: 0.6, r: 0.8 },
        back: { x: -0.7, z: -1.45, r: 0.6 },
        front: { x: 0.9, z: 0.8, r: 0.6 },
        outside: { x: -4.1, z: 3.2, y: -0.2 },
        wall: { x: -0.55, z: 0, y: 1.9 }
      }
    });
  },
  street(k, o) {
    if (o.prop === 'pharmacy') return corner(k);
    const W = 15, zw = -2.05, fy = 0.06;
    const road = flat(k, asphalt(), 16, 10, 2.4);
    const side = flat(k, paving(), W, 3.4, 1.5, 0.9);
    k.box(W, 0.02, 9, road, [0, -0.07, 5.4]).castShadow = false;
    k.box(W, 0.13, 3.5, side, [0, 0, -0.35]).castShadow = false;
    k.box(W, 0.15, 0.16, '#c5c1b4', [0, 0.0, 1.42], [0, 0, 0], 0);
    for (let i = 0; i < 6; i++) k.box(1.5, 0.005, 0.11, '#d9c46a', [-6 + i * 2.6, -0.056, 4.1]);

    const L =
      [
        [
          {
            name: 'CORNER MARKET',
            x: -1.6,
            w: 4.6,
            paint: '#7d8f86',
            awning: ['#3f7a5a', '#f0e6d2'],
            door: 'r',
            goods: 'food'
          },
          { name: 'BOOKS', x: 2.45, w: 3.4, paint: '#96604a', door: 'l', goods: 'books' },
          { name: 'LAUNDRY', x: 5.7, w: 3.0, paint: '#8a94a5', door: 'l', goods: 'none', glow: '#e6f2ff' },
          { name: 'TAILOR', x: -5.6, w: 3.3, paint: '#a58a5c', door: 'r', goods: 'none' }
        ],
        [
          {
            name: 'FLOWERS',
            x: -1.5,
            w: 3.6,
            paint: '#a5787a',
            awning: ['#c9577a', '#f6e6e0'],
            door: 'r',
            goods: 'books'
          },
          {
            name: 'PIZZA',
            x: 2.3,
            w: 3.9,
            paint: '#8f5a44',
            awning: ['#c9483a', '#f4ead4'],
            door: 'l',
            goods: 'food',
            glow: '#ffd9a0'
          },
          { name: 'SHOES', x: 5.8, w: 3.0, paint: '#6f8090', door: 'l', goods: 'books' },
          { name: 'CAFE', x: -5.0, w: 3.3, paint: '#5f7a70', door: 'r', goods: 'food' }
        ]
      ][o.seed % 2] as Shop[];

    for (const s of L) shopFront(k, s, zw);
    k.gaps = [];
    k.box(W, 0.2, 0.3, '#5a5650', [0, 4.7, zw - 0.1]);
    k.put('c_bench', 0.95, -1.55, 0, 0.85, fy);
    trashBin(k, -0.55, -1.5, '#4d5f5a', 0.7);
    streetLamp(k, -3.35, 1.08, 3.5, 1);
    streetLamp(k, 3.75, 1.08, 3.5, -1);
    k.put('c_firehydrant', 2.95, 1.0, 0, 0.72, fy);

    // A tree in its square of dirt
    k.box(0.8, 0.02, 0.8, '#5a4636', [-4.6, fy + 0.005, 0.85]);
    leafy(k, -4.6, 0.85, 1.15, '#6f8f4c', fy);
    const gray = { blue: '#5f7a94', red: '#7a3f3a', green: '#4f6a5a', yellow: '#c9a24a' };
    k.put('c_car_hatchback', 5.2, 2.65, PI / 2, 1, 0.2, gray);
    k.put('c_car_stationwagon', -8.6, 2.65, PI / 2, 1, 0.2, gray);
    k.cyl(0.026, 0.026, 2.5, '#8f979b', [-2.2, 1.3, 1.12], [0, 0, 0], 9);
    k.sign('BUS 14', -2.2, 2.35, 1.12, 0.46, 0.32, '#2c5a78', '#f4f1e6', false);

    for (let i = 0; i < 5; i++)
      k.box(
        0.1 + k.r() * 0.08,
        0.004,
        0.07,
        ['#e9e2d2', '#c9b48a', '#8f9a7a'][i % 3],
        [-3 + i * 1.6 + k.r(), fy + 0.008, 0.9 + k.r() * 0.3],
        [0, k.r() * 3, 0]
      );

    return k.done({
      indoor: false,
      view: 'city',
      floorY: fy,
      land: { m: road, y: -0.075, tile: 2.4 },
      wallZ: zw + 0.02,
      from: [{ x: -4.9, z: 0.1 }, { x: 4.9, z: 0.1 }],
      stage: {
        run: [{ x: 4.8, z: 0.75 }, { x: 1.2, z: 0.85 }, { x: -2.2, z: 0.7 }, { x: -5.2, z: 0.4 }],
        crash: [{ x: -6.6, z: 2.9, yaw: PI / 2 }, { x: -3.0, z: 3.1, yaw: -PI / 2 }]
      },
      seats: [seat(0.72, -1.36, 0, 0.44), seat(1.25, -1.36, 0, 0.44), seat(0.8, 0.4, 0, 0.1)],
      marks: [
        mark(0, 0), mark(0.95, -0.15, -0.22), mark(-0.95, -0.15, 0.22), mark(1.9, -0.45, -0.42),
        mark(-1.9, -0.45, 0.42)
      ],
      cam: { pos: [0.1, 1.66, 5.0], look: [0, 1.05, -0.4], fov: 35 },
      est: { pos: [5.4, 4.4, 8.6], look: [0, 0.8, -1.0] },
      amb: 'street',
      spots: {
        table: { x: 1.0, z: -1.5, y: 0.445, r: 0.5 },
        counter: { x: 1.0, z: -1.5, y: 0.445, r: 0.5 },
        left: { x: -1.95, z: -0.7, r: 1 },
        right: { x: 2.25, z: -0.6, r: 1 },
        floor: { x: 0.75, z: 0.85, r: 1.1 },
        back: { x: -0.3, z: -1.2, r: 1.2 },
        outside: { x: -3.55, z: 2.75, y: -0.06 },
        wall: { x: 0.3, z: 0, y: 1.8 }
      }
    });
  },
  carpark(k) {
    const m = flat(k, asphalt('#55585c'), 14, 9, 2.4);
    k.floor(14, 9.4, m, -0.6);
    for (let i = 0; i < 8; i++) k.box(0.1, 0.006, 3.4, '#e4dfd0', [-6.3 + i * 1.8, 0.004, -2.3]);
    const p1 = { blue: '#5f7f9a', red: '#b5483a', yellow: '#dba63c' };
    k.put('c_car_sedan', -1.85, -2.35, 0, 1, 0.28, p1);
    k.put('c_car_hatchback', 1.9, -2.4, 0, 1, 0.28, p1);
    k.put('c_car_taxi', 5.4, -2.3, 0, 1, 0.28);
    k.put('c_car_stationwagon', -5.45, -2.4, 0, 1, 0.28, { blue: '#8a8f94', green: '#8a8f94' });
    for (const x of [-3.65, 0.05, 3.7]) k.box(1.4, 0.12, 0.2, '#b5b0a2', [x, 0.06, -4.1], [0, 0, 0], 1);
    k.box(14, 0.16, 0.9, '#a39d90', [0, 0.08, -4.9]);
    hedge(k, -6.6, 6.6, -4.95, 1.1);
    streetLamp(k, 0.05, -4.25, 4.0, 1, '#dfe9f5', 1.15);
    streetLamp(k, -4.4, -4.25, 4.0, 1, '#dfe9f5', 0.9);
    k.sign('ROW F', 3.55, 2.1, -4.2, 0.9, 0.45, '#2c5a78', '#f4f1e6', false);
    k.cyl(0.03, 0.03, 2.1, '#777', [3.55, 1.05, -4.23]);

    group(k, [-3.1, 0, 0.35], 0.5, () => {
      const s = k.metal('#b9bfc2', 0.3);
      k.box(0.44, 0.34, 0.72, new THREE.MeshStandardMaterial({ color: '#c5cacc', wireframe: true }), [0, 0.68, 0]);
      k.box(0.44, 0.01, 0.72, s, [0, 0.5, 0]);

      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          k.cyl(0.011, 0.011, 0.44, s, [a * 0.2, 0.28, b * 0.32], [0, 0, 0], 6);
          k.cyl(0.045, 0.045, 0.025, INK, [a * 0.2, 0.05, b * 0.32], [0, 0, PI / 2]);
        }

      k.cyl(0.017, 0.017, 0.46, '#c9483a', [0, 0.98, -0.4], [0, 0, PI / 2], 10);
    });

    const marks: Mark[] = [
      mark(0, 0), mark(0.95, 0.05, -0.22), mark(-0.95, 0.1, 0.22), mark(1.85, 0.3, -0.45), mark(-1.85, 0.35, 0.45)
    ];

    return k.done({
      indoor: false,
      view: 'lot',
      land: { m, y: -0.014, tile: 2.4 },
      from: [{ x: -5.6, z: 0.6 }, { x: 5.6, z: 0.6 }],
      cam: { pos: [0.1, 1.66, 5.0], look: [0, 1.05, -0.4], fov: 35 },
      est: { pos: [5.8, 4.8, 8.2], look: [0, 0.7, -1.2] },
      seats: [seat(0.1, 0.4, 0, 0.1)],
      marks,
      amb: 'street',
      spots: {
        counter: { x: 1.9, z: -1.1, y: 0.86, r: 0.4 },
        left: { x: -1.95, z: 0.55, r: 1 },
        right: { x: 2.2, z: 0.75, r: 1 },
        floor: { x: 0.8, z: 0.9, r: 1.2 },
        back: { x: 0.05, z: -1.7, r: 0.7 },
        outside: { x: 0.0, z: -2.4, y: 0, yaw: 0 }
      }
    });
  },
  /** Level 3, late: concrete, columns, a low ceiling, and every car in here is gray. */
  garage(k) {
    const W = 15, D = 11, H = 2.78, zb = -5.0;

    const conc = canvasTex('concrete', 512, 512, (x, s) => {
      const r = rng(9);
      x.fillStyle = '#8d8c87';
      x.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)';
        x.fillRect(r() * s, r() * s, 2 + r() * 3, 2);
      }

      for (let i = 0; i < 14; i++) {
        const g = x.createRadialGradient(0, 0, 2, 0, 0, 20 + r() * 60);
        g.addColorStop(0, `rgba(30,28,26,${0.05 + r() * 0.07})`);
        g.addColorStop(1, 'rgba(30,28,26,0)');
        x.save();
        x.translate(r() * s, r() * s);
        x.scale(1, 0.6);
        x.fillStyle = g;
        x.fillRect(-90, -90, 180, 180);
        x.restore();
      }
    });

    const fl = k.tex(conc, 5, 3.6, 0.62), cw = k.tex(conc, 4, 0.8, 0.95);
    const cc = k.tex(conc, 0.6, 1.3, 0.95);
    k.floor(W, D, fl, zb + D / 2);
    k.box(W, H, 0.2, cw, [0, H / 2, zb - 0.1]);

    for (const s of [-1, 1]) {
      const w = k.box(0.2, H, D, cw, [s * W / 2, H / 2, zb + D / 2]);
      w.userData.live = true;
      w.castShadow = false;
      k.walls.push({ o: w, nx: -s });
    }

    k.box(W, 0.1, 0.02, '#e2b43f', [0, 1.0, zb + 0.012]);

    // The ceiling, with beams, pipes and lights that buzz
    const cg = new THREE.Group(), old = k.g;
    k.add(cg, [0, 0, 0]);
    k.g = cg;
    k.box(W, 0.12, D, '#77766f', [0, H + 0.06, zb + D / 2]).castShadow = false;
    for (let i = 0; i < 4; i++) k.box(W, 0.3, 0.4, cw, [0, H - 0.13, zb + 0.9 + i * 2.7]).castShadow = false;
    for (const [z, r, c] of [
      [-1.6, 0.06, '#a4453a'], [-1.2, 0.035, '#8f979b'], [1.4, 0.05, '#8f979b']
    ] as [number, number, string][]) k.cyl(r, r, W, c, [0, H - 0.34, z], [0, 0, PI / 2], 10);
    k.g = old;

    for (const [x, z, on] of [
      [-3.6, -0.3, 1], [0.4, -0.4, 1], [4.4, -0.3, 1], [-1.4, 2.4, 0.6]
    ] as [number, number, number][]) {
      const m = k.glows(new THREE.MeshBasicMaterial({ color: '#e6f3e4' }), 1.4 * on, 1.1 * on);
      k.box(1.3, 0.05, 0.16, '#9a9f9c', [x, H - 0.31, z]);
      const b = k.box(1.2, 0.035, 0.09, m, [x, H - 0.345, z]);
      b.castShadow = false;
      if (x === 4.4) k.ups.push((_, t) => {
          const f = Math.sin(t * 2.1) > 0.86 && Math.sin(t * 47) > 0 ? 0.25 : 1;
          (m as any).color.setRGB(1.25 * f, 1.32 * f, 1.24 * f);
        });
      if (on === 1) k.lamps.push({ p: [x, H - 0.4, z + 0.5], c: '#e2f0dc', i: 8.5, d: 7.5, day: 1 });
    }

    // Columns with the level and the row on them
    const col = (x: number, z: number, s = 0.52) => {
      k.box(s, H, s, cc, [x, H / 2, z]);
      k.box(s + 0.012, 0.75, s + 0.012, '#d9853f', [x, 0.42, z]);
      k.box(s + 0.014, 0.05, s + 0.014, '#f0e6d2', [x, 0.82, z]);

      print(k, 'level3f', s * 0.86, s * 1.24, [x, 1.55, z + s / 2 + 0.008], (q, w, h) => {
        q.fillStyle = '#d9853f';
        q.fillRect(0, 0, w, h);
        q.fillStyle = '#fff6e4';
        q.textAlign = 'center';
        q.font = `800 ${h * 0.42}px Anybody, sans-serif`;
        q.fillText('3F', w / 2, h * 0.48);
        q.font = `700 ${h * 0.13}px Atkinson, sans-serif`;
        q.fillText('LEVEL 3', w / 2, h * 0.7);
        q.fillText('ROW F', w / 2, h * 0.86);
      });
    };

    col(-2.55, -0.95);
    col(3.55, -0.95);
    col(-2.75, 2.35);
    col(6.2, 2.35);
    for (let i = 0; i < 9; i++) k.box(0.1, 0.006, 4.0, '#d9d4c4', [-7.1 + i * 1.82, 0.005, -2.9]);
    const g = { blue: '#8b9197', red: '#8b9197', green: '#8b9197', yellow: '#a9adb0', wood: '#6f7478' };
    const dk = { blue: '#6c7278', red: '#6c7278', green: '#6c7278', yellow: '#8f9498', wood: '#5f6468' };
    k.put('c_car_stationwagon', -5.4, -2.75, 0, 1, 0.28, dk);
    k.put('c_car_hatchback', -1.15, -3.0, 0, 1, 0.28, g);
    k.put('c_car_sedan', 1.62, -2.7, 0, 1, 0.28, dk);
    k.put('c_car_hatchback', 5.3, -2.95, 0, 1, 0.28, g);
    k.put('c_car_sedan', 6.4, 1.6, PI / 2, 1, 0.28, g);

    // The one with its door open and the light on inside
    k.box(0.02, 0.62, 0.98, '#17181c', [0.652, 0.72, -2.45]);
    k.box(0.02, 0.4, 0.78, k.emit('#ffd9a0', 0.8), [0.645, 1.24, -2.5]).castShadow = false;

    group(k, [0.64, 0, -1.98], 0, () => {
      const L = new THREE.Group();
      k.add(L, [0, 0, 0], [0, 0.95, 0]);
      const q = k.g;
      k.g = L;
      k.box(0.055, 0.62, 0.98, '#6c7278', [0, 0.72, -0.49], [0, 0, 0], 0);

      k.box(
        0.03,
        0.36,
        0.72,
        new THREE.MeshPhysicalMaterial({ color: '#2f3a42', transparent: true, opacity: 0.55, roughness: 0.1 }),
        [0, 1.2, -0.44]
      );

      for (const z of [-0.08, -0.82]) k.box(0.045, 0.4, 0.05, '#6c7278', [0, 1.2, z]);
      k.box(0.045, 0.05, 0.8, '#6c7278', [0, 1.4, -0.44]);
      k.box(0.02, 0.05, 0.14, '#c5cacc', [-0.035, 0.86, -0.82], [0, 0, 0], 1);
      k.g = q;
    });

    k.light([0.5, 1.1, -2.1], '#ffd49a', 2.4, 2.6, 1);

    print(k, 'plate', 0.42, 0.19, [1.62, 0.6, -0.52], (x, w, h) => {
      x.fillStyle = '#f3f1e8';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#2f5b8c';
      x.lineWidth = 4;
      x.strokeRect(3, 3, w - 6, h - 6);
      x.fillStyle = '#24406a';
      x.font = '800 31px AtkinsonMono, monospace';
      x.textAlign = 'center';
      x.fillText('7KD 482', w / 2, 40);
    });

    // The elevator, lit, with a camera over it
    k.gapZ = zb;
    const ex = -3.6;
    k.door(ex, 1.15, 2.1, zb + 0.02, '#aab2b6', '#c5cbcc', { look: 'sliding', behind: 'work' });
    k.box(0.34, 0.14, 0.03, INK, [ex, 2.36, zb + 0.13], [0, 0, 0], 1);

    print(
      k, 'lift3', 0.26, 0.09, [ex, 2.36, zb + 0.148], (x, w, h) => {
        x.fillStyle = '#1c1e22';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#ffb46a';
        x.font = '700 22px AtkinsonMono, monospace';
        x.textAlign = 'center';
        x.fillText('3', w / 2, 21);
      }, { lit: 1.4 }
    );

    k.mesh(blob(0.07, 0.05, 0.07, 2.2, 8), INK, [ex + 0.85, 2.5, zb + 0.12]);
    k.ball(0.01, 0.01, 0.01, k.emit('#ff5a4a', 1.6), [ex + 0.85, 2.47, zb + 0.19]);
    k.light([ex, 2.3, zb + 0.8], '#fff0d0', 4.6, 4.4, 1);
    k.sign('LOST TICKET PAYS FULL DAY', 0.35, 1.72, zb + 0.03, 1.3, 0.34, '#f0e6d2', '#8c2f2a');
    k.sign('EXIT', 5.4, 2.36, zb + 0.03, 0.6, 0.24, '#2f8a58', '#f4fff6', true);
    trashBin(k, ex + 1.05, zb + 0.4, '#5d666b', 0.6);

    return k.done({
      indoor: true,
      dim: 0.62,
      wallZ: zb + 0.02,
      gaps: [],
      view: 'none',
      midZ: -0.6,
      from: [{ x: -6.4, z: 0.9 }, { x: 6.2, z: 0.3 }],
      foothold: { x: 0.3, z: -0.8 },
      seats: [seat(0.1, 0.4, 0, 0.1), seat(0.95, -0.35, 0, 0.78)],
      marks: [mark(-0.42, -0.72, 0.5), mark(0.36, -0.78, -0.5), mark(-1.35, 0.1, 0.4), mark(1.6, 0.35, -0.5)],
      cam: { pos: [-0.35, 1.66, 5.0], look: [-0.15, 1.05, -0.6], fov: 36 },
      est: { pos: [3.2, 2.35, 5.4], look: [-0.3, 0.9, -1.6] },
      amb: 'garage',
      keyX: -2.2,
      spots: {
        counter: { x: 1.62, z: -1.15, y: 0.9, r: 0.4 },
        left: { x: -1.7, z: 0.9, r: 1 },
        right: { x: 2.4, z: 0.7, r: 1 },
        floor: { x: 0.75, z: 0.85, r: 1.2 },
        back: { x: -2.6, z: -3.6, r: 0.8 },
        outside: { x: -4.5, z: 1.7, y: 0 },
        wall: { x: 1.8, z: 0, y: 1.8 }
      }
    });
  },
  park(k, o) {
    const g = k.grass(12, 8.4, '#6b9150');
    k.box(12, 0.014, 1.7, '#c9b48f', [0, 0.008, 0.2]);
    for (let i = 0; i < 40; i++)
      k.ball(0.02 + k.r() * 0.02, 0.008, 0.02, ['#b39c74', '#d9c8a4', '#a08a66'][i % 3], [
        (k.r() - 0.5) * 11, 0.017, 0.2 + (k.r() - 0.5) * 1.5
      ]);
    leafy(k, -3.7, -2.1, 1.4);
    leafy(k, 3.6, -2.9, 1.25, '#8a9a45');
    leafy(k, -1.2, -3.5, 1.05);
    leafy(k, 5.4, -0.9, 0.95, '#7f9a4c');
    leafy(k, -5.4, -0.8, 1.05, '#6f9a54');
    k.put('c_bench', 0.1, -1.0, 0, 0.98);
    k.box(1.76, 0.3, 0.05, '#8a4a38', [0.1, 0.72, -1.27], [-0.14, 0, 0], 1);
    for (const s of [-1, 1]) k.box(0.05, 0.5, 0.05, '#5a5f63', [0.1 + s * 0.7, 0.62, -1.27], [-0.14, 0, 0]);
    streetLamp(k, -2.05, -1.05, 3.1, 1);
    trashBin(k, 1.45, -1.05, '#4d5f5a', 0.66);
    hedge(k, -5.6, -2.4, -3.9, 0.95);
    hedge(k, 1.2, 5.6, -4.0, 1.05);

    // The pond, with reeds and ducks
    const w = new THREE.MeshPhysicalMaterial({ color: '#6fa3b0', roughness: 0.08, metalness: 0.15, clearcoat: 1 });
    k.mesh(new THREE.CircleGeometry(1.25, 48), '#a08a66', [3.0, 0.009, -1.45], [-PI / 2, 0, 0], [1.44, 0.8, 1], false);
    k.mesh(new THREE.CircleGeometry(1.25, 48), w, [3.0, 0.014, -1.45], [-PI / 2, 0, 0], [1.35, 0.7, 1], false);

    for (let i = 0; i < 11; i++) {
      const a = 0.5 + i * 0.21, x = 3.0 + Math.cos(a) * 1.72;
      const z = -1.45 - Math.sin(a) * 0.9;
      k.cyl(0.006, 0.008, 0.42 + k.r() * 0.2, '#6f8f4c', [x, 0.25, z], [k.r() * 0.2, 0, k.r() * 0.2 - 0.1], 5);
      if (i % 2) k.mesh(blob(0.016, 0.05, 0.016, 2.2, 6), '#7a5138', [x, 0.5, z]);
    }

    for (let i = 0; i < 3; i++) {
      const d = new THREE.Group(), old = k.g;
      d.userData.live = d.userData.loose = true;
      k.g = d;
      duck(k, i !== 1);
      k.g = old;
      k.g.add(d);

      k.ups.push((_, t) => {
        const a = t * 0.13 + i * 2.1;
        d.position.set(3.0 + Math.sin(a) * 1.1, 0.008 * Math.sin(t * 2 + i), -1.45 + Math.cos(a) * 0.5);
        d.rotation.y = a + PI / 2;
      });
    }

    for (let i = 0; i < 14; i++) {
      const x = (k.r() - 0.5) * 9, z = -1.6 - k.r() * 1.6;
      if (Math.abs(x - 3) < 2) continue;
      k.cyl(0.004, 0.004, 0.13, '#5f8a4a', [x, 0.065, z], [0, 0, 0], 4);
      k.mesh(blob(0.022, 0.012, 0.022, 2, 3), ['#f4efe2', '#f0c04c', '#d9a9c4'][i % 3], [x, 0.135, z]);
    }

    const night = o.time === 'night' || o.time === 'evening' || o.time === 'dusk';

    return k.done({
      indoor: false,
      view: 'trees',
      land: { m: g, y: -0.014, tile: 2.2 },
      from: [{ x: -5.4, z: 0.3 }, { x: 5.4, z: 0.3 }],
      // turned toward each other: from straight ahead, somebody on a bench looks like they're standing in it
      seats: [seat(-0.25, -0.78, 0.72, 0.46), seat(0.52, -0.78, -0.72, 0.46), seat(-0.9, -0.3, 0.3, 0.1)],
      marks: [
        mark(0, 0.05), mark(0.92, -0.1, -0.22), mark(-0.92, -0.1, 0.22), mark(1.72, -0.3, -0.4), mark(-1.72, -0.2, 0.4)
      ],
      cam: { pos: [0.1, 1.52, 4.6], look: [0.1, 0.95, -0.5], fov: 34 },
      est: { pos: [5, 3.8, 8.2], look: [0, 0.6, -0.9] },
      amb: night ? 'crickets' : 'birds',
      spots: {
        table: { x: 0.55, z: -0.98, y: 0.451, r: 0.35 },
        counter: { x: 0.55, z: -0.98, y: 0.451, r: 0.35 },
        bed: { x: 0.55, z: -0.98, y: 0.451, r: 0.35 },
        left: { x: -1.9, z: -0.1, r: 1 },
        right: { x: 2.0, z: 0.25, r: 1 },
        floor: { x: 0.8, z: 0.8, r: 1.2 },
        back: { x: -0.6, z: -2.2, r: 1.2 },
        outside: { x: 0.6, z: -5.2 }
      }
    });
  },
  field(k, o) {
    const g = k.grass(14, 9.4, '#5f8f4b');
    for (const z of [1.2, -3.4]) k.box(14, 0.008, 0.08, '#f0efe6', [0, 0.008, z]);
    k.box(0.08, 0.008, 4.6, '#f0efe6', [-3.2, 0.008, -1.1]);
    const wh = '#f3f1ea';
    for (const x of [1.6, 5.2]) {
      k.cyl(0.045, 0.045, 1.95, wh, [x, 0.97, -3.1]);
      k.cyl(0.03, 0.03, 2.1, wh, [x, 0.95, -3.62], [0.46, 0, 0], 9);
    }
    k.cyl(0.045, 0.045, 3.69, wh, [3.4, 1.94, -3.1], [0, 0, PI / 2]);

    const net = canvasTex('net', 128, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = 'rgba(240,244,240,.95)';
      x.lineWidth = 3;

      for (let i = 0; i <= 8; i++) {
        x.beginPath();
        x.moveTo(i * 16, 0);
        x.lineTo(i * 16, h);
        x.moveTo(0, i * 16);
        x.lineTo(w, i * 16);
        x.stroke();
      }
    }).clone();

    net.repeat.set(3.4, 2);
    net.needsUpdate = true;

    const nm = new THREE.MeshBasicMaterial({
      map: net,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    k.mesh(new THREE.PlaneGeometry(3.6, 2.15), nm, [3.4, 0.96, -3.62], [-0.46, 0, 0], 1, false);
    k.put('c_bench', -1.7, -1.35, 0.12, 0.95);
    k.mesh(blob(0.05, 0.12, 0.05, 2.6, 7), '#4f97b5', [-2.25, 0.56, -1.3]);
    put(k, 'bag', [-0.62, 0, -1.45], 0.4, 1.0, { color: '#3f5f8a' });
    put(k, 'ball', [0.98, 0, 0.45], 0, 1);
    for (let i = 0; i < 6; i++)
      k.mesh(new THREE.ConeGeometry(0.1, 0.22, 14), '#e2703a', [-4.7 + i * 0.7, 0.12, -2.6 + (i % 2) * 0.3]);
    for (let i = 0; i < 6; i++)
      k.box(0.2, 0.012, 0.2, '#c95f2f', [-4.7 + i * 0.7, 0.012, -2.6 + (i % 2) * 0.3], [0, 0, 0], 1);
    for (let i = 0; i < 6; i++) leafy(k, -6.0 + i * 2.45, -4.5, 1.15 + (i % 2) * 0.25, i % 3 ? '#5f8a4c' : '#7a9a4c');
    k.box(1.5, 0.92, 0.1, '#2c3f38', [-3.9, 1.8, -3.65], [0, 0, 0], 0);

    print(k, 'score', 1.36, 0.76, [-3.9, 1.8, -3.595], (x, w, h) => {
      x.fillStyle = '#1c2a26';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#f4f1e6';
      x.textAlign = 'center';
      x.font = '700 30px Atkinson';
      x.fillText('HOME', w * 0.27, 44);
      x.fillText('AWAY', w * 0.73, 44);
      x.fillStyle = '#f3c451';
      x.font = '800 92px AtkinsonMono, monospace';
      x.fillText('0', w * 0.27, 144);
      x.fillText('9', w * 0.73, 144);
      x.fillStyle = '#f4f1e6';
      x.font = '600 24px Atkinson';
      x.fillText('2nd HALF', w / 2, 200);
    });

    for (const s of [-1, 1]) k.cyl(0.045, 0.045, 1.6, '#5a4636', [-3.9 + s * 0.6, 0.72, -3.68]);
    const night = o.time === 'night' || o.time === 'evening';
    if (night) {
      for (const x of [-5.4, 5.8]) streetLamp(k, x, -3.8, 5.2, x > 0 ? -1 : 1, '#eaf2ff', 1.7);
    }

    return k.done({
      indoor: false,
      view: 'trees',
      land: { m: g, y: -0.014, tile: 2.2 },
      from: [{ x: -5.6, z: 0.2 }, { x: 5.6, z: 0.2 }],
      seats: [seat(-1.95, -1.06, 0.15, 0.45), seat(-1.3, -1.12, 0.1, 0.45), seat(0.1, 0, 0, 0.1)],
      marks: [
        mark(0, 0), mark(0.92, -0.22, -0.22), mark(-0.92, -0.22, 0.22), mark(1.72, -0.75, -0.4),
        mark(-1.72, -0.45, 0.4)
      ],
      cam: { pos: [0, 1.5, 4.8], look: [0, 0.9, -0.5], fov: 35 },
      est: { pos: [5.4, 4.2, 8.6], look: [0, 0.4, -1.2] },
      amb: 'birds',
      spots: {
        table: { x: -1.25, z: -1.35, y: 0.437, r: 0.4 },
        counter: { x: -1.25, z: -1.35, y: 0.437, r: 0.4 },
        bed: { x: -1.25, z: -1.35, y: 0.437, r: 0.4 },
        left: { x: -1.95, z: 0.2, r: 1 },
        right: { x: 2.0, z: -0.2, r: 1 },
        floor: { x: 0.45, z: 0.95, r: 1.2 },
        back: { x: 0.2, z: -2.3, r: 1.4 },
        outside: { x: 0.4, z: -5.6 }
      }
    });
  },
  /** Where everything gets built: nothing here but the floor and light. */
  empty(k) {
    const d = k.cyl(
      4.7, 4.7, 0.05,
      new THREE.MeshStandardMaterial({ color: '#111b25', roughness: 0.42, metalness: 0.35 }),
      [0, -0.025, -0.6], [0, 0, 0], 96
    );

    d.castShadow = false;

    for (const [r, w, c, e] of [
      [4.62, 0.05, '#9fe2ff', 1.5], [3.1, 0.02, '#9fe2ff', 0.5], [1.55, 0.02, '#ffe08a', 0.7]
    ] as [number, number, string, number][]) {
      const m = k.mesh(new THREE.RingGeometry(r - w, r, 128), k.emit(c, e), [0, 0.004, -0.6], [-PI / 2, 0, 0]);
      m.castShadow = m.receiveShadow = false;
    }

    k.light([-2.2, 3.6, 1.6], '#dff1ff', 9, 8, 0.4);
    k.light([2.4, 3.4, 1.2], '#fff1d6', 7, 8, 0.4);
    k.light([0, 3.2, -2.6], '#9fe2ff', 7, 7, 0.4);
    const mk: Mark[] = [
      mark(0, -0.3), mark(0.95, -0.55, -0.2), mark(-0.95, -0.55, 0.2), mark(1.95, -0.95, -0.3), mark(-1.9, -0.95, 0.3),
      mark(0.5, -1.5, -0.1), mark(-0.5, -1.55, 0.1), mark(1.5, -1.75, -0.2), mark(-1.5, -1.8, 0.2)
    ];

    return k.done({
      indoor: true,
      view: 'none',
      wallZ: undefined,
      marks: mk,
      from: [{ x: -4.3, z: -0.8 }, { x: 4.3, z: -0.8 }],
      cam: { pos: [0, 1.72, 5.4], look: [0, 1.12, -0.6], fov: 36 },
      est: { pos: [0, 3.2, 10.5], look: [0, 1.3, -0.6] },
      amb: 'lab'
    });
  },
};

const WOOD = '#8a5a3c';
