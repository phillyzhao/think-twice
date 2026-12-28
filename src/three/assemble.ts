import * as THREE from 'three';
import { clamp, rng } from '../core/dom';

/**
 * The simulation builds rooms out of points. Three pieces work together: - reveal(): every surface can be switched on
 * along a moving front, with a bright edge, and turns into points of light past the set's limits - sample(): a colored
 * point cloud of a room, taken from its real surfaces, like a scan - Swarm: flies those points from the brain (or from
 * nowhere) into place, and away again
 */
export const RV = {
  uRv: { value: 99 },
  uRvC: { value: new THREE.Vector3() },
  uRvCol: { value: new THREE.Color('#8fe3ff') },
  /**
   * How far the built part of the room reaches from uRvMid (width, height, depth), and how much of that edge has come
   * loose.
   */
  uRvBox: { value: new THREE.Vector4(99, 99, 99, 0) },
  uRvMid: { value: new THREE.Vector3() },
  uRvTime: { value: 0 },
  /**
   * 1 indoors: what comes loose goes dark and fills with points of light. 0 outdoors: you see the sky between the
   * points.
   */
  uRvIn: { value: 1 },
};

/** How many people can have their own soft light at once. */
export const FACES = 6;

/**
 * People share the room's clock and colors, but have their own front, and a soft light on every face that only touches
 * people.
 */
export const RVP = {
  uRv: { value: 99 },
  uRvC: RV.uRvC,
  uRvCol: RV.uRvCol,
  uRvBox: { value: new THREE.Vector4(99, 99, 99, 0) },
  uRvMid: RV.uRvMid,
  uRvTime: RV.uRvTime,
  /** Where each head is, and how strong its light is (w). */
  uFaceP: { value: Array.from({ length: FACES }, () => new THREE.Vector4(0, -99, 0, 0)) },
  /** Where each of those lights stands, and how light that person's skin is (w). */
  uFaceL: { value: Array.from({ length: FACES }, () => new THREE.Vector4(0, 2, 3, 0.4)) },
  uFaceC: { value: new THREE.Color('#fff1e0') },
  uFaceK: { value: 1 },
};

/**
 * What's outside a window only shows through the window. Up to four openings, all in one wall: (left, right, bottom,
 * top).
 */
export const RVO = {
  uGapZ: { value: 0 },
  uGap: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uOutK: { value: 1 },
  uVoid: { value: new THREE.Color('#060a0f') }
};

type Uniforms = Record<string, { value: any }>;
/**
 * set: part of the room. person: somebody in it. thing: something that was shown, with its own clock. outside: behind a
 * window.
 */
export type Kind = 'set' | 'person' | 'thing' | 'outside';
const VARYING = 'varying vec3 vRv;\n';

const WORLD_POS = `
  { vec4 rvq = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  rvq = instanceMatrix * rvq;
  #endif
  vRv = (modelMatrix * rvq).xyz; }`;

const HASH = `
float rvH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`;

