import * as THREE from 'three';
import { rng } from '../core/dom';
import { cloth, Kit, V3 } from './kit';
import { blob } from './puppet';
import {
  CREAM, INK, MUSTARD, PAPER, PI, RED, STEEL, TEAL, WOOD, animal, bear, cardboard, clear, gift, many, mug, picture,
  ribbon, ringOf, rod, scribble, shiny, slab, tube
} from './shapes';
import type { Live, Thing } from './things';

/**
 * A pillow that stands upright: fat in the middle, thin at the edge, and its four corners stick out. `w` and `h` are half
 * of its size, `dent` is how much a head has pressed it in.
 */
function cushion(k: Kit, m: THREE.Material, edge: string, w: number, h: number, fat: number, dent = 0) {
  const g = new THREE.Group(), old = k.g, seg = 22;
  k.g = g;
  const out = (u: number, v: number) => 1 - 0.1 * (1 - (u * v) ** 2) * Math.max(Math.abs(u), Math.abs(v)) ** 4;
  const thick = (u: number, v: number) => {
    const full = fat * Math.pow((1 - u ** 4) * (1 - v ** 4), 0.55);
    return full * (1 - dent * Math.exp(-(u * u * 5 + v * v * 6)));
  };
  for (const side of [-1, 1]) {
    const half = new THREE.PlaneGeometry(2, 2, seg, seg), p = half.getAttribute('position');
    for (let q = 0; q < p.count; q++) {
      const u = p.getX(q), v = p.getY(q), s = out(u, v);
      p.setXYZ(q, u * w * s * side, v * h * s, side * thick(u, v));
    }
    half.computeVertexNormals();
    k.mesh(half, m, [0, 0, 0]);
  }

  // the seam all the way around, and a button if nobody has slept on it
  const seam: V3[] = [];
  for (const [au, av, bu, bv] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]])
    for (let q = 0; q < 10; q++) {
      const u = au + ((bu - au) * q) / 10, v = av + ((bv - av) * q) / 10, s = out(u, v);
      seam.push([u * w * s, v * h * s, 0]);
    }
  tube(k, seam, 0.0055, edge, true, 160);
  if (!dent) for (const side of [-1, 1]) k.ball(0.014, 0.014, 0.007, edge, [0, 0, side * (fat - 0.002)]);
  k.g = old;
  return g;
}

