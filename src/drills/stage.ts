/**
 * The place a drill happens in: your brain as points of light, far back in the dark, with the area this drill belongs
 * to glowing, and up front a cloud of points that gathers into whatever you're working on.
 *
 * One rule: nothing moves while somebody has to read or react. The picture only runs while something changes (a
 * question arrives, an answer lands, a new level). The rest of the time the renderer is paused and the last picture
 * simply stays there.
 */
import * as THREE from 'three';
import { clamp, clock, ease, lerp, rng } from '../core/dom';
import { Region, REGIONS } from '../data/regions';
import { calm } from '../ui/shell';
import type { BrainView } from '../three/brain';
import { engine, View } from '../three/engine';
import { cyc } from '../three/looks';
import { Spots, spotsOf } from './spots';

/** How many points can gather into a question. */
const N = 7000;
/** How fast the brain fades in at the start of a drill. With 6 it's done in nine tenths of a second. */
const SETTLE = 6;

/**
 * How the brain stands for each area: turned, tipped, how far away, and where in the window the area ends up (parts of
 * the width and height).
 * The front of the brain is on the left, so areas at the front glow left of the question and areas at the back glow
 * right of it.
 */
const POSE: Record<string, [number, number, number, number, number]> = {
  prefrontal: [-1.2, 0.16, 5.4, 0.13, 0.4],
  orbital: [-1.05, -0.12, 5.2, 0.13, 0.52],
  cingulate: [-1.5, 0.1, 5.2, 0.15, 0.42],
  broca: [-1.35, 0.02, 5.0, 0.14, 0.46],
  amygdala: [-1.35, 0.02, 4.8, 0.15, 0.5],
  insula: [-1.45, 0.02, 4.8, 0.14, 0.46],
  striatum: [-1.4, 0.1, 4.8, 0.15, 0.44],
  motor: [-1.45, 0.3, 5.4, 0.14, 0.34],
  tpj: [-1.75, 0.12, 5.2, 0.86, 0.42],
  faces: [-1.7, -0.16, 5.2, 0.86, 0.5],
  auditory: [-1.6, 0.02, 5.0, 0.86, 0.46],
  hippocampus: [-1.6, 0.0, 4.8, 0.86, 0.5],
  parietal: [-1.95, 0.42, 5.4, 0.86, 0.36],
  occipital: [-2.05, 0.06, 5.2, 0.86, 0.46],
  precuneus: [-1.7, 0.16, 5.2, 0.86, 0.4],
  cerebellum: [-2.0, -0.06, 5.2, 0.86, 0.56],
  brainstem: [-1.6, -0.08, 5.0, 0.86, 0.6],
};

const SOFT_DOT = 'float d = length(gl_PointCoord - .5); if (d > .5) discard; ';

