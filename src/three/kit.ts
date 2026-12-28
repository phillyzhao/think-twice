import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { modelGeo, packMaterial, Paint } from '../core/assets';
import { blob, Puppet } from './puppet';
import { canvasTex, grain, planks } from './looks';
import { rng } from '../core/dom';
import { Door, Leaf } from './door';
import type { Wreck } from './figures';
import type { Vista } from './vista';
import type { P2 } from './walk';
export const FS = 0.72, CS = 4.6;
export type V3 = [number, number, number];
/**
 * Cloth, paint and wood for rooms. People have their own, so nobody's sweater comes apart together with a wall of the
 * same color.
 */
const cloths = new Map<string, THREE.MeshStandardMaterial>();

export function cloth(c: string, rough = 0.86, amt = 0.07): THREE.MeshStandardMaterial {
  const key = c + rough + amt;
  let m = cloths.get(key);
  if (m) return m;

  const t = grain('cloth', '#ffffff', amt, 7).clone();
  t.repeat.set(3, 3);
  t.needsUpdate = true;
  m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, map: t });
  cloths.set(key, m);
  return m;
}

/** An opening in a wall that you can see outside through: left, right, bottom, top. */
export type Gap = [number, number, number, number];

/** Where something can be put. y is only a hint: the world looks for the real surface. */
export interface Spot {
  x: number;
  z: number;
  y?: number;
  yaw?: number;
  /** How far from there it may go. */
  r?: number;
}

export type Behind = 'hall' | 'home' | 'work' | 'out' | 'dark';

export interface DoorOpt {
  look?: 'panel' | 'office' | 'front' | 'glass' | 'double' | 'sliding';
  behind?: Behind;
  hinge?: 'l' | 'r';
  /** 1: opens into the room. -1: away from it. */
  swing?: 1 | -1;
  /** Distance from the middle of the door to the nearest side wall. */
  side?: number;
  /** The wall's color, for the hallway behind it. */
  wall?: string;
  into?: 1 | -1;
}

const mixHex = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const clampTo = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export interface Seat {
  /** At a table where nobody else sits: only for `[MAN sitalone]`. */
  alone?: boolean;
  /** In the last row: only for `[NICO back]`. */
  last?: boolean;
  x: number;
  z: number;
  yaw: number;
  h: number;
}

export interface Mark {
  x: number;
  z: number;
  yaw?: number;
}

/** Where you sit in a car. `back` is the back of a cab, with somebody else at the wheel. */
export type CarSeat = 'driver' | 'passenger' | 'back';

/** What the camera and the people need to know about a car. x is across, and the driver sits on the + side. */
export interface CarParts {
  /** Where you start out. */
  start: CarSeat;
  driver: { x: number; z: number };
  passenger: { x: number; z: number };
  /** Eye height. */
  eye: number;
  /** Halfway between the seats. */
  middle: number;
  /** Beyond this, somebody is outside the car. */
  half: number;
  door?: (which: 'driver' | 'passenger', open: boolean, slam?: boolean) => void;
  /** Take away what's in front of a camera outside the car. */
  cut?: (from: THREE.Vector3) => void;
  /** Which seat the player's own hands belong to. */
  you?: (seat: CarSeat) => void;
}

export interface BuiltSet {
  g: THREE.Group;
  /** Every door, the main one first. */
  doors: Door[];
  /** Openings you can see outside through, and the wall they're in. */
  gaps: Gap[];
  gapZ: number;
  view?: Vista;
  /** How many meters up this room is. */
  floorUp?: number;
  /** Outdoors: the ground goes on past the edge. `tile` is how many meters one copy of its texture covers. */
  land?: { m: THREE.Material; y: number; tile: number };
  /** Pictures on the wall, for when a door slams. */
  pics: THREE.Object3D[];
  spots?: Partial<Record<string, Spot>>;
  /** Where people come from when there's no door. */
  from?: { x: number; z: number }[];
  /** A place with its own way in: they're already sitting in the audience. */
  arrive?: (id: string, n: number) => { x: number; z: number; yaw: number; h?: number } | null;
  /** Lamps and anything else that changes after dark. */
  glowers: ((dark: boolean) => void)[];
  /** Below 1: a darker room than most. */
  dim?: number;
  /** Less or more of the soft light on faces. */
  face?: number;
  /** People who are there but have no part, like somebody asleep in a bed. */
  extras?: Puppet[];
  /** Somebody who's in the bed here unless the story puts one of its own people into it. `like` makes that person look like a patient. */
  patient?: { who: Puppet; cover: THREE.Object3D; like: (p: Puppet) => void };
  /** Things this place has anyway, so [show] doesn't bring a second one. */
  own?: string[];
  /** Showing one of these takes something in the room away and puts this there: the bed, once it's all in one piece. */
  swaps?: Record<string, { away: THREE.Object3D; here: THREE.Object3D }>;
  /** The middle of the place, if it isn't at 0. */
  midZ?: number;
  /** The wall behind everybody, if it isn't the one with the windows. */
  wallZ?: number;
  /** Outdoors, but with a roof and a wall: comes apart the way a room does. */
  sheltered?: boolean;
  /** How far this place is solid, if that's further than the part people use (a side street). Past that it's points of light. */
  reach?: { x: number; z: number };
  /** Somewhere something happens: the way somebody runs, and where two cars end up. */
  stage?: { run: P2[]; crash: [Wreck, Wreck] };
  car?: CarParts;
  marks: Mark[];
  seats: Seat[];
  bed?: { x: number; z: number; y: number; yaw?: number; cover?: string };
  /** What color the couch is here, and so are its pillows. */
  couch?: string;
  /** Clear floor to lie down on. */
  floor?: { x: number; z: number; yaw: number };
  /** Where to stand with one foot up against the car that has its door open. */
  foothold?: P2;
  cam: { pos: V3; look: V3; fov: number };
  est?: { pos: V3; look: V3 };
  indoor: boolean;
  fixed?: boolean;
  /** `day` is how much of it is on by day. */
  lamps: { p: V3; c: string; i: number; d: number; day?: number }[];
  glass: THREE.Mesh[];
  glow: THREE.MeshBasicMaterial[];
  update?: (dt: number, t: number) => void;
  amb: string;
  wing: number;
  /** Cars only: is the street going past? */
  roll?: { v: number; goal: number };
  /** The street lamp the car is just driving under. */
  passing?: { x: number; z: number; i: number };
  keyX?: number;
  floorY?: number;
  /** Side walls, with the way each one faces, so the camera can see past them. */
  walls?: { o: THREE.Object3D; nx: number }[];
}

