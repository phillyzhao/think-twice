import * as THREE from 'three';
import { defaultPlayer, lookFor } from '../data/cast';
import { rng } from '../core/dom';
import { blob, Puppet } from './puppet';
import { CarSeat, cloth, fuse, Kit } from './kit';
import { canvasTex } from './looks';
import { seat } from './homes';
import { leafy, print, shade } from './parts';
import type { B, SetOpt } from './sets';
import { put } from './things';

/**
 * You're in this car. You sit on the + side, behind the wheel, and look over at whoever is next to you. The road, the
 * houses and the street lamps go by outside. x is across, +z is where the car is going. With `prop: cab` you sit in the
 * back and somebody else drives.
 */
const PI = Math.PI, DX = 0.8, PX = 0, MID = 0.4, GROUND = -0.32, INK = '#1d1f24';
const v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);

function road(k: Kit) {
  const t = canvasTex('road', 512, 512, (x, s) => {
    const r = rng(2);
    x.fillStyle = '#47494d';
    x.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      x.fillStyle = r() > 0.5 ? '#54575b' : '#3a3c40';
      x.fillRect(r() * s, r() * s, 1.8, 1.8);
    }

    for (const q of [0.22, 0.4, 0.62, 0.8]) {
      const g = x.createLinearGradient((q - 0.05) * s, 0, (q + 0.05) * s, 0);
      g.addColorStop(0, 'rgba(20,20,24,0)');
      g.addColorStop(0.5, 'rgba(20,20,24,.28)');
      g.addColorStop(1, 'rgba(20,20,24,0)');
      x.fillStyle = g;
      x.fillRect((q - 0.05) * s, 0, 0.1 * s, s);
    }

    x.fillStyle = '#d9b84a';
    for (let i = 0; i < 4; i++) x.fillRect(s * 0.505, i * s / 4, s * 0.012, s / 8);
    x.fillStyle = '#d9d6cc';
    x.fillRect(s * 0.035, 0, s * 0.012, s);
    x.fillRect(s * 0.955, 0, s * 0.012, s);
  }).clone();

  t.repeat.set(1, 6);
  t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
  const o = k.mesh(new THREE.PlaneGeometry(8.4, 72), m, [1.9, GROUND, 0], [-PI / 2, 0, 0], 1, false);
  o.userData.live = o.userData.loose = true;
  return t;
}

