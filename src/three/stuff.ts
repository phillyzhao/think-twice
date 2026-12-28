import * as THREE from 'three';
import { clamp, ease, hash } from '../core/dom';
import { HAIRS, SKINS } from '../data/cast';
import { mixc } from './face';
import { reveal, sample } from './assemble';
import { engine } from './engine';
import { crashScene, crowdScene, Light, lightTint, runnerScene, Scene, thingDots, Wreck } from './figures';
import { hold, straighten } from './holding';
import { drawAt, fuse, Kit, Spot } from './kit';
import { SAYS, VERSIONS } from './says';
import { drape } from './shapes';
import { Live, PLACES, Place, Thing, THINGS } from './things';
import { Put, Where } from './where';
import type { Round } from './walk';
import type { World } from './world';

/**
 * The things a simulation brings into the room: where each one can really stand or lie, who's holding what, and how
 * they arrive as points of light and leave the same way.
 */
interface Item {
  name: string;
  def: Thing;
  place: Place;
  who?: string;
  g: THREE.Group;
  solid: { value: number };
  dots: Light | null;
  scene: Scene | null;
  live?: Live;
  t: number;
  age: number;
  state: 'in' | 'here' | 'out';
  /** What it stands on, if it brought that along. */
  stand?: THREE.Object3D;
  box: THREE.Box3;
  round?: Round;
  size: THREE.Vector3;
  /** You're holding it, and this is how big it looks. */
  mine?: number;
  /** What the arms of whoever holds it have to do. */
  pose?: string;
  /** 1 while their hands are needed for something else. */
  away?: number;
  /** It's in front of this person on the table. Somebody else can have one, too. */
  next?: string;
  /** The one in the left hand, if there are two of them. */
  second?: THREE.Object3D;
  seated?: boolean;
  /** Where it goes, if that was decided while it was being made. */
  at?: Put | null;
  /** It stands on a table, a shelf or a chair. */
  raised?: boolean;
  /** A blanket that hides something. */
  under?: Item;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** How long things take to come and go, in seconds. */
const IN = 1.15, OUT = 0.8;

/** A coat that's been thrown over something. */
const THROWN: [number, number, number] = [0.5, 0.12, 0.36];

/** Places on top of something, and places that only say which side. */
const RAISED: Place[] = ['table', 'counter', 'bed'];
const SIDES: Place[] = ['left', 'right', 'back', 'front'];

/** A crash seen from the side, for places that don't have a corner for it. */
const SIDEWAYS: [Wreck, Wreck] = [{ x: -2.1, z: 0, yaw: Math.PI / 2 }, { x: 2.1, z: 0.35, yaw: -Math.PI / 2 }];

/** Arms that have nothing to do. */
const EMPTY = new Set(['rest', 'sitrest', 'lean', 'hips', 'carry', 'holdcup']);

/** Animals find their own place on the floor. */
const PETS = new Set(['cat', 'dog', 'olddog']);

/** Too big for any room, so it stands outside or at the side of the road. */
const isVehicle = (i: Item) => !i.scene && !i.who && i.def.size[2] > 3.5;

/** Something you'd put on a table, or a coat you'd throw over a chair. */
const small = (d: Thing) => RAISED.includes(d.at) || d === THINGS.coat;

export class Stuff {
  g = new THREE.Group();
  private items: Item[] = [];
  private where: Where;
  private puffs: { l: Light; t: number }[] = [];
  private hidden = false;

  constructor(private w: World) { this.where = new Where(w, () => this.items); }

