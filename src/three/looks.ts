import * as THREE from 'three';
import { rng } from '../core/dom';

/** The sky and the light at each time of day. */
export interface Mood {
  sky: [string, string, string];
  key: string;
  ki: number;
  env: [string, string, string];
  ei: number;
  rim: string;
  ri: number;
  pos: [number, number, number];
  glass: [string, string, string];
}

export const OUT: Record<string, Mood> = {
  morning: {
    sky: ['#6fa9c9', '#bfdde0', '#ffe3b8'],
    key: '#ffe3ba',
    ki: 2.7,
    env: ['#a9cfe2', '#ffe9cc', '#8d8a70'],
    ei: 0.85,
    rim: '#cfeaf5',
    ri: 0.8,
    pos: [-4.4, 3.6, 4.6],
    glass: ['#dff0f4', '#ffeccb', '#fff6e2']
  },
  day: {
    sky: ['#4f97c6', '#a5d2e4', '#eef0de'],
    key: '#fff3e0',
    ki: 3.0,
    env: ['#8fc3e2', '#eef2e6', '#87906a'],
    ei: 0.95,
    rim: '#d9f0fa',
    ri: 0.7,
    pos: [-3.4, 6, 4.8],
    glass: ['#cfe8f4', '#eaf4f4', '#ffffff']
  },
  golden: {
    sky: ['#4a7193', '#e2a68a', '#ffc873'],
    key: '#ffbd78',
    ki: 3.0,
    env: ['#7f97ad', '#ffcf9a', '#8a6f4d'],
    ei: 0.8,
    rim: '#ffb0a0',
    ri: 1.1,
    pos: [-5.4, 3.0, 4.4],
    glass: ['#ffd9a0', '#ffc37a', '#ffe6bd']
  },
  dusk: {
    sky: ['#262c52', '#87597f', '#f0916c'],
    key: '#ffab8c',
    ki: 1.8,
    env: ['#50558a', '#e09a86', '#4f4650'],
    ei: 0.65,
    rim: '#8f9ae0',
    ri: 1.2,
    pos: [-5, 3.2, 4.6],
    glass: ['#5a4f82', '#b56f86', '#f09a78']
  },
  evening: {
    sky: ['#121a38', '#2f3d68', '#94646f'],
    key: '#ffd6a6',
    ki: 1.35,
    env: ['#33436f', '#6f6a80', '#3a3540'],
    ei: 0.55,
    rim: '#7f9be0',
    ri: 1.2,
    pos: [-3.6, 4.2, 4.8],
    glass: ['#1c2850', '#33426f', '#6f5a78']
  },
  night: {
    sky: ['#070c1a', '#131e3c', '#2c3b5c'],
    key: '#ffd0a0',
    ki: 1.0,
    env: ['#1f2c52', '#3a4468', '#262430'],
    ei: 0.42,
    rim: '#6f93e6',
    ri: 1.35,
    pos: [-3.4, 4.2, 5],
    glass: ['#0a1228', '#16224a', '#2a3862']
  }
};

const cache = new Map<string, THREE.Texture>();

export function canvasTex(key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): THREE.CanvasTexture {
  let t = cache.get(key) as THREE.CanvasTexture; if (t) return t; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; cache.set(key, t); return t;
}

export const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

export function planks(color = '#6b4a34', rows = 10, seed = 3) {
  return canvasTex(`planks${color}${rows}${seed}`, 1024, 1024, (x, w, h) => { const r = rng(seed); const ph = h / rows; for (let i = 0; i < rows; i++) { let ox = -r() * 400; while (ox < w) { const len = 300 + r() * 420; const l = 0.82 + r() * 0.3; const c = new THREE.Color(color).multiplyScalar(l); x.fillStyle = '#' + c.getHexString(); x.fillRect(ox, i * ph, len, ph); x.globalAlpha = 0.11; for (let k = 0; k < 14; k++) { x.strokeStyle = r() > 0.5 ? '#1a0e08' : '#ffe2bf'; x.lineWidth = 1 + r() * 2; const y = i * ph + r() * ph; x.beginPath(); x.moveTo(ox, y); x.bezierCurveTo(ox + len * 0.3, y + r() * 8 - 4, ox + len * 0.7, y + r() * 8 - 4, ox + len, y + r() * 4 - 2); x.stroke(); } x.globalAlpha = 0.55; x.fillStyle = '#150c08'; x.fillRect(ox + len - 2, i * ph, 2.5, ph); x.globalAlpha = 1; ox += len; } x.fillStyle = 'rgba(18,10,6,.6)'; x.fillRect(0, i * ph, w, 2.5); } });
}

