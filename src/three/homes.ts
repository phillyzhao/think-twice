import * as THREE from 'three';
import { blob } from './puppet';
import { cloth, Kit, Mark, Seat } from './kit';
import { mix } from './looks';
import {
  cabinets, coatHooks, counter, COUNTER, doormat, fridge, group, kidDrawing, lightSwitch, noticeBoard, outlet, print,
  radiator, roundTable, sink, squareTable, stove, throwOver, trashBin, basket
} from './parts';
import type { B, SetOpt } from './sets';
import { clear, drape, flame, lathe, plateOf, rod, shiny } from './shapes';
import { put } from './things';

/** The rooms people live in. */
const PI = Math.PI;
export const seat = (x: number, z: number, yaw = 0, h = 0.44): Seat => ({ x, z, yaw, h });
export const mark = (x: number, z: number, yaw = 0): Mark => ({ x, z, yaw });

const homes = [
  { wall: '#93a58f', paper: '#a9b9a2', blue: '#5b7f8c', yellow: '#c0673f', wood: '#8d5f41' },
  { wall: '#c9a98a', paper: '#d8bda0', blue: '#a4523f', yellow: '#4f7a78', wood: '#7a5138' },
  { wall: '#8fa3b0', paper: '#a4b6c0', blue: '#c98b4a', yellow: '#7a5a74', wood: '#94694a' },
  { wall: '#b9a7a0', paper: '#c9b9b2', blue: '#4e6f63', yellow: '#b98a3f', wood: '#825840' }
];

export const home = (o: SetOpt) => homes[o.seed % homes.length];
const COATS = ['#5a4a5c', '#a5533c', '#3d5a6c', '#77805a'];

/** Things lying around: what's on a coffee table at any given moment. */
const magazines = (k: Kit, x: number, y: number, z: number) => {
  for (let i = 0; i < 3; i++)
    k.box(0.2, 0.008, 0.27, ['#c56b4e', '#4e6d84', '#e2b65a'][i], [x + i * 0.012, y + 0.005 + i * 0.008, z], [
      0, 0.25 - i * 0.22, 0
    ]);
};

const remote = (k: Kit, x: number, y: number, z: number, ry = 0.4) => group(k, [x, y, z], ry, () => {
  k.box(0.045, 0.018, 0.16, '#26282d', [0, 0.01, 0], [0, 0, 0], 1);
  for (let i = 0; i < 6; i++)
    k.box(0.009, 0.003, 0.009, i ? '#8b929a' : '#c9483a', [
      -0.01 + (i % 2) * 0.02, 0.02, -0.055 + Math.floor(i / 2) * 0.025
    ]);
});

const slippers = (k: Kit, x: number, z: number, c = '#8f7f9a', ry = 0.2) => group(k, [x, 0.0, z], ry, () => {
  for (const s of [-1, 1]) {
    k.mesh(blob(0.045, 0.012, 0.12, 2.8, 7), '#d9cdb8', [s * 0.065, 0.012, 0]);
    k.mesh(blob(0.046, 0.034, 0.055, 2.4, 7), c, [s * 0.065, 0.034, 0.055]);
  }
});

/** One place at the table: plate, napkin, fork, knife and a glass. */
const placeSetting = (k: Kit, x: number, y: number, z: number, ry: number, napkin: string) => {
  group(k, [x, y, z], ry, () => {
    plateOf(k, [0, 0, 0], 0.128);
    const steel = k.metal('#cfd4d6', 0.2);
    k.box(0.075, 0.01, 0.15, napkin, [-0.185, 0.005, 0], [0, 0.04, 0], 1);
    for (const i of [-1, 1]) k.box(0.009, 0.003, 0.155, steel, [-0.185 + i * 0.013, 0.012, 0.004]);
    k.box(0.012, 0.003, 0.17, steel, [0.172, 0.003, 0]);
    k.mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.1, 22, 1, true), clear('#dfeef2', 0.36), [
      0.13, 0.052, -0.13
    ]).castShadow = false;
    k.cyl(0.029, 0.027, 0.05, clear('#cfe6ee', 0.5), [0.13, 0.03, -0.13]).castShadow = false;
  });
};

/** A roast bird on its platter, with something green around it. */
const roast = (k: Kit, x: number, y: number, z: number, ry: number, cut = false) => group(k, [x, y, z], ry, () => {
  const skin = new THREE.MeshStandardMaterial({ color: '#a9652e', roughness: 0.34 });
  k.mesh(blob(0.235, 0.012, 0.16, 2.6, 14), '#efe9dc', [0, 0.012, 0]);

  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * PI * 2;
    k.mesh(
      blob(0.038, 0.012, 0.024, 2, 6),
      i % 3 ? '#5f8a4c' : '#c9583f',
      [Math.cos(a) * 0.185, 0.03, Math.sin(a) * 0.118],
      [0.2 * Math.sin(a * 5), a, 0]
    );
  }

  k.mesh(blob(0.135, 0.085, 0.1, 2.2, 14, (q, d) => { q.y += 0.018 * Math.max(0, d.x) - 0.012 * d.z * d.z; }), skin, [
    0, 0.095, 0
  ]);

  for (const s of [-1, 1]) {
    k.mesh(blob(0.065, 0.045, 0.036, 2.1, 10), skin, [0.09, 0.088, s * 0.082], [0, s * -0.35, 0.3]);
    k.cyl(0.011, 0.014, 0.07, '#ead9bb', [0.158, 0.115, s * 0.108], [0, s * 0.3, -1.15], 10);
    k.mesh(blob(0.055, 0.022, 0.032, 2.1, 8), skin, [-0.05, 0.1, s * 0.096], [0, s * 0.4, 0.1]);
  }
  if (!cut) return;

  // They've started: the side toward you is cut open, and three slices are lying next to it
  const meat = cloth('#f3dcb8', 0.8, 0.04), edge = cloth('#c07f44', 0.6, 0.04);
  k.mesh(blob(0.082, 0.052, 0.012, 2.3, 12), meat, [-0.012, 0.112, 0.094], [-0.22, 0, 0]);
  for (let i = 0; i < 3; i++) {
    k.mesh(blob(0.05, 0.007, 0.034, 2.4, 10), edge, [-0.085 + i * 0.062, 0.034 + i * 0.004, 0.152], [0.35, 0.2 * i, 0.1]);
    k.mesh(blob(0.046, 0.0072, 0.03, 2.4, 10), meat, [-0.085 + i * 0.062, 0.0362 + i * 0.004, 0.1525], [0.35, 0.2 * i, 0.1]);
  }
  rod(k, [0.16, 0.028, 0.15], [0.27, 0.03, 0.2], 0.007, '#2b2d31', 8);
  k.box(0.15, 0.003, 0.022, k.metal('#c9cdd0', 0.25), [0.085, 0.03, 0.118], [0, -0.42, 0]);
});

const servingBowl = (k: Kit, x: number, y: number, z: number, c: string, fill: () => void) => group(
  k,
  [x, y, z],
  0.4,
  () => {
    lathe(
      k, [[0, 0], [0.06, 0], [0.066, 0.008], [0.12, 0.06], [0.132, 0.085], [0.126, 0.087], [0.112, 0.062], [0, 0.03]],
      shiny(c, 0.35), [0, 0, 0], [0, 0, 0], 30
    );
    fill();
  }
);

