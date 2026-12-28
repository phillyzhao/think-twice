import * as THREE from 'three';

/**
 * Where people can walk. The room is laid out on a grid of 10 cm squares: a square is taken when anything stands on it
 * between ankle and shoulder height. Paths go around furniture and around other people, and get pulled straight
 * afterwards.
 */
export interface P2 {
  x: number;
  z: number;
}

/** Somebody standing or sitting there. */
export interface Round extends P2 {
  r: number;
}

const CELL = 0.1, BODY = 0.21;

export class Floor {
  private nx: number;
  private nz: number;
  private taken: Uint8Array;

  /** The same, grown by half a person. */
  private tight: Uint8Array;
  private extra: Round[] = [];

  constructor(private x0: number, private z0: number, x1: number, z1: number) {
    this.nx = Math.ceil((x1 - x0) / CELL);
    this.nz = Math.ceil((z1 - z0) / CELL);
    this.taken = new Uint8Array(this.nx * this.nz);
    this.tight = new Uint8Array(this.nx * this.nz);
  }

  /** Mark everything in these meshes that somebody would bump into. */
  static of(meshes: THREE.Mesh[], floorY: number, x0: number, z0: number, x1: number, z1: number): Floor {
    const f = new Floor(x0, z0, x1, z1), lo = floorY + 0.13, hi = floorY + 1.45;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

    const box = new THREE.Box3();
    let at = new Float32Array(0);

    for (const m of meshes) {
      const g = m.geometry, P = g.getAttribute('position'), I = g.index;
      if (!g.boundingBox) g.computeBoundingBox();
      box.copy(g.boundingBox!).applyMatrix4(m.matrixWorld);
      if (box.max.y < lo || box.min.y > hi) continue;

      // something small (a lamp foot, a cup) is simply a square
      if (box.max.x - box.min.x < 0.3 && box.max.z - box.min.z < 0.3) {
        f.square(box);
        continue;
      }

      // where every corner is in the room, worked out once
      if (at.length < P.count * 3) at = new Float32Array(P.count * 3);

      for (let i = 0; i < P.count; i++) {
        a.fromBufferAttribute(P as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld);
        at[i * 3] = a.x;
        at[i * 3 + 1] = a.y;
        at[i * 3 + 2] = a.z;
      }

      const corners = I ? I.count : P.count;

      for (let t = 0; t < corners; t += 3) {
        const [i, j, k] = I ? [I.getX(t) * 3, I.getX(t + 1) * 3, I.getX(t + 2) * 3] : [t * 3, t * 3 + 3, t * 3 + 6];
        const top = Math.max(at[i + 1], at[j + 1], at[k + 1]);
        const bottom = Math.min(at[i + 1], at[j + 1], at[k + 1]);
        if (top < lo || bottom > hi) continue;
        f.triangle(a.fromArray(at, i), b.fromArray(at, j), c.fromArray(at, k));
      }
    }

    f.grow();
    return f;
  }

