import * as THREE from 'three';
import { clamp, ease } from '../core/dom';

/** A door that really opens. The room's kit builds it, the world opens it when somebody comes in or leaves. */
export interface DoorPlace {
  x: number;
  z: number;
  w: number;
  h: number;
  /** 1: people step out toward you. -1: the door is in the wall behind you. */
  into: 1 | -1;
  /** Somewhere to stand on the far side, out of sight. */
  out: { x: number; z: number };
  /** And right in front of it, inside. */
  inside: { x: number; z: number };
}

export interface Leaf {
  pivot: THREE.Object3D;
  /** Radians when it's wide open. Sliding doors use meters instead. */
  far: number;
  slide?: boolean;
}

export class Door {
  /** 0 is shut, 1 is wide open. */
  open = 0;

  /** Somebody asked for it to be open, so it doesn't fall shut behind people. */
  held = false;
  private from = 0;
  private to = 0;
  private t = 1;
  private took = 1;
  private banging = false;
  private rattle = 0;
  private after: (() => void) | null = null;

  /** Something that hangs on it or next to it gets a jolt when it slams. */
  onSlam: ((hard: boolean) => void) | null = null;
  private hard = false;

  constructor(public at: DoorPlace, private leaves: Leaf[], private frame: THREE.Object3D) { this.pose(); }

  get moving() { return this.t < 1 || this.rattle > 0; }

  /** Is there room to walk through? */
  get passable() { return this.open > 0.55; }

  private go(to: number, seconds: number, after: (() => void) | null = null) {
    this.from = this.open;
    this.to = to;
    this.t = 0;
    this.took = Math.max(0.01, seconds);
    this.after = after;
  }

  swing(how: 'open' | 'close' | 'slam', hard = false) {
    // Already on its way there: people ask again on every frame until it's open
    const going = this.t < 1 && !this.banging && !this.after;
    if (going && ((how === 'open' && this.to === 1) || (how === 'close' && this.to === 0))) return;
    this.banging = false;
    if (how === 'open') {
      if (this.to !== 1 || this.open < 0.99) this.go(1, 0.55 * (1 - this.open) + 0.12);
      return;
    }
    if (how === 'close') {
      if (this.open > 0) this.go(0, 0.7 * this.open + 0.12);
      return;
    }

    const bang = () => {
      this.hard = hard;
      this.banging = true;
      this.go(0, 0.17);
    };

    if (this.open > 0.35) bang();
    else this.go(0.62, 0.24, bang);
  }

  /** Where it's going, right now. */
  finish() {
    for (let i = 0; i < 3 && this.t < 1; i++) {
      this.t = 1;
      this.open = this.to;
      const f = this.after;
      this.after = null;
      this.banging = false;
      f?.();
    }
    this.rattle = 0;
    this.pose();
  }

  update(dt: number) {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.took);
      const k = this.banging ? this.t * this.t : ease(this.t);
      this.open = this.from + (this.to - this.from) * k;

      if (this.t >= 1) {
        const f = this.after;
        this.after = null;

        if (this.banging) {
          this.banging = false;
          this.rattle = 1;
          this.onSlam?.(this.hard);
        }

        f?.();
      }

      this.pose();
    }
    if (this.rattle > 0) {
      this.rattle = Math.max(0, this.rattle - dt * 2.4);
      this.pose();
    }
  }

  private pose() {
    const shake = this.rattle ** 2, wob = Math.sin(this.rattle * 60);
    this.frame.position.x = shake * wob * 0.012;
    this.frame.position.y = shake * Math.sin(this.rattle * 47) * 0.006;

    for (const l of this.leaves) {
      const v = l.far * clamp(this.open + shake * Math.abs(wob) * 0.035);
      if (l.slide) l.pivot.position.x = l.pivot.userData.x0 + v;
      else l.pivot.rotation.y = v;
    }
  }
}
