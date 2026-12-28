// Flattens the KayKit (CC0) glTF files into one compact file: data/models.bin.gz
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = path.join(root, '.work/kay');
const packs = { Furniture: ['f', 'furniturebits_texture.png'], 'City-Builder': ['c', 'citybits_texture.png'], Restaurant: ['r', 'restaurantbits_texture.png'] };
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = n => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]; };
const bufs = []; let off = 0; const put = a => { while (off % 4) { bufs.push(Buffer.alloc(1)); off++; } const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); const o = off; bufs.push(b); off += b.length; return o; };
const models = {}; const textures = {}; let tris = 0;
for (const [dir, [pre, tex]] of Object.entries(packs)) {
  textures[pre] = fs.readFileSync(path.join(src, dir, tex)).toString('base64');
  for (const f of fs.readdirSync(path.join(src, dir)).filter(f => f.endsWith('.gltf') && f[0] !== '.')) {
    const g = JSON.parse(fs.readFileSync(path.join(src, dir, f), 'utf8')); const bin = fs.readFileSync(path.join(src, dir, g.buffers[0].uri));
    const acc = i => { const a = g.accessors[i], bv = g.bufferViews[a.bufferView], n = NC[a.type], T = CT[a.componentType]; const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n * T.BYTES_PER_ELEMENT; const out = new Float64Array(a.count * n); const dv = new DataView(bin.buffer, bin.byteOffset); const rd = { 5121: 'getUint8', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32', 5120: 'getInt8', 5122: 'getInt16' }[a.componentType]; for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[rd](start + k * stride + c * T.BYTES_PER_ELEMENT, true); return out; };
    const P = [], N = [], U = [], I = [];
    const visit = (ni, m) => { const n = g.nodes[ni], w = mul(m, trs(n)); if (n.mesh !== undefined) for (const p of g.meshes[n.mesh].primitives) { const base = P.length / 3, pos = acc(p.attributes.POSITION), nor = acc(p.attributes.NORMAL), uv = p.attributes.TEXCOORD_0 !== undefined ? acc(p.attributes.TEXCOORD_0) : new Float64Array(pos.length / 3 * 2), idx = acc(p.indices);
      for (let k = 0; k < pos.length; k += 3) { const [x, y, z] = [pos[k], pos[k + 1], pos[k + 2]]; P.push(w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]); const [a, b, c] = [nor[k], nor[k + 1], nor[k + 2]]; const q = [w[0] * a + w[4] * b + w[8] * c, w[1] * a + w[5] * b + w[9] * c, w[2] * a + w[6] * b + w[10] * c]; const l = Math.hypot(...q) || 1; N.push(q[0] / l, q[1] / l, q[2] / l); }
      for (const v of uv) U.push(v); for (const v of idx) I.push(v + base); } for (const c of n.children || []) visit(c, w); };
    const id = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; for (const r of g.scenes[g.scene || 0].nodes) visit(r, id);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; P.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
    const nv = P.length / 3, p16 = new Uint16Array(P.length), n8 = new Int8Array(P.length), u16 = new Uint16Array(U.length); P.forEach((v, i) => p16[i] = Math.round((v - lo[i % 3]) / ((hi[i % 3] - lo[i % 3]) || 1) * 65535)); N.forEach((v, i) => n8[i] = Math.round(v * 127)); U.forEach((v, i) => u16[i] = Math.round(Math.min(1, Math.max(0, v)) * 65535));
    if (nv > 65535) throw new Error('too big ' + f); const ix = new Uint16Array(I); tris += I.length / 3;
    models[pre + '_' + f.slice(0, -5)] = { nv, ni: ix.length, lo: lo.map(x => +x.toFixed(4)), hi: hi.map(x => +x.toFixed(4)), p: put(p16), n: put(n8), u: put(u16), i: put(ix) };
  }
}
const h = Buffer.from(JSON.stringify({ models })); const len = Buffer.alloc(4); len.writeUInt32LE(h.length); let head = Buffer.concat([len, h]); while (head.length % 4) head = Buffer.concat([head, Buffer.alloc(1)]);
const gz = zlib.gzipSync(Buffer.concat([head, ...bufs]), { level: 9 }); fs.writeFileSync(path.join(root, 'data/models.bin.gz'), gz); fs.writeFileSync(path.join(root, 'data/textures.json'), JSON.stringify(textures));
console.log(Object.keys(models).length, 'models', tris, 'tris, gz', gz.length); console.log(Object.entries(models).map(([k, m]) => `${k} ${m.hi.map((x, i) => (x - m.lo[i]).toFixed(1)).join('x')}`).join(' | '));