/**
 * The living room when everybody's there to eat: two tables pushed together, with a crack in the middle, and all the
 * chairs in the house.
 */
function dining(k: Kit, o: SetOpt, c: ReturnType<typeof home>) {
  const H = 0.745, z = -0.18, deep = 0.94;
  k.paint = { blue: c.blue, yellow: c.yellow, wood: c.wood };

  k.room(7.2, 5.2, 2.9, c.wall, k.wood('#8f6748'), {
    paper: c.paper,
    holes: [[-1.95, 0.75, 1.5, 1.45, 'win'], [2.72, 0, 0.9, 2.1, 'door', { behind: 'home' }]],
    curtain: c.blue
  });

  k.rug('f_rug_rectangle_stripes_A', 0, z, 1.45);

  // The good table, and the folding one that comes out twice a year. It's a little lower.
  const cloth1 = mix(c.yellow, '#f6efe0', 0.82);
  const cloth2 = mix(c.blue, '#f1f1ea', 0.8);

  for (const [x, w, h, top, cover] of [
    [-0.8, 1.58, H - 0.03, c.wood, cloth1], [0.79, 1.52, H - 0.042, '#c9ccca', cloth2]
  ] as [number, number, number, string, string][]) {
    const table = group(k, [x, 0, z], 0, () => squareTable(k, 0, 0, w, deep, h, top, x < 0 ? undefined : '#8f979b'));
    const cover_ = drape(k, table, cover, 0.2);
    cover_.position.set(x, 0, z);
  }

  const near = z + deep / 2 - 0.2, far = z - deep / 2 + 0.2;
  const napkin = mix(c.blue, '#6a2f2a', 0.35);
  for (const x of [-1.2, -0.42, 0.4, 1.16]) placeSetting(k, x, H, far, PI, napkin);
  placeSetting(k, -1.36, H, z + 0.1, -PI / 2, napkin);
  placeSetting(k, 1.32, H - 0.012, z + 0.1, PI / 2, napkin);
  placeSetting(k, -0.02, H, near, 0, napkin);
  roast(k, -0.66, H, z + 0.06, 0.25, true);

  servingBowl(k, 0.42, H - 0.01, z + 0.02, '#e9e2d2', () => {
    k.mesh(
      blob(0.108, 0.05, 0.108, 2, 14, (q, d) => { q.y += 0.01 * Math.sin(d.x * 7) * Math.cos(d.z * 6); }),
      '#f0dfae',
      [0, 0.068, 0]
    );
    k.box(0.03, 0.014, 0.03, '#f4c94e', [0.01, 0.122, 0.01], [0, 0.5, 0.1], 1);
  });

  servingBowl(k, -1.05, H, near - 0.02, c.blue, () => {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, r = 0.011 * Math.sqrt(i * 2.1);
      k.ball(0.013, 0.013, 0.013, i % 4 ? '#6f9a4e' : '#86ad5c', [
        Math.cos(a) * r, 0.068 + 0.02 * (1 - i / 46), Math.sin(a) * r
      ]);
    }
  });

  // rolls, in a napkin
  group(k, [0.98, H - 0.01, near - 0.04], -0.3, () => {
    k.mesh(blob(0.15, 0.03, 0.1, 2.8, 12), '#b98a52', [0, 0.03, 0]);
    for (let i = 0; i < 6; i++)
      k.mesh(
        blob(0.043, 0.032, 0.04, 2.1, 9),
        i % 2 ? '#cf9a55' : '#c48b47',
        [-0.075 + (i % 3) * 0.075, 0.068, -0.035 + Math.floor(i / 3) * 0.07],
        [0, i, 0]
      );
  });

  for (const x of [-0.24, 0.16]) {
    k.cyl(0.03, 0.036, 0.02, k.metal('#c9a24a', 0.3), [x, H + 0.01, z - 0.02], [0, 0, 0], 20);
    k.cyl(0.011, 0.011, 0.17, '#f3ead6', [x, H + 0.1, z - 0.02], [0, 0, 0], 12);
    const f = flame(k, [x, H + 0.195, z - 0.02], 0.8);
    k.ups.push(f);
  }

  for (const [x, cz, ry, kind] of [
    [-1.2, -1.1, 0.06, 0], [-0.42, -1.12, 0, 0], [0.4, -1.12, 0, 0], [1.16, -1.1, -0.06, 1],
    [-1.98, z + 0.06, PI / 2, 0], [1.98, z + 0.06, -PI / 2, 1]
  ] as [number, number, number, number][]) k.put(kind ? 'f_chair_A_wood' : 'f_chair_A', x, cz, ry, 0.95, 0);

  k.pendant(0, 2.12, z, c.yellow, false, 1.1);
  k.put('f_cabinet_medium_decorated', -3.05, -0.75, PI / 2, 0.95);
  k.lamp(-1.12, -2.28);
  k.shelfUnit(-3.17, -2.41, 0, 0.8, 2.0, c.wood);
  k.frame(0.02, 1.78, -2.56, 0.74, 0.54, o.seed + 1);
  k.frame(0.62, 1.95, -2.56, 0.3, 0.38, o.seed + 2);
  k.frame(-0.6, 1.94, -2.56, 0.26, 0.32, o.seed + 6);

  // dessert waits on the side
  k.put('f_cabinet_small', 1.32, -2.3, 0, 0.9);
  put(k, 'pie', [1.32, 0.655, -2.26], 0.2, 0.9);
  k.plant(3.05, 0.35, 1.05);
  lightSwitch(k, 2.12, -2.6);
  outlet(k, 0.55, -2.6);
  doormat(k, 2.72, -2.18, '#6f5a44', 0.66, 0.4);
  radiator(k, -1.95, -2.5, 1.1);
  kidDrawing(k, 2.02, 1.52, -2.588, 0.22, 0.17, o.seed + 2);

  return k.done({
    view: 'houses',
    floor: { x: -0.2, z: 1.15, yaw: 1.42 },
    seats: [
      seat(-0.42, -1.04, 0.03, 0.43), seat(0.4, -1.04, -0.03, 0.43), seat(1.9, z + 0.06, -1.2, 0.43),
      seat(-1.9, z + 0.06, 1.2, 0.43), seat(1.16, -1.02, -0.12, 0.43), seat(-1.2, -1.02, 0.12, 0.43)
    ],
    marks: [
      mark(-0.02, -1.75), mark(1.1, -1.72, -0.15), mark(-1.15, -1.72, 0.15), mark(2.35, -0.95, -0.5),
      mark(-2.3, -1.0, 0.5)
    ],
    cam: { pos: [0, 1.72, 4.5], look: [0, 1.0, -0.6], fov: 35 },
    spots: {
      table: { x: 0.1, z: z + 0.08, y: H, r: 1.3 },
      counter: { x: -3.0, z: -0.25, y: 0.68, r: 0.4, yaw: PI / 2 },
      bed: { x: 0.1, z: z + 0.08, y: H, r: 1.3 },
      left: { x: -2.2, z: 0.75, r: 0.9 },
      right: { x: 2.15, z: 0.9, r: 0.9 },
      floor: { x: 1.0, z: 0.95, r: 1.2 },
      wall: { x: 1.5, z: 0, y: 1.82 }
    }
  });
}