  // ---------- coming and going ----------
  /** `says` is what's written on it. Without it, the list in says.ts knows a few. */
  show(name: string, place?: Place, who?: string, says?: string) {
    const key = name.toLowerCase(), set = this.w.set;
    if (!who && set?.own?.includes(key)) return;
    const def = THINGS[VERSIONS[this.w.holding]?.[key] || key];
    if (!def || !set) {
      console.warn('nothing called ' + name);
      return;
    }
    if (place && !PLACES.includes(place)) place = undefined;

    // "near NICO" is a place on the table, not something Nico holds
    const next = place === 'near' ? who : undefined;
    if (place === 'near') {
      place = 'table';
      who = undefined;
    }
    const swap = set.swaps?.[key];
    if (swap) {
      swap.away.visible = false;
      swap.here.visible = true;
      this.puff(swap.here.getWorldPosition(V()).add(V(0, 0.3, 0.6)), 1.4);
      return;
    }
    let at: Place = place || (who ? 'hand' : def.at);
    const same = this.items.find(i =>
      i.name === key && i.state !== 'out' && (i.who || '') === (who || '') && i.place === at && i.next === next);
    if (same) return;

    // It was somewhere else: it flies over from there
    const was = this.items.find(i =>
      i.name === key && i.state !== 'out' && (!who || !i.who || i.who === who) && (!next || !i.next || i.next === next));
    const from = was ? was.g.getWorldPosition(V()) : null;
    if (was) this.go(was, true);
    if (key === 'baby' && at === 'hand' && who) {
      this.w.pose(who, 'holdbaby');
      return;
    }
    const beside = (i: Item) => i.state !== 'out' && i.place === at && !i.who && !RAISED.includes(at);
    const under = key === 'blanket' ? this.items.find(i => beside(i) && i.size.y > 0.4 && !i.scene) : undefined;

    // a TV that has nowhere to stand hangs on the wall
    if (key === 'tv' && SIDES.includes(at) && set.indoor && !this.where.roomFor(V(...def.size), at)) at = 'wall';
    const item = this.build(key, def, at, who, says || SAYS[this.w.holding]?.[key], under);
    if (next) {
      // nothing in front of them to put it on? Then it comes on a low stool.
      const them = this.w.placeOf(next)!, low = this.w.cast.get(next)?.look.age === 'kid' ? 0.46 : 0.6;
      item.next = next;
      item.at = this.where.before(next, item, item.size) || (set.car ? null : this.bring(item, {
        x: them.x + Math.sin(them.yaw) * 0.72, z: them.z + Math.cos(them.yaw) * 0.72, r: 0.7
      }, low));
    }
    this.items.push(item);
    if (at === 'hand') this.give(item, who);
    else this.place(item);

    // a blanket that was already lying there goes over it
    const folded = item.size.y > 0.4 && this.items.find(i => i.name === 'blanket' && beside(i) && !i.under);
    if (folded) {
      this.go(folded, true);
      this.show('blanket', at);
    }
    item.g.updateMatrixWorld(true);

    if (item.dots && from) {
      const F = item.dots.pts.geometry.getAttribute('aFrom') as THREE.BufferAttribute;
      const d = item.g.worldToLocal(from);
      for (let i = 0; i < F.count; i++)
        F.setXYZ(i, d.x + F.getX(i) * 0.3, d.y + F.getY(i) * 0.3 + 0.1, d.z + F.getZ(i) * 0.3);
    }

    if (this.w.calm || this.w.showing !== 'live') {
      item.t = 1;
      this.arrive(item);
    }
    if (this.w.showing === 'live') this.lookAt(item);
  }

  hide(name?: string) {
    for (const i of this.items) if (!name || i.name === name.toLowerCase()) this.go(i);
    // a baby in somebody's arms is a pose, not one of these
    if (!name || name.toLowerCase() === 'baby')
      for (const p of this.w.cast.values()) if (p.arms === 'holdbaby') p.rest();
  }

  private go(i: Item, now = false) {
    if (i.state === 'out') return;

    if (i.who) {
      const p = this.w.cast.get(i.who);
      if (p) {
        if (i.pose && p.arms === i.pose) p.rest();
      }
    }

    i.state = 'out';
    i.t = now || this.w.calm ? 1 : 0;
    if (i.dots) i.dots.u.uFade.value = 1;
  }

  /**
   * Who's holding things in a special way: far out, or up to read them. It's about the person and not about the thing,
   * because scripts say `[THANDI holdout]` before the pan is there as often as after.
   */
  private how = new Map<string, 'out' | 'reading'>();

  /** `[THANDI holdout]` or `[NICO read]`. Says if they have anything in their hands. */
  holdIt(who: string, how: 'out' | 'reading'): boolean {
    this.how.set(who, how);
    return this.again(who);
  }

  /** They're doing something else now, so they hold it the usual way again. */
  usual(who: string) { if (this.how.delete(who)) this.again(who); }

  private again(who: string): boolean {
    const held = this.items.filter(i => i.who === who && i.state !== 'out');
    for (const i of held) this.give(i, who);
    return !!held.length;
  }