export function grain(key: string, base: string, amt = 0.05, seed = 5) { return canvasTex('grain' + key + base + amt, 256, 256, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); const d = x.getImageData(0, 0, w, h), r = rng(seed); for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * 255 * amt; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0); }); }

/**
 * The far background: a sky outdoors, near-dark indoors. With uHaze on, the ground fades into the sky instead of into
 * the dark.
 */
export function cyc(top: string, mid: string, low: string, radius = 40) {
  const u = {
    uTop: { value: new THREE.Color(top) },
    uMid: { value: new THREE.Color(mid) },
    uLow: { value: new THREE.Color(low) },
    uK: { value: 1 },
    uVoid: { value: new THREE.Color('#060a0f') },
    uStars: { value: 0 },
    uTime: { value: 0 },
    uHaze: { value: 0 },
    /** How much cloud, and what color. */
    uCloud: { value: 0 },
    uCloudC: { value: new THREE.Color('#ffffff') },
    uMoon: { value: 0 },
  };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: u,
    vertexShader:
      'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uTop, uMid, uLow, uVoid, uCloudC; uniform float uK, uStars, uTime, uHaze, uCloud, uMoon;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){
        vec3 d = normalize(vP); float y = d.y; vec3 c = mix(uLow, uMid, smoothstep(-.02, .24, y)); c = mix(c, uTop, smoothstep(.16, .78, y));
        c *= mix(mix(.62, 1., smoothstep(-.35, .02, y)), 1., uHaze);
        if (uCloud > 0. && y > 0.) { vec2 q = d.xz / (y + .14) * 1.1 + vec2(uTime * .006, 0.); float f = n2(q) * .5 + n2(q * 2.1 + 3.) * .28 + n2(q * 4.3 + 7.) * .15; c = mix(c, uCloudC, smoothstep(.46, .78, f) * uCloud * smoothstep(.0, .16, y)); }
        vec2 g = floor(vec2(atan(d.x, d.z) * 90., y * 90.)); float s = step(.9965, h(g)) * smoothstep(.12, .5, y); c += uStars * s * (.6 + .4 * sin(uTime * 1.7 + h(g + 3.) * 40.));
        if (uMoon > 0.) { float a = acos(clamp(dot(d, normalize(vec3(-.5, .3, -1.))), -1., 1.)); c = mix(c, vec3(.93, .93, .86), smoothstep(.034, .03, a) * uMoon); c += vec3(.28, .33, .42) * exp(-a * 9.) * uMoon * .5; }
        c += (h(gl_FragCoord.xy) - .5) * .012; gl_FragColor = vec4(mix(uVoid + max(0., .09 - y * y) * .12 * vec3(.5, .8, 1.), c, uK), 1.);
      }`
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, u };
}

let envs = new Map<string, THREE.Texture>();
/** The graphics chip was reset, and everything that had been drawn on it is gone. */
export const forgetEnvs = () => envs.clear();

export function softEnv(r: THREE.WebGLRenderer, sky: string, horizon: string, ground: string, k = 1) {
  const key = sky + horizon + ground + k; let t = envs.get(key); if (t) return t; const s = new THREE.Scene(); const c = cyc(sky, horizon, horizon, 10); s.add(c.mesh); c.u.uK.value = k; const g = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: ground })); g.rotation.x = -Math.PI / 2; g.position.y = -1.4; s.add(g);
  const p = new THREE.PMREMGenerator(r); t = p.fromScene(s, 0.04).texture; p.dispose(); envs.set(key, t); return t;
}

export function dust(n = 220, box = [8, 5, 6]) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); const r = rng(9); for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * box[0]; p[i * 3 + 1] = r() * box[1]; p[i * 3 + 2] = (r() - 0.5) * box[2]; s[i] = r(); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const u = { uT: { value: 0 }, uC: { value: new THREE.Color('#ffe3b8') }, uH: { value: box[1] } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute float aS; uniform float uT,uH; varying float vA; void main(){ vec3 p = position; p.x += sin(uT*.17+aS*40.)*.35; p.y = mod(p.y + uT*(.02+.03*aS), uH); p.z += cos(uT*.13+aS*30.)*.3; vec4 q = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = (1.2+2.6*aS)*(6./max(1.,-q.z)); vA = .16+.3*sin(uT*.6+aS*50.)*sin(uT*.31+aS*20.); }', fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(uC, max(0.,vA)*smoothstep(.5,.1,d)); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return { pts, u };
}
