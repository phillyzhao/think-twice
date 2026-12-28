import * as THREE from 'three';
import { clamp, ease, lerp } from '../core/dom';
import { engine } from './engine';
import type { World } from './world';

/**
 * Where the camera stands for each kind of shot. Two rules: everybody is all the way in the picture or all the way out
 * of it, never cut in half, and nothing stands between you and the face that matters.
 */
export interface Frame {
  p: THREE.Vector3;
  l: THREE.Vector3;
  f: number;
  focus: THREE.Vector3;
  range: number;
  /** Whose shoulder it looks over. Only that person may be cropped. */
  over?: string;
  /** Who it was made for. */
  who?: string[];
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** The picture sits a little higher than the window (`World.drop`), so this is where its upper edge really is. */
const TOP = 0.79;
const flat = (v: THREE.Vector3) => {
  v.y = 0;
  return v.normalize();
};

export class Framing {
  constructor(private w: World) { }

  /**
   * Zoom 0 to about 0.55 is inside the room, from right up close to all of it. After that you step out of the
   * simulation and look at it from outside.
   */
  frame(kind: string, who: string | null | undefined, zoom: number): Frame {
    const near = clamp(zoom / 0.55);
    const out = ease(clamp((zoom - 0.55) / 0.45));
    const r = this.inside(kind, who, near);
    if (out <= 0) return r;
    const { mid: c, box: B, set: set } = this.w;
    const R = Math.hypot(B.x, B.z) * 1.9 + 1.6;

    const far =
      set!.car
        ? { p: V(3.1, 2.1, 4.6), l: V(0.4, 0.7, 0), f: 33 }
        : {
          p: V(c.x + R * 0.42, c.y + R * 0.52, c.z + R * 0.86 + (set!.fixed ? 0.6 : 0)),
          l: V(c.x, c.y - 0.35, c.z - 0.2),
          f: 33
        };

    return {
      p: r.p.lerp(far.p, out),
      l: r.l.lerp(far.l, out),
      f: lerp(r.f, far.f, out),
      focus: r.focus.lerp(V(c.x, 1, 0), out),
      range: lerp(r.range, 12, out),
      who: r.who,
      over: out < 0.3 ? r.over : undefined
    };
  }

  private inside(kind: string, who: string | null | undefined, near: number): Frame {
    const w = this.w, set = w.set!;
    if (who && (w.isOff(who) || !w.cast.has(who))) who = w.onstage[0];

    if (kind === 'est') {
      const [bx, by, bz] = set.cam.pos, [lx, ly, lz] = set.cam.look;
      return {
        p: V(...(set.est?.pos || [bx + 2.9, by + 2.5, bz + 4.6])),
        l: V(...(set.est?.look || [lx, ly - 0.25, lz - 0.3])),
        f: set.cam.fov,
        focus: V(lx, 1, 0),
        range: 9
      };
    }

    if (set.car) return this.car(kind, who || null, near);
    if (kind === 'wide' || !w.onstage.length) return this.wide(near);
    const id = who || w.speaker || w.onstage[0], P = w.cast.get(id)!;
    if (P.posture === 'lie') return this.lying(id, near);
    if (kind === 'hug') return this.hug(id);

    if (kind === 'over') {
      const mate = w.mate(id);
      const o = mate && this.over(id, mate, near);
      if (o) return o;
    }

    if (kind === 'two' && w.onstage.length > 1) return this.group(id, near);
    return this.single(id, kind, near);
  }

  // ---------- how much of somebody is in the picture ----------
  private aspect() { return engine.w / engine.h; }

  /** The left and right edge of a person on the screen, from -1 to 1, or null when they're behind the camera. */
  private edges(f: Frame, id: string): [number, number] | null {
    const P = this.w.cast.get(id)!, h = this.w.head(id);
    const fwd = f.l.clone().sub(f.p).normalize();
    const right = V().crossVectors(fwd, UP).normalize();
    const d = h.sub(f.p), z = d.dot(fwd);
    if (z < 0.25) return null;
    const half = Math.tan((f.f * Math.PI) / 360) * this.aspect() * z;
    const x = d.dot(right) / half;
    const r = ((P.posture === 'lie' ? 0.8 : 0.29) * P.scale) / half;
    return [x - r, x + r];
  }

