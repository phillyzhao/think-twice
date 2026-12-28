import * as THREE from 'three';
import { clamp } from '../core/dom';
import { HandAt, mirror, Pose, POSES } from './poses';
import type { Puppet } from './puppet';
import type { V3 } from './kit';
import type { Thing } from './things';

/**
 * How somebody holds a thing. A cake needs other hands than a moving box, so the poses for two hands are made to
 * measure: they go into the same list the scripts' poses come from (poses.ts), under names that start with "hold:".
 */
const both = (h: HandAt, o: Partial<Pose> = {}): Pose => ({ L: h, R: mirror(h), ...o });

/** `torso`, where carried things are attached, sits this much above the zero point of a pose. */
const TORSO = 0.04;
const UP = new THREE.Vector3(0, 1, 0);
const world = new THREE.Quaternion(), upright = new THREE.Quaternion();
const down = new THREE.Vector3();

/** Both hands at the sides of something, or flat underneath it. All in meters, measured from the middle of the hips. */
function twoHands(wide: number, y: number, z: number, under: boolean): string {
  const half = clamp(wide / 2, 0.07, 0.29);
  const id =
    'hold:' +
    [under ? 'under' : 'sides', half, y, z].map(q => (typeof q === 'number' ? Math.round(q * 50) : q)).join('-');

  POSES[id] ||= both(
    under
      ? {
        in: 'chest',
        palm: true,
        p: [half - 0.03, y - 0.012, z],
        f: [-0.45, 0.02, 0.9],
        n: [0, 1, 0.06],
        e: [0.8, -1, -0.1],
        h: 'flat'
      }
      : {
        in: 'chest', palm: true, p: [half + 0.004, y, z], f: [-0.12, 0.12, 1], n: [-1, 0.02, 0], e: [0.85, -0.8, -0.1],
        h: 'flat'
      },
    { lean: [-0.04, 0, 0] }
  );

  return id;
}

export interface Held {
  name: string;
  def: Thing;
  g: THREE.Group;
  /** The one in the left hand, if there are two of them. */
  second?: THREE.Object3D;
  /** Width, height, depth of the model as it was built. */
  size: THREE.Vector3;
}

/**
 * Puts it in their hands, or on their lap if they're sitting and it's a bag. Says which pose the arms have to be in for
 * that.
 */