export const HOMES: Record<string, B> = {
  livingroom(k, o) {
    const c = home(o);
    if (o.prop === 'dining') return dining(k, o, c);
    k.paint = { blue: c.blue, yellow: c.yellow, wood: c.wood };

    k.room(7.2, 5.2, 2.9, c.wall, k.wood('#8f6748'), {
      paper: c.paper,
      holes: [[-1.95, 0.75, 1.5, 1.45, 'win'], [2.72, 0, 0.9, 2.1, 'door', { behind: 'home' }]],
      curtain: c.blue
    });

    k.rug('f_rug_rectangle_stripes_A', 0, 0.15, 1.35);
    k.sofa(0.1, -1.5);
    k.put('f_armchair_pillows', 2.62, 0.12, -1.08, 0.98);
    k.put('f_table_low', 0, 0.72, 0, 0.78);
    k.put('f_cabinet_medium_decorated', -3.05, -0.35, PI / 2, 0.95);
    k.lamp(-1.12, -2.28);
    k.lamp(-3.1, -1.02, 0.68, true);
    k.shelfUnit(-3.17, -2.41, 0, 0.8, 2.0, c.wood);
    k.frame(0.02, 1.78, -2.56, 0.74, 0.54, o.seed + 1);
    k.frame(0.62, 1.95, -2.56, 0.3, 0.38, o.seed + 2);
    k.frame(-0.6, 1.94, -2.56, 0.26, 0.32, o.seed + 6);

    // On the coffee table
    magazines(k, -0.42, 0.281, 0.76);
    put(k, 'coffee', [0.44, 0.281, 0.86], 2.4);
    remote(k, 0.38, 0.281, 0.55);
    put(k, 'book', [-0.12, 0.281, 0.62], 0.5, 0.9);

    // On the sofa, and next to it
    throwOver(
      k, 0.26, 0.7,
      [
        [-1.6, 0.47], [-1.63, 0.55], [-1.66, 0.6], [-1.7, 0.7], [-1.75, 0.8], [-1.8, 0.88], [-1.85, 0.905],
        [-1.9, 0.9], [-1.96, 0.86], [-2.06, 0.72], [-2.08, 0.5]
      ],
      mix(c.yellow, '#efe6d4', 0.35), mix(c.yellow, '#fbf3e2', 0.82)
    );

    k.put('f_table_small', 1.86, 0.86, -0.3, 0.52);
    put(k, 'coffee', [1.84, 0.375, 0.84], 1);
    basket(k, -1.55, -1.75, ['#c56b4e', '#dba63c', '#4f7f92']);
    put(k, 'toy', [-1.05, 0.0, 1.05], 0.7, 0.62);
    k.plant(1.42, -2.2, 1.45);
    lightSwitch(k, 2.12, -2.6);
    outlet(k, 0.95, -2.6);
    doormat(k, 2.72, -2.18, '#6f5a44', 0.66, 0.4);
    radiator(k, -1.95, -2.5, 1.1);
    kidDrawing(k, 2.02, 1.52, -2.588, 0.22, 0.17, o.seed + 2);

    return k.done({
      view: 'houses',
      bed: { x: 0.12, z: -1.2, y: 0.42, yaw: PI / 2 },
      floor: { x: 0.15, z: -0.35, yaw: 1.42 },
      seats: [
        seat(0.1, -1.1, 0, 0.43), seat(0.76, -1.11, -0.1, 0.43), seat(2.12, -0.05, -0.95, 0.43),
        seat(-0.56, -1.11, 0.1, 0.43), seat(-1.0, 0.35, 0.9, 0.1)
      ],
      marks: [
        mark(0.1, -0.32), mark(1.12, -0.4, -0.25), mark(-1.0, -0.4, 0.25), mark(1.62, 0.1, -0.5),
        mark(-1.75, 0.05, 0.5)
      ],
      spots: {
        table: { x: 0.05, z: 0.72, y: 0.281, r: 0.55 },
        counter: { x: -3.0, z: 0.15, y: 0.68, r: 0.4, yaw: PI / 2 },
        bed: { x: 0.45, z: -1.2, y: 0.43, r: 0.6 },
        left: { x: -1.85, z: 0.35, r: 1.2 },
        right: { x: 1.55, z: -1.2, r: 0.9 },
        floor: { x: 1.15, z: 0.75, r: 1.2 },
        wall: { x: 1.5, z: 0, y: 1.82 }
      }
    });
  },
  kitchen(k, o) {
    const c = home(o);
    const g = ['#7fa396', '#c98a68', '#8aa3b8', '#d2b26a'][o.seed % 4];
    const wall = o.seed % 2 ? '#e8dac2' : mix(c.wall, '#efe6d6', 0.45);
    const top = '#a9744a', back = -2.4;
    k.paint = { green: g, wood: '#a9703f', yellow: '#d99a4a', red: '#b5483c', blue: '#7fa3b0' };
    k.room(7, 4.8, 2.9, wall, k.tex(k.tiles('#d8cbb4', '#b9a88d', 8), 1.6, 1.1, 0.5), {
      holes: [[-0.78, 1.14, 1.3, 1.08, 'win'], [2.75, 0, 0.88, 2.1, 'door', { behind: 'home' }]]
    });
    counter(k, -2.55, 1.62, back, g, top, { gaps: [[-1.14, -0.42], [0.38, 1.04]], tiles: '#f0e8d8' });
    sink(k, -0.78, back, g, top);
    stove(k, 0.71, back);
    cabinets(k, -2.55, -1.6, back, g);
    // the one on the right is lower, so the clock above it is in the picture
    cabinets(k, 1.1, 1.62, back, g, 1.46, 0.46);
    fridge(k, -3.0, back, '#c4604a');

    // What lives on the counter
    const y = COUNTER;
    put(k, 'coffee', [-1.28, y, -2.14], 0.6);
    // the two from breakfast
    if (o.prop === 'twomugs') put(k, 'coffee', [-0.22, y, -2.02], -0.7, 1.05, { color: '#efece2' });
    k.box(0.3, 0.2, 0.18, '#c9cfd0', [-2.28, y + 0.1, -2.2], [0, 0.1, 0], 1);
    k.box(0.22, 0.02, 0.05, '#2b2d31', [-2.28, y + 0.2, -2.2], [0, 0.1, 0]);
    k.cyl(0.055, 0.05, 0.15, '#4d7f88', [-1.98, y + 0.075, -2.24]);

    for (let i = 0; i < 5; i++)
      k.cyl(
        0.006, 0.008, 0.2, ['#8a5a3c', '#c9cfd0', '#2b2d31'][i % 3],
        [-1.98 + Math.sin(i * 1.7) * 0.025, y + 0.2, -2.24 + Math.cos(i * 1.7) * 0.025],
        [Math.cos(i * 1.7) * 0.22, 0, -Math.sin(i * 1.7) * 0.22], 7
      );

    k.put('r_papertowel', 1.5, -2.22, 0, 0.46, y);
    k.put('r_pot_A', 0.56, -2.22, 0.5, 0.42, y + 0.02);
    k.put('r_pan_A', 0.88, -1.96, 2.2, 0.36, y + 0.018);
    k.put('r_cuttingboard', 0.1, -2.05, 0.1, 0.42, y - 0.002);
    k.cyl(0.028, 0.03, 0.12, '#d9c25a', [-0.3, y + 0.06, -2.28]);
    k.cyl(0.012, 0.012, 0.04, '#e9e4d8', [-0.3, y + 0.14, -2.28]);
    for (let i = 0; i < 3; i++)
      k.ball(0.04, 0.04, 0.04, ['#d9534a', '#e2b04a', '#7fa34a'][i], [
        0.22 + (i % 2) * 0.07, y + 0.05, -2.22 + i * 0.03
      ]);
    k.cyl(0.05, 0.036, 0.09, '#b96f4c', [-1.22, 1.215, -2.35]);
    for (let i = 0; i < 6; i++)
      k.mesh(
        blob(0.012, 0.055, 0.005, 2, 5),
        '#6f9a54',
        [-1.22 + Math.sin(i) * 0.03, 1.3, -2.35 + Math.cos(i) * 0.02],
        [Math.cos(i) * 0.4, i, Math.sin(i) * 0.4]
      );
    roundTable(k, 1.5, 0.5, 0.62, 0.68, '#a9703f');
    for (const [x, z, ry] of [
      [1.05, -0.36, 0.22], [1.97, -0.36, -0.22], [0.55, 0.55, PI / 2 + 0.08], [2.48, 0.6, -PI / 2]
    ]) k.put('f_chair_A_wood', x, z, ry, 0.95, 0);
    k.put('r_bowl', 1.72, 0.42, 0, 0.42, 0.68);
    for (let i = 0; i < 4; i++)
      k.ball(0.042, 0.04, 0.042, ['#d9534a', '#e2a63a', '#7fa34a', '#d9534a'][i], [
        1.72 + Math.sin(i * 1.6) * 0.06, 0.765, 0.42 + Math.cos(i * 1.6) * 0.06
      ]);
    k.pendant(1.5, 1.95, 0.5, g);
    if (o.prop === 'keyrack') put(k, 'hook', [1.99, 1.44, -2.4], 0, 1.2, { place: 'wall', says: 'inhaler' });
    else k.frame(2.03, 1.72, -2.37, 0.34, 0.42, o.seed + 5);
    put(k, 'clock', [1.36, 1.98, -2.37], 0, 0.72);
    k.plant(-3.05, 0.25, 0.9);
    trashBin(k, 2.02, -2.12, '#c9cfd0', 0.5);
    lightSwitch(k, 2.14, -2.4);
    outlet(k, -1.42, -2.39, 1.12);
    k.light([-0.6, 2.2, -1.35], '#ffd7a6', 3.4, 4.4);

    return k.done({
      view: 'houses',
      own: o.prop === 'keyrack' ? ['hook'] : undefined,
      seats: [
        seat(1.05, -0.3, 0.15, 0.43), seat(1.97, -0.3, -0.2, 0.43), seat(0.62, 0.55, 1.2, 0.43),
        seat(2.4, 0.6, -1.3, 0.43), seat(0.02, -1.83, 0, 0.9)
      ],
      marks: [
        mark(-0.3, -0.45), mark(0.42, -0.72, -0.15), mark(-1.3, -0.5, 0.3), mark(1.5, -0.98, -0.3),
        mark(-2.05, 0.0, 0.6)
      ],
      cam: { pos: [0.35, 1.72, 4.5], look: [0.35, 0.98, -0.4], fov: 35 },
      spots: {
        table: { x: 1.38, z: 0.58, y: 0.68, r: 0.55 },
        counter: { x: -1.42, z: -2.05, y: COUNTER, r: 0.7 },
        bed: { x: 1.4, z: 0.5, y: 0.68, r: 0.4 },
        left: { x: -2.2, z: 0.2, r: 1.0 },
        right: { x: 2.75, z: -0.95, r: 0.8 },
        floor: { x: -0.2, z: 0.75, r: 1.2 },
        back: { x: -1.4, z: -1.2, r: 1.2 },
        front: { x: -0.7, z: 1.1, r: 0.9 },
        wall: { x: 2.03, z: 0, y: 2.0 },
        // next to the back door, and on the cupboard next to the fridge
        hook: { x: 1.88, z: 0, y: 1.48 },
        map: { x: -1.84, z: back + 0.36, y: 2.0 },
        envelope: { x: 0.14, z: 0, y: 1.92 },
        mailbox: { x: 1.26, z: 0.18, y: 0.68, r: 0.25 },
        sink: { x: -0.78, z: back + 0.3, y: COUNTER - 0.19 }
      }
    });
  },
  bedroom(k, o) {
    const c = home(o);
    const bl = ['#6c86a3', '#a9604d', '#6e8d78', '#8d6a8b'][o.seed % 4];
    k.paint = { blue: bl, wood: c.wood, yellow: '#c98b4a' };
    k.room(6.6, 5, 2.8, ['#a7b3b8', '#c4ab9c', '#9fae9f', '#b7a7b4'][o.seed % 4], k.wood('#9a7352'), {
      holes: [[-1.95, 0.8, 1.25, 1.4, 'win'], [2.82, 0, 0.8, 2.08, 'door', { behind: 'home' }]],
      curtain: '#d8cbb8'
    });
    k.put('f_bed_double_A', 0.75, -1.4, 0, 0.98);
    const open = o.prop === 'drawer';
    if (open) put(k, 'drawer', [-0.66, 0, -2.16], 0.06, 1, { color: '#a9784e' });
    for (const x of open ? [2.1] : [-0.62, 2.1]) k.put('f_cabinet_small', x, -2.14, 0, 0.66);
    k.lamp(-0.7, -2.18, 0.475, true);
    k.lamp(2.18, -2.18, 0.475, true);
    k.rug('f_rug_oval_A', 0.2, 0.55, 1.15);
    k.put('f_cabinet_medium', -2.92, 0.35, PI / 2, 0.95);

    // A blanket thrown over the end of it
    k.mesh(blob(1.0, 0.045, 0.3, 4, 16, (q, d) => {
      q.y += 0.012 * Math.sin(d.x * 9) - 0.26 * Math.max(0, Math.abs(d.x) - 0.9);
    }), cloth(mix(bl, '#efe6d4', 0.45), 0.97, 0.12), [0.75, 0.53, -0.72]);
    k.frame(0.75, 1.95, -2.46, 0.9, 0.5, o.seed + 3);
    k.put('f_pictureframe_standing_A', -2.92, 0.05, PI / 2, 0.72, 0.68);
    put(k, 'mirror', [-3.18, 0.72, 0.55], PI / 2, 0.8, { place: 'wall' });
    k.books(-0.56, 0.475, -1.98, 3);
    put(k, 'phone', [2.0, 0.476, -1.98], -0.3);

    k.cyl(
      0.03,
      0.026,
      0.09,
      new THREE.MeshPhysicalMaterial({ color: '#dff0f4', transparent: true, opacity: 0.4, roughness: 0.05 }),
      [-0.48, 0.52, -2.2]
    );

    k.put('f_chair_A_wood', -1.5, -2.02, 0.3, 0.92);
    put(k, 'coat', [-1.48, 0.42, -1.95], 0.4, 0.82, { place: 'bed', color: COATS[o.seed % 4] });
    slippers(k, -0.42, -0.62, '#a5768a');
    basket(k, -2.98, -1.35, ['#efe6d4', '#6c86a3', '#a9604d'], 0.22, 0.4);

    // a little table where you can see what's on it
    roundTable(k, -2.02, -0.62, 0.33, 0.52, c.wood);
    k.plant(2.95, 0.55, 1);
    lightSwitch(k, 2.28, -2.5);
    outlet(k, -1.1, -2.5);
    radiator(k, -1.95, -2.4, 0.95);
    put(k, 'shoes', [-1.95, 0, -1.55], 0.5, 1, { color: '#6b4a35' });

    return k.done({
      view: 'houses',
      bed: { x: 0.4, z: -0.46, y: 0.5, cover: bl },
      seats: [seat(0.35, -0.42, 0, 0.45), seat(1.2, -0.42, -0.15, 0.45), seat(-0.35, 0.1, 0.4, 0.1)],
      marks: [
        mark(0.1, 0.2), mark(1.25, 0.05, -0.3), mark(-1.1, -0.4, 0.3), mark(2.15, -0.1, -0.5), mark(-1.9, 0.1, 0.5)
      ],
      cam: { pos: [0.3, 1.68, 4.5], look: [0.35, 0.95, -0.5], fov: 34 },
      spots: {
        table: { x: -2.02, z: -0.6, y: 0.52, r: 0.3 },
        counter: { x: -2.85, z: 0.45, y: 0.68, r: 0.5, yaw: PI / 2 },
        bed: { x: 1.05, z: -1.05, y: 0.5, r: 0.7 },
        left: { x: -1.6, z: 0.3, r: 1.2 },
        right: { x: 2.2, z: 0.35, r: 1 },
        floor: { x: 1.05, z: 0.75, r: 1.1 },
        back: { x: -1.7, z: -1.2, r: 1 },
        wall: { x: 1.9, z: 0, y: 1.8 }
      }
    });
  },
  kidroom(k, o) {
    k.paint = { blue: '#e08a5a', wood: '#c79a68', yellow: '#5f9aa3' };

    k.room(5.8, 4.6, 2.7, '#a9c3c0', k.wood('#b58d63'), {
      paper: '#f0e3bd',
      holes: [[-1.55, 0.85, 1.1, 1.1, 'win'], [2.42, 0, 0.78, 2.05, '#e9dfca', { look: 'panel', behind: 'home' }]],
      curtain: '#e8b44d'
    });

    // Somebody's still putting this one together, and nobody has slept in it yet
    const halfBuilt = o.prop === 'bunkbed', besideBed = halfBuilt ? -0.8 : 0.16;
    const parts = halfBuilt ? put(k, 'bedparts', [0.86, 0, -1.62], 0, 1) : null;
    const whole = halfBuilt ? put(k, 'bunkbed', [1.28, 0, -1.6], 0, 1) : null;
    if (parts && whole) {
      parts.userData.live = whole.userData.live = true;
      whole.visible = false;
    } else k.put('f_bed_single_A', 1.1, -1.2, 0, 0.98);
    k.rug('f_rug_oval_A', -0.4, 0.35, 1.05, { blue: '#d8705a' });
    k.put('f_cabinet_small', besideBed, -1.98, 0, 0.6);
    k.lamp(besideBed, -1.98, 0.43, true, '#ffbf7a', 0.95, { shade: '#f2c877' });
    k.shelfUnit(-2.5, -1.25, PI / 2, 1.1, 1.2, '#d8b98c');
    const cs = ['#d2543d', '#e9b440', '#4b7f8a', '#7a5a8a', '#5d8a56'];

    for (let i = 0; i < 11; i++)
      k.box(
        0.1, 0.1, 0.1, cs[i % 5],
        [-1.25 + (i % 4) * 0.13 + k.r() * 0.05, 0.115 + (i > 7 ? 0.1 : 0), 0.62 + Math.floor((i % 8) / 4) * 0.14],
        [0, k.r(), 0], 1
      );

    if (!halfBuilt) put(k, o.prop === 'octopus' ? 'octopus' : 'toy', [1.42, 0.5, -1.92], -0.1, 0.95);
    put(k, 'toy', [-2.5, 1.22, -1.5], PI / 2, 0.55, {});
    for (let i = 0; i < 4; i++) kidDrawing(k, 0.55 + i * 0.36, 1.52 + (i % 2) * 0.24, -2.288, 0.3, 0.23, o.seed + i);
    const st = k.glows(new THREE.MeshBasicMaterial({ color: '#ffe9b0' }), 1.5, 0.75);

    k.mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 9 }, (_, i) => new THREE.Vector3(
            -0.4 + i * 0.32,
            2.37 - Math.sin((i / 8) * PI) * 0.18,
            -2.27
          ))
        ),
        40, 0.003, 5
      ),
      '#5a4a3a'
    );

    for (let i = 0; i < 9; i++)
      k.ball(0.022, 0.022, 0.012, st, [-0.4 + i * 0.32, 2.35 - Math.sin((i / 8) * PI) * 0.18, -2.25]).castShadow =
        false;

    // What she's in the middle of
    print(
      k, 'wip', 0.3, 0.22, [-0.35, 0.082, 0.62], (g, W, H) => {
        g.fillStyle = '#fdfbf4';
        g.fillRect(0, 0, W, H);
        g.strokeStyle = '#8a6fc0';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(W * 0.4, H * 0.42, 16, 0, 7);
        for (let i = 0; i < 5; i++) {
          g.moveTo(W * 0.4 + (i - 2) * 7, H * 0.62);
          g.lineTo(W * 0.4 + (i - 2) * 13, H * 0.88);
        }
        g.stroke();
      }, { rx: -PI / 2 }
    );

    for (let i = 0; i < 5; i++)
      k.cyl(0.006, 0.006, 0.09, cs[i], [-0.12 + i * 0.03, 0.086, 0.72 - i * 0.05], [PI / 2, 0, i * 0.7], 7);
    k.box(0.62, 0.36, 0.38, '#e9b440', [-2.42, 0.19, 0.15], [0, 0.05, 0], 1);
    k.box(0.64, 0.05, 0.4, '#d99a35', [-2.42, 0.39, 0.15], [0, 0.05, 0], 1);
    put(k, 'ball', [-1.9, 0, -1.75], 0, 0.85);
    slippers(k, 0.45, -0.55, '#d8705a', -0.4);
    outlet(k, -0.5, -2.3);
    lightSwitch(k, 1.94, -2.3);
    put(k, 'backpack', [2.55, 0, -0.55], -0.7, 0.9);

    return k.done({
      view: 'houses',
      own: halfBuilt ? ['bedparts'] : undefined,
      swaps: parts && whole ? { bunkbed: { away: parts, here: whole } } : undefined,
      bed: halfBuilt ? undefined : { x: 1.1, z: -0.3, y: 0.5, cover: '#e08a5a' },
      seats: halfBuilt
        ? [seat(1.6, -1.2, -0.1, 0.45), seat(-0.55, 0.2, 0.2, 0.1)]
        : [seat(1.15, -0.32, -0.1, 0.43), seat(0.69, -0.78, -1.0, 0.43), seat(-0.55, 0.2, 0.2, 0.1)],
      marks: [
        // not in front of the bed that's in two pieces
        ...(halfBuilt ? [mark(-0.82, 0.1, 0.3)] : []),
        mark(0.0, -0.1), mark(-0.95, -0.4, 0.3), mark(0.55, 0.5, -0.3), mark(1.95, 0.1, -0.5)
      ],
      cam: { pos: [0.1, 1.5, 4.1], look: [0.25, 0.82, -0.5], fov: 35 },
      spots: {
        table: { x: 0.16, z: -1.92, y: 0.43, r: 0.25 },
        counter: { x: -2.42, z: 0.15, y: 0.415, r: 0.25 },
        bed: { x: 1.1, z: -0.7, y: 0.35, r: 0.45 },
        left: { x: -1.6, z: -0.6, r: 1 },
        right: { x: 2.1, z: 0.3, r: 0.9 },
        floor: { x: 0.35, z: 0.95, r: 1 },
        back: { x: -0.6, z: -1.6, r: 0.9 },
        wall: { x: -0.55, z: 0, y: 1.7 }
      }
    });
  },
  /** For a baby: a crib two steps away, a chair to sit in at night, and everything that didn't help. */
  nursery(k) {
    k.paint = { blue: '#b9d0c8', wood: '#d6b48a', yellow: '#e7c98f' };

    k.room(5.8, 4.6, 2.7, '#c7d3c6', k.wood('#a98260'), {
      paper: '#dbe3d6',
      holes: [[-1.6, 0.85, 1.15, 1.15, 'win'], [2.36, 0, 0.8, 2.05, '#eee5d3', { look: 'panel', behind: 'home' }]],
      curtain: '#e9d9b8'
    });

    k.rug('f_rug_oval_A', 0.2, 0.3, 1.1, { blue: '#cbb79a' });
    put(k, 'crib', [0.95, 0, -1.35], -0.12, 1.06);

    // A mobile over it
    const mob = new THREE.Group();
    mob.position.set(0.95, 1.86, -1.35);
    mob.userData.live = true;
    k.g.add(mob);
    const old = k.g;
    k.g = mob;
    k.cyl(0.004, 0.004, 0.8, '#e9e4d8', [0, 0.4, 0], [0, 0, 0], 5);
    for (let i = 0; i < 2; i++) k.cyl(0.006, 0.006, 0.56, '#d6b48a', [0, 0, 0], [0, i * (PI / 2), PI / 2], 6);

    [['#f0cf7a', 0], ['#9cc3d4', 1], ['#e6a79a', 2], ['#b9d0a0', 3]].forEach(([c, i]: any) => {
      const a = (i * PI) / 2, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.27;
      k.cyl(0.0022, 0.0022, 0.2, '#e9e4d8', [x, -0.1, z], [0, 0, 0], 4);
      k.mesh(blob(0.055, 0.032, 0.03, 2.1, 8), c, [x, -0.22, z]);
      k.ball(0.024, 0.022, 0.022, c, [x + 0.045, -0.2, z]);
    });

    k.g = old;
    k.ups.push((_, t) => { mob.rotation.y = t * 0.16; });

    // The chair where the nights happen
    k.put('f_armchair', -1.55, -1.25, 0.5, 0.92, 0, { blue: '#c98f7a', yellow: '#c98f7a', wood: '#d6b48a' });
    put(k, 'blanket', [-1.9, 0.64, -1.05], 0.5, 0.7, { color: '#8fb0a8' });
    for (const [x, z, c] of [[-1.28, -1.32, '#e9dcc4'], [-1.55, -1.42, '#b9a5b8']] as [number, number, string][])
      rabbit(k, x, 0.43, z, c);

    // The changing table
    k.box(1.0, 0.78, 0.5, '#efe7d6', [-0.3, 0.42, -2.0], [0, 0, 0], 1);
    for (let i = 0; i < 3; i++) {
      k.box(0.92, 0.2, 0.014, '#e2d8c2', [-0.3, 0.2 + i * 0.23, -1.745], [0, 0, 0], 1);
      k.ball(0.014, 0.014, 0.014, '#b99a5a', [-0.3, 0.2 + i * 0.23, -1.73]);
    }
    k.box(0.62, 0.06, 0.42, '#f6f3ea', [-0.48, 0.84, -2.0], [0, 0, 0], 1);
    k.box(0.16, 0.12, 0.24, '#fbfaf4', [0.02, 0.87, -2.05], [0, 0.1, 0], 1);
    for (let i = 0; i < 4; i++)
      k.box(0.14, 0.022, 0.22, i % 2 ? '#f4f1e8' : '#dfe9ea', [0.02, 0.94 + i * 0.022, -2.05], [0, 0.1, 0], 1);
    k.cyl(0.026, 0.028, 0.13, '#f0c2c8', [0.13, 0.875, -1.88]);
    k.cyl(0.022, 0.024, 0.11, '#a9cdd8', [0.1, 0.865, -1.8]);
    k.lamp(-0.72, -2.14, 0.81, true, '#ffbf7a', 0.92, { shade: '#f2d49a', base: '#c98f7a' });

    // The vacuum she was supposed to like
    group(k, [-2.45, 0, -0.35], 0.6, () => {
      k.mesh(blob(0.16, 0.05, 0.13, 3, 8), '#c9483a', [0, 0.055, 0.12]);
      k.mesh(blob(0.09, 0.24, 0.085, 2.6, 9), '#c9483a', [0, 0.42, -0.02], [-0.25, 0, 0]);
      k.cyl(0.014, 0.014, 0.62, '#aeb4b8', [0, 0.86, -0.15], [-0.25, 0, 0], 9);
      k.box(0.03, 0.12, 0.05, '#2b2d31', [0, 1.16, -0.23], [-0.25, 0, 0], 1);
    });

    bottleOfMilk(k, 0.62, 0.0, 0.62);
    bottleOfMilk(k, -0.2, 0.81, -1.82);
    put(k, 'laptop', [0, -9, 0]).visible = false;
    k.frame(0.95, 1.5, -2.26, 0.42, 0.34, 9);
    kidDrawing(k, 0.42, 1.62, -2.288, 0.2, 0.2, 3);
    basket(k, 1.92, -1.95, ['#f4f1e8', '#cfe0dc', '#f0cf7a'], 0.19, 0.32);
    put(k, 'clock', [-0.42, 1.62, -2.28], 0, 0.72, { night: true });
    lightSwitch(k, 1.86, -2.3);
    outlet(k, 0.42, -2.3);
    const st = k.glows(new THREE.MeshBasicMaterial({ color: '#ffe3a8' }), 1.25, 0.5);
    for (let i = 0; i < 11; i++)
      k.ball(0.014, 0.014, 0.009, st, [-0.6 + i * 0.24, 2.32 - Math.sin((i / 10) * PI) * 0.16, -2.26]).castShadow =
        false;

    return k.done({
      own: ['crib'],
      view: 'houses',
      bed: { x: 0.95, z: -0.6, y: 0.5 },
      seats: [seat(-1.42, -1.0, 0.45, 0.42), seat(0.1, 0.35, 0.1, 0.1), seat(-0.7, 0.35, 0.3, 0.1)],
      marks: [mark(0.0, -0.25), mark(-0.95, -0.15, 0.3), mark(0.95, 0.05, -0.3), mark(1.95, -0.2, -0.5)],
      cam: { pos: [0.05, 1.55, 4.0], look: [0.2, 0.86, -0.6], fov: 35 },
      spots: {
        crib: { x: 0.95, y: 0.515, z: -1.35, yaw: -0.12 },
        table: { x: -0.35, z: -1.98, y: 0.84, r: 0.4 },
        counter: { x: -0.35, z: -1.98, y: 0.84, r: 0.4 },
        bed: { x: 0.95, z: -1.35, y: 0.515, r: 0.3 },
        left: { x: -1.5, z: 0.15, r: 1 },
        right: { x: 1.95, z: 0.0, r: 0.9 },
        floor: { x: -0.3, z: 0.85, r: 1 },
        back: { x: -0.9, z: -1.5, r: 0.8 },
        wall: { x: 1.5, z: 0, y: 1.8 }
      }
    });
  },
  hallway(k, o) { return o.work || o.prop === 'outoforder' ? workHall(k, o) : homeHall(k, o); },
};

