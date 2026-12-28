// node scripts/extra/reader_wasm.mjs   assembles the one inner loop the reader's model needs, C += A x B, as WebAssembly with SIMD (4 numbers at a time), checks it, and prints it in base64.
// The result is the string MUL in src/core/encoder.ts. Written out by hand so nobody needs a compiler: every line below is one instruction.
const u = n => { const b = []; do { let x = n & 127; n >>>= 7; if (n) x |= 128; b.push(x); } while (n); return b; }, vec = L => [...u(L.length), ...L.flat()], sec = (id, b) => [id, ...u(b.length), ...b], str = s => vec([...s].map(c => [c.charCodeAt(0)]));
const I32 = 0x7f, V128 = 0x7b, get = i => [0x20, i], set = i => [0x21, i], tee = i => [0x22, i], num = n => [0x41, ...u(n)], add = [0x6a], sub = [0x6b], loop = [0x03, 0x40], end = [0x0b], again = d => [0x0d, d], below = [0x49];
const load = (at = 0) => [0xfd, 0x00, 4, ...u(at)], store = (at = 0) => [0xfd, 0x0b, 4, ...u(at)], spread = at => [0xfd, 0x09, 2, ...u(at)], fadd = [0xfd, 0xe4, 0x01], fmul = [0xfd, 0xe6, 0x01];
// mul(n, k, m, A, B, C): A is n x k, B is k x m, C is n x m, row by row, all 32-bit floats. k and m are multiples of 4. C has to start at zero
const [n, , , A, B, C] = [0, 1, 2, 3, 4, 5], k = 1, m = 2, p = 6, b0 = 7, b1 = 8, b2 = 9, b3 = 10, j = 11, x0 = 12, x1 = 13, x2 = 14, x3 = 15;
const cell = at => [...get(C), ...get(j), ...add, ...get(C), ...get(j), ...add, ...load(at), ...get(x0), ...get(b0), ...get(j), ...add, ...load(at), ...fmul, ...fadd, ...get(x1), ...get(b1), ...get(j), ...add, ...load(at), ...fmul, ...fadd, ...get(x2), ...get(b2), ...get(j), ...add, ...load(at), ...fmul, ...fadd, ...get(x3), ...get(b3), ...get(j), ...add, ...load(at), ...fmul, ...fadd, ...store(at)];
const body = [
  ...get(m), ...num(2), 0x74, ...set(m), // m is now the length of a row of B in bytes
  ...loop, ...get(B), ...set(b0), ...get(k), ...set(p),
  /**/ ...loop, ...get(A), ...spread(0), ...set(x0), ...get(A), ...spread(4), ...set(x1), ...get(A), ...spread(8), ...set(x2), ...get(A), ...spread(12), ...set(x3),
  /**/ ...get(b0), ...get(m), ...add, ...tee(b1), ...get(m), ...add, ...tee(b2), ...get(m), ...add, ...set(b3), ...num(0), ...set(j),
  /**//**/ ...loop, ...cell(0), ...get(j), ...num(16), ...add, ...tee(j), ...get(m), ...below, ...again(0), ...end,
  /**/ ...get(A), ...num(16), ...add, ...set(A), ...get(b3), ...get(m), ...add, ...set(b0), ...get(p), ...num(4), ...sub, ...tee(p), ...again(0), ...end,
  ...get(C), ...get(m), ...add, ...set(C), ...get(n), ...num(1), ...sub, ...tee(n), ...again(0), ...end, ...end];
const code = [...vec([[6, I32], [4, V128]]), ...body];
const bytes = new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...sec(1, vec([[0x60, ...vec(Array(6).fill([I32])), 0]])), ...sec(2, vec([[...str('e'), ...str('m'), 2, 0, 1]])), ...sec(3, vec([[0]])), ...sec(7, vec([[...str('mul'), 0, 0]])), ...sec(10, vec([[...u(code.length), ...code]]))]);
export const wasm = Buffer.from(bytes).toString('base64');
// --- check it against the plain version, and time it
const mem = new WebAssembly.Memory({ initial: 64 }), { mul } = new WebAssembly.Instance(new WebAssembly.Module(bytes), { e: { m: mem } }).exports, f = new Float32Array(mem.buffer);
const [N, K, M] = [48, 312, 1200], a = 1024, b = a + N * K, c = b + K * M; for (let i = a; i < c; i++) f[i] = Math.random() - 0.5; f.fill(0, c, c + N * M); mul(N, K, M, a * 4, b * 4, c * 4);
let worst = 0; for (let i = 0; i < N; i += 7) for (let q = 0; q < M; q += 13) { let s = 0; for (let r = 0; r < K; r++) s += f[a + i * K + r] * f[b + r * M + q]; worst = Math.max(worst, Math.abs(s - f[c + i * M + q])); }
let best = 1e9; for (let r = 0; r < 40; r++) { f.fill(0, c, c + N * M); const t = performance.now(); mul(N, K, M, a * 4, b * 4, c * 4); best = Math.min(best, performance.now() - t); }
console.log(`${bytes.length} bytes, off by at most ${worst.toExponential(1)}, ${(N * K * M / best / 1e6).toFixed(1)} billion multiplications a second`); console.log(wasm);