  private square(box: THREE.Box3) {
    const [i0, j0] = this.cell(box.min), [i1, j1] = this.cell(box.max);
    for (let j = Math.max(0, j0); j <= Math.min(this.nz - 1, j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(this.nx - 1, i1); i++) this.taken[j * this.nx + i] = 1;
  }

  private triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
    const X0 = Math.min(a.x, b.x, c.x), X1 = Math.max(a.x, b.x, c.x);
    const Z0 = Math.min(a.z, b.z, c.z), Z1 = Math.max(a.z, b.z, c.z);
    const i0 = Math.max(0, Math.floor((X0 - this.x0) / CELL));
    const i1 = Math.min(this.nx - 1, Math.floor((X1 - this.x0) / CELL));
    const j0 = Math.max(0, Math.floor((Z0 - this.z0) / CELL));
    const j1 = Math.min(this.nz - 1, Math.floor((Z1 - this.z0) / CELL));
    const side = (p: THREE.Vector3, q: THREE.Vector3, x: number, z: number) =>
      (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
    const area = side(a, b, c.x, c.z), slack = CELL * 0.72;
    const len = [Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - b.x, c.z - b.z), Math.hypot(a.x - c.x, a.z - c.z)];
    const s = area < 0 ? -1 : 1;

    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = this.x0 + (i + 0.5) * CELL, z = this.z0 + (j + 0.5) * CELL;
        // A hair outside still counts, so thin walls and table legs leave no gaps
        if (Math.abs(area) < 1e-7) {
          this.taken[j * this.nx + i] = 1;
          continue;
        }
        if (
          s * side(a, b, x, z) > -slack * len[0] &&
          s * side(b, c, x, z) > -slack * len[1] &&
          s * side(c, a, x, z) > -slack * len[2]
        ) this.taken[j * this.nx + i] = 1;
      }
  }

  private grow() {
    const R = Math.round(BODY / CELL), { nx, nz } = this;
    this.tight.fill(0);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++)
        if (this.taken[j * nx + i])
          for (let v = -R; v <= R; v++)
            for (let u = -R; u <= R; u++) {
              if (u * u + v * v > R * R + 1) continue;
              const a = i + u, b = j + v;
              if (a >= 0 && b >= 0 && a < nx && b < nz) this.tight[b * nx + a] = 1;
            }
  }

  /** Something new stands here now (or doesn't any more). */
  put(list: Round[]) { this.extra = list; }

  private cell(p: P2): [number, number] {
    return [Math.floor((p.x - this.x0) / CELL), Math.floor((p.z - this.z0) / CELL)];
  }

  private blocked(i: number, j: number, others: Round[]) {
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return true;
    if (this.tight[j * this.nx + i]) return true;
    const x = this.x0 + (i + 0.5) * CELL, z = this.z0 + (j + 0.5) * CELL;
    for (const L of [this.extra, others])
      for (const o of L) if ((o.x - x) ** 2 + (o.z - z) ** 2 < o.r * o.r) return true;
    return false;
  }

  free(p: P2, others: Round[] = []) {
    const [i, j] = this.cell(p);
    return !this.blocked(i, j, others);
  }

  /** Is there bare floor for something this big? */
  fits(x: number, z: number, w: number, d: number, others: Round[] = []) {
    for (let v = -d / 2; v <= d / 2 + 0.01; v += Math.min(CELL, d))
      for (let u = -w / 2; u <= w / 2 + 0.01; u += Math.min(CELL, w)) {
        const [i, j] = this.cell({ x: x + u, z: z + v });
        if (i < 0 || j < 0 || i >= this.nx || j >= this.nz || this.taken[j * this.nx + i]) return false;
        for (const L of [this.extra, others])
          for (const o of L) if ((o.x - x - u) ** 2 + (o.z - z - v) ** 2 < (o.r * 0.8) ** 2) return false;
      }
    return true;
  }

  /** The nearest spot somebody can stand on. */
  near(p: P2, others: Round[] = [], far = 1.6): P2 {
    if (this.free(p, others)) return p;
    for (let r = CELL; r <= far; r += CELL) {
      let best: P2 | null = null, bd = 1e9;
      const n = Math.ceil((2 * Math.PI * r) / CELL);

      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const q = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r };
        if (!this.free(q, others)) continue;
        const d = Math.abs(q.x) * 0.02 - q.z * 0.05;
        if (d < bd) {
          bd = d;
          best = q;
        }
      }

      if (best) return best;
    }
    return p;
  }

  /** Can you go straight from a to b? */
  straight(a: P2, b: P2, others: Round[] = []) {
    const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / (CELL * 0.5));
    for (let k = 0; k <= n; k++) {
      const t = n ? k / n : 0;
      if (!this.free({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, others)) return false;
    }
    return true;
  }

  /**
   * The way from one spot to another, as corners to walk to. Ends exactly where you asked. For a chair (`seat`), it
   * first goes to whichever side of it is easiest to get to, and the last step is onto the chair.
   */
  path(from: P2, to: P2, others: Round[] = [], seat?: { yaw: number }): P2[] {
    const start = this.near(from, [], 0.8);
    const goals = seat ? this.beside(to, seat.yaw, others) : new Map<number, number>();

    if (!goals.size) {
      const end = this.near(to, others), tail = end === to ? [] : [to];
      if (this.straight(start, end, others)) return [end, ...tail];
      goals.set(this.index(end), 0);
      const way = this.search(start, end, goals, others);
      return way ? [...this.pull([start, ...way, end], others), ...tail] : [end, ...tail];
    }

    const way = this.search(start, to, goals, others);
    return way ? [...this.pull([start, ...way], others), to] : [this.near(to, others), to];
  }

  private index(p: P2) {
    const [i, j] = this.cell(p);
    return j * this.nx + i;
  }

  private middle(n: number): P2 {
    return { x: this.x0 + ((n % this.nx) + 0.5) * CELL, z: this.z0 + (Math.floor(n / this.nx) + 0.5) * CELL };
  }

  /**
   * The bare floor around a chair, with how awkward it is to sit down from there (in cells): the back of it is worst.
   */
  private beside(chair: P2, yaw: number, others: Round[]): Map<number, number> {
    const out = new Map<number, number>(), reach = 0.95;
    for (let z = -reach; z <= reach; z += CELL)
      for (let x = -reach; x <= reach; x += CELL) {
        const far = Math.hypot(x, z), p = { x: chair.x + x, z: chair.z + z };
        if (far > reach || !this.free(p, others)) continue;
        const front = far < 0.05 ? 1 : (x * Math.sin(yaw) + z * Math.cos(yaw)) / far;
        out.set(this.index(p), (far * 1.6 + (front < -0.45 ? 1.3 : 0)) / CELL);
      }
    return out;
  }

  /**
   * The shortest way over bare floor to one of these cells, or null. `goals` says how much extra each of them costs.
   */
  private search(from: P2, toward: P2, goals: Map<number, number>, others: Round[]): P2[] | null {
    const { nx, nz } = this, size = nx * nz, first = this.index(from);
    const [gi, gj] = this.cell(toward);
    if (first < 0 || first >= size) return null;
    const slack = goals.size > 1 ? 10 : 0;
    const left = (n: number) => Math.max(0, Math.hypot((n % nx) - gi, Math.floor(n / nx) - gj) - slack);
    const cost = new Float32Array(size).fill(1e9);
    const came = new Int32Array(size).fill(-1);
    const done = new Uint8Array(size);
    const open = new Heap();
    let best = -1, bestCost = 1e9;
    cost[first] = 0;
    open.push(first, left(first));

    for (let n = open.pop(); n >= 0; n = open.pop()) {
      if (done[n]) continue;
      done[n] = 1;
      if (cost[n] + left(n) >= bestCost) break;
      const extra = goals.get(n);

      if (extra !== undefined && cost[n] + extra < bestCost) {
        best = n;
        bestCost = cost[n] + extra;
        if (goals.size === 1) break;
      }

      const i = n % nx, j = Math.floor(n / nx);

      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) {
          if (!u && !v) continue;
          const across = u && v && (this.blocked(i + u, j, others) || this.blocked(i, j + v, others));
          if (across || this.blocked(i + u, j + v, others)) continue;
          const m = (j + v) * nx + i + u, c = cost[n] + (u && v ? 1.414 : 1);
          if (c >= cost[m] - 1e-4) continue;
          cost[m] = c;
          came[m] = n;
          open.push(m, c + left(m));
        }
    }

    if (best < 0) return null;
    const way: P2[] = [];
    for (let n = best; n >= 0 && n !== first; n = came[n]) way.push(this.middle(n));
    return way.reverse();
  }

  /**
   * Fewer corners: cut across wherever there's nothing in between. Leaves out the first point, because that's where
   * they are.
   */
  private pull(points: P2[], others: Round[]): P2[] {
    const out: P2[] = [];
    let k = 0;

    while (k < points.length - 1) {
      let m = points.length - 1;
      while (m > k + 1 && !this.straight(points[k], points[m], others)) m--;
      out.push(points[m]);
      k = m;
    }

    return out;
  }

  /** For looking at it: # is taken, + is too tight for a person, . is free. */
  toString() {
    let o = '';
    for (let j = 0; j < this.nz; j += 2) {
      for (let i = 0; i < this.nx; i++)
        o += this.taken[j * this.nx + i] ? '#' : this.tight[j * this.nx + i] ? '+' : '.';
      o += '\n';
    }
    return o;
  }
}

/** A list that always knows which entry is smallest. */
class Heap {
  private what: number[] = [];
  private how: number[] = [];

  push(what: number, how: number) {
    const { what: W, how: H } = this;
    let k = W.length;
    W.push(what);
    H.push(how);

    while (k) {
      const up = (k - 1) >> 1;
      if (H[up] <= H[k]) break;
      this.swap(up, k);
      k = up;
    }
  }

  /** Takes the smallest one out. -1 when there's nothing left. */
  pop(): number {
    const { what: W, how: H } = this, top = W[0] ?? -1, last = W.pop();
    const lastHow = H.pop();
    if (!W.length || last === undefined) return top;
    W[0] = last;
    H[0] = lastHow!;

    for (let k = 0;;) {
      let m = k;
      for (const c of [2 * k + 1, 2 * k + 2]) if (c < W.length && H[c] < H[m]) m = c;
      if (m === k) return top;
      this.swap(m, k);
      k = m;
    }
  }

  private swap(a: number, b: number) {
    [this.what[a], this.what[b]] = [this.what[b], this.what[a]];
    [this.how[a], this.how[b]] = [this.how[b], this.how[a]];
  }
}