  /** 0: all in or all out. 1: cut right down the middle. */
  private cut(f: Frame, id: string): number {
    const e = this.edges(f, id);
    if (!e) return 0;
    const v = clamp((Math.min(1, e[1]) - Math.max(-1, e[0])) / (e[1] - e[0]));
    return v < 0.03 || v > 0.97 ? 0 : 4 * v * (1 - v) + 0.25;
  }

  private inFrame(f: Frame, id: string) {
    const e = this.edges(f, id);
    return !!e && e[0] > -0.98 && e[1] < 0.98;
  }

  /** Somebody's in the picture, but behind somebody else's head. */
  private tucked(f: Frame, id: string) {
    const d = this.w.head(id).sub(f.p), away = d.length();
    return this.w.onstage.some(k => {
      if (k === id || !this.w.cast.get(k)!.visible) return false;
      const o = this.w.head(k).sub(f.p), near = o.length();
      const size = this.w.cast.get(k)!.scale;
      return near < away - 0.2 && o.angleTo(d) < Math.atan2(0.28 * size, near) + Math.atan2(0.1, away);
    });
  }

  /** Rooms have no wall behind you. Does this shot look out through there, into the dark? */
  private outFront(f: Frame) {
    const { set, box } = this.w;
    if (!set!.indoor) return false;
    const ahead = flat(f.l.clone().sub(f.p)), right = V(-ahead.z, 0, ahead.x);
    const half = Math.tan((f.f * Math.PI) / 360) * this.aspect();

    return [-half, half].some(side => {
      const d = ahead.clone().addScaledVector(right, side);
      if (d.z < 0.02) return false;
      const wall = ((d.x > 0 ? box.x : -box.x) - f.p.x) / d.x;
      return f.p.z + d.z * wall > box.z;
    });
  }

  /** How much of the picture is taken up by something right in front of the lens: a printer, the back of a chair. */
  private crowded(f: Frame) {
    const ahead = f.l.clone().sub(f.p).normalize();
    const right = V().crossVectors(ahead, UP).normalize();
    const up = V().crossVectors(right, ahead);
    const half = Math.tan((f.f * Math.PI) / 360);
    const wide = half * this.aspect();
    const near = f.focus.distanceTo(f.p) * 0.62;
    let hits = 0;

    // not the lower part: a table with things on it is supposed to be there
    for (const x of [-0.8, -0.4, 0, 0.4, 0.8])
      for (const y of [-0.05, 0.3, 0.65]) {
        const way = ahead.clone().addScaledVector(right, x * wide).addScaledVector(up, y * half).normalize();
        if (this.w.solid.blocked(f.p, way, near) || this.w.stuff.blocks(f.p, way, near)) hits++;
      }

    return hits / 15;
  }

  /** How high up in the picture the top of somebody's hair is: 0 is the middle, 1 the edge. */
  private rise(f: Frame, id: string) {
    const h = this.w.head(id), ahead = f.l.clone().sub(f.p).normalize();
    const up = V().crossVectors(V().crossVectors(ahead, UP).normalize(), ahead);
    const d = h.setY(h.y + 0.27 * this.w.cast.get(id)!.scale).sub(f.p);
    return d.dot(up) / (d.dot(ahead) * Math.tan((f.f * Math.PI) / 360));
  }

  /**
   * Somebody taller stands right next to them. Tilt up until that head is in the picture, too, unless the face that
   * matters would end up at the bottom. Returns how much that costs.
   */
  private lift(f: Frame, id: string, others: string[]) {
    const seen = others.filter(k => {
      const e = this.edges(f, k);
      return !!e && e[1] > -0.97 && e[0] < 0.97;
    });
    const tall = Math.max(-1, ...seen.map(k => this.rise(f, k)));
    const need = tall - TOP;
    if (need <= 0) return 0;
    if (need > this.rise(f, id) - 0.22) return 2.4;
    f.l.y += need * f.l.distanceTo(f.p) * Math.tan((f.f * Math.PI) / 360);
    return need * 1.4;
  }

  private others(...but: string[]) {
    return this.w.onstage.filter(k => !but.includes(k) && this.w.cast.get(k)!.visible);
  }

  /** Is this spot in the picture, clear of the text at the bottom? */
  shows(f: Frame, q: THREE.Vector3) {
    const ahead = f.l.clone().sub(f.p).normalize();
    const right = V().crossVectors(ahead, UP).normalize();
    const d = q.clone().sub(f.p), away = d.dot(ahead);
    const half = Math.tan((f.f * Math.PI) / 360) * away;
    const up = d.dot(V().crossVectors(right, ahead)) / half;
    return away > 0.4 && Math.abs(d.dot(right)) < half * this.aspect() * 0.86 && up > -0.62 && up < 0.7;
  }

