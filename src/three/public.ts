import * as THREE from 'three';
import { lookFor, defaultPlayer } from '../data/cast';
import { MOOD } from './face';
import { blob, Puppet } from './puppet';
import { cloth, Kit, Mark, V3 } from './kit';
import {
  cabinets, counter, COUNTER, fridge, group, lightSwitch, noticeBoard, outlet, print, radiator, roundTable, sconce,
  shade, sink, trashBin, basket, coatHooks, doormat, quilt
} from './parts';
import { mark, seat } from './homes';
import type { B } from './sets';
import { shiny } from './shapes';
import { heartScreen, hospitalBed, put } from './things';

/** Where people work, eat, wait and get better. */
const PI = Math.PI, INK = '#24262c';

const clearGlass = (c = '#cfe4ea', o = 0.24) => new THREE.MeshPhysicalMaterial({
  color: c,
  transparent: true,
  opacity: o,
  roughness: 0.05,
  clearcoat: 0.8
});

const tumbler = (k: Kit, x: number, y: number, z: number, c: string, full = 0.6) => {
  k.cyl(0.034, 0.029, 0.1, clearGlass('#dfeef2', 0.35), [x, y + 0.05, z]);
  k.cyl(
    0.031,
    0.027,
    0.09 * full,
    new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity: 0.86, roughness: 0.1 }),
    [x, y + 0.006 + 0.045 * full, z]
  );
};

const wineGlass = (k: Kit, x: number, y: number, z: number, full = true) => {
  const g = clearGlass('#e6f0f2', 0.3);
  k.cyl(0.032, 0.034, 0.004, g, [x, y + 0.002, z]);
  k.cyl(0.004, 0.004, 0.08, g, [x, y + 0.045, z]);
  k.mesh(blob(0.034, 0.045, 0.034, 2.1, 8), g, [x, y + 0.125, z]);
  if (full)
    k.mesh(blob(0.027, 0.022, 0.027, 2.1, 7), new THREE.MeshPhysicalMaterial({ color: '#7a1f30', roughness: 0.1 }), [
      x, y + 0.108, z
    ]);
};

const setting = (k: Kit, x: number, y: number, z: number, ry: number) => group(k, [x, y, z], ry, () => {
  k.mesh(new THREE.CylinderGeometry(0.115, 0.075, 0.016, 30), '#f4efe4', [0, 0.008, 0]);
  k.box(0.07, 0.012, 0.13, '#8c3f38', [0.17, 0.006, 0], [0, 0.05, 0], 1);
  const m = k.metal('#cfd4d6', 0.2);
  for (const q of [-0.012, 0.012]) k.box(0.008, 0.003, 0.15, m, [0.17 + q, 0.014, 0]);
  wineGlass(k, 0.12, 0, -0.14);
});

/** A desk somebody uses: a screen, a keyboard, a mug, notes, and whatever they forgot to throw away. */
function workDesk(k: Kit, x: number, z: number, ry: number, n: number, chair = '#4d6478') {
  group(k, [x, 0, z], ry, () => {
    k.box(1.42, 0.035, 0.7, ['#c49a6c', '#d3cdbf'][n % 2], [0, 0.735, 0], [0, 0, 0], 0);
    for (const s of [-1, 1]) {
      k.box(0.05, 0.72, 0.62, '#565b60', [s * 0.66, 0.36, 0]);
    }
    k.box(1.28, 0.3, 0.02, '#8f979b', [0, 0.56, 0.24]);
    k.box(0.36, 0.5, 0.46, '#d9dad5', [0.42, 0.27, -0.06], [0, 0, 0], 1);
    k.monitor(-0.16, 0.752, 0.08, PI);
    k.box(0.36, 0.014, 0.12, '#e3e0d8', [-0.16, 0.76, -0.16], [0, 0, 0], 1);
    k.mesh(blob(0.028, 0.014, 0.045, 2.4, 6), '#e3e0d8', [0.1, 0.766, -0.16]);
    put(k, 'coffee', [0.42, 0.752, 0.02], PI - 0.6, 1);
    k.cyl(0.036, 0.032, 0.1, '#4a4d52', [0.58, 0.8, 0.16]);

    for (let i = 0; i < 4; i++)
      k.cyl(
        0.004, 0.004, 0.15, ['#c9483a', '#2f5b8c', '#e2a63a', '#3f8a5a'][i],
        [0.58 + Math.sin(i * 1.6) * 0.016, 0.87, 0.16 + Math.cos(i * 1.6) * 0.016],
        [Math.cos(i * 1.6) * 0.16, 0, -Math.sin(i * 1.6) * 0.16], 6
      );

    for (let i = 0; i < 4; i++)
      k.box(0.21, 0.004, 0.28, i % 2 ? '#f4efe3' : '#e9e4d8', [0.36, 0.756 + i * 0.004, -0.2], [
        0, 0.12 * (i - 1.5), 0
      ]);
    for (let i = 0; i < 3; i++)
      k.box(0.07, 0.07, 0.003, ['#f7e27a', '#f0a890', '#9fd0c8'][i], [-0.4 + i * 0.075, 1.0 + (i % 2) * 0.02, 0.0955], [
        0, 0, (i - 1) * 0.08
      ]);

    if (n % 3 === 0) k.plant(-0.58, 0.12, 0.42, 0.752);
    else if (n % 3 === 1) put(k, 'photo', [-0.56, 0.752, 0.05], PI + 0.3, 0.7);
    else
      for (let i = 0; i < 3; i++)
        k.ball(0.035, 0.035, 0.035, ['#e2a63a', '#7fa34a', '#c9483a'][i], [
          -0.56 + i * 0.05, 0.787, 0.02 + (i % 2) * 0.05
        ]);
  });

  const c = Math.cos(ry), s = Math.sin(ry), cx = x + (0.08 * c - 0.62 * s);
  const cz = z + (-0.08 * s - 0.62 * c);
  k.officeChair(cx - 0.12 * c, cz, ry, chair);
  return { x: cx - 0.12 * c, z: cz + 0.05 * c };
}

const OFFICE_FLOOR = (k: Kit) => k.tex(k.tiles('#76858c', '#6f7e86', 6), 2.4, 1.7, 0.95);