export class Stage implements View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  still = true;
  ao = 0;
  /** What the points and the glow are colored with. */
  private tint: THREE.Color;
  private lite: THREE.Color;
  private root = new THREE.Group();
  /** The middle of the area, on the side of the brain that faces us. */ private heart = new THREE.Vector3();
  private sky = cyc('#04070b', '#081018', '#0d1a24', 40);
  private uBrain = {
    uPx: { value: 1 },
    uGlow: { value: 0.6 },
    uRest: { value: 1 },
    uIn: { value: 0 },
    uTime: { value: 0 },
  };
  private uArea = { uCol: { value: new THREE.Color() }, uK: { value: 0.5 } };
  private uShape = { uCol: { value: new THREE.Color('#5f93b0') }, uK: { value: 0.3 } };
  private uVeil = {
    uDark: { value: 0.86 },
    /** Half the width of the part people read in, from 0 to 1. */ uWide: { value: 0.55 },
    uAspect: { value: 1.6 },
    uTint: { value: new THREE.Color() },
    uHalo: { value: 0.3 },
    uAt: { value: new THREE.Vector2(0, 0.05) },
  };
  private uPts = {
    uT: { value: 0 },
    uFade: { value: 0 },
    uPx: { value: 1 },
    uSwirl: { value: 1 },
    uHalf: { value: new THREE.Vector2(1, 1) },
    uDrop: { value: 0 },
  };
  private pts!: THREE.Points;
  private from = new Float32Array(N * 3);
  private to = new Float32Array(N * 3);
  private colA = new Float32Array(N * 3);
  private colB = new Float32Array(N * 3);
  private size = new Float32Array(N);
  private r = rng(31);
  /** Glow: 0 is asleep, 1 is as bright as it gets. It follows how the player is doing. */
  private glow = 0.34;
  private goal = 0.34;
  private flash = 0;
  private move: { t: number; d: number; step: (k: number) => void; done: () => void } | null = null;
  private runUntil = 0;
  private frozen = false;
  private started = 0;
  /** The outlines of the area. They share their points with the brain itself. */
  private shells: THREE.BufferGeometry[] = [];
  private last = 0;
  private veil: THREE.Mesh | null = null;
  private onResize: () => void;
  private home: [number, number] = [0.5, 0.45];

  constructor(
    private brain: BrainView,
    public region: Region,
  ) {
    this.tint = new THREE.Color(brain.mono ? '#7fc4e6' : region.paint);
    this.lite = new THREE.Color(brain.mono ? '#bfe9ff' : region.lite);
    this.scene.add(this.sky.mesh, this.root, this.camera);
    this.sky.u.uTop.value.set('#05090e');
    this.sky.u.uMid.value.set('#060b11');
    this.sky.u.uLow.value.set('#08111a');
    this.buildBrain();
    this.buildVeil();
    this.buildPoints();
    this.onResize = () => {
      this.wake(120);
    };
    addEventListener('resize', this.onResize);
  }

  // ---------- what's there ----------
  /**
   * The brain as points. The drill's own area is dense and bright, and has a glass surface. The rest is only a hint of
   * a shape.
   */
  private buildBrain() {
    let near = 0;
    const own = REGIONS.findIndex(r => r.id === this.region.id),
      P: number[] = [],
      K: number[] = [],
      M: number[] = [],
      S: number[] = [],
      NN: number[] = [];
    const c = new THREE.Color();
    for (const part of this.brain.parts) {
      const g = part.pick.geometry,
        p = g.getAttribute('position'),
        n = g.getAttribute('normal'),
        count = p.count;
      const every = Math.max(1, Math.floor(count / 5200));
      for (let i = 0; i < count; i++) {
        const mine = part.lab[i] === own;
        if (!mine && i % every) continue;
        if (mine && every > 2 && i % Math.ceil(every / 3)) continue;
        if (mine && p.getX(i) > 0) {
          this.heart.add(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
          near++;
        }
        P.push(p.getX(i), p.getY(i), p.getZ(i));
        NN.push(n.getX(i), n.getY(i), n.getZ(i));
        if (mine) c.copy(this.lite);
        else
          c.set(REGIONS[part.lab[i]]?.paint || '#5d7482').lerp(new THREE.Color('#6f8ea0'), this.brain.mono ? 1 : 0.55);
        K.push(c.r, c.g, c.b);
        M.push(mine ? 1 : 0);
        S.push(this.r());
      }
      // the whole brain as a faint outline, and the area itself as bright glass
      if (['lh', 'rh', 'cerebellum', 'brainstem'].includes(part.name)) {
        const o = new THREE.Mesh(g, this.glass(this.uShape));
        o.renderOrder = 0;
        this.root.add(o);
      }
      const ix = g.index!.array,
        keep: number[] = [];
      for (let i = 0; i < ix.length; i += 3)
        if (part.lab[ix[i]] === own && part.lab[ix[i + 1]] === own && part.lab[ix[i + 2]] === own)
          keep.push(ix[i], ix[i + 1], ix[i + 2]);
      if (keep.length > 30) {
        const b = new THREE.BufferGeometry();
        b.setAttribute('position', p);
        b.setAttribute('normal', n);
        b.setIndex(keep);
        this.shells.push(b);
        this.uArea.uCol.value.copy(this.lite);
        const m = new THREE.Mesh(b, this.glass(this.uArea));
        m.renderOrder = 2;
        this.root.add(m);
      }
    }
    if (near) this.heart.divideScalar(near);
    const g = new THREE.BufferGeometry();
    const put = (n: string, a: number[], k: number) =>
      g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
    put('position', P, 3);
    put('normal', NN, 3);
    put('aCol', K, 3);
    put('aMine', M, 1);
    put('aS', S, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.uBrain,
      vertexShader: `
        attribute vec3 aCol; attribute float aMine, aS; uniform float uPx, uGlow, uRest, uIn, uTime;
        varying vec3 vC; varying float vA;
        void main(){
          vec3 p = position + normal * (.01 + (1. - uIn) * (.5 + 1.6 * fract(aS * 7.)));
          vec4 m = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * m;
          float face = smoothstep(-.35, .55, dot(normalize(normalMatrix * normal), normalize(-m.xyz)));
          float tw = .55 + .45 * fract(aS * 31.);
          vA = uIn * mix(uRest * .62 * tw * (.12 + .88 * face), (.3 + .9 * uGlow) * tw * (.35 + .65 * face), aMine);
          vC = aCol * mix(1., 1. + 1.1 * uGlow, aMine);
          gl_PointSize = uPx * mix(1.6 + 1.3 * fract(aS * 5.), 1.9 + 1.7 * fract(aS * 5.), aMine) * (6. / -m.z);
        }
      `,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main(){
          ${SOFT_DOT}
          gl_FragColor = vec4(vC, vA * smoothstep(.5, .16, d));
        }
      `,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 1;
    this.root.add(pts);
  }
  private glass(uniforms: Record<string, THREE.IUniform>) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `
        varying vec3 vN, vV;
        void main(){
          vec4 m = modelViewMatrix * vec4(position + normal * .015, 1.);
          vN = normalMatrix * normal;
          vV = -m.xyz;
          gl_Position = projectionMatrix * m;
        }
      `,
      fragmentShader: `
        varying vec3 vN, vV; uniform vec3 uCol; uniform float uK;
        void main(){
          float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.9);
          gl_FragColor = vec4(uCol, (.05 + .5 * f) * uK);
        }
      `,
    });
  }
  /** Dark in the middle, where people read, and open toward the edges, with a soft glow from the area. */
  private buildVeil() {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      depthTest: false,
      uniforms: this.uVeil,
      vertexShader: `
        varying vec2 vQ;
        void main(){
          vQ = position.xy;
          gl_Position = vec4(position.xy, 0., 1.);
        }
      `,
      fragmentShader: `
        varying vec2 vQ; uniform float uDark, uAspect, uHalo, uWide; uniform vec3 uTint; uniform vec2 uAt;
        float h(vec2 p){
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }
        void main(){
          vec2 q = vQ * vec2(uAspect, 1.);
          float side = smoothstep(uWide * .8, uWide * 1.25 + .1, abs(vQ.x));
          float a = uDark * mix(1., .12, side);
          vec2 e = q - uAt * vec2(uAspect, 1.);
          float g = exp(-dot(e, e) * 1.5) * uHalo;
          vec3 c = vec3(.0085, .0135, .0195) * a + uTint * g * .075 + (h(gl_FragCoord.xy) - .5) * .004;
          gl_FragColor = vec4(max(c, 0.), a);
        }
      `,
    });
    const q = (this.veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
    q.frustumCulled = false;
    q.renderOrder = 10;
    this.uVeil.uTint.value.copy(this.tint);
    this.scene.add(q);
  }
  private buildPoints() {
    const g = new THREE.BufferGeometry();
    const dyn = (n: string, a: Float32Array, k: number) => {
      const b = new THREE.BufferAttribute(a, k);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, b);
    };
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) seed[i] = this.r();
    dyn('position', this.to, 3);
    dyn('aFrom', this.from, 3);
    dyn('aA', this.colA, 3);
    dyn('aB', this.colB, 3);
    dyn('aSize', this.size, 1);
    g.setAttribute('aS', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.uPts,
      vertexShader: `
        attribute vec3 aFrom, aA, aB; attribute float aSize, aS; uniform float uT, uFade, uPx, uSwirl, uDrop;
        uniform vec2 uHalf; varying vec3 vC; varying float vA;
        void main(){
          float k = clamp((uT * 1.5 - aS * .42) / 1.08, 0., 1.);
          k = k * k * (3. - 2. * k);
          vec3 p = mix(aFrom, position, k);
          float arc = sin(k * 3.14159), a = aS * 61.;
          p.xy += arc * uSwirl * vec2(sin(a) * .16 + (position.y - aFrom.y) * .14, cos(a * 1.7) * .16
            - (position.x - aFrom.x) * .14);
          p.y -= uDrop * (.12 + .6 * fract(aS * 23.));
          gl_Position = vec4(p.xy, 0., 1.);
          gl_PointSize = uPx * aSize * (1. + .7 * arc);
          vC = mix(aA, aB, k) * (1. + .9 * arc);
          vA = uFade * (.45 + .55 * fract(aS * 17.)) * step(.001, aSize);
        }
      `,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main(){
          ${SOFT_DOT}
          gl_FragColor = vec4(vC, vA * smoothstep(.5, .2, d));
        }
      `,
    });
    this.pts = new THREE.Points(g, mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 12;
    this.scene.add(this.pts);
    this.scatter();
    this.from.set(this.to);
  }
  /** Where the points rest when they aren't anything: loose around the area. */
  private scatter() {
    for (let i = 0; i < N; i++) {
      const a = this.r() * Math.PI * 2,
        d = Math.pow(this.r(), 0.6) * 0.62;
      this.to[i * 3] = this.home[0] * 2 - 1 + ((Math.cos(a) * d) / engine.w) * engine.h;
      this.to[i * 3 + 1] = 1 - this.home[1] * 2 + Math.sin(a) * d;
      this.to[i * 3 + 2] = 0;
      this.colB[i * 3] = this.lite.r;
      this.colB[i * 3 + 1] = this.lite.g;
      this.colB[i * 3 + 2] = this.lite.b;
      this.size[i] = 1.2 + 1.6 * this.r();
    }
  }

  // ---------- running and resting ----------
  /** Let the picture run for a while. After that it holds still again, on the last thing it showed. */
  private wake(ms: number) {
    this.runUntil = Math.max(this.runUntil, performance.now() + ms * Math.max(clock.k, 0.02) + 60);
    if (this.frozen) {
      this.frozen = false;
      engine.paused = false;
    }
  }
  private rest() {
    if (!this.frozen && engine.view === this) {
      this.frozen = true;
      engine.paused = true;
    }
  }
  private play(ms: number, step: (k: number) => void): Promise<void> {
    this.move?.done();
    this.wake(ms);
    return new Promise(res => {
      this.move = {
        t: performance.now(),
        d: Math.max(1, ms * clock.k),
        step,
        done: () => {
          this.move = null;
          step(1);
          res();
        },
      };
    });
  }
  update(_dt: number, t: number) {
    // By the clock, not by frames: on a slow computer it would still be fading in while somebody reads the question.
    const now = performance.now();
    if (!this.started) this.started = this.last = now;
    const dt = Math.min(0.4, (now - this.last) / 1000 / Math.max(clock.k, 0.02));
    this.last = now;
    const u = this.uBrain,
      asp = engine.w / engine.h;
    const q = POSE[this.region.id] || POSE.prefrontal;
    const px = engine.r.getPixelRatio() * clamp(engine.h / 860, 0.75, 1.7);
    u.uPx.value = px;
    this.uPts.uPx.value = px;
    u.uTime.value = t;
    u.uIn.value = lerp(u.uIn.value, 1, 1 - Math.exp(-dt * SETTLE));
    this.root.rotation.set(q[1], q[0], 0, 'XYZ');
    this.camera.position.set(0, 0, q[2]);
    this.camera.lookAt(0, 0, 0);
    this.camera.clearViewOffset();
    this.camera.updateMatrixWorld();
    this.root.updateMatrixWorld();
    // move the whole picture so that the area lands where it should, clear of the question
    const at = this.heart.clone().applyMatrix4(this.root.matrixWorld).project(this.camera),
      sx = (at.x * 0.5 + 0.5 - q[3]) * engine.w,
      sy = (-at.y * 0.5 + 0.5 - q[4]) * engine.h;
    this.camera.setViewOffset(engine.w, engine.h, sx, sy, engine.w, engine.h);
    this.home = [q[3], q[4]];
    this.uVeil.uAt.value.set(q[3] * 2 - 1, 1 - q[4] * 2);
    this.uVeil.uWide.value = clamp(((430 * clamp(engine.h / 800, 0.84, 1.8)) / engine.w) * 2, 0.4, 1.1);
    this.flash *= Math.exp(-dt * 3.1);
    this.glow = lerp(this.glow, this.goal, 1 - Math.exp(-dt * 5));
    const g = clamp(this.glow + this.flash, 0, 1.5);
    u.uGlow.value = g;
    this.uArea.uK.value = 0.2 + 1.1 * g;
    this.uVeil.uHalo.value = 0.25 + 1.1 * g;
    this.uVeil.uAspect.value = asp;
    if (this.move) {
      const m = this.move,
        k = clamp((performance.now() - m.t) / m.d);
      m.step(k);
      if (k >= 1) m.done();
    }
    if (
      !this.move &&
      performance.now() > this.runUntil &&
      u.uIn.value > 0.995 &&
      this.flash < 0.01 &&
      Math.abs(this.glow - this.goal) < 0.01
    )
      this.rest();
  }

  // ---------- what the points do ----------
  /** Take the points from wherever they are and send them to these spots. */
  private aim(s: Spots, white = 0.45) {
    this.from.set(this.to);
    this.colA.set(this.colB);
    const n = s.n,
      W = innerWidth,
      H = innerHeight,
      c = this.lite;
    for (let i = 0; i < N; i++) {
      const j = n ? Math.floor(this.r() * n) : 0;
      if (!n) {
        this.size[i] = 0;
        continue;
      }
      this.to[i * 3] = (s.xy[j * 2] / W) * 2 - 1;
      this.to[i * 3 + 1] = 1 - (s.xy[j * 2 + 1] / H) * 2;
      const own = s.col ? 1 : 0;
      this.colB[i * 3] = own ? s.col![j * 3] : lerp(c.r, 1, white);
      this.colB[i * 3 + 1] = own ? s.col![j * 3 + 1] : lerp(c.g, 1, white);
      this.colB[i * 3 + 2] = own ? s.col![j * 3 + 2] : lerp(c.b, 1, white);
      this.size[i] = (own ? 2.6 : 1.5) + this.r() * 1.5;
    }
    this.touch();
  }
  private touch() {
    const g = this.pts.geometry;
    for (const n of ['position', 'aFrom', 'aA', 'aB', 'aSize'])
      (g.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
  }
  /** The points gather into this part of the page, and then the page itself is there. */
  async arrive(el: HTMLElement, ms = 460): Promise<void> {
    if (calm()) return;
    // the first question takes a little longer: it's only there once the brain is
    const since = this.started ? (performance.now() - this.started) / Math.max(clock.k, 0.02) : 0;
    ms = Math.max(ms, 5300 / SETTLE - since);
    const s = spotsOf(el, N, this.r);
    if (!s.n) return;
    this.aim(s);
    this.uPts.uDrop.value = 0;
    el.style.transition = 'none';
    el.style.opacity = '0';
    await this.play(ms, k => {
      this.uPts.uT.value = ease(clamp(k * 1.12));
      this.uPts.uSwirl.value = 1;
      this.uPts.uFade.value = 0.95 * clamp(k * 5) * (1 - clamp((k - 0.72) / 0.28));
      el.style.opacity = String(ease(clamp((k - 0.45) / 0.5)));
    });
    el.style.opacity = '';
    el.style.transition = '';
  }
  /** Points leave from here and run back to the area, which lights up. */
  good(el: Element | null, streak: number) {
    this.goal = clamp(0.34 + streak * 0.055, 0.34, 0.85);
    this.flash = Math.min(0.75, 0.34 + streak * 0.05);
    if (calm()) {
      this.wake(900);
      return;
    }
    this.launch(el, this.lite, 0.35, 620, 0);
  }
  /** They come loose and fall, and the glow sinks for a moment. */
  bad(el: Element | null) {
    this.goal = 0.2;
    this.flash = 0;
    if (calm()) {
      this.wake(700);
      return;
    }
    this.launch(el, new THREE.Color('#ff9b8a'), 0.05, 520, 1);
  }
  /** Back to the everyday glow. */
  settle() {
    this.goal = Math.max(0.3, Math.min(this.goal, 0.8));
  }
  private launch(el: Element | null, c: THREE.Color, white: number, ms: number, drop: number) {
    if (!el) {
      this.wake(ms);
      return;
    }
    const s = spotsOf(el as HTMLElement, N, this.r, true);
    if (!s.n) {
      this.wake(ms);
      return;
    }
    this.aim(s, white);
    this.from.set(this.to);
    for (let i = 0; i < N; i++) {
      this.colB[i * 3] = lerp(c.r, 1, white);
      this.colB[i * 3 + 1] = lerp(c.g, 1, white);
      this.colB[i * 3 + 2] = lerp(c.b, 1, white);
      if (i % 3) this.size[i] = 0;
    }
    this.colA.set(this.colB);
    if (!drop) {
      const hx = this.home[0] * 2 - 1,
        hy = 1 - this.home[1] * 2;
      for (let i = 0; i < N; i++) {
        const a = this.r() * 6.283,
          d = 0.1 + 0.5 * this.r();
        this.to[i * 3] = lerp(this.from[i * 3], hx, 0.55) + (Math.cos(a) * d * engine.h) / engine.w;
        this.to[i * 3 + 1] = lerp(this.from[i * 3 + 1], hy, 0.55) + Math.sin(a) * d;
      }
    }
    this.touch();
    void this.play(ms, k => {
      this.uPts.uT.value = drop ? 0 : 1 - Math.pow(1 - k, 2.2);
      this.uPts.uDrop.value = drop ? ease(k) * 0.5 : 0;
      this.uPts.uSwirl.value = 0.5;
      this.uPts.uFade.value = 0.9 * Math.pow(1 - k, 1.3);
    });
  }
  /**
   * Something big, in the middle, for a moment: a new level, or how it went. The page gives it its shape, the points
   * give it its light.
   */
  async moment(el: HTMLElement, ms: number, hold: number): Promise<void> {
    this.flash = 0.8;
    if (!calm()) await this.arrive(el, ms);
    this.wake(hold);
  }
  /** The drill is over. Keep running until something else takes the screen. */
  finish() {
    this.runUntil = Infinity;
    this.frozen = false;
    engine.paused = false;
  }
  /** Brighter or darker behind the page. */
  dark(x: number) {
    this.uVeil.uDark.value = x;
    this.wake(60);
  }
  dispose() {
    removeEventListener('resize', this.onResize);
    this.move?.done();
    engine.paused = false;
    this.frozen = false;
    this.camera.clearViewOffset();
    this.scene.traverse((o: any) => {
      if (o.isPoints || o.isMesh) o.material.dispose?.();
      if (o.isPoints) o.geometry.dispose();
    });
    this.sky.mesh.geometry.dispose();
    this.veil?.geometry.dispose();
    // only the outline itself: the points still belong to the brain
    for (const b of this.shells) {
      b.deleteAttribute('position');
      b.deleteAttribute('normal');
      b.dispose();
    }
  }
}
