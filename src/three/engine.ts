import * as THREE from 'three';
import { Effect, EffectComposer, RenderPass, EffectPass, DepthOfFieldEffect, VignetteEffect, NoiseEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, SMAAPreset, BloomEffect, BlendFunction, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing';
// @ts-ignore no types shipped
import { N8AOPostPass } from 'n8ao';
import { forgetEnvs } from './looks';
export type Quality = 'low' | 'medium' | 'high';
export interface View { scene: THREE.Scene; camera: THREE.PerspectiveCamera; update(dt: number, t: number): void; focus?: THREE.Vector3; focusRange?: number; bokeh?: number; ao?: number; aoRadius?: number; still?: boolean; /** Nothing to do until the player does something (reading a question, paused). */ waiting?: boolean; /** The graphics came back: make the light again. */ relight?(): void; dispose?(): void; }
/**
 * One pixel that comes out infinite, and the glow spreads it until the whole screen is white. Nothing gets past this brighter than a real
 * light could be. It rides along in another pass, so it costs next to nothing.
 */
class Safe extends Effect {
  constructor() {
    super('Safe', 'void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ o = min(max(c, vec4(0.)), vec4(48.)); }');
  }
}
class Engine {
  r!: THREE.WebGLRenderer; canvas!: HTMLCanvasElement; view: View | null = null; quality: Quality = 'medium'; private comp: any = null; parts: any = null; private last = 0; private acc = 0; private t = 0; fps = 60; auto = true; onFrame: ((dt: number) => void)[] = []; paused = false; private idleAt = 0; w = 1; h = 1;
  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'default', stencil: false }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.info.autoReset = false;
    canvas.addEventListener('webglcontextlost', e => this.lose(e));
    canvas.addEventListener('webglcontextrestored', () => this.restore());
    for (const what of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(what, () => this.wake(), { passive: true });
    addEventListener('resize', () => { this.resize(); this.wake(); });
    document.addEventListener('visibilitychange', () => { this.last = performance.now(); }); this.resize(); requestAnimationFrame(this.loop);
  }
  setQuality(q: Quality) { this.quality = q; this.disposeComp(); this.resize(); if (this.view) this.build(); }
  /** On "auto" the picture finds its own level: five steps from plain to full, judged by the frame rate this Mac is really getting. */
  private static STEPS: [Quality, number][] = [['low', 1], ['medium', 0.66], ['medium', 0.82], ['medium', 1], ['high', 1]]; private step = 3; private scale = 1; private judged = 0; private good = 0; private fell: number[] = [0, 0, 0, 0, 0];
  private to(i: number) { this.step = Math.max(0, Math.min(4, i)); const [q, k] = Engine.STEPS[this.step]; this.scale = k; this.judged = this.t + 1.2; this.fps = 58; this.setQuality(q); }
  private judge(dt: number) {
    if (this.t < 4 || this.t < this.judged) return; if (this.fps > 56) this.good += dt; else this.good = 0;
    if (this.fps < 44 && this.step > 0) { this.fell[this.step] = this.t; this.good = 0; this.to(this.step - (this.fps < 27 ? 2 : 1)); }
  }
  /** Step up only between scenes, and not to a level that was too much a moment ago. */
  private lift() { if (this.auto && this.good > 14 && this.step < 4 && (!this.fell[this.step + 1] || this.t - this.fell[this.step + 1] > 240)) { this.good = 0; const [q, k] = Engine.STEPS[++this.step]; this.scale = k; this.quality = q; this.judged = this.t + 2; this.resize(); } }
  setAuto(on: boolean, q: Quality = 'medium') { this.auto = on; if (on) this.to(3); else { this.scale = 1; this.setQuality(q); } }
  dpr() { const d = devicePixelRatio || 1; return (this.quality === 'low' ? Math.min(d, 1) : this.quality === 'medium' ? Math.min(d, 1.4) : Math.min(d, 1.8)) * this.scale; }
  resize() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(this.dpr()); this.r.setSize(w, h, false); this.comp?.setSize(w, h, false); if (this.view) { this.view.camera.aspect = w / h; this.view.camera.updateProjectionMatrix(); } }
  show(v: View | null) { const old = this.view; this.view = v; if (old && old !== v) old.dispose?.(); if (v) { this.lift(); v.camera.aspect = this.w / this.h; v.camera.updateProjectionMatrix(); this.build(); } }
  private disposeComp() { this.comp?.dispose(); this.comp = null; this.parts = null; }
  private build() {
    const v = this.view!; const lo = this.quality === 'low';
    this.r.toneMapping = THREE.NoToneMapping; this.disposeComp();
    const hi = this.quality === 'high'; const X = (window as any).__px || {}; const c = (this.comp = new EffectComposer(this.r, { frameBufferType: THREE.HalfFloatType, multisampling: X.ms ?? (hi || lo ? 4 : 0) })); c.addPass(new RenderPass(v.scene, v.camera));
    const ao = lo ? null : new N8AOPostPass(v.scene, v.camera, this.w, this.h); if (ao) { Object.assign(ao.configuration, { aoRadius: v.aoRadius ?? 0.45, distanceFalloff: 0.6, intensity: v.ao ?? 2.6, halfRes: X.full ? false : true, depthAwareUpsampling: true, color: new THREE.Color(0x120d12), gammaCorrection: false }); ao.setQualityMode(X.aoq || (hi ? 'Medium' : 'Low')); if (!X.noao) c.addPass(ao); }
    let dof: any = null; if ((v.bokeh ?? 0) > 0 && !lo && !X.nodof) { dof = new DepthOfFieldEffect(v.camera, { worldFocusDistance: 4, worldFocusRange: v.focusRange ?? 2.4, bokehScale: v.bokeh, resolutionScale: X.dofs ?? (hi ? 0.5 : 0.42) } as any); if (v.focus) dof.target = v.focus; c.addPass(new EffectPass(v.camera, dof, new Safe())); }
    // Added, not "screened": screening only works up to white. Past that it takes red away and adds blue, and every bright cheek and lamp gets a pink spot with a hard edge.
    const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.3, luminanceThreshold: 0.92, luminanceSmoothing: 0.18, mipmapBlur: true, radius: 0.7 }); const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }); const vig = new VignetteEffect({ darkness: 0.46, offset: 0.24 }); const noise = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: false }); noise.blendMode.opacity.value = 0.09;
    const hs = new HueSaturationEffect({ saturation: -0.1 }), bc = new BrightnessContrastEffect({ contrast: 0.03, brightness: 0.0 });
    if (!lo && !dof) c.addPass(new EffectPass(v.camera, new Safe())); c.addPass(lo ? new EffectPass(v.camera, tone, hs, bc, vig) : new EffectPass(v.camera, bloom, tone, hs, bc, vig, noise)); if (!lo && !hi && !X.nosmaa) c.addPass(new EffectPass(v.camera, new SMAAEffect({ preset: SMAAPreset.HIGH }))); c.setSize(this.w, this.h, false); this.parts = { dof, ao, hs, bc, bloom, vig };
  }
  /** Desaturate and dim for the held-breath moment before a choice. */
  hush(x: number) { if (this.parts) { this.parts.hs.saturation = -0.1 - 0.45 * x; this.parts.vig.darkness = 0.46 + 0.28 * x; } }
  /** The Mac took the graphics away. Most of the time they're back within a second, and nobody has to leave the page for that. */
  private lost: ReturnType<typeof setTimeout> | null = null;
  private lose(e: Event) {
    e.preventDefault();
    this.disposeComp();
    if (!this.lost) this.lost = setTimeout(() => dispatchEvent(new Event('gpu-lost')), 3000);
  }
  /** They're back. Everything that was painted on the graphics card itself has to be painted again. */
  private restore() {
    if (this.lost) clearTimeout(this.lost);
    this.lost = null;
    forgetEnvs();
    this.view?.relight?.();
    this.resize();
    if (this.view) this.build();
    this.last = performance.now();
    this.wake();
  }

  /** How many frames a second are worth drawing right now. Nobody needs sixty while they read a question or get a coffee. */
  private static REST = 12;
  private waitingSince = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pace(now: number): number {
    const v = this.view;
    if (!v?.waiting) this.waitingSince = now;
    const quiet = now - this.idleAt;
    const resting = v?.waiting ? now - this.waitingSince > 20000 && quiet > 3000 : !!v?.still && quiet > 20000;
    return resting ? Engine.REST : 60;
  }
  /** How long nobody has touched anything, in milliseconds. */
  get quiet() { return performance.now() - this.idleAt; }
  /** Is it taking it easy? */
  get resting() { return this.timer !== null; }
  /** Somebody's there: back to full speed, right away. */
  private wake() {
    this.idleAt = performance.now();
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    const cap = this.pace(now);
    this.timer = null;
    if (cap < 30) {
      // sleep in between, instead of waking up sixty times a second to do nothing
      this.timer = setTimeout(() => {
        this.timer = null;
        requestAnimationFrame(this.loop);
      }, 1000 / cap - 6);
    } else requestAnimationFrame(this.loop);
    if (document.hidden || this.paused || this.lost) {
      this.last = now;
      return;
    }
    const v = this.view, el = now - this.last;
    if (el < 1000 / cap - 7) return;
    const dt = Math.min(cap < 30 ? 0.1 : 0.05, el / 1000 || 0.016);
    this.last = now;
    this.t += dt;
    if (el < 400 && cap === 60) this.fps += (1000 / Math.max(1, el) - this.fps) * 0.035;
    if (this.auto && cap === 60) this.judge(dt);
    for (const f of this.onFrame) f(dt); if (!v) return; v.update(dt, this.t); this.r.info.reset();
    if (this.comp) this.comp.render(dt); else this.r.render(v.scene, v.camera);
  };
  /** Draw the current view right now, so its picture can be read in the same breath. */
  draw(): boolean { const v = this.view; if (!v || this.lost || this.r.getContext().isContextLost()) return false; if (this.comp) this.comp.render(0.001); else this.r.render(v.scene, v.camera); return true; }
  renderOnce(scene: THREE.Scene, cam: THREE.Camera, w: number, h: number, bg?: string): string {
    const rt = new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4, colorSpace: THREE.SRGBColorSpace }); const old = this.r.getRenderTarget(), tm = this.r.toneMapping; this.r.toneMapping = THREE.NeutralToneMapping; const cc = new THREE.Color(), ca = this.r.getClearAlpha(); this.r.getClearColor(cc);
    this.r.setClearColor(bg || 0x000000, bg ? 1 : 0); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(scene, cam); const px = new Uint8Array(w * h * 16); this.r.readRenderTargetPixels(rt, 0, 0, w * 2, h * 2, px); this.r.setRenderTarget(old); this.r.toneMapping = tm; this.r.setClearColor(cc, ca); rt.dispose();
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d')!, d = x.createImageData(w * 2, h * 2);
    for (let y = 0; y < h * 2; y++) for (let i = 0; i < w * 2; i++) { const s = ((h * 2 - 1 - y) * w * 2 + i) * 4, t = (y * w * 2 + i) * 4; d.data[t] = px[s]; d.data[t + 1] = px[s + 1]; d.data[t + 2] = px[s + 2]; d.data[t + 3] = px[s + 3]; }
    x.putImageData(d, 0, 0); return c.toDataURL('image/png');
  }
  stats() { const i = this.r.info; return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, fps: Math.round(this.fps), q: this.quality }; }
}
export const engine = new Engine();