  // ---------- the shots ----------
  private wide(near: number): Frame {
    const { w } = this, set = w.set!, base = V(...set.cam.pos);
    const look = V(...set.cam.look);
    const back = base.clone().sub(look).normalize();

    const f: Frame = {
      p: base.clone().addScaledVector(back, (near - 0.55) * (set.fixed ? 0.7 : 1.1)),
      l: look,
      f: set.cam.fov,
      focus: V(look.x, 1.2, 0),
      range: 5,
      who: w.onstage
    };

    // Step back until everybody fits
    if (!set.fixed && near > 0.3)
      for (let i = 0; i < 9 && w.onstage.some(id => this.w.cast.get(id)!.visible && !this.inFrame(f, id)); i++)
        f.p.addScaledVector(back, 0.22);

    // ...and until a car somebody brought is more than a piece of metal at the edge. Look a little toward it, too.
    if (!set.indoor && !set.car)
      for (const box of w.stuff.vehicles()) {
        for (let i = 0; i < 16 && this.share(f, box) < 0.66; i++) f.p.addScaledVector(back, 0.24);
        const middle = (box.min.x + box.max.x) / 2;
        f.l = look.clone().setX(look.x + clamp((middle - look.x) * 0.22, -0.8, 0.8));
      }

    return f;
  }

  /** How much of something's width is in the picture, 0 to 1. */
  private share(f: Frame, box: THREE.Box3): number {
    const ahead = f.l.clone().sub(f.p).normalize();
    const right = V().crossVectors(ahead, UP).normalize();
    const d = box.getCenter(V()).sub(f.p), away = Math.max(0.5, d.dot(ahead));
    const half = Math.tan((f.f * Math.PI) / 360) * this.aspect() * away;
    const wide = (box.max.x - box.min.x) / 2;
    const x = d.dot(right);
    return clamp((Math.min(half, x + wide) - Math.max(-half, x - wide)) / (2 * wide));
  }

  /** Tilts the camera up until the tallest head has some air above it. */
  private airAbove(f: Frame, who: string[]) {
    const away = (q: THREE.Vector3) => Math.hypot(q.x - f.p.x, q.z - f.p.z);
    const half = Math.tan((f.f * Math.PI) / 360);
    const steepest = Math.max(...who.map(k => {
        const h = this.w.head(k);
        return (h.y + 0.25 * this.w.cast.get(k)!.scale - f.p.y) / away(h);
      }));
    f.l.y = Math.max(f.l.y, f.p.y + (steepest - half * 0.72) * away(f.l));
  }

  /** Two people, or a few who belong together. */
  private group(lead: string, near: number): Frame {
    const w = this.w, set = w.set!, L = w.head(lead), mate = w.mate(lead);
    const rest = this
      .others(lead)
      .map(k => ({ k, h: w.head(k) }))
      .sort((a, b) => (a.k === mate ? -9 : a.h.distanceTo(L)) - (b.k === mate ? -9 : b.h.distanceTo(L)));
    let best: Frame | null = null, cost = 1e9;

    for (let n = 1; n <= rest.length; n++) {
      const who = [lead,
        ...rest.slice(0, n).map(r => r.k)];
      const hs = [L,
        ...rest.slice(0, n).map(r => r.h)];
      const c = hs.reduce((a, b) => a.add(b), V()).divideScalar(hs.length);
      if (n > 1 && hs[n].distanceTo(L) > 2.6 && best) break;
      const base = V(...set.cam.pos);
      const to = Math.atan2(base.x - c.x, base.z - c.z);
      const spread = Math.max(...hs.map(h => Math.hypot(h.x - c.x, h.z - c.z)), 0.3);

      for (const a of [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7]) {
        const dir = V(Math.sin(to + a), 0, Math.cos(to + a));
        let dist = (1.5 + spread * 1.5) * lerp(1, 1.6, near);

        const f: Frame = {
          p: V(),
          l: c.clone().add(V(0, -0.16 - 0.3 * near, 0)),
          f: 32,
          focus: c,
          range: 2.6 + near * 2 + spread,
          who
        };

        for (let i = 0; i < 12; i++) {
          f.p = c.clone().addScaledVector(dir, dist).add(V(0, 0.1 + 0.05 * near, 0));
          if (who.every(k => this.inFrame(f, k))) break;
          dist += 0.22;
        }

        this.airAbove(f, [...who,
          ...this.others(...who).filter(k => this.inFrame(f, k))]);

        const hidden = who.filter(k => !w.sees(f.p, w.head(k), k)).length;

        const q =
          Math.abs(a) * 0.8 +
          (n - 1) * 0.55 +
          hidden * 2.5 +
          this.crowded(f) * 3 +
          this.others(...who).reduce(
            (s, k) => (s + this.cut(f, k) * 5 + (this.inFrame(f, k) && this.tucked(f, k) ? 0.8 : 0)),
            0
          );

        if (q < cost) {
          cost = q;
          best = f;
        }
      }
    }

    return best || this.single(lead, 'close', near);
  }