export const CARS: Record<string, B> = {
  car(k, o) {
    const cab = o.prop === 'cab';
    const paint = cab ? '#dba63c' : ['#a4513f', '#4b6a7c', '#6f7d5c'][o.seed % 3];

    const shell = new THREE.MeshPhysicalMaterial({
      color: paint,
      roughness: 0.38,
      metalness: 0.25,
      clearcoat: 0.7,
      clearcoatRoughness: 0.25
    });

    const fabric = cloth('#6b5a50', 0.9, 0.1);
    const trim = cloth('#34363c', 0.62, 0.05);
    const soft = cloth('#4a4d54', 0.8, 0.05);
    const head = cloth('#a9a499', 0.95, 0.06);
    const chrome = k.metal('#b9bfc2', 0.25), wash = o.prop === 'carwash';

    // Seats
    const chair = (x: number) => {
      k.mesh(blob(0.25, 0.1, 0.26, 3, 10), fabric, [x, 0.3, 0.05]);
      k.mesh(blob(0.24, 0.35, 0.085, 3, 10), fabric, [x, 0.68, -0.25], [-0.17, 0, 0]);
      for (const s of [-1, 1]) k.mesh(blob(0.05, 0.3, 0.1, 2.8, 8), soft, [x + s * 0.21, 0.66, -0.2], [-0.17, 0, 0]);
      k.mesh(blob(0.125, 0.085, 0.055, 3, 8), fabric, [x, 1.13, -0.34], [-0.1, 0, 0]);
      for (const s of [-1, 1]) k.cyl(0.008, 0.008, 0.12, chrome, [x + s * 0.05, 1.03, -0.325], [0, 0, 0], 7);
    };

    chair(PX);
    chair(DX);
    k.mesh(blob(0.78, 0.11, 0.26, 4, 12), fabric, [MID, 0.3, -1.02]);
    k.mesh(blob(0.78, 0.33, 0.09, 4, 12), fabric, [MID, 0.68, -1.32], [-0.16, 0, 0]);
    for (const x of [PX, DX]) k.mesh(blob(0.12, 0.07, 0.05, 3, 7), fabric, [x, 1.06, -1.4], [-0.1, 0, 0]);
    k.box(1.76, 0.05, 3.1, trim, [MID, 0.1, -0.2]);

    // The middle: shifter, two cups, the armrest
    k.box(0.17, 0.24, 0.86, trim, [MID, 0.26, 0.2], [0, 0, 0], 1);
    k.box(0.16, 0.09, 0.32, soft, [MID, 0.43, -0.06], [0, 0, 0], 1);
    k.cyl(0.011, 0.014, 0.13, chrome, [MID, 0.44, 0.42], [0.2, 0, 0], 9);
    k.mesh(blob(0.026, 0.034, 0.026, 2.4, 7), INK, [MID, 0.515, 0.435]);
    put(k, 'coffee', [MID - 0.035, 0.375, 0.24], 0.6, 0.92, { color: '#efe9dc' });
    k.cyl(0.03, 0.026, 0.11, '#efe9dc', [MID + 0.045, 0.43, 0.2]);
    k.cyl(0.032, 0.032, 0.014, INK, [MID + 0.045, 0.488, 0.2]);

    // The dashboard
    k.mesh(blob(0.9, 0.1, 0.24, 5, 16, (q, d) => { q.y -= 0.05 * Math.max(0, -d.z) ** 2; }), trim, [MID, 0.755, 0.94]);
    k.box(1.66, 0.3, 0.12, soft, [MID, 0.58, 0.83], [0.12, 0, 0], 1);
    k.box(0.46, 0.16, 0.02, trim, [PX, 0.56, 0.765], [0.12, 0, 0], 1);
    k.box(0.1, 0.016, 0.02, chrome, [PX, 0.62, 0.752], [0.12, 0, 0], 1);
    const dial = k.glows(new THREE.MeshBasicMaterial({ color: '#ffb46a' }), 1.05, 0.4);
    const screen = k.glows(new THREE.MeshBasicMaterial({ color: '#7fc4e6' }), 0.85, 0.5);
    k.box(0.25, 0.14, 0.02, INK, [MID, 0.745, 0.7], [-0.14, 0, 0], 1);
    k.box(0.22, 0.11, 0.004, screen, [MID, 0.747, 0.6885], [-0.14, 0, 0]);
    k.box(0.12, 0.012, 0.004, dial, [MID, 0.72, 0.689], [-0.14, 0, 0]);
    for (let i = 0; i < 3; i++) {
      k.cyl(0.02, 0.022, 0.025, INK, [MID - 0.08 + i * 0.08, 0.6, 0.755], [PI / 2 + 0.1, 0, 0], 16);
      k.box(0.004, 0.014, 0.004, dial, [MID - 0.08 + i * 0.08, 0.607, 0.741]);
    }
    for (const x of [-0.36, 0.2, 0.6, 1.14]) {
      k.box(0.12, 0.06, 0.02, INK, [x, 0.755, 0.715], [-0.1, 0, 0], 1);
      for (let i = 0; i < 3; i++) k.box(0.1, 0.005, 0.014, '#5a5d64', [x, 0.74 + i * 0.015, 0.707]);
    }
    k.mesh(blob(0.2, 0.055, 0.12, 3, 10), trim, [DX, 0.865, 0.83]);

    for (const s of [-1, 1]) {
      k.cyl(0.062, 0.062, 0.012, INK, [DX + s * 0.075, 0.83, 0.722], [PI / 2 - 0.35, 0, 0], 26);
      k.mesh(new THREE.TorusGeometry(0.054, 0.0025, 5, 26, 4.4), dial, [DX + s * 0.075, 0.832, 0.713], [
        -0.35, 0, -0.65
      ]);
      k.box(0.003, 0.045, 0.002, k.emit('#ff6a4a', 1.2), [DX + s * 0.075 + 0.01, 0.842, 0.71], [-0.35, 0, s * -0.7]);
    }

    // The wheel, in your hands
    const wheel = new THREE.Group(), old = k.g;
    wheel.position.set(DX, 0.79, 0.56);
    wheel.rotation.x = -0.52;
    wheel.userData.live = true;
    k.g.add(wheel);
    const spin = new THREE.Group();
    wheel.add(spin);
    k.g = spin;
    k.mesh(new THREE.TorusGeometry(0.175, 0.0165, 12, 40), INK);
    k.mesh(blob(0.062, 0.05, 0.024, 2.8, 9), trim, [0, -0.008, 0.005]);
    for (const a of [PI, 0, -PI / 2])
      k.box(0.13, 0.026, 0.014, trim, [Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0], [0, 0, a], 1);
    k.g = old;
    k.cyl(0.025, 0.03, 0.26, trim, [DX, 0.72, 0.68], [1.05, 0, 0], 12);
    k.cyl(0.006, 0.007, 0.13, INK, [DX + 0.15, 0.79, 0.6], [0, 0, -1.2], 7);

    // The frame you look through
    const beam = (a: number[], b: number[], r: number, m: THREE.Material | string, wide = 1) => {
      const A = v(a), B = v(b), d = B.clone().sub(A);
      const q = k.mesh(blob(r * wide, d.length() / 2, r, 4, 6), m, [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2]);
      q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return q;
    };

    const L = -0.47, R = 1.27, roof: THREE.Object3D[] = [];
    const near: THREE.Object3D[] = [];

    for (const x of [L, R]) {
      const parts = [
        beam([x, 0.8, 1.16], [x + (x < 0 ? 0.07 : -0.07), 1.47, 0.5], 0.034, head),
        beam([x, 0.8, -0.42], [x + (x < 0 ? 0.05 : -0.05), 1.47, -0.42], 0.034, head, 1.2),
        beam([x, 0.8, -1.62], [x + (x < 0 ? 0.08 : -0.08), 1.46, -1.2], 0.045, head),
        beam([x + (x < 0 ? 0.07 : -0.07), 1.48, 0.5], [x + (x < 0 ? 0.08 : -0.08), 1.47, -1.2], 0.03, head)
      ];
      if (x > 0) near.push(...parts);
    }

    roof.push(
      k.box(1.62, 0.05, 1.76, head, [MID, 1.52, -0.36], [0, 0, 0], 1),
      k.box(1.66, 0.04, 1.8, shell, [MID, 1.555, -0.36], [0, 0, 0], 1)
    );
    for (const x of [PX, DX]) roof.push(k.box(0.4, 0.13, 0.016, head, [x, 1.44, 0.4], [1.2, 0, 0], 1));

    // Mirror
    k.cyl(0.007, 0.007, 0.08, INK, [MID, 1.44, 0.58], [0.5, 0, 0], 7);
    k.box(0.22, 0.062, 0.022, INK, [MID, 1.385, 0.55], [0.18, 0.3, 0], 1);

    k.box(
      0.2,
      0.048,
      0.003,
      new THREE.MeshStandardMaterial({ color: '#cfdfe6', metalness: 1, roughness: 0.08 }),
      [MID - 0.003, 1.384, 0.5385],
      [0.18, 0.3, 0]
    );

    roof.push(
      k.box(
        0.13, 0.014, 0.08,
        k.glows(new THREE.MeshBasicMaterial({ color: '#ffe6bd' }), 0.8, 0.5),
        [MID, 1.492, 0.05], [0, 0, 0], 1
      )
    );

    for (const m of [...roof, ...near]) m.userData.live = true;

    // Glass, for the rain to run down
    const pane = (w: number, h: number, p: [number, number, number], r: [number, number, number]) => {
      const g = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: '#bcd6e4',
          transparent: true,
          opacity: 0.06,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );

      k.add(g, p, r);
      k.glass.push(g);
      return g;
    };

    pane(1.6, 0.94, [MID, 1.13, 0.83], [-0.775, 0, 0]);
    pane(0.98, 0.62, [L + 0.03, 1.14, 0.12], [0, PI / 2, 0]);
    pane(1.5, 0.7, [MID, 1.12, -1.44], [0.55, PI, 0]);

    // Doors: panel, armrest, handle, the part that's painted. The front ones open.
    const doors: Record<string, { g: THREE.Group; to: number; s: number }> = {};

    const door = (x: number, z0: number, z1: number, name?: string) => {
      const s = x < 0 ? -1 : 1, g = new THREE.Group(), q = k.g, len = z0 - z1;
      g.position.set(x, 0, z0);
      k.g.add(g);
      k.g = g;
      k.box(0.05, 0.6, len, soft, [0, 0.49, -len / 2], [0, 0, 0], 1);
      k.box(0.045, 0.64, len + 0.02, shell, [s * 0.055, 0.47, -len / 2], [0, 0, 0], 1);
      k.box(0.075, 0.045, len, trim, [s * 0.01, 0.8, -len / 2], [0, 0, 0], 1);
      k.box(0.075, 0.05, len * 0.52, trim, [-s * 0.045, 0.6, -len * 0.5], [0, 0, 0], 1);
      k.box(0.012, 0.024, 0.11, chrome, [-s * 0.034, 0.7, -len * 0.24], [0, 0, 0], 1);
      k.box(0.02, 0.16, len * 0.6, shade('#4a4d54', 0.8), [-s * 0.024, 0.32, -len * 0.5], [0, 0, 0], 1);
      k.box(0.014, 0.022, 0.14, chrome, [s * 0.082, 0.7, -len * 0.82], [0, 0, 0], 1);

      if (name) {
        k.box(0.13, 0.09, 0.05, shell, [s * 0.12, 0.88, -0.03], [0, s * 0.2, 0], 1);
        g.userData.live = true;
        doors[name] = { g, to: 0, s };
      }

      k.g = q;
      return g;
    };

    door(L, 0.78, -0.4, 'passenger');
    const dd = door(R, 0.78, -0.4, 'driver'), dr = door(R, -0.44, -1.5);
    dr.userData.live = true;
    door(L, -0.44, -1.5);

    // The outside of it
    k.mesh(blob(0.86, 0.13, 0.62, 5, 14), shell, [MID, 0.7, 1.68]);
    k.mesh(blob(0.86, 0.16, 0.36, 5, 12), shell, [MID, 0.72, -1.92]);
    k.box(1.7, 0.4, 0.06, shell, [MID, 0.4, 2.28], [0, 0, 0], 1);
    k.box(1.74, 0.14, 0.1, '#5a5d63', [MID, 0.16, 2.3], [0, 0, 0], 1);
    const beams = k.glows(new THREE.MeshBasicMaterial({ color: '#fff3d6' }), 1.5, 0.75);

    for (const s of [-1, 1]) {
      k.box(0.3, 0.13, 0.03, beams, [MID + s * 0.62, 0.5, 2.31], [0, 0, 0], 1);
      for (const z of [1.62, -1.62]) {
        k.cyl(0.3, 0.3, 0.2, INK, [MID + s * 0.82, GROUND + 0.3, z], [0, 0, PI / 2], 26);
        k.cyl(0.16, 0.16, 0.21, chrome, [MID + s * 0.82, GROUND + 0.3, z], [0, 0, PI / 2], 20);
      }
      k.box(0.04, 0.42, 1.3, shell, [MID + s * 0.86, 0.36, 1.72], [0, 0, 0], 1);
    }

    if (o.prop === 'lamp') {
      k.lamp(PX, 0.02, 0.4, false, '#ffcf94', 0, { shade: '#e2b04a', base: '#a9703f' });
      k.lamps.pop();

      k.g.children.slice(-4).forEach(m => {
        m.scale.multiplyScalar(0.55);
        m.position.y = 0.4 + (m.position.y - 0.4) * 0.55;
        m.userData.live = true;
      });

      beam([-0.2, 1.02, -0.2], [0.17, 0.5, 0.13], 0.006, '#3a3c42', 4.2);
    }

    const move = wash ? null : street(k, o), tex = wash ? null : road(k);
    if (wash) carwash(k);
    k.g.traverse((m: any) => {
      if (m.isMesh) m.castShadow = false;
    });

    // You: two hands on the wheel. The rest of you is only there when somebody looks at the car from outside.
    const look = lookFor(o.me || { id: 'avatar' }, o.player || defaultPlayer);
    const hands = grip(k, look.skin, ['tee', 'polo', 'scrubs'].includes(look.top) ? null : look.topColor);
    const me = new Puppet(look);
    me.lookAt = null;
    let mine: CarSeat = cab ? 'back' : 'driver', outside = false;
    const cabbie = cab ? new Puppet(lookFor({ id: 'man', as: 'Cab driver' }, o.player || defaultPlayer)) : null;

    if (cabbie) {
      cabbie.lookAt = null;
      cabbie.posture = 'sit';
      cabbie.seatH = 0.36;
      cabbie.place(DX, 0.06, 0);
      cabbie.pose('drive');
      cabbie.settle();

      // what the ride costs so far
      k.box(0.15, 0.075, 0.06, INK, [0.4, 1.0, 0.86], [-0.2, PI, 0], 1).userData.live = true;

      print(
        k, 'meter', 0.12, 0.042, [0.4, 1.003, 0.826], (x, w, h) => {
          x.fillStyle = '#160c0a';
          x.fillRect(0, 0, w, h);
          x.fillStyle = '#ff7a4a';
          x.font = `700 ${h * 0.82}px AtkinsonMono, monospace`;
          x.textAlign = 'center';
          x.fillText('14.60', w / 2, h * 0.8);
        }, { ry: PI, rx: 0.2, lit: 1.3, px: 900 }
      );
    }

    const settle = () => {
      const d = mine === 'driver';
      hands.visible = d && !outside;
      me.root.visible = me.visible = outside;
      me.posture = 'sit';
      me.seatH = 0.36;
      me.lieY = 0;
      me.place(d ? DX : PX, d ? 0.06 : mine === 'back' ? -0.98 : 0.02, 0);
      me.pose(d ? 'drive' : 'sit');
      me.settle();
    };

    settle();
    k.light([0.5, 1.34, -0.1], '#ffcfa0', 0.75, 2.4, 0.4);
    k.light([0.55, 0.92, 0.6], '#ffb46a', 0.7, 1.4, 0.2);
    const roll = { v: 1, goal: 1 }, passing = { x: -2.1, z: 9, i: 0 };

    const wipers = o.weather === 'rain' || o.weather === 'snow' ? [-0.02, 0.72].map(x => {
          const g = new THREE.Group();
          g.position.set(x, 0.86, 1.13);
          g.rotation.x = -0.79;
          g.userData.live = true;
          k.g.add(g);
          const q = k.g;
          k.g = g;
          k.box(0.012, 0.56, 0.01, INK, [0, 0.28, 0.012]);
          k.g = q;
          return g;
        }) : [];

    k.ups.push((dt, t) => {
      roll.v += (roll.goal - roll.v) * (1 - Math.exp(-dt * 1.6));
      if (tex) tex.offset.y = (tex.offset.y + (dt * 7 * roll.v) / 12) % 1;
      move?.(dt, roll.v, passing);
      spin.rotation.z = Math.sin(t * 0.7) * 0.07 * roll.v + Math.sin(t * 0.23) * 0.05 * roll.v;
      if (outside) me.update(dt);
      hands.position.y = 0.79 + Math.sin(t * 11) * 0.0008 * roll.v;
      hands.rotation.z = spin.rotation.z * 0.35;
      wipers.forEach(w => {
        w.rotation.z = -0.95 + 1.5 * (0.5 - 0.5 * Math.cos(Math.min(1, (t * 0.62) % 1.45) * PI * 2));
      });

      for (const d of Object.values(doors)) {
        const now = d.g.rotation.y * -d.s;
        const next = now + (d.to - now) * (1 - Math.exp(-dt * (d.to ? 7 : 11)));
        d.g.rotation.y = -d.s * next;
      }
    });

    return k.done({
      indoor: false,
      fixed: true,
      roll,
      passing,
      view: wash ? 'none' : 'trees',
      extras: cabbie ? [me, cabbie] : [me],
      seats: [seat(PX, 0.06, 0, 0.36), seat(0.06, -0.98, 0, 0.36), seat(0.74, -0.98, 0, 0.36), seat(DX, 0.06, 0, 0.36)],
      marks: [{ x: 1.82, z: 0.12, yaw: -PI / 2 }, { x: 1.95, z: -0.72, yaw: -PI / 2 + 0.3 }],
      cam: { pos: [1.0, 1.25, -0.2], look: [0.2, 1.08, 0.3], fov: 56 },
      est: { pos: [3.4, 2.1, 4.2], look: [0.3, 0.7, 0] },
      amb: 'car',
      keyX: -3.2,
      car: {
        start: mine,
        driver: { x: DX, z: -0.02 },
        passenger: { x: PX, z: 0.04 },
        eye: 1.24,
        middle: MID,
        half: 1.42,
        door: (which, open, slam) => {
          doors[which].to = open ? 1.05 : 0;
          if (slam) doors[which].g.rotation.y *= 0.4;
        },
        cut: from => {
          const was = outside;
          outside = from.y > 1.56 || from.x > 1.5 || from.x < -0.7 || from.z > 1.4 || from.z < -1.8;
          if (was !== outside) settle();
          for (const m of roof) m.visible = !outside;
          for (const m of near) m.visible = !(outside && from.x > 0.6);
          dd.visible = dr.visible = !(outside && from.x > 1.5);
        },
        you: s => {
          mine = s;
          settle();
        }
      },
      spots: {
        table: { x: PX, z: 0.9, y: 0.86, r: 0.3 },
        counter: { x: PX, z: 0.9, y: 0.86, r: 0.3 },
        bed: { x: 0.4, z: -1.0, y: 0.41, r: 0.3 },
        floor: { x: 0.06, z: 0.62, y: 0.17 },
        left: { x: PX, z: 0.9, y: 0.86 },
        right: { x: 0.74, z: -0.98, y: 0.41 },
        back: { x: 0.04, z: -1.02, y: 0.41, yaw: 0.42 },
        front: { x: PX, z: 0.9, y: 0.86 },
        outside: { x: -3.4, z: 1.5, y: GROUND, yaw: PI }
      }
    });
  }
};

