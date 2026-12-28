/** Runs a small BERT-style model inside the page: no library, no server, nothing leaves the computer. It reads two pieces of text side by side and says how well they fit.
 *  The one heavy loop (a matrix times a matrix) is 269 bytes of WebAssembly, written out in scripts/extra/reader_wasm.mjs. Without WebAssembly the same loop runs in plain JavaScript, only slower. */
const MUL = 'AGFzbQEAAAABCgFgBn9/f39/fwACCAEBZQFtAgABAwIBAAcHAQNtdWwAAArfAQHcAQIGfwR7IAJBAnQhAgNAIAQhByABIQYDQCAD/QkCACEMIAP9CQIEIQ0gA/0JAgghDiAD/QkCDCEPIAcgAmoiCCACaiIJIAJqIQpBACELA0AgBSALaiAFIAtq/QAEACAMIAcgC2r9AAQA/eYB/eQBIA0gCCALav0ABAD95gH95AEgDiAJIAtq/QAEAP3mAf3kASAPIAogC2r9AAQA/eYB/eQB/QsEACALQRBqIgsgAkkNAAsgA0EQaiEDIAogAmohByAGQQRrIgYNAAsgBSACaiEFIABBAWsiAA0ACws=';

/** What the model looks like and where its numbers are. Made by reader_train.py. */
export interface Shape { layers: number; hidden: number; heads: number; inner: number; vocab: number; longest: number; /** Every table: rows, columns. In the order they're stored. */ tables: [string, number, number][] }

const four = (n: number) => (n + 3) & ~3;

export class Encoder {
  private f!: Float32Array; private at: Record<string, number> = {}; private room = 0; private mul!: (n: number, k: number, m: number, A: number, B: number, C: number) => void;
  constructor(public shape: Shape) { }

