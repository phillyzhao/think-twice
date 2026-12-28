import * as THREE from 'three';
const A: any = (window as any).__A;
export async function gunzip(b64: string): Promise<ArrayBuffer> {
  const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const s = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')); return new Response(s).arrayBuffer();
}
export let content: { scenes: any[]; packs: any } = null as any;
export const voices: Record<string, any> = A.voices || {}; /** Crowd noise, as small sound files. */ export const walla: Record<string, string> = A.walla || {}; /** Real recordings: doors, phones, a crying baby (scripts/sfx.py). */ export const recorded: Record<string, string> = A.sfx || {};
/** The instruments (scripts/notes.py): one sound file each, and which note starts where. */
export const notes: Record<string, { audio: string; click: number; notes: number[][] }> = A.notes || {};
/** Background loops: traffic, birds, the inside of a bus (scripts/rooms.py). `loop` is where it starts over, in seconds. */
export const rooms: Record<string, { audio: string; loop: [number, number] }> = A.rooms || {};
let modelBuf: ArrayBuffer, modelHead: any; const geoCache = new Map<string, THREE.BufferGeometry>();
export let brainRaw: ArrayBuffer;
const texImg: Record<string, HTMLImageElement> = {};
export async function loadAll(progress: (p: number) => void) {
  const c = await gunzip(A.content); content = JSON.parse(new TextDecoder().decode(c)); progress(0.3);
  brainRaw = await gunzip(A.brain); progress(0.6);
  modelBuf = await gunzip(A.models); const n = new DataView(modelBuf).getUint32(0, true); modelHead = JSON.parse(new TextDecoder().decode(new Uint8Array(modelBuf, 4, n))); modelHead.base = Math.ceil((4 + n) / 4) * 4; progress(0.8);
  await Promise.all(Object.entries(A.textures).map(async ([k, v]) => { const i = new Image(); i.src = 'data:image/png;base64,' + v; await i.decode(); texImg[k] = i; }));
  { const { initReader } = await import('./reader'); await initReader(A.reader); }
  A.content = A.brain = A.models = A.reader = null; progress(1);
}
export const hasModel = (n: string) => !!modelHead.models[n];
export function modelGeo(name: string): THREE.BufferGeometry {
  let g = geoCache.get(name); if (g) return g; const m = modelHead.models[name]; if (!m) throw new Error('no model ' + name); const b = modelHead.base;
  const q = new Uint16Array(modelBuf, b + m.p, m.nv * 3), pos = new Float32Array(m.nv * 3); for (let i = 0; i < pos.length; i++) { const k = i % 3; pos[i] = m.lo[k] + (q[i] / 65535) * (m.hi[k] - m.lo[k]); }
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(modelBuf.slice(b + m.n, b + m.n + m.nv * 3)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(modelBuf.slice(b + m.u, b + m.u + m.nv * 4)), 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(modelBuf.slice(b + m.i, b + m.i + m.ni * 2)), 1)); geoCache.set(name, g); return g;
}
/** KayKit textures are swatch sheets, so a set can be repainted by moving hue families. */
export type Paint = Partial<Record<'blue' | 'yellow' | 'wood' | 'green' | 'red' | 'white', string>>;
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function packMaterial(pack: string, paint: Paint = {}): THREE.MeshStandardMaterial {
  const key = pack + JSON.stringify(paint); let m = matCache.get(key); if (m) return m;
  const im = texImg[pack], c = document.createElement('canvas'); const S = 512; c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S), p = d.data; const tgt: any = {}; for (const [k, v] of Object.entries(paint)) { const h = { h: 0, s: 0, l: 0 }; new THREE.Color(v).getHSL(h, THREE.SRGBColorSpace); tgt[k] = h; }
  const col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < p.length; i += 4) {
    col.setRGB(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace); const H = hsl.h * 360; let fam = '';
    if (hsl.s < 0.14 || hsl.l > 0.93) fam = hsl.l > 0.62 ? 'white' : ''; else if (H > 180 && H < 250) fam = 'blue'; else if (H > 75 && H <= 180) fam = 'green'; else if (H > 34 && H <= 75) fam = 'yellow'; else if (hsl.s > 0.62 && hsl.l > 0.42 && (H < 12 || H > 345)) fam = 'red'; else if (H <= 34 || H > 345) fam = 'wood';
    const t = tgt[fam]; if (t) { const base = fam === 'wood' ? 0.42 : fam === 'white' ? 0.9 : 0.58; col.setHSL(t.h, t.s * 0.95, Math.min(0.97, Math.max(0.03, t.l + (hsl.l - base) * 0.75)), THREE.SRGBColorSpace); } else { hsl.s *= 0.82; col.setHSL(hsl.h, hsl.s, hsl.l * 0.96, THREE.SRGBColorSpace); }
    const o = col.getRGB({} as any, THREE.SRGBColorSpace) as any; p[i] = o.r * 255; p[i + 1] = o.g * 255; p[i + 2] = o.b * 255;
  }
  x.putImageData(d, 0, 0); const tx = new THREE.CanvasTexture(c); tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.82, metalness: 0 }); matCache.set(key, m); return m;
}