const geoC = new Map<string, THREE.BufferGeometry>();

const G = (k: string, f: () => THREE.BufferGeometry) => { let g = geoC.get(k); if (!g) geoC.set(k, (g = f())); return g; };

export class Kit {
  g = new THREE.Group();
  lamps: BuiltSet['lamps'] = [];
  glass: THREE.Mesh[] = [];
  glow: THREE.MeshBasicMaterial[] = [];
  r: () => number;
  ups: ((dt: number, t: number) => void)[] = [];
  walls: { o: THREE.Object3D; nx: number }[] = [];
  doors: Door[] = [];
  gaps: Gap[] = [];
  gapZ = 0;
  pics: THREE.Object3D[] = [];
  glowers: ((dark: boolean) => void)[] = [];

  constructor(public night: boolean, seed: number, public paint: Paint = {}, public time = night ? 'night' : 'day') {
    this.r = rng(seed);
  }

  add(o: THREE.Object3D, p?: V3, r?: V3, s?: number | V3) { if (p) o.position.set(...p); if (r) o.rotation.set(...r); if (s !== undefined) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); this.g.add(o); return o as any; }

  mesh(g: THREE.BufferGeometry, m: THREE.Material | string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: number | V3 = 1, cast = true) { const o = new THREE.Mesh(g, typeof m === 'string' ? cloth(m) : m); o.castShadow = cast; o.receiveShadow = true; return this.add(o, p, r, s) as THREE.Mesh; }

  box(w: number, h: number, d: number, c: THREE.Material | string, p: V3, r: V3 = [0, 0, 0], round = 0) {
    // Round: soft edges, but never so soft that a cupboard looks melted
    return this.mesh(
      round
        ? G(`rb${w},${h},${d}`, () => {
          const edge = Math.min(0.03, Math.min(w, h, d) * 0.45);
          return new RoundedBoxGeometry(w, h, d, edge < 0.012 ? 1 : 2, edge);
        })
        : G(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
      c, p, r
    );
  }

  cyl(r0: number, r1: number, h: number, c: THREE.Material | string, p: V3, r: V3 = [0, 0, 0], seg = 20) { return this.mesh(G(`c${r0},${r1},${h},${seg}`, () => new THREE.CylinderGeometry(r0, r1, h, seg)), c, p, r); }

  /** A ball, or an egg. The small ones have far fewer triangles: nobody can tell a button from a sphere. */
  ball(rx: number, ry: number, rz: number, c: THREE.Material | string, p: V3, pn = 2.1) {
    const r = Math.max(rx, ry, rz), seg = r < 0.016 ? 3 : r < 0.035 ? 4 : r < 0.08 ? 6 : 8;
    return this.mesh(G(`bl${rx},${ry},${rz},${pn}`, () => blob(rx, ry, rz, pn, seg)), c, p);
  }

  /** A CC0 KayKit model by name: f_ furniture, r_ restaurant, c_ city. */
  put(n: string, x: number, z: number, ry = 0, s = 1, y = 0, paint?: Paint) { const k = n[0] === 'c' ? CS : FS; const o = new THREE.Mesh(modelGeo(n), packMaterial(n[0], paint || this.paint)); o.castShadow = o.receiveShadow = true; return this.add(o, [x, y, z], [0, ry, 0], s * k) as THREE.Mesh; }

  /** A rug. The models are as thick as a mattress, so most of it goes into the floor: shoes should stand on it, not in it. */
  rug(n: string, x: number, z: number, s = 1, paint?: Paint) {
    const g = modelGeo(n);
    if (!g.boundingBox) g.computeBoundingBox();
    return this.put(n, x, z, 0, s, 0.012 - g.boundingBox!.max.y * s * FS, paint);
  }

  metal(c: string, r = 0.35) { return new THREE.MeshStandardMaterial({ color: c, metalness: 0.75, roughness: r }); }

  emit(c: string, k = 1) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }); this.glow.push(m); return m; }

  tex(t: THREE.Texture, rx: number, ry: number, rough = 0.8) { const q = t.clone(); q.repeat.set(rx, ry); q.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: q, roughness: rough }); }

  floor(w: number, d: number, m: THREE.Material | string, z = 0, edge = '#3b2a20') { const t = 0.16; const f = this.box(w, 0.02, d, m, [0, -0.01, z]); f.castShadow = false; this.box(w + 0.06, t, d + 0.06, edge, [0, -0.02 - t / 2, z]); }

  wood(c = '#8a6244', rx = 2, ry = 2) { return this.tex(planks(c, 10, 4), rx, ry, 0.62); }

  tiles(a: string, b: string, n = 8) { return canvasTex(`tile${a}${b}${n}`, 512, 512, (x, w) => { const s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * s, j * s, s, s); } x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, w); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke(); } }); }

  /**
   * Room shell with real openings in the back wall: [centerX, y0, width, height, 'win' | 'door' | color of an office
   * door, options].
   */
  room(
    w: number,
    d: number,
    h: number,
    wall: string,
    floor: THREE.Material | string,
    o: { holes?: [number, number, number, number, string, DoorOpt?][]; wains?: string; side?: 'both' | 'left' | 'right' | 'none'; paper?: string; curtain?: string; trim?: string } = {}
  ) {
    this.floor(w, d, floor);
    const T = 0.12, zb = -d / 2 - T / 2;
    this.gapZ = zb;
    const wm = o.paper ? this.tex(this.wallpaper(wall, o.paper), w * 0.8, h * 0.8, 0.95) : cloth(wall, 0.95, 0.04);
    const tr = o.trim || '#efe6d6';
    const holes = (o.holes || []).slice().sort((a, b) => a[0] - b[0]);
    let x = -w / 2;

    for (const [cx, y0, ww, hh, kind, opt] of holes) {
      const l = cx - ww / 2;
      if (l > x + 0.01) this.box(l - x, h, T, wm, [(l + x) / 2, h / 2, zb]);
      if (y0 > 0.01) this.box(ww, y0, T, wm, [cx, y0 / 2, zb]);
      if (y0 + hh < h) this.box(ww, h - y0 - hh, T, wm, [cx, (h + y0 + hh) / 2, zb]);
      x = cx + ww / 2;
      if (kind === 'open') continue;
      if (kind === 'win') this.window(cx, y0, ww, hh, zb, tr, o.curtain);
      else
        this.door(cx, ww, hh, zb, kind === 'door' ? '#7d5a42' : kind, tr, {
          look: kind === 'door' ? 'panel' : 'office',
          side: cx > 0 ? w / 2 - cx : w / 2 + cx,
          wall,
          ...opt
        });
    }

    if (x < w / 2 - 0.01) this.box(w / 2 - x, h, T, wm, [(w / 2 + x) / 2, h / 2, zb]);
    const side = o.side || 'both';
    if (side === 'both' || side === 'left') {
      const o = this.box(T, h, d, wm, [-w / 2 - T / 2, h / 2, 0]);
      o.castShadow = false;
      o.userData.live = true;
      this.walls.push({ o, nx: 1 });
    }
    if (side === 'both' || side === 'right') {
      const o = this.box(T, h, d, wm, [w / 2 + T / 2, h / 2, 0]);
      o.castShadow = false;
      o.userData.live = true;
      this.walls.push({ o, nx: -1 });
    }

    x = -w / 2;
    const base = (a: number, b: number) => { if (b - a > 0.05) { this.box(b - a, 0.13, 0.03, tr, [(a + b) / 2, 0.065, -d / 2 + 0.015]); if (o.wains) { this.box(b - a, 0.82, 0.02, o.wains, [(a + b) / 2, 0.5, -d / 2 + 0.01]); this.box(b - a, 0.05, 0.05, tr, [(a + b) / 2, 0.93, -d / 2 + 0.02]); } } };
    for (const [cx, y0, ww] of holes) if (y0 < 0.1) { base(x, cx - ww / 2 - 0.08); x = cx + ww / 2 + 0.08; }
    base(x, w / 2);
    if (side !== 'none') for (const s of [-1, 1]) if (side === 'both' || (side === 'left') === s < 0) this.box(0.03, 0.13, d, tr, [s * (w / 2 - 0.015), 0.065, 0]);
  }

  wallpaper(a: string, b: string) { return canvasTex('wp' + a + b, 256, 256, (x, w) => { x.fillStyle = a; x.fillRect(0, 0, w, w); x.fillStyle = b; x.globalAlpha = 0.5; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X = i * 64 + (j % 2) * 32 + 16, Y = j * 64 + 32; x.beginPath(); x.ellipse(X, Y, 5, 11, 0.5, 0, 7); x.ellipse(X + 9, Y - 6, 4, 9, -0.6, 0, 7); x.fill(); x.fillRect(X + 3, Y, 2, 17); } }); }

  /**
   * A real opening with a pane of glass in it. What's outside is painted by vista.ts and only shows through openings
   * like this one.
   */
  window(cx: number, y0: number, w: number, h: number, z: number, tr = '#efe6d6', blind?: string) {
    const f = 0.06;
    this.box(w + f * 2 + 0.08, f * 0.8, 0.26, tr, [cx, y0 - f / 2, z + 0.07]);
    this.box(w + f * 2, f, 0.17, tr, [cx, y0 + h + f / 2, z]);

    for (const s of [-1, 1]) this.box(f, h, 0.17, tr, [cx + s * (w / 2 + f / 2), y0 + h / 2, z]);

    this.box(0.035, h, 0.05, tr, [cx, y0 + h / 2, z]);
    this.box(w, 0.035, 0.05, tr, [cx, y0 + h * 0.55, z]);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: '#bcd6e4', transparent: true, opacity: 0.07, depthWrite: false })
    );

    glass.userData.scan = true;
    this.add(glass, [cx, y0 + h / 2, z + 0.01]);
    this.glass.push(glass);
    this.gaps.push([cx - w / 2, cx + w / 2, y0, y0 + h]);

    if (blind) {
      this.box(w - 0.02, h * 0.17, 0.02, '#e8e4da', [cx, y0 + h * 0.915, z + 0.05]);
      this.box(w - 0.02, 0.03, 0.035, '#cfcabd', [cx, y0 + h * 0.825, z + 0.055]);
      this.cyl(0.004, 0.004, 0.16, '#cfcabd', [cx, y0 + h * 0.77, z + 0.06], [0, 0, 0], 6);
      this.ball(0.012, 0.016, 0.012, '#cfcabd', [cx, y0 + h * 0.77 - 0.09, z + 0.06]);
    }
    if (!this.night && this.time !== 'dusk') this.sunPatch(cx, z, w, h);
  }

  /** The shape of the window, lying on the floor in front of it. */
  sunPatch(cx: number, z: number, w: number, h: number) {
    const t = canvasTex('sunpatch', 128, 160, x => {
      x.filter = 'blur(3px)';
      x.fillStyle = '#fff';
      for (const [a, b, c, d] of [[10, 10, 50, 62], [68, 10, 50, 62], [10, 80, 50, 70], [68, 80, 50, 70]])
        x.fillRect(a, b, c, d);
    });

    const low = this.time !== 'day';
    const g = new THREE.PlaneGeometry(w * 1.05, h * (low ? 1.35 : 0.85));
    const P = g.getAttribute('position');
    for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) - P.getY(i) * 0.42);

    const m = new THREE.MeshBasicMaterial({
      map: t,
      color: this.time === 'golden' ? '#ff9a4a' : this.time === 'morning' ? '#ffd9a0' : '#fff0d0',
      transparent: true,
      opacity: low ? 0.3 : 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const o = new THREE.Mesh(g, m);
    o.userData.noscan = true;
    o.renderOrder = 1;
    this.add(o, [cx + 0.55, 0.012, z + 1.15 + h * 0.4], [-Math.PI / 2, 0, 0]);
  }

  /**
   * A door on hinges, its frame, and something to look into behind it. look: what it's made of. behind: a hallway, the
   * inside of a home, an office corridor, or outside. hinge: which side it hangs on.
   */
  door(cx: number, w: number, h: number, z: number, c: string, tr = '#efe6d6', o: DoorOpt = {}): Door {
    const look = o.look || 'panel';
    const behind = o.behind || (look === 'office' ? 'work' : 'home');
    const hinge = o.hinge || (cx >= 0 ? 'r' : 'l');
    const into = o.into || 1, f = 0.08;

    const frame = new THREE.Group(), leaves: Leaf[] = [], outer = this.g;
    this.add(frame, [0, 0, 0]);

    const inside = (g: THREE.Object3D, draw: () => void) => {
      const old = this.g;
      this.g = g as THREE.Group;
      draw();
      this.g = old;
    };
    inside(frame, () => {
      const F = new THREE.Group();
      F.userData.live = true;
      frame.add(F);
      inside(F, () => {
        for (const s of [-1, 1]) this.box(f, h, 0.18, tr, [cx + s * (w / 2 + f / 2), h / 2, z]);
        this.box(w + f * 2, f, 0.18, tr, [cx, h + f / 2, z]);
        this.box(w, 0.015, 0.16, '#6a5a4a', [cx, 0.004, z]);
      });
    });
    const lf = (width: number, side: 1 | -1, x0: number) => {
      // Side 1: the hinge is on the right and the leaf reaches left
      const pivot = new THREE.Group();
      pivot.userData.live = pivot.userData.loose = true;
      pivot.position.set(x0, 0, z + (o.swing === -1 ? -0.03 : 0.03));
      (frame.children[0] as THREE.Group).add(pivot);

      inside(pivot, () => this.leaf(-side * width / 2, width, h, side, c, look, tr));
      return pivot;
    };
    const wide = Math.min(
      1.75,
      o.side !== undefined && o.swing !== -1 ? Math.PI / 2 + clampTo(((o.side - w / 2) / w) * 1.2, 0, 0.3) : 1.6
    );
    const swing = o.swing || 1;
    if (look === 'sliding') {
      for (const s of [-1, 1] as const) {
        const p = lf(w / 2, s as 1 | -1, cx + s * w / 2);
        p.userData.x0 = p.position.x;
        leaves.push({ pivot: p, far: s * w * 0.46, slide: true });
      }
    } else if (look === 'double')
      for (const s of [-1, 1] as const)
        leaves.push({ pivot: lf(w / 2, s as 1 | -1, cx + s * w / 2), far: s * swing * 1.45 });
    else {
      const s = hinge === 'r' ? 1 : -1;
      leaves.push({ pivot: lf(w, s as 1 | -1, cx + s * w / 2), far: s * swing * wide });
    }
    if (behind === 'out') {
      this.gaps.push([cx - w / 2, cx + w / 2, 0, h]);
      if (!this.gapZ) this.gapZ = z;
      this.beyond(cx, w, h, z, 'out', tr, o.wall);
    } else this.beyond(cx, w, h, z, behind, tr, o.wall);

    const d = new Door(
      { x: cx, z, w, h, into, out: { x: cx, z: z - into * 0.75 }, inside: { x: cx, z: z + into * 0.55 } },
      leaves,
      frame.children[0]
    );
    this.doors.push(d);
    this.ups.push(dt => d.update(dt));
    this.g = outer;
    return d;
  }

  /** One door leaf, hanging from x = 0. */
  private leaf(mid: number, w: number, h: number, side: number, c: string, look: string, tr: string) {
    const T = 0.045;
    const brass = this.metal(look === 'panel' || look === 'front' ? '#c9a24a' : '#aeb4b8', 0.3);
    const dark = cloth(mixHex(c, '#000000', 0.16), 0.75);
    const H = h - 0.02, grip = mid - side * w * 0.38;
    if (look === 'glass' || look === 'sliding') {
      const m = this.metal(c, 0.45);
      const glass = new THREE.MeshPhysicalMaterial({
        color: '#cfe4ea',
        transparent: true,
        opacity: 0.22,
        roughness: 0.05
      });

      for (const s of [-1, 1]) this.box(0.07, H, T, m, [mid + s * (w / 2 - 0.035), H / 2, 0]);
      for (const [y, t] of [[0.09, 0.18], [H - 0.05, 0.1], [H * 0.47, 0.05]])
        this.box(w - 0.1, t, T * 0.9, m, [mid, y, 0]);

      const pane = this.box(w - 0.13, H - 0.2, 0.012, glass, [mid, H / 2 + 0.04, 0]);
      pane.castShadow = false;
      pane.userData.scan = true;
      if (look === 'glass')
        for (const s of [-1, 1]) this.cyl(0.014, 0.014, 0.42, brass, [grip, H * 0.5, s * 0.06], [0, 0, 0], 10);
      return;
    }
    this.box(w - 0.012, H, T, cloth(c, 0.7), [mid, H / 2 + 0.01, 0]);
    if (look === 'office') {
      const glass = new THREE.MeshPhysicalMaterial({
        color: '#dfeef0',
        roughness: 0.1,
        transparent: true,
        opacity: 0.45
      });
      this.box(0.16, 0.7, T + 0.008, tr, [grip + side * 0.03, H * 0.7, 0]);
      this.box(0.11, 0.62, T + 0.014, glass, [grip + side * 0.03, H * 0.7, 0]);
      for (const s of [-1, 1]) this.box(w * 0.7, 0.16, 0.006, brass, [mid, 0.12, s * (T / 2 + 0.003)]);
    } else
      for (const s of [-1, 1])
        for (const [y, ph] of (look === 'front' ? [[0.27, 0.56]] : [[0.7, 0.9], [0.24, 0.62]]) as [number, number][])
          for (const q of [-1, 1])
            this.box(
              w * 0.34, ph, 0.012, dark,
              [mid + q * w * 0.205, H * y + (look === 'front' ? 0.02 : 0), s * (T / 2 + 0.004)], [0, 0, 0], 1
            );
    if (look === 'front') {
      const lit =
        this.night ? this.emit('#ffd79a', 0.9) : new THREE.MeshStandardMaterial({ color: '#8fa9b5', roughness: 0.2 });
      for (const q of [-1, 0, 1]) this.box(0.17, 0.42, T + 0.012, lit, [mid + q * 0.21, H * 0.79, 0]);
      this.box(0.24, 0.06, T + 0.02, brass, [mid, H * 0.52, 0]);
    }
    for (const s of [-1, 1]) {
      this.cyl(0.03, 0.03, 0.012, brass, [grip, H * 0.47, s * (T / 2 + 0.006)], [Math.PI / 2, 0, 0], 16);
      if (look === 'office') this.box(0.12, 0.018, 0.018, brass, [grip + side * 0.05, H * 0.47, s * (T / 2 + 0.045)]);
      else this.ball(0.032, 0.032, 0.03, brass, [grip, H * 0.47, s * (T / 2 + 0.045)]);
    }
    for (const y of [0.16, 0.84]) this.cyl(0.011, 0.011, 0.1, brass, [side * 0.004, H * y, 0.02], [0, 0, 0], 8);
  }

  /** The bit of the building you glimpse when a door opens. */
  private beyond(cx: number, w: number, h: number, z: number, kind: Behind, tr: string, wall = '#c9bba6') {
    const g = new THREE.Group(), old = this.g;
    g.userData.beyond = true;
    this.add(g, [0, 0, 0]);
    this.g = g;
    const deep = 1.45, back = z - 0.07 - deep, W = 3.4;

    if (kind === 'out') {
      this.box(w + 1.5, 0.12, 1.5, '#8f8a80', [cx, -0.08, z - 0.8]);
      this.g = old;
      return;
    }
    const paint = kind === 'work' ? '#aeb9b8' : kind === 'dark' ? '#2a2f36' : mixHex(wall, '#d9cbb4', 0.35);
    const glow = (c: string, k: number) => new THREE.MeshStandardMaterial({
      color: c,
      roughness: 0.95,
      emissive: new THREE.Color(c),
      emissiveIntensity: k
    });
    const k = kind === 'dark' ? 0.05 : this.night ? 0.2 : 0.34;
    const wm = glow(paint, k);

    this.box(W, 0.02, deep, kind === 'work' ? glow('#66757a', k * 0.6) : glow('#7a5a40', k * 0.6), [
      cx, -0.012, z - 0.06 - deep / 2
    ]);
    this.box(W, h + 0.5, 0.04, wm, [cx, (h + 0.5) / 2, back]);
    this.box(W, 0.12, 0.05, glow(tr, k), [cx, 0.06, back + 0.03]);

    if (kind === 'work') {
      this.box(0.62, 0.42, 0.03, glow('#e9ece6', k), [cx + 0.1, 1.55, back + 0.04]);
      for (let i = 0; i < 3; i++)
        this.box(0.13, 0.17, 0.006, glow(['#e2b65a', '#c9684a', '#8fb0bd'][i], k), [
          cx - 0.08 + i * 0.17, 1.56, back + 0.06
        ]);
    } else if (kind !== 'dark') {
      this.box(0.46, 0.56, 0.03, glow('#4a3428', k), [cx - 0.08, 1.6, back + 0.04]);
      this.box(0.37, 0.47, 0.006, glow('#cbb98f', k), [cx - 0.08, 1.6, back + 0.06]);
      this.box(0.16, 0.2, 0.008, glow('#7d8f7a', k), [cx - 0.12, 1.54, back + 0.066]);
    }
    if (kind !== 'dark') {
      const L = this.box(0.3, 0.05, 0.3, this.emit(kind === 'work' ? '#eef4f0' : '#ffe0ae', this.night ? 1.25 : 0.95), [
        cx + 0.2, h + 0.36, z - 0.7
      ]);
      L.castShadow = false;
    }
    this.g = old;
  }

  frame(x: number, y: number, z: number, w = 0.5, h = 0.4, seed = 1, ry = 0) {
    const cs = [['#d9c9a8', '#7d9a8a', '#c56b4e'], ['#c7d5da', '#4e6d84', '#e2b65a'], ['#efe0cf', '#a4576a', '#394a5a'], ['#dfe3d0', '#58724c', '#d08a4a']][seed % 4];
    const t = canvasTex(`art${seed}`, 128, 128, (c, s) => { const r = rng(seed * 77 + 3); c.fillStyle = cs[0]; c.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { c.fillStyle = cs[1 + (i % 2)]; c.globalAlpha = 0.85; c.beginPath(); r() > 0.5 ? c.ellipse(r() * s, s * (0.4 + r() * 0.6), 18 + r() * 34, 12 + r() * 26, r() * 3, 0, 7) : c.rect(r() * s * 0.7, s * (0.3 + r() * 0.5), 20 + r() * 50, 12 + r() * 40); c.fill(); } });
    const g = new THREE.Group();
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), cloth(seed % 2 ? '#5b4030' : '#2f2b2a'));
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.09, h - 0.09), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    a.position.z = 0.019;
    g.add(f, a);
    f.castShadow = true;
    g.userData.live = true;
    this.pics.push(g);
    this.add(g, [x, y, z], [0, ry, 0]);
  }

  /** A window in a house across the street: sky in the glass by day, and after dark somebody's home, or not. */
  farWindow(home: boolean) {
    const m = new THREE.MeshBasicMaterial();
    this.glowers.push(dark => m.color.set(dark ? (home ? '#ffd79a' : '#161f29') : '#7f97a8').multiplyScalar(dark ? 0.92 : 0.62));
    return m;
  }

  /** Something that shines more after dark. The world calls these when the time of day changes. */
  glows(m: THREE.Material, dark: number, day = 0) {
    const q = m as any, base = q.isMeshBasicMaterial ? q.color.clone() : null;
    this.glowers.push(on => {
      const k = on ? dark : day;
      if (base) q.color.copy(base).multiplyScalar(k);
      else q.emissiveIntensity = k;
    });
    return m;
  }

  /** A lamp. After dark it's on: the shade glows, and the light comes from inside it. */
  lamp(x: number, z: number, y = 0, table = false, c = '#ffcf94', k = 1, o: { shade?: string; base?: string } = {}) {
    const r0 = table ? 0.085 : 0.15, r1 = table ? 0.145 : 0.23;
    const hs = table ? 0.18 : 0.27, foot = y + (table ? 0.25 : 1.36);
    const base = o.base || (table ? '#8c5a40' : '#4b4441');
    const shade = o.shade || '#ead3b4';
    if (table) {
      this.mesh(
        G('lampfoot', () => new THREE.LatheGeometry(
          [
            [0, 0], [0.07, 0], [0.075, 0.012], [0.045, 0.03], [0.065, 0.075], [0.06, 0.12], [0.022, 0.165],
            [0.012, 0.18], [0.012, 0.25], [0, 0.25]
          ].map(q => new THREE.Vector2(q[0], q[1])),
          22
        )),
        base,
        [x, y, z]
      );
    } else {
      this.cyl(0.13, 0.15, 0.025, base, [x, y + 0.013, z]);
      this.cyl(0.012, 0.012, 1.36, base, [x, y + 0.69, z], [0, 0, 0], 10);
    }
    const glow = canvasTex('lampglow', 8, 64, (q, w, h) => {
      const g = q.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6e6e6e');
      g.addColorStop(0.45, '#ffffff');
      g.addColorStop(1, '#a8a8a8');
      q.fillStyle = g;
      q.fillRect(0, 0, w, h);
    });

    const m = new THREE.MeshStandardMaterial({
      color: shade,
      roughness: 0.9,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(c),
      emissiveMap: glow
    });
    this.glows(m, 0.92);

    this.mesh(G(`shade${table}`, () => new THREE.CylinderGeometry(r0, r1, hs, 28, 1, true)), m, [
      x, foot + hs / 2, z
    ]).castShadow = false;

    const bulb = this.ball(0.032, 0.04, 0.032, this.glows(new THREE.MeshBasicMaterial({ color: c }), 1.5, 0.5), [
      x, foot + hs * 0.42, z
    ]);
    bulb.castShadow = false;
    this.lamps.push({ p: [x, foot + hs * 0.55, z + 0.1], c, i: (table ? 2.7 : 5) * k, d: table ? 4.2 : 6.5 });
  }

  /** Hangs from the ceiling. `always`: it's on by day too, like in a bar. */
  pendant(x: number, y: number, z: number, c = '#c46a3a', always = false, k = 1) {
    // the shade throws no shadow, so its cord shouldn't either
    this.cyl(0.006, 0.006, 3.4 - y, '#1d1a19', [x, y + 0.1 + (3.4 - y) / 2, z], [0, 0, 0], 6).castShadow = false;
    this.cyl(0.03, 0.04, 0.05, '#1d1a19', [x, y + 0.12, z], [0, 0, 0], 12).castShadow = false;

    this.mesh(
      G('shade', () => new THREE.CylinderGeometry(0.06, 0.24, 0.2, 28, 1, true)),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }),
      [x, y, z]
    ).castShadow = false;
    const day = always ? 0.8 : 0;

    const inner = new THREE.MeshStandardMaterial({
      color: '#fff1dc',
      side: THREE.BackSide,
      roughness: 0.8,
      emissive: new THREE.Color('#ffd49a')
    });
    this.glows(inner, 0.95, day);

    this.mesh(G('shadein', () => new THREE.CylinderGeometry(0.057, 0.236, 0.196, 28, 1, true)), inner, [
      x, y - 0.002, z
    ]).castShadow = false;

    const b = this.ball(
      0.05,
      0.055,
      0.05,
      this.glows(new THREE.MeshBasicMaterial({ color: '#ffdca8' }), 1.6, always ? 1.4 : 0.6),
      [x, y - 0.04, z]
    );
    b.castShadow = false;
    this.lamps.push({ p: [x, y - 0.24, z], c: '#ffcf94', i: 4 * k, d: 5, day: always ? 0.6 : 0 });
  }

  /** A long light in the ceiling of an office, a shop or a hospital. On by day too. */
  tube(x: number, y: number, z: number, w = 1.5, c = '#f3f6f2', k = 1, d = 0.24) {
    this.box(w + 0.06, 0.05, d + 0.06, '#d5d8d4', [x, y + 0.02, z]).castShadow = false;
    const m = this.glows(new THREE.MeshBasicMaterial({ color: c }), 1.35, 1.05);
    this.box(w, 0.03, d, m, [x, y - 0.012, z]).castShadow = false;
    this.lamps.push({ p: [x, y - 0.45, z + 0.1], c: mixHex(c, '#eaf2ff', 0.3), i: 6 * k, d: 6.5, day: 0.3 });
  }

  /** Just light, from no lamp you can see. */
  light(p: V3, c: string, i: number, d = 6, day = 0) {
    this.lamps.push({ p, c, i, d, day });
  }

  plant(x: number, z: number, s = 1, y = 0) { const t = '#5d7d4a'; this.cyl(0.16 * s, 0.12 * s, 0.26 * s, '#b96f4c', [x, y + 0.13 * s, z]); for (let i = 0; i < 9; i++) { const a = i * 2.4, l = 0.32 + this.r() * 0.3; const b = this.mesh(G('leaf', () => blob(0.055, 0.24, 0.012, 2.1, 6)), i % 3 ? t : '#769a57', [x + Math.sin(a) * 0.1 * s, y + (0.3 + l * 0.42) * s, z + Math.cos(a) * 0.1 * s], [Math.cos(a) * 0.55, a * 0.2, -Math.sin(a) * 0.55], s * (0.8 + l * 0.7)); b.castShadow = true; } }

  books(x: number, y: number, z: number, n = 8, ry = 0) { const g = new THREE.Group(); let q = 0; const cs = ['#a5523c', '#41617a', '#d8b25a', '#5d7a58', '#7a5270', '#e3d8c4', '#2f3c46']; for (let i = 0; i < n; i++) { const w = 0.025 + this.r() * 0.03, h = 0.17 + this.r() * 0.09; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), cloth(cs[Math.floor(this.r() * cs.length)])); b.position.set(q + w / 2, h / 2, 0); b.castShadow = true; g.add(b); q += w + 0.003; } this.add(g, [x, y, z], [0, ry, 0]); }

  shelfUnit(x: number, z: number, ry = 0, w = 1.2, h = 1.9, c = '#7b5740', fill = true) { const g = new THREE.Group(); const old = this.g; this.g = g; this.box(w, h, 0.03, c, [0, h / 2, -0.15]); for (const s of [-1, 1]) this.box(0.04, h, 0.32, c, [s * w / 2, h / 2, 0]); const n = Math.round(h / 0.38); for (let i = 0; i <= n; i++) { const y = 0.05 + (i * (h - 0.08)) / n; this.box(w, 0.035, 0.32, c, [0, y, 0]); if (fill && i < n) { let q = -w / 2 + 0.06; while (q < w / 2 - 0.3) { if (this.r() > 0.28) { const k = 3 + Math.floor(this.r() * 6); this.books(q, y + 0.02, 0, k); q += k * 0.046 + 0.05; } else { this.ball(0.05, 0.07, 0.05, ['#b9724c', '#7d9aa0', '#d9c79a'][Math.floor(this.r() * 3)], [q + 0.08, y + 0.09, 0]); q += 0.2; } } } } this.g = old; this.add(g, [x, 0, z], [0, ry, 0]); }

  monitor(x: number, y: number, z: number, ry = 0, on = true) { const g = new THREE.Group(), o = this.g; this.g = g; this.box(0.52, 0.32, 0.025, '#1c1e22', [0, 0.27, 0]); this.box(0.48, 0.28, 0.004, on ? this.emit('#8fb6c8', 0.55) : '#22262c', [0, 0.27, 0.015]); this.box(0.05, 0.13, 0.03, '#2a2d33', [0, 0.07, -0.01]); this.box(0.2, 0.012, 0.14, '#2a2d33', [0, 0.006, 0]); this.g = o; this.add(g, [x, y, z], [0, ry, 0]); }

  desk(x: number, z: number, ry = 0, w = 1.4, c = '#c49a6c', mon = true) { const g = new THREE.Group(), o = this.g; this.g = g; this.box(w, 0.045, 0.7, c, [0, 0.73, 0]); for (const s of [-1, 1]) { this.box(0.045, 0.71, 0.05, '#4a4d52', [s * (w / 2 - 0.06), 0.355, 0.28]); this.box(0.045, 0.71, 0.05, '#4a4d52', [s * (w / 2 - 0.06), 0.355, -0.28]); } if (mon) { this.monitor(-0.18, 0.755, -0.12, Math.PI); this.box(0.34, 0.014, 0.12, '#d9d5cc', [-0.18, 0.76, -0.27]); this.cyl(0.035, 0.03, 0.09, '#d0694b', [0.4, 0.8, -0.1]); this.box(0.2, 0.02, 0.27, '#f0ece2', [0.32, 0.765, 0.16], [0, 0.2, 0]); } this.g = o; this.add(g, [x, 0, z], [0, ry, 0]); }

  officeChair(x: number, z: number, ry = 0, c = '#46566a') { const g = new THREE.Group(), o = this.g; this.g = g; this.box(0.46, 0.08, 0.44, c, [0, 0.46, 0], [0, 0, 0], 1); this.box(0.42, 0.5, 0.07, c, [0, 0.79, -0.21], [-0.1, 0, 0], 1); this.cyl(0.03, 0.03, 0.34, '#2a2c30', [0, 0.26, 0]); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; this.box(0.04, 0.03, 0.26, '#2a2c30', [Math.sin(a) * 0.13, 0.07, Math.cos(a) * 0.13], [0, a, 0]); } this.g = o; this.add(g, [x, 0, z], [0, ry, 0]); }

  sofa(x: number, z: number, ry = 0, p?: Paint) { this.put('f_couch_pillows', x, z, ry, 1.02, 0, p); }

  tree(x: number, z: number, s = 1, c = '#5f8a4c') { this.cyl(0.09 * s, 0.14 * s, 1.5 * s, '#6d4c36', [x, 0.75 * s, z], [0, 0, 0], 10); for (let i = 0; i < 6; i++) { const a = i * 1.9; this.ball(0.62, 0.55, 0.62, i % 2 ? c : '#6f9a54', [x + Math.sin(a) * 0.42 * s, (1.85 + (i % 3) * 0.36) * s, z + Math.cos(a) * 0.42 * s]).scale.setScalar(s * (0.8 + this.r() * 0.35)); } }

  grass(w: number, d: number, c = '#6f9450') {
    const t = canvasTex('grass' + c, 512, 512, (x, s) => { const r = rng(4); x.fillStyle = c; x.fillRect(0, 0, s, s); for (let i = 0; i < 5200; i++) { const k = r(); x.strokeStyle = k > 0.6 ? '#8bb060' : k > 0.25 ? '#5b7f42' : '#a4bf6e'; x.globalAlpha = 0.5; x.lineWidth = 1.6; const X = r() * s, Y = r() * s; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + r() * 6 - 3, Y - 5 - r() * 8); x.stroke(); } });
    const ground = this.tex(t, w / 2.2, d / 2.2, 0.95);
    this.floor(w, d, ground, 0, '#4d3a2a');
    const tuft = G('tuft', () => new THREE.ConeGeometry(0.012, 0.11, 4));
    const n = 420, im = new THREE.InstancedMesh(tuft, cloth('#7fa458'), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) { e.set(this.r() * 0.5 - 0.25, this.r() * 6, this.r() * 0.5 - 0.25); m.compose(new THREE.Vector3((this.r() - 0.5) * w * 0.98, 0.045, (this.r() - 0.5) * d * 0.98), q.setFromEuler(e), new THREE.Vector3(1, 0.6 + this.r() * 0.9, 1)); im.setMatrixAt(i, m); }
    im.receiveShadow = true;
    this.g.add(im);
    return ground;
  }

  /** Only the grass itself, for ground that goes on under something else. */
  turf(c = '#6f9450') {
    const old = this.g;
    this.g = new THREE.Group();
    const m = this.grass(2.2, 2.2, c);
    this.g = old;
    return m;
  }

  fence(x0: number, x1: number, z: number, h = 1.3, c = '#a67c56') { const n = Math.round((x1 - x0) / 0.17); for (let i = 0; i < n; i++) this.box(0.15, h + (i % 2) * 0.03, 0.03, i % 4 ? c : '#9a7150', [x0 + 0.085 + i * 0.17, h / 2, z]); for (const y of [0.35, h - 0.3]) this.box(x1 - x0, 0.07, 0.04, '#8a6346', [(x0 + x1) / 2, y, z - 0.03]); }

  sign(text: string, x: number, y: number, z: number, w = 1.6, h = 0.4, bg = '#7c2f2a', fg = '#f6e6c4', lit = false, ry = 0) { const t = canvasTex(`sign${text}${bg}${fg}`, 1024, Math.round((1024 * h) / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 8; c.strokeRect(16, 16, W - 32, H - 32); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = H * 0.56; c.font = `800 ${s}px Anybody, sans-serif`; const m = c.measureText(text).width; if (m > W * 0.86) { s *= (W * 0.86) / m; c.font = `800 ${s}px Anybody, sans-serif`; } c.fillText(text, W / 2, H * 0.54); }); const m = lit ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.2, 1.1) }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }); const b = this.box(w, h, 0.05, '#3a2a22', [x, y, z], [0, ry, 0]); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.z = 0.027; b.add(p); return b; }

  can(x: number, z: number, y = 0) { this.cyl(0.2, 0.17, 0.62, '#4d5f5a', [x, y + 0.31, z]); this.mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 24), '#3d4c48', [x, y + 0.62, z], [Math.PI / 2, 0, 0]); this.cyl(0.18, 0.18, 0.012, '#1d2523', [x, y + 0.6, z]); this.box(0.42, 0.05, 0.42, '#5d726c', [x, y + 0.4, z], [0, 0, 0], 1); }

  city(z: number, n = 7, x0 = -9, gap = 2.7, y = 0) { const bs = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']; for (let i = 0; i < n; i++) this.put(`c_building_${bs[(i * 3 + Math.floor(this.r() * 2)) % 8]}_withoutBase`, x0 + i * gap, z, 0, 0.72 + this.r() * 0.16, y); }

  done(o: Partial<BuiltSet>): BuiltSet {
    const ups = this.ups;
    return {
      g: this.g,
      marks: [
        { x: 0, z: 0 }, { x: 0.92, z: -0.22, yaw: -0.22 }, { x: -0.92, z: -0.22, yaw: 0.22 },
        { x: 1.72, z: -0.75, yaw: -0.4 }, { x: -1.72, z: -0.75, yaw: 0.4 }
      ],
      seats: [],
      cam: { pos: [0, 1.72, 4.7], look: [0, 1.0, -0.3], fov: 34 },
      indoor: true,
      lamps: this.lamps,
      glass: this.glass,
      glow: this.glow,
      walls: this.walls,
      doors: this.doors,
      gaps: this.gaps,
      gapZ: this.gapZ,
      pics: this.pics,
      couch: this.paint.blue,
      glowers: this.glowers,
      amb: 'room',
      wing: 4.2,
      update: ups.length ? (dt, t) => ups.forEach(f => f(dt, t)) : undefined,
      ...o
    };
  }
}