/** What each kind declares, what it throws away or marks first, and how that ends up in the color. */
const PARTS: Record<Kind, { pars: string; clip: string; light?: string; color: string; wet?: boolean }> = {
  set: {
    pars: `varying vec3 vRv; uniform float uRv, uRvTime, uRvIn; uniform vec3 uRvC, uRvCol, uRvMid; uniform vec4 uRvBox; float rvE = 0., rvTurn = 0., rvT = 0., rvDot = 0., rvN = 0.;${HASH}`,
    clip: `
  if (uRv < 60.) { float rvn = rvH(floor(vRv * 34.)); float k = uRv - (length((vRv - uRvC) * vec3(.62, 1., .62)) + rvn * .55); if (k < 0.) discard; rvE = smoothstep(.55, 0., k); }
  if (uRvBox.w > 0.) {
    float e = length((vRv - uRvMid) / uRvBox.xyz), lo = 1. - uRvBox.w;
    if (e > lo) {
      /* The room comes apart into light: every little patch of a surface turns into one glowing point, the outer ones first. */
      rvT = (e - lo) / uRvBox.w; vec3 gn = abs(cross(dFdx(vRv), dFdy(vRv)));
      vec2 q = gn.y > gn.x && gn.y > gn.z ? vRv.xz : gn.x > gn.z ? vRv.zy : vRv.xy; q = q * 23. + vec2(sin(uRvTime * .23), cos(uRvTime * .19)) * .22 * rvT;
      vec2 id = floor(q); float n = rvN = rvH(vec3(id, 3.)); vec2 off = (vec2(rvH(vec3(id, 7.)), rvH(vec3(id, 11.))) - .5) * .5;
      float d = length(fract(q) - .5 - off * smoothstep(0., .7, rvT)), big = mix(.3, .15, smoothstep(.2, 1.1, rvT)) * (.7 + .6 * n);
      rvTurn = smoothstep(n * .8, n * .8 + .2, rvT); rvDot = (smoothstep(big, big * .45, d) * 1.7 + exp(-d * d * 14.) * .3) * (.75 + .25 * sin(uRvTime * 2.1 + n * 60.)) * (1. - smoothstep(1.05, 1.5, rvT) * step(.3, n));
      if (rvDot < .12 && (uRvIn < .5 ? rvTurn > .5 : rvT > 1.05)) discard;
    }
  }`,
    color: `
  if (rvT > 0.) { vec3 lite = mix(uRvCol, vec3(1.), .2), was = gl_FragColor.rgb;
    /* Indoors: the surface sinks into the dark, evenly, and the points light up on it one by one, like windows in the evening. */
    float dark = smoothstep(0., .62, rvT), on = smoothstep(rvN * .5 + .04, rvN * .5 + .24, rvT);
    vec3 inside = mix(was, was * .06 + uRvCol * .035, dark) + lite * rvDot * on * (.3 + .7 * dark);
    /* Outdoors: every patch becomes a point, and you see the sky in between. */ vec3 outside = mix(was, uRvCol * .035 + lite * rvDot, rvTurn);
    gl_FragColor.rgb = mix(outside, inside, uRvIn); gl_FragColor.a = max(gl_FragColor.a, mix(rvTurn, on * rvDot, uRvIn)); }
  gl_FragColor.rgb += uRvCol * rvE * rvE * 2.2;`
  },
  person: {
    pars: `varying vec3 vRv; varying float vWet; uniform float uRv, uFaceK; uniform vec3 uRvCol, uFaceC; uniform vec4 uFaceP[${FACES}], uFaceL[${FACES}]; float rvE = 0.;${HASH}`,
    clip: `
  if (uRv < 60.) { float rvn = rvH(floor(vRv * 90.)); float k = uRv - (vRv.y * 1.35 + rvn * .1); if (k < 0.) discard; rvE = smoothstep(.16, 0., k); }`,
    /* A soft light from the front for each face. It wraps around, fades out below the chest, and never touches the room. */ light: `
  if (uFaceK > 0.) { vec3 rvN = inverseTransformDirection(normal, viewMatrix); for (int i = 0; i < ${FACES}; i++) { vec4 h = uFaceP[i]; if (h.w <= 0.) continue;
    float near = 1. - smoothstep(.3, 1.02, length((vRv - h.xyz) * vec3(1., .82, 1.))); if (near <= 0.) continue;
    float wrap = clamp(dot(rvN, normalize(uFaceL[i].xyz - vRv)) * .6 + .4, 0., 1.);
    /* It's set for the skin. A white collar next to dark skin gets less of it, the way a camera would see it. */ float even = pow(clamp(uFaceL[i].w / max(dot(material.diffuseColor, vec3(.2126, .7152, .0722)), .01), 0., 1.), .8);
    reflectedLight.directDiffuse += material.diffuseColor * uFaceC * (h.w * uFaceK * near * wrap * wrap * even); } }`,
    color: '\n  gl_FragColor.rgb += uRvCol * rvE * rvE * 2.2;',
    wet: true
  },
  thing: {
    pars: `varying vec3 vRv; uniform float uSolid; uniform vec3 uRvCol; float rvE = 0.;${HASH}`,
    clip: `
  if (uSolid < .999) { float n = rvH(floor(vRv * 110.)); if (n > uSolid * 1.15 - .1) discard; rvE = smoothstep(.16, 0., uSolid * 1.15 - .1 - n) * (1. - uSolid * .7); }`,
    color: '\n  gl_FragColor.rgb += uRvCol * rvE * 1.3;'
  },
  outside: {
    pars: 'varying vec3 vRv; uniform float uGapZ, uOutK; uniform vec4 uGap[4]; uniform vec3 uVoid;',
    clip: `
  { vec3 ro = cameraPosition, rd = vRv - ro; float t = (uGapZ - ro.z) / rd.z; if (ro.z < uGapZ || t <= 0. || t > 1.) discard; vec2 q = (ro + rd * t).xy; bool seen = false;
    for (int i = 0; i < 4; i++) { vec4 g = uGap[i]; seen = seen || (q.x > g.x && q.x < g.y && q.y > g.z && q.y < g.w); } if (!seen) discard; }`,
    color: '\n  gl_FragColor.rgb = mix(uVoid, gl_FragColor.rgb, uOutK);'
  }
};