export function hold(p: Puppet, i: Held, how: 'usual' | 'out' | 'reading' = 'usual'): string {
  const farOut = how === 'out';
  const { def, g, size } = i, grip = def.grip || { p: [0, size.y * 0.45, 0] };
  const s = grip.s ?? Math.min(1, 0.6 / size.x);
  g.scale.setScalar(s);
  g.rotation.set(0, 0, 0);
  const seated = p.posture === 'sit', onLap = def.hold === 'hang' && seated;

  if (def.hold === 'two' || def.hold === 'arms' || onLap) {
    const cradle = def.hold === 'arms';
    const under = !cradle && (size.y * s < 0.17 || !!def.tray);
    const bottom = cradle ? 0.13 : under ? 0.19 : seated ? 0.12 : size.y * s > 0.42 ? 0.02 : 0.08;
    const front = 0.19 + 0.05 * p.build.belly, z = front + (size.z * s) / 2;
    p.torso.add(g);
    g.position.set(0, bottom - TORSO, z);

    if (farOut && !cradle) {
      // as far away as the arms go, where everybody can see it
      const high = 0.4, reach = 0.6;
      g.position.set(0, high - TORSO, reach + (size.z * s) * 0.28);
      return twoHands(size.x * s, high + (under ? 0 : Math.min(size.y * s * 0.4, 0.14)), reach, under);
    }

    if (how === 'reading' && !cradle) {
      // tilted toward them, the way you hold a book. A laptop turns its back to everybody else.
      const flat = size.y * s < 0.12, laptop = !!def.tray;
      g.rotation.set(flat ? -0.75 : -0.12, flat || laptop ? Math.PI : 0, 0, 'XYZ');
      g.position.set(0, (laptop ? 0.17 : 0.235) - TORSO, laptop ? 0.36 : 0.31);
      return twoHands(Math.min(size.x * s, 0.34), laptop ? 0.17 : 0.225, 0.3, flat || laptop);
    }

    if (cradle) {
      POSES['hold:arms'] ||= {
        ...POSES.holdbaby,
        L: { ...POSES.holdbaby.L, p: [-0.045, 0.14, 0.3] },
        R: { ...POSES.holdbaby.R, p: [0.03, 0.11, 0.33] },
        head: [0.05, 0, 0]
      };
      return 'hold:arms';
    }

    return twoHands(size.x * s, under ? bottom : bottom + Math.min(size.y * s * 0.4, 0.14), Math.min(z, 0.34), under);
  }

  p.hand('R').add(g);

  if (def.hold === 'hang') {
    straighten(p, i);
    // the arm hangs down, but it isn't free for scratching a head
    POSES['hold:down'] ||= { L: POSES.rest.L, R: { ...POSES.rest.R, h: 'grip', free: false } };
    return 'hold:down';
  }

  // In a fist: the thing's own up is where the thumb is, and its front looks away from the person. Flat things stand up
  // like a card.
  const k = p.build.hand, turn = new THREE.Euler(0, Math.PI, 0);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2).multiply(
    new THREE.Quaternion().setFromEuler(turn)
  );
  if (def.lies) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  if (grip.r) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...grip.r)));
  const at = def.lies && !def.grip ? new THREE.Vector3(0, 0, size.z / 2 - 0.045) : new THREE.Vector3(...grip.p);
  g.quaternion.copy(q);
  g.position.set(0, -0.07 * k, 0.012 + (grip.out ?? 0.008) * s).sub(at.multiplyScalar(s).applyQuaternion(q));

  if (def.pair) {
    // the same in the other hand
    const second = (i.second ||= g.getObjectByName('left hand'));
    if (second) {
      p.hand('L').add(second);
      const other = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2).multiply(
        new THREE.Quaternion().setFromEuler(turn)
      );
      second.quaternion.copy(other);
      second.scale.setScalar(s);
      const low = new THREE.Vector3(...grip.p).multiplyScalar(s).applyQuaternion(other);
      second.position.set(0, -0.07 * k, 0.012 + (grip.out ?? 0.008) * s).sub(low);
    }
    const right: HandAt = { ...POSES.holdcup.R, p: [-0.2, 0.215, 0.235] };
    POSES['hold:pair'] ||= { L: mirror(right), R: right };
    return 'hold:pair';
  }

  if (farOut) {
    POSES['hold:out'] ||= {
      L: POSES.rest.L,
      R: {
        in: 'chest', p: [-0.15, 0.39, 0.5], f: [0.3, 0.05, 0.95], n: [0.95, 0.05, -0.3], e: [-0.5, -1, -0.2], h: 'hold'
      },
      lean: [-0.03, 0, 0]
    };
    return 'hold:out';
  }
  return 'holdcup';
}

/** A bag hangs straight down, however the hand is turned. Called on every frame. */
export function straighten(p: Puppet, i: Held, eye: V3 = [0, 0, 9]) {
  const { g, def, size } = i, s = g.scale.x;
  const top = def.grip ? def.grip.p[1] : size.y;
  p.hand('R').getWorldQuaternion(world).invert();
  const toYou = Math.atan2(eye[0] - p.pos.x, eye[2] - p.pos.z);
  upright.setFromAxisAngle(UP, def.faces ? toYou : p.yaw + (def.grip?.r?.[1] ?? 0));
  g.quaternion.copy(world).multiply(upright);
  down.set(-(def.grip?.p[0] ?? 0) * s, -top * s, 0).applyQuaternion(g.quaternion);
  g.position.set(0, -0.085 * p.build.hand, 0.022).add(down);
}