function rabbit(k: Kit, x: number, y: number, z: number, c: string) {
  group(k, [x, y, z], 0.3, () => {
    const m = cloth(c, 0.98, 0.12);
    k.mesh(blob(0.062, 0.078, 0.055, 2.2, 8), m, [0, 0.078, 0]);
    k.mesh(blob(0.056, 0.05, 0.048, 2.2, 8), m, [0, 0.19, 0.005]);

    for (const s of [-1, 1]) {
      k.mesh(blob(0.016, 0.062, 0.01, 2.2, 6), m, [s * 0.026, 0.285, -0.01], [0, 0, s * -0.22]);
      k.mesh(blob(0.024, 0.022, 0.045, 2.2, 6), m, [s * 0.04, 0.022, 0.05]);
      k.ball(0.006, 0.007, 0.005, '#17120f', [s * 0.02, 0.198, 0.05]);
    }

    k.ball(0.006, 0.005, 0.005, '#d98a8a', [0, 0.182, 0.054]);
  });
}

function bottleOfMilk(k: Kit, x: number, y: number, z: number) {
  k.cyl(
    0.028,
    0.028,
    0.1,
    new THREE.MeshPhysicalMaterial({ color: '#f4f4ef', roughness: 0.3, transparent: true, opacity: 0.92 }),
    [x, y + 0.052, z]
  );
  k.cyl(0.03, 0.03, 0.026, '#7fb0b4', [x, y + 0.113, z]);
  k.mesh(blob(0.017, 0.02, 0.017, 2, 6), '#e6c79a', [x, y + 0.135, z]);
}