  /** Somebody left with it in their hand. */
  leaving(who: string) {
    for (const i of this.items) if (i.who === who) this.w.later(2.6, () => {
          i.state = 'out';
          i.t = 1;
        });
  }

  clear() {
    this.how.clear();
    for (const i of this.items) this.drop(i);
    this.items = [];
    for (const p of this.puffs) p.l.dispose();
    this.puffs = [];
  }

  private drop(i: Item) {
    i.g.removeFromParent();
    i.second?.removeFromParent();
    i.stand?.removeFromParent();
    i.dots?.dispose();
    i.scene?.lights.forEach(l => l.dispose());

    i.g.traverse((o: any) => {
      if (o.isMesh && o.userData.own) {
        o.geometry.dispose();
      }
    });
  }

  /** Everything already where it's going. */
  finish() {
    for (const i of this.items) {
      i.t = 1;
      if (i.state === 'in') this.arrive(i);
    }
    this.items = this.items.filter(i => i.state !== 'out' || (this.drop(i), false));
  }

  private arrive(i: Item) {
    i.state = 'here';
    i.solid.value = this.hidden ? 0 : 1;
    if (i.dots) i.dots.u.uFade.value = 0;
    if (i.scene) i.scene.lights.forEach(l => (l.u.uT.value = 1));
  }

  /** While the whole room is points, so is everything in it. */
  ghost(on: boolean) {
    this.hidden = on;
    for (const i of this.items)
      if (i.state === 'here') {
        i.solid.value = on ? 0 : 1;
        i.scene?.lights.forEach(l => (l.pts.visible = !on));
      }
  }

  fade(x: number) {
    for (const i of this.items)
      if (i.state === 'here') {
        i.solid.value = x;
        i.scene?.lights.forEach(l => {
          l.pts.visible = x > 0;
          l.u.uT.value = x;
        });
      }
  }

  solids() {
    return this.items.filter(i => i.state === 'here' && !i.scene).map(i => i.g);
  }

  // ---------- making one ----------
  private build(name: string, def: Thing, place: Place, who?: string, says?: string, under?: Item): Item {
    const set = this.w.set!, g = new THREE.Group(), pl = this.w.player;
    const solid = { value: 0 };
    const item: Item = {
      name, def, place, who, g, solid, under, dots: null, scene: null, t: 0, age: 0, state: 'in',
      box: new THREE.Box3(), size: V(...def.size)
    };

    if (def.kind === 'points') {
      const wide = Math.min(4.6, this.w.box.x + 0.8), stage = set.stage;
      item.scene =
        name === 'crowd' ? crowdScene(this.where.crowd(place)) :
        name === 'crash' ? crashScene(...(stage?.crash || SIDEWAYS)) :
        runnerScene(stage?.run || [{ x: -wide, z: 0 }, { x: 0, z: 0 }, { x: wide, z: 0 }]);
      g.add(item.scene.g);
      return item;
    }

    const k = new Kit(this.w.dark, hash(name + (who || '')) % 997);
    k.g = g;

    // on a bed, a mess is a pile and not the whole floor
    if (name === 'mess' && place === 'bed') g.scale.setScalar(0.62);

    if (under) drape(k, under.g);
    else {
      // a coat goes over a chair if there is one on that side. If not, it brings a coat stand.
      const thrown =
        name === 'coat' && !set.car && SIDES.includes(place) ? this.where.nearby(item, V(...THROWN), place) : null;
      item.at = thrown;

      const live = def.make!(k, {
        seed: hash(name + (who || '')) % 97,
        place:
          name === 'coat' && ![...RAISED, 'hand', 'wall'].includes(place)
            ? (thrown || set.car ? 'table' : 'floor')
            : place,
        skin: mixc(SKINS[pl.skin], SKINS[pl.pskin], 0.5),
        hair: HAIRS[pl.hair],
        night: this.w.dark,
        color: name === 'pillow' ? set.couch : undefined,
        says,
        car: !!set.car
      });

      if (live) item.live = live;
    }

    if (place === 'wall' && def.lies && !def.wall) {
      // flat things hang flat against it
      const upright = new THREE.Group();
      upright.add(...g.children);
      upright.rotation.x = Math.PI / 2;
      upright.position.y = def.size[2] / 2;
      g.add(upright);
    }

    fuse(g);
    const mine = new Map<THREE.Material, THREE.Material>();

    g.traverse((o: any) => {
      if (!o.isMesh) return;
      let m = mine.get(o.material);

      if (!m) {
        m = o.material.clone() as THREE.Material;
        if ((o.material as any).isMeshBasicMaterial && item.live) m = o.material;
        mine.set(o.material, m);
      }

      o.material = m;
    });

    reveal(g, 'thing', { uSolid: solid });
    drawAt(g, -2);
    g.updateMatrixWorld(true);
    item.box.setFromObject(g);
    item.box.getSize(item.size);
    const big = Math.max(item.size.x, item.size.y, item.size.z);
    const c = sample(g, Math.round(clamp(900 + big * 2600, 1100, 7000)), 5);
    if (c.n) {
      item.dots = thingDots(c, big);
      g.add(item.dots.pts);
    }
    return item;
  }