export { grain };
const LAYER = 7;

/**
 * Left alone, three.js draws things in the order their materials were made: walls first, then everything that covers
 * them. The other way around, the graphics chip can skip what's hidden. Small numbers are drawn first.
 */
export function drawAt(root: THREE.Object3D, order: number) {
  root.traverse((o: any) => {
    if (o.isMesh && !o.renderOrder && !Array.isArray(o.material) && !o.material.transparent) o.renderOrder = order;
  });
}

/** Walls, floors and ceilings come last. */
export function wallsLast(room: THREE.Object3D) {
  const box = new THREE.Box3(), size = new THREE.Vector3();
  room.traverse((o: any) => {
    if (!o.isMesh || o.renderOrder || Array.isArray(o.material) || o.material.transparent) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).getSize(size);
    if (size.x > 3 && (size.y > 1.8 || size.z > 3)) o.renderOrder = 3;
  });
}

/**
 * Everything in a room that never moves and shares a material becomes one mesh, so a room full of small things draws as
 * fast as an empty one. The originals stay, on a layer the camera doesn't see: they're what people bump into, and what
 * the points are taken from.
 */
export function bake(root: THREE.Object3D) {
  const groups = new Map<string, { m: THREE.Material; cast: boolean; got: boolean; order: number; list: THREE.Mesh[] }>();
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();

  const visit = (o: any) => {
    if (o.userData.live || o.userData.loose || o.userData.noscan) return;
    for (const c of o.children) visit(c);

    if (
      !o.isMesh ||
      o.isInstancedMesh ||
      !o.visible ||
      Array.isArray(o.material) ||
      o.material.transparent ||
      o.material.isShaderMaterial ||
      !o.geometry.getAttribute('uv') ||
      !o.geometry.getAttribute('normal')
    ) return;

    const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join();
    let g = groups.get(key);
    if (!g)
      groups.set(
        key,
        (g = { m: o.material, cast: o.castShadow, got: o.receiveShadow, order: o.renderOrder, list: [] })
      );
    g.list.push(o);
  };

  visit(root);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), N = new THREE.Matrix3();
  const M = new THREE.Matrix4();

  for (const g of groups.values()) {
    if (g.list.length < 2) continue;
    let nv = 0, ni = 0;
    for (const o of g.list) {
      nv += o.geometry.getAttribute('position').count;
      ni += o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count;
    }

    const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3);
    const U = new Float32Array(nv * 2);
    const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, k = 0;

    for (const o of g.list) {
      const a = o.geometry.getAttribute('position');
      const b = o.geometry.getAttribute('normal');
      const c = o.geometry.getAttribute('uv'), ix = o.geometry.index;
      M.multiplyMatrices(back, o.matrixWorld);
      N.getNormalMatrix(M);
      const flip = M.determinant() < 0;

      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i).applyMatrix4(M);
        n.fromBufferAttribute(b, i).applyMatrix3(N).normalize();
        P.set([p.x, p.y, p.z], (v + i) * 3);
        Q.set([n.x, n.y, n.z], (v + i) * 3);
        U[(v + i) * 2] = c.getX(i);
        U[(v + i) * 2 + 1] = c.getY(i);
      }

      const cnt = ix ? ix.count : a.count;
      for (let i = 0; i < cnt; i += 3) {
        const [x, y, z] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2];
        I[k++] = v + x;
        I[k++] = v + (flip ? z : y);
        I[k++] = v + (flip ? y : z);
      }
      v += a.count;
      o.layers.set(LAYER);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.setIndex(new THREE.BufferAttribute(I, 1));

    const o = new THREE.Mesh(geo, g.m);
    o.castShadow = g.cast;
    o.receiveShadow = g.got;
    o.renderOrder = g.order;
    o.userData.noscan = o.userData.baked = true;
    root.add(o);
  }
}

/** One mesh per material, and nothing left over: a cake shouldn't cost sixty draw calls. */
export function fuse(g: THREE.Group) {
  bake(g);
  const dead: THREE.Object3D[] = [];
  g.traverse((o: any) => {
    if (o.isMesh && o.layers.isEnabled(7)) dead.push(o);
    if (o.userData.baked) {
      o.userData.noscan = false;
      o.userData.own = true;
    }
    if (o.userData.live && o !== g) o.traverse((c: any) => (c.userData.moving = true));
  });
  for (const o of dead) o.removeFromParent();
}