export const PUBLIC: Record<string, B> = {
  office(k, o) {
    k.paint = { blue: '#4f6f86', wood: '#a98158' };
    k.room(8, 5.6, 3, '#c3cac8', OFFICE_FLOOR(k), {
      holes: [[-2.3, 0.75, 2.2, 1.7, 'win'], [0.5, 0.75, 2.2, 1.7, 'win'], [3.2, 0, 0.95, 2.15, '#b99467']]
    });
    const a = workDesk(k, -1.75, -1.3, 0, 0);
    const b = workDesk(k, 1.35, -1.3, 0, 1, '#8a4a3f');
    const c = workDesk(k, 3.35, 0.75, -PI / 2, 2, '#4d6478');
    put(k, 'coat', [b.x, 0.62, -2.13], 0, 0.8, { place: 'hand', color: '#5a4a5c' });
    k.plant(-3.55, -2.3, 1.4);
    k.plant(-0.2, -2.4, 1.1);
    put(k, 'printer', [-3.55, 0, -0.55], PI / 2, 1);
    noticeBoard(k, -0.92, 1.72, -2.79, 0.5, 0.95, o.seed);
    k.box(1.2, 0.8, 0.03, '#e9ece8', [-3.97, 1.62, 0.75], [0, PI / 2, 0]);

    for (let i = 0; i < 9; i++)
      k.box(
        0.13,
        0.13,
        0.004,
        ['#f0d060', '#e88a6a', '#9ac0c8', '#f4efe2'][i % 4],
        [-3.95, 1.45 + (i % 3) * 0.17, 0.35 + Math.floor(i / 3) * 0.24],
        [(i % 3 - 1) * 0.06, PI / 2, 0]
      );

    for (let i = 0; i < 2; i++) {
      k.box(0.46, 1.1, 0.55, '#cdd0cb', [3.72, 0.56, -1.95 + i * 0], [0, 0, 0], 1);
    }
    for (let i = 0; i < 3; i++) k.box(0.4, 0.3, 0.012, '#dcdfd9', [3.72, 0.22 + i * 0.34, -1.67], [0, 0, 0], 1);
    put(k, 'trophy', [3.72, 1.11, -1.98], 0, 0.75);
    put(k, 'clock', [1.98, 2.2, -2.77], 0, 0.9);
    trashBin(k, -0.75, -1.05, '#5d666b', 0.36);
    lightSwitch(k, 2.55, -2.8);
    for (const x of [-1.8, 1.6]) k.tube(x, 2.94, -0.6);
    put(k, 'boxes', [-3.45, 0, 1.55], 1.2, 0.62, { place: 'table' });

    return k.done({
      view: 'city',
      floorUp: 5,
      seats: [seat(a.x, a.z, 0, 0.5), seat(b.x, b.z, 0, 0.5), seat(c.x - 0.02, c.z, -PI / 2, 0.5)],
      marks: [
        mark(0, -0.4), mark(0.98, -0.42, -0.25), mark(-0.98, -0.42, 0.25), mark(1.95, 0.1, -0.5), mark(-1.95, 0.1, 0.5)
      ],
      cam: { pos: [0, 1.72, 4.7], look: [0, 1.05, -0.5], fov: 35 },
      amb: 'office',
      spots: {
        table: { x: -1.6, z: -1.2, y: 0.752, r: 0.6 },
        counter: { x: 1.5, z: -1.2, y: 0.752, r: 0.6 },
        bed: { x: 1.5, z: -1.2, y: 0.752, r: 0.6 },
        left: { x: -2.6, z: 0.1, r: 1 },
        right: { x: 2.35, z: -0.5, r: 0.9 },
        floor: { x: 0.8, z: 0.75, r: 1.2 },
        back: { x: -0.1, z: -1.7, r: 1 },
        wall: { x: 2.05, z: 0, y: 1.6 }
      }
    });
  },
  meeting(k, o) {
    k.room(7.4, 5.4, 2.9, '#aebdbd', k.tex(k.tiles('#54636b', '#4e5d65', 6), 2.4, 1.7, 0.95), {
      holes: [[2.65, 0, 0.95, 2.15, '#b99467']]
    });
    k.box(2.5, 1.35, 0.06, '#3a3f44', [-0.55, 1.62, -2.67]);

    // nobody has booked this one in years, so the screen's off and the table's empty
    const unused = o.prop === 'unused';
    if (unused) k.box(2.38, 1.24, 0.01, shiny('#15181c', 0.22), [-0.55, 1.62, -2.638]);
    else print(
      k, 'slides', 2.38, 1.24, [-0.55, 1.62, -2.635], (x, W, H) => {
        x.fillStyle = '#eef3f3';
        x.fillRect(0, 0, W, H);
        x.fillStyle = '#39505c';
        x.font = '800 34px Atkinson';
        x.fillText('Q3: where we are', 36, 58);
        const v = [0.18, 0.44, 0.7, 0.33, 0.58];
        v.forEach((q, i) => {
          x.fillStyle = i % 2 ? '#c9684a' : '#4f7f92';
          x.fillRect(48 + i * 66, H - 44 - q * 230, 44, q * 230);
        });
        x.fillStyle = '#9fb0b6';
        for (let i = 0; i < 5; i++) x.fillRect(430, 110 + i * 38, 200 - (i % 3) * 40, 12);
        x.strokeStyle = '#c9684a';
        x.lineWidth = 6;
        x.beginPath();
        x.moveTo(430, 330);
        x.lineTo(520, 318);
        x.lineTo(600, 345);
        x.lineTo(676, 300);
        x.stroke();
      }, { lit: 0.92 }
    ).castShadow = false;

    k.box(3.5, 0.06, 1.25, '#b98d61', [0, 0.72, 0.35], [0, 0, 0], 1);
    for (const s of [-1, 1]) k.box(0.1, 0.7, 0.8, '#4b4e52', [s * 1.25, 0.35, 0.35]);
    k.box(0.3, 0.02, 0.16, INK, [0, 0.755, 0.35], [0, 0, 0], 1);
    for (const [x, z, ry] of [
      [-1.05, -0.62, 0], [0, -0.68, 0], [1.05, -0.62, 0], [-2.1, 0.35, PI / 2], [2.1, 0.35, -PI / 2]
    ]) k.officeChair(x, z, ry, '#3f5162');
    if (!unused) {
      put(k, 'laptop', [-0.62, 0.75, 0.05], PI, 0.95);
      put(k, 'laptop', [0.95, 0.75, 0.62], 0.1, 0.95);
      tumbler(k, 0.3, 0.75, 0.62, '#dfeef2', 0.7);
      put(k, 'bag', [1.75, 0, -0.25], 0.5, 0.95, { color: '#5a4636' });
    }

    for (let i = 0; i < (unused ? 0 : 4); i++) {
      put(k, 'coffee', [-1.25 + i * 0.8, 0.75, 0.14 + (i % 2) * 0.34], i * 1.3, 1);
      k.box(0.21, 0.01, 0.29, '#f2eee4', [-1.02 + i * 0.75, 0.756, 0.2], [0, 0.2 * (i - 1.5), 0]);
      k.cyl(
        0.004, 0.004, 0.14, ['#2f5b8c', '#c9483a'][i % 2], [-0.86 + i * 0.75, 0.764, 0.22], [PI / 2, 0, 0.3 * i], 6
      );
    }

    // A sideboard with coffee
    k.box(1.3, 0.72, 0.42, '#8a7a66', [-2.75, 0.38, -2.42], [0, 0, 0], 1);
    for (const s of [-1, 1]) k.box(0.6, 0.6, 0.012, '#9a8a74', [-2.75 + s * 0.31, 0.38, -2.2], [0, 0, 0], 1);
    k.cyl(0.075, 0.085, 0.26, k.metal('#c5cacc', 0.25), [-3.05, 0.88, -2.42]);
    for (let i = 0; i < 4; i++)
      k.cyl(0.034, 0.028, 0.075, '#f4efe4', [-2.76 + (i % 2) * 0.09, 0.78, -2.46 + Math.floor(i / 2) * 0.09]);
    k.plant(-3.3, 0.0, 1.3);
    put(k, 'clock', [1.55, 2.05, -2.67], 0, 0.95);
    lightSwitch(k, 2.0, -2.7);
    outlet(k, 1.55, -2.7);
    k.tube(0, 2.84, 0.1, 2.4);

    return k.done({
      view: 'city',
      floorUp: 5,
      seats: [
        seat(0, -0.6, 0, 0.5), seat(1.05, -0.56, -0.12, 0.5), seat(-1.05, -0.56, 0.12, 0.5),
        seat(2.02, 0.35, -1.2, 0.5), seat(-2.02, 0.35, 1.2, 0.5)
      ],
      marks: [
        mark(0.35, -1.3), mark(1.5, -1.35, -0.2), mark(-0.75, -1.4, 0.15), mark(2.5, -0.9, -0.5), mark(-2.3, -0.9, 0.5)
      ],
      cam: { pos: [0, 1.78, 4.4], look: [0, 1.0, -0.6], fov: 36 },
      amb: 'office',
      spots: {
        table: { x: 0.35, z: 0.55, y: 0.75, r: 0.9 },
        counter: { x: -2.35, z: -2.38, y: 0.74, r: 0.3 },
        bed: { x: 0.35, z: 0.55, y: 0.75, r: 0.9 },
        left: { x: -2.7, z: -1.1, r: 0.8 },
        right: { x: 2.75, z: -0.5, r: 0.8 },
        floor: { x: 1.9, z: 1.2, r: 1 },
        back: { x: 1.2, z: -1.95, r: 0.8 },
        front: { x: 1.9, z: 1.2, r: 0.9 },
        wall: { x: 1.55, z: 0, y: 1.7 }
      }
    });
  },
  bossoffice(k) {
    k.paint = { blue: '#7a4a3f', yellow: '#5a6a72', wood: '#6e4733' };

    k.room(6.9, 5, 2.95, '#8c9a96', k.tex(k.tiles('#5d5148', '#574b43', 6), 2, 1.5, 0.95), {
      holes: [[0.3, 0.8, 2.5, 1.7, 'win'], [2.72, 0, 0.92, 2.15, '#6e4733']],
      wains: '#7a5a42',
      trim: '#6b4b36'
    });

    k.box(2.1, 0.07, 0.95, '#6e4733', [0.2, 0.75, -0.35], [0, 0, 0], 1);
    k.box(1.9, 0.68, 0.06, '#5e3c2b', [0.2, 0.37, -0.02]);
    for (const s of [-1, 1]) {
      k.box(0.06, 0.72, 0.8, '#5e3c2b', [0.2 + s * 0.94, 0.36, -0.38]);
      k.box(0.6, 0.5, 0.012, '#6a4632', [0.2 + s * 0.45, 0.38, 0.016], [0, 0, 0], 1);
    }
    k.officeChair(0.2, -1.3, 0, '#2f2a2c');
    k.monitor(0.88, 0.785, -0.42, PI + 0.6);
    put(k, 'papers', [0.12, 0.785, -0.28], 0.1, 0.95);
    k.lamp(-0.66, -0.45, 0.785, true, '#ffcf94', 0.75, { shade: '#4f7a5a', base: '#b9975a' });
    put(k, 'coffee', [-0.32, 0.785, -0.12], 0.6, 0.95);
    put(k, 'photo', [1.08, 0.785, -0.1], PI - 0.5, 0.72);
    k.box(0.24, 0.05, 0.07, '#b9975a', [-0.12, 0.81, 0.04], [0, 0, 0], 1);
    k.shelfUnit(-2.6, -2.2, 0, 1.35, 2.1, '#6e4733');
    put(k, 'trophy', [-2.3, 2.115, -2.2], 0, 0.8);
    k.plant(1.92, -2.05, 1.35);

    for (let i = 0; i < 2; i++) {
      k.box(0.38, 0.3, 0.025, '#3a2c22', [-1.45, 2.05 - i * 0.4, -2.485]);
      print(k, 'diploma', 0.32, 0.24, [-1.45, 2.05 - i * 0.4, -2.47], (x, W, H) => {
        x.fillStyle = '#f6efdc';
        x.fillRect(0, 0, W, H);
        x.strokeStyle = '#b9975a';
        x.lineWidth = 3;
        x.strokeRect(6, 6, W - 12, H - 12);
        x.fillStyle = '#4a4036';
        x.fillRect(W * 0.25, 18, W * 0.5, 5);
        for (let j = 0; j < 3; j++) x.fillRect(W * 0.2, 32 + j * 8, W * 0.6, 2);
        x.fillStyle = '#c9483a';
        x.beginPath();
        x.arc(W * 0.74, H * 0.78, 6, 0, 7);
        x.fill();
      });
    }

    k.put('f_chair_A', -1.75, 0.75, 2.2, 1, 0);
    k.put('f_chair_A', 2.2, 0.75, -2.2, 1, 0);
    k.rug('f_rug_rectangle_A', 0.2, 1.0, 1.25);

    // Coat stand
    k.cyl(0.02, 0.025, 1.75, '#4a2f24', [-3.05, 0.88, -1.2]);
    k.cyl(0.19, 0.22, 0.04, '#4a2f24', [-3.05, 0.02, -1.2]);

    for (let i = 0; i < 4; i++)
      k.cyl(
        0.011, 0.011, 0.17, '#4a2f24', [-3.05 + Math.sin(i * PI / 2) * 0.07, 1.7, -1.2 + Math.cos(i * PI / 2) * 0.07],
        [Math.cos(i * PI / 2) * 0.9, 0, -Math.sin(i * PI / 2) * 0.9], 8
      );

    put(k, 'coat', [-3.0, 0.72, -1.08], 0.35, 0.95, { place: 'wall', color: '#3d4a5c' });
    lightSwitch(k, 2.1, -2.5);
    k.light([0.2, 2.5, 0.4], '#ffdcae', 3.2, 5.5);

    return k.done({
      view: 'city',
      floorUp: 9,
      seats: [seat(0.2, -1.2, 0, 0.5), seat(-1.7, 0.72, 1.4, 0.43), seat(2.15, 0.72, -1.4, 0.43)],
      marks: [mark(0.2, 0.45), mark(1.35, 0.25, -0.3), mark(-1.0, 0.25, 0.3), mark(2.3, -0.75, -0.6)],
      cam: { pos: [0.2, 1.68, 4.4], look: [0.2, 1.0, -0.5], fov: 34 },
      amb: 'office',
      spots: {
        table: { x: 0.48, z: -0.22, y: 0.785, r: 0.65 },
        counter: { x: 0.48, z: -0.22, y: 0.785, r: 0.65 },
        bed: { x: 0.48, z: -0.22, y: 0.785, r: 0.65 },
        left: { x: -2.2, z: -0.2, r: 1 },
        right: { x: 2.35, z: -0.3, r: 0.9 },
        floor: { x: 1.15, z: 1.15, r: 1 },
        back: { x: -1.2, z: -1.6, r: 0.9 },
        wall: { x: 2.05, z: 0, y: 1.8 }
      }
    });
  },
  breakroom(k, o) {
    k.paint = { green: '#c9704c', wood: '#c39a6d', yellow: '#d9b04a', red: '#5d7f86' };
    const back = -2.4, c = '#dfe3df';
    k.room(6.6, 4.8, 2.8, '#d9cdb6', k.tex(k.tiles('#c9c2b2', '#a9b3ae', 8), 1.6, 1.2, 0.55), {
      holes: [[-2.55, 0, 0.92, 2.1, '#b99467'], [1.35, 1.12, 1.3, 1.05, 'win']]
    });
    counter(k, -1.7, 2.05, back, c, '#a98158', { gaps: [[0.1, 0.8]], tiles: '#e9e2d2' });
    sink(k, 0.45, back, c, '#a98158', 0.7);
    cabinets(k, -1.7, -0.35, back, c);
    fridge(k, 2.62, back, '#5d7f86', false);
    const y = COUNTER;

    // Coffee machine with googly eyes. In "First Day Back" they're on everything but the coffee machine: somebody
    // peeled those two off, and you can still see the glue.
    k.box(0.3, 0.42, 0.34, '#2c2f34', [-1.4, y + 0.21, -2.15], [0, 0, 0], 1);
    k.box(0.2, 0.05, 0.02, k.emit('#ff9a5a', 1.1), [-1.4, y + 0.33, -1.975]);
    const eyes = (x: number, high: number, z: number, big = 1) => {
      for (const s of [-1, 1]) {
        k.ball(0.028 * big, 0.028 * big, 0.01, '#ffffff', [x + s * 0.05 * big, high, z]);
        k.ball(0.012 * big, 0.012 * big, 0.006, INK, [x + (s * 0.05 + 0.006) * big, high - 0.007 * big, z + 0.01]);
      }
    };
    if (o.prop === 'peeledeyes') {
      for (const s of [-1, 1])
        k.cyl(0.027, 0.027, 0.002, '#c9c4b2', [-1.4 + s * 0.05, y + 0.25, -1.979], [PI / 2, 0, 0], 22);
      eyes(-0.4, y + 0.17, -1.985, 1.15);
      eyes(2.62, 1.5, back + 0.68, 1.7);
      eyes(1.1, y + 0.17, -2.13);
    } else eyes(-1.4, y + 0.25, -1.972);
    k.cyl(0.05, 0.045, 0.1, clearGlass('#4a2c1c', 0.85), [-1.4, y + 0.07, -1.99]);
    for (let i = 0; i < 4; i++)
      put(k, 'coffee', [-1.08 + i * 0.13, y, -2.02 - (i % 2) * 0.11], i, 0.95, { seed: i } as any);
    k.box(0.48, 0.28, 0.36, '#d5d8d6', [-0.35, y + 0.14, -2.18], [0, 0, 0], 1);
    k.box(0.31, 0.2, 0.01, INK, [-0.4, y + 0.14, -1.995]);
    k.box(0.07, 0.03, 0.006, k.emit('#7fe0b0', 1), [-0.17, y + 0.21, -1.996]);
    k.put('r_papertowel', 1.1, -2.2, 0, 0.44, y);
    for (let i = 0; i < 3; i++)
      k.cyl(0.036, 0.036, 0.13, ['#c9a06a', '#8a5a3c', '#e2b65a'][i], [1.42 + i * 0.1, y + 0.065, -2.24]);
    // In "The New Guy" there's a small table by the recycling, where he eats by himself
    const corner = o.prop === 'cornertable';
    if (corner) {
      roundTable(k, -1.72, 0.5, 0.4, 0.7, '#d8bf98', '#8d9296');
      k.put('f_chair_C', -1.72, -0.22, 0.05, 0.95, 0, { blue: '#5d7f86' });
    }
    roundTable(k, 0.55, 0.3, 0.72, 0.7, '#d8bf98', '#8d9296');
    const chairs = [[0.15, -0.72, 0.15], [1.35, -0.55, -0.6], [-0.62, 0.3, PI / 2], [1.72, 0.5, -PI / 2]];
    for (const [i, [x, z, ry]] of chairs.entries())
      if (!corner || i !== 2) k.put('f_chair_C', x, z, ry, 0.95, 0, { blue: '#c9704c' });
    donuts(k, 0.98, 0.7, 0.36, o.prop === 'peeledeyes');
    put(k, 'newspaper', [0.36, 0.7, 0.62], 0.3, 0.8);
    put(k, 'coffee', [0.75, 0.7, 0.02], 2);
    k.sign('YOUR MOTHER DOES NOT WORK HERE', 0.0, 1.72, back + 0.02, 0.5, 0.2, '#f2ecd8', '#8c2f2a');
    noticeBoard(k, -3.27, 1.6, 0.0, 0.05, 0.05, 1);
    for (const [i, c] of ['#5d7a68', '#4f7f92'].entries()) {
      const x = corner ? -1.02 + i * 0.36 : -2.95, z = corner ? -1.32 : -0.85 + i * 0.4;
      trashBin(k, x, z, c, 0.55);
      if (corner) recycles(k, x, z);
    }
    k.plant(2.85, -0.75, 1.0);
    put(k, 'clock', [2.62, 2.12, back + 0.03], 0, 0.72);
    lightSwitch(k, -1.95, back);
    k.tube(0.3, 2.74, -0.3, 1.5);

    return k.done({
      view: 'city',
      floorUp: 5,
      seats: [
        seat(0.15, -0.64, 0.05, 0.43), seat(1.3, -0.5, -0.5, 0.43), ...(corner ? [] : [seat(-0.55, 0.3, 1.3, 0.43)]),
        seat(1.66, 0.5, -1.3, 0.43), ...(corner ? [{ ...seat(-1.72, -0.16, 0.05, 0.43), alone: true }] : [])
      ],
      marks: [
        // right next to the coffee machine, so you can see where the eyes were
        ...(o.prop === 'peeledeyes' ? [mark(-0.72, -1.42)] : []),
        mark(-0.95, -0.75), mark(0.72, -1.1, -0.1), mark(1.95, -0.85, -0.4), mark(-1.9, -0.2, 0.5)
      ],
      cam: { pos: [0.15, 1.7, 4.4], look: [0.15, 0.98, -0.5], fov: 35 },
      amb: 'office',
      spots: {
        table: { x: 0.62, z: 0.42, y: 0.7, r: 0.6 },
        counter: { x: 0.95, z: -2.05, y: COUNTER, r: 0.7 },
        bed: { x: 0.62, z: 0.42, y: 0.7, r: 0.5 },
        left: { x: -2.1, z: 0.2, r: 0.9 },
        right: { x: 2.35, z: -0.2, r: 0.9 },
        floor: { x: -1.4, z: 0.95, r: 1 },
        back: { x: -2.0, z: -1.2, r: 0.8 },
        wall: { x: -0.15, z: 0, y: 2.6 },
        sink: { x: 0.45, z: back + 0.3, y: COUNTER - 0.19 }
      }
    });
  },
  bar: k => barRoom(k, false),
  hotelbar: k => barRoom(k, true),
  restaurant(k, o) {
    k.paint = { wood: '#7a4c33', blue: '#8c3f38' };

    k.room(7.8, 5.4, 3, '#7c3f38', k.wood('#6d4a35'), {
      paper: '#8d4c43',
      wains: '#4a2f26',
      trim: '#c9a869',
      holes: [[-2.45, 0.95, 1.5, 1.35, 'win'], [2.95, 0, 0.98, 2.15, '#6b4630', { look: 'glass', behind: 'out' }]]
    });

    const tbl = (x: number, z: number, s = 1, n = 2) => {
      k.cyl(0.55 * s, 0.6 * s, 0.68, '#efe6d4', [x, 0.36, z], [0, 0, 0], 28);
      k.cyl(0.57 * s, 0.57 * s, 0.03, '#f7f0e2', [x, 0.715, z], [0, 0, 0], 28);

      const m = k.glows(
        new THREE.MeshPhysicalMaterial({
          color: '#c9583f',
          transparent: true,
          opacity: 0.86,
          roughness: 0.2,
          emissive: new THREE.Color('#ff7a3a')
        }),
        0.55,
        0.06
      );

      k.cyl(0.034, 0.038, 0.09, m, [x, 0.775, z]);
      const f = k.mesh(blob(0.011, 0.024, 0.011, 2, 5), k.emit('#ffc26a', 1.6), [x, 0.84, z]);
      f.castShadow = false;
      k.lamps.push({ p: [x, 1.02, z], c: '#ffb868', i: 1.5, d: 2.8, day: 0.1 });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + 0.7;
        setting(k, x + Math.sin(a) * 0.33 * s, 0.73, z + Math.cos(a) * 0.33 * s, a);
      }
    };

    tbl(0, 0.45, 1.1);
    tbl(-2.75, -0.9, 0.85);
    tbl(1.98, -2.05, 0.7);
    for (const [x, z, ry] of [
      [-0.45, -0.45, 0.15], [0.5, -0.45, -0.15], [-1.05, 0.45, PI / 2], [1.05, 0.45, -PI / 2],
      [-1.98, -1.12, -PI / 2 + 0.3], [-3.42, -0.75, PI / 2], [1.36, -2.22, PI / 2 - 0.4]
    ]) k.put('f_chair_A', x, z, ry, 0.95, 0);
    for (const x of [-1.4, 0.2]) k.pendant(x, 2.25, -1.1, '#c9a24a', true, 0.5);
    k.frame(0.0, 1.88, -2.66, 0.9, 0.6, o.seed + 4);
    k.frame(0.95, 1.95, -2.66, 0.4, 0.5, o.seed + 6);
    for (const x of [-1.2, 1.62]) sconce(k, x, 1.78, -2.68, '#ffbe7a', 1);
    k.plant(-3.6, -2.25, 1.3);

    // The front desk, with menus and a reservation book
    k.box(0.46, 1.02, 0.4, '#5a3a2c', [3.55, 0.51, -1.35], [0, -0.35, 0], 1);
    k.box(0.52, 0.04, 0.46, '#7a4c33', [3.55, 1.03, -1.35], [0, -0.35, 0], 1);
    put(k, 'book', [3.52, 1.05, -1.32], -0.3, 1.1);
    coatHooks(k, 2.0, 1.86, -2.7, ['#3d4a5c', '#8a4a3a'], 0.3);
    doormat(k, 2.95, -2.2, '#5a2f2a', 0.8, 0.46);
    lightSwitch(k, 2.36, -2.7);

    return k.done({
      view: 'city',
      floor: { x: -1.72, z: 0.35, yaw: 0.28 },
      seats: [
        seat(-0.45, -0.38, 0.1, 0.43), seat(0.5, -0.38, -0.1, 0.43), seat(1.0, 0.45, -1.2, 0.43),
        seat(-1.0, 0.45, 1.2, 0.43), seat(-2.02, -1.1, -0.9, 0.43)
      ],
      marks: [
        mark(0.0, -0.98), mark(1.08, -0.85, -0.2), mark(-1.15, -0.9, 0.2), mark(1.9, 0.0, -0.5), mark(-1.85, 0.2, 0.5)
      ],
      cam: { pos: [0, 1.72, 4.3], look: [0, 1.0, -0.6], fov: 35 },
      amb: 'restaurant',
      dim: 0.92,
      spots: {
        table: { x: 0.05, z: 0.5, y: 0.73, r: 0.5 },
        counter: { x: 0.05, z: 0.5, y: 0.73, r: 0.5 },
        bed: { x: 0.05, z: 0.5, y: 0.73, r: 0.5 },
        left: { x: -1.8, z: -0.5, r: 0.9 },
        right: { x: 2.45, z: -0.6, r: 0.9 },
        floor: { x: 1.7, z: 1.0, r: 1 },
        back: { x: -1.2, z: -1.9, r: 0.9 },
        front: { x: 1.7, z: 1.1, r: 0.9 },
        wall: { x: 1.3, z: 0, y: 2.0 }
      }
    });
  },
  cafe(k) {
    k.paint = { wood: '#b98d61', blue: '#4f7f78' };
    k.room(7, 5, 2.9, '#cfd8cc', k.wood('#b08a62'), {
      holes: [[-1.9, 0.7, 2.2, 1.7, 'win'], [2.8, 0, 0.95, 2.15, '#3f6a62', { look: 'glass', behind: 'out' }]],
      wains: '#5f8a80'
    });
    k.box(2.3, 1.0, 0.6, '#5f8a80', [0.98, 0.5, -1.85]);
    for (let i = 0; i < 6; i++) k.box(0.34, 0.8, 0.012, '#6d998e', [0.03 + i * 0.38, 0.5, -1.545], [0, 0, 0], 1);
    k.box(2.4, 0.05, 0.7, '#c9a071', [0.98, 1.02, -1.85]);

    // Pastries under glass
    k.box(0.82, 0.02, 0.42, '#e9e2d2', [0.42, 1.06, -1.83]);
    k.box(0.82, 0.34, 0.42, clearGlass('#dfeeee', 0.22), [0.42, 1.22, -1.83]).castShadow = false;

    for (let i = 0; i < 5; i++) {
      k.mesh(
        blob(0.055, 0.032, 0.045, 2.3, 8),
        ['#c98a4a', '#a4623a', '#e0b070'][i % 3],
        [0.12 + i * 0.15, 1.1, -1.8],
        [0, i, 0]
      );
      if (i < 4)
        k.mesh(
          new THREE.TorusGeometry(0.034, 0.017, 8, 18),
          i % 2 ? '#e78fa0' : '#6a4030',
          [0.18 + i * 0.16, 1.085, -1.94],
          [PI / 2, 0, 0]
        );
    }

    // The machine
    const s = k.metal('#b9bdc0', 0.25);
    k.box(0.62, 0.36, 0.4, s, [1.5, 1.24, -1.9], [0, 0, 0], 1);
    k.box(0.64, 0.06, 0.42, '#3f6a62', [1.5, 1.44, -1.9], [0, 0, 0], 1);
    for (const q of [-0.15, 0.15]) {
      k.cyl(0.03, 0.03, 0.05, INK, [1.5 + q, 1.17, -1.68]);
      k.box(0.02, 0.02, 0.13, INK, [1.5 + q, 1.16, -1.62]);
    }
    for (let i = 0; i < 8; i++)
      k.cyl(0.04, 0.03, 0.06, '#f4efe4', [1.28 + (i % 4) * 0.095, 1.5 + Math.floor(i / 4) * 0.055, -1.92]);
    k.cyl(0.05, 0.05, 0.14, clearGlass('#e6f0f2', 0.35), [1.98, 1.12, -1.8]);
    for (let i = 0; i < 5; i++)
      k.ball(0.016, 0.003, 0.016, i % 2 ? '#c9a24a' : '#b9bdc0', [
        1.98 + Math.sin(i) * 0.02, 1.06 + i * 0.006, -1.8 + Math.cos(i) * 0.02
      ]);

    print(k, 'menu', 1.5, 0.75, [0.98, 2.15, -2.475], (x, W, H) => {
      x.fillStyle = '#2c3330';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#f0ead8';
      x.font = '800 34px Atkinson';
      x.fillText('COFFEE', 26, 48);
      x.font = '600 21px Atkinson';

      [['drip', '3'], ['latte', '5'], ['cold brew', '5'], ['tea', '3']].forEach(([a, b], i) => {
        x.fillStyle = '#e9e4d2';
        x.fillText(a, 30, 88 + i * 31);
        x.fillText(b, 178, 88 + i * 31);
      });

      x.fillStyle = '#f0c04c';
      x.fillText('banana bread', 236, 88);
      x.fillText('egg thing', 236, 119);
      x.strokeStyle = '#c9704c';
      x.lineWidth = 4;
      x.beginPath();
      x.ellipse(340, 176, 52, 24, 0, 0, 7);
      x.stroke();
    });

    roundTable(k, -0.15, 0.5, 0.4, 0.72, '#e9dcc2', '#3a3d40');
    for (const [x, z, ry] of [[-0.45, -0.32, 0.2], [0.35, -0.3, -0.25], [1.05, 0.72, -PI / 2], [-2.72, -1.15, 0.5]])
      k.put('f_chair_B_wood', x, z, ry, 0.95, 0);
    roundTable(k, -2.45, -0.45, 0.32, 0.72, '#e9dcc2', '#3a3d40');
    for (const [x, z] of [[-0.35, 0.4], [0.05, 0.62]]) {
      k.cyl(0.078, 0.07, 0.01, '#f4efe4', [x, 0.727, z]);
      put(k, 'coffee', [x, 0.732, z], x * 9, 0.95, { color: '#f4efe4' });
    }
    put(k, 'plate', [-0.05, 0.72, 0.34], 0, 0.6);
    put(k, 'laptop', [-2.45, 0.72, -0.5], 0.6, 0.85);
    k.pendant(-0.15, 2.05, 0.4, '#c9704c', true, 0.45);
    k.pendant(0.7, 2.1, -1.5, '#c9704c', true, 0.4);
    k.pendant(1.4, 2.1, -1.5, '#c9704c', true, 0.3);
    k.plant(-3.15, -1.95, 1.3);
    k.plant(2.0, -2.2, 0.8);
    noticeBoard(k, 0.02, 1.62, -2.49, 0.3, 0.5, 4);
    doormat(k, 2.8, -2.05, '#6f5a44', 0.8, 0.44);

    return k.done({
      view: 'city',
      seats: [seat(-0.42, -0.25, 0.1, 0.43), seat(0.35, -0.24, -0.15, 0.43), seat(0.98, 0.72, -1.2, 0.43)],
      marks: [mark(-0.1, -0.78), mark(0.95, -0.75, -0.2), mark(-1.15, -0.6, 0.3), mark(1.8, -0.3, -0.5)],
      cam: { pos: [-0.05, 1.62, 4.1], look: [-0.02, 1.0, -0.5], fov: 34 },
      amb: 'cafe',
      spots: {
        table: { x: -0.12, z: 0.55, y: 0.72, r: 0.3 },
        counter: { x: 0.95, z: -1.68, y: 1.045, r: 0.5 },
        bed: { x: -0.12, z: 0.55, y: 0.72, r: 0.3 },
        left: { x: -1.75, z: 0.25, r: 0.9 },
        right: { x: 2.1, z: 0.3, r: 0.9 },
        floor: { x: 0.75, z: 1.05, r: 0.9 },
        back: { x: -0.75, z: -1.7, r: 0.7 },
        wall: { x: 2.05, z: 0, y: 1.8 }
      }
    });
  },
  hospital(k) {
    k.paint = { blue: '#7fa8b0', wood: '#a98158', yellow: '#c9a86a' };
    k.room(7.0, 4.9, 2.8, '#bcd0cc', k.tex(k.tiles('#c9d0cb', '#bcc6c1', 8), 1.8, 1.3, 0.35), {
      holes: [[-2.1, 0.85, 1.5, 1.35, 'win'], [2.72, 0, 1.08, 2.12, '#c7b08a']],
      curtain: '#dfe6e2'
    });
    const bx = 0.55;
    group(k, [bx, 0, -1.32], 0, () => hospitalBed(k, '#9fc4c8'));
    wardWall(k, bx, true);
    k.put('f_chair_A', -0.95, -0.5, 0.5, 1);
    k.put('f_chair_A', 1.95, -0.35, -0.7, 1);

    // The table that swings over the bed
    k.box(0.62, 0.03, 0.36, '#d8c7a4', [1.72, 0.82, -1.35], [0, 0.15, 0], 1);
    k.cyl(0.016, 0.016, 0.76, k.metal('#b9bfc2'), [1.95, 0.43, -1.35]);
    k.box(0.5, 0.04, 0.34, '#b9bfc2', [1.86, 0.05, -1.35], [0, 0.15, 0], 1);

    // the glass stands in the corner, so there's room for what the story puts here
    tumbler(k, 1.95, 0.835, -1.49, '#dfeef2', 0.6);
    put(k, 'flowers', [-2.55, 0.87, -2.38], 0, 0.62);

    print(k, 'board', 0.56, 0.42, [-0.78, 1.86, -2.438], (x, W, H) => {
      x.fillStyle = '#f8faf9';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#2f5b8c';
      x.font = '700 17px Atkinson';
      x.fillText('Today: Tuesday', 10, 26);
      x.fillText('Nurse: Joy', 10, 52);
      x.fillStyle = '#c9483a';
      x.fillText('Goal: walk to', 10, 82);
      x.fillText('the window', 10, 102);
    });

    lightSwitch(k, 2.02, -2.45);
    k.box(0.12, 0.2, 0.09, '#e6e9e6', [2.02, 1.42, -2.4], [0, 0, 0], 1);
    k.tube(0.3, 2.74, -0.5, 1.5, '#eef6f4', 0.9);

    return k.done({
      view: 'lot',
      floorUp: 4,
      bed: { x: 0.55, z: -0.55, y: 0.56, cover: '#9fc4c8' },
      own: ['hospitalbed', 'monitor'],
      seats: [seat(-0.95, -0.35, 0.5, 0.43), seat(1.9, -0.25, -0.7, 0.43), seat(0.55, -0.42, 0, 0.56)],
      marks: [mark(-0.35, 0.1), mark(1.55, 0.1, -0.4), mark(-1.4, 0.1, 0.3), mark(2.4, 0.1, -0.6)],
      cam: { pos: [0.25, 1.62, 4.2], look: [0.3, 0.98, -0.6], fov: 34 },
      amb: 'hospital',
      spots: {
        table: { x: 1.72, z: -1.35, y: 0.835, r: 0.3 },
        counter: { x: 1.72, z: -1.35, y: 0.835, r: 0.3 },
        bed: { x: 0.55, z: -0.75, y: 0.58, r: 0.5 },
        left: { x: -2.05, z: -0.4, r: 0.9 },
        right: { x: 2.55, z: -0.5, r: 0.8 },
        floor: { x: -0.4, z: 0.95, r: 1 },
        back: { x: -1.2, z: -1.6, r: 0.8 },
        wall: { x: -0.85, z: 0, y: 1.9 }
      }
    });
  },
  /** The table outside her room. You can see her through the glass, asleep, with a nurse next to her. */
  icu(k, o) {
    k.paint = { blue: '#7fa8b0', wood: '#a98158', yellow: '#c9a86a' };
    const wall = '#b4c6c4';
    k.room(7.2, 4.6, 2.8, wall, k.tex(k.tiles('#c3cbc7', '#b6c1bd', 8), 1.8, 1.3, 0.35), {
      holes: [[-0.2, 0.72, 3.1, 1.56, 'open'], [2.78, 0, 1.05, 2.12, '#c7b08a']]
    });
    const zb = -2.36;

    // The window into her room
    const tr = '#dfe5e2';
    k.box(3.24, 0.07, 0.2, tr, [-0.2, 0.69, zb + 0.02]);
    k.box(3.24, 0.07, 0.16, tr, [-0.2, 2.31, zb]);
    for (const x of [-1.78, 1.38]) k.box(0.07, 1.6, 0.16, tr, [x, 1.5, zb]);
    for (const x of [-0.95, 0.62]) k.box(0.035, 1.56, 0.06, tr, [x, 1.5, zb]);
    const pane = k.box(3.1, 1.56, 0.012, clearGlass('#d5ecf0', 0.06), [-0.2, 1.5, zb]);
    pane.castShadow = false;
    pane.userData.scan = true;
    const room = new THREE.Group(), old = k.g;
    room.userData.beyond = true;
    k.add(room, [0, 0, 0]);
    k.g = room;

    const night = new THREE.MeshStandardMaterial({
      color: '#8fb0b4',
      roughness: 0.95,
      emissive: new THREE.Color('#8fb0b4')
    });

    k.glows(night, 0.1, 0.2);
    k.box(4.6, 2.8, 0.05, night, [-0.2, 1.4, -5.0]);
    for (const x of [-2.5, 2.1]) k.box(0.05, 2.8, 2.6, night, [x, 1.4, -3.72]);
    k.box(4.6, 0.03, 2.6, k.tex(k.tiles('#a9b8b6', '#9dadab', 8), 1.4, 0.9, 0.4), [-0.2, -0.015, -3.72]);
    group(k, [0.6, 0.16, -3.45], PI / 2, () => hospitalBed(k, '#9fc4c8'));
    k.box(0.44, 0.33, 0.1, '#e3e7e6', [-0.62, 1.78, -4.9], [0, 0.12, 0], 1);
    const live = heartScreen(k, 0.38, 0.27, [-0.615, 1.79, -4.843], [0, 0.12, 0]);
    k.ups.push(live);
    k.cyl(0.014, 0.014, 1.85, k.metal('#b9bfc2'), [-0.72, 0.93, -4.25]);
    k.mesh(blob(0.07, 0.11, 0.025, 2.4, 8), clearGlass('#e6f0f0', 0.7), [-0.65, 1.72, -4.25]);
    k.cyl(0.05, 0.05, 0.62, '#4f9a72', [1.7, 0.55, -4.75]);
    k.lamps.push({ p: [-0.05, 1.7, -4.3], c: '#ffe2ba', i: 4.2, d: 3.6, day: 0.8 });
    sconce(k, -0.05, 1.82, -4.97, '#ffe2ba', 0.5);
    k.g = old;

    // Out here: a small table, three chairs, and a form nobody wants to sign
    roundTable(k, 0.15, 0.42, 0.52, 0.66, '#d8c7a4', '#8d9296');
    for (const [x, z, ry] of [[-0.72, -0.32, 0.55], [0.98, -0.34, -0.55], [0.15, -0.62, 0]])
      k.put('f_chair_A', x, z, ry, 0.95, 0);
    put(k, 'papers', [0.1, 0.66, 0.42], 0.05, 0.9);
    put(k, 'coffee', [0.44, 0.66, 0.22], 1, 0.9, { color: '#f4efe4' });
    k.box(0.12, 0.09, 0.12, '#cfe0e2', [-0.24, 0.705, 0.26], [0, 0.3, 0], 1);
    k.mesh(blob(0.04, 0.03, 0.03, 2.2, 6), '#fbfaf6', [-0.24, 0.76, 0.26]);
    put(k, 'purse', [0.13, 0.42, -0.5], 0.15, 0.85, { color: '#6a3440' });
    k.box(0.12, 0.2, 0.09, '#e6e9e6', [2.0, 1.32, -2.25], [0, 0, 0], 1);
    lightSwitch(k, 1.72, -2.3);
    k.sign('ROOM 14', 1.72, 1.86, -2.28, 0.42, 0.13, '#4f7f92', '#f2f6f4');
    k.plant(-2.95, -1.75, 1.15);
    k.frame(-2.6, 1.7, -2.27, 0.5, 0.62, 12);
    put(k, 'coat', [-2.62, 0.42, -0.2], 0.9, 0.8, { place: 'bed', color: '#5a4a5c' });
    k.put('f_chair_A', -2.65, -0.25, 0.9, 0.95, 0);
    trashBin(k, 1.98, -2.0, '#c5ccca', 0.4);
    k.tube(0.4, 2.74, 0.1, 1.4, '#eaf2f0', 0.75);

    // Your mom, and somebody taking care of her
    const p = o.player || defaultPlayer;
    const mom = new Puppet(lookFor({ id: 'mom' }, p));
    mom.pose('lie');
    mom.lieY = 0.7;
    mom.place(0.62, -3.45, PI / 2);
    mom.lookAt = null;
    mom.settle();
    mom.tuck(true);
    const like = (who: Puppet) => {
      asleep(who);
      mask(k, who);
    };
    like(mom);
    const nurse = new Puppet(lookFor({ id: 'nurse', as: 'Joy' }, p));
    const cover = quilt(mom.scale, '#9fc4c8');
    cover.position.set(0.62, 0.7, -3.45);
    cover.rotation.y = PI / 2;
    cover.userData.beyond = true;
    k.g.add(cover);
    nurse.place(0.98, -4.24, -0.3);
    nurse.pose('write');
    nurse.lookAt = new THREE.Vector3(0.1, 0.8, -3.4);
    nurse.settle();

    return k.done({
      gaps: [],
      gapZ: zb,
      view: 'none',
      extras: [mom, nurse],
      patient: { who: mom, cover, like },
      own: ['hospitalbed', 'monitor'],
      bed: { x: 0.62, z: -3.45, y: 0.7, yaw: PI / 2, cover: '#9fc4c8' },
      seats: [seat(-0.7, -0.24, 0.5, 0.43), seat(0.95, -0.26, -0.5, 0.43), seat(0.15, -0.54, 0, 0.43)],
      marks: [mark(-0.35, -1.0, 0.1), mark(1.15, -1.05, -0.3), mark(-1.45, -0.6, 0.35), mark(2.1, -0.4, -0.5)],
      cam: { pos: [0.1, 1.62, 4.1], look: [0.05, 1.02, -0.7], fov: 34 },
      amb: 'hospital',
      dim: 0.86,
      spots: {
        table: { x: 0.15, z: 0.45, y: 0.66, r: 0.45 },
        counter: { x: 0.15, z: 0.45, y: 0.66, r: 0.45 },
        bed: { x: 0.15, z: 0.45, y: 0.66, r: 0.45 },
        left: { x: -1.8, z: 0.2, r: 0.8 },
        right: { x: 2.2, z: 0.1, r: 0.9 },
        floor: { x: 1.3, z: 0.95, r: 0.9 },
        back: { x: -1.9, z: -1.6, r: 0.7 },
        wall: { x: 2.0, z: 0, y: 1.8 }
      }
    });
  },
  nursing(k) {
    k.paint = { blue: '#b9705a', wood: '#a98158', yellow: '#7d9a8a' };

    k.room(7.0, 4.9, 2.8, '#d9c8a8', k.wood('#a98a68'), {
      holes: [[-1.0, 0.85, 1.5, 1.35, 'win'], [-2.72, 0, 1.0, 2.12, '#c7a77c']],
      curtain: '#c98a6a',
      wains: '#e9dcc2'
    });

    const bx = 1.75;
    group(k, [bx, 0, -1.32], 0, () => hospitalBed(k, '#8aa3b8'));
    k.mesh(
      blob(0.4, 0.05, 0.3, 2.8, 12, (q, d) => { q.y += 0.02 * Math.sin(d.x * 6); }),
      cloth('#c98b4a', 0.97, 0.12),
      [bx + 0.05, 0.61, -0.55]
    );
    k.put('f_armchair', -0.6, -1.0, 0.15, 0.98);
    k.put('f_chair_A_wood', 0.62, -0.72, -0.3, 0.95);
    k.put('f_table_small', -1.55, -1.05, 0, 0.62);
    k.put('f_pictureframe_standing_A', -1.66, -1.12, 0.3, 0.75, 0.446);
    put(k, 'coffee', [-1.42, 0.446, -0.92], 2, 0.9, { color: '#efece2' });
    put(k, 'book', [-1.62, 0.446, -0.88], 0.3, 0.7);
    k.sign('TODAY IS TUESDAY', 0.36, 1.88, -2.42, 0.86, 0.34, '#f7f2e4', '#3a3230');
    k.frame(1.4, 1.86, -2.42, 0.36, 0.46, 3);
    k.frame(1.76, 1.92, -2.42, 0.3, 0.26, 8);
    k.frame(2.16, 1.82, -2.42, 0.36, 0.3, 5);
    kidPic(k, 0.5, 1.5, -2.435);
    k.shelfUnit(3.28, -0.35, -PI / 2, 0.9, 1.1, '#a98158');
    k.lamp(2.85, -2.05, 0, false, '#ffcf94', 0.8);
    k.put('f_cabinet_small', 0.86, -2.12, 0, 0.62);
    k.lamp(0.86, -2.12, 0.447, true, '#ffcf94', 0.7);
    put(k, 'clock', [1.05, 1.98, -2.42], 0, 0.72);
    k.rug('f_rug_oval_A', -0.1, 0.1, 0.95, { blue: '#7d9a8a' });
    put(k, 'walker', [1.02, 0, -0.18], -0.5, 0.95);
    k.plant(-3.2, -0.75, 1.0);
    put(k, 'flowers', [-0.82, 0.875, -2.37], 0, 0.55);
    radiator(k, -1.0, -2.36, 1.1);
    lightSwitch(k, -2.08, -2.45);
    basket(k, 0.08, -1.75, ['#8aa3b8', '#c98b4a', '#a9604d'], 0.17, 0.22);
    k.light([0.1, 2.35, 0.1], '#ffdcb0', 3, 5.5);

    return k.done({
      view: 'trees',
      bed: { x: 1.75, z: -0.55, y: 0.56, cover: '#8aa3b8' },
      seats: [seat(-0.54, -0.66, 0.15, 0.43), seat(0.58, -0.55, -0.3, 0.43), seat(1.68, -0.42, -0.3, 0.56)],
      marks: [mark(0.35, 0.05, -0.1), mark(1.5, 0.15, -0.4), mark(-1.6, -0.1, 0.4), mark(-0.75, 0.3, 0.2)],
      cam: { pos: [0.05, 1.52, 4.1], look: [0.05, 0.92, -0.6], fov: 34 },
      amb: 'room',
      spots: {
        table: { x: -1.5, z: -1.0, y: 0.446, r: 0.25 },
        counter: { x: 0.86, z: -2.05, y: 0.447, r: 0.25 },
        bed: { x: 1.75, z: -0.9, y: 0.58, r: 0.4 },
        left: { x: -2.2, z: 0.1, r: 0.8 },
        right: { x: 2.55, z: 0.1, r: 0.8 },
        floor: { x: 0.45, z: 0.95, r: 1 },
        back: { x: -1.95, z: -1.7, r: 0.6 },
        wall: { x: 0.05, z: 0, y: 1.8 }
      }
    });
  },
  waitingroom(k) {
    k.paint = { blue: '#5b8f96', wood: '#a98158' };
    k.room(6.8, 4.8, 2.8, '#c9d3cc', k.tex(k.tiles('#c3c8c2', '#b3bab6', 8), 1.8, 1.3, 0.45), {
      holes: [[2.62, 0, 0.95, 2.1, '#8fb0b0'], [-2.35, 1.0, 1.25, 1.15, 'win']]
    });

    for (let i = 0; i < 5; i++) {
      const x = -1.35 + i * 0.68;
      k.mesh(blob(0.27, 0.05, 0.25, 3.2, 8), '#5b8f96', [x, 0.43, -1.55]);
      k.mesh(blob(0.27, 0.26, 0.04, 3.2, 8), '#5b8f96', [x, 0.76, -1.82], [-0.14, 0, 0]);
    }

    k.box(3.4, 0.05, 0.06, '#6a6d70', [0, 0.34, -1.6]);
    for (const x of [-1.5, 0, 1.5]) k.box(0.05, 0.36, 0.4, '#6a6d70', [x, 0.18, -1.6]);
    put(k, 'clock', [0.55, 1.98, -2.37], 0, 1);
    k.frame(-0.55, 1.75, -2.36, 0.7, 0.5, 12);
    k.put('f_table_low', 0.1, -0.12, 0, 0.52);
    for (let i = 0; i < 4; i++)
      k.box(
        0.2,
        0.01,
        0.27,
        ['#c56b4e', '#4e6d84', '#e2b65a', '#d9d5cc'][i],
        [-0.25 + i * 0.2, 0.193 + i * 0.006, -0.12],
        [0, i * 0.4, 0]
      );
    k.plant(3.05, -0.85, 1.3);

    // Toys in the corner
    k.box(0.62, 0.3, 0.42, '#e9b440', [-2.75, 0.15, 0.1], [0, 0.35, 0], 1);
    put(k, 'toy', [-2.72, 0.3, 0.08], 0.5, 0.6);

    for (let i = 0; i < 6; i++)
      k.box(
        0.09, 0.09, 0.09, ['#d2543d', '#4b7f8a', '#5d8a56'][i % 3],
        [-2.35 + (i % 3) * 0.12, 0.046 + (i > 2 ? 0.09 : 0), 0.5 + (i % 2) * 0.05], [0, i, 0], 1
      );

    fishAt(k, -2.35, -1.95);
    k.box(0.3, 0.42, 0.012, '#e9efec', [1.42, 1.62, -2.39], [0, 0, 0], 1);

    print(k, 'wash', 0.27, 0.38, [1.42, 1.62, -2.38], (x, W, H) => {
      x.fillStyle = '#f7fbfa';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#3f7f86';
      x.fillRect(0, 0, W, 26);
      x.fillStyle = '#ffffff';
      x.font = '800 13px Atkinson';
      x.textAlign = 'center';
      x.fillText('FEEL SICK?', W / 2, 18);
      x.fillStyle = '#6fa9b0';
      x.beginPath();
      x.arc(W / 2, 60, 18, 0, 7);
      x.fill();
      x.fillStyle = '#8b929a';
      for (let i = 0; i < 3; i++) x.fillRect(12, 90 + i * 8, W - 24, 3);
    });

    lightSwitch(k, 1.98, -2.4);
    trashBin(k, 1.98, -2.05, '#c5ccca', 0.4);
    k.tube(0, 2.74, -0.4, 1.6, '#f0f6f4');

    return k.done({
      own: ['fishtank'],
      view: 'lot',
      seats: [
        seat(0.0, -1.45, 0, 0.46), seat(0.68, -1.45, -0.1, 0.46), seat(-0.68, -1.45, 0.1, 0.46),
        seat(1.36, -1.45, -0.15, 0.46)
      ],
      marks: [mark(0.1, 0.5), mark(1.4, -0.3, -0.3), mark(-1.4, -0.3, 0.3), mark(2.1, 0.1, -0.5)],
      cam: { pos: [0.1, 1.58, 4.0], look: [0.1, 0.92, -0.8], fov: 34 },
      amb: 'hospital',
      spots: {
        table: { x: 0.2, z: -0.08, y: 0.187, r: 0.35 },
        counter: { x: 1.36, z: -1.5, y: 0.47, r: 0.2 },
        bed: { x: 1.36, z: -1.5, y: 0.47, r: 0.2 },
        left: { x: -1.75, z: 0.2, r: 0.8 },
        right: { x: 2.3, z: -0.4, r: 0.9 },
        floor: { x: 1.2, z: 0.75, r: 1 },
        back: { x: 1.95, z: -1.5, r: 0.6 },
        wall: { x: 1.0, z: 0, y: 2.0 }
      }
    });
  },
};