  // ---------- somewhere to put it ----------
  private place(i: Item) {
    const set = this.w.set!, p = i.place;
    let at: Put | null = null;

    if (i.scene) {
      // crowds and accidents already know where they are. Only a runner and a crash need to know how far back.
      const spot = this.where.spot(p) || this.where.spot('back')!;
      const free = i.name === 'crowd' || set.stage;

      i.g.position.set(
        0,
        set.floorY || 0,
        free ? 0 : set.indoor ? Math.max(spot.z, 0.6 - this.w.box.z) : Math.min(spot.z, -2.6)
      );

      this.g.add(i.g);
      if (i.name === 'crash')
        for (const car of set.stage?.crash || SIDEWAYS)
          for (const side of [-1, 1]) i.box.expandByPoint(V(car.x + side * 1.4, side + 1, car.z + i.g.position.z));
      return;
    }

    if (i.under) {
      i.g.position.copy(i.under.g.position);
      i.g.rotation.copy(i.under.g.rotation);
      this.g.add(i.g);
      return;
    }

    at = i.at || null;
    if (i.name === 'baby' || i.name === 'sleeper') at = this.inCrib();
    if (!at && p === 'sink') at = this.inSink(i);
    if (!at && p === 'wall') at = this.where.onWall(i, i.size, -i.box.min.z);
    if (!at && (p === 'outside' || isVehicle(i))) at = this.where.outside(i.size, p);

    if (!at && RAISED.includes(p)) {
      const order: Place[] =
        p === 'table' ? ['table', 'counter'] : p === 'counter' ? ['counter', 'table'] : ['bed', 'table'];
      // some things have a place of their own in a room, so what comes later has room next to them
      const own = set.spots?.[i.name];
      if (own) at = this.where.onTop(i, i.size, own);
      for (const s of order) if (!at && set.spots?.[s]) at = this.where.onTop(i, i.size, set.spots[s]!);
      if (!at) {
        const f = this.where.spot('floor')!;
        at = this.bring(i, { ...f, x: f.x + 0.35, z: f.z - 0.2 });
      }
    }

    if (!at && SIDES.includes(p) && small(i.def)) {
      at = this.where.nearby(i, i.size, p);
      if (!at && !set.car && i.name !== 'coat') at = this.bring(i, this.where.spot(p)!);
    }
    i.raised = !!at && p !== 'wall' && p !== 'outside';
    const onFloor = !at;

    if (!at) {
      const spot = this.where.spot(p) || this.where.spot('floor')!;
      at = this.where.onFloor(i.size, spot, p, p === 'floor' && PETS.has(i.name));
      at.yaw ??= spot.yaw ?? (p === 'left' ? 0.42 : p === 'right' ? -0.42 : 0);
    }

    i.g.position.set(at.x, at.y, at.z);
    i.g.rotation.y = at.yaw ?? 0;

    // Seen through a window, a whole car has to fit into a small picture
    if (isVehicle(i) && set.indoor) i.g.scale.setScalar(0.8);
    this.g.add(i.g);
    i.g.updateMatrixWorld(true);
    i.box.setFromObject(i.g);
    if (onFloor && i.size.y > 0.16) i.round = { x: at.x, z: at.z, r: Math.max(i.size.x, i.size.z) / 2 + 0.17 };
  }