/** Your own two hands, at a quarter to three. Sleeves if you're wearing any. */
function grip(k: Kit, skin: string, sleeve: string | null) {
  const g = new THREE.Group(), old = k.g;
  g.position.set(DX, 0.79, 0.56);
  g.userData.live = g.userData.loose = true;
  k.g.add(g);
  k.g = g;

  const sk = new THREE.MeshPhysicalMaterial({
    color: skin,
    roughness: 0.62,
    sheen: 0.35,
    sheenColor: new THREE.Color('#ff9a7a')
  });

  const arm = sleeve ? cloth(sleeve, 0.9, 0.08) : sk;

  for (const s of [-1, 1]) {
    const x = s * 0.176;
    const a = new THREE.Vector3(x + s * 0.012, -0.012, -0.045);
    const b = new THREE.Vector3(s * 0.31, -0.2, -0.42);
    const d = a.clone().sub(b);

    const f = k.mesh(blob(0.043, d.length() / 2, 0.042, 2.8, 9, (q, u) => {
      const t = 1.18 - 0.2 * (u.y * 0.5 + 0.5);
      q.x *= t;
      q.z *= t;
    }), arm, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]);

    f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    if (sleeve) {
      const c = k.mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 20), arm, [a.x + s * 0.006, a.y - 0.012, a.z - 0.02]);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    }

    // The back of the hand, four fingers over the rim and the thumb along it
    k.mesh(blob(0.034, 0.047, 0.024, 2.6, 9), sk, [x + s * 0.012, 0.006, -0.022], [-0.45, 0, s * -0.12]);

    for (let i = 0; i < 4; i++) {
      const y = 0.037 - i * 0.0225;
      k.mesh(blob(0.0115, 0.0105, 0.026, 2.3, 7), sk, [x + s * 0.013, y + 0.006, 0.006 - y * 0.2], [
        -0.35, s * 0.18, 0
      ]);
      k.mesh(blob(0.018, 0.0102, 0.0115, 2.3, 7), sk, [x - s * 0.004, y + 0.012, 0.027 - y * 0.2], [-0.35, 0, 0]);
    }

    k.mesh(blob(0.0125, 0.029, 0.0125, 2.3, 7), sk, [x - s * 0.017, 0.045, -0.012], [-0.35, 0, s * 0.35]);
  }

  k.g = old;
  return g;
}

