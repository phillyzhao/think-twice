/**
 * Photos with our own people in them, for the close-ups (data/closeups.ts). Each one is a little scene of its own: it's built, lit,
 * photographed once and thrown away, and the simulation that's running doesn't notice.
 *
 * A photo is made in two steps, like a real one. First the scene is drawn as it is, together with how far away everything was: the
 * negative. Then it's printed: what wasn't in focus gets soft, lamps glow a little, the corners are darker, and the light runs through
 * a curve like the one of film.
 */
import * as THREE from 'three';
import { lookFor, Player } from '../data/cast';
import { reveal, RV, RVP, teach } from './assemble';
import { engine } from './engine';
import { MOOD } from './face';
import { cloth, Kit, V3 } from './kit';
import { cyc, softEnv } from './looks';
import { bricks, cabinets, counter, group, shade, stove } from './parts';
import { HandAt, Pose, POSES } from './poses';
import { blob, Look, Puppet, Reach } from './puppet';
import { bottle, rod, shiny, shoe, slab, tube } from './shapes';
import { put } from './things';

type Box = [number, number, number, number];
/** `at` says where the details are: x y w h, in parts of the picture. */
export interface Photo { src: string; at: Record<string, Box> }

const PI = Math.PI;
const at3 = (p: V3) => new THREE.Vector3(...p);

// ---------- the printer ----------
interface Print {
  /** What's sharp, in meters from the camera, and how soft everything else gets. 0 is a phone, 1 is a good lens. */
  focus?: number;
  soft?: number;
  /** How bright, how dark the corners are, how gray black has become, how much lamps glow. */
  light?: number;
  edge?: number;
  fade?: number;
  glow?: number;
  tint?: string;
  /** Lit by a flash: how far that reaches, in meters. */
  flash?: number;
  /** Something moved: where it is (0 to 1 from the top left), how big, and how far it went. */
  moved?: [number, number, number, number, number];
  /** Something's right in front of the lens. */
  close?: boolean;
}

const PRINT = `
uniform sampler2D tNeg, tFar; uniform vec2 uSize, uRange; uniform vec3 uTint; uniform vec2 uLens; uniform vec3 uTone; uniform float uGlow, uFlash;
uniform vec4 uSpot; uniform vec2 uWay; uniform float uReach; uniform int uTaps; varying vec2 vUv;
float meters(vec2 q) { float z = texture2D(tFar, q).x; return uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x)); }
/* How big a point of light gets on the paper, in pixels, when it isn't in focus. */
float blur(float m) { return min(34., uLens.y * 46. * abs(1. - uLens.x / m) / max(.35, uLens.x)); }
/* A flash reaches less and less of what's further away. Lamps back there are as bright as ever. */
vec3 lit(vec3 c, float m) { return uFlash > 0. ? min(c, 1.) * min(1.25, pow(uFlash / max(.5, m), 1.5)) + max(c - 1., 0.) : c; }
/* At the edge of something there's a bit of both in one point. Counted as far away, it can't be too bright. */
float edge(vec2 q) {
  vec2 x = vec2(1. / uSize.x, 0.), y = vec2(0., 1. / uSize.y);
  return max(meters(q), max(max(meters(q + x), meters(q - x)), max(meters(q + y), meters(q - y))));
}
/* Neighbors get different numbers that add up to an even picture. */
float noise(vec2 q) { return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); }
void main() {
  vec3 c = lit(texture2D(tNeg, vUv).rgb, uFlash > 0. ? edge(vUv) : 1.);
  if (uTaps > 0) {
    float mine = blur(meters(vUv)), turn = noise(gl_FragCoord.xy) * 6.283, sum = 1.; vec3 all = c;
    for (int i = 1; i < uTaps; i++) {
      float r = sqrt((float(i) - .5) / float(uTaps)) * uReach, a = float(i) * 2.39996 + turn; vec2 q = vUv + vec2(cos(a), sin(a)) * r / uSize;
      float m = meters(q), b = blur(m);
      /* What's in front spreads over what's behind it, but not the other way around. */
      if (m > meters(vUv)) b = min(b, mine);
      float k = smoothstep(r - 2., r + 2., b) / max(1., b * b * .02);
      all += lit(textureLod(tNeg, q, max(0., log2(max(1., b)) - 1.7)).rgb, m) * k; sum += k;
    }
    c = all / sum;
  }
  if (uSpot.w > 0.) {
    vec2 d = (vUv - uSpot.xy) * vec2(uSize.x / uSize.y, 1.); float k = smoothstep(uSpot.z, uSpot.z * .45, length(d)); vec3 all = vec3(0.);
    for (int i = 0; i < 32; i++) { vec2 q = vUv + uWay * uSpot.w * k * (float(i) / 31. - .5); all += lit(texture2D(tNeg, q).rgb, edge(q)); }
    c = mix(c, all / 32., smoothstep(0., .12, k));
  }
  vec3 near = (textureLod(tNeg, vUv, 4.).rgb + textureLod(tNeg, vUv, 5.).rgb + textureLod(tNeg, vUv, 6.).rgb) / 3.;
  c += max(near - .55, 0.) * uGlow;
  vec2 e = (vUv - .5) * vec2(1., uSize.y / uSize.x * 1.2); c *= 1. - uTone.y * smoothstep(.12, .62, dot(e, e) * 2.);
  c *= uTone.x * uTint;
  /* A curve like the one of film: bright things stop getting brighter slowly instead of all at once. */
  c = (c * (2.2 * c + .1)) / (c * (2. * c + .72) + .16);
  c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.06);
  c = max(c, 0.) * (1. - uTone.z) + uTone.z * vec3(.9, .82, .7);
  gl_FragColor = vec4(c, 1.);
}`;

let printer: { scene: THREE.Scene; cam: THREE.OrthographicCamera; m: THREE.ShaderMaterial } | null = null;

function thePrinter() {
  if (printer) return printer;
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: PRINT,
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    uniforms: {
      tNeg: { value: null }, tFar: { value: null }, uSize: { value: new THREE.Vector2() }, uRange: { value: new THREE.Vector2() },
      uTint: { value: new THREE.Color() }, uLens: { value: new THREE.Vector2() }, uTone: { value: new THREE.Vector3() },
      uGlow: { value: 0 }, uFlash: { value: 0 }, uSpot: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector2() },
      uReach: { value: 0 }, uTaps: { value: 0 }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const o = new THREE.Mesh(g, m), scene = new THREE.Scene();
  o.frustumCulled = false;
  scene.add(o);
  return (printer = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m });
}

/**
 * The printer is the one thing here the graphics card has never seen, and getting ready takes it a moment. So that happens early, in
 * the background, as soon as there's a room: it prints something tiny that nobody looks at.
 */
async function warmUp() {
  if (!engine.view) return void setTimeout(warmUp, 1500);
  const lab = thePrinter(), r = engine.r, tiny = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const on = <T>(f: () => T) => {
    const old = r.getRenderTarget();
    r.setRenderTarget(tiny);
    try {
      return f();
    } finally {
      r.setRenderTarget(old);
    }
  };
  try {
    await on(() => r.compileAsync(lab.scene, lab.cam));
    on(() => r.render(lab.scene, lab.cam));
  } catch { /* then the first photo takes a little longer */ }
  tiny.dispose();
}
if (typeof window !== 'undefined') setTimeout(warmUp, 1500);

function develop(scene: THREE.Scene, cam: THREE.PerspectiveCamera, w: number, h: number, p: Print): string {
  const r = engine.r, W = w * 2, H = h * 2;
  const neg = new THREE.WebGLRenderTarget(W, H, {
    samples: 4, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    depthTexture: new THREE.DepthTexture(W, H)
  });
  const old = r.getRenderTarget(), tone = r.toneMapping, alpha = r.getClearAlpha(), color = r.getClearColor(new THREE.Color());
  r.toneMapping = THREE.NoToneMapping;
  r.setClearColor(0x000000, 1);
  r.setRenderTarget(neg);
  r.clear();
  r.render(scene, cam);
  r.setRenderTarget(old);
  r.toneMapping = tone;
  r.setClearColor(color, alpha);

  const lab = thePrinter(), u = lab.m.uniforms;
  u.tNeg.value = neg.texture;
  u.tFar.value = neg.depthTexture;
  u.uSize.value.set(W, H);
  u.uRange.value.set(cam.near, cam.far);
  const focus = p.focus ?? 3, soft = p.soft ?? 0;
  u.uLens.value.set(focus, soft);
  // how many pixels a point gets blurred at most, and how many neighbors it takes to do that well. Less than one: it's all sharp
  const reach = p.close ? 34 : Math.min(34, ((soft * 46) / Math.max(0.35, focus)) * 1.5);
  u.uReach.value = reach + 1;
  u.uTaps.value = reach < 1 ? 0 : Math.round(Math.min(90, 16 + reach * 3));
  u.uTone.value.set(p.light ?? 1, p.edge ?? 0.3, p.fade ?? 0);
  u.uTint.value.set(p.tint ?? '#ffffff');
  u.uGlow.value = p.glow ?? 0.35;
  u.uFlash.value = p.flash ?? 0;
  const [x, y, size, dx, dy] = p.moved ?? [0, 0, 0, 0, 0];
  u.uSpot.value.set(x, 1 - y, size, p.moved ? 1 : 0);
  u.uWay.value.set(dx, -dy);
  const src = engine.renderOnce(lab.scene, lab.cam, w, h);
  u.tNeg.value = u.tFar.value = null;
  neg.depthTexture?.dispose();
  neg.dispose();
  return src;
}

// ---------- the studio ----------
interface Who {
  mood?: string;
  /** A pose of poses.ts, or one made for this photo. */
  arms?: string | Partial<Pose>;
  /** Sitting this high. */
  sit?: number;
  posture?: string;
  /** Standing on something, or in it. */
  y?: number;
  /** What they look at. Nothing said: the camera. */
  eyes?: V3 | THREE.Vector3 | null;
  /** In the middle of a laugh, a wave: an action of Puppet.pose(). */
  act?: string;
  /** How wide their mouth is open, for singing. */
  sing?: number;
  tilt?: number;
  hands?: Partial<Record<'L' | 'R', Reach>>;
}

/** Arms hang down, unless a photo says otherwise. */
const REST: Pose = POSES.rest;
let poses = 0;

class Studio {
  readonly scene = new THREE.Scene();
  readonly cam: THREE.PerspectiveCamera;
  readonly k: Kit;
  /** Where people look when they look at the camera. */
  private lens = new THREE.Vector3(0, 1.5, 3);
  private later: (() => void)[] = [];
  private people: Puppet[] = [];
  private close = false;
  private marks: {
    name: string;
    of: (THREE.Object3D | V3 | THREE.Vector3)[];
    grow: number;
    only?: (p: THREE.Vector3) => boolean;
    fall?: boolean;
  }[] = [];
  private bin: { dispose(): void }[] = [];
  /**
   * The same lights as in the rooms of the game (World), whether they're on or not: three suns, one of them with a shadow, and four
   * lamps. With any other number the graphics card would have to prepare every material once more, and that takes seconds. The same
   * goes for kinds of material no room has: glass like in a window, cloth like on people and plain paint are ready, others aren't.
   */
  private key = new THREE.DirectionalLight('#ffffff', 0);
  private rim = new THREE.DirectionalLight('#ffffff', 0);
  private fill = new THREE.DirectionalLight('#ffffff', 0);
  private bulbs = [0, 1, 2, 3].map(() => new THREE.PointLight('#ffffff', 0, 8, 1.8));
  private all = new THREE.AmbientLight('#ffffff', 0);

  constructor(readonly w: number, readonly h: number, readonly player: Player, readonly night: boolean, seed: number) {
    this.k = new Kit(night, seed);
    this.cam = new THREE.PerspectiveCamera(40, w / h, 0.05, 90);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 3;
    for (const l of [this.key, this.rim, this.fill]) this.scene.add(l, l.target);
    this.scene.add(this.k.g, this.all, ...this.bulbs);
    // the soft light and the haze of the room that's running, only so that the materials fit: here they're turned off
    const here = engine.view?.scene;
    this.scene.environment = here?.environment ?? softEnv(engine.r, '#8fb4cc', '#dfeaf2', '#26313c', 1);
    this.scene.environmentIntensity = 0;
    if (here?.fog) this.scene.fog = new THREE.Fog('#ffffff', 500, 900);
  }

  // ---------- light ----------
  /** What comes from everywhere, and a little more from above: the sky, or a white ceiling. */
  air(color: string, much: number, above = '#ffffff', more = much * 0.7) {
    this.all.color.set(color);
    this.all.intensity = much;
    this.side([0.6, 5, 1.6], above, more, 'rim');
  }

  sky(top: string, mid: string, low: string, cloud = 0) {
    const s = cyc(top, mid, low, 60);
    s.u.uHaze.value = 1;
    s.u.uCloud.value = cloud;
    this.scene.add(s.mesh);
  }

  /** The sun. `from` is the way to it, `wide` how much of the place it has to light, `on` the middle of that. */
  sun(from: V3, color: string, much: number, wide = 7, on: V3 = [0, 0, 0], soft = 2.5) {
    const l = this.key, c = l.shadow.camera;
    l.color.set(color);
    l.intensity = much;
    l.position.copy(at3(from)).normalize().multiplyScalar(20).add(at3(on));
    l.target.position.set(...on);
    l.shadow.radius = soft;
    Object.assign(c, { left: -wide, right: wide, top: wide, bottom: -wide, near: 20 - wide * 2, far: 20 + wide * 2 });
  }

  /**
   * On top of the camera: hard shadows right behind everybody. That it doesn't reach the back of the room is up to the printer, see
   * Print.flash.
   */
  flash(much: number, far = 3, color = '#fff4e6') {
    this.later.unshift(() => {
      const on = new THREE.Vector3(0, 0, -far).applyMatrix4(this.cam.matrixWorld);
      const from = new THREE.Vector3(0.24, 0.42, 0).applyMatrix4(this.cam.matrixWorld).sub(on);
      this.sun([from.x, from.y, from.z], color, much, far * 0.95, [on.x, on.y, on.z], 1.2);
    });
  }

  bulb(i: number, p: V3, color: string, much: number, far = 7) {
    const l = this.bulbs[i];
    l.position.set(...p);
    l.color.set(color);
    l.intensity = much;
    l.distance = far;
  }

  /** Light from the side or from behind, without a shadow. */
  side(from: V3, color: string, much: number, which: 'fill' | 'rim' = 'fill') {
    const l = this[which];
    l.position.set(...from);
    l.color.set(color);
    l.intensity = much;
  }

  // ---------- things ----------
  /** A picture for something flat. It's thrown away with the rest. */
  paint(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    this.bin.push(t);
    return t;
  }