  /** Reserves the memory. `biggest` is the longest text it will ever read, in pieces. */
  async open(biggest = this.shape.longest) {
    const { hidden: H, inner: F, heads } = this.shape; let size = 1024; const need = (name: string, n: number) => { this.at[name] = size; size += four(n); };
    for (const [name, rows, cols] of this.shape.tables) need(name, rows * four(cols));
    const T = four(biggest), D = four(H / heads); for (const x of ['x', 'q', 'k', 'v', 'out', 'back']) need('_' + x, T * four(H)); need('_wide', T * four(F)); need('_scores', T * T); need('_hq', T * D); need('_hk', D * T); need('_hv', T * D); need('_hout', T * D); this.room = T;
    const memory = new WebAssembly.Memory({ initial: Math.ceil((size * 4) / 65536) + 1 }); this.f = new Float32Array(memory.buffer);
    try { const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(MUL), c => c.charCodeAt(0)), { e: { m: memory } }); const go = instance.exports.mul as any; this.mul = (n, k, m, A, B, C) => go(n, k, m, A * 4, B * 4, C * 4); } catch { this.mul = this.slowly; }
  }
  /** The same thing as the WebAssembly, for a browser that won't run it. */
  private slowly = (n: number, k: number, m: number, A: number, B: number, C: number) => {
    const f = this.f; for (let i = 0; i < n; i++) for (let p = 0; p < k; p += 4) { const a = A + i * k + p, x0 = f[a], x1 = f[a + 1], x2 = f[a + 2], x3 = f[a + 3], b = B + p * m, c = C + i * m; for (let j = 0; j < m; j++) f[c + j] += x0 * f[b + j] + x1 * f[b + m + j] + x2 * f[b + 2 * m + j] + x3 * f[b + 3 * m + j]; }
  };
  /** One table of the model, unpacked by whoever loads it. */
  table(name: string) { const t = this.shape.tables.find(t => t[0] === name)!; return { data: this.f.subarray(this.at[name], this.at[name] + t[1] * four(t[2])), rows: t[1], cols: t[2], wide: four(t[2]) }; }

  private times(n: number, k: number, m: number, A: string, B: string, C: string) { const c = this.at[C]; this.f.fill(0, c, c + n * m); this.mul(n, k, m, this.at[A], this.at[B], c); }
  private plus(n: number, C: string, bias: string, m: number) { const f = this.f, c = this.at[C], b = this.at[bias]; for (let i = 0; i < n; i++) for (let j = 0, o = c + i * m; j < m; j++) f[o + j] += f[b + j]; }
  /** Add what came in, then bring every row back to a normal size. */
  private settle(n: number, X: string, add: string, scale: string, shift: string) {
    const f = this.f, H = this.shape.hidden, W = four(H), x = this.at[X], a = add ? this.at[add] : -1, g = this.at[scale], b = this.at[shift];
    for (let i = 0; i < n; i++) { const o = x + i * W; let mean = 0, sq = 0; if (a >= 0) for (let j = 0, q = a + i * W; j < H; j++) f[o + j] += f[q + j]; for (let j = 0; j < H; j++) mean += f[o + j]; mean /= H; for (let j = 0; j < H; j++) { const d = f[o + j] - mean; sq += d * d; } const k = 1 / Math.sqrt(sq / H + 1e-12); for (let j = 0; j < H; j++) f[o + j] = (f[o + j] - mean) * k * f[g + j] + f[b + j]; }
  }
  /** Reads one text (its pieces, and which of the two parts each one belongs to). Gives back the first row: what the model makes of the whole thing. */
  read(ids: number[], part: number[]): Float32Array { const g = this.steps(ids, part); for (;;) { const x = g.next(); if (x.done) return x.value; } }
  /** The same, with a short rest after every layer, so the picture keeps moving while it reads. One text at a time. */
  async gently(ids: number[], part: number[], rest: () => Promise<unknown>): Promise<Float32Array> { const g = this.steps(ids, part); for (;;) { const x = g.next(); if (x.done) return x.value; await rest(); } }
  private *steps(ids: number[], part: number[]): Generator<void, Float32Array, void> {
    const { layers, hidden: H, heads, inner } = this.shape, f = this.f, at = this.at, n = Math.min(ids.length, this.room), W = four(H), F = four(inner), d = H / heads, D = four(d), N = four(n), x = at._x;
    for (let i = 0; i < n; i++) { const w = at.word + ids[i] * W, p = at.place + i * W, t = at.part + part[i] * W; for (let j = 0; j < H; j++) f[x + i * W + j] = f[w + j] + f[p + j] + f[t + j]; }
    this.settle(n, '_x', '', 'in.scale', 'in.shift');
    for (let l = 0; l < layers; l++) {
      for (const s of ['q', 'k', 'v']) { this.times(n, W, W, '_x', `${l}.${s}`, '_' + s); this.plus(n, '_' + s, `${l}.${s}.b`, W); }
      const root = 1 / Math.sqrt(d);
      for (let h = 0; h < heads; h++) { // every head looks at the text its own way
        const hq = at._hq, hk = at._hk, hv = at._hv, sc = at._scores, ho = at._hout; f.fill(0, hq, hq + N * D); f.fill(0, hk, hk + D * N); f.fill(0, hv, hv + N * D);
        for (let i = 0; i < n; i++) for (let j = 0, o = i * W + h * d; j < d; j++) { f[hq + i * D + j] = f[at._q + o + j] * root; f[hk + j * N + i] = f[at._k + o + j]; f[hv + i * D + j] = f[at._v + o + j]; }
        this.times(n, D, N, '_hq', '_hk', '_scores');
        for (let i = 0; i < n; i++) { const o = sc + i * N; let top = -1e9, sum = 0; for (let j = 0; j < n; j++) if (f[o + j] > top) top = f[o + j]; for (let j = 0; j < n; j++) sum += f[o + j] = Math.exp(f[o + j] - top); for (let j = 0; j < n; j++) f[o + j] /= sum; for (let j = n; j < N; j++) f[o + j] = 0; }
        this.times(n, N, D, '_scores', '_hv', '_hout'); for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) f[at._out + i * W + h * d + j] = f[ho + i * D + j];
      }
      this.times(n, W, W, '_out', `${l}.o`, '_back'); this.plus(n, '_back', `${l}.o.b`, W); this.settle(n, '_x', '_back', `${l}.s1`, `${l}.b1`);
      this.times(n, W, F, '_x', `${l}.up`, '_wide'); this.plus(n, '_wide', `${l}.up.b`, F); const g = at._wide; for (let i = 0, e = n * F; i < e; i++) f[g + i] = gelu(f[g + i]);
      this.times(n, F, W, '_wide', `${l}.down`, '_back'); this.plus(n, '_back', `${l}.down.b`, W); this.settle(n, '_x', '_back', `${l}.s2`, `${l}.b2`); yield;
    }
    return f.slice(x, x + H);
  }
}
/** x times the chance that a random number is below x: a table of it, because this runs a million times per answer. */
const G = 8, STEP = 256, TABLE = new Float32Array(2 * G * STEP + 2).map((_, i) => { const x = i / STEP - G, z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z), erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z); return x * 0.5 * (1 + (x < 0 ? -erf : erf)); });
const gelu = (x: number) => { if (x >= G) return x; if (x <= -G) return 0; const q = (x + G) * STEP, i = q | 0, r = q - i; return TABLE[i] + (TABLE[i + 1] - TABLE[i]) * r; };