function homeHall(k: Kit, o: SetOpt) {
  const c = home(o);

  k.room(5.4, 4.2, 2.8, c.wall, k.wood('#8a6244'), {
    holes: [
      [-1.6, 0, 0.9, 2.1, 'door', { behind: 'home' }],
      [1.62, 0, 0.92, 2.12, '#8c4636', { look: 'front', behind: 'out' }]
    ],
    wains: '#e2d6c2'
  });

  coatHooks(k, 0.0, 1.74, -2.1, [COATS[0], COATS[1], null, COATS[2], COATS[3]], 0.32);

  // A bench with shoes under it
  k.box(1.5, 0.05, 0.36, '#7b5740', [0, 0.45, -1.88], [0, 0, 0], 1);
  for (const s of [-1, 1]) k.box(0.05, 0.44, 0.32, '#7b5740', [s * 0.68, 0.22, -1.88]);
  k.box(1.32, 0.03, 0.28, '#6a4934', [0, 0.13, -1.88]);
  put(k, 'shoes', [-0.42, 0.146, -1.88], 0.1, 0.9, { color: '#5b4334' });
  put(k, 'shoes', [0.0, 0.146, -1.88], -0.1, 0.9, { color: '#c9574a' });
  put(k, 'shoes', [0.4, 0.146, -1.87], 0.2, 0.72, { color: '#4b7f8a' });
  k.mesh(blob(0.24, 0.05, 0.15, 2.6, 10), cloth('#c98b4a', 0.95), [-0.4, 0.51, -1.9]);
  put(k, 'hat', [0.52, 0.476, -1.9], 0.4, 0.8, { color: '#4a5a6a' });
  k.rug('f_rug_rectangle_A', 0, 0.1, 0.9, { blue: c.blue });
  put(k, 'umbrella', [-0.98, 0, -1.95], 0, 1, { place: 'wall' });
  k.cyl(0.11, 0.09, 0.42, '#6f7f78', [-0.98, 0.21, -1.95]);

  // A narrow table for keys and mail
  k.box(0.3, 0.035, 0.9, '#7b5740', [-2.5, 0.82, -0.6], [0, 0, 0], 1);
  for (const z of [-0.95, -0.25]) k.box(0.05, 0.8, 0.05, '#6a4934', [-2.42, 0.4, z]);
  k.cyl(0.1, 0.06, 0.04, '#4f7f92', [-2.5, 0.858, -0.4]);
  put(k, 'keys', [-2.5, 0.865, -0.4], 0.8, 0.9);
  put(k, 'envelope', [-2.5, 0.838, -0.72], PI / 2 - 0.2);
  put(k, 'envelope', [-2.49, 0.85, -0.7], PI / 2 + 0.3);
  k.frame(-2.68, 1.6, -0.6, 0.5, 0.62, o.seed + 1, PI / 2);
  k.frame(-0.98, 1.62, -2.075, 0.3, 0.38, o.seed + 2);
  k.frame(1.0, 1.72, -2.075, 0.32, 0.26, o.seed + 4);
  radiator(k, 2.58, -0.4, 0.85, PI / 2);
  doormat(k, 1.62, -1.72);
  lightSwitch(k, -1.0, -2.1, 1.18);
  lightSwitch(k, 1.01, -2.1, 1.2);
  const L = k.glows(new THREE.MeshBasicMaterial({ color: '#ffe6bd' }), 1.35, 0.85);
  k.mesh(blob(0.19, 0.07, 0.19, 2.3, 10), L, [0, 2.72, -0.3]).castShadow = false;
  k.light([0, 2.35, -0.3], '#ffd2a0', 5, 6);

  return k.done({
    view: 'houses',
    seats: [seat(-0.3, -1.84, 0.05, 0.48), seat(0.28, -1.84, -0.1, 0.48), seat(-0.35, 0.15, 0.3, 0.1)],
    amb: 'room',
    cam: { pos: [0, 1.68, 4.3], look: [0, 1.02, -0.3], fov: 34 },
    marks: [
      mark(0, 0), mark(0.92, -0.22, -0.22), mark(-0.92, -0.22, 0.22), mark(1.72, -0.5, -0.4), mark(-1.72, -0.5, 0.4)
    ],
    spots: {
      table: { x: -2.5, z: -0.62, y: 0.838, r: 0.32, yaw: PI / 2 },
      counter: { x: 0.15, z: -1.88, y: 0.476, r: 0.5 },
      bed: { x: 0.15, z: -1.88, y: 0.476, r: 0.5 },
      left: { x: -1.6, z: -0.5, r: 1 },
      right: { x: 1.95, z: 0.1, r: 0.9 },
      floor: { x: 0.75, z: 0.75, r: 1 },
      back: { x: 0.95, z: -1.55, r: 0.6 },
      wall: { x: 0.98, z: 0, y: 2.0 }
    }
  });
}