  /** `both`: seen from both sides, like the clothes people wear. */
  matte(map: THREE.Texture, both = false) {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: both ? THREE.DoubleSide : THREE.FrontSide });
    if (both) teach(m, 'person');
    return m;
  }

  /** A pane of glass, like the ones in the windows of the game. */
  glass(w: number, h: number, p: V3, c = '#d6ecf6', much = 0.14) {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: much, depthWrite: false });
    this.flat(w, h, m, p).castShadow = false;
  }

  /** The ground: grass as far as you can see. */
  lawn(c = '#6f9450') {
    const m = this.k.turf(c);
    m.map!.repeat.set(14, 14);
    const g = this.flat(30, 30, m, [0, 0, 0], [-PI / 2, 0, 0]);
    g.castShadow = false;
    return g;
  }

  flat(w: number, h: number, m: THREE.Material, p: V3, r: V3 = [0, 0, 0]) {
    return this.k.mesh(new THREE.PlaneGeometry(w, h), m, p, r);
  }

  // ---------- people ----------
  person(l: Look, x: number, z: number, yaw: number, o: Who = {}): Puppet {
    // in a photo nobody fidgets
    const p = new Puppet({ ...l, lively: 0 });
    this.people.push(p);
    this.scene.add(p.root);
    // braids have a material of their own, and get a plain one here (see `key`). So does the glass in glasses: the frames are enough
    p.head.traverse((m: any) => {
      const a = m.material;
      if (!a?.isMeshPhysicalMaterial || a.sheen) return;
      if (a.map) m.material = new THREE.MeshStandardMaterial({ map: a.map, roughness: 0.9 });
      else m.visible = false;
    });
    p.lieY = o.y ?? 0;
    p.posture = o.posture ?? (o.sit !== undefined ? 'sit' : 'stand');
    if (o.sit !== undefined) p.seatH = o.sit;
    p.place(x, z, yaw);
    if (typeof o.arms === 'object') {
      const id = `photo:${poses++ % 24}`;
      POSES[id] = { ...REST, ...o.arms };
      p.arms = id;
    } else p.arms = o.arms ?? (o.sit !== undefined ? 'sitrest' : 'rest');
    p.tilt = o.tilt ?? 0;
    for (const s of ['L', 'R'] as const) if (o.hands?.[s]) p.reach(s, o.hands[s]!);
    if (o.act) p.pose(o.act);

    // the faces come last, when it's clear where the camera is
    this.later.push(() => {
      const eyes = o.eyes === undefined ? this.lens : o.eyes;
      p.lookAt = eyes ? (Array.isArray(eyes) ? at3(eyes) : eyes) : null;
      if (o.mood === 'joytears') MOOD.joytears ||= {
        ...MOOD.happy, sm: 1, mo: 0.24, tr: 1, by: 0.3, ba: 0.9, lid: 0.48, lo: 0.55, bl: 0.7
      };
      p.snapFace(o.mood ?? 'neutral');
      p.settle();
      if (o.sing) {
        // a mouth only stays open for a moment after the sound, so this comes right before the click
        p.talking = true;
        p.voice = { open: o.sing, wide: 0.25, round: 0.3 };
        for (let i = 0; i < 6; i++) p.update(0.05, i === 5);
      }
    });
    return p;
  }

  // ---------- the camera ----------
  /** Hold something right in front of the lens: x and y in meters from the middle, `far` in front of it. */
  hold(o: THREE.Object3D, x: number, y: number, far: number, turn: V3 = [0, 0, 0]) {
    this.close = true;
    o.position.set(x, y, -far).applyMatrix4(this.cam.matrixWorld);
    o.quaternion.copy(this.cam.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)));
    return o;
  }

  /** Remember where somebody's shadow falls on the ground. */
  markShadow(name: string, p: Puppet) {
    this.marks.push({ name, of: [p.root], grow: 0.004, fall: true });
  }

  /** How high and wide it sees, in degrees from the top to the bottom. */
  look(from: V3, to: V3, fov: number, roll = 0) {
    this.cam.position.set(...from);
    this.cam.fov = fov;
    this.cam.lookAt(...to);
    this.cam.rotateZ(roll);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.lens.set(...from);
  }

  /** Remember where this is on the picture: things, or points in the room. */
  mark(name: string, of: THREE.Object3D | (THREE.Object3D | V3 | THREE.Vector3)[], grow = 0.008, only?: (p: THREE.Vector3) => boolean) {
    this.marks.push({ name, of: Array.isArray(of) ? of : [of], grow, only });
  }

  private where(): Record<string, Box> {
    const out: Record<string, Box> = {}, q = new THREE.Vector3();
    const sun = this.key.position.clone().sub(this.key.target.position);
    for (const { name, of, grow, only, fall } of this.marks) {
      let l = 1, t = 1, r = 0, b = 0;
      const see = (p: THREE.Vector3) => {
        if (only && !only(p)) return;
        if (fall) p.addScaledVector(sun, -p.y / sun.y);
        q.copy(p).applyMatrix4(this.cam.matrixWorldInverse);
        if (q.z > -0.05) return;
        q.applyMatrix4(this.cam.projectionMatrix);
        const x = q.x / 2 + 0.5, y = 0.5 - q.y / 2;
        if (fall && (x < 0 || x > 1 || y < 0 || y > 1)) return;
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      };
      const p = new THREE.Vector3();
      for (const o of of) {
        if (Array.isArray(o)) see(p.set(...o));
        else if (o instanceof THREE.Vector3) see(p.copy(o));
        else
          o.traverse((m: any) => {
            const P = m.isMesh && m.visible && m.geometry?.getAttribute('position');
            if (!P) return;
            const step = Math.max(1, Math.floor(P.count / 900));
            for (let i = 0; i < P.count; i += step) see(p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld));
          });
      }
      const u = this.h / this.w;
      l = Math.max(0.004, l - grow * u);
      r = Math.min(0.996, r + grow * u);
      t = Math.max(0.004, t - grow);
      b = Math.min(0.996, b + grow);
      out[name] = [l, t, Math.max(0.01, r - l), Math.max(0.01, b - t)];
    }
    return out;
  }

  // ---------- click ----------
  take(p: Print): Photo {
    this.later.forEach(f => f());
    this.k.ups.forEach(f => f(0, 0));
    this.k.glowers.forEach(f => f(this.night));
    reveal(this.k.g, 'set');
    for (const q of this.people) reveal(q.root, 'person');
    this.scene.updateMatrixWorld(true);
    const at = this.where(), guests = this.guests();

    // Rooms and people come together out of points of light. Here everything is there already, and nobody has a soft light of their own
    const was = [RV.uRv.value, RVP.uRv.value, RV.uRvBox.value.w, RVP.uRvBox.value.w, RVP.uFaceK.value];
    RV.uRv.value = RVP.uRv.value = 99;
    RV.uRvBox.value.w = RVP.uRvBox.value.w = RVP.uFaceK.value = 0;
    let src = '';
    try {
      src = develop(this.scene, this.cam, this.w, this.h, { ...p, close: this.close });
    } finally {
      [RV.uRv.value, RVP.uRv.value, RV.uRvBox.value.w, RVP.uRvBox.value.w, RVP.uFaceK.value] = was;
      guests.forEach(t => t.dispose());
      this.clean();
    }
    return { src, at };
  }

  /**
   * Patterns of clothes and hair that will be on the graphics card only because of this photo. The game keeps them for the next time
   * somebody wears that, but until then they don't have to wait there: when they're needed, they get there by themselves.
   */
  private guests() {
    const there = engine.r.properties, out = new Set<THREE.Texture>();
    this.scene.traverse((o: any) => {
      for (const m of [o.material ?? []].flat())
        for (const t of Object.values(m) as any[]) if (t?.isTexture && !(there.has(t) && (there.get(t) as any).__webglInit)) out.add(t);
    });
    return out;
  }

  /** Off the graphics card with all of it, except what the running simulation uses, too. */
  private clean() {
    const busy = new Set<unknown>();
    engine.view?.scene.traverse((o: any) => o.geometry && busy.add(o.geometry));
    for (const p of this.people) p.dispose();
    for (const o of [this.scene, ...this.people.map(p => p.root)])
      o.traverse((m: any) => {
        if (m.isInstancedMesh) m.dispose();
        if (m.geometry && !busy.has(m.geometry)) m.geometry.dispose();
      });
    this.bin.forEach(b => b.dispose());
    this.key.dispose();
    this.bulbs.forEach(l => l.dispose());
  }
}

// ---------- parts that only photos need ----------
/** Boards on the outside of a house. */
const siding = (s: Studio, c: string, up = 1) => {
  const t = s.paint(32, 64, (x, w, h) => {
    x.fillStyle = c;
    x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.16)');
    g.addColorStop(0.82, 'rgba(0,0,0,.05)');
    g.addColorStop(1, 'rgba(0,0,0,.34)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  });
  t.repeat.set(1, up);
  return s.matte(t);
};

/** A window in the wall of a house, seen from outside. `shut`: the curtains are closed. Otherwise it's open at the bottom. */
function houseWindow(s: Studio, x: number, y: number, z: number, w: number, h: number, shut: boolean, trim = '#fbf8f0') {
  const { k } = s;
  return group(k, [x, y, z], 0, () => {
    k.box(w + 0.2, h + 0.2, 0.05, trim, [0, 0, 0.02]);
    k.box(w + 0.3, 0.07, 0.14, trim, [0, -h / 2 - 0.1, 0.06]);
    k.box(w, h, 0.02, '#1f262b', [0, 0, 0.045]);
    const cloth = s.paint(256, 128, (c, W, H) => {
      c.fillStyle = shut ? '#b9c9d6' : '#dfe6ea';
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) {
        const g = c.createLinearGradient((i * W) / 16, 0, ((i + 1) * W) / 16, 0);
        g.addColorStop(0, 'rgba(40,60,80,.4)');
        g.addColorStop(0.35, 'rgba(255,255,240,.25)');
        g.addColorStop(1, 'rgba(40,60,80,.4)');
        c.fillStyle = g;
        c.fillRect((i * W) / 16, 0, W / 16, H);
      }
      if (shut) {
        c.fillStyle = 'rgba(30,40,50,.75)';
        c.fillRect(W / 2 - 1.5, 0, 3, H);
      }
    });
    if (shut) s.flat(w, h, s.matte(cloth), [0, 0, 0.06]);
    else for (const q of [-1, 1]) s.flat(w * 0.17, h, s.matte(cloth), [q * w * 0.415, 0, 0.06]);
    // the frame in front: with the lower half pushed up, there's nothing in front of the room down there
    k.box(w, 0.05, 0.03, trim, [0, shut ? 0 : 0.02, 0.085]);
    k.box(0.035, shut ? h : h / 2, 0.025, trim, [0, shut ? 0 : h / 4, 0.082]);
    for (const q of [-1, 1]) k.box(0.045, h, 0.03, trim, [q * (w / 2 - 0.02), 0, 0.085]);
    for (const q of [-1, 1]) k.box(w, 0.045, 0.03, trim, [0, q * (h / 2 - 0.02), 0.085]);
    s.glass(w, shut ? h : h / 2, [0, shut ? 0 : h / 4, 0.075]);
  });
}

/** No shoes: a foot with toes instead, where the shoe was. */
function barefoot(s: Studio, p: Puppet, skin: string) {
  const feet = p.body.children.slice(4, 6);
  feet.forEach((f, i) => {
    f.children.forEach(c => (c.visible = false));
    const old = s.k.g, g = new THREE.Group(), m = -1 + 2 * +(i === 0);
    s.k.g = g;
    s.k.mesh(blob(0.036, 0.034, 0.082, 2.3, 9), skin, [0, 0.036, 0.045]);
    s.k.mesh(blob(0.032, 0.05, 0.04, 2.2, 8), skin, [0, 0.055, -0.012]);
    for (let j = 0; j < 5; j++) {
      const big = j ? 0.0095 - j * 0.0007 : 0.0135;
      s.k.ball(big, big, big * 1.25, skin, [-m * (0.024 - j * 0.0125), 0.018, 0.128 - j * j * 0.0021]);
    }
    s.k.g = old;
    f.add(g);
  });
}

/** A tree out of a few green balls. */
function tree(s: Studio, x: number, z: number, big: number, c: string) {
  const { k } = s, green = [c, shade(c, 1.2), shade(c, 0.84)];
  k.cyl(0.08 * big, 0.14 * big, 1.6 * big, '#6d4c36', [x, 0.8 * big, z], [0, 0, 0], 10);
  const leaf = blob(1, 0.86, 1, 2.05, 9, (q, d) => q.multiplyScalar(1 + 0.06 * Math.sin(d.x * 9 + d.y * 7) + 0.05 * Math.sin(d.z * 11)));
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, far = i < 6 ? 0.52 : 0.18;
    k.mesh(
      leaf, green[i % 3], [x + Math.sin(a) * far * big, (1.75 + (i % 3) * 0.27 + (i > 5 ? 0.35 : 0)) * big, z + Math.cos(a) * far * big],
      [0, i, 0], (0.46 + (i % 4) * 0.045) * big
    );
  }
}

/** A chair for a table: it faces +z. */
const chair = (s: Studio, x: number, z: number, ry: number, c: string, seat = shade(c, 0.9)) => group(s.k, [x, 0, z], ry, () => {
  const { k } = s;
  k.box(0.44, 0.05, 0.43, seat, [0, 0.45, 0], [0, 0, 0], 1);
  for (const q of [-1, 1]) {
    k.box(0.04, 0.44, 0.04, c, [q * 0.19, 0.22, 0.18]);
    k.box(0.04, 0.95, 0.04, c, [q * 0.19, 0.475, -0.2], [-0.06, 0, 0]);
  }
  k.box(0.4, 0.2, 0.03, c, [0, 0.83, -0.228], [-0.06, 0, 0], 1);
  k.box(0.4, 0.05, 0.03, c, [0, 0.62, -0.214], [-0.06, 0, 0], 1);
});

/** A plate, and what's left on it: 0 nothing, 1 half eaten, 2 nearly done. */
function plate(s: Studio, x: number, y: number, z: number, food = 0, r = 0.13) {
  const { k } = s;
  k.cyl(r, r * 0.66, 0.018, shiny('#f6f2e8', 0.35), [x, y + 0.009, z], [0, 0, 0], 34);
  k.cyl(r * 0.7, r * 0.7, 0.003, shiny('#e9e4d8', 0.35), [x, y + 0.0185, z], [0, 0, 0], 30);
  if (!food) return;
  k.mesh(blob(0.045, 0.017, 0.032, 2.3, 8), '#8a4b2a', [x - 0.03, y + 0.03, z + 0.01], [0, 0.6, 0]);
  if (food < 2) k.mesh(blob(0.034, 0.02, 0.03, 2.1, 8), '#f0deac', [x + 0.04, y + 0.03, z - 0.02]);
  for (let i = 0; i < 6; i++)
    k.ball(0.009, 0.007, 0.009, i % 2 ? '#6f9a4a' : '#c9482e', [x + Math.sin(i * 2.1) * 0.06, y + 0.024, z + Math.cos(i * 2.1) * 0.05]);
  k.box(0.012, 0.004, 0.17, '#cfd4d6', [x + r * 0.55, y + 0.022, z + 0.03], [0, 0.5, 0.05]);
}

/** Glass is hard to see on a small picture, so its edges catch the light. */
function wine(s: Studio, x: number, y: number, z: number, full: number, big = 1) {
  const { k } = s;
  group(k, [x, y, z], 0, () => {
    const pane = new THREE.MeshBasicMaterial({ color: '#f2f7f8', transparent: true, opacity: 0.2, depthWrite: false });
    teach(pane, 'set');
    const cup = new THREE.LatheGeometry(
      [[0.006, 0.09], [0.024, 0.104], [0.038, 0.135], [0.034, 0.185]].map(q => new THREE.Vector2(...q)), 20
    );
    k.mesh(cup, pane).castShadow = false;
    k.cyl(0.032, 0.034, 0.004, '#dfe8ea', [0, 0.002, 0], [0, 0, 0], 20);
    k.cyl(0.0036, 0.0036, 0.09, '#dfe8ea', [0, 0.047, 0], [0, 0, 0], 8);
    k.mesh(new THREE.TorusGeometry(0.034, 0.0013, 6, 24), '#ffffff', [0, 0.185, 0], [PI / 2, 0, 0]);
    k.box(0.004, 0.05, 0.002, '#ffffff', [-0.022, 0.145, 0.029], [0, -0.6, 0.06]);
    if (full) k.mesh(blob(0.033, 0.03 * full, 0.033, 2.2, 8), '#7a1426', [0, 0.106 + 0.026 * full, 0]);
  }).scale.setScalar(big);
}

/** A candle for a birthday, burning. */
function candle(s: Studio, x: number, y: number, z: number, c: string, h = 0.07) {
  const { k } = s;
  k.cyl(0.0045, 0.0045, h, c, [x, y + h / 2, z], [0, 0, 0], 8);
  k.mesh(blob(0.0075, 0.018, 0.0075, 2, 5), k.emit('#ffd27a', 2.6), [x, y + h + 0.016, z]).castShadow = false;
}

