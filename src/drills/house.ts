/**
 * The house for the Memory Palace. It's one connected place: driveway, front door, hall, living room, kitchen, stairs,
 * bathroom, bedroom, attic.
 * The big rooms are the game's own (src/three/sets.ts), the rest is built from the same parts (src/three/kit.ts). A
 * camera walks through it, and whatever you're supposed to remember floats at its spot as a hologram made of points.
 *
 * Where things are, in meters: you come from +z and walk toward -z. The hall runs down the middle, the living room is
 * on the left, the kitchen on the right. The stairs at the end lead to a second floor that starts behind the first one,
 * so nothing needs a hole in a ceiling.
 */
import * as THREE from 'three';
import { clamp, clock, ease, lerp, rng } from '../core/dom';
import { calm } from '../ui/shell';
import { reveal, RV } from '../three/assemble';
import { engine, View } from '../three/engine';
import { BuiltSet, Kit } from '../three/kit';
import { canvasTex, cyc, dust, softEnv } from '../three/looks';
import { SETS } from '../three/sets';

type V3 = [number, number, number];
const V = (p: V3) => new THREE.Vector3(...p);
/** How high up your eyes are. */
const EYE = 1.62;
/** The second floor and the attic. */
const UP = 2.8,
  TOP = 5.7;

/** One place where something can be. */
export interface Stop {
  /** The way it reads after "At", and by itself. */
  at: string;
  name: string;
  /** Where you stand, and where the thing floats. */
  eye: V3;
  thing: V3;
  /** Corners you walk around on the way here. */
  via?: V3[];
  /** Which part of the house you're in, so the rest doesn't have to be drawn. */
  zone: 'out' | 'down' | 'up' | 'top';
  /** Another part you can see from here. */
  also?: 'up' | 'down';
  /** How tall the thing is. */
  size?: number;
}
export const STOPS: Stop[] = [
  {
    at: 'In the driveway',
    name: 'the driveway',
    eye: [1.7, EYE, 11.4],
    thing: [4.7, 1.5, 6.6],
    zone: 'out',
    size: 1.7,
  },
  {
    at: 'At the front door',
    name: 'the front door',
    eye: [0.15, EYE + 0.1, 4.9],
    thing: [0, 1.62, 1.1],
    via: [[0.9, EYE, 8.2]],
    zone: 'out',
    size: 1.2,
  },
  {
    at: 'In the coat closet',
    name: 'the coat closet',
    eye: [-0.92, EYE, -1.35],
    thing: [1.42, 1.38, -1.75],
    via: [
      [0, EYE + 0.05, 1.6],
      [-0.3, EYE, -0.2],
    ],
    zone: 'down',
    size: 1.05,
  },
  {
    at: 'On the couch',
    name: 'the couch',
    eye: [-1.75, EYE, -4.05],
    thing: [-5.0, 1.32, -4.3],
    via: [[-0.35, EYE, -3.1]],
    zone: 'down',
    size: 1.3,
  },
  {
    at: 'In front of the TV',
    name: 'the TV',
    eye: [-3.35, EYE, -3.35],
    thing: [-3.3, 1.35, -6.95],
    via: [[-2.6, EYE, -3.6]],
    zone: 'down',
    size: 1.25,
  },
  {
    at: 'On the kitchen table',
    name: 'the kitchen table',
    eye: [1.95, EYE, -5.2],
    thing: [3.45, 1.28, -2.75],
    via: [
      [-1.5, EYE, -4.1],
      [0.2, EYE, -4.6],
    ],
    zone: 'down',
    size: 1.15,
  },
  {
    at: 'By the fridge',
    name: 'the fridge',
    eye: [2.35, EYE, -5.1],
    thing: [4.62, 1.35, -6.75],
    zone: 'down',
    size: 1.2,
  },
  { at: 'In the sink', name: 'the sink', eye: [2.7, EYE, -4.75], thing: [5.25, 1.5, -4.92], zone: 'down', size: 1.1 },
  {
    at: 'At the back door',
    name: 'the back door',
    eye: [4.05, EYE, -4.35],
    thing: [5.75, 1.35, -1.5],
    via: [[3.3, EYE, -4.8]],
    zone: 'down',
    size: 1.2,
  },
  {
    at: 'On the stairs',
    name: 'the stairs',
    eye: [0, EYE, -5.1],
    thing: [0, 1.95, -8.1],
    via: [
      [2.2, EYE, -4.9],
      [0.6, EYE, -4.6],
    ],
    zone: 'down',
    also: 'up',
    size: 1.15,
  },
  {
    at: 'In the bathtub',
    name: 'the bathtub',
    eye: [-1.3, UP + EYE, -12.25],
    thing: [-4.35, UP + 1.2, -12.55],
    via: [
      [0, EYE, -6.6],
      [0, UP + EYE - 0.6, -9.8],
      [0, UP + EYE, -11.2],
    ],
    zone: 'up',
    size: 1.2,
  },
  {
    at: 'On the laundry basket',
    name: 'the laundry basket',
    eye: [-1.75, UP + EYE, -12.95],
    thing: [-2.55, UP + 1.42, -10.55],
    zone: 'up',
    size: 1.0,
  },
  {
    at: 'On the bed',
    name: 'the bed',
    eye: [1.6, UP + EYE, -12.55],
    thing: [4.85, UP + 1.3, -11.15],
    via: [[0, UP + EYE, -12.7]],
    zone: 'up',
    size: 1.35,
  },
  {
    at: 'In the attic',
    name: 'the attic',
    eye: [0, TOP + EYE, -15.0],
    thing: [0, TOP + 1.2, -18.4],
    via: [
      [0.5, UP + EYE, -12.9],
      [0, UP + EYE + 0.5, -13.5],
      [0, TOP + EYE - 0.5, -14.0],
    ],
    zone: 'top',
    size: 1.2,
  },
];