  /** One person. Looks for an angle that shows the whole face and doesn't slice anybody else. */
  private single(id: string, kind: string, near: number): Frame {
    const w = this.w, set = w.set!, P = w.cast.get(id)!, h = w.head(id);
    const sm = lerp(0.8, 1, P.scale), low = kind === 'low', over = kind === 'over';
    const base = V(...set.cam.pos);
    const toBase = Math.atan2(base.x - h.x, base.z - h.z);
    const turned = Math.atan2(Math.sin(w.yawOf(id) - toBase), Math.cos(w.yawOf(id) - toBase));
    const a0 = toBase + clamp(turned, -0.9, 0.9) * lerp(0.5, 0.3, near) + (over ? 0.42 : 0.08 * (h.x > 0 ? -1 : 1));
    const dist = (over ? 1.9 : low ? 1.55 : 1.42) * sm * lerp(1, low ? 1.7 : 2.35, near);
    const y = (low ? h.y - 0.42 : h.y + 0.03) + near * 0.02;
    const fov = 31 + near * 2;
    const half = Math.tan((fov * Math.PI) / 360) * this.aspect() * dist;
    const others = this.others(id);
    const list: { f: Frame; q: number }[] = [];

    for (const da of [0, 0.18, -0.18, 0.36, -0.36, 0.6, -0.6, 0.85, -0.85])
      for (const pan of others.length ? [0, 0.16, -0.16, 0.32, -0.32, 0.46, -0.46] : [0])
        for (const k of others.length ? [1, 0.78, 1.45, 2] : [1, 0.78]) {
          const a = a0 + da;
          const p = w.keepIn(V(h.x + Math.sin(a) * dist * k, y, h.z + Math.cos(a) * dist * k));
          const right = V(Math.cos(a), 0, -Math.sin(a));
          const l = V(h.x, h.y - (low ? 0.12 * near : lerp(0.115, 0.36, near) * sm), h.z).addScaledVector(
            right,
            pan * half * k
          );
          const f: Frame = { p, l, f: fov, focus: h, range: (over ? 1.6 : 1.15) + near * 2.2, who: [id] };

          list.push({
            f,
            q:
              Math.abs(da) * 0.9 +
              Math.abs(pan) * 1.2 +
              Math.abs(1 - k) * 1.1 +
              this.lift(f, id, others) +
              others.reduce((s, o) => s + this.cut(f, o) * 4 + (this.inFrame(f, o) && this.tucked(f, o) ? 0.7 : 0), 0)
          });
        }

    list.sort((a, b) => a.q - b.q);
    const scan = list.slice(0, 26);
    for (const c of scan) c.q += this.crowded(c.f) * 3;
    scan.sort((a, b) => a.q - b.q);
    return (
      scan.find(c => w.sees(c.f.p, h, id) && this.whole(c.f.p, h, id)) ||
      scan.find(c => w.sees(c.f.p, h, id)) ||
      scan[0]
    ).f;
  }

  /**
   * The whole face, not just the middle of it: monitors, chair backs and bottles like to sit right on somebody's chin.
   */
  private whole(from: THREE.Vector3, h: THREE.Vector3, id: string) {
    const P = this.w.cast.get(id)!, q = P.scale;
    const a = Math.atan2(from.x - h.x, from.z - h.z);
    const sx = Math.cos(a) * 0.13 * q, sz = -Math.sin(a) * 0.13 * q;
    const spots = [
      V(h.x, h.y - 0.16 * q, h.z), V(h.x + sx, h.y - 0.05 * q, h.z + sz), V(h.x - sx, h.y - 0.05 * q, h.z - sz)
    ];
    if (P.posture === 'floor' || P.posture === 'kneel') spots.push(V(h.x, h.y - 0.3 * q, h.z));
    return spots.every(t => this.w.sees(from, t, id));
  }