const UNIFORMS: Record<Kind, Uniforms> = { set: RV, person: RVP, thing: { uRvCol: RV.uRvCol }, outside: RVO };
const taught = new WeakSet<THREE.Material>();

/**
 * Teach one material to appear, disappear and come apart. Safe to call twice. `own` is for things, which each have
 * their own clock.
 */
export function teach(m: THREE.Material, kind: Kind, own?: Uniforms) {
  if (taught.has(m) || (m as any).isShaderMaterial || (m as any).isPointsMaterial || (m as any).isLineBasicMaterial)
    return;
  taught.add(m);
  const before = m.onBeforeCompile;
  const beforeKey = before ? before.toString() : '';
  const part = PARTS[kind];
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r);
    Object.assign(s.uniforms, UNIFORMS[kind], own);

    s.vertexShader =
      VARYING + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + WORLD_POS);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + part.pars)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + part.clip)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + part.color);
    if (part.wet) {
      // Wet cloth is darker and shines a little. Without the attribute every point is dry.
      s.vertexShader = ('attribute float wet;\nvarying float vWet;\n' + s.vertexShader).replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n  vWet = wet;'
      );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n  float soaked = smoothstep(.42, .56, vWet); diffuseColor.rgb *= mix(vec3(1.), vec3(.3, .27, .23), soaked);'
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .62, soaked);'
        );
    }
    if (part.light)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>' + part.light
      );
  };

  m.customProgramCacheKey = () => 'rv-' + kind + beforeKey;
  m.needsUpdate = true;
}

const each = (o: any, f: (m: THREE.Material) => void) => {
  if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) f(m);
};

export function reveal(root: THREE.Object3D, kind: Kind = 'set', own?: Uniforms) {
  root.traverse((o: any) => each(o, m => teach(m, kind, own)));
}

/**
 * A lamp close to a wall used to burn a hole into the picture. No light gets brighter than it is at about half a meter
 * away.
 */
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(
  'max( pow( lightDistance, decayExponent ), 0.01 )',
  'max( pow( lightDistance, decayExponent ), 0.32 )'
);
// ---------- scanning a room into points ----------
const area = new WeakMap<THREE.BufferGeometry, Float32Array>();
const pics = new WeakMap<any, { d: Uint8ClampedArray; w: number; h: number } | null>();

function cdf(g: THREE.BufferGeometry) { let a = area.get(g); if (a) return a; const P = g.getAttribute('position'), I = g.index; const n = (I ? I.count : P.count) / 3; a = new Float32Array(n); const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let s = 0; for (let i = 0; i < n; i++) { const [x, y, z] = I ? [I.getX(i * 3), I.getX(i * 3 + 1), I.getX(i * 3 + 2)] : [i * 3, i * 3 + 1, i * 3 + 2]; A.fromBufferAttribute(P, x); B.fromBufferAttribute(P, y).sub(A); C.fromBufferAttribute(P, z).sub(A); s += B.cross(C).length() * 0.5; a[i] = s; } area.set(g, a); return a; }

function picture(t: THREE.Texture | null | undefined) { if (!t?.image) return null; const im: any = t.image; let p = pics.get(im); if (p !== undefined) return p; try { const w = Math.min(96, im.width || 96), h = Math.min(96, im.height || 96); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, w, h); p = { d: x.getImageData(0, 0, w, h).data, w, h }; } catch { p = null; } pics.set(im, p); return p; }

export interface Cloud {
  p: Float32Array;
  c: Float32Array;
  n: number;
  box: THREE.Box3;
}

/**
 * Take `n` colored points off every surface in a group. Small things get more than their share, so props stay readable.
 */