/** The corridor at work: an elevator, a meeting room, a water cooler, and somewhere to wait. */
/** The sign that's been on the elevator for nine days, and a calendar that shows what day it is today. */
function outOfOrder(k: Kit) {
  print(k, 'outoforder', 0.62, 0.5, [-1.72, 1.52, -2.045], (g, W, H) => {
    g.fillStyle = '#fdf6cf';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#b5332a';
    g.lineWidth = W * 0.022;
    g.strokeRect(W * 0.03, H * 0.04, W * 0.94, H * 0.92);
    g.textAlign = 'center';
    g.fillStyle = '#b5332a';
    g.font = `800 ${H * 0.27}px Atkinson, sans-serif`;
    g.fillText('OUT OF', W / 2, H * 0.32);
    g.fillText('ORDER', W / 2, H * 0.58);
    g.fillStyle = '#3a3d42';
    g.font = `600 ${H * 0.078}px Atkinson, sans-serif`;
    g.fillText('Sorry for any inconvenience!', W / 2, H * 0.72);
    g.fillStyle = '#2f5b8c';
    g.font = `700 ${H * 0.13}px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif`;
    g.fillText('March 4', W / 2, H * 0.88);
  });
  for (const x of [-1.98, -1.46]) k.box(0.1, 0.035, 0.002, '#cfc7a4', [x, 1.765, -2.042], [0, 0, x < -1.7 ? 0.5 : -0.5]);

  k.box(0.23, 0.27, 0.014, '#7a3a34', [-0.76, 2.0, -2.09], [0, 0, 0], 1);
  print(k, 'march13', 0.2, 0.24, [-0.76, 2.0, -2.081], (g, W, H) => {
    g.fillStyle = '#fbfaf5';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#b5332a';
    g.fillRect(0, 0, W, H * 0.24);
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = `800 ${H * 0.16}px Atkinson, sans-serif`;
    g.fillText('MARCH', W / 2, H * 0.18);
    g.fillStyle = '#24262c';
    g.font = `800 ${H * 0.5}px Atkinson, sans-serif`;
    g.fillText('13', W / 2, H * 0.7);
    g.font = `700 ${H * 0.13}px Atkinson, sans-serif`;
    g.fillText('Friday', W / 2, H * 0.9);
  });
}