// ---------- the hologram ----------
const GRID = 104;
/**
 * A picture as colored points: an emoji (or any letters), drawn once and read back. Works offline, because it's a font
 * every computer has.
 */
export function pixels(text: string, color?: string): { x: number; y: number; r: number; g: number; b: number }[] {
  const c = document.createElement('canvas');
  c.width = c.height = GRID;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.font = `${GRID * 0.8}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  if (color) {
    x.font = `800 ${GRID * 0.9}px Anybody,sans-serif`;
    x.fillStyle = color;
  }
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, GRID / 2, GRID * 0.54);
  const d = x.getImageData(0, 0, GRID, GRID).data,
    out: { x: number; y: number; r: number; g: number; b: number }[] = [];
  let x0 = GRID,
    x1 = 0,
    y0 = GRID,
    y1 = 0;
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const k = (j * GRID + i) * 4;
      if (d[k + 3] < 90) continue;
      out.push({ x: i, y: j, r: d[k] / 255, g: d[k + 1] / 255, b: d[k + 2] / 255 });
      x0 = Math.min(x0, i);
      x1 = Math.max(x1, i);
      y0 = Math.min(y0, j);
      y1 = Math.max(y1, j);
    }
  const s = Math.max(x1 - x0, y1 - y0) || 1;
  return out.map(p => ({ ...p, x: (p.x - (x0 + x1) / 2) / s, y: ((y0 + y1) / 2 - p.y) / s }));
}
class Hologram {
  g = new THREE.Group();
  private pts: THREE.Points | null = null;
  private u = {
    uK: { value: 0 },
    uGo: { value: 1 },
    uTime: { value: 0 },
    uPx: { value: 1 },
    uSize: { value: 1 },
    uGlow: { value: 1 },
  };
  private light = new THREE.PointLight('#ffffff', 0, 5, 1.7);
  private ring: THREE.Mesh;
  private to = 0;
  private col = new THREE.Color('#fff');
  constructor() {
    const ring = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uC: { value: this.col }, uK: this.u.uK },
      vertexShader: `
        varying vec2 vQ;
        void main(){
          vQ = uv * 2. - 1.;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }
      `,
      fragmentShader: `
        varying vec2 vQ; uniform vec3 uC; uniform float uK;
        void main(){
          float r = length(vQ);
          float a = exp(-pow((r - .78) * 26., 2.)) * .9 + exp(-pow((r - .55) * 40., 2.)) * .35;
          a += smoothstep(1., 0., r) * .12;
          gl_FragColor = vec4(uC * 1.3, a * uK * step(r, 1.));
        }
      `,
    });
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), ring);
    this.ring.rotation.x = -Math.PI / 2;
    this.g.add(this.ring, this.light);
    this.g.visible = false;
  }
  /** Puts something new here. It arrives as loose points that pull together. */
  show(text: string, at: V3, size: number, floor: number, color?: string) {
    if (this.pts) {
      this.g.remove(this.pts);
      this.pts.geometry.dispose();
      (this.pts.material as THREE.Material).dispose();
    }
    const P = pixels(text, color),
      LAYERS = 3,
      n = P.length * LAYERS,
      pos = new Float32Array(n * 3),
      from = new Float32Array(n * 3),
      col = new Float32Array(n * 3),
      seed = new Float32Array(n),
      r = rng(7),
      c = new THREE.Color();
    this.col.setRGB(0, 0, 0);
    P.forEach((p, i) => {
      c.setRGB(p.r, p.g, p.b, THREE.SRGBColorSpace);
      this.col.add(c);
      for (let l = 0; l < LAYERS; l++) {
        const k = i * LAYERS + l,
          a = r() * 6.283,
          d = 0.5 + r() * 0.9;
        pos.set([p.x * size, p.y * size, (l - 1) * 0.045 * size], k * 3);
        from.set([p.x * size + Math.cos(a) * d, p.y * size - 0.4 + r() * 1.2, Math.sin(a) * d], k * 3);
        const dim = l === 1 ? 1 : 0.55;
        col.set([c.r * dim, c.g * dim, c.b * dim], k * 3);
        seed[k] = r();
      }
    });
    this.col.multiplyScalar(1 / Math.max(1, P.length));
    const h = Math.max(this.col.r, this.col.g, this.col.b, 0.05);
    this.col.multiplyScalar(0.9 / h);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aFrom', new THREE.BufferAttribute(from, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(seed, 1));
    this.u.uSize.value = (size / GRID) * 1.45;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.u,
      vertexShader: `
        attribute vec3 aFrom, aCol; attribute float aS; uniform float uK, uGo, uTime, uPx, uSize, uGlow;
        varying vec3 vC; varying float vA;
        void main(){
          float k = clamp(uK * 1.5 - aS * .5, 0., 1.);
          k = k * k * (3. - 2. * k);
          vec3 p = mix(aFrom, position, max(k, 1. - uGo));
          p += (1. - k) * uGo * .12 * vec3(sin(aS * 90. + uTime), cos(aS * 70. + uTime * 1.3), 0.);
          vec4 v = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * v;
          gl_PointSize = max(1.4, uPx * uSize * (.86 + .28 * aS) / -v.z);
          float line = .86 + .14 * sin(position.y * 130. - uTime * 2.2);
          vC = aCol * (1.35 + .55 * uGlow) * line + .035;
          vA = clamp(uK * 2.2, 0., 1.) * (.5 + .5 * k);
        }
      `,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main(){
          float d = length(gl_PointCoord - .5);
          if (d > .5) discard;
          gl_FragColor = vec4(vC, vA * smoothstep(.5, .34, d));
        }
      `,
    });
    this.pts = new THREE.Points(g, m);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 8;
    this.g.add(this.pts);
    this.g.position.set(...at);
    this.ring.position.y = floor - at[1] + 0.03;
    this.light.color.copy(this.col);
    this.u.uK.value = 0;
    this.u.uGo.value = calm() ? 0 : 1;
    this.to = 1;
    this.g.visible = true;
  }
  hide() {
    this.to = 0;
  }
  update(dt: number, t: number, cam: THREE.Camera) {
    const speed = 1.7 / Math.max(0.02, clock.k);
    this.u.uK.value = this.to
      ? Math.min(1, this.u.uK.value + dt * speed)
      : Math.max(0, this.u.uK.value - dt * speed * 1.5);
    if (!this.to && this.u.uK.value <= 0) {
      this.g.visible = false;
      return;
    }
    this.u.uTime.value = t;
    // how many pixels one meter is, a meter away
    const c = cam as THREE.PerspectiveCamera;
    this.u.uPx.value = (engine.r.getPixelRatio() * engine.h) / (2 * Math.tan((c.fov * Math.PI) / 360));
    const face = Math.atan2(cam.position.x - this.g.position.x, cam.position.z - this.g.position.z);
    if (this.pts) {
      this.pts.rotation.y = face + (calm() ? 0 : Math.sin(t * 0.75) * 0.3);
      this.pts.position.y = calm() ? 0 : Math.sin(t * 1.25) * 0.025;
    }
    const d = cam.position.clone().sub(this.g.position).normalize().multiplyScalar(0.7);
    this.light.position.copy(d);
    this.light.intensity = 1.9 * this.u.uK.value;
  }
}