  /** You changed seats in the car. What rides in the back goes where you can see it from there. */
  reseat() {
    for (const i of this.items) if (i.state !== 'out' && i.place === 'back' && !i.who && !i.scene) this.place(i);
  }

  /** A baby goes in the crib if there is one. */
  private inCrib(): Put | null {
    const crib = this.items.find(q => q.name === 'crib' && q.state !== 'out');
    const own = this.w.set!.spots?.crib;
    if (!crib) return own ? { x: own.x, y: own.y!, z: own.z, yaw: own.yaw } : null;
    crib.g.updateMatrixWorld(true);
    const at = crib.g.localToWorld(V(0, 0.487, 0));
    return { x: at.x, y: at.y, z: at.z, yaw: crib.g.rotation.y };
  }

  /** Down in the sink. Flat things lean in there, so you can see what they are over the edge. */
  private inSink(i: Item): Put | null {
    const sink = this.w.set!.spots?.sink;
    if (!sink) return this.w.set!.spots?.counter ? this.where.onTop(i, i.size, this.w.set!.spots.counter) : null;
    if (i.size.y > 0.15) return { x: sink.x, y: sink.y!, z: sink.z, yaw: 0.2 };
    const lean = new THREE.Group();
    lean.add(...i.g.children);
    lean.rotation.x = 1.1;
    i.g.add(lean);
    return { x: sink.x, y: sink.y! + 0.17, z: sink.z, yaw: 0.16 };
  }

  /** Nothing to put it on here, so a small folding table comes with it. */
  private bring(i: Item, spot: Spot, high = 0.68): Put {
    const k = new Kit(false, 5);
    const wide = Math.max(0.78, i.size.x + 0.16);
    const deep = Math.max(0.5, i.size.z + 0.12);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        k.cyl(0.014, 0.014, high + 0.04, '#6a6d70', [a * wide * 0.34, high / 2, b * deep * 0.3], [
          b * 0.22, 0, a * -0.12
        ]);
    k.box(wide, 0.035, deep, '#d9cdb4', [0, high, 0], [0, 0, 0], 1);
    fuse(k.g);
    k.g.traverse((o: any) => {
      if (o.isMesh) o.material = o.material.clone();
    });
    reveal(k.g, 'thing', { uSolid: i.solid });
    const at = this.where.onFloor(V(wide, high, deep), { ...spot, r: Math.max(1.8, spot.r ?? 0) }, 'floor');
    k.g.position.set(at.x, at.y, at.z);
    this.g.add(k.g);
    i.stand = k.g;
    i.round = { x: at.x, z: at.z, r: wide / 2 + 0.17 };
    return { x: at.x, y: at.y + high + 0.0175, z: at.z, yaw: 0.05 };
  }

  // ---------- in somebody's hands ----------
  private give(i: Item, who?: string) {
    const d = i.def, p = who ? this.w.cast.get(who) : null;

    if (!p) {
      // Yours: at the edge of the picture, like you're holding it out
      this.w.camera.add(i.g);
      if (!this.w.camera.parent) this.w.scene.add(this.w.camera);
      i.mine = clamp(0.3 / Math.max(i.size.x, i.size.y, 0.12), 0.3, 1.25);
      return;
    }

    if (this.w.isOff(who!)) this.w.enter(who!);
    const covered = p.arms === 'coverup';
    i.pose = hold(p, i, this.how.get(who!) || 'usual');
    // the hand on top of the mug stays there, even if the mug only just arrived
    if (!covered) p.arms = i.pose;
    i.seated = p.posture === 'sit';
  }

  /** While somebody holds it: the arms stay where it needs them, and a bag keeps hanging straight down. */
  private held(i: Item, dt: number) {
    const p = this.w.cast.get(i.who!);
    if (!p) return;
    if (i.seated !== (p.posture === 'sit')) this.give(i, i.who);
    if (i.def.hold === 'hang' && !i.seated) straighten(p, i, this.w.set!.cam.pos);
    if (p.props.cup) p.props.cup.visible = false;
    if (p.props.phone && i.name === 'phone') p.props.phone.visible = false;
    if (!i.pose) return;
    if (EMPTY.has(p.arms)) p.arms = i.pose;

    // both hands are busy with something else (crying, crossed arms): it's gone until they're free again
    const busy = p.arms !== i.pose && i.def.hold !== 'one';
    i.away = clamp((i.away ?? 0) + (busy ? dt : -dt) * 3);
  }