/** What's on the wall behind a hospital bed: a rail, a monitor that's on, a drip, a lamp. */
function wardWall(k: Kit, bx: number, live: boolean) {
  const s = k.metal('#b9bfc2', 0.35);
  k.box(1.9, 0.14, 0.05, '#e3e7e4', [bx + 0.1, 1.28, -2.42], [0, 0, 0], 1);

  for (let i = 0; i < 4; i++)
    k.box(
      0.08, 0.08, 0.012, ['#4f7f92', '#e2a63a', '#f4f4f0', '#f4f4f0'][i], [bx - 0.55 + i * 0.42, 1.28, -2.392],
      [0, 0, 0], 1
    );

  k.cyl(0.014, 0.014, 1.85, s, [bx - 0.86, 0.93, -1.95]);

  for (let i = 0; i < 4; i++)
    k.cyl(
      0.01, 0.01, 0.24, s, [bx - 0.86 + Math.sin(i * PI / 2) * 0.11, 0.03, -1.95 + Math.cos(i * PI / 2) * 0.11],
      [Math.cos(i * PI / 2) * PI / 2, 0, -Math.sin(i * PI / 2) * PI / 2], 7
    );

  k.mesh(blob(0.07, 0.11, 0.025, 2.4, 8), clearGlass('#e6f0f0', 0.7), [bx - 0.79, 1.7, -1.95]);
  k.box(0.46, 0.34, 0.1, '#2c3236', [bx + 0.98, 1.62, -2.34], [0, -0.25, 0], 1);
  if (live) k.ups.push(heartScreen(k, 0.4, 0.28, [bx + 0.965, 1.62, -2.282], [0, -0.25, 0]));
  sconce(k, bx - 0.05, 1.72, -2.45, '#fff0d8', 0.55);
  outlet(k, bx - 1.15, -2.45);
}