/** Everything that goes past the windows: a sidewalk, trees, houses, street lamps, a parked car now and then. */
function street(k: Kit, o: SetOpt) {
  const LEN = 54, mv: { g: THREE.Object3D; lamp?: boolean }[] = [];
  const strip = (x: number, w: number, c: THREE.Material | string, y: number) => {
    const m = k.box(w, 0.1, 72, c, [x, y, 0]);
    m.userData.loose = true;
  };
  strip(-3.3, 1.7, '#a7a49a', GROUND + 0.04);
  strip(-9.2, 10.2, '#6b8a50', GROUND + 0.02);
  strip(6.9, 1.7, '#a7a49a', GROUND + 0.04);
  strip(12.6, 10, '#6b8a50', GROUND + 0.02);

  const add = (z: number, draw: () => void, x: number, lamp = false) => {
    const g = new THREE.Group(), old = k.g;
    k.g = g;
    draw();
    k.g = old;
    fuse(g);
    g.position.set(x, GROUND, z);
    g.userData.live = g.userData.loose = true;
    k.g.add(g);
    mv.push({ g, lamp });
  };

  const walls = ['#c9b79a', '#9fb0a6', '#b98f77', '#8fa0b4', '#d8cfb8'];

  for (let i = 0; i < 6; i++) {
    const z = -LEN / 2 + i * (LEN / 6);
    for (const s of [-1, 1])
      add(z + (s > 0 ? 4 : 0), () => house(k, walls[(i * 2 + (s > 0 ? 1 : 0)) % 5], s), s < 0 ? -7.6 : 11.2);
    add(z + 4.6, () => leafy(k, 0, 0, 1.0 + (i % 3) * 0.16, i % 2 ? '#5f8a4c' : '#7a9a4c'), -4.7);
    if (i % 2) add(z + 6.4, () => leafy(k, 0, 0, 1.1, '#6f9a54'), 8.6);

    add(
      z + 1.6, () => {
        k.cyl(0.035, 0.055, 3.9, '#3d4448', [0, 1.95, 0], [0, 0, 0], 10);
        k.box(0.66, 0.05, 0.05, '#3d4448', [0.32, 3.9, 0], [0, 0, 0.08], 1);
        k.mesh(blob(0.16, 0.05, 0.085, 2.8, 7), '#3d4448', [0.64, 3.95, 0]);
        k.mesh(blob(0.12, 0.022, 0.06, 2.6, 6), k.glows(new THREE.MeshBasicMaterial({ color: '#ffe3b4' }), 1.7, 0.8), [
          0.64, 3.9, 0
        ]);
      }, -2.7, true
    );
  }

  add(5, () => k.put('c_car_hatchback', 0, 0, PI, 1, 0.28, { blue: '#7a8f9a', red: '#8a4a44', green: '#6f8a72' }), 7.6);
  add(-14, () => k.put('c_car_stationwagon', 0, 0, PI, 1, 0.28, { green: '#8a7a5a' }), 7.6);

  add(
    -8,
    () => {
      k.box(0.24, 0.3, 0.4, '#3f5a78', [0, 1.05, 0], [0, 0, 0], 1);
      k.box(0.07, 0.95, 0.07, '#7a6248', [0, 0.47, 0]);
    },
    -2.75
  );

  add(
    15,
    () => {
      for (let j = 0; j < 7; j++)
        k.mesh(blob(0.42, 0.45, 0.32, 3, 7), cloth(j % 2 ? '#4f7a48' : '#5a8650', 0.96, 0.15), [
          0, 0.42, j * 0.62 - 1.8
        ]);
    },
    -4.4
  );

  for (const m of mv) if (o.seed % 2) m.g.position.z += 3;

  return (dt: number, speed: number, passing: { x: number; z: number; i: number }) => {
    let near = 99, z = 0;

    for (const m of mv) {
      m.g.position.z -= dt * 7 * speed;
      if (m.g.position.z < -LEN / 2) m.g.position.z += LEN;
      if (m.lamp && Math.abs(m.g.position.z) < Math.abs(near)) near = z = m.g.position.z;
    }

    passing.z = z;
    passing.i = 7.5 * Math.exp(-((near / 2.6) ** 2));
  };
}