/** Oscar's place: dark red above, wood below, lamps on the wall. */
function atOscars(s: Studio, back: number, wide = 7) {
  const { k } = s;
  k.box(wide, 3.2, 0.1, '#8d4338', [0, 1.6, back - 0.05]);
  k.box(wide, 0.95, 0.03, '#4a2f26', [0, 0.48, back + 0.015]);
  k.box(wide, 0.06, 0.06, '#b8934e', [0, 0.97, back + 0.03]);
  for (let x = -wide / 2 + 0.4; x < wide / 2; x += 0.62) k.box(0.46, 0.62, 0.012, '#573a2f', [x, 0.5, back + 0.035], [0, 0, 0], 1);
  s.flat(wide, 7, k.wood('#6d4a35'), [0, 0, back + 3.4], [-PI / 2, 0, 0]);
}

/** Cloth that hangs in folds. */
function drape(s: Studio, w: number, h: number, folds: number, c: string, p: V3, deep = 0.05) {
  const g = new THREE.PlaneGeometry(w, h, folds * 8, 1), P = g.getAttribute('position');
  for (let i = 0; i < P.count; i++) {
    const a = (P.getX(i) / w) * folds * PI * 2;
    P.setZ(i, deep * (Math.sin(a) + 0.4 * Math.sin(a * 0.37 + 1)));
  }
  g.computeVertexNormals();
  return s.k.mesh(g, c, p);
}

/** A framed picture nobody can make out. */
const hung = (s: Studio, x: number, y: number, z: number, w: number, h: number, c: string, art: string) => {
  s.k.box(w, h, 0.03, c, [x, y, z + 0.015]);
  s.k.box(w - 0.07, h - 0.07, 0.01, '#efe6d2', [x, y, z + 0.03]);
  s.k.box(w - 0.15, h - 0.15, 0.01, art, [x, y, z + 0.034]);
};

const wallLamp = (s: Studio, x: number, y: number, z: number) => {
  const { k } = s;
  k.box(0.05, 0.12, 0.05, '#b8934e', [x, y - 0.08, z + 0.03]);
  k.mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.14, 18), k.emit('#ffcf8c', 1.7), [x, y, z + 0.1]).castShadow = false;
};

/** An electric guitar. The middle of the body is the origin, and the neck points along +x. */
function guitar(s: Studio, c: string) {
  const g = new THREE.Group(), { k } = s, old = k.g;
  k.g = g;
  slab(k, q => {
    q.moveTo(-0.2, -0.02);
    q.bezierCurveTo(-0.22, -0.16, -0.06, -0.18, 0.02, -0.12);
    q.bezierCurveTo(0.08, -0.13, 0.17, -0.18, 0.2, -0.1);
    q.bezierCurveTo(0.18, -0.06, 0.13, -0.05, 0.12, 0);
    q.bezierCurveTo(0.13, 0.05, 0.2, 0.06, 0.21, 0.12);
    q.bezierCurveTo(0.15, 0.18, 0.08, 0.12, 0.02, 0.115);
    q.bezierCurveTo(-0.08, 0.17, -0.21, 0.13, -0.2, -0.02);
  }, 0.04, shiny(c, 0.3), [0, 0, -0.02]);
  slab(k, q => {
    q.moveTo(-0.13, -0.09);
    q.lineTo(0.1, -0.08);
    q.lineTo(0.1, 0.05);
    q.lineTo(-0.05, 0.07);
    q.closePath();
  }, 0.004, '#f2ede0', [0, 0, 0.024], [0, 0, 0], 0);
  for (const x of [-0.05, 0.03]) k.box(0.02, 0.075, 0.012, '#26282d', [x, 0, 0.031]);
  k.box(0.5, 0.042, 0.022, '#c99a62', [0.35, 0, 0.018]);
  k.box(0.49, 0.036, 0.006, '#3a2418', [0.35, 0, 0.031]);
  for (let i = 0; i < 8; i++) k.box(0.002, 0.036, 0.008, '#d7d9da', [0.18 + i * 0.05, 0, 0.032]);
  k.box(0.13, 0.075, 0.018, '#c99a62', [0.65, 0.01, 0.012], [0, -0.12, 0], 1);
  for (let i = 0; i < 6; i++) k.ball(0.008, 0.009, 0.006, '#e9e4d6', [0.6 + i * 0.02, 0.056, 0.012]);
  k.g = old;
  return g;
}

/** Somebody with a guitar on a strap, playing it. */
function playing(s: Studio, l: Look, c: string, x: number, z: number, yaw: number, o: Who) {
  const p = s.person(l, x, z, yaw, {
    ...o, arms: {
      L: { in: 'chest', p: [0.355, 0.205, 0.262], f: [-0.2, 0.95, 0.12], n: [-0.15, 0.1, -1], e: [0.7, -1, 0], h: 'grip' },
      R: { in: 'chest', p: [-0.17, 0.235, 0.285], f: [0.62, -0.62, -0.05], n: [0.1, 0.05, -1], e: [-1, -0.25, 0.25], h: 'cup' },
      lean: [0.03, 0, 0], ...(typeof o.arms === 'object' ? o.arms : {})
    }
  });
  const g = guitar(s, c), belly = 0.155 + 0.05 * p.build.belly;
  g.position.set(-0.05, 0.13, belly + 0.045);
  g.rotation.set(-0.06, 0.06, 0.3);
  p.torso.add(g);
  const old = s.k.g;
  s.k.g = p.torso as unknown as THREE.Group;
  tube(s.k, [[-0.2, 0.1, belly], [-0.17, 0.3, 0.125], [-0.05, 0.43, 0.085], [0.09, 0.485, 0.0], [0.17, 0.38, -0.1]], 0.012, '#2a211c');
  s.k.g = old;
  return p;
}