function kidPic(k: Kit, x: number, y: number, z: number) {
  print(k, 'grandma', 0.26, 0.2, [x, y, z], (g, W, H) => {
    g.fillStyle = '#fdfbf4';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#c9483a';
    g.lineWidth = 3;
    g.font = '700 14px Atkinson';
    g.fillStyle = '#4f7f92';
    g.fillText('HI GRANDMA', 6, 17);
    g.beginPath();
    g.arc(24, 36, 8, 0, 7);
    g.moveTo(24, 44);
    g.lineTo(24, 54);
    g.stroke();
    g.fillStyle = '#f0c04c';
    g.beginPath();
    g.arc(62, 34, 7, 0, 7);
    g.fill();
  });
}

function fishAt(k: Kit, x: number, z: number) {
  k.box(0.86, 0.62, 0.4, '#8a7a66', [x, 0.31, z], [0, 0, 0], 1);
  put(k, 'fishtank', [x, 0.625, z], 0, 0.95);
  k.lamps.push({ p: [x, 1.1, z + 0.35], c: '#a9dcee', i: 1.1, d: 2.4, day: 0.6 });
}

/** Three arrows going around, on the front of a bin. */
function recycles(k: Kit, x: number, z: number) {
  print(k, 'recycles', 0.15, 0.15, [x, 0.36, z + 0.176], (g, w, h) => {
    g.strokeStyle = g.fillStyle = '#f2f6ef';
    g.lineWidth = w * 0.11;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2 - PI / 2;
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.3, a + 0.25, a + 1.55);
      g.stroke();
      const b = a + 1.6, r = w * 0.3, px = w / 2 + Math.cos(b) * r, py = h / 2 + Math.sin(b) * r;
      g.beginPath();
      g.moveTo(px + Math.cos(b) * w * 0.14, py + Math.sin(b) * w * 0.14);
      g.lineTo(px - Math.cos(b) * w * 0.14, py - Math.sin(b) * w * 0.14);
      g.lineTo(px - Math.sin(b) * w * 0.19, py + Math.cos(b) * w * 0.19);
      g.fill();
    }
  }, { clear: true });
}