/** What stands or lies around at home: for a baby, to play with, furniture, machines, animals. */
export const HOME: Record<string, Thing> = {
  // for a baby
  crib: {
    size: [1.26, 1.0, 0.72],
    kind: 'solid',
    at: 'left',
    hold: 'two',
    make(k) {
      const c = '#e9dfcd';

      for (const s of [-1, 1]) {
        k.box(0.05, 0.9, 0.7, c, [s * 0.6, 0.55, 0], [0, 0, 0], 1);
        for (const z of [-0.3, 0.3]) {
          k.cyl(0.022, 0.018, 0.12, c, [s * 0.6, 0.06, z]);
          k.ball(0.03, 0.03, 0.03, c, [s * 0.6, 1.02, z]);
        }
        for (const y of [0.3, 0.92]) k.box(1.18, 0.035, 0.035, c, [0, y, s * 0.33], [0, 0, 0], 1);
        // no shadows from these, or whoever sleeps in it looks striped
        for (let i = 0; i < 13; i++)
          k.cyl(0.009, 0.009, 0.62, c, [-0.54 + i * 0.09, 0.61, s * 0.33], [0, 0, 0], 8).castShadow = false;
      }

      k.box(1.16, 0.03, 0.62, '#cdbf9f', [0, 0.36, 0]);
      k.box(1.14, 0.1, 0.6, '#f4f1e8', [0, 0.43, 0], [0, 0, 0], 1);
      k.box(1.145, 0.022, 0.605, '#cfe0dc', [0, 0.475, 0], [0, 0, 0], 1);
    },
  },
  baby: {
    size: [0.62, 0.24, 0.36],
    kind: 'solid',
    at: 'bed',
    hold: 'arms',
    make(k, o) {
      // Eleven weeks old, on her back, and not happy about it
      const skin = new THREE.MeshPhysicalMaterial({
        color: o.skin || '#d8a077',
        roughness: 0.6,
        sheen: 0.4,
        sheenColor: new THREE.Color('#ff9a7a')
      });

      const suit = cloth(o.color || '#f0cf7a', 0.95, 0.09);
      const g = new THREE.Group(), old = k.g;
      k.g.add(g);
      k.g = g;
      k.mesh(blob(0.13, 0.085, 0.095, 2.3, 12), suit, [0.02, 0.085, 0]);
      k.mesh(blob(0.08, 0.062, 0.088, 2.2, 8), suit, [0.13, 0.07, 0]);
      for (let i = 0; i < 3; i++) k.ball(0.007, 0.005, 0.007, '#fff8e8', [-0.05 + i * 0.045, 0.17, 0]);
      const head = new THREE.Group();
      head.position.set(-0.19, 0.1, 0);
      g.add(head);
      k.g = head;
      k.mesh(blob(0.092, 0.09, 0.088, 2.2, 14), skin, [0, 0, 0]);
      k.mesh(blob(0.05, 0.03, 0.055, 2.2, 8), cloth(o.hair || '#4a3324', 0.9, 0.12), [-0.062, 0.045, 0], [0, 0, 0.7]);
      for (const s of [-1, 1]) {
        ringOf(k, 0.016, 0.0032, '#3a2018', [-0.006, 0.088, s * 0.034], [-PI / 2, 0, PI * 0.5], PI).scale.set(
          1,
          0.7,
          1
        );
        k.ball(0.014, 0.018, 0.008, skin, [0.0, 0.0, s * 0.09]);
      }
      k.ball(0.01, 0.01, 0.01, skin, [0.012, 0.094, 0]);
      const mouth = k.mesh(blob(0.018, 0.008, 0.024, 2, 8), shiny('#7a2228', 0.4), [0.044, 0.079, 0], [0, 0, -0.5]);

      const limb = (x: number, y: number, z: number, len: number, r: number, end: THREE.Material | string) => {
        const p = new THREE.Group();
        p.position.set(x, y, z);
        g.add(p);
        k.g = p;
        k.mesh(blob(r, len / 2, r, 2.4, 8), suit, [0, len / 2, 0]);
        k.ball(r * 0.92, r * 0.95, r * 0.85, end, [0, len + r * 0.4, 0]);
        k.g = g;
        p.userData.live = true;
        return p;
      };

      const arms = [-1, 1].map(s => limb(-0.07, 0.12, s * 0.085, 0.1, 0.027, skin));
      const legs = [-1, 1].map(s => limb(0.15, 0.1, s * 0.05, 0.12, 0.033, suit));
      k.g = old;
      head.userData.live = true;

      return (_, t) => {
        const w = 0.65 + 0.35 * Math.sin(t * 0.8);

        arms.forEach((a, i) => a.rotation.set(
          (i ? 1 : -1) * (0.7 + 0.28 * Math.sin(t * 7.1 + i * 2)) * w,
          0,
          0.35 + 0.4 * Math.sin(t * 6.3 + i * 1.4) * w
        ));

        legs.forEach((a, i) => a.rotation.set((i ? 1 : -1) * 0.2, 0, -0.95 + 0.45 * Math.sin(t * 5.6 + i * PI) * w));
        head.rotation.x = 0.16 * Math.sin(t * 1.7);
        mouth.scale.set(1 + 0.5 * w * Math.abs(Math.sin(t * 3.1)), 1, 1 + 0.25 * w * Math.abs(Math.sin(t * 3.1)));
      };
    },
  },
  /** The same baby, finally asleep: on her back in a sleeping bag, one arm up next to her head. */
  sleeper: {
    size: [0.62, 0.2, 0.34],
    kind: 'solid',
    at: 'bed',
    hold: 'arms',
    make(k, o) {
      const skin = new THREE.MeshPhysicalMaterial({
        color: o.skin || '#d8a077', roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#ff9a7a')
      });
      const suit = cloth('#f0cf7a', 0.95, 0.09), bag = cloth('#8fb0b4', 0.97, 0.1);
      const breath = new THREE.Group(), old = k.g;
      breath.userData.live = true;
      k.g.add(breath);
      k.g = breath;
      k.mesh(blob(0.2, 0.075, 0.125, 2.6, 16, (q, d) => { q.z *= 1 + 0.18 * d.x; }), bag, [0.09, 0.07, 0]);
      for (let i = 0; i < 4; i++)
        k.ball(0.011, 0.005, 0.011, '#f4efe0', [-0.02 + i * 0.075, 0.143, (i % 2) * 0.05 - 0.02]);
      k.g = old;
      k.mesh(blob(0.085, 0.066, 0.092, 2.3, 10), suit, [-0.075, 0.075, 0]);
      for (const s of [-1, 1]) {
        const arm = k.mesh(blob(0.027, 0.055, 0.027, 2.4, 8), suit, [-0.12, 0.075, s * 0.12]);
        arm.rotation.set(s * 1.15, 0, s > 0 ? 1 : -0.3, 'YXZ');
        k.ball(0.026, 0.024, 0.026, skin, s > 0 ? [-0.18, 0.07, 0.15] : [-0.085, 0.07, -0.17]);
      }

      const head = new THREE.Group();
      k.g = head;
      k.mesh(blob(0.092, 0.09, 0.088, 2.2, 14), skin, [0, 0, 0]);
      k.mesh(blob(0.05, 0.03, 0.055, 2.2, 8), cloth(o.hair || '#4a3324', 0.9, 0.12), [-0.062, 0.045, 0], [0, 0, 0.7]);
      for (const s of [-1, 1]) {
        // closed eyes: a line that hangs down in the middle
        const lid = ringOf(k, 0.017, 0.003, '#3a2018', [-0.002, 0.087, s * 0.035], [-PI / 2, 0, -PI * 0.5], PI);
        lid.scale.set(1, 0.42, 1);
        k.ball(0.014, 0.018, 0.008, skin, [0.0, 0.0, s * 0.09]);
      }
      k.ball(0.01, 0.01, 0.01, skin, [0.012, 0.094, 0]);
      k.mesh(blob(0.006, 0.004, 0.012, 2, 6), '#b0605a', [0.045, 0.079, 0]);
      k.g = old;
      k.add(head, [-0.2, 0.1, 0.01], [0.5, 0, 0]);
      return (_, t) => { breath.scale.y = 1 + 0.045 * Math.sin(t * 2.1); };
    },
  },
  stroller: {
    size: [0.56, 1.02, 0.92],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k) {
      const m = k.metal('#4a4d53', 0.4), c = cloth('#3f6f7c', 0.95);

      for (const s of [-1, 1]) {
        rod(k, [s * 0.23, 0.12, 0.34], [s * 0.23, 1.0, -0.42], 0.013, m);
        rod(k, [s * 0.23, 0.12, -0.3], [s * 0.23, 0.62, 0.12], 0.013, m);
        for (const z of [-0.3, 0.34]) {
          ringOf(k, 0.095, 0.022, INK, [s * 0.25, 0.115, z], [0, PI / 2, 0]);
          k.cyl(0.03, 0.03, 0.04, STEEL, [s * 0.25, 0.115, z], [0, 0, PI / 2]);
        }
      }

      rod(k, [-0.23, 1.0, -0.42], [0.23, 1.0, -0.42], 0.017, INK);
      k.box(0.42, 0.06, 0.42, c, [0, 0.42, 0.04], [-0.12, 0, 0], 1);
      k.box(0.42, 0.5, 0.05, c, [0, 0.66, -0.17], [-0.38, 0, 0], 1);
      k.mesh(new THREE.SphereGeometry(0.27, 22, 12, 0, PI * 2, 0, PI * 0.5), c, [0, 0.72, -0.12], [-0.35, 0, 0], [
        0.86, 0.9, 1
      ]).castShadow = true;
      k.box(0.42, 0.13, 0.32, '#2f3a44', [0, 0.2, 0.0], [0, 0, 0], 1);
      k.box(0.36, 0.03, 0.16, m, [0, 0.16, 0.38]);
    },
  },
  teddybear: {
    size: [0.62, 0.86, 0.56],
    kind: 'solid',
    at: 'floor',
    hold: 'arms',
    grip: { p: [0, 0, 0], s: 0.6 },
    make(k, o) {
      // the giant one from the raffle
      const s = 1.95;
      bear(k, o.color || '#b98352', s);
      for (const q of [-1, 1])
        ringOf(k, 0.055, 0.02, RED, [q * 0.06, 0.445, 0.205], [0, 0.35 * q, 0]).scale.set(1.25, 0.8, 0.7);
      k.ball(0.024, 0.022, 0.02, RED, [0, 0.445, 0.215]);
      if (!o.car) return;

      // somebody put a seat belt on it
      const strap = shiny('#2b2e33', 0.6);
      strap.side = THREE.DoubleSide;

      ribbon(
        k,
        [
          [0.2, 0.62, -0.16], [0.19, 0.53, 0.03], [0.09, 0.42, 0.21], [-0.05, 0.28, 0.255], [-0.2, 0.15, 0.17],
          [-0.25, 0.07, 0.0]
        ],
        0.05, strap
      );

      ribbon(
        k,
        [
          [0.27, 0.07, -0.02], [0.2, 0.14, 0.19], [0.05, 0.155, 0.258], [-0.1, 0.145, 0.245], [-0.21, 0.12, 0.16],
          [-0.26, 0.06, 0]
        ],
        0.05, strap
      );

      k.box(0.05, 0.075, 0.03, INK, [-0.24, 0.09, 0.05], [0, 0.6, 0.3], 1);
      k.box(0.024, 0.024, 0.006, RED, [-0.232, 0.105, 0.068], [0, 0.6, 0.3]);
    },
  },
  toy: { size: [0.34, 0.44, 0.3], kind: 'solid', at: 'floor', hold: 'two', make: k => bear(k) },
  /** His name is Captain. */
  octopus: {
    size: [0.42, 0.34, 0.4],
    kind: 'solid',
    at: 'bed',
    hold: 'two',
    make(k) {
      const m = cloth('#8a5fc4', 0.97, 0.12), light = cloth('#c4a5e8', 0.97, 0.1);
      k.mesh(blob(0.115, 0.13, 0.11, 2.2, 14), m, [0, 0.2, -0.01]);
      for (let i = 0; i < 8; i++) {
        // stuffed arms, each one curled up at the end
        const a = (i / 8) * PI * 2 + 0.2, x = Math.sin(a), z = Math.cos(a), s = i % 2 ? 1 : 0.86;
        for (let j = 0; j < 6; j++) {
          const far = (0.085 + j * 0.021) * s, up = j > 3 ? (j - 3) * 0.013 : 0;
          k.ball(0.036 - j * 0.0032, 0.031 - j * 0.0026, 0.036 - j * 0.0032, m, [x * far, 0.04 + up, z * far]);
        }
        k.ball(0.014, 0.009, 0.014, light, [x * 0.19 * s, 0.075, z * 0.19 * s]);
      }
      for (const s of [-1, 1]) {
        k.ball(0.027, 0.03, 0.014, '#ffffff', [s * 0.042, 0.225, 0.093]);
        k.ball(0.013, 0.015, 0.008, INK, [s * 0.04, 0.221, 0.106]);
      }
      ringOf(k, 0.024, 0.005, '#4f3180', [0, 0.18, 0.103], [0.15, 0, PI], PI);
    },
  },
  blanket: {
    size: [0.5, 0.16, 0.4],
    kind: 'solid',
    at: 'bed',
    hold: 'two',
    make(k, o) {
      const c = o.color || '#8fb0a8';
      for (let i = 0; i < 4; i++)
        k.mesh(
          blob(0.24 - i * 0.004, 0.024, 0.18, 4, 12, (q, d) => { q.y += 0.005 * Math.sin(d.x * 6 + i); }),
          i % 2 ? c : new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.16).getStyle(),
          [(i % 2) * 0.008, 0.024 + i * 0.037, 0]
        );
      for (let i = 0; i < 9; i++) k.box(0.007, 0.004, 0.04, CREAM, [-0.18 + i * 0.045, 0.128, 0.186], [0.8, 0, 0]);
    },
  },
  /** One of the square ones from the couch. On a bed, or if the story says so, it's the one you sleep on. */
  pillow: {
    size: [0.44, 0.42, 0.16],
    kind: 'solid',
    at: 'bed',
    hold: 'two',
    make(k, o) {
      if (o.place === 'bed' || o.says === 'bed') {
        const ticking = picture('ticking', 256, 160, (x, w, h) => {
          x.fillStyle = '#fbf8f0';
          x.fillRect(0, 0, w, h);
          x.fillStyle = '#5f86bd';
          for (let q = 0; q < 6; q++) x.fillRect(16 + q * 43, 0, 15, h);
        });
        const lying = cushion(k, ticking, '#8fa6c6', 0.285, 0.185, 0.085, 0.45);
        k.add(lying, [0, 0.105, 0], [o.place === 'bed' ? -1.45 : -1.1, 0, o.place === 'bed' ? 0.06 : 0.12]);
        return;
      }

      // held up in front of them, or lying there a little askew, so you see the square
      const c = o.color || TEAL, edge = new THREE.Color(c).multiplyScalar(0.55).getStyle();
      const pillow = cushion(k, cloth(c, 0.95, 0.12), edge, 0.2, 0.2, 0.074);
      if (o.place === 'hand') k.add(pillow, [0, 0.2, 0]);
      else k.add(pillow, [0, 0.115, 0], [-1.12, 0, 0.16]);
    },
  },
  // to play with
  ball: {
    size: [0.24, 0.24, 0.24],
    kind: 'solid',
    at: 'floor',
    hold: 'two',
    make(k) {
      const m = picture('ball', 256, 128, (x, w, h) => {
        x.fillStyle = '#f4f1e8';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#26282d';

        for (let j = 0; j < 3; j++)
          for (let i = 0; i < 6; i++) {
            const cx = (i + (j % 2) * 0.5) * (w / 6) + 10, cy = 22 + j * 42;
            x.beginPath();
            for (let q = 0; q < 5; q++) {
              const a = (q / 5) * PI * 2 - PI / 2;
              x.lineTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 12);
            }
            x.fill();
          }
      });
      k.mesh(new THREE.SphereGeometry(0.115, 28, 20), m, [0, 0.115, 0], [0.4, 0.7, 0.2]);
    },
  },
  bike: {
    size: [1.35, 0.95, 0.5],
    kind: 'solid',
    at: 'left',
    hold: 'two',
    make(k, o) {
      const c = shiny(o.color || '#c9483a', 0.35);
      const s = k.metal(STEEL, 0.3), R = 0.27;

      for (const x of [-0.42, 0.42]) {
        ringOf(k, R, 0.022, INK, [x, R + 0.022, 0]);
        ringOf(k, R - 0.022, 0.008, s, [x, R + 0.022, 0]);

        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * PI;
          rod(
            k, [x - Math.cos(a) * (R - 0.02), R + 0.022 - Math.sin(a) * (R - 0.02), 0],
            [x + Math.cos(a) * (R - 0.02), R + 0.022 + Math.sin(a) * (R - 0.02), 0], 0.0016, s, 4
          );
        }

        k.cyl(0.022, 0.022, 0.07, s, [x, R + 0.022, 0], [PI / 2, 0, 0]);
      }

      const y = R + 0.022, bb: V3 = [-0.04, y - 0.01, 0], seat: V3 = [-0.16, 0.66, 0];
      const headT: V3 = [0.3, 0.7, 0], headB: V3 = [0.33, 0.6, 0];
      for (const [a, b] of [[bb, seat], [seat, headT], [bb, headB], [headT, headB]] as [V3, V3][])
        rod(k, a, b, 0.017, c);

      for (const z of [-0.035, 0.035]) {
        rod(k, [bb[0], bb[1], z], [-0.42, y, z], 0.0095, c);
        rod(k, [seat[0], seat[1] - 0.03, z * 0.6], [-0.42, y, z], 0.0085, c);
        rod(k, [0.335, 0.59, z * 0.7], [0.42, y, z], 0.011, c);
      }

      rod(k, seat, [-0.185, 0.76, 0], 0.012, s);
      k.mesh(blob(0.115, 0.026, 0.06, 2.4, 9, (q, d) => { q.z *= 1 - 0.4 * Math.max(0, d.x); }), INK, [
        -0.17, 0.785, 0
      ]);
      rod(k, headT, [0.275, 0.84, 0], 0.012, s);
      tube(
        k, [[0.2, 0.85, -0.23], [0.28, 0.86, -0.1], [0.285, 0.85, 0], [0.28, 0.86, 0.1], [0.2, 0.85, 0.23]], 0.0115, s
      );
      for (const z of [-0.22, 0.22]) rod(k, [0.225, 0.852, z * 0.86], [0.175, 0.85, z * 1.06], 0.018, INK);
      ringOf(k, 0.07, 0.006, s, [bb[0], bb[1], 0.045]);
      for (const q of [-1, 1]) {
        rod(k, [bb[0], bb[1], q * 0.055], [bb[0] + q * 0.075, bb[1] - q * 0.1, q * 0.06], 0.008, s);
        k.box(0.07, 0.016, 0.06, INK, [bb[0] + q * 0.075, bb[1] - q * 0.1, q * 0.095], [0, 0, 0], 1);
      }
      rod(k, [-0.1, 0.27, -0.03], [-0.2, 0.01, -0.16], 0.009, s);
    },
  },
  guitar: {
    size: [0.4, 1.04, 0.24],
    kind: 'solid',
    at: 'left',
    hold: 'hang',
    make(k) {
      const g = new THREE.Group(), old = k.g;
      k.g = g;

      const body = (s: THREE.Shape, q = 1) => {
        s.moveTo(0, 0);
        s.bezierCurveTo(0.27 * q, 0, 0.21 * q, 0.2, 0.125 * q, 0.235);
        s.bezierCurveTo(0.17 * q, 0.31, 0.16 * q, 0.42, 0, 0.42);
        s.bezierCurveTo(-0.16 * q, 0.42, -0.17 * q, 0.31, -0.125 * q, 0.235);
        s.bezierCurveTo(-0.21 * q, 0.2, -0.27 * q, 0, 0, 0);
      };

      slab(k, s => body(s), 0.085, shiny('#8a4a26', 0.35), [0, 0.02, -0.045]);
      slab(k, s => body(s, 0.95), 0.006, shiny('#d9984e', 0.3), [0, 0.03, 0.043], [0, 0, 0], 0.002);
      k.cyl(0.046, 0.046, 0.004, '#2a1610', [0, 0.27, 0.053], [PI / 2, 0, 0], 28);
      ringOf(k, 0.051, 0.004, '#f0dcb0', [0, 0.27, 0.053]);
      k.box(0.1, 0.018, 0.012, '#3a2418', [0, 0.125, 0.058], [0, 0, 0], 1);
      k.box(0.046, 0.42, 0.024, '#4a2c1c', [0, 0.62, 0.044]);
      for (let i = 0; i < 9; i++) k.box(0.046, 0.002, 0.003, STEEL, [0, 0.45 + i * 0.041, 0.058]);
      k.box(0.066, 0.13, 0.018, '#8a4a26', [0, 0.895, 0.03], [-0.16, 0, 0], 1);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          k.ball(0.009, 0.011, 0.007, '#f1ead8', [s * 0.043, 0.86 + i * 0.036, 0.03 - i * 0.005]);
      for (let i = 0; i < 6; i++)
        rod(k, [-0.0165 + i * 0.0066, 0.125, 0.066], [-0.0165 + i * 0.0066, 0.835, 0.062], 0.0009, '#e9e4d4', 4);
      k.g = old;
      k.add(g, [0, 0.045, 0], [-0.2, 0, 0]);
      for (const s of [-1, 1]) {
        rod(k, [s * 0.05, 0.02, 0.09], [s * 0.05, 0.32, -0.1], 0.008, INK);
        rod(k, [s * 0.05, 0.02, 0.09], [s * 0.13, 0.015, 0.11], 0.008, INK);
      }
      rod(k, [0, 0.3, -0.09], [0, 0.015, -0.2], 0.008, INK);
    },
  },
  piano: {
    size: [1.44, 1.16, 0.95],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k) {
      const w = shiny('#4a2c20', 0.35), z = -0.18;
      k.box(1.42, 1.1, 0.34, w, [0, 0.56, z - 0.06], [0, 0, 0], 0);
      k.box(1.46, 0.035, 0.4, w, [0, 1.13, z - 0.05], [0, 0, 0], 1);
      k.box(1.42, 0.09, 0.3, w, [0, 0.68, z + 0.22]);
      k.box(1.3, 0.02, 0.15, '#f6f3ea', [0, 0.737, z + 0.29]);
      for (let i = 0; i < 30; i++) k.box(0.0018, 0.022, 0.15, '#8f8a80', [-0.63 + i * 0.0434, 0.7375, z + 0.29]);
      for (let i = 0; i < 30; i++)
        if (![2, 6].includes(i % 7)) k.box(0.022, 0.018, 0.09, INK, [-0.608 + i * 0.0434, 0.754, z + 0.255]);

      for (const s of [-1, 1]) {
        k.box(0.055, 0.68, 0.06, w, [s * 0.67, 0.34, z + 0.32]);
        k.box(0.055, 0.1, 0.34, w, [s * 0.695, 0.73, z + 0.22], [0, 0, 0], 1);
        k.cyl(0.018, 0.018, 0.1, '#f4efe0', [s * 0.5, 1.2, z - 0.02], [0, 0, 0], 12);
      }

      k.box(0.5, 0.012, 0.03, w, [0, 0.86, z + 0.13]);
      k.box(0.42, 0.28, 0.005, PAPER, [0, 1.0, z + 0.125], [-0.12, 0, 0]);
      for (let i = 0; i < 5; i++) k.box(0.34, 0.0025, 0.002, '#6b7078', [0, 0.92 + i * 0.045, z + 0.139 - i * 0.0054]);
      for (const x of [-0.06, 0, 0.06])
        k.box(0.03, 0.014, 0.08, k.metal('#c9a24a', 0.3), [x, 0.05, z + 0.14], [0, 0, 0], 1);
      k.box(0.62, 0.06, 0.28, '#6e2f34', [0, 0.45, 0.33], [0, 0, 0], 1);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) k.cyl(0.018, 0.014, 0.42, w, [a * 0.26, 0.21, 0.33 + b * 0.1], [0, 0, 0], 10);
    },
  },
  console: {
    size: [0.62, 0.1, 0.36],
    kind: 'solid',
    at: 'floor',
    hold: 'two',
    make(k) {
      k.box(0.3, 0.055, 0.22, '#e9e9ec', [-0.1, 0.03, -0.05], [0, 0.08, 0], 1);
      k.box(0.26, 0.01, 0.224, INK, [-0.1, 0.034, -0.05], [0, 0.08, 0]);
      k.box(0.05, 0.004, 0.003, k.emit('#7fd0ff', 1.5), [-0.03, 0.036, 0.062]);

      for (const [x, z, a, c] of [
        [0.19, 0.04, -0.4, '#3b4a78'], [0.02, 0.15, 0.3, '#b5483a']
      ] as [number, number, number, string][]) {
        const g = new THREE.Group(), old = k.g;
        k.g = g;
        k.mesh(blob(0.062, 0.018, 0.036, 2.8, 10), c, [0, 0.022, 0]);
        for (const s of [-1, 1]) {
          k.mesh(blob(0.021, 0.018, 0.04, 2.3, 7), c, [s * 0.052, 0.02, 0.028], [0, s * -0.3, 0]);
          k.cyl(0.011, 0.009, 0.014, INK, [s * 0.024, 0.042, 0.012], [0, 0, 0], 12);
        }
        for (let i = 0; i < 4; i++)
          k.ball(0.005, 0.004, 0.005, ['#f0c04c', '#6fb36a', '#e2664a', '#6fa9e0'][i], [
            0.045 + Math.sin((i * PI) / 2) * 0.012, 0.041, -0.01 + Math.cos((i * PI) / 2) * 0.012
          ]);
        k.g = old;
        k.add(g, [x, 0, z], [0, a, 0]);
      }

      tube(k, [[-0.05, 0.02, 0.06], [0.0, 0.006, 0.12], [0.1, 0.006, 0.06], [0.17, 0.01, 0.0]], 0.0035, INK);
    },
  },
  // furniture and machines
  tv: {
    size: [1.2, 1.02, 0.4],
    kind: 'solid',
    at: 'left',
    hold: 'two',
    wall: true,
    make(k, o) {
      const mounted = o.place === 'wall', y = mounted ? 0.32 : 0.74;
      const z = mounted ? 0.045 : 0;

      if (mounted) k.box(0.3, 0.2, 0.05, INK, [0, y, 0.02]);
      else {
        k.box(1.2, 0.36, 0.38, '#7a5138', [0, 0.2, 0], [0, 0, 0], 1);
        for (const s of [-1, 1]) {
          k.box(0.54, 0.24, 0.012, '#8d6246', [s * 0.29, 0.2, 0.19], [0, 0, 0], 1);
          k.ball(0.013, 0.013, 0.013, k.metal('#c9a24a'), [s * 0.06, 0.2, 0.205]);
        }
        k.box(0.32, 0.014, 0.18, INK, [0, 0.388, 0]);
        k.box(0.05, 0.08, 0.03, INK, [0, 0.42, 0]);
      }

      k.box(1.06, 0.62, 0.04, INK, [0, y, z], [0, 0, 0], 0);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 72;
      const x = c.getContext('2d')!, t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.15, 1.15, 1.2) });
      const screen = k.mesh(new THREE.PlaneGeometry(1.0, 0.565), m, [0, y + 0.005, z + 0.0215]);
      screen.castShadow = false;
      screen.userData.live = true;
      let next = 0, n = 0;

      const draw = () => {
        const p =
          [
            ['#2d5f86', '#e8b27a', '#24404f'], ['#7a3a3a', '#f0d9b0', '#3a2226'], ['#3f7a5a', '#cfe6d0', '#22382c'],
            ['#4a4a86', '#d8c6f0', '#26264a']
          ][n++ % 4];

        x.fillStyle = p[0];
        x.fillRect(0, 0, 128, 72);
        x.fillStyle = p[2];
        x.fillRect(0, 52, 128, 20);
        const q = 30 + ((n * 37) % 60);
        x.fillStyle = p[1];
        x.beginPath();
        x.arc(q, 32, 9, 0, 7);
        x.fill();
        x.fillRect(q - 13, 42, 26, 30);
        x.fillStyle = 'rgba(255,255,255,.85)';
        x.fillRect(8, 61, 60, 4);
        t.needsUpdate = true;
      };

      /** The weather: a map, a gray cloud with rain under it, and how cold it's going to be. */
      const weather = () => {
        x.fillStyle = '#3f8fc4';
        x.fillRect(0, 0, 128, 72);
        x.fillStyle = '#6fae5c';
        x.beginPath();
        for (const [i, [a, b]] of [
          [8, 14], [44, 8], [82, 12], [116, 9], [121, 30], [106, 46], [96, 62], [70, 55], [42, 60], [16, 48], [5, 30]
        ].entries()) i ? x.lineTo(a, b) : x.moveTo(a, b);
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,.55)';
        x.lineWidth = 1;
        for (const [a, b, d, e] of [[44, 9, 40, 58], [82, 13, 74, 55], [8, 32, 118, 31]]) {
          x.beginPath();
          x.moveTo(a, b);
          x.lineTo(d, e);
          x.stroke();
        }
        x.fillStyle = '#5b6672';
        for (const [a, b, r] of [[50, 27, 9], [62, 22, 12], [75, 27, 9], [62, 30, 11]]) {
          x.beginPath();
          x.arc(a, b, r, 0, 7);
          x.fill();
        }
        x.strokeStyle = '#d8f0ff';
        x.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          x.beginPath();
          x.moveTo(48 + i * 7, 42);
          x.lineTo(45 + i * 7, 51 + (i % 2) * 3);
          x.stroke();
        }
        x.fillStyle = '#ffd24a';
        x.beginPath();
        x.arc(105, 20, 7, 0, 7);
        x.fill();
        x.fillStyle = '#ffffff';
        x.font = '800 13px Atkinson, sans-serif';
        x.fillText('41\u00b0', 14, 32);
        x.fillText('58\u00b0', 92, 43);
        t.needsUpdate = true;
      };

      if (o.says === 'weather') {
        weather();
        return;
      }
      draw();

      return (dt) => {
        if ((next -= dt) < 0) {
          next = 1.6 + ((n * 7) % 5) * 0.6;
          draw();
        }
      };
    },
  },
  printer: {
    size: [0.66, 1.12, 0.6],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k) {
      k.box(0.6, 0.62, 0.54, '#d6d8d6', [0, 0.35, 0], [0, 0, 0], 1);
      for (let i = 0; i < 3; i++) {
        k.box(0.52, 0.13, 0.012, '#e6e7e4', [0, 0.16 + i * 0.16, 0.272], [0, 0, 0], 1);
        k.box(0.16, 0.016, 0.01, '#9aa0a3', [0, 0.195 + i * 0.16, 0.28]);
      }
      k.box(0.6, 0.1, 0.4, INK, [0, 0.72, -0.05], [0, 0, 0], 1);
      k.box(0.42, 0.012, 0.3, '#c5c9c8', [-0.02, 0.69, 0.05], [0.1, 0, 0]);
      k.box(0.21, 0.01, 0.27, PAPER, [-0.03, 0.705, 0.07], [0.1, 0.04, 0]);
      k.box(0.62, 0.14, 0.52, '#e1e3e0', [0, 0.84, 0], [0, 0, 0], 1);
      k.box(0.58, 0.05, 0.44, '#cfd2d0', [0, 0.94, -0.02], [0, 0, 0], 1);
      k.box(0.26, 0.012, 0.12, INK, [0.16, 0.925, 0.255], [0.7, 0, 0]);
      k.box(0.1, 0.004, 0.06, k.emit('#ffb46a', 1.2), [0.12, 0.932, 0.262], [0.7, 0, 0]);
      for (let i = 0; i < 3; i++)
        k.box(0.018, 0.008, 0.018, ['#6fb36a', '#e9e9e9', '#d2543d'][i], [0.2 + i * 0.03, 0.93, 0.262], [0.7, 0, 0]);
      for (const a of [-1, 1]) k.cyl(0.03, 0.03, 0.04, INK, [a * 0.24, 0.02, 0.2]);
    },
  },
  laptop: {
    size: [0.36, 0.25, 0.32],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    tray: true,
    make(k) {
      const s = k.metal('#b9bec2', 0.35);
      k.box(0.34, 0.014, 0.235, s, [0, 0.008, 0.03], [0, 0, 0], 0);
      k.box(0.3, 0.002, 0.11, INK, [0, 0.0158, -0.005]);
      k.box(0.1, 0.0015, 0.06, '#8f959a', [0, 0.0158, 0.095]);
      const g = new THREE.Group(), old = k.g;
      k.g = g;
      k.box(0.34, 0.22, 0.009, s, [0, 0.11, 0]);

      const m = picture(
        'laptop', 256, 160, (x, w, h) => {
          x.fillStyle = '#f3f5f6';
          x.fillRect(0, 0, w, h);
          x.fillStyle = '#3f6f86';
          x.fillRect(0, 0, w, 18);
          x.fillStyle = '#d7e2e8';
          x.fillRect(0, 18, 58, h);
          x.lineWidth = 3;
          scribble(x, 72, 40, 160, 7, 16, '#6a727a', 5);
          x.fillStyle = '#e2a63a';
          x.fillRect(196, 134, 42, 14);
        }, 1.05
      );

      const o = k.mesh(new THREE.PlaneGeometry(0.318, 0.198), m, [0, 0.112, 0.0052]);
      o.castShadow = false;
      k.g = old;
      k.add(g, [0, 0.012, -0.086], [-0.3, 0, 0]);
    },
  },
  whiteboard: {
    size: [1.6, 1.85, 0.5],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k, o) {
      const wall = o.place === 'wall', y = wall ? 0 : 0.78, s = k.metal(STEEL, 0.35);

      const m = picture('whiteboard' + (o.says || ''), 640, 400, (x, w, h) => {
        x.fillStyle = '#f6f8f7';
        x.fillRect(0, 0, w, h);
        x.lineWidth = 5;
        x.lineCap = 'round';

        if (o.says) {
          x.fillStyle = '#2f5b8c';
          x.font = '800 92px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif';
          o.says.split('\n').forEach((l, i) => x.fillText(l, 60, 160 + i * 116));
          return;
        }

        scribble(x, 40, 56, 210, 1, 30, '#2f5b8c', 3);
        scribble(x, 40, 110, 230, 5, 34, '#4a4f58', 6);
        x.strokeStyle = '#c9483a';
        x.beginPath();
        x.moveTo(330, 330);
        x.lineTo(330, 90);
        x.moveTo(330, 330);
        x.lineTo(600, 330);
        x.stroke();
        x.strokeStyle = '#3f8a5a';
        x.lineWidth = 7;
        x.beginPath();
        x.moveTo(345, 300);
        x.bezierCurveTo(430, 290, 470, 170, 590, 120);
        x.stroke();
        x.strokeStyle = '#c9483a';
        x.lineWidth = 5;
        x.beginPath();
        x.ellipse(560, 135, 48, 34, 0, 0, 7);
        x.stroke();
      });

      k.box(1.52, 0.98, 0.03, s, [0, y + 0.49, 0]);
      k.mesh(new THREE.PlaneGeometry(1.46, 0.91), m, [0, y + 0.49, 0.0165]);
      k.box(1.1, 0.02, 0.07, s, [0, y + 0.01, 0.05]);
      ['#2f5b8c', '#c9483a', '#3f8a5a'].forEach((c, i) => k.cyl(
        0.009, 0.009, 0.1, c, [-0.2 + i * 0.14, y + 0.03, 0.055], [0, 0, PI / 2], 10
      ));
      k.box(0.11, 0.03, 0.045, INK, [0.32, y + 0.036, 0.05], [0, 0, 0], 1);

      if (!wall)
        for (const q of [-1, 1]) {
          rod(k, [q * 0.72, 0.06, 0], [q * 0.72, 1.5, 0], 0.016, s);
          rod(k, [q * 0.72, 0.06, -0.22], [q * 0.72, 0.06, 0.22], 0.016, s);
          for (const z of [-0.22, 0.22]) k.ball(0.03, 0.03, 0.03, INK, [q * 0.72, 0.03, z]);
        }
    },
  },
  mirror: {
    size: [0.62, 1.66, 0.42],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k, o) {
      const wall = o.place === 'wall', g = new THREE.Group(), old = k.g;
      k.g = g;
      const glass = new THREE.MeshStandardMaterial({
        color: '#dfeaee',
        metalness: 1,
        roughness: 0.06,
        envMapIntensity: 1.5
      });
      k.box(0.6, wall ? 0.86 : 1.6, 0.035, '#7a5138', [0, wall ? 0.43 : 0.81, 0], [0, 0, 0], 1);
      const m = k.mesh(new THREE.PlaneGeometry(0.5, wall ? 0.76 : 1.48, 1, 1), glass, [0, wall ? 0.43 : 0.81, 0.0185]);
      m.castShadow = false;

      for (const [x, w, a] of [[-0.09, 0.05, 0.16], [0.03, 0.02, 0.12]])
        k.mesh(
          new THREE.PlaneGeometry(w, wall ? 0.7 : 1.3),
          new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: a, depthWrite: false }),
          [x, wall ? 0.43 : 0.83, 0.0195],
          [0, 0, -0.18]
        ).castShadow = false;

      k.g = old;
      k.add(g, [0, 0, wall ? 0 : 0.02], [wall ? 0 : -0.1, 0, 0]);
      if (!wall) for (const s of [-1, 1]) rod(k, [s * 0.24, 1.1, -0.1], [s * 0.24, 0.01, -0.3], 0.013, WOOD);
    },
  },
  fishtank: {
    size: [0.74, 0.5, 0.36],
    kind: 'solid',
    at: 'counter',
    hold: 'two',
    make(k) {
      k.box(0.72, 0.03, 0.34, INK, [0, 0.015, 0]);
      k.box(0.72, 0.045, 0.34, INK, [0, 0.475, 0]);
      const gl = clear('#bfe3ee', 0.17), w = clear('#58aec4', 0.3);
      k.box(0.7, 0.43, 0.32, gl, [0, 0.24, 0]).castShadow = false;
      k.box(0.68, 0.36, 0.3, w, [0, 0.22, 0]).castShadow = false;
      k.box(0.62, 0.006, 0.2, k.emit('#e4f6ff', 1.4), [0, 0.45, 0]);
      const r = rng(4);
      for (let i = 0; i < 46; i++)
        k.ball(0.016, 0.01, 0.016, ['#d8b98a', '#c79a68', '#e9dcc0'][i % 3], [
          (r() - 0.5) * 0.62, 0.038, (r() - 0.5) * 0.24
        ]);
      for (const [x, z, h] of [[-0.24, -0.05, 0.24], [-0.17, 0.04, 0.17], [0.22, -0.06, 0.28], [0.27, 0.03, 0.18]])
        for (let i = 0; i < 3; i++)
          k.mesh(blob(0.012, h / 2, 0.004, 2.2, 6), '#4f8f5a', [x + i * 0.014, 0.04 + h / 2, z], [
            0, i, (i - 1) * 0.16
          ]);
      k.mesh(blob(0.075, 0.05, 0.05, 2.4, 8), '#8f8a80', [0.05, 0.07, -0.05]);

      const fish = [['#ff8f3a', 0.0, 0.24, 1], ['#ffd05a', 2.1, 0.16, 0.8], ['#e25a7a', 4.0, 0.31, 0.7]].map((
        [c, a, y, s]: any
      ) => {
        const g = new THREE.Group(), old = k.g;
        g.userData.live = true;
        k.g.add(g);
        k.g = g;
        k.mesh(blob(0.034, 0.02, 0.011, 2.1, 8), c, [0, 0, 0]);
        k.mesh(blob(0.014, 0.02, 0.003, 2.2, 5), c, [-0.042, 0, 0]);
        k.ball(0.004, 0.004, 0.002, INK, [0.019, 0.005, 0.0095]);
        k.g = old;
        g.scale.setScalar(s);
        return { g, a, y };
      });

      const bub = [0, 1, 2, 3].map(i => {
        const b = k.ball(0.006, 0.006, 0.006, clear('#ffffff', 0.6), [0.12, 0.1, 0.05]);
        b.userData.live = true;
        b.castShadow = false;
        return { b, i };
      });

      return (_, t) => {
        for (const f of fish) {
          const q = t * 0.5 + f.a, x = Math.sin(q) * 0.23;
          f.g.position.set(x, f.y + 0.02 * Math.sin(t * 1.3 + f.a), Math.cos(q) * 0.07 + 0.02);
          f.g.rotation.y = Math.cos(q) > 0 ? 0.25 * Math.sin(t * 6 + f.a) : PI + 0.25 * Math.sin(t * 6 + f.a);
        }
        for (const { b, i } of bub) {
          const q = (t * 0.45 + i * 0.25) % 1;
          b.position.set(0.12 + 0.006 * Math.sin(t * 5 + i), 0.09 + q * 0.3, 0.05);
        }
      };
    },
  },
  tools: {
    size: [0.62, 0.34, 0.34],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    make(k) {
      const r = shiny('#c23f34', 0.4), s = k.metal(STEEL, 0.28);
      k.box(0.42, 0.13, 0.2, r, [0, 0.067, 0], [0, 0, 0], 1);
      for (const q of [-1, 1]) {
        k.box(0.4, 0.05, 0.1, r, [0, 0.185, q * 0.13], [0, 0, 0], 1);
        k.box(0.37, 0.02, 0.075, INK, [0, 0.205, q * 0.13]);
      }
      tube(k, [[-0.13, 0.14, 0], [-0.13, 0.3, 0], [0, 0.32, 0], [0.13, 0.3, 0], [0.13, 0.14, 0]], 0.011, INK);

      // A wrench, a hammer and a screwdriver
      rod(k, [-0.15, 0.222, 0.13], [0.03, 0.226, 0.13], 0.008, s);
      ringOf(k, 0.017, 0.007, s, [0.05, 0.226, 0.13], [PI / 2, 0, 0.6], PI * 1.55);
      rod(k, [-0.12, 0.225, -0.12], [0.1, 0.225, -0.13], 0.011, WOOD);
      k.box(0.03, 0.03, 0.095, INK, [0.11, 0.23, -0.13], [0, 0, 0], 1);
      rod(k, [0.24, 0.012, 0.14], [0.32, 0.012, 0.05], 0.013, MUSTARD);
      rod(k, [0.32, 0.012, 0.05], [0.38, 0.01, -0.02], 0.004, s);
    },
  },
  hammer: {
    size: [0.15, 0.33, 0.04],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.075, 0], out: 0.017 },
    make(k, o) {
      const build = () => {
        const steel = k.metal('#8d949a', 0.3);
        k.cyl(0.0145, 0.0165, 0.15, '#c23f34', [0, 0.075, 0], [0, 0, 0], 14);
        k.cyl(0.0105, 0.012, 0.16, WOOD, [0, 0.225, 0], [0, 0, 0], 12);
        k.box(0.034, 0.036, 0.034, steel, [0, 0.308, 0], [0, 0, 0], 1);
        k.cyl(0.0125, 0.0125, 0.03, steel, [0.03, 0.31, 0], [0, 0, PI / 2], 14);
        k.cyl(0.019, 0.019, 0.022, steel, [0.054, 0.31, 0], [0, 0, PI / 2], 18);
        for (const s of [-1, 1])
          tube(k, [[-0.01, 0.314, s * 0.008], [-0.045, 0.312, s * 0.01], [-0.078, 0.29, s * 0.014]], 0.0075, steel);
      };
      if (o.place === 'hand') return build();
      const g = new THREE.Group(), old = k.g;
      k.g = g;
      build();
      k.g = old;
      k.add(g, [0.16, 0.019, 0], [-PI / 2, 0, PI / 2]);
    },
  },
  /** A kid's bunk bed that's only half built: the bottom one stands there, the top one leans next to it. */
  bedparts: {
    size: [2.35, 1.55, 1.0],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k) {
      const wood = cloth('#d9b27c', 0.7, 0.06), dark = cloth('#b98d58', 0.75, 0.06), steel = k.metal(STEEL, 0.3);

      // the bottom half, with pegs where the top one goes
      for (const x of [-0.3, 1.14])
        for (const z of [-0.38, 0.38]) {
          k.box(0.07, 0.72, 0.07, wood, [x, 0.36, z], [0, 0, 0], 1);
          k.cyl(0.011, 0.011, 0.09, steel, [x, 0.765, z], [0, 0, 0], 10);
        }
      for (const z of [-0.38, 0.38]) k.box(1.4, 0.13, 0.035, wood, [0.42, 0.25, z], [0, 0, 0], 1);
      for (const x of [-0.3, 1.14]) for (const y of [0.3, 0.6]) k.box(0.035, 0.1, 0.72, wood, [x, y, 0], [0, 0, 0], 1);
      k.mesh(blob(0.69, 0.08, 0.355, 7, 14), cloth('#f3efe4', 0.95, 0.05), [0.42, 0.37, 0]);
      k.mesh(blob(0.46, 0.05, 0.375, 6, 18, (q, d) => { q.y += 0.01 * Math.sin(d.x * 8) * Math.cos(d.z * 5); }),
        cloth('#e08a5a', 0.95, 0.1), [0.67, 0.425, 0.0]);
      k.box(0.12, 0.105, 0.755, '#f6e2b8', [0.23, 0.427, 0], [0, 0, 0], 1);
      k.mesh(blob(0.14, 0.055, 0.25, 3, 10), cloth('#fbf8ee', 0.95, 0.05), [-0.08, 0.475, 0]);
      const seat = new THREE.Group(), old = k.g;
      k.g = seat;
      bear(k, '#a9744a', 1.05);
      k.g = old;
      k.add(seat, [0.42, 0.455, 0.06], [-0.06, 0.12, 0]);

      // the top half, up on its end
      const top = new THREE.Group();
      k.g = top;
      for (const s of [-1, 1]) k.box(0.055, 1.46, 0.1, wood, [s * 0.36, 0.73, 0], [0, 0, 0], 1);
      for (const y of [0.05, 1.41]) k.box(0.7, 0.09, 0.09, wood, [0, y, 0], [0, 0, 0], 1);
      for (let i = 0; i < 8; i++) k.box(0.68, 0.06, 0.016, dark, [0, 0.21 + i * 0.152, 0.012]);
      k.g = old;
      k.add(top, [-0.86, 0, -0.2], [-0.17, 0.12, 0]);

      // what's left over on the floor
      k.box(0.24, 0.003, 0.17, '#fbfaf5', [-0.55, 0.002, 0.4], [0, 0.3, 0]);
      for (let i = 0; i < 7; i++)
        k.cyl(0.006, 0.006, 0.035, steel, [-0.95 + i * 0.045, 0.007, 0.42 + (i % 3) * 0.04], [PI / 2, 0, i], 7);
    },
  },
  /** The same bed once somebody has put it together. */
  bunkbed: {
    size: [1.55, 1.7, 0.95],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k) {
      const wood = cloth('#d9b27c', 0.7, 0.06);
      for (const x of [-0.72, 0.72])
        for (const z of [-0.38, 0.38]) k.box(0.07, 1.66, 0.07, wood, [x, 0.83, z], [0, 0, 0], 1);
      for (const [y, c] of [[0.25, '#e08a5a'], [1.12, '#5f9aa3']] as [number, string][]) {
        for (const z of [-0.38, 0.38]) k.box(1.4, 0.13, 0.035, wood, [0, y, z], [0, 0, 0], 1);
        for (const x of [-0.72, 0.72])
          for (const up of [0.05, 0.38]) k.box(0.035, 0.1, 0.72, wood, [x, y + up, 0], [0, 0, 0], 1);
        k.mesh(blob(0.69, 0.08, 0.355, 7, 14), cloth('#f3efe4', 0.95, 0.05), [0, y + 0.12, 0]);
        k.mesh(blob(0.46, 0.05, 0.375, 6, 18, (q, d) => { q.y += 0.01 * Math.sin(d.x * 8) * Math.cos(d.z * 5); }),
          cloth(c, 0.95, 0.1), [0.25, y + 0.175, 0]);
        k.mesh(blob(0.14, 0.055, 0.25, 3, 10), cloth('#fbf8ee', 0.95, 0.05), [-0.5, y + 0.225, 0]);
      }

      // the rail on top and the ladder
      k.box(0.95, 0.09, 0.03, wood, [-0.21, 1.42, 0.38], [0, 0, 0], 1);
      for (const x of [-0.62, 0.2]) k.box(0.05, 0.22, 0.03, wood, [x, 1.3, 0.38], [0, 0, 0], 1);
      for (const x of [0.36, 0.62]) k.box(0.045, 1.4, 0.03, wood, [x, 0.7, 0.44], [0, 0, 0], 1);
      for (let i = 0; i < 4; i++) k.box(0.26, 0.045, 0.03, wood, [0.49, 0.3 + i * 0.27, 0.44], [0, 0, 0], 1);
      const seat = new THREE.Group(), old = k.g;
      k.g = seat;
      bear(k, '#a9744a', 1.05);
      k.g = old;
      k.add(seat, [-0.02, 0.45, 0.08], [-0.06, 0.12, 0]);
    },
  },
  /** A key rack on the wall. The keys are there, the lanyard's there, and the one in the middle is empty. */
  hook: {
    size: [0.42, 0.3, 0.07],
    kind: 'solid',
    at: 'wall',
    hold: 'one',
    wall: true,
    make(k, o) {
      const brass = k.metal('#c9a24a', 0.3);
      k.box(0.42, 0.12, 0.016, WOOD, [0, 0.24, 0.008], [0, 0, 0], 1);
      for (const x of [-0.14, 0, 0.14]) {
        rod(k, [x, 0.215, 0.016], [x, 0.21, 0.05], 0.0065, brass);
        rod(k, [x, 0.21, 0.05], [x, 0.232, 0.06], 0.0065, brass);
      }
      const words = o.says || '';
      if (words) {
        const label = picture('hook-' + words, 240, 70, (x, w, h) => {
          x.fillStyle = '#fdf6cf';
          x.fillRect(0, 0, w, h);
          x.fillStyle = '#c23f34';
          x.font = `800 ${Math.min(50, 400 / words.length)}px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif`;
          x.textAlign = 'center';
          x.fillText(words, w / 2, 52);
        });
        k.mesh(new THREE.PlaneGeometry(0.125, 0.0365), label, [0, 0.268, 0.0172]);
      }

      // keys on the left
      ringOf(k, 0.02, 0.003, STEEL, [-0.14, 0.19, 0.045], [0, 0.3, 0]);
      for (const s of [-1, 0, 1]) {
        const a = s * 0.22;
        k.box(0.013, 0.05, 0.003, s ? STEEL : brass, [-0.14 + Math.sin(a) * 0.045, 0.145, 0.045], [0, 0, a]);
        k.cyl(0.013, 0.013, 0.004, s ? STEEL : brass, [-0.14 + Math.sin(a) * 0.025, 0.17, 0.045], [PI / 2, 0, 0], 14);
      }

      // a lanyard on the right
      tube(k, [[0.14, 0.215, 0.05], [0.115, 0.13, 0.04], [0.14, 0.055, 0.035], [0.165, 0.13, 0.04]], 0.0045, TEAL, true);
      k.box(0.05, 0.066, 0.004, CREAM, [0.14, 0.03, 0.036], [0, 0, 0.05]);
    },
  },
  /** A night table, and the bottom drawer isn't all the way shut. */
  drawer: {
    size: [0.52, 0.475, 0.5],
    kind: 'solid',
    at: 'left',
    hold: 'two',
    make(k, o) {
      const c = o.color || '#a9784e', m = cloth(c, 0.7, 0.07), brass = k.metal('#c9a24a', 0.3);
      const dark = new THREE.Color(c).multiplyScalar(0.35).getStyle();
      for (const s of [-1, 1]) k.box(0.025, 0.43, 0.38, m, [s * 0.2375, 0.24, 0]);
      k.box(0.52, 0.03, 0.41, m, [0, 0.46, 0], [0, 0, 0], 1);
      k.box(0.5, 0.025, 0.38, m, [0, 0.04, 0]);
      k.box(0.45, 0.4, 0.012, dark, [0, 0.245, -0.18]);
      k.box(0.45, 0.02, 0.36, m, [0, 0.252, 0]);
      for (const s of [-1, 1]) for (const z of [-0.15, 0.15]) k.cyl(0.018, 0.014, 0.05, m, [s * 0.21, 0.02, z]);
      const front = (y: number, out: number) => {
        k.box(0.445, 0.172, 0.022, m, [0, y, 0.182 + out], [0, 0, 0], 1);
        k.ball(0.016, 0.016, 0.014, brass, [0, y, 0.202 + out]);
        if (!out) return;

        // the inside of the one that's open
        for (const s of [-1, 1]) k.box(0.012, 0.13, 0.33, '#c9a57c', [s * 0.21, y, out + 0.01]);
        k.box(0.42, 0.01, 0.33, '#c9a57c', [0, y - 0.065, out + 0.01]);
        k.box(0.42, 0.1, 0.3, dark, [0, y - 0.03, out - 0.09]);
      };
      front(0.352, 0);
      front(0.155, 0.12);
    },
  },
  boxes: {
    size: [0.95, 0.86, 0.62],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k, o) {
      if (o.place === 'hand' || o.place === 'table' || o.place === 'counter' || o.place === 'bed') {
        cardboard(k, 0.4, 0.24, 0.3, [0, 0, 0], 0, true);
        mug(k, TEAL, [-0.11, 0.18, 0.05]);
        k.box(0.03, 0.2, 0.14, RED, [0.05, 0.25, -0.03], [0, 0.2, 0.1]);
        k.box(0.028, 0.19, 0.14, MUSTARD, [0.09, 0.245, -0.03], [0, 0.1, 0.06]);
        k.ball(0.05, 0.07, 0.05, '#6f9a54', [0.0, 0.29, 0.07]);
        return;
      }

      cardboard(k, 0.5, 0.38, 0.42, [-0.2, 0, 0], 0.08, false, 'KITCHEN');
      cardboard(k, 0.42, 0.32, 0.38, [0.28, 0, 0.05], -0.16, true);
      cardboard(k, 0.4, 0.3, 0.34, [-0.16, 0.385, -0.02], -0.1, false, 'BOOKS');
    },
  },
  /** Moving boxes that haven't been unpacked in four years, or have: four of them flat, one still taped shut. */
  flatboxes: {
    size: [1.5, 0.36, 1.0],
    kind: 'solid',
    at: 'floor',
    hold: 'two',
    make(k) {
      const c = '#b98a5a', dark = '#8f6638';
      const board = (key: string, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void) => picture(
        'flatbox' + key, 440, 300, (x, w, h) => {
          x.fillStyle = c;
          x.fillRect(0, 0, w, h);
          x.strokeStyle = dark;
          x.lineWidth = 4;
          x.strokeRect(3, 3, w - 6, h - 6);
          x.setLineDash([14, 9]);
          for (const q of [0.24, 0.76]) {
            x.beginPath();
            x.moveTo(0, h * q);
            x.lineTo(w, h * q);
            x.stroke();
          }
          x.setLineDash([]);
          x.fillStyle = '#2f241b';
          x.textAlign = 'center';
          x.font = '800 62px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif';
          x.fillText('DAYTON', w / 2, 128);
          x.strokeStyle = '#2f241b';
          x.lineWidth = 8;
          x.beginPath();
          x.moveTo(w * 0.24, 122);
          x.lineTo(w * 0.77, 96);
          x.stroke();
          draw(x, w, h);
        });
      const plain = board('plain', () => { });
      const sale = board('sale', (x, w) => {
        x.fillStyle = '#c4261d';
        x.fillText('YARD SALE', w / 2, 208);
      });
      const truck = board('truck', (x, w) => {
        x.lineWidth = 7;
        x.strokeStyle = '#2f5b8c';
        x.strokeRect(w * 0.3, 156, 104, 56);
        x.strokeRect(w * 0.3 + 104, 178, 46, 34);
        x.strokeStyle = '#c4261d';
        for (const q of [0.38, 0.6]) {
          x.beginPath();
          x.arc(w * q, 217, 14, 0, 7);
          x.stroke();
        }
      });
      const pieces: [THREE.Material, number, number, number, number][] = [
        [plain, -0.28, 0.006, -0.2, 0.12], [sale, -0.2, 0.018, 0.06, -0.16], [plain, 0.12, 0.03, -0.24, 0.3],
        [truck, 0.16, 0.042, 0.18, 0.05]
      ];
      for (const [m, x, y, z, ry] of pieces) {
        const g = new THREE.Group(), old = k.g;
        k.g = g;
        k.box(0.66, 0.01, 0.45, c, [0, 0, 0]);
        k.mesh(new THREE.PlaneGeometry(0.655, 0.445), m, [0, 0.0054, 0], [-PI / 2, 0, 0]);
        k.g = old;
        k.add(g, [x, y, z], [0, ry, 0]);
      }

      // the one that's still packed
      const label = picture('classroombox', 300, 130, (x, w, h) => {
        x.fillStyle = c;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#2f241b';
        x.textAlign = 'center';
        x.font = '800 42px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif';
        x.fillText('REMY', w / 2, 52);
        x.fillText('CLASSROOM', w / 2, 104);
      });
      const box = new THREE.Group(), old = k.g;
      k.g = box;
      k.box(0.44, 0.3, 0.34, c, [0, 0.15, 0]);
      k.box(0.055, 0.004, 0.344, '#d9c79a', [0, 0.301, 0]);
      k.box(0.055, 0.09, 0.004, '#d9c79a', [0, 0.257, 0.171]);
      k.mesh(new THREE.PlaneGeometry(0.34, 0.147), label, [0, 0.12, 0.1712]);
      k.g = old;
      k.add(box, [0.56, 0, -0.06], [0, -0.22, 0]);
    },
  },
  cages: {
    size: [1.02, 0.5, 0.42],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k) {
      const live: Live[] = [];
      [[-0.26, '#3f7f86'], [0.26, '#c9574a']].forEach(([x, c]: any, n) => {
        k.box(0.46, 0.085, 0.38, c, [x, 0.043, 0], [0, 0, 0], 1);
        k.box(0.42, 0.02, 0.34, '#e6cf9a', [x, 0.088, 0], [0, 0, 0], 1);
        for (let i = 0; i < 12; i++)
          for (const z of [-0.17, 0.17])
            k.cyl(0.0028, 0.0028, 0.32, STEEL, [x - 0.2 + i * 0.0364, 0.24, z], [0, 0, 0], 5);
        for (let i = 0; i < 9; i++)
          for (const q of [-0.21, 0.21])
            k.cyl(0.0028, 0.0028, 0.32, STEEL, [x + q, 0.24, -0.16 + i * 0.04], [0, 0, 0], 5);
        for (let i = 0; i < 12; i++) k.box(0.005, 0.005, 0.34, STEEL, [x - 0.2 + i * 0.0364, 0.402, 0]);
        k.box(0.44, 0.012, 0.36, c, [x, 0.41, 0]);
        tube(k, [[x - 0.05, 0.41, 0], [x - 0.04, 0.46, 0], [x + 0.04, 0.46, 0], [x + 0.05, 0.41, 0]], 0.006, c);
        const w = new THREE.Group();
        w.position.set(x + 0.11, 0.21, -0.08);
        w.userData.live = true;
        k.g.add(w);
        const old = k.g;
        k.g = w;
        ringOf(k, 0.075, 0.006, '#e9e4d8', [0, 0, 0.02]);
        ringOf(k, 0.075, 0.006, '#e9e4d8', [0, 0, -0.02]);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * PI * 2;
          k.box(0.012, 0.004, 0.05, '#e9e4d8', [Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0], [0, 0, a + PI / 2]);
        }
        k.g = old;
        const h = new THREE.Group();
        h.userData.live = true;
        k.g.add(h);
        k.g = h;
        const f = n ? '#c98a4a' : '#e9dcc4';
        k.mesh(blob(0.052, 0.04, 0.038, 2.1, 9), f, [0, 0.04, 0]);
        k.mesh(blob(0.032, 0.03, 0.03, 2.1, 8), f, [0.05, 0.048, 0]);
        for (const s of [-1, 1]) {
          k.ball(0.01, 0.011, 0.005, '#d9a08a', [0.045, 0.078, s * 0.018]);
          k.ball(0.0045, 0.0045, 0.0045, INK, [0.072, 0.056, s * 0.014]);
        }
        k.ball(0.004, 0.004, 0.004, '#c97a7a', [0.082, 0.047, 0]);
        k.g = old;

        live.push((_, t) => {
          w.rotation.z -= (n ? 0 : 0.09);
          const q = t * 0.35 + n * 2;
          h.position.set(
            x - 0.07 + 0.07 * Math.sin(q),
            0.095 + (n ? 0 : 0.0) + 0.004 * Math.abs(Math.sin(t * 9)),
            0.06
          );
          h.rotation.y = Math.cos(q) > 0 ? 0 : PI;
        });
      });
      return many(...live);
    },
  },
  tree: {
    size: [1.15, 1.95, 1.15],
    kind: 'solid',
    at: 'back',
    hold: 'two',
    make(k) {
      k.cyl(0.05, 0.06, 0.24, '#5a3a28', [0, 0.12, 0]);
      k.cyl(0.17, 0.13, 0.16, RED, [0, 0.08, 0], [0, 0, 0], 22);
      const g = cloth('#2f6a48', 0.95, 0.12);

      for (let i = 0; i < 5; i++) {
        const r = 0.54 - i * 0.092, y = 0.38 + i * 0.3;
        const c = k.mesh(new THREE.ConeGeometry(r, 0.52, 26, 5), g, [0, y + 0.12, 0]);
        const P = c.geometry.getAttribute('position');

        for (let j = 0; j < P.count; j++) {
          const a = Math.atan2(P.getZ(j), P.getX(j));
          const q = 1 + 0.075 * Math.sin(a * 11 + i * 2) * (0.5 - P.getY(j));
          P.setX(j, P.getX(j) * q);
          P.setZ(j, P.getZ(j) * q);
        }

        c.geometry.computeVertexNormals();
      }

      const cs = ['#ff7a6a', '#ffd67a', '#7ad0ff', '#b8f0a0', '#ff9ad0'];
      const bulbs = cs.map(c => k.emit(c, 1.5));
      const tw = bulbs.map(b => b.color.clone());
      for (let i = 0; i < 70; i++) {
        const q = i / 70, a = q * 34, r = 0.52 * (1 - q) + 0.03, y = 0.3 + q * 1.42;
        k.ball(0.0135, 0.0165, 0.0135, bulbs[i % 5], [Math.sin(a) * r, y, Math.cos(a) * r]).castShadow = false;
      }

      for (let i = 0; i < 24; i++) {
        const q = i / 24, a = q * 29 + 1, r = 0.5 * (1 - q) + 0.05, y = 0.34 + q * 1.3;
        k.ball(0.036, 0.036, 0.036, k.metal(['#c23f34', '#e0b04a', '#d5dadd', '#3f7f86'][i % 4], 0.22), [
          Math.sin(a) * r, y - 0.03, Math.cos(a) * r
        ]);
      }

      slab(
        k, s => {
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * PI * 2 + PI / 2, r = i % 2 ? 0.034 : 0.085;
            i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          }
        }, 0.018, k.emit('#ffd67a', 1.25), [0, 1.88, -0.009]
      );

      gift(k, 0.24, 0.17, '#3f7f86', '#f0cf6a', [-0.44, 0, 0.36], 0.4);
      gift(k, 0.2, 0.22, '#c23f34', '#f4efe2', [0.36, 0, 0.46], -0.3);
      gift(k, 0.28, 0.12, '#e0b04a', '#8a3a3a', [0.0, 0, 0.56], 0.15);
      return (_, t) => bulbs.forEach((b, i) => b.color.copy(tw[i]).multiplyScalar(
        0.55 + 0.5 * Math.max(0, Math.sin(t * 2.2 + i * 1.26))
      ));
    },
  },
  balloons: {
    size: [0.9, 2.0, 0.8],
    kind: 'solid',
    at: 'right',
    hold: 'one',
    grip: { p: [0, 0.1, 0], out: 0.004 },
    make(k, o) {
      const cs = ['#d9534a', '#f0c04c', '#4f97b5', '#8a6fc0', '#6fb36a'];
      const B: { g: THREE.Group; n: number }[] = [];
      const held = o.place === 'hand';
      if (!held) gift(k, 0.12, 0.09, '#c23f34', '#f4efe2', [0, 0, 0]);

      [[-0.2, 1.42, 0.02], [0.21, 1.5, 0.05], [0.0, 1.72, -0.08], [-0.13, 1.25, 0.2], [0.17, 1.22, -0.16]].forEach((
        [x, y, z],
        i
      ) => {
        const g = new THREE.Group(), old = k.g;
        g.userData.live = true;
        k.g.add(g);
        k.g = g;

        const m = new THREE.MeshPhysicalMaterial({
          color: cs[i],
          roughness: 0.22,
          clearcoat: 0.7,
          transparent: true,
          opacity: 0.94
        });

        k.mesh(blob(0.135, 0.165, 0.135, 2.05, 14, (q, d) => {
          if (d.y < 0) {
            q.x *= 1 + 0.22 * d.y;
            q.z *= 1 + 0.22 * d.y;
          }
        }), m, [x, y, z]);

        k.mesh(new THREE.ConeGeometry(0.016, 0.026, 8), cs[i], [x, y - 0.172, z]);
        tube(
          k, [[x, y - 0.18, z], [x * 0.7 + 0.02, y * 0.62, z * 0.7], [x * 0.25, y * 0.3, z * 0.25], [0, 0.1, 0]],
          0.0018, '#e9e4d8'
        );
        k.g = old;
        B.push({ g, n: i });
      });

      return (_, t) => B.forEach(({ g, n }) => {
        g.rotation.set(0.03 * Math.sin(t * 0.8 + n * 1.7), 0, 0.035 * Math.sin(t * 0.67 + n * 2.3));
        g.position.y = 0.012 * Math.sin(t * 1.1 + n);
      });
    },
  },
  dog: {
    size: [0.4, 0.8, 0.62],
    kind: 'solid',
    at: 'floor',
    hold: 'arms',
    grip: { p: [0, 0, 0], s: 0.6 },
    make: (k, o) => animal(k, o.color || '#a8703f', '#ecd9ba', false)
  },
  olddog: {
    size: [0.95, 0.36, 0.5],
    kind: 'solid',
    at: 'floor',
    hold: 'arms',
    make(k, o) {
      // Biscuit: fourteen, gray around the nose, lying on his blanket
      const c = o.color || '#b98a55', f = cloth(c, 0.96, 0.1);
      const g = cloth('#d9cfbf', 0.96, 0.08);
      const dk = cloth(new THREE.Color(c).multiplyScalar(0.7).getStyle(), 0.96, 0.1);
      k.mesh(blob(0.52, 0.018, 0.3, 4, 12, (q, d) => { q.y += 0.006 * Math.sin(d.x * 9); }), '#6f8fa0', [0, 0.018, 0]);
      const body = k.mesh(blob(0.27, 0.115, 0.15, 2.3, 14, (q, d) => { q.y -= 0.02 * d.x; }), f, [0.08, 0.15, -0.02]);
      body.userData.live = true;
      k.mesh(blob(0.11, 0.1, 0.12, 2.3, 10), f, [0.27, 0.125, 0.04]);
      for (const z of [-0.06, 0.09])
        k.mesh(blob(0.12, 0.028, 0.034, 2.4, 8), z > 0 ? g : f, [-0.24, 0.06, z + 0.04], [0, 0.12, 0]);
      k.mesh(blob(0.1, 0.03, 0.036, 2.4, 8), f, [0.26, 0.06, 0.2], [0, 0.7, 0]);
      const h = new THREE.Group();
      h.position.set(-0.26, 0.17, 0.03);
      h.rotation.set(0.05, -0.55, 0.06);
      h.userData.live = true;
      k.g.add(h);
      const old = k.g;
      k.g = h;
      k.mesh(blob(0.105, 0.088, 0.095, 2.4, 11), f, [0, 0, 0]);
      k.mesh(blob(0.08, 0.045, 0.055, 2.4, 9), g, [-0.11, -0.03, 0]);
      k.mesh(blob(0.017, 0.016, 0.022, 2.1, 6), INK, [-0.183, -0.012, 0]);

      for (const s of [-1, 1]) {
        k.mesh(blob(0.06, 0.078, 0.016, 2.3, 8), dk, [0.045, -0.02, s * 0.1], [s * 0.18, 0, 0.35]);
        ringOf(k, 0.012, 0.0032, '#2a1a12', [-0.082, 0.026, s * 0.052], [0, s * 0.8 - PI / 2, PI], PI);
        k.mesh(blob(0.02, 0.008, 0.014, 2, 5), g, [-0.074, 0.054, s * 0.045]);
      }

      k.g = old;
      const t0 = new THREE.Group();
      t0.position.set(0.36, 0.09, -0.04);
      t0.userData.live = true;
      k.g.add(t0);
      k.g = t0;
      for (let i = 0; i < 6; i++)
        k.ball(0.026 - i * 0.002, 0.024 - i * 0.002, 0.03, f, [0.03 + i * 0.028, -0.02 + 0.003 * i, i * 0.022]);
      k.g = old;

      return (_, t) => {
        body.scale.set(1, 1 + 0.035 * Math.sin(t * 1.25), 1 + 0.02 * Math.sin(t * 1.25));
        h.position.y = 0.17 + 0.003 * Math.sin(t * 1.25 + 0.5);
        t0.rotation.y = Math.max(0, Math.sin(t * 0.5) - 0.55) * Math.sin(t * 7) * 0.7;
      };
    },
  },
  cat: {
    size: [0.3, 0.5, 0.42],
    kind: 'solid',
    at: 'floor',
    hold: 'arms',
    grip: { p: [0, 0, 0], s: 0.85 },
    make: (k, o) => animal(k, o.color || '#d98f4a', '#f7ecdb', true)
  },
};