/** A hood that's up: open at the face, round behind, and down to the shoulders. */
function hood(s: Studio, p: Puppet, c: string) {
  const R = 16, C = 30, pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let r = 0; r <= R; r++)
    for (let i = 0; i <= C; i++) {
      // the first two rings are the edge around the face, folded inward
      const a = (i / C) * PI * 2, back = Math.max(0, (r - 2) / (R - 2)), th = 0.98 + back * (PI - 0.98), low = Math.max(0, -Math.cos(a));
      const inn = r === 0 ? 0.8 : r === 1 ? 0.95 : 1, side = Math.sin(th) * inn;
      const wide = 0.232 + 0.02 * low, high = 0.262 + 0.05 * low;
      const z = Math.cos(th) * 0.235 - 0.03 + (r === 0 ? -0.03 : r === 1 ? 0.012 : 0) + 0.03 * Math.max(0, Math.cos(a)) * (1 - back);
      const tip = 0.055 * Math.exp(-((th - 2.15) ** 2) * 5) * Math.max(0, Math.cos(a)) ** 3;
      pos.push(Math.sin(a) * side * wide, 0.005 + Math.cos(a) * side * high + tip, z - tip);
      uv.push((i / C) * 5, r * 0.3);
      if (r && i) {
        const q = (r - 1) * (C + 1) + i - 1, w = q + C + 1;
        ix.push(q, w, q + 1, w, w + 1, q + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = cloth(c).clone();
  m.side = THREE.DoubleSide;
  teach(m, 'person');
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  p.head.add(o);
  return o;
}

/** The front of a house, or of a shop: a door in a wall, with a frame. Returns the door, which can stand open. */
function frontDoor(s: Studio, x: number, z: number, c: string, trim = '#f4efe4', open = 0) {
  const { k } = s, g = new THREE.Group(), old = k.g;
  k.box(1.16, 2.3, 0.08, trim, [x, 1.15, z + 0.02]);
  k.box(0.92, 2.1, 0.02, '#2a2320', [x, 1.06, z + 0.065]);
  k.g = g;
  k.box(0.9, 2.06, 0.05, c, [0.45, 1.04, 0], [0, 0, 0], 1);
  for (const [y, h] of [[1.5, 0.75], [0.5, 0.66]]) for (const q of [-1, 1])
    k.box(0.3, h, 0.02, shade(c, 0.84), [0.45 + q * 0.2, y, 0.026], [0, 0, 0], 1);
  k.ball(0.032, 0.032, 0.032, '#c9a24a', [0.82, 1.0, 0.055]);
  k.g = old;
  k.add(g, [x - 0.45, 0, z + 0.09], [0, -open, 0]);
  return g;
}

/** A turkey out of the oven. */
const turkey = (s: Studio, p: V3, r: V3, big: number) => {
  const g = new THREE.Group(), { k } = s, old = k.g, skin = shiny('#a8602a', 0.34), dark = shiny('#8a4a1e', 0.4);
  k.g = g;
  k.mesh(blob(0.15, 0.1, 0.115, 2.2, 16, (q, d) => (q.y += 0.02 * Math.max(0, d.x) - 0.012 * d.z * d.z)), skin, [0, 0.1, 0]);
  for (const q of [-1, 1]) {
    k.mesh(blob(0.075, 0.052, 0.042, 2.1, 11), dark, [0.1, 0.092, q * 0.094], [0, q * -0.35, 0.3]);
    k.cyl(0.012, 0.015, 0.09, '#ead9bb', [0.178, 0.13, q * 0.126], [0, q * -0.3, -1.1], 10);
    k.ball(0.019, 0.017, 0.019, '#f1e6cf', [0.215, 0.148, q * 0.14]);
    k.mesh(blob(0.062, 0.024, 0.036, 2.1, 9), dark, [-0.05, 0.105, q * 0.11], [0, q * 0.4, 0.1]);
  }
  k.g = old;
  k.add(g, p, r, big);
  return g;
};

/** Black tie: a white shirt, a dark suit, a bow. */
const tux = (l: Look): Look => ({
  ...l, top: 'suit', topColor: '#202228', under: '#f7f4ec', tie: null, extra: [], sleeves: undefined, pattern: undefined, bottom: 'pants',
  bottomColor: '#1d1f25', shoes: '#15161a', shoe: 'dress'
});

function bowTie(s: Studio, p: Puppet, c = '#15161a') {
  const old = s.k.g;
  s.k.g = p.torso as unknown as THREE.Group;
  for (const q of [-1, 1]) s.k.mesh(blob(0.03, 0.02, 0.011, 2.6, 7), c, [q * 0.03, 0.432, 0.087], [0, q * 0.2, q * 0.12]);
  s.k.ball(0.01, 0.012, 0.011, c, [0, 0.432, 0.093]);
  s.k.g = old;
}

/** Oscar, about ten years ago. */
const youngOscar = (p: Player): Look => {
  const l = lookFor({ id: 'oscar' }, p);
  return { ...l, extra: [], hair: '#231713', body: { ...l.body, belly: 0.3, waist: 0.15, limb: 1.14 } };
};

/** Gray hair wasn't gray yet, back then. */
const before = (p: Player, now: string) => (p.hair > 5 ? '#3b2720' : now);

/** Something with a pattern, as often as it fits on this wall. */
const wall = (t: THREE.Texture, x: number, y: number) => {
  const q = t.clone();
  q.repeat.set(x, y);
  q.needsUpdate = true;
  return q;
};

/** A table with a white cloth that hangs down a little. */
function table(s: Studio, x: number, z: number, w: number, d: number, h: number) {
  const { k } = s;
  k.box(w, 0.02, d, '#f3ecdc', [x, h - 0.01, z]);
  k.box(w + 0.01, 0.3, d + 0.01, '#e9e0cd', [x, h - 0.16, z]);
  for (const a of [-1, 1]) for (const b of [-1, 1])
    k.box(0.07, h - 0.3, 0.07, '#4a2f26', [x + a * (w / 2 - 0.12), (h - 0.3) / 2, z + b * (d / 2 - 0.1)]);
}

/** A hand that lies on the table in front of somebody. */
const onTable = (out: number, right = false): HandAt => {
  const q = right ? -1 : 1;
  return { in: 'chest', p: [q * out, 0.215, 0.37], f: [q * -0.45, 0.02, 0.9], n: [0, -1, 0], e: [q * 0.9, -0.7, 0], h: 'flat' };
};

/** A white dress all the way to the floor: a wide skirt with folds, over whatever she's wearing. */
function gown(s: Studio, p: Puppet, c: string) {
  const R = 14, C = 54, pos: number[] = [], uv: number[] = [], ix: number[] = [], w = p.build.waist;
  for (let r = 0; r <= R; r++)
    for (let i = 0; i <= C; i++) {
      const u = r / R, a = (i / C) * PI * 2, fold = 1 + 0.075 * u * Math.sin(a * 13) + 0.03 * u * Math.sin(a * 5 + 1);
      const far = (w + 0.015 + (0.47 - w) * Math.pow(u, 0.72)) * fold;
      pos.push(Math.sin(a) * far, 0.95 - 0.94 * u, Math.cos(a) * far * 0.94);
      uv.push((i / C) * 6, u * 3);
      if (r && i) {
        const q = (r - 1) * (C + 1) + i - 1, v = q + C + 1;
        ix.push(q, v, q + 1, v, v + 1, q + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, cloth(c));
  o.castShadow = o.receiveShadow = true;
  p.root.add(o);
}

// ---------- the photos ----------
/** `w` and `h` go with how big the close-up shows it. The picture has twice as many pixels, which is enough for "Look closer", too. */
interface Take { w: number; h: number; night?: boolean; seed?: number; shoot: (s: Studio) => Print }

const TAKES: Record<string, Take> = {
  /**
   * The Fourth of July, noon, behind the house. You're eight and right in the middle, on a blue bike, with no shoes on. Val's fifteen.
   * She has your shoes, and she's the only one who's watching the pool. Their father takes the picture: that's his shadow on the grass.
   */
  favorite: {
    w: 460, h: 460, seed: 5, shoot(s) {
      const { k, player } = s;
      s.air('#cfe0ea', 0.95, '#bfe0f6', 0.9);
      s.sky('#3d8bcb', '#9ccde8', '#e6f0ec', 0.55);
      s.sun([0.25, 0.4, 0.94], '#fff1d8', 3.1, 7, [0, 1.2, -1.2]);
      s.look([-0.35, 1.6, 3.55], [0.1, 1.2, 0], 57);

      // the back of the house
      const front = -4.1, wall = siding(s, '#e6dcc0', 28);
      s.lawn('#6c9a48');
      k.box(8.6, 6, 0.2, wall, [0.2, 3, front - 0.1]);
      k.box(8.7, 0.35, 0.24, '#8d8a80', [0.2, 0.1, front - 0.08]);
      const up = houseWindow(s, -1.25, 3.72, front, 1.15, 1.2, true);
      houseWindow(s, 1.75, 3.72, front, 1.15, 1.2, false);
      houseWindow(s, 2.05, 1.42, front, 1.2, 1.1, false);
      s.mark('curtains', up, 0.012);

      // the back door, two steps, and a flag for the day
      k.box(1.1, 2.2, 0.08, '#fbf8f0', [-1.55, 1.4, front + 0.02]);
      k.box(0.9, 2.05, 0.05, '#7a9a8c', [-1.55, 1.37, front + 0.06]);
      k.box(0.66, 0.85, 0.02, '#2a3238', [-1.55, 1.82, front + 0.09]);
      k.ball(0.03, 0.03, 0.03, '#c9a24a', [-1.2, 1.3, front + 0.12]);
      for (let i = 0; i < 2; i++) k.box(1.5, 0.17, 0.4, '#b9b3a4', [-1.55, 0.085 + i * 0.17, front + 0.62 - i * 0.36]);
      const stars = s.paint(190, 100, (x, w, h) => {
        for (let i = 0; i < 13; i++) {
          x.fillStyle = i % 2 ? '#f6f2e8' : '#b3303a';
          x.fillRect(0, (i * h) / 13, w, h / 13 + 1);
        }
        x.fillStyle = '#2c3f73';
        x.fillRect(0, 0, w * 0.4, (h * 7) / 13);
        x.fillStyle = '#f6f2e8';
        for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) x.fillRect(6 + i * 12, 5 + j * 10, 3.4, 3.4);
      });
      rod(k, [-2.55, 1.9, front + 0.05], [-2.95, 2.75, front + 0.9], 0.018, '#c9b48a');
      s.flat(1.0, 0.56, s.matte(stars, true), [-2.72, 2.12, front + 0.72], [0.1, 0.5, -0.06]);

      // over to the side: a tree, a fence, a table with a melon on it
      tree(s, -4.3, -2.7, 1.7, '#5a8a46');
      tree(s, 5.2, -3.6, 1.6, '#6a9448');
      group(k, [-2.2, 0, -1.7], 0.35, () => {
        k.box(1.3, 0.05, 0.7, '#a5764c', [0, 0.72, 0]);
        for (const q of [-1, 1]) {
          k.box(1.3, 0.045, 0.24, '#9a6c44', [0, 0.42, q * 0.62]);
          k.box(0.07, 0.72, 0.6, '#8a5f3c', [q * 0.45, 0.36, 0]);
        }
        const drop = s.paint(128, 64, (x, w, h) => {
          for (let i = 0; i < 16; i++) {
            x.fillStyle = i % 2 ? '#f4f0e6' : '#c23b3f';
            x.fillRect((i * w) / 16, 0, w / 16 + 1, h);
          }
        });
        k.box(1.0, 0.012, 0.74, s.matte(drop), [0, 0.752, 0]);
        k.mesh(blob(0.17, 0.12, 0.12, 2.1, 12), '#3f7a3f', [-0.2, 0.87, 0]);
        for (let i = 0; i < 3; i++) k.cyl(0.04, 0.033, 0.11, ['#c23b3f', '#3a5a9a', '#f4f0e6'][i], [0.2 + i * 0.12, 0.81, 0.08 - i * 0.07]);
      });

      // you, on the bike
      const me = lookFor({ id: 'kid', as: 'You at nine', look: ['me'] }, player), q = 0.62, yaw = 0.74, x = 0.04, z = 0.62;
      const bike = put(k, 'bike', [0, 0, 0], yaw - PI / 2, q, { color: '#2a6cc4' });
      const to = (a: V3) => at3(a).multiplyScalar(q).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw - PI / 2);
      const sit = to([-0.19, 0, 0]);
      bike.position.set(x - sit.x, 0, z - sit.z);
      const grip = (m: 1 | -1): Reach => ({
        p: to([0.2, 0.875, -0.225 * m]).add(bike.position), palm: true, n: new THREE.Vector3(0, -1, 0),
        f: to([1, -0.25, 0]).normalize(), h: 'grip'
      });
      const kid = s.person(
        {
          ...me, hair: before(player, me.hair), h: 0.95, top: 'tee', topColor: '#f1ece0', pattern: 'wide:#c8434a', bottom: 'shorts',
          bottomColor: '#3e5c86'
        }, x, z, yaw,
        { mood: 'excited', sit: 0.785 * q, hands: { L: grip(1), R: grip(-1) } }
      );
      barefoot(s, kid, me.skin);
      s.mark('middle', [kid.head, kid.chest], 0.02, p => p.y > 0.52);
      s.mark('bike', bike, 0.004);

      // the pool, with Nico in it. He's one
      const px = 1.4, pz = 0.35;
      const pool = group(k, [px, 0, pz], 0, () => {
        ['#3f8fc4', '#f2c84a', '#d9534a'].forEach((c, i) => k.mesh(
          new THREE.TorusGeometry(0.6, 0.075, 12, 40), shiny(c, 0.3), [0, 0.075 + i * 0.12, 0], [PI / 2, 0, 0]
        ));
        k.cyl(0.58, 0.58, 0.015, shiny('#4fa9cf', 0.08), [0, 0.27, 0], [0, 0, 0], 40).castShadow = false;
        k.ball(0.07, 0.07, 0.07, '#f2c84a', [-0.3, 0.32, 0.22]);
      });
      const nico: Look = {
        ...lookFor({ id: 'nico' }, player), age: 'baby', h: 1.02, beard: 0, marks: [], style: 'curly', volume: 0.62, top: 'tee', pattern: undefined,
        topColor: '#e8a13a', sleeves: undefined, bottom: 'shorts', body: {}
      };
      const up2: HandAt = { in: 'chest', p: [0.26, 0.42, 0.24], f: [0.35, 0.7, 0.6], n: [-0.2, -0.6, 0.7], e: [1, -0.6, 0], h: 'open' };
      const baby = s.person(nico, px + 0.05, pz - 0.04, -0.25, {
        mood: 'excited', y: 0.05, posture: 'stand', arms: { L: up2, R: { ...up2, p: [-0.27, 0.33, 0.24], f: [-0.35, 0.6, 0.7] } }
      });
      s.mark('pool', [pool, baby.root], 0.01, p => p.y > 0);

      // Val
      const teen: Look = {
        ...lookFor({ id: 'val' }, player), age: 'teen', h: 0.99, style: 'pony', body: { shoulders: 0.15 }, top: 'tee', topColor: '#e6c04e',
        pattern: undefined, sleeves: undefined, tuck: false, belt: undefined, bottom: 'shorts', bottomColor: '#5d7ea6', bottomPattern: 'denim',
        shoes: '#e9e4d8', shoe: 'sneaker', earrings: undefined, lips: undefined, brows: 'soft'
      };
      const val = s.person(teen, 0.98, -0.62, 0.32, {
        mood: 'calm', eyes: new THREE.Vector3(px + 0.05, 0.42, pz), arms: {
          L: { in: 'chest', p: [0.226, 0.075, -0.012], f: [-0.62, -0.42, 0.66], n: [-0.78, 0.1, -0.62], e: [1, 0.1, -0.5], h: 'cup' },
          R: {
            in: 'chest', p: [-0.27, -0.02, 0.1], f: [-0.1, -1, 0.25], n: [1, 0, 0.1], e: [-0.5, -0.2, -1], h: 'hold'
          }, lean: [0.05, 0, 0]
        }
      });
      // somebody's little sneakers, by the laces
      const pair = new THREE.Group(), was = k.g;
      k.g = pair;
      for (const q of [-1, 1]) {
        const one = new THREE.Group();
        k.g = one;
        shoe(k, 0, 0, '#c8434a', 0, '#fbf7ec');
        k.g = pair;
        one.scale.setScalar(0.92);
        k.add(one, [q * 0.052, -0.17 - (q > 0 ? 0.03 : 0), 0.02], [1.15, q * 0.35, q * 0.12]);
        rod(k, [q * 0.045, -0.12, 0.03], [0, -0.02, 0.03], 0.003, '#fbf7ec', 5);
      }
      k.g = was;
      val.hand('R').add(pair);
      s.mark('shoes', pair, 0.012);

      // Dad, behind the camera. All you see of him is his shadow
      const both: HandAt = { in: 'chest', p: [0.075, 0.7, 0.2], f: [-0.2, 0.9, 0.3], n: [-0.8, 0, 0.4], e: [1, -0.35, 0], h: 'hold' };
      const dad = s.person({ ...lookFor({ id: 'dad' }, player), age: 'adult', style: 'short' }, -0.18, 3.85, PI, {
        arms: { L: both, R: { ...both, p: [-0.075, 0.7, 0.2], f: [0.2, 0.9, 0.3], n: [0.8, 0, 0.4], e: [-1, -0.35, 0] } }, eyes: null
      });
      const unseen = cloth('#ffffff').clone();
      unseen.colorWrite = unseen.depthWrite = false;
      dad.root.traverse((o: any) => o.material && (o.material = unseen));
      s.markShadow('shadow', dad);
      return { focus: 3.4, soft: 0.12, light: 1.06, edge: 0.3, glow: 0.2 };
    }
  },

  /** Corinne's new kitchen, half past seven on a Tuesday. Six people just got up from the table. */
  corinne: {
    w: 640, h: 427, night: true, seed: 11, shoot(s) {
      const { k } = s, back = -3.1, white = '#f3f1ea';
      s.air('#fff0dd', 0.95, '#fff6ea', 0.85);
      s.sun([-0.5, 1.6, 1.1], '#ffeed6', 1.5, 6, [0.3, 0.6, -0.4], 5);
      s.look([-3.0, 1.78, 4.4], [0.62, 0.86, -0.42], 41.5);
      s.bulb(0, [-1.6, 1.9, -0.9], '#ffc98a', 2.6, 5);
      s.bulb(1, [-0.4, 1.9, -0.9], '#ffc98a', 2.6, 5);
      s.bulb(2, [1.3, 2.1, 0.7], '#ffcf94', 3.2, 5);
      const stone = s.paint(512, 256, (x, w, h) => {
        x.fillStyle = '#f2efe8';
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 16; i++) {
          x.strokeStyle = `rgba(${i % 3 ? '120,120,124' : '168,140,104'},${0.12 + (i % 4) * 0.08})`;
          x.lineWidth = 0.8 + (i % 5) * 0.9;
          x.beginPath();
          let a = (i * 97) % w, b = -10;
          x.moveTo(a, b);
          for (let j = 0; j < 9; j++) x.lineTo((a += 22 + ((i * 31 + j * 53) % 40) - 20), (b += 34));
          x.stroke();
        }
      });
      const marble = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.25 });

      // the room
      s.flat(12, 12, k.wood('#a98660', 5, 5), [0, 0, 1.5], [-PI / 2, 0, 0]);
      k.box(9, 3.2, 0.1, '#efeae0', [0.6, 1.6, back - 0.05]);
      s.flat(12, 12, cloth('#f7f4ee'), [0, 2.95, 1.5], [PI / 2, 0, 0]);
      k.box(0.1, 3.2, 9, '#efeae0', [4.3, 1.6, 1.2]);
      const dusk = s.paint(256, 128, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#24365e');
        g.addColorStop(0.55, '#5a5f86');
        g.addColorStop(0.8, '#d98f68');
        g.addColorStop(1, '#2c3a3c');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#1d2b2e';
        for (let i = 0; i < 9; i++) {
          x.beginPath();
          x.arc(i * 32 + 8, h * 0.93, 15 + (i % 3) * 7, 0, 7);
          x.fill();
        }
      });
      group(k, [4.24, 1.62, -0.3], -PI / 2, () => {
        k.box(2.9, 1.75, 0.05, '#ffffff', [0, 0, 0]);
        s.flat(2.72, 1.58, new THREE.MeshBasicMaterial({ map: dusk }), [0, 0, 0.03]);
        for (const x of [-0.45, 0.45]) k.box(0.05, 1.6, 0.04, '#ffffff', [x, 0, 0.045]);
      });

      // white cabinets along the wall, a stove, and a fridge with a drawing on it
      counter(k, -1.1, 2.95, back, white, '#dedad2', { gaps: [[0.6, 1.3]], tiles: '#fbf8f2' });
      stove(k, 0.95, back);
      cabinets(k, -0.15, 0.5, back, white, 1.46, 1.05);
      cabinets(k, 1.4, 2.95, back, white, 1.46, 1.05);
      k.box(1.06, 2.5, 0.6, white, [-1.66, 1.25, back + 0.3]);
      for (const q of [-1, 1]) {
        k.box(0.46, 1.42, 0.05, '#c9ced0', [-1.66 + q * 0.235, 1.32, back + 0.62], [0, 0, 0], 1);
        k.box(0.022, 0.62, 0.035, '#8f9698', [-1.66 + q * 0.035, 0.98, back + 0.665], [0, 0, 0], 1);
      }
      k.box(0.94, 0.5, 0.05, '#c9ced0', [-1.66, 0.33, back + 0.62], [0, 0, 0], 1);
      const kid = s.paint(200, 150, (x, w, h) => {
        x.fillStyle = '#fffdf6';
        x.fillRect(0, 0, w, h);
        x.lineCap = 'round';
        const pen = (c: string, fat: number, ...p: number[][]) => {
          x.strokeStyle = c;
          x.lineWidth = fat;
          x.beginPath();
          p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])));
          x.stroke();
        };
        for (let i = 0; i < 16; i++) pen('#5fae5a', 5, [i * 13, 138], [i * 13 + 6, 122]);
        x.fillStyle = '#f4c33c';
        x.beginPath();
        x.arc(170, 28, 15, 0, 7);
        x.fill();
        for (let i = 0; i < 8; i++)
          pen(
            '#f4c33c', 3, [170 + Math.cos(i * 0.8) * 20, 28 + Math.sin(i * 0.8) * 20],
            [170 + Math.cos(i * 0.8) * 29, 28 + Math.sin(i * 0.8) * 29]
          );
        pen('#d8433c', 5, [28, 122], [28, 72], [86, 72], [86, 122]);
        pen('#7a4a2e', 6, [20, 74], [57, 40], [94, 74]);
        pen('#3f78b8', 4, [50, 122], [50, 98], [64, 98], [64, 122]);
        for (const [px, hh, c] of [[112, 46, '#7d55b0'], [138, 40, '#2f8f86'], [160, 26, '#e07a34']] as [number, number, string][]) {
          x.strokeStyle = '#3a2a22';
          x.lineWidth = 3;
          x.beginPath();
          x.arc(px, 124 - hh - 9, 8, 0, 7);
          x.stroke();
          pen(c, 5, [px, 124 - hh], [px, 134 - hh * 0.5]);
          pen(c, 4, [px - 9, 128 - hh * 0.75], [px + 9, 128 - hh * 0.75]);
          pen(c, 4, [px, 134 - hh * 0.5], [px - 6, 128]);
          pen(c, 4, [px, 134 - hh * 0.5], [px + 6, 128]);
        }
      });
      const drawing = s.flat(0.38, 0.285, s.matte(kid), [-1.38, 1.5, back + 0.652], [0, 0, 0.05]);
      k.ball(0.017, 0.017, 0.01, '#d8433c', [-1.38, 1.63, back + 0.66]);
      s.mark('drawing', drawing, 0.012);
      const clock = put(k, 'clock', [-0.62, 1.86, back], 0, 1.5, { says: '7:30' });
      s.mark('clock', clock, 0.012);

      // the island
      const ix = -1.05, iz = -0.95, iw = 2.7, id = 1.1, base = '#3d5a66', front = iz + id / 2;
      k.box(iw, 0.78, id - 0.06, base, [ix, 0.5, iz]);
      k.box(iw - 0.1, 0.11, id - 0.16, '#262a2c', [ix, 0.055, iz]);
      k.box(iw + 0.16, 0.065, id + 0.18, marble, [ix, 0.925, iz]);
      for (let i = 0; i < 5; i++) {
        const w = iw / 5, x = ix - iw / 2 + w * (i + 0.5);
        k.box(w - 0.03, 0.72, 0.02, shade(base, 1.12), [x, 0.5, front - 0.02], [0, 0, 0], 1);
        k.box(w - 0.15, 0.58, 0.008, base, [x, 0.5, front - 0.009], [0, 0, 0], 1);
        k.box(0.014, 0.15, 0.022, '#c9a45a', [x + (i % 2 ? -1 : 1) * (w / 2 - 0.05), 0.68, front + 0.006]);
      }
      // a small hand full of flour, low on one of the doors
      const print_ = s.paint(128, 128, (x) => {
        const soft = (cx: number, cy: number, rx: number, ry: number, a: number) => {
          x.save();
          x.translate(cx, cy);
          x.rotate(a);
          x.beginPath();
          x.ellipse(0, 0, rx, ry, 0, 0, 7);
          x.fill();
          x.restore();
        };
        // a palm, four fingers and a thumb that all start in it, and a few grains next to it
        x.fillStyle = 'rgba(255,253,246,.92)';
        soft(64, 86, 19, 18, 0);
        soft(66, 98, 14, 10, 0);
        for (const [a, from, l, w] of [
          [-0.52, 10, 39, 5.4], [-0.17, 12, 45, 5.8], [0.17, 12, 44, 5.6], [0.52, 9, 37, 5], [-1.25, 8, 34, 6]
        ])
          soft(64 + Math.sin(a) * (from + l / 2), 86 - Math.cos(a) * (from + l / 2), w, l / 2, a);
        x.fillStyle = 'rgba(255,253,246,.3)';
        for (let i = 0; i < 26; i++) soft(18 + ((i * 37) % 92), 10 + ((i * 59) % 108), 1.3, 1.3, 0);
      });
      const palm = new THREE.MeshBasicMaterial({ map: print_, transparent: true, depthWrite: false, color: '#cfc8bb' });
      const flour = s.flat(0.2, 0.2, palm, [ix - 0.46, 0.38, front + 0.002], [0, 0, 0.16]);
      s.mark('flour', flour, 0.004);

      // the sink, and two glasses next to it
      const sx = ix - 0.28;
      k.box(0.62, 0.012, 0.42, '#c3ccd2', [sx, 0.955, iz + 0.12]);
      k.box(0.55, 0.014, 0.35, '#5f6b75', [sx, 0.957, iz + 0.12]);
      k.box(0.5, 0.014, 0.24, '#8b98a3', [sx, 0.959, iz + 0.1]);
      tube(
        k, [[sx, 0.95, iz - 0.17], [sx, 1.22, iz - 0.17], [sx, 1.33, iz - 0.08], [sx, 1.27, iz + 0.03], [sx, 1.2, iz + 0.04]], 0.013,
        '#c9a45a'
      );
      k.cyl(0.024, 0.028, 0.03, '#c9a45a', [sx, 0.97, iz - 0.17]);
      const glasses = group(k, [0, 0, 0], 0, () => {
        wine(s, sx + 0.47, 0.957, iz + 0.2, 0.34, 1.18);
        wine(s, sx + 0.6, 0.957, iz + 0.06, 0.2, 1.18);
      });
      s.mark('glasses', glasses, 0.012);
      k.mesh(blob(0.16, 0.05, 0.16, 2.4, 12), '#e9e2d2', [ix + 0.95, 1.0, iz - 0.05]);
      for (let i = 0; i < 5; i++)
        k.ball(
          0.045, 0.045, 0.045, i % 2 ? '#9cb83f' : '#e2b13a',
          [ix + 0.95 + Math.sin(i * 1.3) * 0.075, 1.065, iz - 0.05 + Math.cos(i * 1.3) * 0.075]
        );
      for (const x of [-1.75, -0.35]) {
        k.cyl(0.006, 0.006, 0.7, '#c9a45a', [x, 2.6, iz], [0, 0, 0], 6);
        k.mesh(new THREE.CylinderGeometry(0.05, 0.2, 0.2, 26), '#c9a45a', [x, 2.18, iz]).castShadow = false;
        k.mesh(blob(0.085, 0.03, 0.085, 2.2, 8), k.emit('#ffe2b0', 2.4), [x, 2.08, iz]).castShadow = false;
      }

      // the table, and six chairs that nobody pushed back in
      const tx = 1.32, tz = 0.72, oak = '#8a6242', high = 0.75;
      k.box(2.15, 0.05, 0.95, oak, [tx, high - 0.025, tz], [0, 0, 0], 1);
      for (const a of [-1, 1]) for (const b of [-1, 1])
        k.box(0.07, high - 0.05, 0.07, shade(oak, 0.85), [tx + a * 0.98, (high - 0.05) / 2, tz + b * 0.38]);
      const six = [
        [tx - 0.58, tz + 1.02, PI + 0.42], [tx + 0.5, tz + 1.08, PI - 0.3], [tx - 0.5, tz - 1.0, -0.35], [tx + 0.6, tz - 0.96, 0.25],
        [tx - 1.72, tz + 0.1, PI / 2 + 0.38], [tx + 1.72, tz - 0.08, -PI / 2 + 0.3]
      ].map(([x, z, ry]) => chair(s, x, z, ry, '#e9e3d6', '#c3ab8b'));
      s.mark('chairs', six, 0.008);
      for (const [x, z, f] of [[-0.55, 0.26, 2], [0.5, 0.28, 1], [-0.5, -0.26, 1], [0.55, -0.27, 2], [-0.86, 0.02, 2], [0.86, -0.02, 1]]) {
        plate(s, tx + x, high, tz + z, f, 0.125);
        k.mesh(blob(0.05, 0.02, 0.04, 2.2, 7), '#d9c9b0', [tx + x + 0.17, high + 0.016, tz + z * 0.9], [0.2, x * 3, 0.1]);
        k.cyl(0.03, 0.026, 0.1, '#dfe9ec', [tx + x - 0.15, high + 0.05, tz + z * 0.55], [0, 0, 0], 16);
      }
      k.mesh(blob(0.16, 0.06, 0.16, 2.3, 12), '#4f7a86', [tx, high + 0.05, tz]);
      k.mesh(blob(0.12, 0.04, 0.12, 2.2, 10), '#7fa04a', [tx, high + 0.085, tz]);
      return { focus: 5, soft: 0.05, light: 0.98, edge: 0.3, glow: 0.45 };
    }
  },

  /** A bar, ten years ago. Dev and you with guitars, somebody on drums, and way in the back Remy, who sells the shirts. */
  band: {
    w: 480, h: 316, night: true, seed: 8, shoot(s) {
      const { k, player } = s, back = -5.6, up = 0.24;
      s.air('#a08ab4', 0.5, '#ff9a6a', 0.6);
      s.look([-0.42, 1.2, 4.35], [0.28, 1.2, 0], 33);
      s.flash(2.1, 4.6, '#ffe9d4');
      s.bulb(0, [-1.9, 2.9, 0.8], '#ff5a7a', 9, 6);
      s.bulb(1, [2.0, 2.9, -0.6], '#5a7cff', 9, 6);
      s.bulb(2, [3.7, 2.3, -3.9], '#ffcf94', 11, 5);
      s.side([-1.5, 2.6, -4], '#ff8a5a', 1.3);
      k.box(12, 3.6, 0.1, new THREE.MeshStandardMaterial({ map: wall(bricks('#6a4038'), 9, 3), roughness: 0.95 }), [0.5, 1.8, back - 0.05]);
      s.flat(12, 12, k.wood('#4a3226'), [0, 0, -0.5], [-PI / 2, 0, 0]);
      k.box(4.3, up, 2.7, '#2e2523', [-0.25, up / 2, -1.05]);
      k.box(4.34, 0.03, 2.74, '#5a4032', [-0.25, up, -1.05]);
      // lamps on a string along the wall, and a poster
      for (let i = 0; i < 17; i++)
        k.ball(
          0.032, 0.036, 0.032, k.emit(['#ffb45a', '#ff6a5a', '#7ab0ff'][i % 3], 1.9),
          [-3.6 + i * 0.52, 2.62 - Math.sin(((i % 6) / 6) * PI) * 0.16, back + 0.08]
        ).castShadow = false;
      hung(s, -2.4, 1.7, back, 0.7, 0.95, '#26282d', '#c9583f');
      hung(s, 1.5, 1.75, back, 0.6, 0.45, '#26282d', '#4f7f92');

      // the drums, and whoever that is behind them
      const chrome = '#c9ced2', red = '#8f2a34';
      group(k, [-0.12, up, -1.15], 0.06, () => {
        k.cyl(0.29, 0.29, 0.36, red, [0, 0.29, 0], [PI / 2, 0, 0], 32);
        k.cyl(0.265, 0.265, 0.005, '#efe9da', [0, 0.29, 0.183], [PI / 2, 0, 0], 32);
        k.mesh(new THREE.TorusGeometry(0.285, 0.014, 8, 32), chrome, [0, 0.29, 0.18]);
        for (const [x, y, z, r, h] of [
          [-0.2, 0.72, 0.02, 0.15, 0.17], [0.2, 0.72, 0.02, 0.16, 0.18], [-0.52, 0.56, -0.12, 0.17, 0.13], [0.56, 0.36, -0.15, 0.2, 0.36]
        ]) {
          k.cyl(r, r, h, red, [x, y, z], [0.22, 0, 0], 26);
          k.cyl(r * 0.96, r * 0.96, 0.006, '#efe9da', [x, y + h / 2, z + h * 0.11], [0.22, 0, 0], 26);
        }
        for (const [x, y, z, r] of [[-0.74, 0.92, 0.06, 0.18], [0.74, 1.14, -0.02, 0.24], [-0.5, 1.2, -0.12, 0.22]]) {
          k.cyl(r, r * 0.95, 0.008, shiny('#d9b04a', 0.25), [x, y, z], [0.24, 0, x * 0.14], 30);
          rod(k, [x, 0, z - 0.02], [x, y, z], 0.009, chrome);
        }
      });
      const drummer = {
        ...lookFor({ id: 'man', as: 'Ferris' }, player), glasses: undefined, style: 'long', hair: '#7a4a2c', top: 'tee', topColor: '#d8d2c4'
      };
      const high: HandAt = { in: 'chest', p: [0.32, 0.66, 0.26], f: [-0.25, 0.75, 0.6], n: [-0.8, -0.2, 0.4], e: [1, -0.5, 0], h: 'grip' };
      const beat = s.person(drummer, -0.1, -1.78, 0.02, {
        mood: 'happy', y: up, sit: 0.5, eyes: [0.2, 1.3, 2], arms: {
          L: high, R: { ...high, p: [-0.28, 0.3, 0.42], f: [0.2, -0.15, 1], n: [0.7, -0.7, 0], e: [-1, -0.6, 0] }
        }
      });
      for (const q of ['L', 'R'] as const) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.38, 7), cloth('#e2c08a'));
        stick.position.set(0, -0.07, 0.03);
        stick.rotation.z = PI / 2 - 0.4;
        stick.castShadow = true;
        beat.hand(q).add(stick);
      }

      // Dev without the gray in his beard, and you without the kids
      playing(s, {
        ...lookFor({ id: 'dev' }, player), beard: 0.42, beardKind: 'stubble', top: 'tee', topColor: '#262a33', volume: 1.2
      }, '#b8322e', -1.02, -0.12, 0.42, {
        mood: 'excited', y: up, eyes: [0.5, 1.6, 0.6], arms: { lean: [0.06, 0, 0.05], head: [-0.05, 0, 0.1] } as Partial<Pose>
      });
      const me = lookFor({ id: 'avatar' }, player);
      playing(s, {
        ...me, hair: before(player, me.hair), top: 'tee', topColor: '#b9482f', bottomColor: '#2f3440'
      }, '#e2b13a', 0.62, 0.06, -0.24, {
        mood: 'happy', y: up, sing: 0.75, eyes: [0.1, 1.55, 3], arms: { lean: [0.05, 0, 0] } as Partial<Pose>
      });
      group(k, [0.42, up, 0.42], 0, () => {
        k.cyl(0.12, 0.14, 0.02, '#1d1f23', [0, 0.01, 0]);
        k.cyl(0.009, 0.009, 1.2, '#8f979b', [0, 0.6, 0], [0, 0, 0], 10);
        rod(k, [0, 1.2, 0], [0.09, 1.3, -0.14], 0.009, '#8f979b');
        k.mesh(blob(0.027, 0.034, 0.027, 2.1, 9), '#4a4e54', [0.1, 1.315, -0.165]);
      });

      // way in the back: Remy, with a shirt in both hands, next to the pile of the others
      const rx = 3.86, rz = -4.9;
      const hem: HandAt = {
        in: 'chest', p: [0.235, 0.49, 0.3], f: [-0.45, -0.3, 0.75], n: [-0.55, -0.75, 0.1], e: [1, -0.7, 0], h: 'grip'
      };
      const remy = s.person({
        ...lookFor({ id: 'remy' }, player), top: 'overshirt', topColor: '#4a6a94', pattern: 'denim', under: '#efe9dc'
      }, rx, rz, -0.4, {
        mood: 'excited', arms: {
          L: hem, R: { ...hem, p: [-0.235, 0.49, 0.3], f: [0.45, -0.3, 0.75], n: [0.55, -0.75, 0.1], e: [-1, -0.7, 0] }
        }
      });
      const front = s.paint(256, 256, (x, w, h) => {
        x.fillStyle = '#23262e';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#f4d264';
        x.lineWidth = 9;
        x.beginPath();
        x.arc(w / 2, h * 0.42, 44, 0, 7);
        x.stroke();
        x.beginPath();
        x.moveTo(w / 2 + 6, h * 0.24);
        x.lineTo(w / 2 - 16, h * 0.44);
        x.lineTo(w / 2 + 12, h * 0.42);
        x.lineTo(w / 2 - 8, h * 0.6);
        x.stroke();
      });
      const cut = new THREE.Shape();
      ([
        [-0.17, -0.3], [0.17, -0.3], [0.17, 0.1], [0.27, 0.02], [0.33, 0.13], [0.17, 0.29], [0.07, 0.3], [0, 0.265], [-0.07, 0.3],
        [-0.17, 0.29], [-0.33, 0.13], [-0.27, 0.02], [-0.17, 0.1]
      ] as [number, number][])
        .forEach(([x, y], i) => (i ? cut.lineTo(x, y) : cut.moveTo(x, y)));
      const sg = new THREE.ShapeGeometry(cut), P = sg.getAttribute('position'), U = sg.getAttribute('uv');
      for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / 0.68 + 0.5, P.getY(i) / 0.62 + 0.5);
      const shirt = new THREE.Mesh(sg, s.matte(front, true));
      shirt.position.set(0, 0.2, 0.34);
      shirt.castShadow = true;
      remy.torso.add(shirt);
      s.mark('remy', remy.root, 0.012);
      group(k, [rx - 0.98, 0, rz + 0.05], 0.1, () => {
        k.box(0.95, 0.04, 0.55, '#7a5138', [0, 0.72, 0]);
        for (const q of [-1, 1]) k.box(0.04, 0.72, 0.5, '#5e3e2c', [q * 0.42, 0.36, 0]);
        ['#23262e', '#b9482f', '#efe9dc'].forEach((c, i) => {
          for (let j = 0; j < 4 - i; j++)
            k.box(0.25, 0.028, 0.3, shade(c, 1 + (j % 2) * 0.12), [-0.29 + i * 0.29, 0.755 + j * 0.03, 0], [0, 0.03 * j, 0], 1);
        });
      });

      // the lamps over the stage
      for (const [x, c] of [[-1.7, '#ff6a86'], [-0.5, '#ffd08a'], [0.7, '#ffd08a'], [1.7, '#7a9aff']] as [number, string][]) {
        k.cyl(0.09, 0.11, 0.2, '#17181b', [x, 2.42, -0.9], [0.5, 0, 0], 18);
        k.cyl(0.08, 0.08, 0.01, k.emit(c, 3), [x, 2.335, -0.845], [0.5, 0, 0], 18).castShadow = false;
      }
      k.cyl(0.025, 0.025, 5, '#17181b', [0, 2.55, -0.95], [0, 0, PI / 2], 10);
      return { focus: 4.7, soft: 0.1, light: 1.3, edge: 0.42, glow: 0.8, flash: 6 };
    }
  },

  /** Yesterday, at the big table in the back. Four places, three people. */
  dinner1: {
    w: 640, h: 427, night: true, seed: 4, shoot(s) {
      const { k, player } = s, top = 0.76, back = -2.0;
      s.air('#ffd9ae', 0.5, '#ffc98f', 0.5);
      s.look([0.32, 1.76, 1.58], [0.2, 1.0, -0.5], 50, 0.03);
      s.flash(2.1, 2.6);
      s.bulb(0, [-1.2, 1.9, -1.5], '#ffc890', 1.1, 4);
      s.bulb(1, [1.5, 1.9, -1.5], '#ffc890', 1.1, 4);
      atOscars(s, back);
      wallLamp(s, -1.45, 1.85, back);
      wallLamp(s, 1.62, 1.85, back);
      hung(s, -0.55, 1.95, back, 0.62, 0.46, '#2a1f1a', '#6f8a86');
      hung(s, 0.72, 1.92, back, 0.42, 0.52, '#b8934e', '#a85a3c');
      table(s, 0.1, 0.02, 3.5, 0.95, top);

      const near = -0.86, fun = 'happy';
      const cheer: HandAt = { in: 'chest', p: [-0.22, 0.42, 0.34], f: [0.2, 0.6, 0.7], n: [0.8, 0.1, 0], e: [-0.8, -1, 0], h: 'hold' };
      s.person(lookFor({ id: 'dev' }, player), -1.12, near, 0.3, { mood: fun, sit: 0.46, act: 'laugh', eyes: [-0.2, 1.3, near] });
      const tunde = s.person({
        ...lookFor({ id: 'tunde' }, player), top: 'shirt', topColor: '#7f97b8', tie: null, extra: []
      }, -0.28, near, 0.05, {
        mood: 'happy', sit: 0.46, arms: { L: onTable(0.17), R: cheer }, eyes: [0.6, 1.4, 1.2]
      });
      const held = new THREE.Group(), old = k.g;
      k.g = held;
      wine(s, 0, -0.115, 0, 0.8, 1.05);
      k.g = old;
      held.position.set(0, -0.075, 0.045);
      held.rotation.set(0, 0, PI / 2 - 0.1);
      tunde.hand('R').add(held);
      s.person(lookFor({ id: 'thandi' }, player), 0.55, near, -0.38, {
        mood: 'excited', sit: 0.46, arms: {
          L: onTable(0.16), R: { in: 'chest', p: [-0.3, 0.17, 0.33], f: [-0.7, 0.25, 0.7], n: [0, -1, 0], e: [-0.9, -0.6, 0], h: 'flat' },
          lean: [0.06, 0, 0.12], head: [0, 0, 0.14]
        },
        eyes: [-0.4, 1.35, -0.4]
      });

      // three places where somebody's eating, and one where nobody is
      for (const [x, f] of [[-1.1, 1], [-0.28, 2], [0.52, 1]]) {
        plate(s, x, top, -0.22, f, 0.135);
        if (x !== -0.28) wine(s, x + 0.2, top, -0.36, x < 0 ? 0.55 : 0.9, 1.05);
        k.mesh(blob(0.055, 0.022, 0.045, 2.2, 7), '#8c3f38', [x - 0.21, top + 0.018, -0.16], [0.2, x * 5, 0.1]);
      }
      const empty = chair(s, 1.42, near + 0.04, -0.1, '#b5834f', '#a8483f'), place = group(k, [1.36, top, -0.2], 0.05, () => {
        plate(s, 0, 0, 0, 0, 0.145);
        const fold = new THREE.Shape();
        ([[-0.075, 0], [0.075, 0], [0, 0.135]] as [number, number][]).forEach(([x, y], i) => (i ? fold.lineTo(x, y) : fold.moveTo(x, y)));
        k.mesh(new THREE.ExtrudeGeometry(fold, { depth: 0.022, bevelEnabled: false }), '#a8483f', [0, 0.02, -0.02], [-0.32, 0, 0]);
        for (const q of [-1, 1]) k.box(0.012, 0.004, 0.18, '#dfe3e4', [q * 0.19, 0.003, 0]);
      });
      s.mark('chair', [empty, place], 0.012, p => p.y > 0.5);
      // bread, a big pan of rice that everybody helped themselves to, a salad
      k.mesh(blob(0.15, 0.055, 0.1, 2.5, 12), '#b98a52', [0.9, top + 0.05, 0.14], [0, 0.4, 0]);
      for (let i = 0; i < 4; i++)
        k.mesh(blob(0.055, 0.035, 0.035, 2.1, 8), '#d9a860', [0.83 + i * 0.05, top + 0.105, 0.11 + (i % 2) * 0.05], [0, i, 0.2]);
      group(k, [0.12, top, 0.16], 0.3, () => {
        k.cyl(0.24, 0.21, 0.05, '#2b2d30', [0, 0.027, 0], [0, 0, 0], 40);
        k.cyl(0.222, 0.222, 0.012, '#d99a3a', [0, 0.05, 0], [0, 0, 0], 36);
        for (const q of [-1, 1]) k.mesh(new THREE.TorusGeometry(0.04, 0.009, 7, 16), '#2b2d30', [q * 0.265, 0.045, 0], [PI / 2, 0, 0]);
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4, far = 0.05 + 0.15 * Math.sqrt(i / 26);
          k.mesh(
            blob(0.022, 0.01, 0.013, 2.1, 6), ['#c9482e', '#6f9a4a', '#e8c25a', '#e07a4a'][i % 4],
            [Math.sin(a) * far, 0.06, Math.cos(a) * far], [0, a * 1.7, 0]
          );
        }
      });
      k.mesh(blob(0.15, 0.06, 0.15, 2.6, 14), '#e9e2d2', [-0.98, top + 0.055, 0.16]);
      for (let i = 0; i < 12; i++)
        k.mesh(
          blob(0.045, 0.022, 0.035, 2, 6), ['#6f9a4a', '#87ad55', '#c9482e'][i % 5 === 4 ? 2 : i % 2],
          [-0.98 + Math.sin(i * 2.4) * 0.085, top + 0.115, 0.16 + Math.cos(i * 2.4) * 0.085], [0.3 * Math.sin(i), i, 0.3]
        );
      bottle(k, '#2f4a35', [-0.66, top, -0.02], 0.3, '#efe6d2', 0.038);
      for (const x of [-0.38, 0.66]) {
        k.cyl(0.032, 0.036, 0.08, '#c9583f', [x, top + 0.04, 0.02], [0, 0, 0], 18);
        k.mesh(blob(0.01, 0.022, 0.01, 2, 5), k.emit('#ffd27a', 2.4), [x, top + 0.1, 0.02]).castShadow = false;
      }
      return { focus: 2.45, soft: 0.14, light: 1.06, edge: 0.42, glow: 0.6, flash: 3.5, tint: '#fff1e0' };
    }
  },

  /** The same night: cheesecake with one candle, and an arm that belongs to none of the three. */
  dinner2: {
    w: 640, h: 427, night: true, seed: 4, shoot(s) {
      const { k, player } = s, top = 0.76, back = -2.2;
      s.air('#ffd2a2', 0.55, '#ffc48a', 0.45);
      s.look([0.02, 1.17, 1.32], [0.06, 0.88, 0.1], 37, -0.03);
      s.flash(1.7, 1.6);
      s.bulb(0, [0.0, 0.98, 0.34], '#ffb35a', 0.55, 1.6);
      atOscars(s, back);
      wallLamp(s, 0.72, 1.62, back);
      table(s, 0, 0.12, 2.6, 1.1, top);

      const near = -0.85;
      s.person({ ...lookFor({ id: 'tunde' }, player), top: 'shirt', topColor: '#7f97b8', tie: null, extra: [] }, -0.42, near, 0.16, {
        mood: 'excited', sit: 0.46, arms: 'clap', act: 'laugh', eyes: [0, 0.95, 0.3]
      });
      s.person(
        lookFor({ id: 'thandi' }, player), 0.42, near, -0.18,
        { mood: 'excited', sit: 0.46, act: 'laugh', arms: { L: onTable(0.18), R: onTable(0.18, true) }, eyes: [0, 0.85, 0.3] }
      );

      // the piece of cake
      const cake = group(k, [0.04, top + 0.042, 0.36], 0.75, () => {
        plate(s, 0, 0, 0, 0, 0.125);
        const wedge = (r: number) => {
          const w = new THREE.Shape();
          w.moveTo(-0.085, 0);
          w.lineTo(0.075, 0.052 * r);
          w.quadraticCurveTo(0.092, 0, 0.075, -0.052 * r);
          w.closePath();
          return w;
        };
        const piece = (y: number, h: number, c: string, r = 1) => k.mesh(
          new THREE.ExtrudeGeometry(wedge(r), { depth: h, bevelEnabled: false }), c, [0, y, 0], [-PI / 2, 0, 0]
        );
        piece(0.02, 0.012, '#a9713c', 1.02);
        piece(0.032, 0.056, '#f6e6ba');
        piece(0.088, 0.006, '#e2b46a');
        k.box(0.007, 0.06, 0.1, '#a9713c', [0.081, 0.05, 0]);
        k.mesh(blob(0.024, 0.016, 0.022, 2.1, 9), '#c22f36', [-0.03, 0.1, 0.004]);
        candle(s, 0.028, 0.094, 0, '#6fb3c4', 0.075);
      });
      s.mark('cake', cake, 0.012);

      // the arm: white shirt, from the right. Whoever it is, they're not in the picture
      const l = lookFor({ id: 'oscar' }, player);
      const who = s.person({ ...l, extra: [], sleeves: 'long', topColor: '#f6f3ea' }, 0.71, 0.6, -PI / 2 - 0.3, {
        mood: 'warm', tilt: 0.34, eyes: null, hands: {
          R: {
            p: new THREE.Vector3(0.195, top + 0.012, 0.4), palm: true, f: new THREE.Vector3(-1, -0.02, -0.15).normalize(),
            n: new THREE.Vector3(0, 1, 0.1).normalize(), h: 'flat'
          }
        }
      });
      s.mark('sleeve', [[0.2, top, 0.42], [0.45, top + 0.24, 0.5], [0.45, top + 0.02, 0.5]], 0.012);
      who.head.visible = false;
      wine(s, -0.31, top, 0.2, 0.7, 1.05);
      wine(s, 0.36, top, -0.06, 0.5, 1.05);
      plate(s, -0.4, top, -0.24, 2, 0.13);
      plate(s, 0.42, top, -0.26, 2, 0.13);
      return { focus: 1.02, soft: 0.5, light: 1.04, edge: 0.45, glow: 0.75, flash: 1.5, tint: '#ffeeda' };
    }
  },

  /** And one of Thandi, who's laughing so hard that she isn't sharp. */
  dinner3: {
    w: 320, h: 213, night: true, seed: 4, shoot(s) {
      const { player } = s, back = -1.9;
      s.air('#ffd9ae', 0.55, '#ffc98f', 0.5);
      s.look([-0.32, 1.32, 1.2], [0.02, 1.2, -0.3], 33, 0.05);
      s.flash(2.1, 1.7);
      atOscars(s, back);
      wallLamp(s, 0.95, 1.6, back);
      hung(s, -0.35, 1.75, back, 0.5, 0.4, '#2a1f1a', '#6f8a86');
      s.person(lookFor({ id: 'thandi' }, player), 0.06, -0.35, -0.1, { mood: 'excited', sit: 0.46, act: 'laugh' });
      s.person(
        { ...lookFor({ id: 'tunde' }, player), top: 'shirt', topColor: '#7f97b8', tie: null, extra: [] }, -0.74, -0.5, 0.5,
        { mood: 'happy', sit: 0.46, eyes: [0.05, 1.3, -0.3] }
      );
      return {
        focus: 1.6, soft: 0.25, light: 1.06, edge: 0.4, glow: 0.5, flash: 1.9, tint: '#fff1e0', moved: [0.52, 0.42, 0.62, 0.03, 0.016]
      };
    }
  },

  /** What somebody saw through their curtains: a man with his hood up, in front of a house, with something in his hands. */
  sidewalk: {
    w: 640, h: 439, seed: 7, shoot(s) {
      const { k, player } = s;
      s.air('#bcc8d6', 0.95, '#d3dfec', 0.85);
      s.sky('#8397ac', '#b9c4cd', '#dcd8d0', 0.8);
      s.sun([-0.6, 1.0, 0.95], '#f6ecd8', 1.35, 9, [0.3, 0.5, -2], 5);
      s.look([-0.35, 2.7, 9.3], [0.28, 1.14, -0.6], 21.5);

      // street, sidewalk, a front yard with a driveway
      s.flat(26, 12, cloth('#5b5e62'), [0, -0.12, 7.0], [-PI / 2, 0, 0]);
      const slabs = s.paint(256, 64, (x, w, h) => {
        x.fillStyle = '#b3b0a5';
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(70,68,62,.7)';
        for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 2, h);
      });
      slabs.repeat.set(4, 1);
      s.flat(26, 1.7, s.matte(slabs), [0, 0.012, 0.1], [-PI / 2, 0, 0]);
      k.box(26, 0.14, 0.16, '#c5c1b4', [0, -0.05, 1.02]);
      s.lawn('#6a8a4a').position.set(0, 0, -15.75);
      k.box(2.7, 0.02, 7, '#a5a298', [-2.25, 0.004, -4.2]);

      // number 45, and its garage further back
      const front = -4.6, dx = 1.62;
      const boards = siding(s, '#8fa3a8', 28);
      k.box(8, 6, 0.2, boards, [3.15, 3, front - 0.1]);
      k.box(0.2, 6, 3, boards, [-0.84, 3, front - 1.6]);
      k.box(8.05, 0.4, 0.25, '#8d8a80', [3.15, 0.12, front - 0.08]);
      k.box(0.16, 6, 0.26, '#f4f0e6', [-0.82, 3, front - 0.06]);
      k.box(4.6, 3.1, 0.2, siding(s, '#9db0b4', 14), [-2.6, 1.55, -7.6]);
      k.box(2.7, 2.3, 0.1, '#eeebe2', [-2.3, 1.15, -7.48]);
      for (let i = 1; i < 4; i++) k.box(2.7, 0.03, 0.03, '#cbc7bb', [-2.3, i * 0.57, -7.42]);
      k.box(5.4, 0.2, 3.2, '#5b5450', [-2.4, 3.2, -8.8], [0.1, 0, 0]);
      tree(s, -5.6, -11, 2.6, '#5f7f52');
      k.box(1.9, 0.28, 1.2, '#b3aea2', [dx, 0.14, front + 0.6]);
      k.box(1.5, 0.14, 0.4, '#a9a498', [dx, 0.07, front + 1.35]);
      group(k, [0, 0.27, 0], 0, () => frontDoor(s, dx, front, '#8f3f36'));
      k.box(1.15, 0.02, 2.7, '#b3b0a5', [dx, 0.012, -2.1]);
      // the number, small, next to the door
      const num = s.paint(128, 72, (x, w, h) => {
        x.fillStyle = '#23282d';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#f6f2e6';
        x.font = '800 68px Atkinson, sans-serif';
        x.textAlign = 'center';
        x.fillText('4', w * 0.28, 60);
        x.fillText('5', w * 0.72, 60);
      });
      const plate45 = s.flat(0.46, 0.26, s.matte(num), [dx + 0.9, 1.86, front + 0.02]);
      s.mark('number', plate45, 0.014);
      k.mesh(blob(0.07, 0.09, 0.07, 2.2, 8), k.emit('#ffd9a0', 1.6), [dx - 0.8, 2.25, front + 0.1]).castShadow = false;
      s.bulb(0, [dx - 0.2, 2.3, front + 0.8], '#ffcf94', 2.2, 4);
      for (let i = 0; i < 5; i++)
        k.mesh(blob(0.36, 0.33, 0.3, 2.6, 10), i % 2 ? '#4f6f42' : '#5c7c4a', [-0.45 + i * 0.3, 0.3, front + 0.5]);

      // a white van, parked
      const van = group(k, [-1.66, 0, -3.55], -0.14, () => {
        const white = shiny('#f2f4f3', 0.45), dark = '#20262b', wide = 0.9;
        slab(k, q => {
          ([
            [-2.3, 0.42], [2.2, 0.42], [2.32, 0.95], [1.72, 1.15], [1.22, 1.95], [0.95, 2.1], [-2.28, 2.1]
          ] as [number, number][]).forEach(([a, b], i) => (i ? q.lineTo(a, b) : q.moveTo(a, b)));
          q.closePath();
        }, wide * 2, white, [wide, 0, 0], [0, -PI / 2, 0], 0.05);
        k.box(1.56, 0.82, 0.03, dark, [0, 1.585, 1.535], [-0.56, 0, 0], 1);
        for (const q of [-1, 1]) {
          k.box(0.28, 0.17, 0.04, '#fbf7e6', [q * 0.68, 0.86, 2.34], [-0.1, 0, 0], 1);
          k.box(0.03, 0.6, 0.7, dark, [q * (wide + 0.045), 1.55, 0.72]);
          k.box(0.16, 0.2, 0.1, dark, [q * (wide + 0.16), 1.42, 1.28], [0, 0, 0], 1);
          for (const z of [-1.45, 1.45]) {
            k.cyl(0.35, 0.35, 0.22, '#1d1f22', [q * (wide - 0.04), 0.35, z], [0, 0, PI / 2], 26);
            k.cyl(0.19, 0.19, 0.23, '#b9bfc2', [q * (wide - 0.04), 0.35, z], [0, 0, PI / 2], 20);
          }
        }
        k.box(1.78, 0.2, 0.12, '#4a5056', [0, 0.5, 2.28], [0, 0, 0], 1);
        k.box(0.9, 0.17, 0.04, '#4a5056', [0, 0.82, 2.34], [0, 0, 0], 1);
        k.box(0.42, 0.1, 0.03, '#f2efe2', [0, 0.6, 2.36]);
      });
      s.mark('van', van, 0.004);

      // him: on his way, looking up at the house, so all you get is the hood
      const look: Look = {
        ...lookFor({ id: 'tunde' }, player), top: 'hoodie', topColor: '#59677c', tie: undefined, extra: [], bottom: 'slim',
        bottomColor: '#4a4f5c', shoes: '#121214', shoe: 'boot', body: { shoulders: 0.2, foot: 1.3 }
      };
      const under: HandAt = {
        in: 'chest', palm: true, p: [0.2, 0.2, 0.36], f: [-0.4, 0.1, 0.9], n: [-0.55, 0.8, 0], e: [0.9, -0.9, -0.1], h: 'grip'
      };
      const him = s.person(look, 0.22, 0.1, PI / 2 - 0.3, {
        mood: 'thoughtful', eyes: [dx + 1.2, 2.5, front], arms: {
          L: under, R: { ...under, p: [-0.2, 0.2, 0.36], f: [0.4, 0.1, 0.9], n: [0.55, 0.8, 0], e: [-0.9, -0.9, -0.1] }, head: [-0.12, 0, 0]
        }
      });
      const up = hood(s, him, look.topColor);
      s.mark('hood', up, 0.01);
      for (const f of him.body.children.slice(4, 6)) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.068, 0.2, 18), cloth('#121214'));
        leg.position.set(0, 0.16, -0.012);
        leg.castShadow = true;
        f.add(leg);
      }
      s.mark('boots', him.body.children.slice(4, 6), 0.012);
      const dish = new THREE.Group(), old = k.g;
      k.g = dish;
      const blue = shiny('#2f6cb4', 0.3);
      k.box(0.4, 0.075, 0.27, blue, [0, 0.038, 0], [0, 0, 0], 1);
      k.box(0.09, 0.022, 0.13, blue, [0.235, 0.062, 0], [0, 0, 0], 1);
      // one of the handles has a chip in it
      k.box(0.09, 0.022, 0.08, blue, [-0.235, 0.062, 0.025], [0, 0, 0], 1);
      k.box(0.05, 0.02, 0.03, '#e9e4da', [-0.222, 0.062, -0.028], [0, 0.4, 0]);
      // foil, crumpled: every little piece of it is flat
      const foil = blob(0.205, 0.055, 0.14, 3.2, 11, q => {
        q.x += 0.007 * Math.sin(q.z * 190 + q.y * 70);
        q.y += 0.013 * Math.sin(q.x * 71 + q.z * 123) * Math.sin(q.z * 83 - q.x * 131);
      }).toNonIndexed();
      foil.computeVertexNormals();
      k.mesh(foil, new THREE.MeshStandardMaterial({ color: '#cfd6da', roughness: 0.28 }), [0, 0.078, 0]);
      k.g = old;
      dish.position.set(0, 0.19, 0.4);
      dish.rotation.set(0.16, 0, 0);
      him.torso.add(dish);
      s.mark('foil', dish, 0.014);

      // and at the edge, close to the lens, the curtain of whoever took this
      const sun = s.paint(384, 768, (x, w, h) => {
        x.fillStyle = '#efe4c4';
        x.fillRect(0, 0, w, h);
        for (let j = 0; j < 5; j++)
          for (let i = 0; i < 2; i++) {
            const cx = 100 + i * 185 + (j % 2) * 60, cy = 80 + j * 158, r = 66;
            x.strokeStyle = '#5d8a45';
            x.lineWidth = 9;
            x.beginPath();
            x.moveTo(cx, cy + 40);
            x.quadraticCurveTo(cx + 16, cy + 100, cx - 6, cy + 150);
            x.stroke();
            x.fillStyle = '#f0b428';
            for (let q = 0; q < 14; q++) {
              const a = (q / 14) * PI * 2;
              x.beginPath();
              x.ellipse(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72, r * 0.42, r * 0.17, a, 0, 7);
              x.fill();
            }
            x.fillStyle = '#6a4020';
            x.beginPath();
            x.arc(cx, cy, r * 0.44, 0, 7);
            x.fill();
          }
        for (let i = 0; i < 5; i++) {
          const g = x.createLinearGradient((i * w) / 5, 0, ((i + 1) * w) / 5, 0);
          g.addColorStop(0, 'rgba(70,50,20,.5)');
          g.addColorStop(0.4, 'rgba(255,255,240,.16)');
          g.addColorStop(1, 'rgba(70,50,20,.5)');
          x.fillStyle = g;
          x.fillRect((i * w) / 5, 0, w / 5, h);
        }
      });
      const hangs = s.flat(0.34, 0.68, s.matte(sun), [0, 0, 0]);
      s.hold(hangs, -0.4, 0.02, 1.12, [0, 0.1, 0.05]);
      hangs.castShadow = false;
      s.mark('curtain', hangs, 0);
      return { focus: 9.6, soft: 0.6, light: 1.05, edge: 0.3, glow: 0.3, tint: '#f2f5fb' };
    }
  },

  /** Oscar's first wedding. */
  toast1: {
    w: 480, h: 320, night: true, seed: 6, shoot(s) {
      const { k, player } = s, back = -4.2;
      s.air('#ffdcb4', 0.42, '#ffd2a0', 0.5);
      s.look([0.15, 1.36, 3.35], [0.02, 1.02, 0], 34.5, -0.03);
      s.flash(2.2, 3.4);
      s.side([-2, 2.6, -3], '#ffb46a', 1.2);
      s.flat(12, 12, k.wood('#7a5238'), [0, 0, 0], [-PI / 2, 0, 0]);
      k.box(12, 3.6, 0.1, '#6a5a6a', [0, 1.8, back - 0.05]);
      // cloth on the wall, and lamps on strings
      drape(s, 9, 3.6, 24, '#e9dcc8', [0, 1.8, back + 0.12], 0.07);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 15; i++)
        k.ball(
          0.026, 0.03, 0.026, k.emit('#ffd08a', 2.3),
          [-3.2 + i * 0.46, 2.42 + j * 0.05 - Math.sin((((i + j * 2) % 7) / 7) * PI) * 0.28, back + 0.8 + j * 0.9]
        ).castShadow = false;
      for (const x of [-2.5, 2.35]) {
        k.cyl(0.55, 0.62, 0.74, '#f1ead9', [x, 0.37, -2.6], [0, 0, 0], 26);
        for (let i = 0; i < 6; i++)
          k.ball(
            0.06, 0.055, 0.06, ['#f2ede2', '#e8b4b8', '#d98a92'][i % 3],
            [x + Math.sin(i * 1.05) * 0.09, 0.95 + (i % 2) * 0.05, -2.6 + Math.cos(i * 1.05) * 0.09]
          );
        k.cyl(0.05, 0.07, 0.18, '#dfe6e8', [x, 0.83, -2.6]);
      }

      const he = tux(youngOscar(player)), b = lookFor({ id: 'woman', as: 'Bettina', look: ['dress'] }, player);
      const she: Look = {
        ...b, topColor: '#fbf8f1', pattern: undefined, trimColor: '#fbf8f1', tuck: false, belt: undefined, earrings: 'pearls',
        accent: '#f4ecdf', bottom: 'tights', bottomColor: '#efe4d4', shoes: '#f4efe4', shoe: 'flat'
      };
      const gap = 0.31, join = new THREE.Vector3(-0.02, 1.13, 0.47);
      const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
      const one = s.person(he, gap, -0.02, -1.12, {
        mood: 'happy', eyes: [-gap, 1.45, 0.02], hands: {
          L: {
            p: join.clone().add(new THREE.Vector3(0.028, -0.012, 0.0)), palm: true, f: V(-0.45, 0.85, 0.25), n: V(-0.85, -0.45, 0),
            h: 'grip'
          },
          R: { p: new THREE.Vector3(-gap - 0.03, 1.0, -0.2), palm: true, f: V(-1, 0.2, 0.3), n: V(0, 0, 1), h: 'flat' }
        }
      });
      bowTie(s, one);
      const two = s.person(she, -gap, 0.02, 1.05, {
        mood: 'excited', eyes: [0.1, 1.42, 3.2], hands: {
          R: {
            p: join.clone().add(new THREE.Vector3(-0.028, 0.012, 0.0)), palm: true, f: V(0.45, 0.85, 0.25), n: V(0.85, -0.45, 0), h: 'grip'
          },
          L: { p: new THREE.Vector3(gap - 0.02, 1.27, -0.17), palm: true, f: V(1, 0.1, 0.2), n: V(0, -1, 0.15), h: 'cup' }
        }
      });
      gown(s, two, '#fbf8f1');
      return { focus: 3.4, soft: 0.42, light: 1.02, edge: 0.45, glow: 0.8, flash: 3.7, fade: 0.05, tint: '#fff2e2' };
    }
  },

  /** The restaurant, closed. Whoever took it had a thumb in the way. */
  toast2: {
    w: 480, h: 320, seed: 6, shoot(s) {
      const { k, player } = s, z = -0.2;
      s.air('#c4d2de', 0.85, '#dfeaf4', 0.9);
      s.sun([-0.7, 1.15, 0.9], '#fff0d6', 2.7, 5, [0, 1.2, 0], 2);
      s.look([0.52, 1.58, 3.7], [0.08, 1.42, 0], 40, 0.03);
      const red = '#8f382e', gold = '#c9a24a';
      s.flat(12, 5, cloth('#a9a59a'), [0, 0, 2.2], [-PI / 2, 0, 0]);
      for (const x of [-2.1, -0.6, 0.9, 2.4]) k.box(0.02, 0.004, 4.6, '#7f7b72', [x, 0.002, 2.2]);
      k.box(9, 4.2, 0.2, new THREE.MeshStandardMaterial({ map: wall(bricks('#a5604a'), 7, 3.2), roughness: 0.95 }), [0, 2.1, z - 0.1]);
      // the door, dark red, with a pane in it
      const dx = 0.1;
      k.box(1.26, 2.5, 0.1, shade(red, 0.8), [dx, 1.25, z + 0.03]);
      k.box(1.0, 2.26, 0.06, red, [dx, 1.14, z + 0.09], [0, 0, 0], 1);
      k.box(0.68, 1.36, 0.02, '#221d1c', [dx, 1.44, z + 0.122]);
      k.box(0.72, 0.44, 0.02, shade(red, 0.86), [dx, 0.42, z + 0.124], [0, 0, 0], 1);
      k.box(0.03, 0.4, 0.05, gold, [dx + 0.41, 1.12, z + 0.15], [0, 0, 0], 1);
      s.glass(0.68, 1.36, [dx, 1.44, z + 0.135], '#cfe2ee', 0.16);
      k.box(1.5, 0.12, 0.5, '#8d897e', [dx, 0.06, z + 0.28]);
      // the sign, on a string
      const sign = s.paint(420, 220, (x, w, h) => {
        x.fillStyle = '#fbf6ea';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#c0302a';
        x.lineWidth = 13;
        x.strokeRect(15, 15, w - 30, h - 30);
        x.fillStyle = '#c0302a';
        x.font = '900 86px Anybody, "Arial Narrow", sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('CLOSED', w / 2, h / 2 + 5, w - 62);
      });
      k.box(0.56, 0.3, 0.014, '#e9e1cf', [dx - 0.01, 1.5, z + 0.155], [0, 0, -0.045]);
      s.flat(0.55, 0.29, s.matte(sign), [dx - 0.01, 1.5, z + 0.164], [0, 0, -0.045]);
      for (const q of [-1, 1]) rod(k, [dx + q * 0.2, 1.65, z + 0.155], [dx, 1.86, z + 0.14], 0.004, '#6a5a44');
      // a window with half a curtain, an awning, a tree in a pot, a lamp
      const wx = -1.62;
      k.box(1.75, 1.6, 0.1, shade(red, 0.8), [wx, 1.6, z + 0.03]);
      k.box(1.56, 1.42, 0.02, '#2b2522', [wx, 1.6, z + 0.085]);
      drape(s, 1.54, 0.68, 13, '#efe6d2', [wx, 1.24, z + 0.108], 0.014);
      k.box(1.56, 0.025, 0.03, gold, [wx, 1.58, z + 0.11]);
      s.glass(1.56, 1.42, [wx, 1.6, z + 0.125], '#cfe2ee', 0.18);
      for (let i = 0; i < 13; i++) {
        const x = -2.62 + i * 0.3;
        k.box(0.3, 0.02, 0.92, i % 2 ? '#f1e8d4' : '#b23a30', [x, 2.86, z + 0.44], [0.46, 0, 0]);
        k.box(0.3, 0.2, 0.03, i % 2 ? '#f1e8d4' : '#b23a30', [x, 2.6, z + 0.855], [0, 0, 0], 1);
      }
      k.mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.4, 18), '#b0694a', [1.32, 0.2, z + 0.5]);
      k.cyl(0.02, 0.025, 0.6, '#6a4a34', [1.32, 0.65, z + 0.5]);
      for (let i = 0; i < 5; i++)
        k.mesh(
          blob(0.22, 0.2, 0.22, 2.1, 9), i % 2 ? '#4f7a42' : '#5f8a4c',
          [1.32 + Math.sin(i * 1.3) * 0.1, 1.05 + (i % 3) * 0.13, z + 0.5 + Math.cos(i * 1.3) * 0.1]
        );
      const menu = s.paint(100, 140, (x, w, h) => {
        x.fillStyle = '#fbf6ea';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#6a6258';
        for (let i = 0; i < 9; i++) x.fillRect(16, 26 + i * 12, 40 + ((i * 23) % 28), 3);
      });
      k.box(0.34, 0.46, 0.04, '#3a2a22', [1.18, 1.62, z + 0.02]);
      s.flat(0.27, 0.38, s.matte(menu), [1.18, 1.62, z + 0.045]);
      // the thumb
      const skin = lookFor({ id: 'woman', as: 'Pilar' }, player).skin;
      const thumb = new THREE.Group(), old = k.g;
      k.g = thumb;
      k.mesh(blob(0.0125, 0.02, 0.01, 2.3, 12), skin, [0, 0.012, 0]);
      k.mesh(blob(0.0122, 0.03, 0.01, 2.6, 12), skin, [0, -0.018, 0]);
      k.mesh(blob(0.0082, 0.0105, 0.002, 2.8, 8), '#f0c4a8', [0, 0.0175, 0.0094], [-0.2, 0, 0]);
      k.g = old;
      k.g.add(thumb);
      thumb.traverse(o => (o.castShadow = false));
      s.hold(thumb, 0.077, -0.049, 0.16, [0, 0, 0.95]);
      return { focus: 3.8, soft: 0.36, light: 1.02, edge: 0.28, glow: 0.2 };
    }
  },

  /** Oscar and his mother, a long time ago, in her kitchen. */
  toast3: {
    w: 480, h: 320, seed: 9, shoot(s) {
      const { k, player } = s, back = -1.35;
      s.air('#ffe8cc', 0.75, '#fff2de', 0.6);
      s.sun([-0.9, 0.95, 1.2], '#ffe6bd', 2.0, 3.2, [0, 1, -0.4], 3);
      s.look([0.22, 1.42, 1.95], [0.02, 1.2, -0.3], 36, 0.02);
      k.box(6, 3, 0.1, '#e2cf9c', [0, 1.5, back - 0.05]);
      const tiles = new THREE.MeshStandardMaterial({ map: wall(k.tiles('#f3ead4', '#5f8f94', 8), 4.4, 0.75), roughness: 0.35 });
      k.box(6, 0.62, 0.02, tiles, [0, 1.2, back + 0.012]);
      counter(k, -2.6, 2.6, back, '#7f9f8c', '#a5734a', { gaps: [[0.25, 1.05]] });
      stove(k, 0.65, back, false, 0.78);
      // pots on the stove, pans on the wall, garlic, a window with the morning in it
      k.cyl(0.13, 0.13, 0.2, '#b9402f', [0.48, 1.01, back + 0.26], [0, 0, 0], 26);
      k.cyl(0.135, 0.135, 0.015, '#a5352a', [0.48, 1.115, back + 0.26], [0, 0, 0], 26);
      k.cyl(0.1, 0.1, 0.11, '#c9ced0', [0.84, 0.965, back + 0.22], [0, 0, 0], 24);
      k.box(1.5, 0.03, 0.04, '#6a4630', [0.72, 1.98, back + 0.04]);
      for (const [x, r, c] of [
        [0.2, 0.12, '#b5713c'], [0.55, 0.15, '#8f959a'], [0.94, 0.11, '#b5713c'], [1.24, 0.13, '#5a5e64']
      ] as [number, number, string][]) {
        k.box(0.022, 0.2, 0.014, shade(c, 0.8), [x, 1.88, back + 0.06]);
        k.cyl(r, r * 0.9, 0.045, c, [x, 1.78 - r, back + 0.065], [PI / 2, 0, 0], 26);
      }
      k.box(0.95, 1.0, 0.06, '#fbf5e6', [-0.95, 1.78, back + 0.02]);
      const morning = s.paint(64, 64, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#cfe8f6');
        g.addColorStop(0.65, '#fdf6dc');
        g.addColorStop(1, '#a9c282');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      });
      s.flat(0.8, 0.86, new THREE.MeshBasicMaterial({ map: morning, color: '#ffffff' }), [-0.95, 1.78, back + 0.055]);
      k.box(0.03, 0.86, 0.03, '#fbf5e6', [-0.95, 1.78, back + 0.065]);
      k.box(0.8, 0.03, 0.03, '#fbf5e6', [-0.95, 1.78, back + 0.065]);
      for (let i = 0; i < 4; i++)
        k.mesh(blob(0.05, 0.04, 0.05, 2.1, 7), ['#d9534a', '#d9534a', '#e2a63a', '#7fa34a'][i], [-0.75 + i * 0.09, 0.94, back + 0.36]);

      const he = youngOscar(player);
      const mama: Look = {
        ...lookFor({ id: 'woman', as: 'Oscar\u2019s mother', look: ['old'] }, player), skin: he.skin, hair: '#b9b4ab', style: 'bun',
        age: 'old', fem: 1, h: 0.9, face: 'round', nose: 'ball', eyes: 'round', brows: 'soft', mouth: 'wide', glasses: undefined,
        beard: 0, top: 'blouse', topColor: '#a8566a', pattern: 'dots:#f3e6dc', bottom: 'skirt', extra: ['apron'], trimColor: '#f1e8d6',
        body: { hips: 0.18, belly: 0.6, bust: 1, stoop: 0.3 }
      };
      s.person({ ...he, topColor: '#e9e2d0' }, -0.2, -0.5, 0.2, {
        mood: 'excited', eyes: [0.75, 1.3, 1.2], hands: { L: {
          p: new THREE.Vector3(0.6, 1.02, -0.32), palm: true, f: new THREE.Vector3(0.45, -0.5, 0.75).normalize(),
          n: new THREE.Vector3(-0.8, -0.3, 0.2).normalize(), h: 'cup'
        } }, arms: {
          R: { in: 'chest', p: [-0.14, 0.17, 0.27], f: [0.75, 0.2, 0.3], n: [0.1, 0, -1], e: [-1, -0.7, 0], h: 'cup' },
          lean: [-0.05, 0, -0.06], head: [-0.06, 0, -0.08]
        }
      });
      const m = s.person(mama, 0.34, -0.3, -0.2, {
        mood: 'excited', arms: {
          L: { in: 'chest', p: [0.2, 0.36, 0.33], f: [-0.1, 0.9, 0.35], n: [-0.9, 0, 0.3], e: [0.8, -1, 0], h: 'grip' },
          R: { in: 'chest', p: [-0.08, 0.33, 0.25], f: [0.6, 0.7, 0.1], n: [0, 0, -1], e: [-1, -0.9, 0], h: 'flat' }, lean: [0.08, 0, 0.05],
          head: [-0.05, 0, 0.12]
        }
      });
      const spoon = new THREE.Group(), old = k.g;
      k.g = spoon;
      k.cyl(0.0085, 0.0075, 0.3, '#b98a52', [0, 0.1, 0], [0, 0, 0], 9);
      k.mesh(blob(0.03, 0.045, 0.011, 2.2, 9), '#b98a52', [0, 0.27, 0]);
      k.g = old;
      spoon.position.set(0, -0.075, 0.03);
      spoon.rotation.set(0, 0, PI / 2);
      m.hand('L').add(spoon);
      return { focus: 2.4, soft: 0.3, light: 1.04, edge: 0.4, glow: 0.4, fade: 0.07, tint: '#ffeed2' };
    }
  },

  /** The turkey from that Thanksgiving, where it landed. */
  toast4: {
    w: 480, h: 320, seed: 2, shoot(s) {
      const { k } = s;
      s.air('#c9cfd6', 0.72, '#e6e2d6', 0.7);
      s.sky('#8fa9c0', '#cdd3d2', '#f0dcb8', 0.6);
      s.sun([-0.95, 0.75, 0.75], '#ffdba4', 2.9, 6, [0, 0.4, -1.2], 2);
      s.look([0.16, 0.6, 1.75], [0.06, 0.3, -0.4], 38, -0.02);
      s.lawn('#7f9348');
      const front = -4.4;
      k.box(9, 5, 0.2, siding(s, '#d9d2c0', 24), [0, 2.5, front - 0.1]);
      const dx = 0.62;
      k.box(1.9, 0.18, 1.1, '#a9a498', [dx, 0.09, front + 0.55]);
      k.box(1.5, 0.09, 0.5, '#b5b0a4', [dx, 0.045, front + 1.35]);
      group(k, [0, 0.18, 0], 0, () => frontDoor(s, dx, front, '#b0432f', '#fbf6ea', 1.25));
      k.box(1.05, 0.02, 3.2, '#b3aea2', [dx, 0.008, front + 3.1], [0, 0.08, 0]);
      houseWindow(s, -1.75, 1.75, front, 1.5, 1.3, false);
      for (let i = 0; i < 4; i++) k.mesh(blob(0.4, 0.34, 0.32, 2.6, 10), i % 2 ? '#5f6f3c' : '#6a7a44', [-3.0 + i * 0.6, 0.3, front + 0.5]);
      turkey(s, [-0.14, 0.17, 0.06], [1.05, 0.5, 0.28], 1.75);
      // where it came down, and what came with it
      group(k, [0.74, 0.115, -0.42], 0, () => {
        k.mesh(blob(0.31, 0.02, 0.22, 2.4, 20), '#a9b7bd', [0, 0, 0]);
        k.mesh(blob(0.25, 0.02, 0.165, 2.4, 18), '#8a9aa2', [0, 0.004, 0]);
        k.mesh(new THREE.TorusGeometry(0.27, 0.006, 6, 40), '#4f6f8c', [0, 0.014, 0], [PI / 2, 0, 0], [1, 0.71, 1]);
      }).rotation.set(0.42, 0.3, 0.12);
      for (const [i, [x, z]] of [
        [0.3, 0.2], [0.42, 0.02], [0.24, -0.18], [0.55, 0.24], [0.62, 0.05], [0.36, -0.34], [0.2, 0.36], [-0.42, 0.34], [-0.5, 0.1],
        [0.8, 0.2]
      ].entries())
        k.mesh(blob(0.034, 0.022, 0.026, 2.1, 7), i % 3 ? '#d6b06c' : '#b5562f', [x, 0.03, z], [0, i * 1.3, 0.1]);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4, far = 0.5 + (i % 7) * 0.3;
        k.mesh(
          blob(0.045, 0.004, 0.03, 2, 5), ['#c9712f', '#a8452a', '#d9a03a'][i % 3],
          [Math.sin(a) * far * 1.2, 0.03 + (i % 3) * 0.008, -0.35 + Math.cos(a) * far], [0.3 * Math.sin(i), a, 0.25 * Math.cos(i * 3)]
        );
      }
      return { focus: 1.75, soft: 0.42, light: 1.02, edge: 0.34, glow: 0.25, fade: 0.03 };
    }
  },

  /** Your birthday, a few years ago. You're about to blow out the candles, and Oscar's already crying. */
  toast5: {
    w: 480, h: 320, night: true, seed: 6, shoot(s) {
      const { k, player } = s, top = 0.76, back = -2.1;
      s.air('#ffd4a6', 0.5, '#ffc98f', 0.5);
      s.look([0.04, 1.42, 1.95], [0.1, 1.13, -0.2], 38, 0.02);
      s.flash(1.9, 2.4);
      s.bulb(0, [-0.16, 1.2, 0.34], '#ffb868', 0.5, 2.2);
      atOscars(s, back);
      hung(s, 0.3, 1.9, back, 0.5, 0.4, '#2a1f1a', '#c9a24a');
      table(s, 0, 0.16, 2.6, 0.95, top);
      for (const [x, y, z, c] of [
        [-1.12, 1.82, -1.2, '#d9534a'], [-0.86, 2.04, -1.35, '#f0c04c'], [1.28, 1.95, -1.3, '#4f97b5']
      ] as [number, number, number, string][]) {
        k.mesh(blob(0.15, 0.185, 0.15, 2.05, 14), shiny(c, 0.25), [x, y, z]);
        rod(k, [x, y - 0.18, z], [x * 0.95, 0.9, z], 0.002, '#e9e4d8', 5);
      }
      const near = -0.55;
      s.person(
        lookFor({ id: 'avatar' }, player), -0.24, near, 0.12,
        { mood: 'happy', sit: 0.46, arms: { L: onTable(0.16), R: onTable(0.16, true) }, eyes: [0.42, 1.35, -0.35] }
      );
      const wipe: HandAt = {
        in: 'face', p: [-0.066, -0.028, 0.012], palm: true, f: [0.4, 0.88, -0.05], n: [0.1, -0.1, -1], e: [-0.7, -1, 0.3], h: 'cup'
      };
      s.person({ ...lookFor({ id: 'oscar' }, player), extra: [] }, 0.5, near + 0.06, -0.26, {
        mood: 'joytears', sit: 0.46, arms: {
          R: wipe, L: { in: 'chest', p: [0.18, 0.2, 0.33], f: [-0.5, 0.1, 0.8], n: [0, -1, 0], e: [0.9, -0.7, 0], h: 'flat' },
          lean: [0.06, 0, 0.05], head: [0.02, 0, 0.12]
        }
      });
      group(k, [-0.16, top, 0.12], 0, () => {
        k.cyl(0.21, 0.13, 0.02, '#e6eef0', [0, 0.01, 0], [0, 0, 0], 34);
        k.cyl(0.165, 0.165, 0.12, '#f7eee4', [0, 0.08, 0], [0, 0, 0], 36);
        k.mesh(blob(0.17, 0.02, 0.17, 2.3, 16), '#8a4a34', [0, 0.14, 0]);
        for (let i = 0; i < 14; i++)
          k.mesh(
            blob(0.022, 0.02 + (i % 4) * 0.008, 0.014, 2.3, 6), '#8a4a34',
            [Math.sin(i * 0.449) * 0.163, 0.128 - (i % 4) * 0.007, Math.cos(i * 0.449) * 0.163], [0, i * 0.449, 0]
          );
        for (let i = 0; i < 9; i++)
          candle(s, Math.sin(i * 0.698) * 0.11, 0.15, Math.cos(i * 0.698) * 0.11, ['#6fb3c4', '#e2b13a', '#e88a9a'][i % 3], 0.075);
      });
      plate(s, 0.45, top, 0.2, 0, 0.11);
      plate(s, -0.72, top, 0.1, 0, 0.11);
      return { focus: 2.2, soft: 0.3, light: 1.05, edge: 0.45, glow: 0.8, flash: 2.6, fade: 0.03, tint: '#ffefdc' };
    }
  },

  /** Your dad, thirty years younger, the size of a wallet. */
  dad: {
    w: 270, h: 400, seed: 3, shoot(s) {
      const { k, player } = s;
      s.air('#c9dcea', 0.72, '#dff0fb', 0.7);
      s.sky('#4f96c8', '#a9d2e6', '#eaf0e2', 0.7);
      s.sun([-0.85, 0.95, 1.1], '#fff0d2', 2.6, 3.4, [0, 1.3, -0.3], 2);
      s.look([0.08, 1.6, 2.0], [0.02, 1.33, 0], 29);
      s.lawn('#73944c');
      // the lake, the other side of it, and a truck he was proud of
      s.flat(40, 9, shiny('#6fa6c4', 0.2), [0, 0.02, -13], [-PI / 2, 0, 0]);
      for (let i = 0; i < 9; i++)
        k.mesh(blob(1.7, 0.75 + (i % 3) * 0.25, 0.8, 2.2, 10), i % 2 ? '#4f7a48' : '#5f8a52', [-6 + i * 1.5, 0.55, -18.5]);
      tree(s, -1.5, -3.4, 1.5, '#5a8a46');
      const l = lookFor({ id: 'dad' }, player), dark = before(player, lookFor({ id: 'avatar' }, player).hair);
      s.person({
        ...l, age: 'adult', style: 'swept', volume: 0.9, hair: dark, body: { ...l.body, belly: 0.12, stoop: 0 }, top: 'shirt',
        topColor: '#a8493c', pattern: 'plaid:#2f3c52,#e2d2b0'
      }, 0, 0, -0.14, {
        mood: 'warm', arms: { L: {
          in: 'chest', p: [0.226, 0.075, -0.012], f: [-0.62, -0.42, 0.66], n: [-0.78, 0.1, -0.62], e: [1, 0.1, -0.5], h: 'cup'
        } }
      });
      return { focus: 2.0, soft: 0.3, light: 1.08, edge: 0.36, glow: 0.2, fade: 0.06, tint: '#ffefd6' };
    }
  }
};

export const PHOTOS = Object.keys(TAKES);
const album = new Map<string, Photo>();

/** One photo. The player's in some of them, so everybody gets their own. */
export function photo(name: string, player: Player): Photo {
  const take = TAKES[name];
  if (!take) return { src: '', at: {} };
  const id = JSON.stringify([
    name, player.skin, player.hair, player.style, player.fem, player.pron, player.plook, player.pskin, player.beard, player.glasses
  ]);
  let p = album.get(id);
  if (!p) {
    const s = new Studio(take.w, take.h, player, !!take.night, take.seed ?? 3);
    album.set(id, (p = s.take(take.shoot(s))));
  }
  return p;
}