/** A box of donuts. Usually somebody's been there. `full` means all twelve are still in it. */
function donuts(k: Kit, x: number, y: number, z: number, full = false) {
  group(k, [x, y, z], full ? 0 : 0.2, () => {
    if (full) {
      k.box(0.46, 0.04, 0.35, '#f2d9dc', [0, 0.02, 0]);
      k.box(0.46, 0.012, 0.33, '#f2d9dc', [0, 0.14, -0.26], [-1.05, 0, 0]);
      for (let i = 0; i < 12; i++) {
        const at: V3 = [-0.165 + (i % 4) * 0.11, 0.055, -0.108 + Math.floor(i / 4) * 0.108];
        k.mesh(new THREE.TorusGeometry(0.033, 0.0195, 8, 18), '#d9a566', at, [PI / 2, 0, 0]);
        k.mesh(new THREE.TorusGeometry(0.033, 0.0165, 8, 18), ['#e78fa0', '#5a3322', '#f4efe4', '#f0c65a'][(i * 5) % 4], [
          at[0], 0.063, at[2]
        ], [PI / 2, 0, 0]);
      }
      return;
    }
    k.box(0.34, 0.04, 0.25, '#f2d9dc', [0, 0.02, 0]);
    k.box(0.34, 0.012, 0.24, '#f2d9dc', [0, 0.13, -0.2], [-0.95, 0, 0]);
    for (let i = 0; i < 5; i++) {
      const X = -0.105 + (i % 3) * 0.105, Z = -0.05 + Math.floor(i / 3) * 0.11;
      k.mesh(new THREE.TorusGeometry(0.03, 0.018, 8, 18), '#d9a566', [X, 0.05, Z], [PI / 2, 0, 0]);
      k.mesh(new THREE.TorusGeometry(0.03, 0.0155, 8, 18), ['#e78fa0', '#5a3322', '#f4efe4'][i % 3], [X, 0.0575, Z], [
        PI / 2, 0, 0
      ]);
    }
  });
}