  /** From behind the shoulder of whoever they're talking to. Far enough to the side that the whole face is there. */
  private over(id: string, mate: string, near: number): Frame | null {
    const w = this.w, h = w.head(id), m = w.head(mate), P = w.cast.get(id)!;
    const M = w.cast.get(mate)!;
    const gap = Math.hypot(h.x - m.x, h.z - m.z);
    if (gap > 2.7 || gap < 0.45 || M.posture === 'lie') return null;
    const dir = flat(h.clone().sub(m)), side = V(dir.z, 0, -dir.x);
    const base = V(...w.set!.cam.pos);
    if (side.dot(flat(base.clone().sub(m))) < 0) side.negate();
    const others = this.others(id, mate);

    for (const back of [0.72, 0.95, 1.2])
      for (const off of [0.42, 0.54, 0.68, 0.84]) {
        const p = m.clone().addScaledVector(dir, -(back + 0.3 * near)).addScaledVector(side, off + 0.05 * near);
        p.y = Math.max(h.y, m.y) * 0.5 + h.y * 0.5 + 0.1;
        const toFace = h.clone().sub(p), toShoulder = m.clone().sub(p);
        const covered = Math.atan2(0.25 * M.scale, toShoulder.length()) + Math.atan2(0.17 * P.scale, toFace.length());
        if (toFace.angleTo(toShoulder) < covered) continue;
        if (w.keepIn(p.clone()).distanceTo(p) > 0.12 || !w.sees(p, h, id, mate) || !w.roomAt(p)) continue;

        // the face a third of the way in, the shoulder at the edge
        const l = h.clone().addScaledVector(side, -0.16 - 0.08 * near);
        l.y -= 0.1 + 0.1 * near;
        const f: Frame = { p, l, f: 35 + 4 * near, focus: h, range: 1.3 + near, over: mate, who: [id, mate] };
        if (!this.outFront(f) && others.every(k => this.cut(f, k) < 0.3 && !(this.inFrame(f, k) && this.tucked(f, k))))
          return f;
      }

    return null;
  }

  private lying(id: string, near: number): Frame {
    const h = this.w.head(id), q = lerp(1, 1.75, near);
    for (const [x, y, z] of [
      [0.3, 0.8, 1.2], [-0.45, 0.8, 1.2], [0.75, 0.85, 1.0], [-0.9, 0.8, 0.85], [0.05, 1.35, 0.55]
    ]) {
      const p = V(h.x + x * q, h.y + y * lerp(1, 1.35, near), h.z + z * q);
      if (this.w.sees(p, h, id))
        return { p, l: h.clone().add(V(0, -0.05, 0.25 * near)), f: 32, focus: h, range: 1.4 + near * 2, who: [id] };
    }
    return {
      p: V(h.x + 0.05, h.y + 1.35 + near * 0.5, h.z + 0.55 + near * 0.7),
      l: h,
      f: 32,
      focus: h,
      range: 1.4 + near,
      who: [id]
    };
  }

  /** Right up against you. Their head goes past your shoulder. */
  private hug(id: string): Frame {
    const P = this.w.cast.get(id)!, h = this.w.head(id), a = this.w.yawOf(id);
    const f = V(Math.sin(a), 0, Math.cos(a));
    const r = V(f.z, 0, -f.x);
    const y = Math.max(h.y + 0.02, h.y * 0.6 + 1.5 * 0.4);

    return {
      p: h.clone().addScaledVector(f, 0.62 * lerp(0.8, 1, P.scale)).addScaledVector(r, 0.16).setY(y),
      l: h.clone().addScaledVector(r, 0.12).add(V(0, -0.3, 0)),
      f: 52,
      focus: h,
      range: 1.2,
      who: [id]
    };
  }