export function sample(root: THREE.Object3D, n: number, seed = 1): Cloud {
  root.updateMatrixWorld(true);
  const r = rng(seed);
  const L: { m: THREE.Mesh; mat: any; a: Float32Array; w: number }[] = [];
  const S = new THREE.Vector3();
  let tot = 0;

  const take = (o: any) => {
    if (o.userData.noscan) return;
    // The view outside, and the merged copy of the room: it's all in here once already
    for (const c of o.children) take(c);
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry?.getAttribute('position')) return;

    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat || mat.isShaderMaterial || (mat.transparent && mat.opacity < 0.3 && !o.userData.scan)) return;

    const a = cdf(o.geometry);
    if (!a.length || !a[a.length - 1]) return;
    o.getWorldScale(S);

    const w = Math.pow(a[a.length - 1] * Math.pow(Math.abs(S.x * S.y * S.z) || 1, 2 / 3), 0.62);
    L.push({ m: o, mat, a, w });
    tot += w;
  };
  take(root);

  const p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  const box = new THREE.Box3();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), col = new THREE.Color();
  let k = 0, acc = 0;

  for (const l of L) { acc += l.w; const end = Math.min(n, Math.round((acc / tot) * n)); if (end <= k) continue; const g = l.m.geometry, P = g.getAttribute('position'), I = g.index, UV = g.getAttribute('uv'), T = l.a[l.a.length - 1], pic = picture(l.mat.map), base: THREE.Color = l.mat.color || col.set('#ffffff'); const rep = l.mat.map?.repeat;
    for (; k < end; k++) { const q = r() * T; let lo = 0, hi = l.a.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (l.a[m] < q) lo = m + 1; else hi = m; } const [x, y, z] = I ? [I.getX(lo * 3), I.getX(lo * 3 + 1), I.getX(lo * 3 + 2)] : [lo * 3, lo * 3 + 1, lo * 3 + 2]; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v; A.fromBufferAttribute(P, x).multiplyScalar(w).add(B.fromBufferAttribute(P, y).multiplyScalar(u)).add(C.fromBufferAttribute(P, z).multiplyScalar(v)).applyMatrix4(l.m.matrixWorld); p[k * 3] = A.x; p[k * 3 + 1] = A.y; p[k * 3 + 2] = A.z; box.expandByPoint(A);
      let R = base.r, G = base.g, Bl = base.b; if (pic && UV) { let tu = (UV.getX(x) * w + UV.getX(y) * u + UV.getX(z) * v) * (rep?.x ?? 1), tv = (UV.getY(x) * w + UV.getY(y) * u + UV.getY(z) * v) * (rep?.y ?? 1); tu -= Math.floor(tu); tv -= Math.floor(tv); if (l.mat.map.flipY !== false) tv = 1 - tv; const i = (Math.min(pic.h - 1, Math.floor(tv * pic.h)) * pic.w + Math.min(pic.w - 1, Math.floor(tu * pic.w))) * 4; col.setRGB(pic.d[i] / 255, pic.d[i + 1] / 255, pic.d[i + 2] / 255, THREE.SRGBColorSpace); R *= col.r; G *= col.g; Bl *= col.b; } c[k * 3] = Math.min(1, R); c[k * 3 + 1] = Math.min(1, G); c[k * 3 + 2] = Math.min(1, Bl); } }
  return { p: p.subarray(0, k * 3), c: c.subarray(0, k * 3), n: k, box };
}