/** Eyes closed, breathing. */
function asleep(p: Puppet) {
  MOOD.asleep ||= { ...MOOD.calm, lid: 0, sm: 0 };
  p.setMood('asleep');
}

/** An oxygen mask with a tube. */
function mask(k: Kit, p: Puppet) {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  const m = clearGlass('#cfeef0', 0.42);
  k.mesh(blob(0.062, 0.07, 0.05, 2.2, 10), m, [0, -0.085, 0.215]);
  k.mesh(new THREE.TorusGeometry(0.056, 0.007, 7, 24), '#8fc6c0', [0, -0.085, 0.196], [0, 0, 0], [1.1, 1.24, 1]);
  k.cyl(0.016, 0.016, 0.03, '#8fc6c0', [0, -0.12, 0.262], [0.8, 0, 0]);
  for (const s of [-1, 1]) k.box(0.15, 0.006, 0.003, '#e9efee', [s * 0.13, -0.05, 0.16], [0, s * 0.95, s * 0.12]);
  k.g = old;
  p.head.add(g);
}

function barRoom(k: Kit, hotel: boolean) {
  const w = hotel ? '#2f4552' : '#4a3a34', gold = k.metal('#c9a24a');
  const wood = hotel ? '#20303a' : '#5e3c2b';
  k.paint = { wood: hotel ? '#5a3a34' : '#7a4c33', blue: hotel ? '#b98a3f' : '#8c3f38' };

  k.room(7.4, 5.2, 2.95, w, hotel ? k.tex(k.tiles('#33393f', '#3b4148', 6), 2, 1.5, 0.3) : k.wood('#5e4030'), {
    paper: hotel ? '#3a5462' : undefined,
    wains: hotel ? undefined : '#5a3a2a',
    trim: hotel ? '#b9975a' : '#3f2a20',
    holes:
      hotel
        ? [[-2.85, 0, 1.25, 2.25, '#b9975a', { look: 'double', behind: 'hall' }]]
        : [[-2.95, 0, 0.95, 2.15, '#6b4630', { look: 'glass', behind: 'out' }]]
  });

  k.box(4.9, 1.02, 0.55, wood, [0.45, 0.51, -1.12]);
  for (let i = 0; i < 9; i++) k.box(0.46, 0.7, 0.014, shade(wood, 1.22), [-1.72 + i * 0.54, 0.56, -0.84], [0, 0, 0], 1);
  k.box(5.05, 0.06, 0.72, hotel ? '#c9c2b4' : '#8a5a3c', [0.45, 1.05, -1.1], [0, 0, 0], 0);
  k.cyl(0.022, 0.022, 4.8, gold, [0.45, 0.2, -0.74], [0, 0, PI / 2]);
  for (let i = 0; i < 5; i++) k.cyl(0.012, 0.012, 0.12, gold, [-1.75 + i * 1.1, 0.2, -0.79], [PI / 2, 0, 0], 8);
  const cs = ['#7a9a5a', '#c98a3a', '#a4523a', '#4f7f92', '#d9c79a', '#6a3f4a'];
  const mats = cs.map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 0.6 }));
  const m = k.glows(new THREE.MeshBasicMaterial({ color: hotel ? '#8fc0c8' : '#ffb066' }), hotel ? 0.42 : 0.36, 0.3);
  k.box(3.6, 1.36, 0.02, m, [0.45, 1.8, -2.555]).castShadow = false;

  for (let s = 0; s < 3; s++) {
    const y = 1.25 + s * 0.42;
    k.box(3.7, 0.035, 0.22, hotel ? '#b9975a' : '#7a4c33', [0.45, y, -2.42]);
    for (let i = 0; i < 19; i++) {
      if (k.r() > 0.93) continue;
      const h = 0.17 + k.r() * 0.11;
      const x = -1.3 + i * 0.195 + (k.r() - 0.5) * 0.03;
      const q = mats[Math.floor(k.r() * 6)];
      k.cyl(0.032, 0.036, h, q, [x, y + 0.02 + h / 2, -2.4], [0, 0, 0], 10);
      k.cyl(0.012, 0.016, 0.07, q, [x, y + 0.05 + h, -2.4], [0, 0, 0], 8);
      if (i % 2) k.cyl(0.0335, 0.0355, h * 0.38, '#efe6d2', [x, y + 0.02 + h * 0.42, -2.4], [0, 0, 0], 10);
    }
  }

  // Taps, glasses, napkins
  k.box(0.42, 0.3, 0.1, gold, [1.55, 1.24, -1.2], [0, 0, 0], 1);
  for (let i = 0; i < 3; i++) {
    k.cyl(0.012, 0.014, 0.17, ['#c9483a', '#f0c04c', '#3f7f86'][i], [1.42 + i * 0.13, 1.47, -1.17], [0, 0, 0], 10);
    k.cyl(0.008, 0.008, 0.07, gold, [1.42 + i * 0.13, 1.3, -1.12], [0.9, 0, 0], 8);
  }
  tumbler(k, 0.38, 1.08, -0.92, '#d98a3a', 0.7);
  tumbler(k, -0.62, 1.08, -0.88, '#c9a05a', 0.4);
  for (const x of [0.38, -0.62, 1.1])
    k.cyl(0.05, 0.05, 0.005, '#d9cdb4', [x, 1.081, x === 1.1 ? -0.9 : x === 0.38 ? -0.92 : -0.88]);
  wineGlass(k, 1.1, 1.083, -0.9);
  k.box(0.13, 0.05, 0.13, '#f4efe2', [-0.18, 1.105, -1.05], [0, 0.2, 0], 1);
  k.cyl(0.055, 0.055, 0.15, clearGlass('#e6f0f2', 0.3), [2.25, 1.155, -1.05]);
  for (let i = 0; i < 4; i++)
    k.box(0.06, 0.004, 0.03, '#8fae84', [2.25 + Math.sin(i) * 0.015, 1.1 + i * 0.012, -1.05], [0.3, i, 0.2]);
  k.cyl(0.05, 0.03, 0.045, '#efe9da', [0.1, 1.1, -1.0]);
  for (let i = 0; i < 6; i++)
    k.ball(0.011, 0.009, 0.011, '#c79a5a', [0.1 + Math.sin(i * 2) * 0.022, 1.125, -1.0 + Math.cos(i * 2) * 0.022]);

  for (const x of [-0.95, 0, 0.95, 1.9]) {
    k.cyl(0.17, 0.17, 0.06, hotel ? '#b98a3f' : '#8c3f38', [x, 0.62, -0.5]);
    k.cyl(0.02, 0.02, 0.6, '#3a3a3c', [x, 0.3, -0.5]);
    k.cyl(0.17, 0.19, 0.025, '#3a3a3c', [x, 0.015, -0.5]);
    k.mesh(new THREE.TorusGeometry(0.12, 0.008, 7, 24), gold, [x, 0.2, -0.5], [PI / 2, 0, 0]);
  }

  for (const x of [-1.05, 0.45, 1.95]) k.pendant(x, 2.05, -1.0, hotel ? '#c9a24a' : '#3f6a55', true, 0.8);

  if (!hotel) {
    k.sign('OPEN LATE', -1.85, 2.42, -2.56, 0.98, 0.26, '#20161a', '#ff7a5a', true);
    // A dartboard, because of course
    k.cyl(0.27, 0.27, 0.035, '#1f1a18', [2.95, 1.72, -2.52], [PI / 2, 0, 0], 40);

    print(k, 'darts', 0.46, 0.46, [2.95, 1.72, -2.498], (x, W, H) => {
      x.clearRect(0, 0, W, H);
      const C = W / 2;

      for (let i = 0; i < 20; i++) {
        x.fillStyle = i % 2 ? '#ead9b4' : '#26221f';
        x.beginPath();
        x.moveTo(C, C);
        x.arc(C, C, C * 0.98, (i / 20) * 7 * 0.8976, ((i + 1) / 20) * 7 * 0.8976);
        x.fill();
      }

      for (const [r, a] of [[0.96, '#b5483a'], [0.58, '#3f7a4f']] as [number, string][]) {
        x.strokeStyle = a;
        x.lineWidth = 5;
        x.beginPath();
        x.arc(C, C, C * r, 0, 7);
        x.stroke();
      }

      x.fillStyle = '#b5483a';
      x.beginPath();
      x.arc(C, C, 7, 0, 7);
      x.fill();
    }).material as any;

    k.frame(2.35, 1.95, -2.54, 0.36, 0.3, 7);
    coatHooks(k, -2.02, 1.72, -2.6, ['#3d4a5c'], 0.3);
  } else {
    k.plant(3.2, -1.95, 1.6);
    k.frame(-1.78, 1.75, -2.55, 0.42, 0.56, 5);
    sconce(k, 2.85, 1.85, -2.6, '#ffc98a', 1.1);
  }

  roundTable(k, -2.75, 0.55, 0.4, 0.72, hotel ? '#c9c2b4' : '#7a4c33', '#3a3a3c');
  for (const [x, z] of [[-2.75, 1.25], [-3.3, 0.3]]) k.put('f_chair_stool', x, z, 0, 0.95);
  put(k, 'candle', [-2.72, 0.72, 0.5], 0, 0.8);
  k.lamps.push({ p: [-2.7, 1.1, 0.6], c: '#ffb868', i: 1.1, d: 2.4, day: 0.5 });
  const four: Mark[] = [mark(0, 0.05), mark(0.95, 0.0, -0.25), mark(-0.95, 0.0, 0.25), mark(1.9, -0.05, -0.5)];
  if (!hotel) four.push(mark(0.45, -1.72));

  return k.done({
    view: 'city',
    seats: [
      seat(0, -0.5, 0, 0.64), seat(0.95, -0.5, -0.2, 0.64), seat(-0.95, -0.5, 0.2, 0.64), seat(1.9, -0.5, -0.4, 0.64)
    ],
    marks: four,
    cam: { pos: [0, 1.62, 4.4], look: [0, 1.08, -0.6], fov: 34 },
    amb: 'bar',
    dim: 0.8,
    spots: {
      table: { x: 0.62, z: -0.93, y: 1.08, r: 0.8 },
      counter: { x: 0.62, z: -0.93, y: 1.08, r: 0.8 },
      bed: { x: 0.62, z: -0.93, y: 1.08, r: 0.8 },
      left: { x: -1.85, z: 0.1, r: 0.8 },
      right: { x: 2.7, z: -0.3, r: 0.9 },
      floor: { x: 0.8, z: 0.95, r: 1 },
      back: { x: -1.9, z: -1.7, r: 0.7 },
      front: { x: 0.9, z: 1.1, r: 0.9 },
      wall: { x: 2.6, z: 0, y: 1.4 }
    }
  });
}