function workHall(k: Kit, o: SetOpt) {
  k.room(5.8, 4.2, 2.8, '#b9c4c2', k.tex(k.tiles('#7d8a8c', '#768385', 6), 2, 1.6, 0.9), {
    holes: [
      [-1.72, 0, 1.05, 2.12, '#9aa3a7', { look: 'sliding', behind: 'work' }],
      [1.72, 0, 0.92, 2.12, '#c7a77c', { behind: 'work' }]
    ]
  });

  k.doors.reverse();
  const s = k.metal('#aeb6ba', 0.35);
  for (const q of [-1, 1]) k.box(0.07, 2.2, 0.03, s, [-1.72 + q * 0.6, 1.1, -2.08]);
  k.box(1.27, 0.09, 0.03, s, [-1.72, 2.2, -2.08]);
  k.box(0.3, 0.12, 0.02, '#1c1e22', [-1.72, 2.4, -2.085], [0, 0, 0], 1);

  const broken = o.prop === 'outoforder';
  if (broken) outOfOrder(k);
  else print(
    k, 'lift', 0.22, 0.08, [-1.72, 2.4, -2.072], (g, W, H) => {
      g.fillStyle = '#1c1e22';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffb46a';
      g.font = '700 20px AtkinsonMono, monospace';
      g.textAlign = 'center';
      g.fillText('3 ▲', W / 2, 19);
    }, { lit: 1.3 }
  );

  k.box(0.09, 0.2, 0.014, s, [-0.94, 1.14, -2.09], [0, 0, 0], 1);
  for (const y of [1.18, 1.1])
    k.cyl(0.018, 0.018, 0.01, k.emit(y > 1.15 ? '#ffe2a8' : '#cfd6d8', 0.95), [-0.94, y, -2.08], [PI / 2, 0, 0], 14);
  k.sign('MEETING ROOM 2', 1.72, 2.4, -2.07, 0.86, 0.15, '#39505c', '#eef2ee');
  noticeBoard(k, 0.3, 1.62, -2.1, 0.92, 0.62, o.seed + 2);

  // Water cooler
  k.box(0.32, 0.98, 0.32, '#dfe1dc', [-0.42, 0.5, -1.86], [0, 0, 0], 1);

  k.cyl(
    0.125,
    0.125,
    0.32,
    new THREE.MeshPhysicalMaterial({ color: '#8fc6dc', transparent: true, opacity: 0.6, roughness: 0.08 }),
    [-0.42, 1.17, -1.86]
  );

  k.cyl(0.05, 0.05, 0.05, '#4f7f92', [-0.42, 1.01, -1.86]);
  for (const q of [-1, 1]) k.box(0.03, 0.05, 0.05, q < 0 ? '#c9483a' : '#4f7f92', [-0.42 + q * 0.07, 0.83, -1.69]);
  k.box(0.2, 0.015, 0.09, '#3a3d42', [-0.42, 0.66, -1.68]);
  for (const x of [0.24, 0.84]) k.put('f_chair_A', x, -1.75, 0, 0.98, 0, { blue: '#5f7f92', wood: '#4a4d52' });
  k.plant(-2.55, -1.65, 1.25);
  k.plant(2.62, -1.6, 1.05);
  trashBin(k, 1.12, -1.92, '#7d8a8c', 0.4);
  put(k, 'clock', [-0.42, 1.78, -2.08], 0, 0.8);
  k.box(0.34, 0.17, 0.05, '#2f6a48', [2.62, 2.42, -2.06], [0, 0, 0], 1);

  print(
    k, 'exit', 0.3, 0.13, [2.62, 2.42, -2.033], (g, W, H) => {
      g.fillStyle = '#2f8a58';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#f4fff6';
      g.font = '800 28px Atkinson';
      g.textAlign = 'center';
      g.fillText('EXIT', W / 2, 30);
    }, { lit: 1.1 }
  );

  lightSwitch(k, 1.04, -2.1);
  k.tube(0, 2.74, -0.5, 1.5);

  return k.done({
    own: broken ? ['elevator'] : undefined,
    seats: [seat(0.84, -1.62, -0.1, 0.42), seat(0.24, -1.62, 0.1, 0.42), seat(-0.35, 0.15, 0.3, 0.1)],
    amb: 'office',
    cam: { pos: [0, 1.68, 4.3], look: [0, 1.02, -0.3], fov: 34 },
    marks: [
      mark(0, 0), mark(0.92, -0.22, -0.22), mark(-0.92, -0.22, 0.22), mark(1.78, -0.4, -0.4), mark(-1.78, -0.4, 0.4)
    ],
    spots: {
      table: { x: 0.24, z: -1.7, y: 0.43, r: 0.25 },
      counter: { x: 0.24, z: -1.7, y: 0.43, r: 0.25 },
      bed: { x: 0.84, z: -1.7, y: 0.43, r: 0.25 },
      left: { x: -1.75, z: -0.3, r: 1 },
      right: { x: 1.95, z: 0.1, r: 0.9 },
      floor: { x: 0.75, z: 0.75, r: 1 },
      back: { x: -0.95, z: -1.5, r: 0.7 },
      wall: { x: 1.02, z: 0, y: 1.95 }
    }
  });
}