/** A house by the road. s: which side of the street it's on. */
function house(k: Kit, c: string, s: number) {
  const face = s < 0 ? PI / 2 : -PI / 2, g = new THREE.Group(), old = k.g;
  k.g = g;
  const trim = '#efe9dc';
  k.box(6.4, 3.0, 4.4, c, [0, 1.5, -2.2]);
  const roof = new THREE.Shape();
  roof.moveTo(-3.6, 0);
  roof.lineTo(0, 1.9);
  roof.lineTo(3.6, 0);
  k.mesh(new THREE.ExtrudeGeometry(roof, { depth: 4.9, bevelEnabled: false }), '#5a4a48', [0, 2.95, -4.65]);

  for (const x of [-1.9, 1.75]) {
    k.box(1.36, 1.3, 0.06, trim, [x, 1.55, 0.01]);
    k.box(1.2, 1.14, 0.07, k.farWindow(k.r() > 0.35), [x, 1.55, 0.015]);
    k.box(0.05, 1.14, 0.09, trim, [x, 1.55, 0.015]);
    k.box(1.2, 0.05, 0.09, trim, [x, 1.6, 0.015]);
  }

  k.box(1.02, 2.12, 0.06, trim, [0, 1.06, 0.01]);
  k.box(0.86, 2.02, 0.08, ['#a4513f', '#3f6a62', '#4a5a78'][Math.floor(k.r() * 3)], [0, 1.02, 0.015]);
  k.box(1.6, 0.16, 0.9, '#b5b0a2', [0, 0.08, 0.4]);
  k.box(1.0, 0.03, 3.2, '#b9b4a6', [0, 0.06, 2.2]);
  k.g = old;
  k.add(g, [0, 0, 0], [0, face, 0]);
}