  // ---------- in the car ----------
  /**
   * You're in it. By default you drive and look over at the passenger, with the wheel and your hands at the edge of the
   * picture and the road going by. When somebody else drives you're in the passenger seat. People at the window are on
   * your side, and the back seat is a look over your shoulder.
   */
  private car(kind: string, who: string | null, near: number): Frame {
    const w = this.w, C = w.set!.car!, you = w.carSeat;

    if (you === 'back') {
      // Between the front seats: whoever's driving, the road, and somebody next to you if there is anybody
      const next = who ? w.head(who) : null;
      const p = next ? V(C.passenger.x - 0.16, C.eye, -0.78) : V(C.middle - 0.18, C.eye - 0.02, -0.98 - 0.1 * near);
      return {
        p,
        l: next || V(C.middle + 0.22, C.eye - 0.12, 0.5),
        f: lerp(38, 56, near),
        focus: next || V(C.driver.x, C.eye, C.driver.z),
        range: 2 + near,
        who: next ? [who!] : w.onstage
      };
    }

    const eye = V(you === 'driver' ? C.driver.x : C.passenger.x, C.eye, C.driver.z);
    const s = you === 'driver' ? 1 : -1, on = w.onstage;

    // nobody next to you: look at whoever's in the back, or at the window
    const beside = on.some(k => Math.abs(w.head(k).x) < C.half + 0.5 && w.head(k).z > -0.6);
    const id = who || (kind === 'wide' && beside ? null : on[0]) || null;
    const tight = kind === 'close' || kind === 'push' ? 1 : 0;
    const h = id ? w.head(id) : null;

    if (h && s * h.x > C.half) {
      // Somebody at your window
      const p = V(eye.x - s * lerp(0.1, 0.42, near), eye.y - 0.02, eye.z + lerp(0.02, -0.1, near));
      return {
        p,
        l: V(h.x, h.y - 0.08 - 0.06 * near, h.z),
        f: lerp(40, 50, near),
        focus: h,
        range: 1.5 + near,
        who: [id!]
      };
    }

    if (h && h.z < -0.6) {
      // In the back
      const p = V(lerp(eye.x, C.middle, 0.72), C.eye + 0.06, lerp(0.16, 0.42, near));
      return {
        p,
        l: V(lerp(h.x, C.middle, 0.12), h.y - 0.05 - 0.08 * near, h.z),
        f: lerp(34, 46, near),
        focus: h,
        range: 1.6 + near,
        who: [id!]
      };
    }

    // Over at the other front seat, with some of the windshield and the wheel
    const other = you === 'driver' ? C.passenger : C.driver;
    const at = h || V(other.x, C.eye - 0.12, other.z + 0.02);
    const wide = clamp(near * 1.25 - tight * 0.12);

    // Whoever's driving mostly looks ahead. Lean forward a little, or all you see is their hair.
    const lean = you === 'passenger' ? lerp(0.3, 0.44, wide) : 0;
    const p = eye.clone().add(V(s * lerp(0.02, 0.2, wide), 0.03 * wide, lerp(-0.02, -0.2, wide) + lean));
    const l = V(
      at.x + s * lerp(0, 0.2, wide),
      at.y - lerp(0.03, 0.12, wide),
      at.z + lerp(0.02, 0.3, wide) - lean * 0.3
    );
    const rear = w.stuff.inBack();

    if (rear && !tight) {
      // Something rides along in the back seat: lean over between the seats, just far enough to have both of them in
      // the picture
      const from = V(lerp(eye.x, C.middle, 0.1), C.eye + 0.04, 0.36);
      const angle = (q: THREE.Vector3) => Math.atan2(q.x - from.x, q.z - from.z);
      const half = (q: THREE.Vector3, size: number) => Math.atan2(size, Math.hypot(q.x - from.x, q.z - from.z));
      const next = angle(at), behind = angle(rear);
      const side = Math.atan2(Math.sin(behind - next), Math.cos(behind - next)) < 0 ? -1 : 1;
      const start = next - side * half(at, 0.38);
      const end = next + side * Math.abs(Math.atan2(Math.sin(behind - next), Math.cos(behind - next)));
      const stop = end + side * half(rear, 0.3);
      const middle = (start + stop) / 2;
      const across = Math.min(1.75, Math.abs(stop - start) + 0.06);
      const f = clamp((2 * Math.atan(Math.tan(across / 2) / this.aspect()) * 180) / Math.PI, 40, 74);
      const to = V(from.x + Math.sin(middle), lerp(at.y, rear.y, 0.45) - 0.1, from.z + Math.cos(middle));
      const both: Frame = { p: from, l: to, f, focus: at, range: 2.6 + near * 1.6, who: id ? [id] : on };
      this.airAbove(both, on.filter(k => w.head(k).z > -0.6));
      return both;
    }

    return { p, l, f: lerp(35, 60, wide), focus: at, range: 1.4 + near * 1.6, who: id ? [id] : on };
  }
}