// ---------- the building ----------
const DUSK = { sky: ['#1d2447', '#5d4a78', '#e08a6a'], glass: ['#4a4a80', '#a06a88', '#f2a27e'] };
interface Room {
  g: THREE.Group;
  zones: Stop['zone'][];
}

export class House implements View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(52, 1, 0.06, 90);
  ao = 2.2;
  aoRadius = 0.4;
  focus = new THREE.Vector3();
  holo = new Hologram();
  private rooms: Room[] = [];
  private lamps: { p: THREE.Vector3; c: THREE.Color; i: number; d: number; zones: Stop['zone'][] }[] = [];
  private bulbs: THREE.PointLight[] = [];
  private sky = cyc(DUSK.sky[0], DUSK.sky[1], DUSK.sky[2], 45);
  private motes = dust(120, [9, 3, 9]);
  private key = new THREE.DirectionalLight('#ffe2c4', 1.5);
  private door!: THREE.Group;
  private open = 0;
  private tOpen = 0;
  private dir = new THREE.Vector3(0, 0, -1);
  private walk: {
    t: number;
    d: number;
    path: THREE.CatmullRomCurve3;
    a: THREE.Vector3;
    b: THREE.Vector3;
    done: () => void;
  } | null = null;
  private at = 0;
  private phase = 0;
  private built = 0;
  private keyTo = new THREE.Vector3(3, 5, 4);
  private zone: Stop['zone'] = 'out';
  private updates: ((dt: number, t: number) => void)[] = [];

  constructor() {
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.03;
    Object.assign(this.key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 26 });
    this.scene.add(this.key, this.key.target, this.sky.mesh, this.motes.pts, this.holo.g);
    this.sky.u.uStars.value = 0.5;
    this.scene.environment = softEnv(engine.r, '#5a5f8a', '#d99a86', '#4a4048', 1);
    (this.scene as any).environmentIntensity = 0.62;
    for (let i = 0; i < 4; i++) {
      const b = new THREE.PointLight('#ffcf94', 0, 6, 1.6);
      this.bulbs.push(b);
      this.scene.add(b);
    }
    this.outside();
    this.hall();
    this.set('livingroom', 1, [-4.02, 0, -4.2], Math.PI / 2, k => this.tv(k));
    this.set('kitchen', 0, [3.82, 0, -4.2], -Math.PI / 2);
    this.upstairs();
    this.set('bedroom', 2, [3.95, UP, -12.2], -Math.PI / 2, undefined, 'up');
    this.attic();
    for (const r of this.rooms) reveal(r.g);
    this.stand(0);
  }
  private add(k: Kit, zones: Stop['zone'][], pos: V3 = [0, 0, 0], ry = 0) {
    const g = k.g;
    g.position.set(...pos);
    g.rotation.y = ry;
    g.updateMatrixWorld(true);
    this.scene.add(g);
    this.rooms.push({ g, zones });
    for (const l of k.lamps)
      this.lamps.push({ p: V(l.p).applyMatrix4(g.matrixWorld), c: new THREE.Color(l.c), i: l.i, d: l.d, zones });
    for (const w of k.glass) {
      const m = w.material as THREE.MeshBasicMaterial;
      m.map = canvasTex('palace-window', 64, 256, (x, W, H) => {
        const c = x.createLinearGradient(0, 0, 0, H);
        DUSK.glass.forEach((q, i) => c.addColorStop(i / 2, q));
        x.fillStyle = c;
        x.fillRect(0, 0, W, H);
      });
      m.color.setScalar(0.95);
      m.needsUpdate = true;
    }
    this.updates.push(...k.ups);
  }
  /** Nobody should look over the top of a wall. Light still comes through. */
  private ceiling(k: Kit, w: number, d: number, y: number, x = 0, z = 0, c = '#cfc7bb') {
    const m = k.box(w, 0.04, d, c, [x, y, z]);
    m.castShadow = false;
    m.receiveShadow = false;
  }
  /** One of the game's own rooms, with its open side toward the hall. */
  private set(name: string, seed: number, pos: V3, ry: number, more?: (k: Kit) => void, zone: 'down' | 'up' = 'down') {
    const k = new Kit(true, seed, {});
    const b: BuiltSet = SETS[name](k, { time: 'evening', weather: 'clear', work: false, seed });
    more?.(k);
    const w = name === 'livingroom' ? 7.2 : name === 'kitchen' ? 7 : 6.6,
      d = name === 'livingroom' ? 5.2 : name === 'kitchen' ? 4.8 : 5,
      h = name === 'bedroom' ? 2.8 : 2.9;
    // the wall toward the hall, with a wide opening in the middle
    const gap = 2.5,
      side = (w - gap) / 2,
      wall = name === 'kitchen' ? '#d9c8ae' : name === 'bedroom' ? '#c4ab9c' : '#c9a98a';
    for (const s of [-1, 1])
      if (name !== 'kitchen' || s < 0)
        /* the coat closet is on the other side */ k.box(side, h, 0.1, wall, [
          s * (gap / 2 + side / 2),
          h / 2,
          d / 2 + 0.05,
        ]);
    k.box(gap, h - 2.25, 0.1, wall, [0, 2.25 + (h - 2.25) / 2, d / 2 + 0.05]);
    for (const s of [-1, 1]) k.box(0.09, 2.25, 0.16, '#efe6d6', [s * (gap / 2 + 0.03), 1.125, d / 2 + 0.05]);
    k.box(gap + 0.24, 0.1, 0.16, '#efe6d6', [0, 2.28, d / 2 + 0.05]);
    this.ceiling(k, w, d, h);
    k.g = b.g;
    this.add(k, zone === 'up' ? ['up'] : ['down'], pos, ry);
  }
  private tv(k: Kit) {
    k.box(1.7, 0.42, 0.42, '#5b4030', [3.32, 0.21, 0.9], [0, -Math.PI / 2, 0]);
    k.box(1.5, 0.86, 0.05, '#14161a', [3.46, 1.12, 0.9], [0, -Math.PI / 2, 0]);
    const s = k.box(1.42, 0.78, 0.01, k.emit('#6fb4d8', 0.75), [3.425, 1.12, 0.9], [0, -Math.PI / 2, 0]);
    s.castShadow = false;
    k.lamps.push({ p: [2.9, 1.2, 0.9], c: '#8fd0f0', i: 2.2, d: 3.5 });
  }
  private outside() {
    const k = new Kit(true, 3, { wood: '#8d6a4c' });
    const old = k.g,
      yard = new THREE.Group();
    k.g = yard;
    k.grass(30, 17, '#5f8248');
    k.g = old;
    k.add(yard, [0, -0.02, 8.4]);
    // the front of the house, with a hole for the door
    const wall = '#c7cfc6',
      H = 3.1;
    k.box(6.6, H, 0.16, wall, [-3.85, H / 2, 0.06]);
    k.box(6.6, H, 0.16, wall, [3.85, H / 2, 0.06]);
    k.box(1.1, H - 2.2, 0.16, wall, [0, 2.2 + (H - 2.2) / 2, 0.06]);
    for (let i = 0; i < 13; i++)
      for (const s of [-1, 1]) k.box(6.6, 0.018, 0.03, '#a9b3aa', [s * 3.85, 0.16 + i * 0.23, 0.155]);
    for (const x of [-3.9, 3.0]) {
      k.box(1.5, 1.3, 0.08, '#efe6d6', [x, 1.5, 0.15]);
      const g = new THREE.Mesh(
        new THREE.PlaneGeometry(1.32, 1.12),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffce8a').multiplyScalar(1.1) }),
      );
      k.add(g, [x, 1.5, 0.2]);
      k.box(0.04, 1.12, 0.03, '#efe6d6', [x, 1.5, 0.21]);
      k.box(1.32, 0.04, 0.03, '#efe6d6', [x, 1.5, 0.21]);
    }
    const roof = '#4e4754';
    for (const s of [-1, 1]) k.box(15.4, 0.14, 5.2, roof, [0, H + 1.15, -2.2 + s * 2.1], [s * 0.52, 0, 0]);
    k.box(15, 0.12, 0.5, '#e9e2d4', [0, H + 0.02, 0.35]);
    // porch, steps, path
    k.box(4.2, 0.16, 2.1, '#9a8570', [0, 0.08, 1.15]);
    k.box(2.2, 0.08, 0.4, '#8a7763', [0, 0.04, 2.4]);
    for (const x of [-1.95, 1.95]) k.box(0.13, 2.75, 0.13, '#efe9dc', [x, 1.5, 2.05]);
    k.box(4.3, 0.16, 2.2, '#efe9dc', [0, 2.92, 1.15]);
    for (let i = 0; i < 5; i++)
      k.box(1.25, 0.05, 0.86, '#b3aca0', [0.1 + i * 0.1, 0.01, 3.3 + i * 1.02], [0, i * 0.06, 0]);
    k.plant(-1.5, 1.75, 1.1, 0.16);
    k.plant(1.45, 1.75, 0.95, 0.16);
    k.box(0.14, 0.24, 0.12, k.emit('#ffd08a', 1.8), [0.86, 1.95, 0.24]);
    k.lamps.push({ p: [0.7, 1.9, 1.9], c: '#ffc27a', i: 3.6, d: 7 });
    k.box(0.9, 0.02, 0.5, '#6f5a44', [0, 0.175, 0.95]);
    // driveway, car, mailbox, and what's behind it
    k.box(3.5, 0.05, 13, '#8f8d8a', [4.75, 0.005, 6.9]);
    for (let i = 0; i < 4; i++) k.box(3.5, 0.006, 0.03, '#77757a', [4.75, 0.034, 2.4 + i * 3]);
    k.put('c_car_stationwagon', 4.75, 2.9, 0, 0.95, 0.3);
    k.box(0.1, 1.05, 0.1, '#efe9dc', [2.55, 0.52, 11.2]);
    k.box(0.26, 0.24, 0.46, '#a4513f', [2.55, 1.14, 11.2], [0, 0, 0], 1);
    k.tree(-5.2, 5.6, 1.25);
    k.tree(-7.4, 9.5, 1.05, '#7a9a4c');
    k.tree(9.2, 3.6, 1.35);
    for (let i = 0; i < 7; i++) k.put('c_bush', -6.6 + i * 0.9, 0.75, i, 0.55);
    k.put('c_streetlight', 8.2, 10.6, 0, 0.85);
    k.lamps.push({ p: [7.6, 3.6, 10.6], c: '#ffd9a0', i: 16, d: 11 });
    this.add(k, ['out']);
    // the front door, on a hinge
    const q = new Kit(true, 4),
      d = (this.door = new THREE.Group());
    q.g = d;
    q.box(1.02, 2.12, 0.07, '#a4513f', [0.51, 1.06, 0]);
    for (const [y, h] of [
      [1.52, 0.72],
      [0.55, 0.62],
    ])
      q.box(0.66, h, 0.02, '#8f4334', [0.51, y, 0.045]);
    q.ball(0.04, 0.04, 0.04, q.metal('#d8b04a'), [0.92, 1.0, 0.08]);
    d.position.set(-0.51, 0.02, 0.06);
    const g = new THREE.Group();
    g.add(d);
    this.scene.add(g);
    this.rooms.push({ g, zones: ['out', 'down'] });
  }
  private hall() {
    const k = new Kit(true, 2),
      W = 2.6,
      wall = '#a9b29d',
      tall = 2.9,
      floor = k.wood('#8a6244', 1.6, 4.5);
    k.box(W, 0.02, 7.2, floor, [0, -0.01, -3.45]).castShadow = false;
    k.box(W + 0.1, 0.1, 7.2, '#3b2a20', [0, -0.08, -3.45]);
    const side = (s: number, z0: number, z1: number, y0 = 0, y1 = tall) => {
      const b = k.box(0.1, y1 - y0, Math.abs(z1 - z0), wall, [s * 1.35, (y0 + y1) / 2, (z0 + z1) / 2]);
      b.castShadow = false;
      if (!y0) k.box(0.03, 0.13, Math.abs(z1 - z0), '#efe6d6', [s * 1.29, 0.065, (z0 + z1) / 2]);
    };
    side(-1, 0, -2.95);
    side(-1, -5.45, -10.4, 0, UP + tall);
    side(-1, -2.95, -5.45, 2.25);
    side(1, 0, -1.05);
    side(1, -2.45, -2.95);
    side(1, -5.45, -10.4, 0, UP + tall);
    side(1, -2.95, -5.45, 2.25);
    side(1, -1.05, -2.45, 2.25);
    // the coat closet: a rail, coats, shoes, a box on the shelf
    const cl = '#e6dcc8';
    k.box(0.06, 2.25, 1.4, cl, [2.12, 1.125, -1.75]);
    for (const z of [-1.05, -2.45]) k.box(0.78, 2.25, 0.05, cl, [1.74, 1.125, z]);
    k.box(0.78, 0.04, 1.4, '#7d5a42', [1.74, 2.02, -1.75]);
    k.box(0.78, 0.02, 1.4, '#7d6048', [1.74, 0.01, -1.75]);
    k.cyl(0.014, 0.014, 1.38, k.metal('#a9adb0'), [1.8, 1.86, -1.75], [Math.PI / 2, 0, 0], 10);
    ['#5a4a5c', '#a5533c', '#3d5a6c', '#77805a', '#c9a25a', '#39404d'].forEach((c, i) =>
      k.ball(0.2, 0.5, 0.075, c, [1.86, 1.28, -1.2 - i * 0.215], 2.6),
    );
    for (let i = 0; i < 3; i++)
      k.ball(0.13, 0.05, 0.06, ['#3b2e28', '#e9e6df', '#8c4f3c'][i], [1.62, 0.07, -1.3 - i * 0.42]);
    k.box(0.42, 0.24, 0.4, '#b98f62', [1.8, 2.16, -1.5]);
    for (const z of [-1.0, -2.5]) k.box(0.13, 2.3, 0.08, '#efe6d6', [1.33, 1.15, z]);
    k.box(0.13, 0.09, 1.58, '#efe6d6', [1.33, 2.29, -1.75]);
    k.lamps.push({ p: [1.25, 1.95, -1.75], c: '#ffe0b8', i: 2.6, d: 3 });
    k.put('f_rug_rectangle_stripes_A', 0, -3.2, Math.PI / 2, 0.95, 0.004, { blue: '#a4523f', yellow: '#d8bda0' });
    k.frame(-1.29, 1.62, -1.2, 0.55, 0.7, 5, Math.PI / 2);
    k.frame(-1.29, 1.68, -2.1, 0.4, 0.5, 6, Math.PI / 2);
    k.put('f_cabinet_small', -1.02, -0.55, Math.PI / 2, 0.75, 0, { wood: '#8d5f41' });
    k.pendant(0, 2.45, -1.9, '#c9a24a', true, 0.9);
    k.pendant(0, 2.45, -4.7, '#c9a24a', true, 0.9);
    this.ceiling(k, W, 6.6, tall, 0, -3.3);
    // above the stairs: closed at the front and on top
    k.box(W, 2.75, 0.1, wall, [0, tall + 1.4, -5.55]).castShadow = false;
    this.ceiling(k, W, 5.3, UP + tall, 0, -8.1);
    // stairs
    const N = 14,
      rise = UP / N,
      run = 0.275;
    for (let i = 0; i < N; i++) {
      const y = rise * (i + 1),
        z = -6.75 - run * (i + 0.5);
      k.box(W - 0.14, 0.045, run + 0.03, '#a9744a', [0, y - 0.02, z]);
      k.box(W - 0.18, rise, 0.03, '#efe6d6', [0, y - rise / 2, z + run / 2]);
      k.box(W * 0.42, 0.012, run + 0.034, '#8c3f38', [0, y + 0.006, z]);
    }
    for (let i = 0; i < 8; i++)
      k.box(0.04, 0.86, 0.04, '#efe6d6', [-1.16, rise * (i * 1.75 + 1) + 0.42, -6.88 - run * i * 1.75]);
    const rail = k.box(0.07, 0.06, Math.hypot(UP, N * run) - 0.3, '#7d5a42', [
      -1.16,
      UP / 2 + 0.98,
      -6.75 - (N * run) / 2,
    ]);
    rail.rotation.x = Math.atan2(UP, N * run);
    k.lamps.push({ p: [0, 3.4, -8.2], c: '#ffd9ae', i: 4.5, d: 5.5 });
    this.add(k, ['out', 'down', 'up']);
  }
  private upstairs() {
    const k = new Kit(true, 5),
      z0 = -10.6,
      z1 = -14.6,
      wall = '#b5b9a6',
      tall = 2.8;
    k.box(2.6, 0.02, z0 - z1, k.wood('#8a6244', 1.4, 2), [0, UP - 0.01, (z0 + z1) / 2]).castShadow = false;
    k.box(2.6, 0.16, z0 - z1, '#3b2a20', [0, UP - 0.1, (z0 + z1) / 2]);
    k.box(2.6, tall, 0.1, wall, [0, UP + tall / 2, z1]);
    for (const s of [-1, 1])
      for (const [a, b] of [
        [z0, -10.95],
        [-13.45, z1],
      ]) {
        const m = k.box(0.1, tall, a - b, wall, [s * 1.35, UP + tall / 2, (a + b) / 2]);
        m.castShadow = false;
      }
    k.put('f_rug_rectangle_A', 0, -12.3, Math.PI / 2, 0.85, UP + 0.004, { blue: '#5b7f8c' });
    k.pendant(0, UP + 2.35, -12.2, '#c9704c', true, 1);
    // the ladder to the attic, under an open hatch with light falling through
    for (const s of [-1, 1]) k.box(0.06, 3.3, 0.07, '#c49a6c', [s * 0.3, UP + 1.5, -14.05], [-0.24, 0, 0]);
    for (let i = 0; i < 9; i++)
      k.cyl(0.022, 0.022, 0.6, '#b98d61', [0, UP + 0.24 + i * 0.33, -13.72 - i * 0.083], [0, 0, Math.PI / 2], 8);
    this.ceiling(k, 2.6, 2.4, UP + tall, 0, -11.8);
    this.add(k, ['down', 'up', 'top']);
    // the bathroom, on the left
    const b = new Kit(true, 6),
      w = 4.6,
      d = 3.6;
    b.room(w, d, 2.8, '#a9c9cc', b.tex(b.tiles('#e9eceb', '#c9d8d8', 8), 1.6, 1.2, 0.3), {
      holes: [[1.35, 1.25, 0.95, 0.9, 'win']],
      wains: '#e9f0ef',
      trim: '#f4f4ee',
    });
    for (const s of [-1, 1]) b.box((w - 2.5) / 2, 2.8, 0.1, '#a9c9cc', [s * (1.25 + (w - 2.5) / 4), 1.4, d / 2 + 0.05]);
    b.box(2.5, 0.55, 0.1, '#a9c9cc', [0, 2.52, d / 2 + 0.05]);
    this.ceiling(b, w, d, 2.8, 0, 0, '#dfe6e4');
    const white = b.metal('#f6f6f2', 0.25);
    (white as THREE.MeshStandardMaterial).metalness = 0;
    b.box(1.86, 0.56, 0.9, white, [0.35, 0.36, -1.22], [0, 0, 0], 1);
    for (const z of [-0.8, -1.64]) b.box(1.94, 0.07, 0.09, white, [0.35, 0.64, z], [0, 0, 0], 1);
    for (const x of [-0.58, 1.28]) b.box(0.09, 0.07, 0.92, white, [x, 0.64, -1.22], [0, 0, 0], 1);
    for (const x of [-0.35, 1.05])
      for (const z of [-0.95, -1.5]) b.ball(0.06, 0.07, 0.06, b.metal('#c9a24a'), [x, 0.06, z]);
    b.box(1.7, 0.02, 0.74, '#8fd3dd', [0.35, 0.652, -1.22]);
    for (let i = 0; i < 26; i++)
      b.ball(0.05 + b.r() * 0.05, 0.05, 0.06, '#f7fbfb', [
        -0.35 + b.r() * 1.4,
        0.68 + b.r() * 0.05,
        -1.45 + b.r() * 0.46,
      ]);
    b.cyl(0.02, 0.02, 0.24, b.metal('#c9cdd0'), [1.22, 0.82, -1.22]);
    b.box(0.2, 0.03, 0.03, b.metal('#c9cdd0'), [1.13, 0.94, -1.22]);
    b.box(0.62, 0.72, 0.42, '#f1efe8', [-1.62, 0.36, -1.5], [0, 0, 0], 1);
    b.ball(0.24, 0.05, 0.16, '#dfeceb', [-1.62, 0.74, -1.46]);
    b.box(0.62, 0.78, 0.02, b.metal('#cfe3ea', 0.06), [-1.62, 1.55, -1.77]);
    b.box(0.7, 0.86, 0.015, '#c9a071', [-1.62, 1.55, -1.785]);
    b.box(1.1, 0.02, 0.6, '#5f9aa3', [0.35, 0.02, -0.35]);
    b.lamps.push({ p: [-0.4, 2.3, -0.2], c: '#fff0dc', i: 5.5, d: 5.5 });
    b.box(0.5, 0.05, 0.5, b.emit('#fff3df', 1.5), [-0.4, 2.74, -0.2]).castShadow = false;
    // the laundry basket, too full
    b.cyl(0.33, 0.27, 0.62, '#c49a6c', [-1.55, 0.31, 0.55], [0, 0, 0], 18);
    for (let i = 0; i < 5; i++)
      b.cyl(0.338 - i * 0.011, 0.338 - i * 0.011, 0.02, '#a97c54', [-1.55, 0.56 - i * 0.12, 0.55], [0, 0, 0], 18);
    ['#d2543d', '#4b7f8a', '#e9b440', '#f4efe4', '#7a5a8a', '#5d8a56'].forEach((c, i) =>
      b.ball(
        0.17,
        0.09,
        0.14,
        c,
        [-1.55 + Math.sin(i * 1.9) * 0.14, 0.64 + (i % 3) * 0.05, 0.55 + Math.cos(i * 1.9) * 0.13],
        2.2,
      ),
    );
    b.ball(0.05, 0.16, 0.05, '#4b7f8a', [-1.24, 0.52, 0.62]);
    this.add(b, ['up'], [-3.22, UP, -12.2], Math.PI / 2);
  }
  private attic() {
    const k = new Kit(true, 8),
      z0 = -13.4,
      z1 = -20.4,
      L = z0 - z1,
      mid = (z0 + z1) / 2,
      planks = k.wood('#7d5f45', 2, 3),
      slope = '#6e523c';
    k.box(6.4, 0.06, L, planks, [0, TOP - 0.03, mid - 0.6]);
    for (const s of [-1, 1]) {
      k.box(4.7, 0.08, L + 0.4, slope, [s * 1.72, TOP + 1.62, mid], [0, 0, -s * 0.82]).castShadow = false;
      for (let i = 0; i < 6; i++)
        k.box(4.6, 0.12, 0.1, '#8d6a4c', [s * 1.66, TOP + 1.56, z0 - 0.6 - i * 1.25], [0, 0, -s * 0.82]);
    }
    k.box(6.6, 3.6, 0.1, '#7a5c44', [0, TOP + 1.7, z1]);
    k.box(0.12, 0.14, L, '#8d6a4c', [0, TOP + 3.2, mid]);
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 40),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb98a').multiplyScalar(1.25) }),
    );
    k.add(glass, [0, TOP + 2.0, z1 + 0.07]);
    k.mesh(new THREE.TorusGeometry(0.57, 0.05, 10, 40), '#efe6d6', [0, TOP + 2.0, z1 + 0.08]);
    k.box(1.1, 0.04, 0.05, '#efe6d6', [0, TOP + 2.0, z1 + 0.1]);
    k.box(0.04, 1.1, 0.05, '#efe6d6', [0, TOP + 2.0, z1 + 0.1]);
    const box = (x: number, z: number, s: number, ry: number, y = 0) => {
      k.box(s, s * 0.72, s, '#b98f62', [x, TOP + y + s * 0.36, z], [0, ry, 0]);
      k.box(s * 0.16, 0.012, s * 1.01, '#d8c39a', [x, TOP + y + s * 0.725, z], [0, ry, 0]);
    };
    box(-1.75, -17.2, 0.8, 0.2);
    box(-1.6, -18.3, 0.62, -0.3);
    box(-1.75, -17.25, 0.5, 0.6, 0.58);
    box(1.8, -17.6, 0.7, 0.5);
    box(1.55, -19.2, 0.85, -0.2);
    box(1.6, -19.2, 0.5, 0.3, 0.62);
    k.put('f_lamp_standing', -1.7, -19.4, 0, 0.8, TOP);
    k.put('f_chair_A_wood', 1.75, -16.4, -0.9, 0.95, TOP);
    k.frame(-1.35, TOP + 0.36, -16.2, 0.6, 0.7, 9, 1.1);
    k.books(1.3, TOP, -18.3, 7, 0.4);
    k.ball(0.17, 0.17, 0.17, '#4f86a0', [-1.15, TOP + 0.17, -19.5]);
    k.lamps.push(
      { p: [0, TOP + 2.3, -16.6], c: '#ffd0a0', i: 6, d: 6.5 },
      { p: [0, TOP + 1.9, -19.6], c: '#ff9f78', i: 5, d: 5 },
    );
    k.cyl(0.006, 0.006, 0.7, '#1d1a19', [0, TOP + 2.8, -16.6], [0, 0, 0], 6);
    const bulb = k.ball(0.06, 0.075, 0.06, k.emit('#ffdf9f', 2.6), [0, TOP + 2.42, -16.6]);
    bulb.castShadow = false;
    this.add(k, ['top']);
  }

  // ---------- standing and walking ----------
  private aimAt(i: number) {
    return V(STOPS[i].thing).sub(V(STOPS[i].eye)).normalize();
  }
  /** Where the light comes from: always in through the open side of the room you're in. */
  private lightFor(i: number) {
    const s = STOPS[i],
      e = V(s.eye),
      d = this.aimAt(i);
    return e
      .clone()
      .addScaledVector(d, -3.5)
      .add(new THREE.Vector3(d.z * 2.4, 3.4, -d.x * 2.4));
  }
  private show(...zones: (Stop['zone'] | undefined)[]) {
    for (const r of this.rooms) r.g.visible = r.zones.some(z => zones.includes(z));
  }
  /** Be there, without walking. */
  stand(i: number) {
    this.at = i;
    this.zone = STOPS[i].zone;
    this.walk = null;
    this.camera.position.set(...STOPS[i].eye);
    this.dir.copy(this.aimAt(i));
    this.keyTo.copy(this.lightFor(i));
    this.key.position.copy(this.keyTo);
    this.key.target.position.set(...STOPS[i].thing);
    this.tOpen = this.open = i > 1 ? 1 : 0;
    this.show(this.zone, STOPS[i].also);
  }
  /** Walk to another spot. Longer ways take longer. With animations off you're simply there. */
  go(i: number): Promise<void> {
    if (i === this.at) return Promise.resolve();
    if (calm()) {
      this.stand(i);
      return Promise.resolve();
    }
    const a = this.at,
      fwd = i > a,
      pts: V3[] = [this.camera.position.toArray() as V3];
    for (let k = a; k !== i; k += fwd ? 1 : -1) {
      const leg = fwd
        ? [...(STOPS[k + 1].via || []), STOPS[k + 1].eye]
        : [...(STOPS[k].via || []).slice().reverse(), STOPS[k - 1].eye];
      pts.push(...leg);
    }
    const path = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'),
      len = path.getLength();
    this.walk?.done();
    this.show(STOPS[a].zone, STOPS[i].zone, STOPS[a].also, STOPS[i].also);
    this.tOpen = Math.max(i, a) > 1 ? 1 : 0;
    this.zone = STOPS[i].zone;
    this.keyTo.copy(this.lightFor(i));
    this.at = i;
    return new Promise(done => {
      this.walk = {
        t: 0,
        d: clamp(len / 2.7, 0.95, 3.4) * clock.k,
        path,
        a: this.dir.clone(),
        b: this.aimAt(i),
        done: () => {
          this.walk = null;
          this.tOpen = i > 1 ? 1 : 0;
          this.show(STOPS[i].zone, STOPS[i].also);
          done();
        },
      };
    });
  }
  /** Put a thing at its spot. */
  put(i: number, text: string, color?: string) {
    const s = STOPS[i],
      floor = s.zone === 'up' ? UP : s.zone === 'top' ? TOP : i === 9 ? 0.95 : 0;
    this.holo.show(text, s.thing, (s.size || 1.2) * (color ? 0.7 : 1), floor, color);
  }
  take() {
    this.holo.hide();
  }
  /** Gets every surface ready to draw, so the first steps don't stutter. */
  async ready() {
    this.show('out', 'down', 'up', 'top');
    try {
      await engine.r.compileAsync(this.scene, this.camera);
    } catch {
      /* then it happens on the way */
    }
    this.show(this.zone);
  }
  /** The house builds itself out of nothing, outward from where you stand. */
  build() {
    this.built = 0;
    RV.uRvC.value.copy(this.camera.position);
  }
  update(dt: number, t: number) {
    this.built = Math.min(1, this.built + dt / (1.7 * Math.max(clock.k, 0.02)));
    RV.uRvTime.value = t;
    RV.uRvBox.value.w = 0;
    if (this.built < 1 && !calm()) {
      RV.uRv.value = 0.5 + 26 * this.built * this.built;
      RV.uRvCol.value.set('#9fe2ff');
    } else RV.uRv.value = 99;
    this.sky.u.uTime.value = t;
    this.motes.u.uT.value = t;
    this.motes.pts.position.set(this.camera.position.x, this.camera.position.y - EYE, this.camera.position.z);
    for (const f of this.updates) f(dt, t);
    const c = this.camera;
    if (this.walk) {
      const w = this.walk;
      w.t = Math.min(1, w.t + dt / w.d);
      const k = ease(w.t),
        p = w.path.getPointAt(k),
        ahead = w.path.getPointAt(Math.min(1, k + 0.09)).sub(p);
      this.phase += dt * 9;
      c.position.copy(p);
      c.position.y += Math.sin(this.phase) * 0.022 * Math.sin(w.t * Math.PI);
      // look where you're going, then at what you came for
      const look = w.a
        .clone()
        .lerp(ahead.lengthSq() > 1e-5 ? ahead.normalize() : w.b, clamp(w.t * 3.2) * (1 - clamp((w.t - 0.3) / 0.45)))
        .lerp(w.b, clamp((w.t - 0.3) / 0.5));
      if (look.lengthSq() > 1e-4)
        this.dir.lerp(look.normalize(), 1 - Math.exp((-dt * 7) / Math.max(clock.k, 0.05))).normalize();
      if (w.t >= 1) {
        this.dir.copy(w.b);
        w.done();
      }
    } else this.dir.lerp(this.aimAt(this.at), 1 - Math.exp(-dt * 6)).normalize();
    c.lookAt(c.position.x + this.dir.x, c.position.y + this.dir.y, c.position.z + this.dir.z);
    const asp = engine.w / engine.h,
      fov = asp < 1.2 ? 66 : 52;
    if (c.fov !== fov) {
      c.fov = fov;
      c.updateProjectionMatrix();
    }
    c.setViewOffset(engine.w, engine.h, 0, engine.h * 0.1, engine.w, engine.h);
    const L = 1 - Math.exp(-dt * 3.2);
    this.key.position.lerp(this.keyTo, L);
    this.key.target.position.lerp(V(STOPS[this.at].thing), L);
    this.focus.set(...STOPS[this.at].thing);
    this.open = lerp(this.open, this.tOpen, 1 - Math.exp(-dt * 5));
    this.door.rotation.y = this.open * 1.75;
    this.holo.update(dt, t, c);
    // the nearest lamps are lit
    const near = this.lamps
      .filter(l => l.zones.some(z => z === this.zone))
      .map(l => ({ l, d: l.p.distanceTo(c.position) }))
      .sort((a, b) => a.d - b.d);
    this.bulbs.forEach((b, i) => {
      const n = near[i];
      if (!n) {
        b.intensity = 0;
        return;
      }
      b.position.copy(n.l.p);
      b.color.copy(n.l.c);
      b.distance = n.l.d * 1.25;
      b.intensity = n.l.i * clamp((9.5 - n.d) / 3.5);
    });
  }
  dispose() {
    this.camera.clearViewOffset();
    RV.uRv.value = 99;
    this.walk?.done();
    // Shapes that other rooms use, too, are simply sent to the graphics card again the next time.
    this.scene.traverse((o: any) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh || o.isLight) o.dispose();
    });
  }
}