  private mine(i: Item) {
    const C = this.w.camera;
    const h = Math.tan((C.fov * Math.PI) / 360);

    // in the back of a cab there's a seat right in front of you
    const z = this.w.carSeat === 'back' ? 0.4 : 0.62;
    const W = h * z * (engine.w / engine.h), k = (i.mine! * z) / 0.62;
    i.g.scale.setScalar(k);

    // from outside, your hands aren't at the edge of the picture anymore
    i.g.visible = this.w.zoom < 0.64;
    i.g.position.set(W * 0.56, -h * z * 0.5 - (i.size.y * k) / 2, -z);
    if (i.def.lies) i.g.rotation.set(1.05, -0.2, 0.06);
    else i.g.rotation.set(0.12, -0.32, 0);
  }

  // ---------- every frame ----------
  update(dt: number, t: number) {
    const px = engine.r.getPixelRatio();
    lightTint(this.w.tint);
    let shine: { c: string; p: THREE.Vector3; k: number; r: number } | null = null;

    for (const i of this.items) {
      i.age += dt;
      if (i.mine) this.mine(i);
      i.live?.(dt, t);

      if (i.scene) {
        i.scene.update(dt, i.age);
        for (const l of i.scene.lights) {
          l.u.uTime.value = t;
          l.u.uPx.value = px;
        }
      }

      if (i.dots) {
        i.dots.u.uTime.value = t;
        i.dots.u.uPx.value = px;
      }

      if (i.who && i.state !== 'out') this.held(i, dt);

      if (i.state === 'in') {
        i.t = Math.min(1, i.t + dt / IN);
        const x = i.t;
        if (i.dots) {
          i.dots.u.uT.value = clamp(x / 0.72);
          i.dots.u.uFade.value = 1 - ease(clamp((x - 0.72) / 0.28));
        }
        if (!this.hidden) i.solid.value = ease(clamp((x - 0.55) / 0.42));

        // a crowd gathers. Somebody who runs past, or two cars, are there from the first moment.
        if (i.scene) i.scene.lights.forEach(l => (l.u.uT.value = i.name === 'crowd' ? ease(x) : 1));
        if (x >= 1) this.arrive(i);
      } else if (i.state === 'out') {
        i.t = Math.min(1, i.t + dt / OUT);
        const x = i.t;
        i.solid.value = 1 - ease(clamp(x / 0.45));

        if (i.dots) {
          i.dots.u.uT.value = 1;
          i.dots.u.uUp.value = ease(clamp((x - 0.25) / 0.75));
          i.dots.u.uFade.value = Math.min(1, x * 4) * (1 - clamp((x - 0.55) / 0.45));
        }

        if (i.scene) i.scene.lights.forEach(l => {
            l.u.uUp.value = ease(x);
            l.u.uFade.value *= 1 - x;
          });
      }

      if (i.away !== undefined && i.state === 'here' && !this.hidden) i.solid.value = 1 - i.away;

      if (i.state !== 'out') {
        const at = () => i.g.getWorldPosition(V());
        if (i.name === 'policecar') {
          const q = (t * 1.9) % 1;
          const on = (a: number) => (q > a && q < a + 0.12) || (q > a + 0.2 && q < a + 0.32);
          shine = {
            c: q < 0.5 ? '#ff3a34' : '#3f7dff',
            p: this.w.set!.indoor ? V(at().x * 0.6, 1.7, this.w.set!.gapZ + 0.5) : at().add(V(0, 2, 0.6)),
            k: (on(0) || on(0.5) ? 26 : 0.5) * i.solid.value,
            r: 12
          };
        } else if (!shine && isVehicle(i) && this.w.dark)
          shine = { c: '#ffd9a4', p: at().add(V(0, 3.1, 1.9)), k: 11 * i.solid.value, r: 8 };
        else if (!shine && i.name === 'tv')
          shine = {
            c: '#a9c8ff',
            p: at().add(V(0, 0.8, 0.5)),
            k: (2.1 + 0.8 * Math.sin(t * 7.3) * Math.sin(t * 3.1)) * i.solid.value,
            r: 4
          };
        else if (!shine && (i.name === 'tree' || i.name === 'candle' || i.name === 'cake'))
          shine = {
            c: '#ffc98a',
            p: at().add(V(0, i.name === 'tree' ? 0.9 : 0.35, 0.35)),
            k: (i.name === 'tree' ? 2.4 : 0.8 + 0.12 * Math.sin(t * 11)) * i.solid.value * (this.w.dark ? 1 : 0.4),
            r: 3.4
          };
      }
    }

    if (this.items.some(i => i.state === 'out' && i.t >= 1))
      this.items = this.items.filter(i => !(i.state === 'out' && i.t >= 1) || (this.drop(i), false));
    if (shine) this.w.flicker(shine.c, shine.p, shine.k, shine.r);
    else this.w.flicker('#000', V(0, -9, 0), 0);

    for (const p of this.puffs) {
      p.t += dt;
      const x = p.t / 1.1;
      p.l.u.uTime.value = t;
      p.l.u.uPx.value = px;
      p.l.u.uT.value = 0.55 - 0.4 * ease(clamp(x));
      p.l.u.uFade.value = 0.7 * (1 - clamp(x));
      if (x >= 1) p.l.dispose();
    }

    this.puffs = this.puffs.filter(p => p.t < 1.1);
  }

