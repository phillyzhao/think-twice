import * as THREE from 'three';
import { rng } from '../core/dom';
import { timeNow } from './clock';
import { cloth, Kit, V3 } from './kit';
import { blob } from './puppet';
import {
  CREAM, INK, MUSTARD, PAPER, PI, RED, STEEL, TEAL, WOOD, bottle, clear, curl, flame, lathe, many, mug, picture,
  plateOf, ringOf, rod, sheet, shiny, slab, tube, v2
} from './shapes';
import type { Live, Thing } from './things';

/** A fork, lying along z with its teeth at the back. The bottom of the handle is at the zero point. */
function fork(k: Kit) {
  const steel = k.metal(STEEL, 0.25);
  k.box(0.011, 0.003, 0.12, steel, [0, 0, -0.06], [0, 0, 0], 1);
  k.box(0.022, 0.003, 0.03, steel, [0, 0, -0.132], [0, 0, 0], 1);
  for (let i = 0; i < 4; i++) k.box(0.003, 0.003, 0.034, steel, [-0.0095 + i * 0.0064, 0, -0.162]);
}

/** Builds something in a group of its own, so it can be tilted as a whole. */
function part(k: Kit, p: V3, r: V3, build: () => void) {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  build();
  k.g = old;
  k.add(g, p, r);
  return g;
}

/** A glass of red wine. `level` is how high the wine stands, in meters. */
function wineGlass(k: Kit, x: number, z: number, level = 0.136) {
  const glass = clear('#e6f0f2', 0.17), red = shiny('#6d1024', 0.15);
  const profile: [number, number][] = [
    [0, 0.003], [0.036, 0], [0.036, 0.004], [0.005, 0.012], [0.0045, 0.09], [0.02, 0.105], [0.038, 0.14], [0.035, 0.185]
  ];
  lathe(k, profile, glass, [x, 0, z]);
  // a little wider than the glass, or the shine on it washes out the red
  const wide = level > 0.14 ? 0.0374 : 0.0372;
  const wine: [number, number][] = [[0, 0.1035], [0.021, 0.1045], [0.0385, 0.139], [wide, level], [0, level]];
  lathe(k, wine, red, [x, 0, z]);
}

