import * as THREE from 'three';
import { hash, rng } from '../core/dom';
import { engine } from './engine';
import type { Spot } from './kit';
import type { Place } from './things';
import type { World } from './world';

/** Where a thing ends up, and which way it's turned. */
export interface Put {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  /** There was no good place for it: it stands in something else, or where nobody can see it. */
  squeezed?: boolean;
}

/** What this needs to know about the things that are already there. */
export interface There {
  name: string;
  place: Place;
  size: THREE.Vector3;
  g: THREE.Object3D;
  who?: string;
  /** It stands on a table, a shelf or a chair. */
  raised?: boolean;
  state: 'in' | 'here' | 'out';
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DOWN = V(0, -1, 0), BACK = V(0, 0, -1), tmp = V(), TURN = Math.PI * 2;

/** Where to look first when a room doesn't say. */
const HINT: Record<string, Spot> = {
  left: { x: -1.75, z: -0.55, r: 1.3 },
  right: { x: 1.75, z: -0.55, r: 1.3 },
  back: { x: 0.2, z: -2, r: 2.2 },
  front: { x: 0.85, z: 0.95, r: 0.9 },
  floor: { x: 0.8, z: 0.55, r: 1.6 },
  outside: { x: -1, z: -5.2, r: 3 }
};

/** Spots in rings around a point, closest first. */
function* rings(x: number, z: number, far: number, step: number, gap: number) {
  for (let r = 0; r <= far + 0.001; r += step) {
    const n = r ? Math.ceil((TURN * r) / gap) : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TURN;
      yield { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, r };
    }
  }
}

/**
 * Finds a place for a thing by looking at what's really in the room: a flat bit of table with nothing on it, bare floor
 * that isn't in anybody's way, an empty stretch of wall. Nothing floats and nothing is stuck halfway into a cabinet.
 */
export class Where {
  constructor(private w: World, private things: () => There[]) { }

  /** The room's own idea of where its left side, its table or its bed is. */
  spot(place: Place): Spot | null {
    const set = this.w.set!;
    return set.spots?.[place] || (set.car ? null : HINT[place]) || null;
  }

  /** How high the first thing below this point is. */
  height(x: number, z: number, from: number, reach = 1.6) {
    return this.w.solid.first(tmp.set(x, from, z), DOWN, reach)?.point.y ?? -9;
  }

  /**
   * How much of something sticks out of the wide picture, in meters. What nobody can see might as well not be there.
   */
  private unseen(x: number, z: number, wide: number) {
    const { pos, fov } = this.w.set!.cam, away = Math.max(0.6, pos[2] - z);
    const half = Math.tan((fov * Math.PI) / 360) * Math.min(1.68, engine.w / engine.h) * away * 0.97;
    return Math.max(0, Math.abs(x - pos[0]) + wide / 2 - half);
  }

  /** Is somebody, or something, between you and this spot? */
  private covered(x: number, y: number, z: number, eye = V(...this.w.set!.cam.pos)) {
    const way = V(x, y, z).sub(eye), far = way.length();
    way.divideScalar(far);

    const behind = this.w.standing().some(p => {
      const t = (p.x - eye.x) * way.x + (p.z - eye.z) * way.z;
      const flat = way.x * way.x + way.z * way.z;
      const at = t / flat, height = eye.y + way.y * at;
      return at > 0 &&
        at < far - 0.2 &&
        height < 1.75 &&
        Math.hypot(eye.x + way.x * at - p.x, eye.z + way.z * at - p.z) < 0.3;
    });

    return behind || this.w.solid.blocked(eye, way, far - 0.05);
  }