  /** Dust, or what dust looks like when everything's made of light. */
  puff(at: THREE.Vector3, wide: number) {
    if (this.w.calm) return;
    const n = 160;
    const d = { p: [] as number[], n: [] as number[], c: [] as number[], b: [] as number[] };

    for (let i = 0; i < n; i++) {
      d.p.push((Math.random() - 0.5) * wide, Math.random() * 0.12, (Math.random() - 0.5) * 0.16);
      d.n.push(0, 0, 1);
      d.c.push(0.8, 0.86, 0.92);
      d.b.push(0);
    }

    const l = new Light(d, { from: 0.75 });
    l.pts.position.copy(at);
    l.u.uSize.value = 0.7;
    this.g.add(l.pts);
    this.puffs.push({ l, t: 0 });
  }

  /** Something that rides along in the back seat. */
  inBack(): THREE.Vector3 | null {
    const i = this.items.find(q => q.state !== 'out' && !q.who && !q.scene && q.size.y > 0.3 && q.g.position.z < -0.6);
    return i ? i.box.getCenter(V()).setY(i.box.max.y - i.size.y * 0.25) : null;
  }

  /** Cars and vans. The wide shot steps back until you can see what they are. */
  vehicles(): THREE.Box3[] {
    return this.items.filter(i => i.state !== 'out' && (isVehicle(i) || i.name === 'crash')).map(i => i.box);
  }

  /** What people have to walk around. */
  rounds(): Round[] {
    return this.items.filter(i => i.round && i.state !== 'out').map(i => i.round!);
  }

  /** Is one of these between the camera and somebody's face? */
  blocks(from: THREE.Vector3, direction: THREE.Vector3, far: number) {
    const hit = V(), ray = new THREE.Ray(from, direction);
    for (const i of this.items)
      if (
        !i.who &&
        !i.mine &&
        !i.scene &&
        i.place !== 'wall' &&
        i.state !== 'out' &&
        i.size.y > 0.3 &&
        ray.intersectBox(i.box, hit) &&
        hit.distanceTo(from) < far &&
        i.box.max.y - hit.y > 0.05
      ) return true;
    return false;
  }

  /** If it can't be seen in this shot, step back far enough. */
  private lookAt(i: Item) {
    const set = this.w.set!, shot = this.w.shotKind;
    if (i.mine) return;
    if ((isVehicle(i) || i.name === 'crash') && !set.indoor && !set.car) return this.w.shot('wide');
    if (set.car && this.inBack()) return this.w.shot(shot, this.w.subject);
    if (!set.car && (shot === 'wide' || shot === 'est')) return;

    const middle =
      i.scene ? i.g.getWorldPosition(V()).add(V(0, 1, 0)) : i.who ? i.g.getWorldPosition(V()) : i.box.getCenter(V());
    const on = middle.clone().project(this.w.camera);
    if (on.z < 1 && Math.abs(on.x) < 0.86 && on.y > -0.62 && on.y < 0.9) return;
    if (set.car) this.w.glance(middle);
    else this.w.shot('wide');
  }
}