// ---------- the swarm ----------
export class Swarm {
  pts: THREE.Points;
  private mat: THREE.ShaderMaterial;
  n = 0;
  private geo = new THREE.BufferGeometry();
  u = { uT: { value: 0 }, uFade: { value: 1 }, uTime: { value: 0 }, uTint: { value: new THREE.Color('#8fe3ff') }, uMix: { value: 0 }, uPx: { value: 1 }, uAmp: { value: 1 }, uLoose: { value: 0 }, uFringe: { value: 0 }, uMid: RV.uRvMid, uBox: RV.uRvBox, uSize: { value: 1 }, uUp: { value: 0 } };

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.u,
      vertexShader: `
      attribute vec3 aFrom, aCol, aInk; attribute float aS; uniform float uT, uTime, uPx, uAmp, uLoose, uFringe, uFade, uSize, uUp, uMix; uniform vec3 uTint, uMid; uniform vec4 uBox; varying vec3 vC; varying float vA;
      void main(){ float d = aS * .42 + length(position.xz) * .035; float k = clamp((uT * 1.75 - d) / .75, 0., 1.); k = k * k * (3. - 2. * k); vec3 p = mix(aFrom, position, k); float arc = sin(k * 3.14159);
        float a = aS * 61. + uTime * .5; p += arc * uAmp * vec3(sin(a * 1.3 + position.y * 2.), .55 + .5 * cos(a), cos(a * 1.7 + position.x * 2.)) * (.35 + .6 * fract(aS * 17.));
        float e = length((position - uMid) / uBox.xyz); float edge = smoothstep(.82 - uLoose * .16, 1., e); float w = fract(aS * 43.);
        p += (position - uMid) * vec3(1., .25, 1.) * uLoose * edge * w * .16 + vec3(sin(uTime * .4 + aS * 40.), sin(uTime * .3 + aS * 70.) * .6 + uLoose * w, cos(uTime * .37 + aS * 50.)) * (.006 + .05 * edge * uLoose); p.y += uUp * (1.2 + 3. * w) * (.2 + aS);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float tw = .8 + .2 * sin(uTime * 2.6 + aS * 90.); gl_PointSize = clamp(uPx * uSize * (1.05 + .95 * w) * (8. / max(.4, -mv.z)), 1.3 * uPx, 9. * uPx);
        float loose = clamp(uLoose * edge * 1.1, 0., .9); vC = mix(mix(mix(aInk, aCol, k), uTint, uMix) * (1. + .9 * arc), uTint * 1.25 + .06, loose) * tw; vA = max(uFade, uFringe * edge * (.35 + .65 * w)) * (1. - uUp * .9); }`,
      fragmentShader:
        'varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); if (d > .5 || vA < .01) discard; gl_FragColor = vec4(pow(max(vC, 0.), vec3(.78)) * 1.45 + .01, vA * smoothstep(.5, .3, d)); }'
    });

    this.pts = new THREE.Points(this.geo, this.mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 6;
  }

  /**
   * Points settle onto `c`. They start at `from` if given (flat xyz + colors), otherwise from a loose shell around the
   * room.
   */
  fill(c: Cloud, from: { p: Float32Array; c: Float32Array } | null, seed = 5) {
    const r = rng(seed), n = (this.n = c.n), F = new Float32Array(n * 3), K = new Float32Array(n * 3), S = new Float32Array(n); const m = from ? from.p.length / 3 : 0;
    for (let i = 0; i < n; i++) { S[i] = r(); if (from && m) { const j = Math.floor(r() * m) * 3; F[i * 3] = from.p[j]; F[i * 3 + 1] = from.p[j + 1]; F[i * 3 + 2] = from.p[j + 2]; K[i * 3] = from.c[j]; K[i * 3 + 1] = from.c[j + 1]; K[i * 3 + 2] = from.c[j + 2]; } else { const a = r() * Math.PI * 2, h = r(); const R = 5.5 + r() * 5; F[i * 3] = Math.cos(a) * R; F[i * 3 + 1] = -0.4 + h * 4.5; F[i * 3 + 2] = Math.sin(a) * R; K[i * 3] = c.c[i * 3]; K[i * 3 + 1] = c.c[i * 3 + 1]; K[i * 3 + 2] = c.c[i * 3 + 2]; } }
    this.geo.dispose(); const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(c.p, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(c.c, 3)); g.setAttribute('aFrom', new THREE.BufferAttribute(F, 3)); g.setAttribute('aInk', new THREE.BufferAttribute(K, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); this.pts.geometry = g;
  }

  clear() { this.geo.dispose(); this.geo = new THREE.BufferGeometry(); this.pts.geometry = this.geo; this.n = 0; this.pts.visible = false; }
}

/**
 * The empty room the simulation runs in: a dark floor with a measured grid that fades out, and a ring that travels when
 * something lands.
 */
export function gridFloor(size = 60) {
  const u = {
    uTime: { value: 0 },
    uCol: { value: new THREE.Color('#8fe3ff') },
    uK: { value: 1 },
    uPulse: { value: -1 },
    uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
    uBase: { value: new THREE.Color('#070b10') },
    /** 0: only the lines, on top of real ground. */
    uFill: { value: 1 },
  };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: u,
    vertexShader:
      'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
    varying vec3 vP; uniform float uTime, uK, uPulse, uFill; uniform vec3 uCol, uBase; uniform vec4 uHole; float line(vec2 p, float w){ vec2 g = abs(fract(p - .5) - .5) / fwidth(p); return 1. - min(min(g.x, g.y) / w, 1.); }
    void main(){ float r = length(vP.xz); float a = line(vP.xz, .9) * .13 + line(vP.xz / 5., 1.1) * .22; vec2 c = abs(fract(vP.xz / 5. - .5) - .5) * 5.; float x = step(max(c.x, c.y), .13) * step(min(c.x, c.y), .014); a = max(a, x * .9); float f = exp(-r * .13); float ring = uPulse >= 0. ? exp(-pow((r - uPulse * 16.) * 1.5, 2.)) * (1. - uPulse) : 0.; vec3 col = uCol * (a * f * (.9 + 5. * ring) + ring * .2 * f); float base = smoothstep(26., 6., r) * .9 * uFill; if (uHole.z > 0.) { vec2 h = abs(vP.xz - uHole.xy) / uHole.zw; if (max(h.x, h.y) < 1.) discard; } gl_FragColor = vec4(uBase * base + col * mix(1., uK, uFill), max(base, (a * f + ring * .25 * f) * mix(uK, 1., uFill))); }`
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -5;
  return { mesh, u };
}

export const cloudSize = (q: string) => clamp(q === 'high' ? 60000 : q === 'medium' ? 42000 : 20000, 8000, 60000);