/** The Deluxe: a tunnel, two brushes and foam that changes color. */
function carwash(k: Kit) {
  const wall = k.tex(k.tiles('#6f9ea6', '#5f8e98', 8), 5, 1.8, 0.4);
  for (const x of [-2.1, 2.9]) k.box(0.2, 3.4, 12, wall, [x, 1.3, 0]);
  k.box(5.2, 0.1, 12, '#2e4046', [0.4, 3.0, 0]);
  k.box(5.2, 3.4, 0.1, '#24343a', [0.4, 1.3, 5.9]);
  k.box(5.2, 3.4, 0.1, '#24343a', [0.4, 1.3, -5.9]);
  k.box(5.2, 0.06, 12, '#3a4a50', [0.4, GROUND, 0]);
  ['#ff7a66', '#7cc4ff', '#ffd67a'].forEach((c, i) => {
    for (const x of [-1.96, 2.76]) k.box(0.05, 0.07, 11, k.emit(c, 1.5), [x, 1.95 + i * 0.24, 0]);
  });
  k.light([-1.5, 1.7, 0.6], '#9fd8ff', 3, 4, 1);

  const brushes = [[-1.28, '#2f6f96'], [2.08, '#c04a3c']].map(([x, c]) => {
    const g = new THREE.Group(), old = k.g;
    k.g = g;

    for (let r = 0; r < 9; r++)
      for (let j = 0; j < 7; j++) {
        const a = (j / 7) * PI * 2 + r * 0.35;
        k.box(
          0.4, 0.2, 0.05, r % 3 === 1 ? '#e9e2d2' : (c as string),
          [Math.cos(a) * 0.24, 0.05 + r * 0.24, Math.sin(a) * 0.24], [0, -a, 0.25], 1
        );
      }

    k.g = old;
    fuse(g);
    g.position.set(x as number, 0, 0);
    g.userData.live = g.userData.loose = true;
    k.g.add(g);
    return g;
  });

  const foam = new THREE.MeshStandardMaterial({ color: '#f6f1f3', roughness: 0.55 });
  const N = 330;
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), foam, N);
  im.frustumCulled = false;
  k.g.add(im);

  const f = [...Array(N)].map((_, i) => ({
    side: i % 4,
    u: k.r(),
    y: k.r(),
    s: 0.022 + k.r() * 0.052,
    v: 0.05 + k.r() * 0.09
  }));

  const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const p = new THREE.Vector3(), sc = new THREE.Vector3();
  const hues = ['#f6f1f3', '#f3a7b4', '#f0d27c', '#9fd0ea'].map(c => new THREE.Color(c));

  k.ups.push((dt, t) => {
    brushes.forEach((b, i) => {
      b.rotation.y += dt * (i ? 5 : -5);
      b.position.z = -0.1 + Math.sin(t * 0.32 + i) * 1.7;
    });

    f.forEach((b, i) => {
      b.y -= b.v * dt;
      if (b.y < 0) {
        b.y = 1;
        b.u = Math.random();
      }
      const y = 0.84 + b.y * 0.6;
      if (b.side === 0) p.set(-0.56, y, -0.36 + b.u * 1.1);
      else if (b.side === 1) p.set(1.36, y, -1.4 + b.u * 2.2);
      else if (b.side === 2) p.set(-0.42 + b.u * 1.64, 0.88 + b.y * 0.56, 1.16 - b.y * 0.58);
      else p.set(-0.56, y, -1.4 + b.u * 0.9);
      const s = b.s * (0.8 + 0.4 * Math.min(1, b.y * 3));
      im.setMatrixAt(i, M.compose(p, q, sc.set(s, s * 1.15, s)));
    });

    im.instanceMatrix.needsUpdate = true;
    const h = (t * 0.045) % 4, a = Math.floor(h);
    foam.color.copy(hues[a]).lerp(hues[(a + 1) % 4], Math.min(1, Math.max(0, (h - a) * 3 - 1)));
  });
}