  /** A flat bit of table (or bed, or counter) that's big enough and has nothing on it yet. */
  onTop(thing: There, size: THREE.Vector3, spot: Spot): Put | null {
    const up = (spot.y ?? 0.7) + 0.42;
    const yaw = spot.yaw ?? ((hash(thing.name) % 7) - 3) * 0.05;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const bumpy = thing.place === 'bed' ? 0.05 : 0.012;
    const taken = this.things().filter(q => q !== thing && q.state !== 'out' && q.raised && !q.who);
    const sitting = this.w.standing(), eye = V(...this.w.set!.cam.pos);
    const isTaken = (x: number, z: number) => taken.some(q =>
      Math.abs(q.g.position.x - x) < ((q.size.x + size.x) / 2) * 0.96 &&
      Math.abs(q.g.position.z - z) < ((q.size.z + size.z) / 2) * 0.96);

    // Every few centimeters, not just the corners: a glass or the foot of a lamp is thin. What's in the way once is in
    // the way for the next try as well, so it's only looked for once.
    const bumps: { x: number; z: number; y: number }[] = [];

    const even = (x: number, y: number, z: number, halfW: number, halfD: number) => {
      const hit = bumps.some(b => {
        const dx = b.x - x, dz = b.z - z;
        return Math.abs(b.y - y) < 0.02 &&
          Math.abs(dx * cos - dz * sin) <= halfW &&
          Math.abs(dx * sin + dz * cos) <= halfD;
      });
      if (hit) return false;
      const across = Math.max(1, Math.ceil(halfW / 0.045));
      const along = Math.max(1, Math.ceil(halfD / 0.045));

      for (let i = -across; i <= across; i++)
        for (let j = -along; j <= along; j++) {
          const dx = (i / across) * halfW, dz = (j / along) * halfD;
          const at = { x: x + dx * cos + dz * sin, z: z - dx * sin + dz * cos, y };
          if (Math.abs(this.height(at.x, at.z, up) - y) > bumpy) {
            bumps.push(at);
            return false;
          }
        }

      return true;
    };

    // A big thing may hang over the edge a little, but only if there's nowhere it fits
    for (const part of [0.94, 0.7, 0.45]) {
      const halfW = (size.x / 2) * part, halfD = (size.z / 2) * part;
      let best: (Put & { cost: number }) | null = null;

      for (const { x, z, r } of rings(spot.x, spot.z, spot.r ?? 0.5, 0.05, 0.06)) {
        if (best && r > best.cost + 0.1) break;
        const y = this.height(x, z, up);
        if (y < 0.12 || (spot.y !== undefined && Math.abs(y - spot.y) > 0.1) || isTaken(x, z)) continue;
        const flat = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => {
          const dx = a * halfW, dz = b * halfD;
          return Math.abs(this.height(x + dx * cos + dz * sin, z - dx * sin + dz * cos, up) - y) <= bumpy;
        });
        if (!flat) continue;

        // not right in front of something that came first
        const inFront = taken.some(q => {
          const p = q.g.position;
          return z > p.z + 0.03 && Math.abs(p.x - x) < (q.size.x + size.x) * 0.35 && size.y > q.size.y * 0.5;
        });
        const hidden = this.covered(x, y + size.y * 0.6, z);

        // flowers and bottles don't go in front of somebody's face
        const face =
          y + size.y > 0.98 &&
          sitting.some(p =>
            p.z < z && Math.abs(eye.x + (p.x - eye.x) * ((z - eye.z) / (p.z - eye.z)) - x) < 0.2 + size.x / 2);
        const cost =
          r - z * 0.06 + this.unseen(x, z, size.x) * 2 + (hidden ? 0.7 : 0) + (inFront ? 0.6 : 0) + (face ? 0.8 : 0);
        if ((!best || cost < best.cost) && even(x, y, z, halfW, halfD)) best = { x, y, z, yaw, cost };
      }

      if (best) return best;
    }

