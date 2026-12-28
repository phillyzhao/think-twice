import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { brainRaw } from '../core/assets';
import { REGIONS } from '../data/regions';
import { clamp, ease, lerp, rng } from '../core/dom';
import { View, engine } from './engine';
import { cyc, dust, softEnv } from './looks';
import { gridFloor } from './assemble';
THREE.Mesh.prototype.raycast = acceleratedRaycast;
const NR = REGIONS.length, WALL = NR; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
interface Part { name: string; mesh: THREE.Mesh; pick: THREE.Mesh; lab: Uint8Array; group: THREE.Group; }
export interface Pin { region: string; side: 'l' | 'r' | 'm'; pos: THREE.Vector3; nor: THREE.Vector3; parent: THREE.Object3D; inside: boolean; open: boolean; }
const pal = () => [...REGIONS.map(r => new THREE.Color(r.paint)), new THREE.Color('#5d7482')];
const U = { uPal: { value: pal() }, uGlow: { value: new Array(NR + 1).fill(0) }, uDim: { value: new Array(NR + 1).fill(0) }, uLift: { value: new Array(NR + 1).fill(0) }, uTime: { value: 0 }, uLine: { value: new THREE.Color('#04080c') }, uScan: { value: -9 }, uSolid: { value: 1 }, /** 0 = color-coded, 1 = a plain brain with bright borders. */ uMono: { value: 0 }, /** Where the folds of the cerebellum fan out from (y, z). */ uHil: { value: new THREE.Vector2() } };
/** How far the parts inside come forward and out when the brain is taken apart (x, y, z). */
const INSIDE: Record<string, [number, number, number]> = {
  amygdala: [0.52, 0.2, 1.25], hippocampus: [0.42, 0.16, 1.0], caudate: [0.12, 0.42, 0.78], putamen: [0.34, 0.4, 0.8],
  accumbens: [0.1, 0.36, 1.1], thalamus: [0.02, 0.26, 0.8]
};
function material() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.58, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.42, envMapIntensity: 0.9 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aRegs; attribute vec3 aW; attribute float aOwn, aIn, aSh, aFol; flat varying vec3 vRegs; varying vec3 vW, vWp, vObj; varying float vSh, vFol; uniform float uLift[${NR + 1}]; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vRegs = aRegs; vW = aW; vSh = aSh; vFol = aFol; vObj = position; transformed += normal * uLift[int(aOwn + .5)] * aIn * (.9 + .1 * sin(uTime * 2.2)); vWp = (modelMatrix * vec4(transformed, 1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      
      // The folds of the cerebellum, worked out for every pixel instead of every corner of the mesh, so they stay smooth up close.
      varying vec3 vObj; uniform vec2 uHil; uniform mat3 normalMatrix;
      float folds(vec3 p, out vec3 slope) {
        vec3 q = vec3(p.x, p.y - uHil.x, p.z - uHil.y) * 50.;
        float fan = atan(-q.z, -q.y), r2 = max(q.y * q.y + q.z * q.z, 1.), side = min(1.2, abs(q.x) / 55.), wave = .31 * q.x + 2. * fan;
        float byFan = 1. - .22 * side * side + .04 * cos(wave);
        slope = 1500. * vec3(-.008 * side * fan * sign(q.x) + .0055 * cos(.11 * q.x) + .0062 * cos(wave), -byFan * q.z / r2, byFan * q.y / r2);
        return 30. * (fan * (1. - .22 * side * side) + .05 * sin(.11 * q.x) + .02 * sin(wave));
      }
      vec3 gSlope; float gFold, gBlur;
      flat varying vec3 vRegs; varying vec3 vW, vWp; varying float vSh, vFol; uniform float uScan, uSolid, uTime, uMono; float gLn; float hh3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } uniform vec3 uPal[${NR + 1}]; uniform float uGlow[${NR + 1}]; uniform float uDim[${NR + 1}]; uniform vec3 uLine; float gGlow; vec3 gCol;`)
      .replace('#include <color_fragment>', `
      if (uSolid < .999) { float hs = hh3(floor(vWp * 42.)); if (hs > uSolid * 1.1 - .05 + (uSolid - 1.) * .2) discard; }
      float a = vW.x, b = vW.y; float ra = vRegs.x, rb = vRegs.y; if (b > a) { float t = a; a = b; b = t; t = ra; ra = rb; rb = t; }
      if (vW.z > a) { b = a; rb = ra; a = vW.z; ra = vRegs.z; } else if (vW.z > b) { b = vW.z; rb = vRegs.z; }
      int k = int(ra + .5); // two colors run into each other a little before the line between them
      vec3 paint = mix(mix(uPal[k], uPal[int(max(rb, 0.) + .5)], .5), uPal[k], smoothstep(-.1, .26, a - b));
      vec3 pc = mix(paint, k == ${NR} ? vec3(.07, .09, .11) : vec3(.15, .19, .225), uMono); vec3 c = pc; float sh = smoothstep(.14, .72, vSh); gFold = 0.; gBlur = 1.; float fol = 1.;
      if (vFol > -90.) { gFold = folds(vObj, gSlope); gBlur = smoothstep(.25, 1.5, length(vec2(length(dFdx(vObj)), length(dFdy(vObj)))) * length(gSlope)); float s = sin(gFold); fol = mix(sqrt(s * s + .02), .72, gBlur); } c = mix(c * vec3(.2, .24, .32), c * 1.06, sh * mix(.35, 1., fol)); float edge = a - b; float lw = mix(.05, .12, uMono); float ln = 1. - smoothstep(lw * .55, lw + fwidth(edge) * 1.6, edge);
      float d = uDim[k]; float g = dot(c, vec3(.3, .55, .15)); c = mix(c, mix(vec3(g), c, .4) * vec3(.2, .26, .32), d); c = mix(c, mix(uLine * mix(1., .6, d), vec3(.86, .97, 1.) * mix(1., .4, d), uMono), ln * mix(.82, .95, uMono)); gGlow = uGlow[k] * (1. - ln); gLn = ln * (1. - d * .75); gCol = mix(uPal[k], vec3(.55, .84, 1.), uMono) * (1. - d * .8); diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (vFol > -90.) { float s = sin(gFold), rise = s * cos(gFold) / sqrt(s * s + .02) * .011 * (1. - gBlur); vec3 up = normalMatrix * (gSlope * rise); normal = normalize(normal - (up - dot(up, normal) * normal)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.4); float sc = exp(-pow((vWp.y - uScan) * 11., 2.)); float sl = .5 + .5 * sin(vWp.y * 260.); totalEmissiveRadiance += gCol * (gGlow * (mix(.24, .5, uMono) + .9 * fr) + mix(.05, .02, uMono) + fr * mix(.85, .2, uMono) + mix(.045, .02, uMono) * sl + sc * mix(1., .3, uMono) * (.55 + .5 * sl)) + vec3(.45, .85, 1.) * (gLn * mix(.16, 1.9, uMono) + sc * gLn * .7 + fr * fr * mix(.2, .12, uMono));`);
  };
  return m;
}
export class BrainView implements View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100); ao = 1.7; aoRadius = 0.28; focus = V(0, 1.9, 0.9);
  root = new THREE.Group(); parts: Part[] = []; pins: Pin[] = []; private byName = new Map<string, Part>(); private groups: Record<string, THREE.Group> = {}; private sky = cyc('#04070b', '#0a1219', '#13232e'); private motes = dust(300, [11, 7, 8]); private floor = gridFloor(60); private halo!: { arcs: THREE.Mesh[]; beam: THREE.ShaderMaterial }; private clouds: { pts: THREE.Points; part: Part }[] = []; private su = { uMono: U.uMono, uTime: U.uTime, uPx: { value: 1 }, uK: { value: 0.55 }, uOn: { value: 0 }, uDone: { value: new Array(NR + 1).fill(0) }, uDim: U.uDim, uGlow: U.uGlow }; /** 0 = solid, 1 = nothing left but points. */ burst = 0; tBurst = 0; private scan = 0; private key!: THREE.SpotLight; private rim!: THREE.DirectionalLight;
  yaw = -1.12; pitch = 0.1; private vy = 0; private vp = 0; private tYaw: number | null = null; private tPitch: number | null = null; open = 0; private tOpen = 0; private dist = 8; private auto = 8; private size = 1; private shift = 0; private tShift = 0; hover: string | null = null; selected: string | null = null; private ray = new THREE.Raycaster(); private drag = false; private lowT = new THREE.Color('#13232e'); private midT = new THREE.Color('#0a1219'); private baseLow = new THREE.Color('#13232e'); private baseMid = new THREE.Color('#0a1219'); autoSpin = true; /** 0 to 1 while the breathing drill runs, -1 otherwise. */ breath = -1; private bs = 1; private lastTouch = -1e9; intro = 0; 
  constructor() { this.build(); this.watch(); }
  private build() {
    const dv = new DataView(brainRaw), n = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(brainRaw, 4, n))), base = Math.ceil((4 + n) / 4) * 4; const map = head.regions.map((r: string) => REGIONS.findIndex(x => x.id === r)); const mat = material();
    const G = (k: string) => (this.groups[k] ||= (() => { const g = new THREE.Group(); this.root.add(g); return g; })());
    for (const m of head.meshes) {
      const q = (k: number) => new Uint16Array(brainRaw.slice(base + m.p + k * m.nv * 2, base + m.p + (k + 1) * m.nv * 2)); const [x, y, z] = [q(0), q(1), q(2)], pos = new Float32Array(m.nv * 3); for (let i = 0; i < m.nv; i++) { pos[i * 3] = m.lo[0] + (x[i] / 65535) * (m.hi[0] - m.lo[0]); pos[i * 3 + 1] = m.lo[1] + (y[i] / 65535) * (m.hi[1] - m.lo[1]); pos[i * 3 + 2] = m.lo[2] + (z[i] / 65535) * (m.hi[2] - m.lo[2]); }
      const ni = m.nf * 3, zb = new Uint8Array(brainRaw, base + m.i, ni * 3), idx = new Uint32Array(ni); let cur = 0; for (let i = 0; i < ni; i++) { const zz = zb[i] | (zb[ni + i] << 8) | (zb[ni * 2 + i] << 16); cur += (zz >>> 1) ^ -(zz & 1); idx[i] = cur; }
      const at = new Uint8Array(brainRaw.slice(base + m.a, base + m.a + m.nv * 3)); const lab = at.slice(0, m.nv).map(v => (v === 255 ? WALL : map[v])), sh = at.subarray(m.nv, m.nv * 2), bd = at.subarray(m.nv * 2);
      const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ig.setIndex(new THREE.BufferAttribute(idx, 1)); ig.computeVertexNormals(); const nor = ig.getAttribute('normal').array as Float32Array;
      const cortex = m.name === 'lh' || m.name === 'rh'; const g = cortex ? this.expand(pos, nor, idx, lab, sh, bd) : this.simple(ig, lab, sh, m.name === 'cerebellum' ? head.hil : null); const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true;
      const pg = ig.clone(); (pg as any).boundsTree = new MeshBVH(pg); const pick = new THREE.Mesh(pg, new THREE.MeshBasicMaterial()); pick.visible = true; pick.layers.set(5);
      const gr = G(cortex ? m.name : m.name === 'cerebellum' ? 'cb' : m.name === 'brainstem' ? 'stem' : 'deep_' + m.name); gr.add(mesh, pick); const part = { name: m.name, mesh, pick, lab, group: gr }; this.parts.push(part); this.byName.set(m.name, part);
      if (cortex) this.makePins(m.name, pos, nor, lab, bd, gr);
    }
    const c = head.centroids; const P = (r: string, side: any, p: THREE.Vector3, nn: THREE.Vector3, parent: THREE.Object3D, inside: boolean, open: boolean) => this.pins.push({ region: r, side, pos: p, nor: nn, parent, inside, open });
    for (const s of [-1, 1]) { const sd = s > 0 ? 'l' : 'r'; const cg = this.groups[s > 0 ? 'lh' : 'rh']; const cen = (nm: string) => { const g = this.byName.get(nm + '_' + sd)!.mesh.geometry; g.computeBoundingSphere(); return g.boundingSphere!.center.clone(); };
      P('insula', sd, V(s * 1.36, c.insula[1] - 0.02, c.insula[2] + 0.16), V(s, 0, 0.1).normalize(), cg, true, false); const am = cen('amygdala'), hp = cen('hippocampus'), st = cen('caudate');
      P('amygdala', sd, V(s * 1.3, am.y - 0.02, am.z + 0.12), V(s, -0.1, 0.2).normalize(), cg, true, false); P('hippocampus', sd, V(s * 1.36, hp.y - 0.05, hp.z - 0.12), V(s, -0.1, -0.1).normalize(), cg, true, false); P('striatum', sd, V(s * 1.12, st.y + 0.32, st.z + 0.42), V(s, 0.2, 0.2).normalize(), cg, true, false);
      for (const [nm, r, cm] of [['amygdala', 'amygdala', am], ['hippocampus', 'hippocampus', hp], ['caudate', 'striatum', st]] as any) P(r, sd, cm.clone().add(V(0, nm === 'caudate' ? 0.2 : nm === 'amygdala' ? 0.02 : -0.05, 0.14)), V(0, 0, 1), this.groups['deep_' + nm + '_' + sd], false, true); }
    const cbp = this.byName.get('cerebellum')!.mesh.geometry; cbp.computeBoundingBox(); const bb = cbp.boundingBox!; for (const s of [-1, 1]) P('cerebellum', s > 0 ? 'l' : 'r', V(s * bb.max.x * 0.72, lerp(bb.min.y, bb.max.y, 0.42), lerp(bb.min.z, bb.max.z, 0.3)), V(s * 0.8, -0.1, -0.6).normalize(), this.groups.cb, false, false); P('cerebellum', 'm', V(0, lerp(bb.min.y, bb.max.y, 0.35), bb.max.z * 0.9 - 0.1), V(0, 0, 1), this.groups.cb, false, true);
    const sb = this.byName.get('brainstem')!.mesh.geometry; sb.computeBoundingBox(); const s2 = sb.boundingBox!; P('brainstem', 'm', V(0, lerp(s2.min.y, s2.max.y, 0.4), s2.max.z - 0.02), V(0, 0, 1), this.groups.stem, false, true); for (const s of [-1, 1]) P('brainstem', s > 0 ? 'l' : 'r', V(s * 0.16, lerp(s2.min.y, s2.max.y, 0.16), lerp(s2.min.z, s2.max.z, 0.7)), V(s * 0.8, -0.1, 0.5).normalize(), this.groups.stem, false, false);
    this.root.position.y = 1.98; this.scene.add(this.root, this.sky.mesh, this.motes.pts); this.projector(); this.lights(); this.stars(); void s2;
  }
  private simple(ig: THREE.BufferGeometry, lab: Uint8Array, sh: Uint8Array, hil: number[] | null) { const n = lab.length, g = ig; const fo = new Float32Array(n).fill(hil ? 0 : -99); if (hil) U.uHil.value.set(hil[1], hil[2]); g.setAttribute('aFol', new THREE.BufferAttribute(fo, 1)); const r = new Float32Array(n * 3), w = new Float32Array(n * 3), own = new Float32Array(n), inn = new Float32Array(n).fill(1), s = new Float32Array(n); for (let i = 0; i < n; i++) { r[i * 3] = r[i * 3 + 1] = r[i * 3 + 2] = lab[i]; w[i * 3] = 1; own[i] = lab[i]; s[i] = sh[i] / 255; } g.setAttribute('aRegs', new THREE.BufferAttribute(r, 3)); g.setAttribute('aW', new THREE.BufferAttribute(w, 3)); g.setAttribute('aOwn', new THREE.BufferAttribute(own, 1)); g.setAttribute('aIn', new THREE.BufferAttribute(inn, 1)); g.setAttribute('aSh', new THREE.BufferAttribute(s, 1)); return g; }
  /** Soft region fields give smooth painted borders instead of saw-toothed triangles. */
  private expand(pos: Float32Array, nor: Float32Array, idx: Uint32Array, lab: Uint8Array, sh: Uint8Array, bd: Uint8Array) {
    const n = lab.length, K = NR + 1; const deg = new Uint32Array(n + 1); for (const i of idx) deg[i + 1] += 2; for (let i = 0; i < n; i++) deg[i + 1] += deg[i]; const at = deg.slice(), nb = new Uint32Array(deg[n]); for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]]; nb[at[a]++] = b; nb[at[a]++] = c; nb[at[b]++] = a; nb[at[b]++] = c; nb[at[c]++] = a; nb[at[c]++] = b; }
    let F = new Float32Array(n * K); for (let i = 0; i < n; i++) F[i * K + lab[i]] = 1; for (let it = 0; it < 12; it++) { const H = new Float32Array(n * K); for (let i = 0; i < n; i++) { const d = deg[i + 1] - deg[i], o = i * K; if (bd[i] > 150) { for (let k = 0; k < K; k++) H[o + k] = F[o + k]; continue; } for (let e = deg[i]; e < deg[i + 1]; e++) { const j = nb[e] * K; for (let k = 0; k < K; k++) H[o + k] += F[j + k]; } for (let k = 0; k < K; k++) H[o + k] = 0.35 * F[o + k] + (0.65 * H[o + k]) / d; } F = H; }
    const m = idx.length, P = new Float32Array(m * 3), N = new Float32Array(m * 3), R = new Float32Array(m * 3), W = new Float32Array(m * 3), O = new Float32Array(m), I = new Float32Array(m), S = new Float32Array(m); const mx = new Float32Array(K);
    for (let t = 0; t < m; t += 3) { mx.fill(0); for (let c = 0; c < 3; c++) { const o = idx[t + c] * K; for (let k = 0; k < K; k++) if (F[o + k] > mx[k]) mx[k] = F[o + k]; } let r0 = 0, r1 = -1, r2 = -1; for (let k = 1; k < K; k++) if (mx[k] > mx[r0]) r0 = k; for (let k = 0; k < K; k++) if (k !== r0 && (r1 < 0 || mx[k] > mx[r1])) r1 = k; for (let k = 0; k < K; k++) if (k !== r0 && k !== r1 && (r2 < 0 || mx[k] > mx[r2])) r2 = k;
      for (let c = 0; c < 3; c++) { const v = idx[t + c], i = t + c, o = v * K; for (let a = 0; a < 3; a++) { P[i * 3 + a] = pos[v * 3 + a]; N[i * 3 + a] = nor[v * 3 + a]; } R[i * 3] = r0; R[i * 3 + 1] = r1; R[i * 3 + 2] = r2; W[i * 3] = F[o + r0]; W[i * 3 + 1] = F[o + r1]; W[i * 3 + 2] = F[o + r2]; O[i] = lab[v]; const u = clamp((bd[v] / 255) * 12 / 5); I[i] = u * u * (3 - 2 * u); S[i] = sh[v] / 255; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('aFol', new THREE.BufferAttribute(new Float32Array(m).fill(-99), 1)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aRegs', new THREE.BufferAttribute(R, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 3)); g.setAttribute('aOwn', new THREE.BufferAttribute(O, 1)); g.setAttribute('aIn', new THREE.BufferAttribute(I, 1)); g.setAttribute('aSh', new THREE.BufferAttribute(S, 1)); return g;
  }
  private makePins(side: string, pos: Float32Array, nor: Float32Array, lab: Uint8Array, bd: Uint8Array, parent: THREE.Object3D) {
    const s = side === 'lh' ? 1 : -1; const med = new Set(['cingulate', 'precuneus', 'hippocampus']); REGIONS.forEach((r, k) => { if (['insula', 'amygdala', 'striatum', 'cerebellum', 'brainstem'].includes(r.id)) return; const medial = med.has(r.id); let best = -1, bs = -1e9; for (let i = 0; i < lab.length; i++) { if (lab[i] !== k) continue; const nx = nor[i * 3] * s, sc = bd[i] / 255 + (medial ? -nx * 0.5 : nx * 0.42 + Math.abs(pos[i * 3]) * 0.12) + (r.id === 'orbital' ? nor[i * 3 + 2] * 0.55 : 0) + (r.id === 'faces' ? nx * 0.4 : 0); if (sc > bs) { bs = sc; best = i; } } if (best < 0) return; const p = V(pos[best * 3], pos[best * 3 + 1], pos[best * 3 + 2]), nn = V(nor[best * 3], nor[best * 3 + 1], nor[best * 3 + 2]); this.pins.push({ region: r.id, side: s > 0 ? 'l' : 'r', pos: p.addScaledVector(nn, 0.05), nor: medial ? V(-s, 0, 0) : nn.lerp(V(s, 0, 0), 0.4).normalize(), parent, inside: false, open: medial }); });
  }
  /** What it floats over: a projector set into the floor. The ring has one arc for each area, and each arc fills up as you play it. */
  private projector() {
    const g = new THREE.Group(); const dk = new THREE.MeshPhysicalMaterial({ color: '#0b1118', roughness: 0.32, metalness: 0.7, clearcoat: 0.6, clearcoatRoughness: 0.2 }); const base = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.02], [0.92, 0.02], [1.0, 0.05], [1.5, 0.05], [1.62, 0.0], [1.64, -0.04]].map(p => new THREE.Vector2(p[0], p[1])).reverse(), 96), dk); base.receiveShadow = true; g.add(base);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.9, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bfeaff').multiplyScalar(0.5), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.035; g.add(lens);
    const arcs: THREE.Mesh[] = [], step = (Math.PI * 2) / NR, gap = 0.05; REGIONS.forEach((r, i) => { const a0 = Math.PI / 2 - i * step - step + gap / 2, len = step - gap; const c = new THREE.Color(r.paint); const bed = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.22, 14, 1, a0, len), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(0.2) })); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.056; const lit = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.22, 14, 1, a0, len), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.7) })); lit.rotation.x = -Math.PI / 2; lit.position.y = 0.06; (lit as any).a = [a0, len]; (lit as any).bed = bed; lit.visible = false; g.add(bed, lit); arcs.push(lit); });
    const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uCol: { value: new THREE.Color('#9fdcff') }, uK: { value: 1 } }, vertexShader: 'varying vec3 vP; varying vec3 vN, vV; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position,1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vP, vN, vV; uniform float uTime, uK; uniform vec3 uCol; void main(){ float h = vP.y / 2.; float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float s = .72 + .28 * sin(vP.y * 62. - uTime * 3.2); gl_FragColor = vec4(uCol, (1. - smoothstep(0., 1., h)) * e * s * .12 * uK); }' }); const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 0.9, 2, 64, 1, true).translate(0, 1, 0), beam); cone.position.y = 0.05; cone.renderOrder = 3; g.add(cone);
    this.halo = { arcs, beam }; this.floor.mesh.position.y = -0.03; this.scene.add(g, this.floor.mesh);
  }
  /** The chosen area drawn once more, through everything in front of it, so a part that is tucked inside still shows. */
  private ghostU = { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uTime: U.uTime }; private ghosts = new Map<string, THREE.Mesh[]>(); private ghostOf: string | null = null; private ghostMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.ghostU, vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vec4 m = modelViewMatrix * vec4(position + normal * .02, 1.); vN = normalMatrix * normal; vV = -m.xyz; vY = (modelMatrix * vec4(position, 1.)).y; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vN, vV; varying float vY; uniform vec3 uCol; uniform float uK, uTime; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.7); float s = .7 + .3 * sin(vY * 110. - uTime * 2.4); gl_FragColor = vec4(uCol, (.07 + .62 * f) * s * uK); }' });
  private ghost(id: string | null) { if (id === this.ghostOf) return; this.ghosts.get(this.ghostOf || '')?.forEach(m => (m.visible = false)); this.ghostOf = id; if (!id) return; const k = REGIONS.findIndex(r => r.id === id); this.ghostU.uCol.value.set(this.mono ? '#bfe9ff' : REGIONS[k].lite); this.ghostU.uK.value = 0; let g = this.ghosts.get(id); if (!g) { g = []; for (const q of this.parts) { const src = q.pick.geometry, ix = src.index!.array, keep: number[] = []; for (let i = 0; i < ix.length; i += 3) if (q.lab[ix[i]] === k && q.lab[ix[i + 1]] === k && q.lab[ix[i + 2]] === k) keep.push(ix[i], ix[i + 1], ix[i + 2]); if (keep.length < 30) continue; const b = new THREE.BufferGeometry(); b.setAttribute('position', src.getAttribute('position')); b.setAttribute('normal', src.getAttribute('normal')); b.setIndex(keep); const m = new THREE.Mesh(b, this.ghostMat); m.renderOrder = 4; q.group.add(m); g.push(m); } this.ghosts.set(id, g); } g.forEach(m => (m.visible = true)); }
  /** Color-coded areas, or a plain brain where bright lines show where one area stops and the next begins. */
  /** Without colors the names say what's what, so the brain shows the side where most of them fit, and doesn't turn by itself. */
  private bestSide() {
    this.tPitch = 0.1;
    this.tYaw = -1.12 + Math.round((this.yaw + 1.12) / (Math.PI * 2)) * Math.PI * 2;
  }
  mono = false; setColors(on: boolean) { this.mono = !on; if (!on && !this.selected && !this.isOpen) this.bestSide(); this.ghostOf = null; this.ghosts.forEach(g => g.forEach(m => (m.visible = false))); this.halo.arcs.forEach((a, i) => { const c = on ? new THREE.Color(REGIONS[i].paint) : new THREE.Color('#9fc4d6'); (a.material as THREE.MeshBasicMaterial).color.copy(c).multiplyScalar(1.7); ((a as any).bed.material as THREE.MeshBasicMaterial).color.copy(c).multiplyScalar(0.2); }); }
  private hue(r: { paint: string }) { return this.mono ? new THREE.Color('#7fc4e6') : new THREE.Color(r.paint); }
  /** How much of each area has been played: lights the ring and wakes up that part of the brain. */
  progress(f: (id: string) => number) { REGIONS.forEach((r, i) => { const v = clamp(f(r.id)); this.su.uDone.value[i] = v; const m = this.halo.arcs[i]; m.visible = v > 0; if (v > 0) { const [a0, len] = (m as any).a; m.geometry.dispose(); m.geometry = new THREE.RingGeometry(1.12, 1.22, 14, 1, a0 + len * (1 - v), len * v); } }); }
  /** Points of light sitting on the surface. They double as the raw material for every scene. */
  private stars() {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.su, vertexShader: `attribute float aS, aR; uniform float uMono, uTime, uPx, uK, uOn, uDone[${NR + 1}], uDim[${NR + 1}], uGlow[${NR + 1}]; attribute vec3 aCol; varying vec3 vC; varying float vA; void main(){ int k = int(aR + .5); vec3 p = position + normal * (.012 + .03 * fract(aS * 7.)); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; vec3 n = normalize(normalMatrix * normal); float face = smoothstep(-.25, .35, dot(n, normalize(-m.xyz))); float tw = pow(.5 + .5 * sin(uTime * (.7 + 1.6 * fract(aS * 13.)) + aS * 80.), 5.); float lit = step(fract(aS * 31.), .1 + .75 * uDone[k]); vA = max(uOn * .95, lit * (.12 + .88 * tw) * uK * (1. - .85 * uDim[k]) + uGlow[k] * .3 * tw) * max(face, uOn * .5); vC = mix(mix(aCol * 1.5 + .25, aCol, uOn), vec3(.72, .9, 1.), uMono); gl_PointSize = uPx * mix(1.5 + 1.8 * fract(aS * 5.), 1.7 + 1.2 * fract(aS * 5.), uOn) * (8. / -m.z); }`, fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vC, vA * smoothstep(.5, .18, d)); }' });
    const r = rng(77); for (const part of this.parts) { const g = part.pick.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'); const n = Math.min(Math.round(P.count * 0.36), 7200); const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3), a = new Float32Array(n), q = new Float32Array(n); for (let i = 0; i < n; i++) { const j = Math.floor(r() * P.count), k = part.lab[j]; p.set([P.getX(j), P.getY(j), P.getZ(j)], i * 3); nn.set([N.getX(j), N.getY(j), N.getZ(j)], i * 3); const col = U.uPal.value[k]; c.set([col.r, col.g, col.b], i * 3); a[i] = r(); q[i] = k; } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); b.setAttribute('aCol', new THREE.BufferAttribute(c, 3)); b.setAttribute('aS', new THREE.BufferAttribute(a, 1)); b.setAttribute('aR', new THREE.BufferAttribute(q, 1)); const pts = new THREE.Points(b, mat); pts.renderOrder = 5; part.group.add(pts); this.clouds.push({ pts, part }); }
  }
  /** The whole brain as points, placed so that another camera would see them exactly where this one does. Scenes are built out of these. */
  pointsFor(cam: THREE.PerspectiveCamera, only?: string | null): { p: Float32Array; c: Float32Array } {
    this.scene.updateMatrixWorld(true); this.camera.updateMatrixWorld(true); cam.updateMatrixWorld(true); const want = only ? REGIONS.findIndex(r => r.id === only) : -1; const out: number[] = [], col: number[] = []; const v = V(), A = this.camera.projectionMatrix.elements, B = cam.projectionMatrix.elements;
    for (const { pts } of this.clouds) { const P = pts.geometry.getAttribute('position'), C = pts.geometry.getAttribute('aCol'), R = pts.geometry.getAttribute('aR'); for (let i = 0; i < P.count; i++) { if (want >= 0 && R.getX(i) !== want && i % 6) continue; v.fromBufferAttribute(P, i).applyMatrix4(pts.matrixWorld).applyMatrix4(this.camera.matrixWorldInverse); const z = v.z, nx = (A[0] * v.x + A[8] * z) / -z, ny = (A[5] * v.y + A[9] * z) / -z; v.set((-z * (nx + B[8])) / B[0], (-z * (ny + B[9])) / B[5], z).applyMatrix4(cam.matrixWorld); out.push(v.x, v.y, v.z); col.push(C.getX(i), C.getY(i), C.getZ(i)); } }
    return { p: new Float32Array(out), c: new Float32Array(col) };
  }
  private lights() {
    const s = this.scene; this.relight(); (s as any).environmentIntensity = 0.62;
    const k = (this.key = new THREE.SpotLight('#eaf6ff', 165, 26, 0.6, 0.85, 2)); k.position.set(-4.2, 7.0, 6.4); k.target.position.set(0, 1.9, 0); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.02; k.shadow.radius = 5; k.shadow.camera.near = 3; k.shadow.camera.far = 18; s.add(k, k.target);
    const r = (this.rim = new THREE.DirectionalLight('#7fc8ff', 2.4)); r.position.set(4.5, 3.2, -5); s.add(r); const f = new THREE.DirectionalLight('#b8d8ff', 0.7); f.position.set(3, -2.6, 4); s.add(f);
  }
  /** Nothing moves by itself, so the engine may rest after a while. Breathing along with somebody isn't nothing. */
  get still() { return this.breath < 0 && this.burst === this.tBurst; }
  relight() { this.scene.environment = softEnv(engine.r, '#4f7f9c', '#a8d4ec', '#0c141c', 1.0); }
  /** Taking it apart never moves the camera. What doesn't fit next to the names and the panel gets smaller instead (see `fit`). */
  setOpen(o: boolean) {
    this.tOpen = o ? 1 : 0;
    this.tYaw = o ? 0 : -1.12;
    this.tPitch = o ? 0.04 : 0.1;
  }
  /** Where every part goes when it's taken apart. `e` runs from 0, all together, to 1. */
  private pose(e: number) {
    const g = this.groups;
    for (const [half, side] of [[g.lh, 1], [g.rh, -1]] as [THREE.Group, number][]) {
      half.position.set(side * 1.56 * e, 0.12 * e, -0.55 * e);
      half.rotation.y = side * 1.22 * e;
    }
    g.cb.position.set(0, -0.62 * e, 0.62 * e);
    g.cb.rotation.x = 0.35 * e;
    g.cb.scale.setScalar(1 - 0.06 * e);
    g.stem.position.set(0, -0.12 * e, 0.62 * e);
    for (const [name, [x, y, z]] of Object.entries(INSIDE)) for (const side of ['l', 'r'])
      g['deep_' + name + '_' + side]?.position.set((side === 'l' ? 1 : -1) * x * e, y * e, z * e);
  }
  /** Points all over the opened brain, to see how much room it needs. */
  private outline: THREE.Vector3[] | null = null;
  private shape(): THREE.Vector3[] {
    if (this.outline) return this.outline;
    const out: THREE.Vector3[] = [];
    this.pose(1);
    for (const part of this.parts) {
      const at = part.pick.geometry.getAttribute('position');
      part.group.updateMatrix();
      for (let i = 0; i < at.count; i += 37) out.push(V().fromBufferAttribute(at, i).applyMatrix4(part.group.matrix));
    }
    return (this.outline = out);
  }
  /**
   * How big the opened brain can be so that all of it fits in the free part of the window. Worked out for the distance the game starts with,
   * not for the zoom the player chose, so zooming in still makes it bigger.
   */
  private fitted = 1;
  private fittedFor = '';
  private fit(): number {
    const now = [this.tRoom, engine.w, engine.h].map(q => q.toFixed(3)).join();
    if (now === this.fittedFor) return this.fitted;
    this.fittedFor = now;
    const slope = Math.tan((this.camera.fov * Math.PI) / 360), away = this.auto * this.back(this.tRoom);
    const wide = slope * this.tRoom * 0.95, high = slope * (1 - 170 / engine.h);
    let k = 1;
    for (const p of this.shape()) {
      // how far this point may be from the middle, seen from where the camera is. Points that are far back never matter.
      const across = Math.abs(p.x) + wide * p.z, up = p.y + high * p.z;
      if (across > 0.1) k = Math.min(k, (wide * away) / across);
      if (p.y > 0 && up > 0.1) k = Math.min(k, (high * away - 0.4) / up);
    }
    return (this.fitted = clamp(k, 0.3, 1));
  }
  /** Narrow windows see it from further back. */
  private back(room: number) { return 1.06 * Math.max(1, 0.8 / room) * (engine.w / engine.h < 1 ? 1.45 : 1); }
  get isOpen() { return this.tOpen > 0.5; }
  setShift(x: number) { this.tShift = x; this.tRoom = 2; }
  /** Sits in the free part of the window, between these two edges in pixels, and backs off when that part is narrow. */
  private room = 2; private tRoom = 2; place(l: number, r: number) { this.tShift = 0.5 - (l + r) / 2 / engine.w; this.tRoom = Math.max(0.3, (r - l) / engine.h); }
  /** On the first screen the brain sits higher, clear of the title. */
  private rise = 0; private tRise = 0; lift(on: boolean) { this.tRise = on ? 1 : 0; if (on) { this.rise = 1; this.dist = 9.5; } }
  setHover(id: string | null) { this.hover = id; }
  /** Nobody has touched anything for a while: the turning slows down to nothing, just before the engine starts to rest. */
  private calmDown() { return 1 - ease(clamp((engine.quiet - 14000) / 5000)); }
  /**
   * What's under the pointer changes when the brain turns, not only when the pointer moves. The page sets this and gets told, so the label is
   * right after a drag, while it's still turning, and while it opens.
   */
  onUnder: ((id: string | null) => void) | null = null;
  private pointerAt: { x: number; y: number } | null = null;
  private was = [0, 0, 0, 0, 0];
  private asked = 0;
  private watch() {
    const at = (e: PointerEvent) => {
      const over = e.target === engine.canvas && e.pointerType !== 'touch';
      this.pointerAt = over ? { x: (e.clientX / engine.w) * 2 - 1, y: 1 - (e.clientY / engine.h) * 2 } : null;
    };
    addEventListener('pointermove', at, { passive: true });
    addEventListener('pointerup', at, { passive: true });
    document.addEventListener('pointerleave', () => (this.pointerAt = null));
  }
  private under() {
    const now = [this.yaw, this.pitch, this.open, this.dist * 0.1, this.shift], t = performance.now();
    if (!this.onUnder || !this.pointerAt || t - this.asked < 90 || now.every((v, i) => Math.abs(v - this.was[i]) < 0.004)) return;
    this.was = now;
    this.asked = t;
    this.root.updateMatrixWorld(true);
    this.onUnder(this.hit(this.pointerAt.x, this.pointerAt.y));
  }
  select(id: string | null) { const was = this.selected; this.selected = id; if (id) this.face(id); else if (was && this.mono && !this.isOpen) this.bestSide(); }
  face(id: string) { const r = REGIONS.find(x => x.id === id)!; const deep = (r.inside && id !== 'insula') || ['cingulate', 'precuneus'].includes(id); if (deep && !this.isOpen) { this.setOpen(true); } else if (!deep && this.isOpen && id !== 'brainstem' && id !== 'cerebellum') this.setOpen(false); if (this.isOpen) { this.tYaw = 0; this.tPitch = 0.03; return; }
    const p = this.pins.find(x => x.region === id && !x.open && (x.side === 'l' || x.side === 'm')) || this.pins.find(x => x.region === id)!; const d = p.nor.clone().lerp(p.pos.clone().normalize(), 0.5).normalize(); this.tYaw = -Math.atan2(d.x, d.z) + 0.22; while (this.tYaw - this.yaw > Math.PI) this.tYaw -= Math.PI * 2; while (this.tYaw - this.yaw < -Math.PI) this.tYaw += Math.PI * 2; this.tPitch = clamp(Math.asin(clamp(d.y, -1, 1)) * 0.6, -0.35, 0.6); }
  pointer(type: 'down' | 'move' | 'up', dx: number, dy: number) { this.lastTouch = performance.now(); if (type === 'down') { this.drag = true; this.vy = this.vp = 0; } else if (type === 'up') this.drag = false; else if (this.drag) { this.tYaw = this.tPitch = null; const k = this.isOpen ? 0.003 : 0.0068; this.yaw += dx * k; this.pitch = clamp(this.pitch + dy * 0.005, -0.7, 0.9); this.vy = dx * k * 40; this.vp = dy * 0.005 * 30; } }
  /** How far back the player wants to be. 0 until they zoom for the first time. After that nothing else moves it: not taking it apart, not opening an area. */
  user = 0; static NEAR = 5; static FAR = 20; private get tDist() { return this.tRise ? 9.5 : this.user || this.auto; }
  zoom(d: number) { this.setDist(this.tDist * (1 + d * 0.0011)); }
  private setDist(x: number) { this.user = clamp(x, BrainView.NEAR, BrainView.FAR); this.lastTouch = performance.now(); }
  /** The same thing as a slider: 0 is far away, 1 is close up. */
  get closeness() { return 1 - Math.log(this.tDist / BrainView.NEAR) / Math.log(BrainView.FAR / BrainView.NEAR); }
  set closeness(x: number) { this.setDist(BrainView.NEAR * Math.pow(BrainView.FAR / BrainView.NEAR, 1 - clamp(x))); }
  /** Region under a point in normalised device coordinates. */
  hit(x: number, y: number): string | null { this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); this.ray.layers.set(5); (this.ray as any).firstHitOnly = true; const hs = this.ray.intersectObjects(this.parts.map(p => p.pick), false); if (!hs.length) return null; hs.sort((a, b) => a.distance - b.distance); const p = this.parts.find(q => q.pick === hs[0].object)!, f = hs[0].face!; const l = [p.lab[f.a], p.lab[f.b], p.lab[f.c]]; const k = l[0] === l[1] || l[0] === l[2] ? l[0] : l[1]; return k < NR ? REGIONS[k].id : null; }
  project(p: Pin): { x: number; y: number; vis: number } { const w = p.pos.clone().applyMatrix4(p.parent.matrixWorld), n = p.nor.clone().transformDirection(p.parent.matrixWorld), v = this.camera.position.clone().sub(w).normalize(); const vis = n.dot(v); w.project(this.camera); return { x: (w.x * 0.5 + 0.5) * engine.w, y: (-w.y * 0.5 + 0.5) * engine.h, vis }; }
  update(dt: number, t: number) {
    this.ghost(this.selected); this.ghostU.uK.value = lerp(this.ghostU.uK.value, this.selected ? 1 - this.burst : 0, 1 - Math.exp(-dt * 4));
    const k = 1 - Math.exp(-dt * 4.2); this.open = lerp(this.open, this.tOpen, 1 - Math.exp(-dt * 3.1)); const e = ease(clamp(this.open)); this.shift = lerp(this.shift, this.tShift, k); this.dist = lerp(this.dist, this.tDist, k); this.intro = Math.min(1, this.intro + dt / 2.4);
    if (this.tYaw !== null) this.yaw = lerp(this.yaw, this.tYaw, k * 0.9); if (this.tPitch !== null) this.pitch = lerp(this.pitch, this.tPitch, k * 0.9); if (!this.drag && this.tYaw === null) { this.yaw += this.vy * dt; this.pitch = clamp(this.pitch + this.vp * dt, -0.7, 0.9); this.vy *= Math.exp(-dt * 3); this.vp *= Math.exp(-dt * 4); }
    if (this.autoSpin && !this.mono && !this.drag && !this.selected && !this.hover && this.open < 0.05 && performance.now() - this.lastTouch > 4500) { if (this.tYaw !== null && Math.abs(this.tYaw - this.yaw) < 0.02) this.tYaw = null; if (this.tYaw === null) this.yaw += dt * 0.11 * this.calmDown(); }
    const br = this.breath; this.bs = lerp(this.bs, br >= 0 ? 0.93 + br * 0.12 : 1, br >= 0 ? 0.5 : k); /* from farther away there's more room again */ const room = Math.sqrt(Math.max(1, this.dist / this.auto)); this.size = lerp(this.size, this.tOpen ? Math.min(1, this.fit() * room) : 1, k); this.root.scale.setScalar(this.bs * lerp(1, this.size, e)); (this.scene as any).environmentIntensity = lerp((this.scene as any).environmentIntensity, br >= 0 ? 0.3 + br * 0.8 : 0.62, br >= 0 ? 0.3 : k); this.root.rotation.set(this.pitch, this.yaw, 0, 'XYZ'); const bob = Math.sin(t * 0.7) * 0.012; this.root.position.y = 1.98 + bob + e * (0.28 - (1 - this.size) * 0.8);
    this.pose(e);
    this.under();
    const act = this.hover || this.selected; REGIONS.forEach((r, i) => { const on = r.id === act, sel = r.id === this.selected; const f = 1 - Math.exp(-dt * 9); U.uGlow.value[i] = lerp(U.uGlow.value[i], on ? 1 : 0, f); U.uLift.value[i] = lerp(U.uLift.value[i], on ? 0.055 : sel ? 0.04 : 0, f); U.uDim.value[i] = lerp(U.uDim.value[i], act && !on ? (this.selected ? 0.8 : 0.5) : 0, f * 0.6); }); U.uDim.value[NR] = lerp(U.uDim.value[NR], act ? 0.6 : 0, 0.1); U.uTime.value = t;
    const reg = act && REGIONS.find(r => r.id === act); U.uMono.value = lerp(U.uMono.value, this.mono ? 1 : 0, k); this.lowT.copy(this.baseLow); if (reg) this.lowT.lerp(this.hue(reg), 0.26); this.midT.copy(this.baseMid); if (reg) this.midT.lerp(this.hue(reg), 0.07); const tint = this.halo.beam.uniforms.uCol.value as THREE.Color; tint.lerp(reg ? this.hue(reg) : new THREE.Color('#9fdcff'), k * 0.5); this.floor.u.uCol.value.copy(tint); this.floor.u.uTime.value = t; this.motes.u.uC.value.copy(tint).lerp(new THREE.Color('#ffffff'), 0.4); this.scan += dt * 0.42; U.uScan.value = 0.4 + (this.scan % 3.4) * 1.35; this.burst = Math.abs(this.tBurst - this.burst) < 0.004 ? this.tBurst : this.burst + Math.sign(this.tBurst - this.burst) * Math.min(Math.abs(this.tBurst - this.burst), dt * (this.tBurst ? 4.6 : 1.5)); U.uSolid.value = clamp(1 - this.burst); this.su.uOn.value = clamp(this.burst * 1.3); this.su.uPx.value = engine.r.getPixelRatio(); this.halo.beam.uniforms.uK.value = (1 - this.burst) * (1 + 0.6 * Math.max(0, br)); this.sky.u.uLow.value.lerp(this.lowT, k * 0.6); this.sky.u.uMid.value.lerp(this.midT, k * 0.6); this.motes.u.uT.value = t;
    const io = ease(this.intro); this.room = lerp(this.room, this.tRoom, k); const d = this.dist * this.back(this.room) + (1 - io) * 5; this.camera.position.set(0, 2.36 + (1 - io) * 0.9, d); this.camera.lookAt(0, 1.86, 0); const sx = this.shift * engine.w; this.rise = lerp(this.rise, this.tRise, k * 0.6); this.camera.setViewOffset(engine.w, engine.h, sx, engine.h * 0.12 * this.rise, engine.w, engine.h); this.key.intensity = 165 * (0.25 + 0.75 * io); this.focus.set(0, 2, this.isOpen ? 0.6 : 1.0);
  }
  dispose() { this.camera.clearViewOffset(); }
}