/** Food, drink, and the small things on a table that say a lot. */
export const TABLE: Record<string, Thing> = {
  // food and drink
  cake: {
    size: [0.34, 0.3, 0.34],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    tray: true,
    make(k) {
      lathe(
        k,
        [[0, 0], [0.09, 0], [0.095, 0.01], [0.03, 0.03], [0.03, 0.05], [0.165, 0.062], [0.17, 0.07], [0, 0.07]],
        shiny('#e6eef0', 0.25)
      );

      const ice = cloth('#f6eef0', 0.7, 0.03), pink = cloth('#e78fa0', 0.6, 0.04);
      k.cyl(0.138, 0.138, 0.1, ice, [0, 0.122, 0], [0, 0, 0], 40);
      k.mesh(blob(0.142, 0.014, 0.142, 2.2, 14), pink, [0, 0.172, 0]);

      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * PI * 2, h = 0.018 + ((i * 7) % 5) * 0.007;
        k.mesh(blob(0.017, h, 0.012, 2.4, 6), pink, [Math.sin(a) * 0.139, 0.168 - h, Math.cos(a) * 0.139], [0, a, 0]);
        k.ball(0.014, 0.013, 0.014, ice, [Math.sin(a) * 0.14, 0.08, Math.cos(a) * 0.14]);
      }

      const f: Live[] = [];

      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2, x = Math.sin(a) * 0.085, z = Math.cos(a) * 0.085;
        k.cyl(0.0052, 0.0052, 0.062, ['#6fb3c4', MUSTARD, '#e6e0f0'][i % 3], [x, 0.212, z], [0, 0, 0], 8);
        f.push(flame(k, [x, 0.243, z], 0.72));
      }

      return many(...f);
    },
  },
  /** Somebody baked it. It leans a little, and there are no candles. */
  homecake: {
    size: [0.34, 0.24, 0.34],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    tray: true,
    make(k) {
      plateOf(k, [0, 0, 0], 0.165);
      const cake = cloth('#c98f52', 0.9, 0.1), ice = cloth('#f2e6d2', 0.75, 0.04), jam = cloth('#b8433f', 0.5, 0.05);
      const tilt = (y: number) => 0.09 * y;
      for (const [y, h, w, m] of [
        [0.047, 0.058, 0.122, cake], [0.082, 0.014, 0.125, jam], [0.118, 0.058, 0.12, cake]
      ] as [number, number, number, THREE.Material][]) k.cyl(w, w, h, m, [tilt(y), y, 0], [0, 0, -0.05], 36);
      const uneven = (q: THREE.Vector3, d: THREE.Vector3) => { q.y += 0.005 * Math.sin(d.x * 9) * Math.cos(d.z * 7); };
      k.mesh(blob(0.128, 0.018, 0.128, 2.4, 18, uneven), ice, [0.016, 0.156, 0], [0, 0, -0.1]);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * PI * 2, long = 0.016 + ((i * 7) % 5) * 0.009;
        const drip: V3 = [0.016 + Math.sin(a) * 0.121, 0.15 - long - Math.sin(a) * 0.012, Math.cos(a) * 0.121];
        k.mesh(blob(0.018, long, 0.012, 2.4, 6), ice, drip, [0, a, 0]);
      }
    },
  },
  octopuscake: {
    size: [0.46, 0.24, 0.42],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    tray: true,
    make(k) {
      k.box(0.46, 0.015, 0.42, '#e9e3d6', [0, 0.008, 0], [0, 0, 0], 1);
      const m = cloth('#8a6fc0', 0.65, 0.05), l = cloth('#c9b3ea', 0.65, 0.04);
      k.mesh(blob(0.115, 0.105, 0.11, 2.3, 14), m, [0, 0.105, -0.02]);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2 + 0.2;
        for (let j = 0; j < 5; j++)
          k.ball(0.034 - j * 0.004, 0.026 - j * 0.003, 0.034 - j * 0.004, m, [
            Math.sin(a + j * 0.12) * (0.1 + j * 0.03), 0.034 - j * 0.002,
            Math.cos(a + j * 0.12) * (0.095 + j * 0.026) - 0.01
          ]);
        k.ball(0.009, 0.006, 0.009, l, [Math.sin(a + 0.24) * 0.17, 0.055, Math.cos(a + 0.24) * 0.155]);
      }

      for (const s of [-1, 1]) {
        k.ball(0.026, 0.028, 0.014, '#ffffff', [s * 0.038, 0.125, 0.082]);
        k.ball(0.012, 0.014, 0.008, INK, [s * 0.036, 0.122, 0.096]);
      }
      ringOf(k, 0.022, 0.0045, '#5a3f8a', [0, 0.082, 0.092], [0.2, 0, PI], PI);
    },
  },
  sparkler: {
    size: [0.18, 0.34, 0.18],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    tray: true,
    make(k) {
      // A slice of chocolate cake that everybody in the restaurant gets to look at
      plateOf(k, [0, 0, 0], 0.1);

      slab(
        k, s => {
          s.moveTo(0, 0);
          s.lineTo(0.11, 0.032);
          s.lineTo(0.11, -0.032);
        }, 0.065, '#5a3322', [-0.05, 0.015, 0], [-PI / 2, 0, 0], 0.002
      );

      k.box(0.1, 0.006, 0.05, CREAM, [0.006, 0.048, 0]);
      rod(k, [0.01, 0.07, 0], [0.012, 0.26, 0], 0.0022, STEEL, 6);
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd68a').multiplyScalar(1.6) });
      const s: THREE.Mesh[] = [];
      const g = new THREE.Group();
      g.position.set(0.012, 0.265, 0);
      g.userData.live = true;
      k.g.add(g);
      const old = k.g;
      k.g = g;

      for (let i = 0; i < 16; i++) {
        const a = i * 2.4;
        const b = Math.acos(1 - (2 * (i + 0.5)) / 16);
        const o = rod(
          k, [0, 0, 0], [Math.sin(b) * Math.cos(a) * 0.06, Math.cos(b) * 0.06, Math.sin(b) * Math.sin(a) * 0.06],
          0.0012, m, 4
        );
        o.castShadow = false;
        s.push(o);
      }

      k.g = old;
      return (_, t) => {
        g.rotation.set(t * 5, t * 7, 0);
        s.forEach((o, i) => { o.visible = Math.sin(t * 31 + i * 5) > -0.3; });
      };
    },
  },
  plate: {
    size: [0.28, 0.08, 0.28],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      plateOf(k, [0, 0, 0], 0.138);
      const r = rng(5);
      k.mesh(blob(0.045, 0.02, 0.032, 2.3, 8), '#b0713c', [-0.03, 0.032, 0.022], [0, 0.5, 0.1]);
      k.mesh(blob(0.036, 0.024, 0.032, 2.1, 9), '#f2e2b0', [0.042, 0.03, 0.01]);
      for (let i = 0; i < 20; i++)
        k.ball(0.007, 0.007, 0.007, '#7fa34a', [
          -0.005 + (r() - 0.5) * 0.06, 0.018 + r() * 0.008, -0.048 + (r() - 0.5) * 0.036
        ]);
      k.box(0.012, 0.004, 0.17, k.metal(STEEL, 0.25), [0.175, 0.004, 0]);
    },
  },
  dish: {
    size: [0.42, 0.13, 0.28],
    kind: 'solid',
    at: 'counter',
    hold: 'two',
    make(k) {
      // The lasagna pan, with foil peeled back at one corner
      const g = shiny('#6f8f9a', 0.3);
      k.box(0.36, 0.012, 0.24, g, [0, 0.008, 0]);

      for (const s of [-1, 1]) {
        k.box(0.38, 0.075, 0.012, g, [0, 0.042, s * 0.122], [s * 0.1, 0, 0]);
        k.box(0.012, 0.075, 0.25, g, [s * 0.186, 0.042, 0], [0, 0, s * -0.1]);
        k.box(0.04, 0.014, 0.12, g, [s * 0.206, 0.076, 0], [0, 0, 0], 1);
      }

      k.box(0.35, 0.05, 0.225, '#b5542f', [0, 0.036, 0], [0, 0, 0], 1);

      for (let i = 0; i < 9; i++)
        k.mesh(
          blob(0.032, 0.007, 0.022, 2.2, 6),
          i % 2 ? '#e9c86f' : '#d99a4a',
          [-0.13 + (i % 5) * 0.066, 0.063, -0.06 + Math.floor(i / 5) * 0.1],
          [0, i, 0]
        );

      const f = sheet(
        k,
        0.25,
        0.27,
        new THREE.MeshStandardMaterial({ color: '#cfd4d6', metalness: 0.85, roughness: 0.34 }),
        [0.075, 0.082, 0]
      );
      curl(f, (x, y) => 0.006 * Math.sin(x * 60 + y * 30) + Math.max(0, -x - 0.04) * 0.75);
    },
  },
  /** A big tray of little sandwiches, still under plastic. Nobody has touched it. */
  sandwiches: {
    size: [0.62, 0.12, 0.4],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      k.mesh(blob(0.31, 0.012, 0.2, 5, 14), shiny('#2f3338', 0.3), [0, 0.012, 0]);
      const bread = cloth('#f0dcb4', 0.9, 0.06), crust = cloth('#c08a4c', 0.85, 0.08);
      const inside = ['#7fb552', '#e78f7f', '#f0c65a'];
      const triangle = (s: THREE.Shape, q: number) => {
        s.moveTo(-0.036 * q, -0.026 * q);
        s.lineTo(0.036 * q, -0.026 * q);
        s.lineTo(0, 0.04 * q);
      };
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 7; i++) {
          const g = new THREE.Group(), old = k.g;
          k.g = g;
          slab(k, s => triangle(s, 1), 0.012, bread, [0, 0, 0], [0, 0, 0], 0.001);
          slab(k, s => triangle(s, 1.06), 0.007, inside[(row + i) % 3], [0, 0, 0.013], [0, 0, 0], 0.001);
          slab(k, s => triangle(s, 1), 0.012, bread, [0, 0, 0.022], [0, 0, 0], 0.001);
          k.box(0.074, 0.004, 0.036, crust, [0, -0.028, 0.017]);
          k.g = old;
          k.add(g, [-0.235 + i * 0.076, 0.053, -0.13 + row * 0.085], [-0.25, 0.12 * (row % 2 ? 1 : -1), 0]);
        }
      const wrap = new THREE.MeshPhysicalMaterial({
        color: '#f4fbff', transparent: true, opacity: 0.2, roughness: 0.05, clearcoat: 1
      });
      k.mesh(blob(0.3, 0.052, 0.19, 5, 24, (q, d) => {
        q.y += 0.004 * Math.sin(d.x * 14 + d.z * 5) + 0.003 * Math.sin(d.z * 21);
      }), wrap, [0, 0.058, 0]).castShadow = false;
    },
  },
  pizza: {
    size: [0.44, 0.42, 0.44],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    tray: true,
    make(k) {
      const c = '#d9c7a4';
      k.box(0.42, 0.035, 0.42, c, [0, 0.018, 0]);
      k.box(0.4, 0.004, 0.4, '#efe4cb', [0, 0.037, 0]);
      k.box(0.42, 0.4, 0.012, c, [0, 0.225, -0.25], [-0.26, 0, 0]);
      k.sign('PIZZA', 0, 0.225, -0.262, 0.26, 0.11, RED, CREAM, false, PI).castShadow = false;
      k.cyl(0.178, 0.172, 0.014, '#d08a3f', [0, 0.046, 0], [0, 0, 0], 34);
      k.cyl(0.158, 0.158, 0.006, '#f0c25a', [0, 0.055, 0], [0, 0, 0], 34);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4, r = 0.035 + (i % 4) * 0.034;
        k.cyl(0.019, 0.019, 0.005, '#b23f2c', [Math.sin(a) * r, 0.06, Math.cos(a) * r], [0, 0, 0], 14);
      }
      for (let i = 0; i < 4; i++) k.box(0.33, 0.002, 0.003, '#9a5f2c', [0, 0.0592, 0], [0, (i * PI) / 4, 0]);
    },
  },
  bottles: {
    size: [0.34, 0.3, 0.24],
    kind: 'solid',
    at: 'table',
    hold: 'hang',
    make(k) {
      const g = clear('#5f7a3a', 0.72), b = clear('#7a4522', 0.8);
      bottle(k, b, [-0.1, 0, 0.02], 0.24, '#d9b25a');
      bottle(k, b, [-0.02, 0, -0.05], 0.24, '#d9b25a');
      bottle(k, g, [0.07, 0, 0.0], 0.3, CREAM, 0.037);
      const g2 = new THREE.Group(), old = k.g;
      k.g = g2;
      bottle(k, g, [0, 0, 0], 0.24, '#c9574a');
      k.g = old;
      k.add(g2, [-0.02, 0.034, 0.11], [0, 0.25, -PI / 2]);
    },
  },
  beer: {
    size: [0.075, 0.25, 0.075],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.1, 0], out: 0.036 },
    make(k) {
      bottle(k, clear('#7a4522', 0.82), [0, 0, 0], 0.25, '#d9b25a', 0.036);
      k.cyl(0.0375, 0.0375, 0.016, RED, [0, 0.083, 0], [0, 0, 0], 22);
    },
  },
  wine: {
    size: [0.36, 0.34, 0.18],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.115, 0], out: 0.028 },
    make(k, o) {
      // on a table it's a bottle with two glasses, in a hand it's a glass
      const held = o.place === 'hand';
      if (!held) bottle(k, clear('#33402a', 0.9), [-0.11, 0, -0.02], 0.33, CREAM, 0.04);
      if (held) return wineGlass(k, 0, 0, 0.164);
      for (const [x, z] of [[0.02, 0.03], [0.13, -0.02]]) wineGlass(k, x, z);
    },
  },
  /** Just the one, and it's full. */
  wineglass: {
    size: [0.08, 0.19, 0.08],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.115, 0], out: 0.028 },
    make(k) { wineGlass(k, 0, 0, 0.168); },
  },
  /** One in each hand. On a table they stand next to each other. */
  twobeers: {
    size: [0.2, 0.25, 0.075],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    pair: true,
    grip: { p: [0, 0.1, 0], out: 0.036 },
    make(k, o) {
      const held = o.place === 'hand';
      const beer = () => {
        bottle(k, clear('#7a4522', 0.82), [0, 0, 0], 0.25, '#d9b25a', 0.036);
        k.cyl(0.0375, 0.0375, 0.016, RED, [0, 0.083, 0], [0, 0, 0], 22);
      };
      part(k, [held ? 0 : -0.06, 0, 0], [0, 0, 0], beer);
      const second = part(k, [held ? 0 : 0.06, 0, held ? 0 : 0.02], [0, 0, 0], beer);
      second.name = 'left hand';
      second.userData.live = held;
    },
  },
  coffee: {
    size: [0.12, 0.1, 0.1],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.05, 0], out: 0.043 },
    make(k, o) {
      if (o.says !== 'dog') return void mug(k, o.color || ['#d0694b', '#efece2', '#4d7f88', '#dba63c'][o.seed % 4]);

      // somebody's own mug, with a photo of their dog on it
      mug(k, '#efece2');
      const dog = picture('mugdog', 160, 140, (x, w, h) => {
        x.fillStyle = '#9cc4d4';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#7fa35a';
        x.fillRect(0, h * 0.74, w, h);
        const spot = (c: string, a: number, b: number, q: number, z: number, turn = 0) => {
          x.fillStyle = c;
          x.beginPath();
          x.ellipse(a, b, q, z, turn, 0, 7);
          x.fill();
        };
        spot('#c98a4a', 80, 122, 44, 40);
        spot('#c98a4a', 80, 66, 36, 34);
        spot('#8a5526', 44, 64, 13, 27, 0.35);
        spot('#8a5526', 116, 64, 13, 27, -0.35);
        spot('#f4e4c8', 80, 82, 19, 16);
        spot('#2b211a', 80, 74, 8, 6);
        spot('#2b211a', 66, 58, 5, 6);
        spot('#2b211a', 94, 58, 5, 6);
        spot('#d9606a', 80, 95, 6, 9);
      });
      const around = new THREE.CylinderGeometry(0.0436, 0.0428, 0.052, 18, 1, true, -0.75, 1.5);
      k.mesh(around, dog, [0, 0.05, 0]);
    },
  },
  dishes: {
    size: [0.56, 0.36, 0.42],
    kind: 'solid',
    at: 'counter',
    hold: 'two',
    make(k) {
      let y = 0;
      for (let i = 0; i < 6; i++) {
        plateOf(
          k, [-0.12 + (i % 3) * 0.008, y, (i % 2) * 0.01], 0.13 - (i > 3 ? 0.025 : 0), i % 3 ? '#e9e4d8' : '#a9c0c2'
        );
        y += 0.022;
      }
      lathe(k, [[0, 0], [0.04, 0], [0.085, 0.05], [0.08, 0.052], [0.036, 0.008], [0, 0.008]], shiny('#dba63c', 0.35), [
        -0.12, y, 0
      ]);
      mug(k, '#d0694b', [0.09, 0, 0.09]);
      mug(k, '#4d7f88', [0.2, 0, 0.0]);
      const p = k.metal('#5c6166', 0.45);
      k.cyl(0.11, 0.1, 0.075, p, [0.13, 0.04, -0.12], [0, 0, 0], 28);
      k.box(0.2, 0.018, 0.028, INK, [0.31, 0.065, -0.17], [0, 0.3, 0], 1);
      for (let i = 0; i < 3; i++)
        rod(k, [-0.1 + i * 0.02, y + 0.02, 0], [-0.03 + i * 0.03, y + 0.15, -0.03 - i * 0.02], 0.004, STEEL, 6);
      for (const [x, z] of [[-0.22, 0.1], [0.04, 0.02]])
        k.mesh(blob(0.018, 0.004, 0.014, 2, 5), '#a5502f', [x, 0.008, z]);
    },
  },
  /** All over the counter: a bag that tipped over, a white trail out of it, and a spoon. */
  sugar: {
    size: [0.86, 0.13, 0.32],
    kind: 'solid',
    at: 'counter',
    hold: 'two',
    make(k) {
      const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, emissive: '#5a5a58' }), r = rng(19);
      const heap = (x: number, z: number, w: number, h: number, d: number, n: number) =>
        k.mesh(blob(w, h, d, 2.1, 20, (q, e) => {
          const a = Math.atan2(e.z, e.x), rough = 1 + 0.16 * Math.sin(a * 3 + n) + 0.09 * Math.sin(a * 7 + n * 2);
          q.x *= rough;
          q.z *= rough;
          q.y = Math.max(q.y, 0);
        }), white, [x, 0, z]);
      heap(0.04, 0.02, 0.31, 0.03, 0.12, 1);
      heap(-0.1, 0.0, 0.15, 0.078, 0.09, 4);
      heap(0.31, 0.05, 0.13, 0.02, 0.07, 7);
      for (let i = 0; i < 90; i++) {
        const far = 0.1 + Math.sqrt(r()) * 0.36, a = r() * PI * 2, size = 0.0025 + r() * 0.006;
        k.mesh(blob(size, size * 0.5, size, 2, 3), white, [Math.cos(a) * far + 0.03, 0.001, Math.sin(a) * far * 0.42 + 0.01]);
      }

      // the bag, on its side, with its open end toward the heap
      const front = picture('sugarbag', 240, 320, (x, w, h) => {
        x.fillStyle = '#fdfaf2';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#d2436a';
        x.fillRect(0, 62, w, 108);
        x.fillStyle = '#ffffff';
        x.font = '800 62px Atkinson, sans-serif';
        x.textAlign = 'center';
        x.fillText('SUGAR', w / 2, 138);
        x.fillStyle = '#d2436a';
        x.font = '700 30px Atkinson, sans-serif';
        x.fillText('4 lb', w / 2, 230);
      });
      part(k, [-0.285, 0.056, 0.0], [0, 0.16, 0], () => {
        part(k, [0, 0, 0], [0, 0, -PI / 2 + 0.05], () => {
          k.mesh(blob(0.062, 0.115, 0.05, 6, 10), '#fbf7ee', [0, 0, 0]);
          k.mesh(new THREE.PlaneGeometry(0.108, 0.19), front, [0, -0.01, 0.0512]);
          k.cyl(0.036, 0.05, 0.03, '#f1ebdc', [0, 0.118, 0], [0, 0, 0], 12);
          k.cyl(0.031, 0.031, 0.032, white, [0, 0.119, 0], [0, 0, 0], 12);
        });
      });

      part(k, [0.2, 0.014, 0.075], [0, 0.5, 0], () => {
        const steel = k.metal(STEEL, 0.22);
        k.box(0.1, 0.004, 0.009, steel, [0.06, 0.004, 0], [0, 0, 0.05], 1);
        k.mesh(blob(0.024, 0.006, 0.016, 2.1, 8), steel, [-0.008, 0.002, 0]);
      });
    },
  },
  bowl: {
    size: [0.23, 0.16, 0.22],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      // plain pasta, nothing on it
      lathe(
        k,
        [[0, 0], [0.048, 0], [0.052, 0.008], [0.1, 0.062], [0.104, 0.068], [0.097, 0.067], [0.05, 0.016], [0, 0.014]],
        shiny('#4d7f88', 0.35), [0, 0, 0], [0, 0, 0], 34
      );
      const pasta = cloth('#ecd18c', 0.6, 0.03), shadow = cloth('#c9a558', 0.7, 0.03);
      k.mesh(blob(0.086, 0.03, 0.086, 2.2, 12), shadow, [0, 0.055, 0]);
      const r = rng(12);
      for (let i = 0; i < 26; i++) {
        const a = r() * PI * 2, far = 0.02 + r() * 0.042, wide = 0.016 + r() * 0.018;
        const high = 0.092 - far * 0.32 + r() * 0.006;
        const loop: V3[] = Array.from({ length: 6 }, (_, j) => {
          const b = a + (j / 6) * PI * 1.7;
          return [Math.cos(a) * far + Math.cos(b) * wide, high - 0.004 * (j % 2), Math.sin(a) * far + Math.sin(b) * wide];
        });
        tube(k, loop, 0.0042, pasta, false, 14);
      }
      part(k, [0.125, 0.17, 0.05], [-1.07, 0.863, 0], () => fork(k));
    },
  },
  salad: {
    size: [0.32, 0.17, 0.32],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      lathe(
        k,
        [[0, 0], [0.07, 0], [0.076, 0.01], [0.135, 0.07], [0.15, 0.1], [0.142, 0.102], [0.126, 0.074], [0, 0.03]],
        shiny('#efe6d4', 0.35), [0, 0, 0], [0, 0, 0], 34
      );
      const r = rng(31), green = ['#5f9a3e', '#7fb552', '#4a8236', '#9cc46a'];
      for (let i = 0; i < 44; i++) {
        const a = i * 2.4, far = 0.021 * Math.sqrt(i), size = 0.026 + r() * 0.016;
        const leaf = blob(size, 0.0045, size * 0.72, 2, 8, (q, d) => {
          q.y += 0.013 * Math.sin(d.x * 5 + i) * Math.cos(d.z * 4);
        });
        k.mesh(leaf, green[i % 4], [Math.cos(a) * far, 0.128 - far * 0.32 + r() * 0.012, Math.sin(a) * far], [
          (r() - 0.5) * 1.3, r() * 6, (r() - 0.5) * 1.3
        ]);
      }
      for (let i = 0; i < 7; i++) {
        const a = i * 2.1 + 0.4, far = 0.03 + (i % 3) * 0.032;
        k.ball(0.017, 0.017, 0.017, shiny('#d2362b', 0.3), [Math.cos(a) * far, 0.14 - far * 0.25, Math.sin(a) * far]);
      }
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + 1.2;
        k.cyl(0.021, 0.021, 0.004, '#cfe3a8', [Math.cos(a) * 0.075, 0.139, Math.sin(a) * 0.075], [0.4, 0, a], 18);
      }
    },
  },
  /** There was bread in it. */
  breadbasket: {
    size: [0.36, 0.12, 0.26],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k, o) {
      const weave = picture('breadweave', 64, 64, (x, w, h) => {
        x.fillStyle = '#a9743c';
        x.fillRect(0, 0, w, h);
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 4; i++) {
            x.fillStyle = (i + j) % 2 ? '#cf9c5d' : '#8f5f30';
            x.fillRect(i * 16 + 1, j * 16 + 2, 14, 12);
          }
      }) as THREE.MeshStandardMaterial;
      weave.map = weave.map!.clone();
      weave.map.wrapS = weave.map.wrapT = THREE.RepeatWrapping;
      weave.map.repeat.set(10, 1.4);
      weave.side = THREE.DoubleSide;
      const side: [number, number][] = [
        [0, 0.004], [0.105, 0.004], [0.12, 0.016], [0.146, 0.082], [0.139, 0.082], [0.114, 0.02]
      ];
      lathe(k, side, weave, [0, 0, 0], [0, 0, 0], 34).scale.set(1.2, 1, 0.86);
      ringOf(k, 0.143, 0.0085, '#8f5f30', [0, 0.083, 0], [PI / 2, 0, 0]).scale.set(1.2, 0.86, 1);

      // a red and white napkin, its corners over the edge, and what's left on it
      const check = picture('napkin', 128, 128, (x, w, h) => {
        x.fillStyle = '#fbf6ea';
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(194,63,52,.62)';
        for (let i = 0; i < 4; i++) {
          x.fillRect(i * 32, 0, 14, h);
          x.fillRect(0, i * 32, w, 14);
        }
      });
      const cover = k.mesh(new THREE.PlaneGeometry(0.33, 0.25, 22, 18), check, [0, 0.018, 0], [-PI / 2, 0, 0.42]);
      check.side = THREE.DoubleSide;
      curl(cover, (x, y) => {
        const far = Math.hypot(x / 1.12, y / 0.84) / 0.142;
        const up = far < 1 ? 0.082 * far ** 3 : 0.082 - (far - 1) * 0.16;
        return up + 0.004 * Math.sin(x * 60) * Math.cos(y * 52);
      });
      if (o.says === 'bread') {
        // four pieces are still in it
        const crust = cloth('#c98a45', 0.7, 0.1), top = cloth('#e3b271', 0.7, 0.1);
        const pieces = [[-0.07, 0.02, 0.3, 0], [0.055, 0.035, -0.4, 0], [0, -0.045, 1.2, 0], [0.01, 0.01, 0.8, 0.045]];
        for (const [x, z, ry, up] of pieces) {
          k.mesh(blob(0.062, 0.034, 0.042, 2.3, 12), crust, [x, 0.075 + up, z], [0, ry, 0]);
          k.mesh(blob(0.044, 0.012, 0.024, 2.2, 8), top, [x, 0.1 + up, z], [0, ry, 0]);
        }
        return;
      }
      const r = rng(6);
      for (let i = 0; i < 26; i++) {
        const a = r() * 7, far = Math.sqrt(r()) * 0.075, size = 0.0025 + r() * 0.0055;
        k.mesh(blob(size, size * 0.7, size, 2.2, 4), i % 3 ? '#c98d45' : '#e6c58c', [
          Math.cos(a) * far * 1.15, 0.031 + far * 0.1, Math.sin(a) * far * 0.8
        ]);
      }
    },
  },
  can: {
    size: [0.085, 0.13, 0.085],
    kind: 'solid',
    at: 'counter',
    hold: 'one',
    grip: { p: [0, 0.056, 0], out: 0.043 },
    make(k) {
      const tin = k.metal('#c9cdd0', 0.28);
      k.cyl(0.0405, 0.0405, 0.126, tin, [0, 0.063, 0], [0, 0, 0], 30);
      for (const y of [0.004, 0.122]) ringOf(k, 0.041, 0.0028, tin, [0, y, 0], [PI / 2, 0, 0]);
      const label = picture('beans', 512, 190, (x, w, h) => {
        x.fillStyle = '#c23f34';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#f4e3b4';
        x.fillRect(0, 12, w, 9);
        x.fillRect(0, h - 21, w, 9);
        x.textAlign = 'center';
        // twice, so there's a front whichever way somebody holds it
        for (const at of [w * 0.25, w * 0.75]) {
          x.fillStyle = '#fff6e0';
          x.font = '800 62px Atkinson, sans-serif';
          x.fillText('BEANS', at, 86);
          for (let i = 0; i < 5; i++) {
            x.fillStyle = i % 2 ? '#8a4a26' : '#a55f33';
            x.beginPath();
            x.ellipse(at - 60 + i * 30, 126 + (i % 2) * 12, 19, 12, 0.5 - i * 0.3, 0, 7);
            x.fill();
          }
        }
      });
      k.mesh(new THREE.CylinderGeometry(0.0413, 0.0413, 0.108, 30, 1, true), label, [0, 0.063, 0], [0, PI / 2, 0]);
    },
  },
  crackers: {
    size: [0.17, 0.25, 0.06],
    kind: 'solid',
    at: 'counter',
    hold: 'one',
    grip: { p: [0, 0.055, 0], out: 0.026 },
    make(k) {
      const front = picture('crackers', 272, 400, (x, w, h) => {
        x.fillStyle = '#2f6fa8';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#f2c23d';
        x.beginPath();
        x.ellipse(w / 2, 92, 122, 56, -0.08, 0, 7);
        x.fill();
        x.fillStyle = '#a8261c';
        x.textAlign = 'center';
        x.font = '800 47px Atkinson, sans-serif';
        x.fillText('CRACKERS', w / 2, 109);
        for (const [a, b, t] of [[92, 232, -0.25], [180, 270, 0.3], [112, 322, 0.12]]) {
          x.save();
          x.translate(a, b);
          x.rotate(t);
          x.fillStyle = '#d99c4a';
          x.fillRect(-48, -48, 96, 96);
          x.fillStyle = '#eebf74';
          x.fillRect(-42, -42, 84, 84);
          x.fillStyle = '#a86a28';
          for (let i = 0; i < 9; i++) {
            x.beginPath();
            x.arc(-24 + (i % 3) * 24, -24 + Math.floor(i / 3) * 24, 4, 0, 7);
            x.fill();
          }
          x.restore();
        }
      });
      k.box(0.165, 0.245, 0.052, '#25598a', [0, 0.1225, 0]);
      for (const s of [-1, 1])
        k.mesh(new THREE.PlaneGeometry(0.163, 0.242), front, [0, 0.1225, s * 0.0265], [0, s < 0 ? PI : 0, 0]);
    },
  },
  foil: {
    size: [0.3, 0.1, 0.3],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      // A plate of something, and somebody pressed the foil down all around the edge
      plateOf(k, [0, 0, 0], 0.142);
      const foil = new THREE.MeshStandardMaterial({
        color: '#dfe4e6', metalness: 0.75, roughness: 0.3, flatShading: true
      });
      const crumpled = (q: THREE.Vector3, much: number) => {
        const n = Math.sin(q.x * 71 + q.z * 23) * Math.sin(q.z * 83 - q.x * 31) + 0.6 * Math.sin(q.x * 160 + q.z * 131);
        q.y += much * n;
      };
      k.mesh(blob(0.122, 0.062, 0.122, 2.5, 20, q => crumpled(q, 0.0052)), foil, [0, 0.026, 0]);
      k.mesh(blob(0.147, 0.007, 0.147, 2.2, 20, q => crumpled(q, 0.0032)), foil, [0, 0.026, 0]);
    },
  },
  // small things that say a lot
  medicine: {
    size: [0.25, 0.21, 0.15],
    kind: 'solid',
    at: 'counter',
    hold: 'one',
    grip: { p: [0, 0.062, 0], out: 0.042 },
    make(k, o) {
      // A bit bigger than a real one, so you can tell what it is from across the kitchen
      const held = o.place === 'hand', x = held ? 0 : -0.045, whole = new THREE.Group(), old = k.g;
      k.g = whole;
      const purple = shiny('#7b3fa0', 0.18), white = shiny('#f5f2ee', 0.45);
      lathe(
        k,
        [[0, 0], [0.034, 0], [0.037, 0.006], [0.037, 0.1], [0.032, 0.113], [0.019, 0.124], [0.018, 0.134], [0, 0.134]],
        purple, [x, 0, 0], [0, 0, 0], 30
      );
      k.cyl(0.022, 0.023, 0.03, white, [x, 0.149, 0], [0, 0, 0], 24);

      const label = picture('medicine', 512, 160, (g, w, h) => {
        g.fillStyle = '#fbf7ff';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#7b3fa0';
        g.fillRect(0, 0, w, 40);
        g.textAlign = 'center';
        g.fillStyle = '#ffffff';
        g.font = '800 27px Atkinson, sans-serif';
        g.fillText('KIDS', w / 2, 30);
        g.fillStyle = '#4a2466';
        g.font = '800 30px Atkinson, sans-serif';
        g.fillText('FEVER', w / 2, 74);
        g.font = '700 21px Atkinson, sans-serif';
        g.fillText('160 mg / 5 mL', w / 2, 104);
        g.fillStyle = '#9b6ab8';
        g.font = '700 18px Atkinson, sans-serif';
        g.fillText('grape', w / 2, 134);
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.fillRect(w / 2 + s * 170 - 60, 58 + i * 15, 120, 4);
      });
      const band = new THREE.CylinderGeometry(0.0378, 0.0378, 0.068, 30, 1, true);
      k.mesh(band, label, [x, 0.052, 0], [0, PI, 0]);
      // the syringe that came in the box, with a dose in it
      if (!held) part(k, [0.068, 0.0125, 0.012], [0, 0.5, 0], () => {
        k.cyl(0.0115, 0.0115, 0.084, clear('#eef3f5', 0.42), [0, 0, 0], [PI / 2, 0, 0], 16);
        k.cyl(0.0092, 0.0092, 0.046, purple, [0, 0, -0.016], [PI / 2, 0, 0], 16);
        k.cyl(0.004, 0.0065, 0.018, white, [0, 0, -0.05], [PI / 2, 0, 0], 10);
        k.cyl(0.0045, 0.0045, 0.05, white, [0, 0, 0.05], [PI / 2, 0, 0], 10);
        k.box(0.034, 0.009, 0.004, white, [0, 0, 0.041]);
        k.cyl(0.0125, 0.0125, 0.005, white, [0, 0, 0.075], [PI / 2, 0, 0], 16);
      });
      k.g = old;
      k.add(whole, [0, 0, 0], [0, 0, 0], 1.25);
    },
  },
  /** Five of them in a row. */
  pillrow: {
    size: [0.48, 0.11, 0.08],
    kind: 'solid',
    at: 'counter',
    hold: 'two',
    make(k) {
      const orange = shiny('#e07f24', 0.25), white = shiny('#fbf8f0', 0.4);
      for (let i = 0; i < 5; i++) {
        const x = -0.19 + i * 0.095, h = [0.074, 0.088, 0.07, 0.082, 0.076][i], z = i % 2 ? 0.008 : -0.006;
        k.cyl(0.033, 0.033, h, orange, [x, h / 2, z], [0, 0, 0], 22);
        k.cyl(0.0338, 0.0338, h * 0.5, white, [x, h * 0.48, z], [0, 0, 0], 22);
        for (let j = 0; j < 3; j++)
          k.box(0.034 - j * 0.006, 0.003, 0.001, '#5b6068', [x, h * 0.6 - j * 0.009, z + 0.034]);
        k.cyl(0.0355, 0.0355, 0.02, white, [x, h + 0.01, z], [0, 0, 0], 22);
      }
    },
  },
  pills: {
    size: [0.16, 0.1, 0.12],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.04, 0], out: 0.03 },
    make(k, o) {
      const held = o.place === 'hand', x = held ? 0 : -0.03;
      const orange = clear('#e0832a', 0.78);
      k.cyl(0.027, 0.027, 0.066, orange, [x, 0.034, 0], [0, 0, 0], 24);
      k.cyl(0.0285, 0.0285, 0.036, PAPER, [x, 0.035, 0], [0, 0, 0], 24);
      k.box(0.022, 0.003, 0.001, INK, [x, 0.043, 0.0288]);
      k.box(0.028, 0.002, 0.001, '#8b929a', [x, 0.034, 0.0288]);
      k.cyl(0.031, 0.031, 0.02, '#f7f7f2', [x, 0.077, 0], [0, 0, 0], 24);

      for (let i = 0; i < (held ? 0 : 6); i++) {
        const m = k.mesh(
          blob(0.0095, 0.005, 0.005, 2.3, 6),
          i % 2 ? '#f6f3ea' : '#d9e6ec',
          [0.03 + (i % 3) * 0.022, 0.005, 0.02 - Math.floor(i / 3) * 0.03 + (i % 2) * 0.008],
          [0, i * 1.1, 0]
        );
        m.castShadow = true;
      }
    },
  },
  inhaler: {
    size: [0.07, 0.12, 0.12],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.055, 0], out: 0.02 },
    wall: true,
    make(k, o) {
      if (o.place === 'wall') {
        // on its hook, in a little pouch with a strap
        k.box(0.09, 0.06, 0.012, WOOD, [0, 0.3, 0.006], [0, 0, 0], 1);
        rod(k, [0, 0.3, 0.012], [0, 0.31, 0.05], 0.006, k.metal('#c9a24a'));
        for (const q of [-1, 1]) rod(k, [q * 0.004, 0.305, 0.04], [q * 0.03, 0.12, 0.034], 0.0035, RED, 6);
        k.box(0.074, 0.075, 0.05, clear('#dfe9ee', 0.4), [0, 0.055, 0.034], [0, 0, 0], 1);
        k.box(0.074, 0.012, 0.052, RED, [0, 0.096, 0.034], [0, 0, 0], 1);
      }

      const b = shiny('#3f86c4', 0.4);
      k.box(0.042, 0.082, 0.036, b, [0, 0.062, -0.01], [0, 0, 0], 1);
      k.box(0.042, 0.036, 0.062, b, [0, 0.022, 0.026], [0, 0, 0], 1);
      k.box(0.034, 0.028, 0.014, '#2c5f8f', [0, 0.022, 0.06], [0, 0, 0], 1);
      k.cyl(0.0135, 0.0135, 0.036, k.metal('#d5dadd', 0.2), [0, 0.112, -0.01], [0, 0, 0], 16);
      k.box(0.028, 0.03, 0.001, PAPER, [0, 0.066, 0.0085]);
    },
  },
  vape: {
    size: [0.05, 0.13, 0.03],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.04, 0], out: 0.012 },
    make(k) {
      const m = picture('vape', 32, 128, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#f06fa8');
        g.addColorStop(1, '#5fb4e6');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      });

      k.box(0.04, 0.098, 0.022, m, [0, 0.049, 0], [0, 0, 0], 1);
      k.box(0.024, 0.026, 0.014, INK, [0, 0.108, 0], [0, 0, 0], 1);
      k.box(0.014, 0.004, 0.001, k.emit('#dff3ff', 1.3), [0, 0.018, 0.0115]);
    },
  },
  photo: {
    size: [0.24, 0.29, 0.12],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.045, 0], out: 0.01 },
    wall: true,
    make(k, o) {
      const g = new THREE.Group(), old = k.g;
      k.g = g;

      const alone = o.says === 'old man';
      const m = picture(alone ? 'oldman' : 'family', 200, 250, (x, w, h) => {
        const s = x.createLinearGradient(0, 0, 0, h);
        s.addColorStop(0, '#9fc4d4');
        s.addColorStop(1, '#dfe3c0');
        x.fillStyle = s;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#7f9f62';
        x.fillRect(0, h * 0.72, w, h);

        const who = (cx: number, top: number, r: number, c: string, sk: string, hr: string) => {
          x.fillStyle = c;
          x.beginPath();
          x.roundRect(cx - r * 1.05, top + r * 1.7, r * 2.1, h, 14);
          x.fill();
          x.fillStyle = hr;
          x.beginPath();
          x.arc(cx, top + r * 0.85, r * 1.1, 0, 7);
          x.fill();
          x.fillStyle = sk;
          x.beginPath();
          x.arc(cx, top + r * 1.05, r * 0.92, 0, 7);
          x.fill();
          x.fillStyle = '#3a221b';
          x.beginPath();
          x.arc(cx - r * 0.34, top + r, 2.6, 0, 7);
          x.arc(cx + r * 0.34, top + r, 2.6, 0, 7);
          x.fill();
          x.strokeStyle = '#8a3b32';
          x.lineWidth = 2.6;
          x.beginPath();
          x.arc(cx, top + r * 1.2, r * 0.34, 0.2, PI - 0.2);
          x.stroke();
        };

        if (alone) {
          // one old man, squinting into the sun
          const skin = '#dfae8a', cx = w / 2;
          x.fillStyle = '#6f7f58';
          x.beginPath();
          x.roundRect(cx - 62, 168, 124, h, 34);
          x.fill();
          x.fillStyle = skin;
          x.beginPath();
          x.ellipse(cx, 112, 47, 58, 0, 0, 7);
          x.fill();
          x.fillStyle = '#f1eee6';
          for (const s of [-1, 1]) {
            x.beginPath();
            x.ellipse(cx + s * 46, 104, 11, 26, 0, 0, 7);
            x.fill();
          }
          x.strokeStyle = '#4a2f22';
          x.lineCap = 'round';
          for (const s of [-1, 1]) {
            x.lineWidth = 5;
            x.beginPath();
            x.moveTo(cx + s * 11, 107);
            x.lineTo(cx + s * 31, 103);
            x.stroke();
            x.lineWidth = 2;
            for (const q of [-1, 0, 1]) {
              x.beginPath();
              x.moveTo(cx + s * 35, 104 + q * 3);
              x.lineTo(cx + s * 43, 103 + q * 8);
              x.stroke();
            }
            x.strokeStyle = '#e9e4d8';
            x.lineWidth = 7;
            x.beginPath();
            x.moveTo(cx + s * 8, 93);
            x.lineTo(cx + s * 32, 88);
            x.stroke();
            x.strokeStyle = '#4a2f22';
          }
          x.fillStyle = '#c98f6c';
          x.beginPath();
          x.ellipse(cx, 122, 8, 12, 0, 0, 7);
          x.fill();
          x.lineWidth = 3;
          x.beginPath();
          x.arc(cx, 132, 19, 0.45, PI - 0.45);
          x.stroke();
          return;
        }

        who(62, 62, 27, RED, '#e2b08c', '#4a2f22');
        who(140, 52, 28, TEAL, '#c98f66', '#2a1c17');
        who(101, 130, 22, MUSTARD, '#d8a077', '#4a2f22');
      });

      k.box(0.23, 0.28, 0.018, WOOD, [0, 0.14, 0], [0, 0, 0], 0);
      k.mesh(new THREE.PlaneGeometry(0.18, 0.225), m, [0, 0.14, 0.0098]);
      k.g = old;
      if (o.place === 'wall' || o.place === 'hand') {
        k.add(g, [0, 0, 0.01]);
        return;
      }
      k.add(g, [0, 0.004, 0.02], [-0.2, 0, 0]);
      k.box(0.05, 0.2, 0.008, WOOD, [0, 0.1, -0.055], [0.26, 0, 0]);
    },
  },
  clock: {
    size: [0.34, 0.34, 0.06],
    kind: 'solid',
    at: 'wall',
    hold: 'two',
    make(k, o) {
      const y = 0.17;
      k.cyl(0.165, 0.165, 0.04, '#3a3d42', [0, y, 0], [PI / 2, 0, 0], 44);
      k.cyl(0.15, 0.15, 0.044, '#f6f3ea', [0, y, 0], [PI / 2, 0, 0], 44);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * PI * 2, L = i % 3 ? 0.012 : 0.022;
        k.box(i % 3 ? 0.004 : 0.007, L, 0.003, INK, [Math.sin(a) * 0.128, y + Math.cos(a) * 0.128, 0.023], [0, 0, -a]);
      }

      const hand = (len: number, w: number, z: number, c: string) => {
        const g = new THREE.Group();
        g.position.set(0, y, z);
        g.userData.live = true;
        k.g.add(g);
        const old = k.g;
        k.g = g;
        k.box(w, len, 0.003, c, [0, len / 2 - 0.012, 0]);
        k.g = old;
        return g;
      };

      const H = hand(0.075, 0.0085, 0.026, INK);
      const M = hand(0.112, 0.006, 0.029, INK);
      const S = hand(0.12, 0.0025, 0.032, RED);
      const [hour, minute] = (o.says || '').split(':').map(Number);
      k.ball(0.007, 0.007, 0.005, INK, [0, y, 0.033]);

      return (_, t) => {
        const q = o.says ? hour * 3600 + minute * 60 + t : timeNow(t, o.night);
        H.rotation.z = -(q / 43200) * PI * 2;
        M.rotation.z = -(q / 3600) * PI * 2;
        S.rotation.z = -(Math.floor(q) / 60) * PI * 2;
      };
    },
  },
  candle: {
    size: [0.1, 0.17, 0.1],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.045, 0], out: 0.024 },
    make(k) {
      lathe(k, [[0, 0], [0.048, 0], [0.05, 0.008], [0.03, 0.014], [0.027, 0.02]], k.metal('#c9a24a', 0.3));
      k.cyl(0.022, 0.024, 0.095, '#f4ecd8', [0, 0.062, 0], [0, 0, 0], 20);
      k.mesh(blob(0.007, 0.022, 0.007, 2.2, 5), '#f7f0de', [0.021, 0.09, 0.006]);
      k.cyl(0.0016, 0.0016, 0.012, INK, [0, 0.115, 0], [0, 0, 0], 5);
      return flame(k, [0, 0.114, 0], 1);
    },
  },
  trophy: {
    size: [0.2, 0.36, 0.14],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.13, 0], out: 0.026 },
    make(k) {
      const g = k.metal('#e0b04a', 0.2);
      k.box(0.12, 0.055, 0.12, '#33302e', [0, 0.028, 0], [0, 0, 0], 1);
      k.box(0.07, 0.024, 0.003, g, [0, 0.03, 0.061]);

      lathe(
        k,
        [
          [0, 0.055], [0.036, 0.055], [0.038, 0.066], [0.012, 0.085], [0.011, 0.14], [0.03, 0.16], [0.064, 0.22],
          [0.072, 0.32], [0.076, 0.33], [0.068, 0.325], [0.06, 0.22], [0, 0.17]
        ],
        g
      );

      for (const s of [-1, 1])
        tube(k, [[s * 0.066, 0.3, 0], [s * 0.1, 0.305, 0], [s * 0.105, 0.25, 0], [s * 0.052, 0.2, 0]], 0.0065, g);
    },
  },
  // kitchen things people get into fights about
  jar: {
    size: [0.1, 0.15, 0.1],
    kind: 'solid',
    at: 'counter',
    hold: 'one',
    grip: { p: [0, 0.07, 0], out: 0.047 },
    make(k, o) {
      // an old pickle jar with one pickle left in it
      const brine = new THREE.MeshPhysicalMaterial({
        color: '#c3c778',
        transparent: true,
        opacity: 0.26,
        roughness: 0.1
      });
      const inside = k.cyl(0.0425, 0.0425, 0.092, brine, [0, 0.052, 0], [0, 0, 0], 28);
      inside.castShadow = false;
      lathe(
        k,
        [[0, 0], [0.043, 0], [0.047, 0.008], [0.047, 0.104], [0.037, 0.12], [0.037, 0.13]],
        clear('#e3efe9', 0.2)
      );
      k.mesh(blob(0.0175, 0.043, 0.0175, 2.4, 9, (q, d) => {
        q.x += 0.007 * d.y * d.y;
        q.x *= 1 + 0.05 * Math.sin(d.y * 14);
      }), '#4f5f1c', [0.006, 0.052, 0.012], [0.2, 0, 0.42]);
      const r = rng(6);
      for (let i = 0; i < 9; i++)
        k.ball(0.0022, 0.0022, 0.0022, '#8f8a3c', [(r() - 0.5) * 0.06, 0.012 + r() * 0.01, (r() - 0.5) * 0.06]);
      tube(k, [[-0.024, 0.015, -0.01], [-0.028, 0.05, -0.014], [-0.016, 0.085, -0.01]], 0.0015, '#5f7a34');
      k.cyl(0.0405, 0.0405, 0.018, k.metal('#cfa53c', 0.35), [0, 0.139, 0], [0, 0, 0], 30);

      const tape = picture('jar' + (o.says || ''), 200, 76, (x, w, h) => {
        x.fillStyle = '#f3ead0';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#2b3f63';
        x.font = '700 34px "Marker Felt", "Chalkboard SE", "Comic Sans MS", Atkinson, sans-serif';
        x.textAlign = 'center';
        x.fillText(o.says || 'Dill, August', w / 2, 50);
      });

      sheet(k, 0.07, 0.026, tape, [0, 0.1486, 0.002], [-PI / 2, 0, 0.12]);
    },
  },
  pan: {
    size: [0.44, 0.08, 0.28],
    kind: 'solid',
    at: 'counter',
    hold: 'two',
    make(k, o) {
      if (o.says === 'heart') {
        // who is buying a heart-shaped pan?
        const heart = (s: THREE.Shape | THREE.Path, q: number) => {
          s.moveTo(0, -0.115 * q);
          s.bezierCurveTo(-0.17 * q, 0.0, -0.15 * q, 0.13 * q, -0.07 * q, 0.125 * q);
          s.bezierCurveTo(-0.02 * q, 0.12 * q, 0, 0.09 * q, 0, 0.07 * q);
          s.bezierCurveTo(0, 0.09 * q, 0.02 * q, 0.12 * q, 0.07 * q, 0.125 * q);
          s.bezierCurveTo(0.15 * q, 0.13 * q, 0.17 * q, 0.0, 0, -0.115 * q);
        };

        const pink = shiny('#d9788a', 0.35);
        slab(k, s => heart(s, 1), 0.006, pink, [0, 0.004, 0], [-PI / 2, 0, 0], 0.002);

        slab(
          k, s => {
            heart(s, 1.03);
            const hole = new THREE.Path();
            heart(hole, 0.96);
            s.holes.push(hole);
          }, 0.045, pink, [0, 0.006, 0], [-PI / 2, 0, 0], 0.002
        );

        return;
      }

      // the lasagna pan that's been in the sink since Tuesday
      const tin = k.metal('#8f9698', 0.42);
      const burnt = new THREE.MeshStandardMaterial({ color: '#4a2618', roughness: 0.6 });
      k.box(0.34, 0.006, 0.24, tin, [0, 0.004, 0], [0, 0, 0], 1);

      for (const s of [-1, 1]) {
        k.box(0.36, 0.062, 0.006, tin, [0, 0.034, s * 0.124], [s * 0.12, 0, 0]);
        k.box(0.006, 0.062, 0.25, tin, [s * 0.176, 0.034, 0], [0, 0, s * -0.12]);
        k.box(0.375, 0.006, 0.014, tin, [0, 0.066, s * 0.132], [0, 0, 0], 1);
        k.box(0.014, 0.006, 0.272, tin, [s * 0.184, 0.066, 0], [0, 0, 0], 1);
        tube(
          k,
          [[s * 0.186, 0.064, -0.05], [s * 0.216, 0.062, -0.035], [s * 0.216, 0.062, 0.035], [s * 0.186, 0.064, 0.05]],
          0.0048, tin
        );
        k.box(0.33, 0.017, 0.003, burnt, [0, 0.041, s * 0.1205], [s * 0.12, 0, 0]);
        k.box(0.003, 0.017, 0.235, burnt, [s * 0.1715, 0.041, 0], [0, 0, s * -0.12]);
      }

      const r = rng(9);

      const crust = (c: string, n: number, big: number) => {
        for (let i = 0; i < n; i++)
          k.mesh(
            blob(big * (0.5 + r() * 0.5), 0.0035, big * (0.4 + r() * 0.5), 2.4, 7),
            c,
            [(r() - 0.5) * 0.27, 0.008, (r() - 0.5) * 0.17],
            [0, r() * 3, 0]
          );
      };

      crust('#7a2f1c', 7, 0.055);
      crust('#4a2618', 5, 0.04);
      crust('#d9b35c', 5, 0.022);

      // a fork somebody left in it to soak
      part(k, [0.05, 0.036, 0.055], [0.33, 0.7, 0], () => part(k, [0, 0, 0.12], [0, 0, 0], () => fork(k)));
    },
  },
  mug: {
    size: [0.14, 0.11, 0.11],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.056, 0], out: 0.049 },
    make(k, o) {
      const c = o.color || ['#3f7480', '#8a4f6a', '#5f7a4a'][o.seed % 3];
      const g = new THREE.Group(), old = k.g;
      k.g = g;
      mug(k, c, [0, 0, 0], '#7a4a22');

      if (o.says) {
        const word = picture('mug' + o.says, 200, 90, (x, w, h) => {
          x.clearRect(0, 0, w, h);
          x.fillStyle = '#fbf7ec';
          x.font = '800 60px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif';
          x.textAlign = 'center';
          x.fillText(o.says!, w / 2, 64);
        });

        word.transparent = true;
        const arc = new THREE.CylinderGeometry(0.0428, 0.0425, 0.036, 16, 1, true, -0.85, 1.7);
        k.mesh(arc, word, [0, 0.05, 0]);
      } else {
        // the string of a tea bag
        tube(
          k, [[0.018, 0.076, 0.028], [0.022, 0.0965, 0.036], [0.024, 0.075, 0.0445], [0.025, 0.045, 0.0455]], 0.0009,
          CREAM
        );
        k.box(0.017, 0.02, 0.0015, MUSTARD, [0.025, 0.036, 0.046]);
      }

      k.g = old;
      k.add(g, [0, 0, 0], [0, 0, 0], 1.12);
    },
  },
  pie: {
    size: [0.3, 0.1, 0.3],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      // cherry, one slice gone
      const from = 0.35, gone = 0.78, arc = PI * 2 - gone;

      lathe(
        k,
        [
          [0, 0], [0.095, 0], [0.1, 0.004], [0.135, 0.04], [0.146, 0.042], [0.145, 0.045], [0.132, 0.043],
          [0.097, 0.007], [0, 0.005]
        ],
        k.metal('#b9bec1', 0.35), [0, 0, 0], [0, 0, 0], 40
      );

      const cherry = shiny('#7a1f24', 0.25);
      const crust = new THREE.MeshStandardMaterial({ color: '#d39a52', roughness: 0.75 });
      k.mesh(new THREE.CylinderGeometry(0.128, 0.098, 0.038, 40, 1, false, from, arc), cherry, [0, 0.026, 0]);

      for (const a of [from, from + arc]) {
        // the two cut sides
        const cut = new THREE.Shape([v2(0, 0.007), v2(0.098, 0.007), v2(0.128, 0.045), v2(0, 0.045)]);
        const side = k.mesh(new THREE.ShapeGeometry(cut), cherry, [0, 0, 0], [0, a - PI / 2, 0]);
        side.material = (side.material as THREE.Material).clone();
        (side.material as THREE.Material).side = THREE.DoubleSide;
      }

      for (let i = 0; i < 34; i++) {
        const a = from + 0.02 + (i / 33) * (arc - 0.04);
        k.mesh(blob(0.0155, 0.0095, 0.0125, 2.2, 7), crust, [Math.sin(a) * 0.135, 0.05, Math.cos(a) * 0.135], [
          0, a, 0
        ]);
      }

      // strips of dough across the top, cut off where the slice is missing
      for (const turn of [0, PI / 2])
        for (let i = -2; i <= 2; i++) {
          const off = i * 0.046, half = Math.sqrt(Math.max(0, 0.13 ** 2 - off * off));
          for (let j = 0; j < 9; j++) {
            const u = -half + ((j + 0.5) / 9) * half * 2;
            const x = turn ? u : off, z = turn ? off : u;
            const a = (Math.atan2(x, z) - from + PI * 4) % (PI * 2);
            if (a > arc) continue;
            k.box(turn ? (half * 2) / 9 + 0.001 : 0.017, 0.006, turn ? 0.017 : (half * 2) / 9 + 0.001, crust, [
              x, 0.047 + (((i + j) % 2) + (turn ? 1 : 0)) * 0.0016, z
            ]);
          }
        }

      const fork = k.metal(STEEL, 0.25);
      rod(k, [0.07, 0.012, 0.05], [0.16, 0.062, 0.115], 0.0035, fork, 7);
    },
  },
};