    return null;
  }

  /** On the table right in front of somebody: `[show wineglass near NICO]`. */
  before(id: string, thing: There, size: THREE.Vector3): Put | null {
    const them = this.w.placeOf(id), floor = this.w.set!.floorY || 0;
    if (!them) return null;
    for (let far = 0.34; far < 0.95; far += 0.06) {
      const x = them.x + Math.sin(them.yaw) * far, z = them.z + Math.cos(them.yaw) * far;
      const y = this.height(x, z, floor + 1.2, 0.75);
      if (y < floor + 0.5) continue;
      const at = this.onTop(thing, size, { x, y, z, r: 0.22 });
      if (at) return at;
    }
    return null;
  }

  /**
   * `[show phone right]` doesn't mean on the floor over there. It means on whatever stands there: a side table, a
   * shelf, a chair nobody's sitting on.
   */
  nearby(thing: There, size: THREE.Vector3, place: Place): Put | null {
    const set = this.w.set!, hint = this.spot(place), floor = set.floorY || 0;
    if (!hint || set.car) return null;
    const people = this.w.standing(), tried: Spot[] = [];

    for (const { x, z } of rings(hint.x, hint.z, (hint.r ?? 1) + 0.35, 0.12, 0.14)) {
      if (tried.length > 24) break;
      const y = this.height(x, z, floor + 1.32, 1.05);
      if (y < floor + 0.3 || this.unseen(x, z, size.x) > 0.1 || people.some(p => Math.hypot(p.x - x, p.z - z) < 0.45))
        continue;
      if (tried.some(t => Math.abs(t.y! - y) < 0.02 && Math.hypot(t.x - x, t.z - z) < 0.3)) continue;
      const spot = { x, y, z, r: 0.16 };
      tried.push(spot);
      const at = this.onTop(thing, size, spot);
      if (at) return at;
    }

    return null;
  }

  /** Would something this big fit on the floor over there at all? */
  roomFor(size: THREE.Vector3, place: Place): boolean {
    const spot = this.spot(place);
    return !spot || this.w.set!.car !== undefined || !this.onFloor(size, spot, place).squeezed;
  }

  /**
   * Bare floor for something this big, not in front of anybody. A `pet` goes where you can see it, also while the
   * camera is on somebody, and looks at you.
   */
  onFloor(size: THREE.Vector3, spot: Spot, place: Place, pet = false): Put {
    const w = this.w, set = w.set!, floor = set.floorY || 0;

    if (set.car) {
      // the back seat you can see is the one behind the other person, or the one next to you
      const mirror = place === 'back' && w.carSeat !== 'driver';
      const x = mirror ? set.car.middle * 2 - spot.x : spot.x;
      const yaw = spot.yaw && (mirror ? -spot.yaw : spot.yaw);
      return { x, y: spot.y ?? 0.16, z: spot.z, yaw };
    }

    const yaw = spot.yaw ?? (place === 'left' ? 0.42 : place === 'right' ? -0.42 : 0);
    const cos = Math.abs(Math.cos(yaw)), sin = Math.abs(Math.sin(yaw));
    const wide = size.x * cos + size.z * sin, deep = size.z * cos + size.x * sin;
    const people = w.standing().map(p => ({ ...p, r: 0.3 }));
    const eye = V(...set.cam.pos);

    /** Tall things don't stand between you and somebody's face. */
    const hides = (x: number, z: number) => (size.y > 0.7 || size.x > 1.2) && people.some(p => {
        const t = (z - eye.z) / (p.z - eye.z || 1);
        return t > 0 && t < 1 && Math.abs(eye.x + (p.x - eye.x) * t - x) < wide / 2 + 0.22;
      });
    let best: { x: number; z: number; cost: number; hidden: boolean } | null = null;
    const close = pet ? w.onstage.map(id => w.lens.frame('close', id, w.zoom)) : [];
    const lost = (x: number, z: number) => {
      const q = V(x, floor + size.y * 0.55, z);
      return close.some(f => !w.lens.shows(f, q) || this.covered(q.x, q.y, q.z, f.p));
    };

    for (const part of [1, 0.75, 0.5]) {
      for (const { x, z, r } of rings(spot.x, spot.z, pet ? 3.4 : spot.r ?? 1.4, pet ? 0.2 : 0.1, pet ? 0.24 : 0.16)) {
        if (best && r > best.cost + 0.6) break;
        if (!w.floor.fits(x, z, wide * part, deep * part, people) || hides(x, z)) continue;
        const hidden = this.covered(x, floor + size.y * 0.75, z);
        const cost =
          r +
          Math.max(0, z - 1.3) * 2 +
          this.unseen(x, z, wide) * 2.5 +
          (hidden ? 1.4 : 0) +
          (pet && lost(x, z) ? 3.6 : 0);
        if (!best || cost < best.cost) best = { x, z, cost, hidden };
      }
      if (best) break;
    }

    // the usual height there, not the top of a slipper that happens to be in the middle
    const at = best || spot;
    const under = [-0.3, 0, 0.3].flatMap(a => [-0.3, 0, 0.3].map(b => this.height(
      at.x + a * wide, at.z + b * deep, floor + 0.3, 0.5
    )));
    const y = under.sort((a, b) => a - b)[4];

    return {
      x: at.x,
      y: y > -1 ? Math.max(floor, y) : floor,
      z: at.z,
      yaw: pet ? Math.atan2(eye.x - at.x, eye.z - at.z) : spot.yaw,
      squeezed: !best || best.hidden
    };
  }

  /** An empty stretch of the back wall. `behind` is how far the thing reaches back from its own middle. */
  onWall(thing: There, size: THREE.Vector3, behind: number): Put | null {
    const set = this.w.set!, spot = set.spots?.[thing.name] || set.spots?.wall;
    const wall = set.wallZ ?? (set.indoor ? set.gapZ + 0.06 : null);
    if (wall === null || set.car) return null;
    // a spot of its own that isn't on that wall: the door of the fridge
    if (spot?.z && set.spots?.[thing.name]) return { x: spot.x, y: spot.y! - size.y, z: spot.z, yaw: 0 };
    const top = spot?.y ?? (size.y > 0.6 ? 1.78 : 1.95);
    const y = Math.max(0.05, top - size.y), half = (size.x / 2) * 0.92;

    const depthAt = (x: number, up: number) => {
      return this.w.solid.first(tmp.set(x, up, wall + 1.6), BACK, 2.2)?.point.z ?? -9;
    };

    const taken = this.things().filter(q => q !== thing && q.place === 'wall' && q.state !== 'out');
    const z = wall + Math.max(0.004, behind);

    for (const slack of [0.035, 0.09]) {
      let best: { x: number; cost: number } | null = null;
      for (let x = -this.w.box.x + half + 0.1; x <= this.w.box.x - half - 0.1; x += 0.08) {
        if (taken.some(q => Math.abs(q.g.position.x - x) < (q.size.x + size.x) / 2 + 0.06)) continue;
        const cost = Math.abs(x - (spot?.x ?? 0.9));
        if (best && cost > best.cost) continue;

        // nothing sticks out of the wall there, not even the frame of a door
        const deep = [-1, -0.5, 0, 0.5, 1].flatMap(a => [0.04, 0.5, 0.96].map(b => depthAt(
          x + a * half,
          y + b * size.y
        )));
        const flush = Math.max(...deep) - Math.min(...deep) <= slack / 3;
        if (flush && deep.every(d => Math.abs(d - wall) <= slack)) best = { x, cost };
      }
      if (best) return { x: best.x, y, z, yaw: 0 };
    }

    return { x: spot?.x ?? 0.9, y, z: z + 0.04, yaw: 0 };
  }

  /**
   * Behind a window, in line with where you're standing. Outdoors: at the side of the road with its nose toward you, on
   * the side the script says.
   */
  outside(size: THREE.Vector3, place: Place = 'outside'): Put | null {
    const set = this.w.set!, spot = set.spots?.outside;

    if (spot) {
      const x = place === 'left' ? -Math.abs(spot.x) : place === 'right' ? Math.abs(spot.x) : spot.x;
      const nose = Math.abs(x) > 2 && !set.car ? -Math.sign(x) * (Math.PI / 2) : 0;
      return { x, y: spot.y ?? (set.floorY || 0), z: spot.z, yaw: spot.yaw ?? nose };
    }

    if (!set.indoor) return null;
    const long = size.z > size.x * 1.4, yaw = long ? Math.PI / 2 : 0;
    const gap = set.gaps.find(g => g[2] > 0.1) || set.gaps[0];
    if (!gap) return { x: 0, y: -0.05, z: set.gapZ - 4, yaw };
    const eye = V(...set.cam.pos), middle = (gap[0] + gap[1]) / 2;
    const z = set.gapZ - (long ? 5.2 : size.x > 1.5 ? 3.6 : 1.5);
    const x = eye.x + ((middle - eye.x) * (eye.z - z)) / (eye.z - set.gapZ);
    return { x: long ? x - size.z * 0.12 : x, y: -0.05 - (set.floorUp || 0) * 0.2, z, yaw };
  }

  /**
   * Where a crowd stands: behind the people in the scene or at that side of them, never in front of a face, never
   * inside the furniture.
   */
  crowd(place: Place, seed = 5): { x: number; y: number; z: number; yaw: number }[] {
    const w = this.w, set = w.set!, B = w.box, r = rng(seed);
    const floor = set.floorY || 0, eye = V(...set.cam.pos);
    const people = w.standing(), wide = B.x - 0.35, back = -B.z + 0.45;

    const [x0, x1, z0, z1] =
      place === 'left' ? [-wide, -1.0, back, 0.9] :
      place === 'right' ? [1.0, wide, back, 0.9] :
      place === 'front' ? [-wide, wide, 0.9, 1.9] :
      set.indoor ? [-wide, wide, back, -0.5] :
      [-wide - 0.6, wide + 0.6, -4.2, -1.1];

    const inFront = (x: number, z: number) => people.some(p => {
      const t = (z - eye.z) / (p.z - eye.z || 1);
      return t > 0 && t < 1.02 && Math.abs(eye.x + (p.x - eye.x) * t - x) < 0.62;
    });
    const out: { x: number; y: number; z: number; yaw: number }[] = [];

    for (let z = z1; z >= z0; z -= 0.72)
      for (let x = x0; x <= x1; x += 0.68) {
        const at = { x: x + (r() - 0.5) * 0.24, z: z + (r() - 0.5) * 0.22 };
        if (
          out.length >= (set.indoor ? 16 : 30) ||
          !w.floor.free(at) ||
          this.unseen(at.x, at.z, 0.1) > 0.5 ||
          inFront(at.x, at.z)
        ) continue;
        if (people.some(p => Math.hypot(p.x - at.x, p.z - at.z) < 0.72)) continue;
        out.push({ ...at, y: floor, yaw: Math.atan2(eye.x * 0.4 - at.x, 2.4 - at.z) + (r() - 0.5) * 0.9 });
      }

    return out;
  }
}
