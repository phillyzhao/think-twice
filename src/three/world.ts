import * as THREE from 'three';
import { clamp, clock, ease, hash, lerp, rng } from '../core/dom';
import { lookFor, Player } from '../data/cast';
import { View, engine } from './engine';
import { bake, BuiltSet, CarSeat, drawAt, Kit, Seat, wallsLast } from './kit';
import { PROPS } from './says';
import { canvasTex, cyc, dust, OUT, softEnv } from './looks';
import { Cloud, cloudSize, FACES, gridFloor, reveal, RV, RVO, RVP, sample, Swarm } from './assemble';
import { Puppet } from './puppet';
import { quilt } from './parts';
import { SETS } from './sets';
import { Solids } from './solids';
import { horizonRing, isDark, windowView } from './vista';
import { Floor, P2, Round } from './walk';
import { Door } from './door';
import { Frame, Framing } from './framing';
import { Stuff } from './stuff';
import { storyTime } from './clock';
import type { Place } from './things';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tmpV = V(), tmpW = V(), DOWN = V(0, -1, 0);

/** Indoors, the big soft light: its color, how strong it is, and how much comes from everywhere. */
const INKEY: Record<string, [string, number, number]> = {
  morning: ['#ffe9cc', 2.3, 0.8],
  day: ['#fff3e4', 2.35, 0.85],
  golden: ['#ffcb94', 2.45, 0.7],
  dusk: ['#ffbf9c', 1.75, 0.52],
  evening: ['#ffd9ae', 1.45, 0.42],
  night: ['#ffd3a2', 1.12, 0.33]
};

const INENV: Record<string, string[]> = {
  morning: ['#dfe6e4', '#fff0da', '#a8967f'],
  day: ['#e4e8e4', '#fbf1e0', '#a8998a'],
  golden: ['#c9b8a8', '#ffd9ac', '#94765a'],
  dusk: ['#7f7690', '#e0a890', '#5e4e50'],
  evening: ['#56607f', '#a48f86', '#4a3f42'],
  night: ['#36425f', '#6f6a78', '#332d36']
};

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** People who come to a car's window. Everybody else gets in. */
export const OUTSIDE = new Set([
  'man', 'woman', 'officer', 'guard', 'clerk', 'customer', 'landlord', 'nurse', 'doctor', 'teacher', 'barkeep'
]);

/** Moods that make two people face each other all the way, seen over the shoulder. */
const HOT = new Set([
  'angry', 'furious', 'annoyed', 'cold', 'contempt', 'disgust', 'sarcastic', 'stern', 'jealous', 'suspicious'
]);

/** Poses that end whatever somebody was doing together with somebody else. */
const MOVES = new Set([
  'stand', 'sit', 'closer', 'back', 'pace', 'ground', 'onbed', 'lie', 'floor', 'hug', 'kneel', 'counter', 'turnaway',
  'turnback', 'enter', 'exit', 'slamout', 'unseen', 'call', 'texts', 'drive', 'asleep', 'between', 'far', 'sitalone'
]);

/** These don't change what somebody is doing. */
const SMALL = new Set(['lookdown', 'read', 'face', 'wet', 'wetsleeve', 'nod', 'shakehead', 'flinch', 'handbehind']);

interface Mark {
  x: number;
  z: number;
  yaw: number;
}

/** Somebody on their way: the corners still ahead, and what happens when they get there. */
interface Walk {
  path: P2[];
  yaw: number;
  speed: number;
  seat?: Seat;
  done?: () => void;
  door?: Door;
  /** 1 coming in, -1 leaving. */
  way?: 1 | -1;
  slam?: 'soft' | 'hard';
  passed?: boolean;
  check: number;
  age: number;
}

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** How light a color is, 0 to 1. */
const lightness = (c: string) => {
  const q = new THREE.Color(c);
  return 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b;
};

/** One simulated place and the people in it: staging, camera, light, and how it all builds itself out of points. */
export class World implements View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, 1, 0.06, 90);
  bokeh = 1.8;
  focus = V(0, 1.4, 0);
  focusRange = 2.6;
  ao = 3;
  aoRadius = 0.42;
  set: BuiltSet | null = null;
  name = '';
  time = 'day';
  weather = 'clear';
  cast = new Map<string, Puppet>();

  /** Which scene is standing here now. */
  holding = '';
  tint = new THREE.Color('#8fe3ff');

  /** Set by the player while the game waits for an answer or is paused. After a while the renderer slows down. */
  waiting = false;

  /** Skip the flying points, for people who turned motion off. */
  calm = false;

  /** Who you are in this simulation, when you're switched into somebody else. Set it before load(). */
  me: { id: string; as?: string; look?: string[] } | null = null;
  private home = new Map<string, Mark>();
  private seatOf = new Map<string, number>();
  private off = new Set<string>();
  private order: string[] = [];
  private key = new THREE.DirectionalLight('#fff', 2);
  private rim = new THREE.DirectionalLight('#fff', 1);
  private fill = new THREE.DirectionalLight('#fff', 0.35);

  /** Three lamps, and one more for whatever flashes. */
  private pts: THREE.PointLight[] = [];
  private flash = new THREE.PointLight('#fff', 0, 12, 1.4);
  private sky = cyc('#04070b', '#080e14', '#0e1922', 45);
  private grid = gridFloor(70);
  swarm = new Swarm();
  private motes = dust(150, [7, 3.4, 5]);
  private rain: THREE.LineSegments | null = null;
  private snow: THREE.Points | null = null;
  private view: THREE.Group | null = null;
  private land: THREE.Mesh | null = null;
  readonly lens = new Framing(this);
  stuff = new Stuff(this);
  speaker: string | null = null;
  private talk = new Map<string, string | null>();

  constructor(public player: Player) {
    const k = this.key;
    k.castShadow = true;
    k.shadow.mapSize.set(2048, 2048);
    k.shadow.bias = -0.0006;
    k.shadow.normalBias = 0.025;
    k.shadow.radius = 4;
    Object.assign(k.shadow.camera, { left: -5.5, right: 5.5, top: 5, bottom: -4, near: 0.5, far: 20 });
    this.scene.add(
      k, k.target, this.rim, this.rim.target, this.fill, this.sky.mesh, this.motes.pts, this.grid.mesh, this.swarm.pts,
      this.stuff.g, this.flash
    );
    this.swarm.pts.visible = false;
    this.swarm.u.uTint.value = this.tint;
    this.grid.u.uCol.value = this.tint;
    this.motes.pts.userData.noscan = true;

    for (let i = 0; i < 3; i++) {
      const p = new THREE.PointLight('#ffcf94', 0, 6, 1.8);
      this.pts.push(p);
      this.scene.add(p);
    }
  }

  // ---------- a place ----------
  load(s: { name: string; time: string; weather: string; prop?: string }, seed: number, work: boolean) {
    this.stuff.clear();
    this.uncover();

    if (this.set) {
      this.scene.remove(this.set.g);
      this.set.g.traverse((o: any) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.userData.baked) o.geometry.dispose();
      });
      this.set.extras?.forEach(p => p.dispose());
    }

    const time = s.time || 'day', wx = s.weather || 'clear';
    const build = SETS[s.name] || SETS.livingroom;
    this.name = SETS[s.name] ? s.name : 'livingroom';

    this.set = build(new Kit(isDark(time), seed, {}, time), {
      time,
      weather: wx,
      work,
      seed,
      prop: s.prop ?? PROPS[this.holding]?.[`${s.name} ${s.time}`] ?? PROPS[this.holding]?.[s.name],
      player: this.player,
      me: this.me
    });

    const set = this.set;
    set.g.updateMatrixWorld(true);
    this.solids = [];
    this.solid_ = null;
    this.edges = [];
    this.collect(set.g, false);
    this.floor_ = null;
    reveal(set.g);
    this.scene.add(set.g);
    this.measure();
    bake(set.g);
    wallsLast(set.g);
    this.raised.clear();
    this.seatOf.clear();
    this.walks.clear();
    for (const id of this.staged.keys()) this.unstage(id);
    this.away.clear();
    this.talk.clear();
    this.speaker = null;
    this.turned.clear();
    this.carSeat = set.car?.start ?? 'driver';
    this.aboard.clear();
    this.fallen = [];
    for (const d of set.doors) d.onSlam = hard => this.jolt(d, hard);

    for (const p of set.extras || []) {
      reveal(p.root, 'person');
      drawAt(p.root, -3);
      set.g.add(p.root);
    }

    this.light(time, wx);
    for (const p of this.cast.values()) {
      p.lieY = set.floorY || 0;
      this.scene.add(p.root);
    }
  }

  /** What people can bump into, and what the size of the room is measured by. */
  private solids: THREE.Mesh[] = [];
  private edges: THREE.Mesh[] = [];
  private floor_: Floor | null = null;

  private collect(o: any, beyond: boolean) {
    if (o.userData.loose || o.userData.noscan) return;
    beyond = beyond || !!o.userData.beyond;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;

    if (
      o.isMesh &&
      !o.isInstancedMesh &&
      m &&
      !(m.transparent && m.opacity < 0.75) &&
      !m.isShaderMaterial &&
      m.depthWrite !== false
    ) {
      this.solids.push(o);
      if (!beyond) this.edges.push(o);
    }

    for (const c of o.children) this.collect(c, beyond);
  }

  /** Where people can walk. Worked out the first time somebody has to. */
  get floor(): Floor {
    if (!this.floor_) {
      const set = this.set!, B = this.box;
      const back = set.doors.length ? set.gapZ - 1.45 : -B.z - 1.2;
      this.floor_ = Floor.of(this.solids, set.floorY || 0, -B.x - 1.8, Math.min(back, -B.z - 0.6), B.x + 1.8, 3.4);
      this.floor_.put(this.stuff.rounds());
    }
    return this.floor_;
  }

  /** How far the place is solid: (width, depth) when you've lost them, and (width, depth) when you haven't. */
  private solidTo = [9, 9, 9, 9];

  private measure() {
    const b = new THREE.Box3(), set = this.set!;
    for (const o of this.edges) if (o.visible) b.expandByObject(o);
    const x = Math.min(Math.max(-b.min.x, b.max.x), set.indoor ? 9 : 6.2);
    const z = Math.min(Math.max(-b.min.z, b.max.z), set.indoor ? 9 : 5);
    this.box = { x: set.car ? 2.6 : x, y: 1.5, z: set.car ? 3.2 : z, h: Math.min(b.max.y, set.indoor ? 4 : 3) };
    this.mid.set(set.car ? 0.39 : 0, this.box.h * 0.42, set.midZ || 0);

    if (set.indoor) {
      RV.uRvMid.value.set(0, 0, -z * 0.6 + (set.midZ || 0));
      RV.uRvBox.value.set(x * 1.68, this.box.h * 1.6, z * 2.7, 0.1);
    } else {
      RV.uRvMid.value.set(set.car ? 0.39 : 0, 0, -0.4 + (set.midZ || 0));
      RV.uRvBox.value.set((x + 0.1) * 1.16, 40, (z + 0.1) * (set.fixed ? 1.3 : 1.2), 0.1);
    }

    // The street going by, or one that leads away, is part of the place too, as long as you're in sync
    const { x: bx, z: bz } = RV.uRvBox.value;
    this.solidTo = [
      bx, bz, set.roll ? 34 : (set.reach?.x ?? 0) * 1.05 || bx, set.roll ? 34 : (set.reach?.z ?? 0) * 1.05 || bz
    ];
    RV.uRvIn.value = set.indoor || set.sheltered ? 1 : 0;
    this.grid.mesh.position.y = set.car ? -0.42 : -0.24;
  }

  // ---------- light ----------
  light(time: string, wx = this.weather) {
    this.time = time;
    this.weather = wx;
    const set = this.set!, M = OUT[time] || OUT.day, wet = wx !== 'clear';
    const dark = isDark(time), indoor = set.indoor;
    const gray = (c: string, k = 0.55) => new THREE.Color(c).lerp(
      new THREE.Color(dark && time !== 'dusk' ? '#2a3240' : '#93a0a6'),
      wet ? k : 0
    );
    const K = INKEY[time] || INKEY.day;
    this.key.color.set(indoor ? K[0] : M.key).lerp(new THREE.Color('#c9d6e0'), wet ? 0.45 : 0);
    this.key.intensity = (indoor ? K[1] * (set.dim ?? 1) : M.ki) * (wet && !indoor ? 0.62 : 1);
    this.key.position.set(...M.pos);
    if (indoor) this.key.position.set(set.keyX ?? -2.9, 4.4, 5.2);
    else if (set.keyX) this.key.position.x = set.keyX;
    this.key.target.position.set(0, 0.9, -0.4);
    this.rim.color.set(M.rim);
    this.rim.intensity = M.ri * (indoor ? 0.75 : 1);
    this.rim.position.set(3.6, 3.8, -4.4);
    this.rim.target.position.set(0, 1, 0);
    this.fill.color.set(indoor ? '#cfdcea' : M.env[0]);
    this.fill.intensity = (indoor ? 0.42 : 0.3) * (set.dim ?? 1);
    this.fill.position.set(4.2, 1.8, 4.6);
    const e = (indoor ? INENV[time] || INENV.day : M.env).map(c => '#' + gray(c, indoor ? 0.15 : 0.4).getHexString());
    this.scene.environment = softEnv(engine.r, e[0], e[1], e[2], 1);
    (this.scene as any).environmentIntensity = indoor ? K[2] : M.ei * (wet ? 0.85 : 1);
    const u = this.sky.u;

    if (indoor) {
      u.uTop.value.set('#04070b');
      u.uMid.value.set('#080e14');
      u.uLow.value.set('#0f1b25').lerp(this.tint, 0.035);
      u.uStars.value = u.uHaze.value = u.uCloud.value = u.uMoon.value = 0;
    } else {
      u.uTop.value.copy(gray(M.sky[0]));
      u.uMid.value.copy(gray(M.sky[1]));
      u.uLow.value.copy(gray(M.sky[2], 0.6));
      u.uHaze.value = 1;
      u.uStars.value = wet ? 0 : time === 'night' ? 0.9 : time === 'evening' ? 0.35 : 0;
      u.uMoon.value = !wet && time === 'night' ? 1 : 0;
      u.uCloud.value = wx === 'fog' ? 0 : wet ? 0.5 : dark && time !== 'dusk' ? 0.12 : 0.62;
      u.uCloudC.value.copy(gray(M.sky[2])).lerp(
        new THREE.Color(dark ? '#5a5570' : '#ffffff'),
        wet ? 0.1 : dark ? 0.2 : 0.5
      );
    }

    this.scene.fog =
      !indoor
        ? new THREE.Fog(gray(M.sky[2], 0.6), wx === 'fog' ? 4 : set.roll ? 18 : 15, wx === 'fog' ? 16 : 74)
        : null;
    set.glowers.forEach(f => f(dark));
    const lamps = set.lamps.map(l => ({ ...l, i: l.i * (dark ? 1 : l.day ?? 0) })).sort((a, b) => b.i - a.i);

    this.pts.forEach((p, i) => {
      const l = lamps[i];
      if (l) {
        p.position.set(...l.p);
        p.color.set(l.c);
        p.intensity = l.i;
        p.distance = l.d;
      } else p.intensity = 0;
    });

    this.outside(time, wx);
    this.falling(wx);
    this.panes(wx);
    this.motes.pts.visible = indoor || time === 'golden';
    this.motes.u.uC.value.set('#ffffff').lerp(this.tint, 0.45);
    this.grid.u.uK.value = indoor ? 0.9 : dark ? 0.5 : 0.22;
    this.grid.u.uBase.value.set('#070b10');
    this.grid.u.uFill.value = indoor || !this.land ? 1 : 0;
    this.lit = isDark(time);
    RVP.uFaceC.value.set(
      indoor ? '#ffeedd' : time === 'night' ? '#eef1ff' : time === 'golden' || time === 'dusk' ? '#ffe2cc' : '#fff3e6'
    );
  }

  /** The graphics were gone for a moment: paint the light and the view outside again. */
  relight() {
    if (this.set) this.light(this.time, this.weather);
  }

  private lit = false;

  get dark() { return this.lit; }

  get solid(): Solids { return (this.solid_ ||= new Solids(this.solids)); }

  private solid_: Solids | null = null;

  /** Where everybody is, or is headed. */
  standing(): Round[] { return this.around(''); }

  /** What's behind the windows, or all around if this is outdoors. */
  private outside(time: string, wx: string) {
    const set = this.set!;

    for (const o of [this.view, this.land])
      if (o) {
        this.scene.remove(o);
        o.traverse((q: any) => q.geometry?.dispose());
      }

    this.view = this.land = null;

    if (set.indoor) {
      if (set.gaps.length) {
        RVO.uGapZ.value = set.gapZ;
        RVO.uGap.value.forEach((g, i) => {
          const q = set.gaps[i];
          q ? g.set(...q) : g.set(0, 0, 0, 0);
        });
        this.view = windowView(set.view || 'houses', time, wx, set.gapZ, set.floorUp || 0);
      }
    } else {
      this.view = horizonRing(set.view || 'houses', time, wx);
      if (set.land) {
        const m = set.land.m.clone() as THREE.MeshStandardMaterial;
        m.transparent = true;
        const g = new THREE.PlaneGeometry(96, 96);

        if (m.map) {
          m.map = m.map.clone();
          m.map.repeat.set(96 / set.land.tile, 96 / set.land.tile);
          m.map.needsUpdate = true;
        }

        this.land = new THREE.Mesh(g, m);
        this.land.rotation.x = -Math.PI / 2;
        this.land.position.y = set.land.y;
        this.land.receiveShadow = true;
        this.land.renderOrder = -6;
        this.land.userData.noscan = true;
        this.scene.add(this.land);
        this.grid.mesh.position.y = set.land.y + 0.004;
      }
    }

    if (this.view) this.scene.add(this.view);
  }

  private falling(wx: string) {
    for (const o of [this.rain, this.snow])
      if (o) {
        this.scene.remove(o);
        o.geometry.dispose();
      }

    this.rain = this.snow = null;
    const set = this.set!;
    if (set.indoor) return;

    if (wx === 'rain') {
      const n = 700, p = new Float32Array(n * 6), r = rng(3);

      for (let i = 0; i < n; i++) {
        let x = (r() - 0.5) * 13;
        const y = r() * 7, z = (r() - 0.5) * 10;
        if (set.car && x > -0.95 && x < 1.75 && z > -2.2 && z < 2.1) x += 3.6;
        p.set([x, y, z, x + 0.012, y + 0.22 + r() * 0.16, z], i * 6);
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.rain = new THREE.LineSegments(
        g,
        new THREE.LineBasicMaterial({ color: '#cfe0ea', transparent: true, opacity: 0.34 })
      );
      this.rain.frustumCulled = false;
      this.scene.add(this.rain);
    }

    if (wx === 'snow') {
      const d = dust(700, [13, 7, 10]), m = d.pts.material as any;
      d.u.uC.value.set('#ffffff');
      m.vertexShader = m.vertexShader.replace('uT*(.02+.03*aS)', '-uT*(.35+.3*aS)').replace('1.2+2.6*aS', '4.+5.*aS');
      this.snow = d.pts;
      (this.snow as any).u = d.u;
      this.scene.add(d.pts);
    }
  }

  /** Rain and snow on the window. */
  private panes(wx: string) {
    for (const g of this.set!.glass) {
      const m = g.material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.map = null;

      if (wx === 'rain' || wx === 'snow') {
        const q = (g.geometry as THREE.PlaneGeometry).parameters;
        const t = (m.map = wetGlass(wx).clone());
        const size = this.set!.car ? 0.42 : 0.9;
        t.repeat.set(q.width / size, q.height / size);
        t.needsUpdate = true;
      }

      m.opacity = m.map ? 0.55 : 0.07;
      m.color.set(m.map ? '#ffffff' : '#bcd6e4');
      m.needsUpdate = true;
    }
  }

  /** Police lights, a TV, an ambulance: one light that whatever is flashing can use. */
  flicker(color: string, at: THREE.Vector3, intensity: number, reach = 9) {
    this.flash.color.set(color);
    this.flash.position.copy(at);
    this.flash.intensity = intensity;
    this.flash.distance = reach;
  }

  /**
   * A soft light in front of every face, strong enough to read it. Whoever matters gets a little more, and darker skin
   * needs more of it to look like itself. It only touches people, so the room stays as dark as it is.
   */
  private glow = new Map<string, number>();

  private faces(dt: number) {
    const P = RVP.uFaceP.value, L = RVP.uFaceL.value, eye = this.camera.position;
    let n = 0;

    for (const [id, p] of this.everybody()) {
      if (n >= FACES || !p.root.visible || p.calling) continue;
      const skin = Math.max(0.03, lightness(p.look.skin));
      const main = id === this.speaker || id === this.subject || this.onstage.length < 2;

      // What the face should look like, and how much light that takes on this skin
      const want =
        this.lit
          ? 0.42 * Math.pow(skin, 0.21) * (this.set!.car ? 0.78 : this.set!.indoor ? 1 : 1.3)
          : 0.1 * Math.pow(skin, 0.18);
      const goal = (want / skin) * (main ? 1 : 0.86) * (this.set!.face ?? 1);
      const now = this.glow.get(id) ?? goal;
      const k = lerp(now, goal, 1 - Math.exp(-dt * 3));
      this.glow.set(id, k);

      // a little above the middle of the head, so there's less of it on their clothes
      const h = p.headWorld(tmpV);
      h.y += p.posture === 'lie' ? 0.05 : 0.16 * p.scale;
      P[n].set(h.x, h.y, h.z, k);
      const d = tmpW.copy(eye).sub(h);
      d.y = 0;
      const far = Math.max(0.2, d.length());
      d.divideScalar(far);
      L[n].set(h.x + d.x * 1.1 + d.z * -0.6, h.y + 0.62, h.z + d.z * 1.1 + d.x * 0.6, skin);
      n++;
    }

    for (; n < FACES; n++) P[n].w = 0;
  }

  private *everybody(): Generator<[string, Puppet]> {
    for (const e of this.cast) if (!this.off.has(e[0])) yield e;
    let i = 0;
    for (const p of this.set?.extras || []) yield ['extra' + i++, p];
  }

  /** People who'd normally come to the window, but were told to sit down in this car. */
  private aboard = new Set<string>();

  private atWindow(id: string) { return !!this.set?.car && OUTSIDE.has(id) && !this.aboard.has(id); }

  // ---------- people ----------
  /** People sit down to dinner without being told. */
  static SITS = new Set(['restaurant', 'cafe', 'meeting', 'waitingroom', 'bar', 'hotelbar', 'icu']);

  addCast(
    list: { id: string; as?: string; look?: string[] }[],
    offstage: Set<string>,
    standing: Set<string> = new Set()
  ) {
    for (const p of this.cast.values()) p.dispose();
    for (const m of [this.cast, this.home, this.seatOf, this.pacing, this.walks, this.talk, this.turned, this.glow])
      m.clear();
    this.unseen.clear();
    this.aboard.clear();
    this.order = list.filter(c => c.id !== 'baby').map(c => c.id);

    for (const c of list) {
      if (c.id === 'baby') continue;
      const p = new Puppet(lookFor(c, this.player));
      this.cast.set(c.id, p);
      reveal(p.root, 'person');
      drawAt(p.root, -3);
      this.scene.add(p.root);
      p.lieY = this.set?.floorY || 0;
    }

    this.off = new Set([...offstage].filter(i => this.cast.has(i)));
    this.block(true);
    if (!World.SITS.has(this.name)) return;

    for (const id of this.onstage) {
      if (standing.has(id) || ['barkeep', 'officer', 'guard', 'clerk', 'nurse'].includes(id)) continue;
      const p = this.cast.get(id)!, s = this.set!.seats[this.freeSeat(id)];
      if (!s || s.h < 0.2) continue;
      p.place(s.x, s.z, s.yaw);
      p.seatH = s.h;
      p.pose('sit');
      this.home.set(id, { x: s.x, z: s.z, yaw: s.yaw });
      p.settle();
    }
  }

  get onstage() { return this.order.filter(i => !this.off.has(i)); }

  isOff(id: string) { return this.off.has(id); }

  /** Everyone gets a mark. Whoever is already standing somewhere stays there. */
  private block(snap: boolean) {
    const on = this.onstage;

    on.forEach((id, i) => {
      const p = this.cast.get(id)!;
      if (!snap && (this.home.has(id) || this.seatOf.has(id) || p.posture === 'lie' || this.raised.has(id))) return;
      const h = this.markFor(id, i, on.length);
      this.home.set(id, h);
      if (snap) p.place(h.x, h.z, h.yaw);
      p.root.visible = p.visible = true;
    });

    if (!snap) return;
    for (const id of on) this.cast.get(id)!.settle();
    for (const id of this.off) {
      const p = this.cast.get(id)!;
      p.root.visible = p.visible = false;
    }
  }

  private markFor(id: string, i: number, n: number): Mark {
    const set = this.set!, M = set.marks, p = this.cast.get(id)!;

    const at = (a: any, b: any, t: number): Mark => ({
      x: lerp(a.x, b.x, t),
      z: lerp(a.z, b.z, t),
      yaw: lerp(a.yaw || 0, b.yaw || 0, t)
    });

    const full = (m: any): Mark => ({ x: m.x, z: m.z, yaw: m.yaw || 0 });

    if (set.car) {
      if (this.atWindow(id)) {
        p.lieY = -0.32;
        return this.carSeat === 'driver' ? full(M[0]) : { x: 0.78 - M[0].x, z: M[0].z, yaw: Math.PI / 2 };
      }
      const s = set.seats[this.freeSeat(id)];
      p.posture = 'sit';
      p.arms = 'sitrest';
      p.seatH = s.h;
      return { x: s.x, z: s.z, yaw: s.yaw };
    }

    const taken = [...this.home].filter(([k]) => k !== id && !this.off.has(k)).map(e => e[1]);
    const clear = (h: P2, far = 0.62) =>
      taken.every(o => Math.hypot(o.x - h.x, o.z - h.z) > far) && this.floorAt(h.x, h.z);
    let h =
      n === 2 && M[2] && !taken.length ? at(M[0], M[2], 0.62) :
      n === 2 && M[2] && taken.length === 1 && Math.abs(taken[0].x - at(M[0], M[2], 0.62).x) < 0.05 ? at(
        M[0],
        M[1],
        0.62
      ) :
      full(M[i % M.length]);

    // Right in front of somebody's face, or right behind somebody's back?
    const covers = (q: P2) => taken.some(o => this.hides(q, o) || this.hides(o, q));

    if (!clear(h, 0.55) || covers(h)) {
      // Somebody's there, or a table is, or they'd hide somebody. Try the other marks, then step aside.
      const near = [
        ...M.map(full),
        ...[0.35, -0.35, 0.65, -0.65].flatMap(d => [{ ...h, x: h.x + d }, { ...h, x: h.x + d, z: h.z + 0.3 }])
      ];
      h =
        near.find(q => clear(q, 0.72) && !covers(q)) ||
        near.find(q => clear(q, 0.58) && !covers(q)) ||
        (clear(h, 0.55) ? h : near.find(q => clear(q, 0.72)) || near.find(q => clear(q, 0.5)) || h);
    }

    return this.clearOf(id, h);
  }

  /** Seen from where you are, does somebody at `front` stand right in front of somebody at `back`? */
  private hides(front: P2, back: P2) {
    const eye = this.set!.cam.pos;
    if (front.z - back.z < 0.25 || front.z > eye[2] - 0.5) return false;
    const t = (front.z - eye[2]) / (back.z - eye[2]);
    return Math.abs(eye[0] + (back.x - eye[0]) * t - front.x) < 0.42;
  }

  /** The nearest free spot where a standing person doesn't hide anybody behind them. */
  private aside(id: string, h: Mark): Mark {
    const others = [...this.home].filter(([k]) =>
      k !== id && !this.off.has(k) && this.cast.get(k)!.posture !== 'lie').map(e => e[1]);
    const hidden = (q: P2) => others.some(o => this.hides(q, o));
    if (this.set!.car || !hidden(h)) return h;
    const out = h.x < 0 ? -1 : 1;

    for (let d = 0.35; d < 1.8; d += 0.15)
      for (const s of [out, -out])
        for (const dz of [0, -0.25, 0.25]) {
          const q = { ...h, x: h.x + s * d, z: h.z + dz };
          const free = others.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 0.66) && Math.abs(q.x) < this.box.x - 0.45;
          if (free && !hidden(q) && this.floorAt(q.x, q.z)) return q;
        }

    return h;
  }

  private freeSeat(id: string) {
    const set = this.set!.seats;
    const used = new Set([...this.seatOf].filter(e => e[0] !== id).map(e => e[1]));
    const flat = [...this.cast].filter(e => e[0] !== id && !this.off.has(e[0]) && e[1].posture === 'lie').map(e =>
      e[1]);
    const kid = this.cast.get(id)?.look.age === 'kid';
    const order = set.map((_, i) => i);

    // Small children sit in the back of a car
    if (this.set!.car) {
      if (kid) order.splice(0, order.length, 1, 2, 0, 3);
      else if (this.carSeat === 'passenger') order.splice(0, order.length, 1, 2, 3);
      else if (this.carSeat === 'back') order.splice(0, order.length, 2, 0);
    }

    for (const i of order)
      if (
        set[i] &&
        !set[i].alone &&
        !set[i].last &&
        !used.has(i) &&
        set[i].h < 0.7 &&
        !flat.some(p => Math.abs(set[i].z - p.pos.z) < 0.45 && Math.abs(set[i].x - p.pos.x) < 0.95)
      ) {
        this.seatOf.set(id, i);
        return i;
      }

    this.seatOf.set(id, 0);
    return 0;
  }

  /** Is there bare floor here, with room for a pair of feet? */
  private floorAt(x: number, z: number) {
    const y = this.set?.floorY || 0;
    for (const [dx, dz] of [[0, 0], [0.13, 0], [-0.13, 0], [0, 0.12], [0, -0.12]]) {
      tmpV.set(x + dx, y + 1.05, z + dz);
      if (this.solid.blocked(tmpV, DOWN, 0.9)) return false;
    }
    return true;
  }

  /**
   * Somewhere to sit on the floor, close to where they are, with nothing between them and you. Chairs hide people who
   * are down there.
   */
  private openFloor(id: string, h: Mark): Mark {
    const set = this.set!, eye = V(...set.cam.pos), y0 = set.floorY || 0;
    const k = this.cast.get(id)!.scale;
    if (set.car) return h;
    const fits = (x: number, z: number) =>
      [[0, 0], [0.26, 0.08], [-0.26, 0.08], [0, 0.36]].every(([a, b]) => this.floorAt(x + a, z + b)) &&
      ![...this.home].some(([o, g]) => o !== id && !this.off.has(o) && Math.hypot(g.x - x, g.z - z) < 0.75);

    const open = (x: number, z: number) => [[0, 0.8], [0, 0.45], [-0.2, 0.6], [0.2, 0.6]].every(([a, u]) => {
      const d = V(x + a, y0 + u * k, z).sub(eye), L = d.length();
      return !this.solid.blocked(eye, d.divideScalar(L), L - 0.22);
    });

    for (let r = 0; r < 2.1; r += 0.3)
      for (let i = 0; i < (r ? 14 : 1); i++) {
        const t = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 7);
        const x = h.x + Math.sin(t) * r, z = h.z + Math.cos(t) * r;
        if (Math.abs(x) < this.box.x - 0.5 && z > -this.box.z + 0.5 && z < 1.3 && fits(x, z) && open(x, z))
          return { x, z, yaw: Math.atan2(eye.x - x, eye.z - z) };
      }

    return h;
  }

  /** Move a standing place sideways if somebody is already sitting or lying there. */
  private clearOf(id: string, h: Mark): Mark {
    for (const [k, q] of this.home) {
      const o = this.cast.get(k);
      if (k === id || !o || this.off.has(k) || (!this.seatOf.has(k) && o.posture !== 'lie')) continue;
      const r = o.posture === 'lie' ? 0.75 : 0.62;
      if (Math.hypot(h.x - q.x, h.z - q.z) < r) {
        const s = h.x >= q.x ? 1 : -1;
        h = { ...h, x: q.x + s * r * 0.95, z: Math.max(h.z, q.z + 0.18) };
      }
    }
    return h;
  }

  /** Not shoulder to shoulder with somebody who's already there, if there's room to stand a little further over. */
  private apart(id: string, h: Mark): Mark {
    for (const [k, q] of this.home) {
      if (k === id || this.off.has(k) || this.cast.get(k)?.calling) continue;
      const dx = h.x - q.x, dz = h.z - q.z, far = Math.hypot(dx, dz);
      if (far >= 0.55 || far < 0.01) continue;
      const over = { ...h, x: q.x + (dx / far) * 0.58, z: q.z + (dz / far) * 0.58 };
      if (this.floorAt(over.x, over.z)) h = over;
    }
    return h;
  }

  // ---------- getting around ----------
  private walks = new Map<string, Walk>();

  /** Where somebody is, or where they're on their way to, and which way they'll be looking. */
  placeOf(id: string): Mark | null {
    const p = this.cast.get(id);
    return this.home.get(id) || (p ? { x: p.pos.x, z: p.pos.z, yaw: p.yaw } : null);
  }

  /** The room everybody else takes up, for somebody who has to get past them. */
  private around(id: string): Round[] {
    const L: Round[] = [];
    for (const [k, p] of this.cast) {
      if (k === id || this.off.has(k) || !p.root.visible || p.calling || p.posture === 'lie') continue;
      const g = this.walks.has(k) ? this.home.get(k) || p.pos : p.pos;
      L.push({ x: g.x, z: g.z, r: 0.36 });
    }
    return L;
  }

  /** Walk there, around whatever is in the way. */
  private go(id: string, x: number, z: number, yaw: number, o: Partial<Walk> = {}) {
    const p = this.cast.get(id)!;
    this.walks.delete(id);
    const to = { x, z }, far = Math.hypot(p.pos.x - x, p.pos.z - z);
    if (far < 0.04 && !o.done) {
      p.moveTo(x, z, yaw);
      return;
    }
    const path =
      this.set!.car ? [to] :
      far < 0.3 && !o.seat ? [to] :
      this.floor.path({ x: p.pos.x, z: p.pos.z }, to, this.around(id), o.seat ? { yaw: o.seat.yaw } : undefined);
    this.walks.set(id, { path, yaw, speed: 1.5, check: 0, age: 0, ...o });
    this.steer(id, p, this.walks.get(id)!, 0);
  }

  private steer(id: string, p: Puppet, w: Walk, dt: number) {
    w.age += dt;
    w.check += dt;
    p.walkSpeed = w.speed;
    const here = { x: p.pos.x, z: p.pos.z };
    const dist = (q: P2) => Math.hypot(q.x - here.x, q.z - here.z);

    // Round the corner instead of stopping at it
    while (
      w.path.length > 1 &&
      (dist(w.path[0]) < 0.12 || (dist(w.path[0]) < 0.4 && !w.seat && this.floor.straight(here, w.path[1])))
    ) {
      w.path.shift();
      if (w.path.length === 1 && w.seat) {
        this.takeSeat(id, p, w);
        return;
      }
    }

    if (w.check > 0.45 && w.path.length > 1 && !w.seat && !w.way) {
      w.check = 0;
      const others = this.around(id);
      if (!this.floor.straight(here, w.path[0], others))
        w.path = this.floor.path(here, w.path[w.path.length - 1], others);
    }

    if (w.door) this.mind(id, p, w);
    const next = w.path[0], L = dist(next);

    if (w.path.length === 1) p.moveTo(next.x, next.z, w.yaw);
    else
      p.moveTo(
        here.x + ((next.x - here.x) / Math.max(0.01, L)) * Math.max(L, 0.85),
        here.z + ((next.z - here.z) / Math.max(0.01, L)) * Math.max(L, 0.85)
      );

    if ((w.path.length === 1 && L < 0.045) || w.age > 9) {
      this.walks.delete(id);
      if (w.age > 9) p.place(next.x, next.z, w.yaw);
      if (w.door && !w.passed && !w.door.held) w.door.swing('close');
      w.done?.();
    }
  }

  /** The last step onto a chair is a slide, not a walk. */
  private takeSeat(id: string, p: Puppet, w: Walk) {
    const s = w.seat!;
    this.walks.delete(id);

    if (s.h < 0.2) {
      p.moveTo(s.x, s.z, s.yaw);
      p.posture = 'floor';
    } else {
      p.seatH = s.h;
      p.pose('sit');
      p.slide = true;
      p.moveTo(s.x, s.z, s.yaw);
    }

    w.done?.();
  }

  /** Open the door in time, and close it behind them. */
  private mind(id: string, p: Puppet, w: Walk) {
    const d = w.door!;
    const far = Math.hypot(p.pos.x - d.at.x, p.pos.z - d.at.z);
    const side = (p.pos.z - d.at.z) * d.at.into;
    if (!w.passed && far < 1.25 && d.open < 0.9) d.swing('open');
    if (w.passed) return;
    if (w.way === 1 && side > 0.62) {
      w.passed = true;
      if (!this.comingThrough(id, d) && !d.held) d.swing('close');
    }

    if (w.way === -1 && side < -0.34) {
      w.passed = true;
      if (w.slam) {
        d.held = false;
        d.swing('slam', w.slam === 'hard');
      } else if (!this.comingThrough(id, d) && !d.held) d.swing('close');
    }
  }

  private comingThrough(id: string, d: Door) {
    for (const [k, w] of this.walks) if (k !== id && w.door === d && !w.passed) return true;
    return false;
  }

  /** Which door, or where at the side of the picture, somebody comes from. */
  private lastDoor = new Map<string, Door>();

  private side(id: string, x = 0): P2 {
    const set = this.set!;
    if (set.from?.length) {
      const L = set.from.slice().sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
      return x ? L[0] : set.from[(hash(id) + this.order.indexOf(id)) % set.from.length];
    }
    const s = x ? Math.sign(x) : (hash(id) + this.order.indexOf(id)) % 2 ? 1 : -1;
    const z = -0.2, d = this.to.p.z - z;
    const half = Math.tan((this.to.f * Math.PI) / 360) * (engine.w / engine.h) * d;
    return { x: s * Math.min(Math.max(half + 0.75, 2.6), this.box.x + 1.3), z };
  }

  enter(id: string) {
    const p = this.cast.get(id), set = this.set!;
    if (!p || !this.off.has(id)) return;
    this.off.delete(id);
    this.unseen.delete(id);
    this.seatOf.delete(id);
    this.home.delete(id);
    this.walks.delete(id);
    this.turned.delete(id);
    p.onArrive = null;
    p.lieY = set.floorY || 0;
    this.awayFrom.delete(id);
    if (set.car) return this.getIn(id, p);
    this.block(false);
    const h = this.home.get(id)!;
    p.posture = 'stand';
    p.rest();
    p.root.visible = p.visible = true;

    if (set.arrive) {
      // Somewhere with its own way in, like a seat in the audience
      const q = set.arrive(id, this.onstage.indexOf(id));
      if (q) {
        p.place(q.x, q.z, q.yaw);
        this.home.set(id, q);
        if (q.h) {
          p.seatH = q.h;
          p.pose('sit');
        }
        p.settle();
        return;
      }
    }

    const d =
      set.from?.length ? null :
      this.lastDoor.get(id) && set.doors.includes(this.lastDoor.get(id)!) ? this.lastDoor.get(id)! :
      set.doors[0];

    if (d) {
      this.lastDoor.set(id, d);
      const a = d.at;
      p.place(a.out.x, a.out.z - a.into * 0.25, a.into > 0 ? 0 : Math.PI);
      this.go(id, h.x, h.z, h.yaw, { speed: 2.1, door: d, way: 1 });
      const w = this.walks.get(id)!;
      w.path = [a.inside, ...this.floor.path(a.inside, h, this.around(id))];
      d.swing('open');
      return;
    }

    const from = this.side(id);
    p.place(from.x, from.z, -Math.sign(from.x) * 1.3);
    this.go(id, h.x, h.z, h.yaw, { speed: 2.1 });
  }

  /** Into the car, or up to its window. */
  private getIn(id: string, p: Puppet) {
    const set = this.set!;
    const h = this.markFor(id, 0, 1);
    this.home.set(id, h);
    p.root.visible = p.visible = true;

    if (this.atWindow(id)) {
      const s = Math.sign(h.x - 0.39);
      p.posture = 'stand';
      p.rest();
      p.place(h.x + s * 0.55, h.z - 2.9, 0);
      this.walks.set(id, { path: [{ x: h.x + s * 0.12, z: h.z - 0.7 }, h], yaw: h.yaw, speed: 1.6, check: 0, age: 0 });
      return;
    }

    p.lieY = 0;
    p.settle();
    const s = h.x < 0.39 ? -1 : 1;
    set.car!.door?.(s < 0 ? 'passenger' : 'driver', true);
    p.place(h.x + s * 0.85, h.z, h.yaw);
    p.slide = true;
    p.moveTo(h.x, h.z, h.yaw);
    this.later(1.1, () => set.car!.door?.(s < 0 ? 'passenger' : 'driver', false));
  }

  /** Leaves through the door, which opens and closes by itself. With `slam`, it doesn't close gently. */
  leave(id: string, slam = false) {
    const p = this.cast.get(id), set = this.set!;
    if (!p || this.off.has(id)) return;
    this.off.add(id);
    this.seatOf.delete(id);
    this.home.delete(id);
    this.turned.delete(id);
    this.pacing.delete(id);
    this.talk.delete(id);
    if (this.covered === id) this.uncover();
    const hide = () => {
      if (this.off.has(id)) p.root.visible = p.visible = false;
    };
    if (this.subject === id) this.shot('wide');
    this.stuff.leaving(id);

    if (set.car) {
      const s = p.pos.x < 0.39 ? -1 : 1;
      if (p.posture === 'sit') {
        set.car.door?.(s < 0 ? 'passenger' : 'driver', true);
        p.slide = true;
        p.moveTo(p.pos.x + s * 1.1, p.pos.z);
        this.later(0.75, () => {
          hide();
          set.car!.door?.(s < 0 ? 'passenger' : 'driver', false, slam);
        });
      } else
        this.walks.set(id, {
          path: [{ x: p.pos.x + s * 0.5, z: -3.4 }],
          yaw: Math.PI,
          speed: 1.6,
          check: 0,
          age: 0,
          done: hide
        });
      return;
    }

    p.posture = 'stand';
    if (p.arms !== 'phone') p.rest();
    if (this.raised.delete(id)) p.lieY = set.floorY || 0;
    if (set.arrive?.(id, 0)) {
      this.later(0.2, hide);
      return;
    }

    const d =
      set.doors.length && !set.from?.length
        ? set.doors.reduce((a, b) => (
          Math.hypot(b.at.x - p.pos.x, b.at.z - p.pos.z) < Math.hypot(a.at.x - p.pos.x, a.at.z - p.pos.z) ? b : a
        ))
        : null;

    if (!d) {
      const q = this.side(id, p.pos.x || 0.01);
      this.go(id, q.x, q.z, 0, { speed: 2.1, done: hide });
      if (slam) this.jolt(null, false);
      return;
    }

    this.lastDoor.set(id, d);
    const a = d.at, mood = p.mood;

    this.go(id, a.inside.x, a.inside.z, 0, {
      speed: slam ? 2.6 : 2.1,
      door: d,
      way: -1,
      slam: slam ? (mood === 'furious' || mood === 'angry' ? 'hard' : 'soft') : undefined,
      done: hide
    });

    const w = this.walks.get(id);
    if (w) w.path.push({ x: a.out.x, z: a.out.z - a.into * 0.25 });
    else hide();
  }

  exit(id: string) { this.leave(id); }

  /** The room's main door, by itself. */
  door(how: 'open' | 'close' | 'slam') {
    const set = this.set;
    if (!set) return;
    if (set.car?.door) {
      set.car.door('passenger', how === 'open', how === 'slam');
      return;
    }
    const d = set.doors[0];
    if (d) {
      d.held = how === 'open';
      d.swing(how, how === 'slam');
    } else if (how === 'slam') this.jolt(null, false);
  }

  /** The door slammed. Everything near it jumps, and if it was bad, a picture comes off the wall. */
  private shake = 0;
  private fallen: { o: THREE.Object3D; v: number; t: number; y: number; hit: boolean }[] = [];

  private jolt(d: Door | null, hard: boolean) {
    this.shake = hard ? 1 : 0.6;
    const set = this.set!;
    if (d) this.stuff.puff(V(d.at.x, 0.05, d.at.z + d.at.into * 0.1), d.at.w);
    const x = d ? d.at.x : 0;
    const near = set.pics.filter(o => o.position.y > 0.9 && !this.fallen.some(f => f.o === o)).sort((a, b) =>
      Math.abs(a.position.x - x) - Math.abs(b.position.x - x));
    near.slice(0, 3).forEach((o, i) => {
      o.rotation.z += (i % 2 ? -1 : 1) * (hard ? 0.09 : 0.05) * (1 + hash(String(o.id)) % 3) * 0.6;
    });
    if (hard && near[0]) this.fallen.push({ o: near[0], v: 0, t: 0, y: near[0].position.y, hit: false });
  }

  private drop_(dt: number) {
    for (const f of this.fallen) {
      if (f.hit) continue;
      f.t += dt;
      if (f.t < 0.12) continue;
      const o = f.o;
      const box = new THREE.Box3().setFromObject(o);
      const half = (box.max.y - box.min.y) / 2;
      const floor = (this.set!.floorY || 0) + half * 0.94;
      f.v += 9.2 * dt;
      o.position.y = Math.max(floor, o.position.y - f.v * dt);
      o.rotation.z += dt * 0.9;
      o.position.z += dt * 0.12;

      if (o.position.y <= floor) {
        f.hit = true;
        o.position.z += 0.07;
        o.rotation.x = -0.2;
        this.shake = Math.max(this.shake, 0.5);
        this.stuff.puff(o.position.clone().setY(this.set!.floorY || 0), 0.4);
      }
    }
  }

  private timers: { t: number; f: () => void }[] = [];

  later(s: number, f: () => void) {
    this.timers.push({ t: s, f });
  }

  /** Somebody on the phone: they light up in front of you instead of walking in. */
  call(id: string, how = 'call') {
    const p = this.cast.get(id), set = this.set!;
    if (!p) return;
    this.off.delete(id);
    this.unseen.delete(id);
    this.seatOf.delete(id);
    this.walks.delete(id);
    this.home.delete(id);
    p.onArrive = null;
    p.posture = 'stand';
    p.lieY = set.floorY || 0;

    if (set.car) {
      const q = set.seats[this.freeSeat(id)];
      p.posture = 'sit';
      p.seatH = q.h;
      p.lieY = 0;
      p.place(q.x, q.z, q.yaw);
      this.home.set(id, { x: q.x, z: q.z, yaw: q.yaw });
    } else {
      this.block(false);
      const h = this.home.get(id)!;
      p.place(h.x, h.z, h.yaw);
    }

    this.byText.delete(id);
    if (how === 'texts') this.byText.add(id);
    p.pose(how === 'texts' ? 'text' : 'phone');
    p.settle();
    p.root.visible = p.visible = true;
    p.call(true);
  }

  /** You can hear them, but there's a door or a wall in the way. */
  private unseen = new Set<string>();

  isUnseen(id: string) { return this.unseen.has(id) && this.off.has(id); }

  /** Everybody who was on the phone in the room puts it down. */
  hangUp() {
    for (const [k, p] of this.cast) if (!this.off.has(k) && !p.calling && p.arms === 'phone') p.rest();
  }

  private byText = new Set<string>();

  isCall(id: string) { return !!this.cast.get(id)?.calling && !this.off.has(id); }

  /** They're texting you, not talking. */
  isText(id: string) { return this.isCall(id) && this.byText.has(id); }

  // ---------- poses ----------
  private raised = new Set<string>();
  private cover: THREE.Object3D | null = null;
  private covered = '';
  private pacing = new Map<string, number>();
  private awayFrom = new Set<string>();

  private uncover() {
    if (this.cover) {
      this.cast.get(this.covered)?.tuck(false);
      this.scene.remove(this.cover);
      this.cover.traverse((o: any) => o.geometry?.dispose());
      this.cover = null;
      this.covered = '';
    }
  }

  /** People who were put somewhere for a reason: which way they face until they move again, and who they look at. */
  private staged = new Map<string, { yaw: number; look?: string; during?: string }>();

  /** Who's got whom by the wrist. */
  private grip: { by: string; of: string } | null = null;

  private letGo() {
    const g = this.grip;
    this.grip = null;
    for (const id of g ? [g.by, g.of] : []) {
      const p = this.cast.get(id);
      p?.reach('L', null);
      p?.reach('R', null);
      if (p && ['holdwrist', 'pulled'].includes(p.arms)) p.rest();
    }
  }

  /** They're doing something else now. */
  private unstage(id: string) {
    this.staged.delete(id);
    const p = this.cast.get(id);
    if (p) {
      p.brace = null;
      p.eyesDown = false;
    }
    if (this.grip?.by === id || this.grip?.of === id) this.letGo();
  }

  /** `[REMY between DOT]`: a step in front of Dot, turned to you, but you can still see most of her. */
  private stepBetween(id: string, other: string) {
    const eye = this.set!.cam.pos, b = this.placeOf(other), a = this.placeOf(id);
    if (!a || !b) return;
    const to = Math.atan2(eye[0] - b.x, eye[2] - b.z), side = Math.sign(a.x - b.x) || 1;
    const at = (s: number) => ({
      x: b.x + Math.sin(to) * 0.6 + Math.cos(to) * 0.31 * s,
      z: b.z + Math.cos(to) * 0.6 - Math.sin(to) * 0.31 * s
    });
    const free = [at(side), at(-side)].find(q => this.floorAt(q.x, q.z));
    const q = free || this.floor.near(at(side), this.around(id), 0.6);
    const yaw = Math.atan2(eye[0] - q.x, eye[2] - q.z);
    this.seatOf.delete(id);
    this.home.set(id, { ...q, yaw });
    this.staged.set(id, { yaw });
    this.cast.get(id)!.pose('stand');
    this.go(id, q.x, q.z, yaw, { speed: 2.2 });
  }

  private away = new Set<string>();

  /** `[GUARD far]`: as far away from everybody else as they get in here without leaving the picture. */
  private goFar(id: string) {
    const { pos, fov } = this.set!.cam, eye = V(...pos), floor = this.set!.floorY || 0;
    const others = [...this.home].filter(([k]) => k !== id && !this.off.has(k)).map(e => e[1]);
    const half = Math.tan((fov * Math.PI) / 360) * Math.min(1.68, engine.w / engine.h);
    let best: { x: number; z: number; far: number } | null = null;

    for (let z = -this.box.z + 0.45; z < 0.7; z += 0.3)
      for (let x = -this.box.x + 0.45; x < this.box.x - 0.4; x += 0.3) {
        if (Math.abs(x - pos[0]) > half * (pos[2] - z) - 0.42 || !this.floorAt(x, z)) continue;
        if (others.some(o => this.hides({ x, z }, o) || this.hides(o, { x, z }))) continue;
        // from head to shoes, or at least down to the knees
        const seen = [1.5, 1.0, 0.45].map(y => {
          const way = V(x, floor + y, z).sub(eye), far = way.length();
          return !this.solid.blocked(eye, way.divideScalar(far), far - 0.2);
        });
        if (!seen[0] || !seen[1]) continue;
        const near = Math.min(4, ...others.map(o => Math.hypot(o.x - x, o.z - z)));
        const far = near + (seen[2] ? 0.5 : 0);
        if (!best || far > best.far) best = { x, z, far };
      }

    if (!best) return;
    const yaw = Math.atan2(eye.x - best.x, eye.z - best.z);
    this.seatOf.delete(id);
    this.cast.get(id)!.pose('stand');
    this.home.set(id, { x: best.x, z: best.z, yaw });
    this.away.add(id);
    this.go(id, best.x, best.z, yaw);
  }

  /** `[WOMAN footup]`: next to the nearest big thing, with one foot against it, pushing away. */
  private footUp(id: string, p: Puppet, h: Mark) {
    if (this.set!.foothold) h = { ...h, ...this.set!.foothold };
    const from = V(h.x, 0.42 + (this.set!.floorY || 0), h.z);
    let hit: { far: number; angle: number } | null = null;
    for (let i = 0; i < 32; i++) {
      const way = (i / 32) * Math.PI * 2;
      const far = this.solid.first(from, tmpV.set(Math.sin(way), 0, Math.cos(way)), 2.2)?.distance;
      if (far !== undefined && (!hit || far < hit.far)) hit = { far, angle: way };
    }
    if (!hit) return;

    const reach = 0.58 * p.scale, step = hit.far - reach;
    const x = h.x + Math.sin(hit.angle) * step, z = h.z + Math.cos(hit.angle) * step;
    const eye = this.set!.cam.pos, toYou = Math.atan2(eye[0] - x, eye[2] - z);

    // turned halfway toward you, so it's a kick to the side and you can see their face
    const off = angle(toYou - hit.angle), yaw = hit.angle + Math.sign(off || 1) * Math.min(0.9, Math.abs(off));
    const there = angle(hit.angle - yaw);
    const to = V(Math.sin(there), 0, Math.cos(there));
    this.home.set(id, { x, z, yaw });
    this.staged.set(id, { yaw, look: this.grip?.of === id ? this.grip.by : undefined });
    const brace = () => { p.brace = { side: there > 0 ? 'L' : 'R', to, far: 0.58, high: 0.42 / p.scale }; };
    if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.05) brace();
    this.go(id, x, z, yaw, { done: brace });
    if (this.grip?.of === id) this.holdWrist(this.grip.by, id);
  }

  /** `[MAN holdwrist WOMAN]`. If she's got a foot up against something, he's on the other side of her. */
  private holdWrist(id: string, other: string) {
    const a = this.placeOf(id), b = this.placeOf(other), p = this.cast.get(id)!, o = this.cast.get(other);
    if (!a || !b || !o || id === other) return;
    const eye = this.set!.cam.pos, toYou = Math.atan2(eye[0] - b.x, eye[2] - b.z);
    let way = Math.atan2(a.x - b.x, a.z - b.z);
    if (o.brace) way = b.yaw + Math.atan2(o.brace.to.x, o.brace.to.z) + Math.PI;
    const q = { x: b.x + Math.sin(way) * 0.74, z: b.z + Math.cos(way) * 0.74, yaw: way + Math.PI };
    this.home.set(id, q);
    this.staged.set(id, { yaw: q.yaw + clamp(angle(toYou - q.yaw), -0.35, 0.35), look: other });
    if (o.brace) this.staged.get(other)!.look = id;
    else this.staged.set(other, { yaw: way + clamp(angle(toYou - way), -0.75, 0.75), look: id });
    this.grip = { by: id, of: other };
    p.arms = 'holdwrist';
    o.arms = 'pulled';
    this.go(id, q.x, q.z, this.staged.get(id)!.yaw, { done: () => { p.arms = 'holdwrist'; } });
  }

  /** Both arms go to the same spot between the two of them, on every frame. */
  private holdOn() {
    const g = this.grip, a = g && this.cast.get(g.by), b = g && this.cast.get(g.of);
    if (!g) return;
    if (!a || !b || this.off.has(g.by) || this.off.has(g.of)) return this.letGo();
    if (this.walks.has(g.by) || this.walks.has(g.of) || a.pos.distanceTo(b.pos) > 1.2) return;
    const cam = V(...this.set!.cam.pos);

    // the arm that's closer to the other person. If that doesn't decide it, the one you can see.
    const side = (p: Puppet, to: Puppet) => {
      const left = V(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
      const near = left.dot(tmpV.subVectors(to.pos, p.pos));
      return (Math.abs(near) > 0.25 ? near : left.dot(tmpV.subVectors(cam, p.pos))) > 0 ? 'L' : 'R';
    };

    const sa = side(a, b), sb = side(b, a), from = a.shoulder(sa), to = b.shoulder(sb);
    const way = to.clone().sub(from).setY(0).normalize();
    const you = cam.sub(from).setY(0).normalize();
    const at = from.clone().lerp(to, 0.5).setY(Math.min(from.y, to.y) - 0.17).addScaledVector(you, 0.07);
    const up = V(0, 1, 0);
    b.reach(sb, {
      p: at, f: way.clone().negate().addScaledVector(up, 0.45), n: up.clone().negate().addScaledVector(you, 0.4), h: 'open'
    });
    a.reach(sa, {
      p: at.clone().addScaledVector(way, 0.035), palm: true, f: way.clone().addScaledVector(you, -0.9),
      n: up.clone().negate().addScaledVector(you, -0.25), h: 'fist'
    });
  }

  /**
   * Sitting at a table and leaning way over it, toward whoever's there. If they sit next to each other and there's a
   * free chair across from that person, that's the one to lean over from.
   */
  private leanOver(id: string, p: Puppet) {
    const me = this.placeOf(id)!, seats = this.set!.seats;
    const others = [...this.home].filter(([k]) => k !== id && !this.off.has(k) && this.cast.get(k)?.visible);
    const far = ([, q]: [string, Mark]) => Math.hypot(q.x - me.x, q.z - me.z);
    const [who, them] = others.sort((q, r) => far(q) - far(r)).find(q => far(q) < 2.4) || [];

    if (who && them && this.seatOf.has(id)) {
      const taken = new Set([...this.seatOf].filter(([k]) => k !== id && !this.off.has(k)).map(e => e[1]));
      const across = (s: Seat) => Math.abs(s.x - them.x) - Math.abs(s.z - them.z) * 0.6;
      const best = seats
        .map((s, i) => ({ s, i }))
        .filter(({ s, i }) => !taken.has(i) && s.h > 0.3 && s.h < 0.7 && Math.hypot(s.x - them.x, s.z - them.z) < 2.4)
        .sort((a, b) => across(b.s) - across(a.s))[0];
      if (best && across(best.s) > across(seats[this.seatOf.get(id)!]) + 0.3) {
        this.seatOf.set(id, best.i);
        p.pose('stand');
        this.sit(id, p);
      }
      const now = this.placeOf(id)!, to = Math.atan2(them.x - now.x, them.z - now.z);
      this.staged.set(id, { yaw: now.yaw + clamp(angle(to - now.yaw), -0.7, 0.7), look: who, during: 'leanover' });
    }
    p.pose('leanover');
  }

  /** Turned to the side, because from straight ahead you can't see how far somebody bends or reaches. */
  private sideways(id: string, h: Mark, much: number, during: string) {
    const eye = this.set!.cam.pos, toYou = Math.atan2(eye[0] - h.x, eye[2] - h.z);
    if (this.seatOf.has(id) || this.staged.has(id)) return;
    const others = [...this.home].filter(([k]) => k !== id && !this.off.has(k)).map(e => e[1]);
    const crowd = others.reduce((n, q) => n + Math.sign(q.x - h.x), 0);
    // away from everybody else, or toward the middle of the room
    const side = crowd ? -Math.sign(crowd) : h.x > eye[0] ? -1 : 1;
    this.staged.set(id, { yaw: toYou + side * much, during });
  }

  pose(id: string, asked: string) {
    const p = this.cast.get(id), set = this.set!;
    if (!p) return;

    // "between:dot" is a pose and the other person in it
    const [pose, other] = asked.split(':');
    if (pose === 'shades' || pose === 'noshades') return p.pose(pose);
    if (MOVES.has(pose)) this.unstage(id);

    // Looking down, reading, holding something far out or standing sideways: that lasts until they do something else.
    // A nod or a new face isn't something else.
    if (!SMALL.has(pose)) {
      const only = this.staged.get(id)?.during;
      if (only && only !== pose) this.staged.delete(id);
      p.eyesDown = false;
      this.stuff.usual(id);
    }

    // back from the other end of the room, to where they'd usually stand
    if (this.away.has(id) && (pose === 'closer' || pose === 'stand')) {
      this.away.delete(id);
      this.home.delete(id);
      p.pose('stand');
      this.block(false);
      const q = this.home.get(id)!;
      this.go(id, q.x, q.z, q.yaw);
      return;
    }

    const gone = () => {
      p.call(false);
      this.off.add(id);
      this.walks.delete(id);
      this.seatOf.delete(id);
      this.home.delete(id);
      p.root.visible = p.visible = false;
      if (this.subject === id) this.shot('wide');
    };

    if (pose === 'unseen') {
      gone();
      this.unseen.add(id);
      return;
    }

    if (pose === 'call' || pose === 'texts') return this.call(id, pose);
    if (p.calling && (pose === 'enter' || pose === 'exit')) {
      gone();
      if (pose === 'exit') return;
    }
    if (pose === 'enter') return this.enter(id);
    if (pose === 'exit' || pose === 'slamout') return this.leave(id, pose === 'slamout');
    if (this.off.has(id)) this.enter(id);
    const h = this.home.get(id) || { x: 0, z: 0, yaw: 0 };
    const down = p.posture === 'lie' || this.raised.has(id);
    this.pacing.delete(id);
    const moves = ['stand', 'closer', 'back', 'pace', 'ground', 'onbed', 'lie', 'floor', 'hug'].includes(pose);
    if (moves) p.onArrive = null;

    if (this.raised.has(id) && ['closer', 'back', 'hug'].includes(pose)) {
      if (pose === 'hug') {
        p.pose('hug');
        this.shot('close', id);
      }
      return;
    }

    if (down && ['sit', 'stand', 'kneel', 'pace', 'ground', 'counter'].includes(pose)) {
      this.raised.delete(id);
      p.lieY = set.floorY || 0;
      if (this.covered === id) this.uncover();
    }

    if (pose !== 'turnaway' && pose !== 'headdown' && pose !== 'cry' && pose !== 'coverface') this.awayFrom.delete(id);
    const eye = set.cam.pos, toYou = Math.atan2(eye[0] - h.x, eye[2] - h.z);

    switch (pose) {
      case 'ground': {
        this.seatOf.delete(id);
        const q = this.openFloor(id, h);
        const far = Math.hypot(q.x - p.pos.x, q.z - p.pos.z) > 0.12;
        p.pose('stand');
        this.home.set(id, q);
        if (far) this.go(id, q.x, q.z, q.yaw, { done: () => { p.posture = 'floor'; } });
        else p.posture = 'floor';
        return;
      }
      case 'onbed': {
        if (!set.bed || set.bed.yaw) return;
        this.seatOf.delete(id);
        this.walks.delete(id);
        p.pose('stand');
        p.lieY = set.bed.y - 0.05;
        p.place(set.bed.x, set.bed.z - 1.2, 0);
        this.home.set(id, { x: set.bed.x, z: set.bed.z - 1.2, yaw: 0 });
        this.raised.add(id);
        return;
      }
      case 'counter': {
        const i = set.seats.findIndex(q => q.h > 0.7);
        if (i >= 0) this.seatOf.set(id, i);
        p.posture = 'stand';
        return this.pose(id, 'sit');
      }
      case 'sit': return this.sit(id, p);
      case 'stand': {
        if (set.arrive && p.posture === 'sit') {
          p.pose('stand');
          return;
        }
        if ((this.seatOf.has(id) || down) && !set.car) {
          this.seatOf.delete(id);
          this.home.delete(id);
          p.pose('stand');
          this.block(false);
          const q = this.home.get(id)!;
          this.go(id, q.x, q.z, q.yaw);
        } else p.pose('stand');
        return;
      }
      case 'lie':
      case 'floor': return this.lieDown(id, p, pose, h);
      case 'closer':
      case 'back': {
        const last = pose === 'back' ? set.seats.findIndex(s => s.last) : -1;
        if (last >= 0) {
          this.seatOf.set(id, last);
          p.pose('stand');
          return this.sit(id, p);
        }
        if (this.seatOf.has(id) || (p.posture !== 'stand' && p.posture !== 'kneel')) {
          p.tilt = pose === 'closer' ? 0.17 : -0.12;
          return;
        }
        const mate = this.mate(id);
        const m = mate ? this.home.get(mate) : null;
        const to = m && pose === 'back' ? Math.atan2(m.x - h.x, m.z - h.z) : toYou;
        const step = pose === 'closer' ? 0.55 : -0.45;

        const q = this.floor.near(
          { x: h.x + Math.sin(to) * step, z: Math.max(h.z + Math.cos(to) * step, -0.95) },
          this.around(id),
          0.6
        );

        const there = this.apart(id, this.aside(id, this.clearOf(id, { ...q, yaw: h.yaw })));
        const g = { ...there, yaw: pose === 'closer' ? toYou : h.yaw };
        this.home.set(id, g);
        this.go(id, g.x, g.z, g.yaw);
        return;
      }
      case 'turnaway': {
        // From a chair you can only turn so far. The head does the rest (see attend).
        const seated = !!set.car || this.seatOf.has(id);
        p.turn(h.yaw + (h.x > 0 ? 1 : -1) * (seated ? 0.4 : 2.35));
        p.lookAt = null;
        this.awayFrom.add(id);
        return;
      }
      case 'turnback':
        this.turned.delete(id);
        p.turn(h.yaw);
        return;
      case 'pace':
        this.pacing.set(id, 0);
        p.pose('stand');
        return;
      case 'hug': return this.hug(id, p, h);
      case 'between': return this.stepBetween(id, other);
      case 'footup': return this.footUp(id, p, h);
      case 'holdwrist': return this.holdWrist(id, other);
      case 'leanover': return this.leanOver(id, p);
      case 'asleep':
        if (p.posture !== 'lie' && !set.car && !(p.posture === 'sit' && !set.bed)) this.lieDown(id, p, 'lie', h);
        p.pose('asleep');
        return;
      case 'sitalone': {
        const i = set.seats.findIndex(s => s.alone);
        if (i >= 0) {
          this.seatOf.set(id, i);
          p.pose('stand');
        }
        return this.sit(id, p);
      }
      case 'holdseat':
        if (p.posture !== 'sit' && !this.walks.has(id)) this.sit(id, p);
        p.pose('holdseat');
        return;
      case 'far': return this.goFar(id);
      case 'face': return this.mood(id, other);
      case 'wet': return p.soak('front');
      case 'wetsleeve': return p.soak('sleeve');
      case 'lookdown':
        p.eyesDown = true;
        return;
      case 'read':
        p.eyesDown = true;
        this.stuff.holdIt(id, 'reading');
        return;
      case 'choke':
        this.sideways(id, h, 0.62, pose);
        p.pose('choke');
        return;
      case 'holdout':
        this.sideways(id, h, 1.2, pose);
        if (!this.stuff.holdIt(id, 'out')) p.pose('reach');
        return;
      case 'drive': {
        const s = set.seats[3];

        if (set.car && s) {
          this.carSeat = 'passenger';
          this.seatOf.set(id, 3);
          p.place(s.x, s.z, 0);
          this.home.set(id, { x: s.x, z: s.z, yaw: 0 });
          p.posture = 'sit';
          p.seatH = s.h;
          set.car.you?.('passenger');
          this.stuff.reseat();
          this.shot(this.shotKind, this.subject, { cut: true });
        }

        p.pose('drive');
        return;
      }
      default: p.pose(pose);
    }

    if (p.lieY && p.posture !== 'lie' && !set.car && !this.raised.has(id)) p.lieY = set.floorY || 0;
  }

  private sit(id: string, p: Puppet) {
    const set = this.set!;

    if (this.atWindow(id)) {
      // no chair out there, so in they get
      this.aboard.add(id);
      for (const m of [this.walks, this.home, this.seatOf, this.turned]) m.delete(id);
      this.getIn(id, p);
      return;
    }

    if (p.posture === 'sit' && this.seatOf.has(id)) return;
    if (!set.seats.length) {
      p.pose('kneel');
      return;
    }
    if (this.name === 'hospital' && id === 'woman' && !this.seatOf.has(id) && ![...this.seatOf.values()].includes(2))
      this.seatOf.set(id, 2);
    const s = set.seats[this.seatOf.get(id) ?? this.freeSeat(id)];
    this.home.set(id, { x: s.x, z: s.z, yaw: s.yaw });
    p.seatH = s.h;

    for (const [k, q] of this.cast)
      if (k !== id && !this.off.has(k) && !this.seatOf.has(k) && q.posture === 'stand' && this.home.has(k)) {
        const a = this.home.get(k)!, b = this.aside(k, this.clearOf(k, a));
        if (b !== a) {
          this.home.set(k, b);
          this.go(k, b.x, b.z, b.yaw);
        }
      }

    if (Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 0.12 || set.car) {
      p.moveTo(s.x, s.z, s.yaw);
      if (s.h < 0.2) p.posture = 'floor';
      else p.pose('sit');
      return;
    }

    const w = this.walks.get(id);
    this.go(id, s.x, s.z, s.yaw, {
      seat: s,
      speed: 1.6,
      ...(w?.door && !w.passed ? { door: w.door, way: w.way } : {})
    });
    const n = this.walks.get(id);
    if (n && n.path.length === 1) this.takeSeat(id, p, n);
  }

  private lieDown(id: string, p: Puppet, pose: string, h: Mark) {
    const set = this.set!;
    const bed: any =
      pose === 'lie' && set.bed
        ? set.bed
        : { y: set.floorY || 0, ...(set.floor || { x: h.x * 0.5, z: 0.25, yaw: 1.25 }) };
    this.seatOf.delete(id);
    this.walks.delete(id);
    p.pose('lie');
    p.lieY = bed.y;
    p.place(bed.x, bed.z, bed.yaw || 0);
    this.home.set(id, { x: bed.x, z: bed.z, yaw: bed.yaw || 0 });
    p.settle();

    const patient = bed === set.bed ? set.patient : undefined;

    if (patient) {
      // it's their bed now
      patient.who.root.visible = patient.cover.visible = false;
      patient.like(p);
    }

    if (bed.cover) {
      this.uncover();
      const m = (this.cover = quilt(p.scale, bed.cover));
      m.position.set(bed.x, bed.y, bed.z);
      m.rotation.y = bed.yaw || 0;
      p.tuck(true);
      this.scene.add(m);
      this.covered = id;
    }

    if (this.shotKind !== 'wide' || this.mt >= 1)
      this.shot(this.shotKind === 'wide' || this.shotKind === 'est' ? 'wide' : 'close', id, { cut: true });
  }

  /** They come right up to you. */
  private hug(id: string, p: Puppet, h: Mark) {
    const set = this.set!;

    if (set.car || p.posture === 'lie' || this.seatOf.has(id)) {
      p.pose('hug');
      this.shot('close', id);
      return;
    }

    const eye = V(...set.cam.pos);
    const a = Math.atan2(eye.x - h.x, eye.z - h.z);
    const g = { x: h.x + Math.sin(a) * 0.3, z: h.z + Math.cos(a) * 0.3, yaw: a };
    this.home.set(id, g);
    this.turned.delete(id);
    this.go(id, g.x, g.z, a);
    p.pose('hug');
    this.shot('hug', id);
  }

  mood(id: string, m: string) {
    const p = this.cast.get(id);
    if (!p) return;
    p.setMood(m);

    if (this.awayFrom.has(id) && !['cold', 'angry', 'furious', 'hurt', 'numb', 'ashamed'].includes(m)) {
      this.awayFrom.delete(id);
      this.turned.delete(id);
      p.turn((this.home.get(id) || { yaw: 0 }).yaw);
    }
  }

  /** Everybody where they were going, already in position. */
  places() {
    for (let i = 0; i < 4 && this.walks.size; i++)
      for (const [id, w] of [...this.walks]) {
        const p = this.cast.get(id)!, end = w.path[w.path.length - 1];
        this.walks.delete(id);
        p.place(end.x, end.z, w.yaw);
        if (w.seat) this.takeSeat(id, p, { ...w, done: undefined });
        w.done?.();
      }

    for (const t of this.timers.splice(0)) t.f();
    for (const d of this.set?.doors || []) {
      d.swing(d.held ? 'open' : 'close');
      d.finish();
    }
    for (const [k, p] of this.cast) if (!this.off.has(k)) p.finish();
    this.stuff.finish();
  }

  drive(on: boolean, now = false) {
    const r = this.set?.roll;
    if (r) {
      r.goal = on ? 1 : 0;
      if (now) r.v = r.goal;
    }
  }

  carSeat: CarSeat = 'driver';

  // ---------- who's talking to whom ----------
  /** DEV to THANDI: both of them turn to each other. null: back to you. */
  talkTo(id: string, other: string | null) {
    if (!this.cast.has(id)) return;
    if (other && (!this.cast.has(other) || other === id)) other = null;
    const before = this.mate(id);
    this.talk.set(id, other);
    this.turned.delete(id);

    if (other) {
      // whoever's being talked to turns around too
      this.talk.set(other, id);
      this.awayFrom.delete(id);
      this.turned.delete(other);
    } else for (const [k, v] of this.talk) if (v === id && k !== this.speaker) this.turned.delete(k);

    // The camera was already pointed at them a moment ago, before anybody said who they're talking to. Point it again.
    const asked = this.asked;
    if (asked && asked.who === id && this.mate(id) !== before) this.shot(asked.kind, id, asked.o);
  }

  /** Who somebody is dealing with right now, if it isn't you. */
  mate(id: string): string | null {
    const here = (k: string | null | undefined) => (
      k && !this.off.has(k) && this.cast.get(k)?.visible && !this.cast.get(k)!.calling ? k : null
    );
    if (this.cast.get(id)?.calling) return null;
    if (this.talk.has(id)) return here(this.talk.get(id));
    for (const [k, v] of this.talk) if (v === id) return here(k);
    return null;
  }

  private hot(a: string, b: string) {
    return HOT.has(this.cast.get(a)!.mood) || HOT.has(this.cast.get(b)!.mood);
  }

  /** Who's talking. With `you` it's the player, so everybody listens. */
  speak(id: string | null, you = false) {
    this.speaker = id;
    for (const [k, p] of this.cast) {
      p.talking = k === id;
      p.listening = (!!id || you) && k !== id && !this.off.has(k);
    }
    if (!id) this.mouth({ open: 0, wide: 0, round: 0 });
  }

  amp(v: number) {
    const p = this.speaker && this.cast.get(this.speaker);
    if (p) p.amp = v;
  }

  /** How the mouth is shaped right now, every frame while somebody talks. */
  mouth(m: { open: number; wide: number; round: number }) {
    for (const [k, { voice }] of this.cast) {
      if (k === this.speaker) Object.assign(voice, m);
      else if (voice.open) voice.open = voice.wide = voice.round = 0;
    }
  }

  private turned = new Map<string, number>();

  /**
   * Which way somebody faces: toward whoever they're talking to, but never so far that you lose their face. Over the
   * shoulder, all the way.
   */
  yawOf(id: string): number {
    const p = this.cast.get(id)!, h = this.home.get(id);
    if (!h || p.posture === 'lie' || this.awayFrom.has(id)) return p.yaw;
    if (this.staged.has(id)) return this.staged.get(id)!.yaw;
    const x = this.walks.has(id) ? h.x : p.pos.x;
    const z = this.walks.has(id) ? h.z : p.pos.z;
    const eye = this.set!.cam.pos;
    const toYou = Math.atan2(eye[0] - x, eye[2] - z);
    const seated = p.posture === 'sit' || this.seatOf.has(id);
    const reach = seated ? 0.27 : 1.3;
    const within = (yaw: number) => h.yaw + clamp(angle(yaw - h.yaw), -reach, reach);

    if (this.set!.car) {
      if (h.z > -0.6 && this.atWindow(id)) return h.yaw;
      // next to you they turn around in their seat, far enough to look at you. At the wheel only a little.
      const reach = p.arms === 'drive' ? 0.25 : h.z > -0.6 ? 0.62 : 0.42;
      return h.yaw + clamp(angle(Math.atan2(this.to.p.x - x, this.to.p.z - z) - h.yaw), -reach, reach);
    }

    const mate = this.mate(id);
    const at = (k: string) => {
      const g = this.home.get(k) || this.cast.get(k)!.pos;
      return Math.atan2(g.x - x, g.z - z);
    };

    if (mate) {
      const o = at(mate);
      if (this.overFor.includes(id) && this.overFor.includes(mate)) return within(o);
      return within(toYou + clamp(angle(o - toYou), -0.6, 0.6));
    }

    const s = this.speaker;
    const talker = s && s !== id && !this.off.has(s) ? this.cast.get(s) : null;
    if (talker && !talker.calling) return within(toYou + clamp(angle(at(s!) - toYou), -0.34, 0.34));
    return within(lerp(0, angle(toYou - h.yaw), 0.6) + h.yaw);
  }

  private eyes = new Map<string, THREE.Vector3>();

  /** Where they look and how they stand, every frame. */
  private attend(id: string, p: Puppet, t: number) {
    if (this.awayFrom.has(id)) {
      p.lookAt = null;
      if (p.posture !== 'sit') return;

      // sitting: they look off to the side and down, at nothing
      const side = (this.home.get(id)?.x ?? p.pos.x) > 0 ? 1 : -1;
      const a = p.yaw + side * 1.02, eyes = p.headWorld(tmpV);
      let e = this.eyes.get(id);
      if (!e) this.eyes.set(id, (e = V()));
      p.lookAt = e.set(eyes.x + Math.sin(a) * 2, eyes.y - 0.75, eyes.z + Math.cos(a) * 2);
      return;
    }

    if (!this.walks.has(id) && !p.walking && !this.raised.has(id) && p.posture !== 'lie' && this.arrived(id)) {
      const y = this.yawOf(id), was = this.turned.get(id);
      if (was === undefined || Math.abs(angle(was - y)) > 0.13) {
        this.turned.set(id, y);
        p.turn(y);
      }
    }

    const mate = this.staged.get(id)?.look || this.mate(id);
    const s = this.speaker && this.speaker !== id && !this.off.has(this.speaker) ? this.speaker : null;
    const n = hash(id) % 7;
    const look = mate || (s && Math.sin(t * 0.45 + n) > -0.45 ? s : null);
    const q = look ? this.cast.get(look)! : null;
    if (!q || !q.root.visible || (mate && !s && Math.sin(t * 0.31 + n * 2) > 0.93)) {
      p.lookAt = this.set!.car ? this.besideYou(id, p, t + n) : this.camera.position;
      return;
    }
    let e = this.eyes.get(id);
    if (!e) this.eyes.set(id, (e = V()));
    q.headWorld(e);
    e.y += 0.02;
    const head = p.headWorld(tmpV), cam = this.camera.position;
    const toYou = Math.atan2(cam.x - head.x, cam.z - head.z);
    const toThem = Math.atan2(e.x - head.x, e.z - head.z);
    const off = angle(toThem - toYou);
    const max = this.overFor.includes(id) ? 3 : 1.02;

    if (Math.abs(off) > max) {
      const a = toYou + Math.sign(off) * max;
      const r = Math.hypot(e.x - head.x, e.z - head.z);
      e.set(head.x + Math.sin(a) * r, e.y, head.z + Math.cos(a) * r);
    }

    p.lookAt = e;
  }

  /**
   * In a car you sit next to people. A head only turns so far, so this is a point it can reach. Whoever's driving looks
   * over while they talk, and back at the road in between.
   */
  private besideYou(id: string, p: Puppet, t: number): THREE.Vector3 | null {
    const moving = (this.set!.roll?.v ?? 0) > 0.1;
    if (p.arms === 'drive' && moving && Math.sin(t * 1.15) < (p.talking ? -0.45 : 0.1)) return null;
    const at = this.camera.position, head = p.headWorld(tmpV);
    const off = angle(Math.atan2(at.x - head.x, at.z - head.z) - p.yaw);
    if (Math.abs(off) < 1.3) return at;
    const a = p.yaw + Math.sign(off) * 1.3;
    const r = Math.hypot(at.x - head.x, at.z - head.z);
    let e = this.eyes.get(id);
    if (!e) this.eyes.set(id, (e = V()));
    return e.set(head.x + Math.sin(a) * r, at.y, head.z + Math.cos(a) * r);
  }

  private arrived(id: string) {
    const p = this.cast.get(id)!, h = this.home.get(id);
    return !!h && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < 0.3;
  }

  // ---------- things ----------
  /**
   * Something the story needs turns up as points of light and settles: show('cake', 'table'), show('phone', 'hand',
   * 'dot'). In nobody's hand means yours.
   */
  show(thing: string, place?: Place, who?: string, says?: string) {
    this.stuff.show(thing, place, who, says);
    this.floor_?.put(this.stuff.rounds());
  }

  /**
   * Every clock on a wall shows this from now on, and it goes on from there: setClock(21, 21). Without a time they go
   * back to showing any old time.
   */
  setClock(hour?: number, minute = 0) {
    storyTime.seconds = hour === undefined ? null : hour * 3600 + minute * 60;
    storyTime.at = null;
  }

  /** And it's gone again. Without a name, all of it. */
  hide(thing?: string) {
    this.stuff.hide(thing);
    this.floor_?.put(this.stuff.rounds());
  }

  // ---------- how far back you're standing ----------
  /**
   * 0 = right up in someone's face, about 0.3 = waist up, about 0.55 = the whole room, 1 = outside the simulation
   * looking at it.
   */
  zoom = 0.42;
  private zoomV = 0.42;
  box = { x: 3.6, y: 1.5, z: 2.6, h: 2.9 };
  mid = V(0, 1.2, 0);

  setZoom(z: number, now = false) {
    this.zoom = clamp(z);
    if (now) {
      this.zoomV = this.zoom;
      this.reframe();
    }
  }

  /** Look around: turns the camera about whatever it is looking at. Lets go again by itself. */
  private oy = 0;
  private op = 0;
  private toy = 0;
  private top = 0;
  private held = -1e9;

  look(dx: number, dy: number) {
    this.toy = clamp(this.toy - dx * 0.0052, -1.15, 1.15);
    this.top = clamp(this.top + dy * 0.004, -0.22, 0.75);
    this.held = performance.now();
  }

  lookReset() { this.toy = this.top = 0; }

  private reframe() {
    if (!this.set) return;
    const f = this.frame(this.shotKind, this.subject);
    this.to = { p: f.p, l: f.l, f: f.f };
    if (this.mt >= 1) this.cur = { p: f.p.clone(), l: f.l.clone(), f: f.f };
    this.focusT.copy(f.focus);
  }

  /** Work out where the lens goes for a named shot. */
  frame(kind: string, who?: string | null): Frame { return this.lens.frame(kind, who, this.zoomV); }

  /** Where somebody's head is, or will be once they've got where they're going. */
  head(id: string): THREE.Vector3 {
    const p = this.cast.get(id)!, g = this.home.get(id);
    const s = this.walks.get(id)?.seat;
    if (p.posture === 'lie') {
      const q = p.headWorld();
      return V(q.x, q.y + 0.03, q.z);
    }
    const h = (this.walks.has(id) || p.walking) && g ? V(g.x, 0, g.z) : p.pos.clone();
    h.y = p.restY;

    if (s && p.posture !== 'sit') {
      const was = p.posture;
      p.posture = 'sit';
      const sl = p.slide;
      p.slide = true;
      h.y = p.restY;
      p.posture = was;
      p.slide = sl;
    }

    return h;
  }

  /** Not through the walls. */
  keepIn(q: THREE.Vector3) {
    if (this.set!.indoor) {
      q.x = clamp(q.x, -this.box.x + 0.25, this.box.x - 0.25);
      q.z = Math.max(q.z, -this.box.z + 0.25);
    }
    return q;
  }

  /** Is there room for a camera here, or is it inside a lamp? */
  roomAt(p: THREE.Vector3) {
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) {
      if (this.solid.blocked(p, tmpV.set(d[0], d[1], d[2]), 0.2)) return false;
    }
    return true;
  }

  /** Is anything, or anybody, between this spot and that face? */
  sees(from: THREE.Vector3, h: THREE.Vector3, id: string, but?: string) {
    const d = h.clone().sub(from), L = d.length();
    d.divideScalar(L);

    for (const [k, q] of this.cast)
      if (k !== id && k !== but && !this.off.has(k) && q.visible) {
        const w = q.posture === 'lie' ? q.headWorld() : this.head(k);
        for (const [dy, r] of [[0, 0.24], [-0.42, 0.26]]) {
          const c = w.clone();
          c.y += dy * q.scale;
          const t = c.sub(from).dot(d);
          if (t > 0.05 && t < L - 0.12 && c.lengthSq() - t * t < (r * q.scale + 0.05) ** 2) return false;
        }
      }

    return !this.solid.blocked(from, d, L - 0.27) && !this.stuff.blocks(from, d, L - 0.27);
  }

  /** Can we see this face from where the camera is headed? */
  clear(id: string) {
    const p = this.cast.get(id);
    if (!p || this.off.has(id)) return false;
    const f = this.frame(this.shotKind, this.subject);
    if (f.over === id) return false;
    const h = this.head(id), d = h.clone().sub(f.p), L = d.length();
    d.divideScalar(L);
    const l = f.l.clone().sub(f.p).normalize();
    if (d.dot(l) < Math.cos((f.f * 0.82 * Math.PI) / 180)) return false;
    if (Math.abs(Math.asin(clamp(d.y, -1, 1)) - Math.asin(clamp(l.y, -1, 1))) > (f.f * 0.36 * Math.PI) / 180)
      return false;

    for (const [k, q] of this.cast)
      if (k !== id && !this.off.has(k) && q.visible) {
        const o = this.head(k).sub(f.p), m = o.length();
        if (m < L - 0.15 && o.divideScalar(m).angleTo(d) < Math.atan2(0.2 * q.scale, m) + Math.atan2(0.09 * p.scale, L))
          return false;
      }

    return true;
  }

  headScreen(id: string) {
    const p = this.cast.get(id);
    if (!p) return null;
    const w = p.posture === 'lie' ? p.headWorld() : p.headTop();
    if (p.posture === 'lie') w.y += 0.2 * p.scale;
    w.project(this.camera);
    if (w.z > 1) return null;
    return { x: (w.x * 0.5 + 0.5) * engine.w, y: (-w.y * 0.5 + 0.5) * engine.h };
  }

  private from = { p: V(), l: V(), f: 34 };
  private to = { p: V(0, 1.7, 5), l: V(0, 1, 0), f: 34 };
  private cur = { p: V(0, 1.7, 5), l: V(0, 1, 0), f: 34 };
  private mt = 1;
  private md = 1;
  private push = 0;
  private pushV = V();
  private pushT = 0;
  private aim = 0;
  shotKind = 'wide';
  subject: string | null = null;
  private focusT = V(0, 1.4, 0);
  private hushV = 0;
  private hushT = 0;

  /** The two people in an over-the-shoulder shot. */
  private overFor: string[] = [];

  /** The last shot somebody asked for, until the next picture is drawn. */
  private asked: { kind: string; who?: string | null; o: { cut?: boolean; dur?: number } } | null = null;

  shot(kind: string, who?: string | null, o: { cut?: boolean; dur?: number } = {}) {
    if (!this.set) return;
    this.asked = { kind, who, o };
    const mate = who && this.cast.has(who) && !this.off.has(who) ? this.mate(who) : null;

    // Two people who are at each other's throats: over the shoulder. Two who are just talking: both of them.
    if (mate && ['close', 'push', 'over'].includes(kind)) kind = this.hot(who!, mate) ? 'over' : 'two';
    const lead = kind === 'wide' || kind === 'est' ? null : who || null;
    this.overFor = kind === 'over' && mate ? [who!, mate] : [];
    let f = this.frame(kind, lead);

    if (kind === 'over' && mate && !f.over) {
      // No room behind anybody's shoulder here
      this.overFor = [];
      kind = 'two';
      f = this.frame(kind, lead);
    }

    // The same two people are already in the picture: leave the camera alone
    if (
      kind === 'two' &&
      this.shotKind === 'two' &&
      lead &&
      this.subject !== null &&
      !o.cut &&
      this.mt >= 1 &&
      this.framed.includes(lead) &&
      f.who?.every(k => this.framed.includes(k)) &&
      f.p.distanceTo(this.to.p) < 0.9
    ) {
      this.subject = lead;
      return;
    }

    this.shotKind = kind;
    this.subject = lead;
    this.framed = f.who || [];
    for (const id of this.framed) this.turned.delete(id);
    const far = this.cur.p.distanceTo(f.p);
    const da = this.cur.l.clone().sub(this.cur.p).angleTo(f.l.clone().sub(f.p));
    const cut = o.cut ?? (kind === 'over' || far > 2.6 || da > 0.75);
    this.from = { p: this.cur.p.clone(), l: this.cur.l.clone(), f: this.cur.f };
    this.to = { p: f.p, l: f.l, f: f.f };
    this.focusT.copy(f.focus);
    this.focusRange = f.range;
    this.push = kind === 'push' ? 1 : kind === 'close' ? 0.35 : kind === 'wide' ? 0.12 : 0.2;
    this.pushV.copy(f.l).sub(f.p).normalize();
    this.md = o.dur ?? (kind === 'push' ? 1.6 : 1.05);
    this.mt = cut ? 1 : 0;
    this.pushT = 0;
    this.at = this.headsAt();

    if (cut) {
      this.cur = { p: f.p.clone(), l: f.l.clone(), f: f.f };
      this.focus.copy(this.focusT);
      // Nobody sees them turn during a cut
      for (const id of this.framed) {
        const p = this.cast.get(id);
        if (
          p &&
          !this.walks.has(id) &&
          !p.walking &&
          !this.awayFrom.has(id) &&
          p.posture !== 'lie' &&
          this.home.has(id) &&
          this.arrived(id)
        ) {
          const y = this.yawOf(id);
          p.place(p.pos.x, p.pos.z, y);
          this.turned.set(id, y);
        }
      }
    }

    const parts = (engine as any).parts;

    if (parts?.dof) {
      try {
        parts.dof.cocMaterial.worldFocusRange = f.range;
        parts.dof.bokehScale = kind === 'wide' || kind === 'est' ? 0.9 : lerp(2.4, 0.6, clamp(this.zoomV * 1.4));
      } catch {
        // Older build
      }
    }
  }

  private framed: string[] = [];

  /** Where the heads were when this shot was set up. */
  private at = '';

  private headsAt() {
    return this.framed.filter(id => this.cast.has(id) && !this.off.has(id)).map(id => {
      const h = this.head(id);
      return id + [h.x, h.y, h.z].map(v => Math.round(v / 0.16)).join(',');
    }).join('|');
  }

  /** A quick look at something, and back to where you were looking. */
  glance(at: THREE.Vector3, seconds = 1.8) {
    const kind = this.shotKind, who = this.subject;
    this.from = { p: this.cur.p.clone(), l: this.cur.l.clone(), f: this.cur.f };
    this.to = { p: this.cur.p.clone(), l: at.clone(), f: Math.min(this.cur.f, 42) };
    this.focusT.copy(at);
    this.md = 0.55;
    this.mt = 0;
    this.later(seconds, () => {
      if (this.shotKind === kind && this.subject === who) this.shot(kind, who);
    });
  }

  hush(on: boolean) { this.hushT = on ? 1 : 0; }

  // ---------- every frame ----------
  update(dt: number, t: number) {
    const set = this.set;
    if (!set) return;
    this.asked = null;
    set.update?.(dt, t);
    this.sky.u.uTime.value = t;
    this.motes.u.uT.value = t;
    if (this.rain) this.pour(dt);
    if (this.snow) (this.snow as any).u.uT.value = t;
    for (const g of set.glass) {
      const m = (g.material as THREE.MeshBasicMaterial).map;
      if (m) m.offset.y = (m.offset.y + dt * (this.weather === 'rain' ? 0.055 : 0.07)) % 1;
    }
    for (const q of this.timers) q.t -= dt;
    for (const q of this.timers.filter(x => x.t <= 0)) {
      this.timers.splice(this.timers.indexOf(q), 1);
      q.f();
    }
    this.hushV = lerp(this.hushV, this.hushT, 1 - Math.exp(-dt * 4));
    engine.hush(this.hushV);
    const slow = dt * (1 - 0.72 * this.hushV);
    this.holdOn();

    for (const [id, p] of this.cast) {
      if (!p.root.visible) continue;
      const w = this.walks.get(id);
      if (w) this.steer(id, p, w, dt);
      else if (this.pacing.has(id)) this.pace(id, p, dt);
      this.attend(id, p, t);
      p.update(w ? dt : slow);
    }

    for (const p of set.extras || []) p.update(slow);
    if (this.fallen.length) this.drop_(dt);
    if (set.passing && this.lit)
      this.flicker('#ffcf94', tmpV.set(set.passing.x, 2.7, set.passing.z), set.passing.i * (set.roll?.v ?? 1), 7);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.stuff.update(slow, t);
    this.moveCamera(dt, t);
    this.faces(dt);
    this.cutaway();
    this.build(dt, t);
    this.lay(dt);
  }

  private pour(dt: number) {
    const p = this.rain!.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = p.array as Float32Array, d = dt * 8.5;

    for (let i = 0; i < a.length; i += 6) {
      a[i + 1] -= d;
      a[i + 4] -= d;
      if (a[i + 1] < 0) {
        const q = 6.5 + Math.random(), L = a[i + 4] - a[i + 1];
        a[i + 1] = q;
        a[i + 4] = q + L;
      }
    }

    p.needsUpdate = true;
  }

  private pace(id: string, p: Puppet, dt: number) {
    const q = this.pacing.get(id)! + dt, h = this.home.get(id);
    this.pacing.set(id, q);
    if (p.walking || !h) return;
    const s = Math.sin(q * 0.8) > 0 ? 1 : -1, cp = this.set!.cam.pos;
    let a = 0.6;

    for (const [k, o] of this.cast)
      if (k !== id && !this.off.has(k)) {
        // Not into anybody, and not in front of anybody's face either
        const ox =
          Math.abs(o.pos.z - h.z) < 0.7
            ? o.pos.x
            : cp[0] + ((o.pos.x - cp[0]) * (cp[2] - h.z)) / Math.max(0.5, cp[2] - o.pos.z);
        if ((ox - h.x) * s > 0) a = Math.min(a, Math.max(0.08, Math.abs(ox - h.x) - 0.6));
      }

    while (a > 0.1 && !this.floor.straight(h, { x: h.x + s * a, z: h.z + 0.05 })) a -= 0.1;
    p.walkSpeed = 1.1;
    p.moveTo(h.x + s * a, h.z + 0.05, s > 0 ? 1.1 : -1.1);
  }

  private moveCamera(dt: number, t: number) {
    if (this.mt < 1) {
      this.mt = Math.min(1, this.mt + dt / this.md);
      const k = ease(this.mt);
      this.cur.p.lerpVectors(this.from.p, this.to.p, k);
      this.cur.l.lerpVectors(this.from.l, this.to.l, k);
      this.cur.f = lerp(this.from.f, this.to.f, k);
    } else {
      this.pushT += dt;
      this.cur.p.addScaledVector(this.pushV, this.push * 0.045 * dt * Math.exp(-this.pushT * 0.16));
    }

    // Somebody in the picture stood up, sat down or walked off: ease the lens after them. A nod or a shrug doesn't move
    // it.
    if ((this.aim -= dt) < 0 && this.mt >= 1 && this.onstage.length && this.shotKind !== 'est') {
      this.aim = 0.3;
      const at = this.headsAt();
      if (at !== this.at) {
        this.at = at;
        const f = this.frame(this.shotKind, this.subject);
        if (f.l.distanceTo(this.to.l) > 0.12 || f.p.distanceTo(this.to.p) > 0.25) {
          this.from = { p: this.cur.p.clone(), l: this.cur.l.clone(), f: this.cur.f };
          this.to = { p: f.p, l: f.l, f: f.f };
          this.focusT.copy(f.focus);
          this.md = 0.95;
          this.mt = 0;
          this.pushV.copy(f.l).sub(f.p).normalize();
        }
      }
    }

    this.focus.lerp(this.focusT, 1 - Math.exp(-dt * 5));
    this.pull = lerp(this.pull, this.set!.car ? 0 : this.pullT, 1 - Math.exp(-dt * 4));

    const bk = tmpV
      .copy(this.cur.p)
      .sub(this.cur.l)
      .normalize()
      .multiplyScalar(this.shotKind === 'wide' || this.shotKind === 'over' ? 0 : this.pull);

    const w = (this.calm ? 0 : 0.011) + this.shake ** 2 * 0.03;
    const zv = this.zoomV;
    this.zoomV = Math.abs(this.zoom - zv) < 0.0008 ? this.zoom : lerp(zv, this.zoom, 1 - Math.exp(-dt * 7));
    if (this.zoomV !== zv) this.reframe();
    if (performance.now() - this.held > 4200) {
      this.toy *= Math.exp(-dt * 1.4);
      this.top *= Math.exp(-dt * 1.4);
    }
    const ko = 1 - Math.exp(-dt * 11), C = this.camera;
    this.oy = lerp(this.oy, this.toy, ko);
    this.op = lerp(this.op, this.top, ko);
    const j = this.shake * Math.sin(t * 71) * 0.012;

    C.position.set(
      this.cur.p.x + bk.x + Math.sin(t * 0.61) * w + Math.sin(t * 1.37) * w * 0.4 + j,
      this.cur.p.y + bk.y + Math.sin(t * 0.83 + 1) * w * 0.8 + j,
      this.cur.p.z + bk.z + Math.cos(t * 0.53) * w * 0.7
    );

    if (Math.abs(this.oy) + Math.abs(this.op) > 0.002) {
      if (this.set!.car && this.zoomV < 0.6) {
        // Turn your head
        const d = this.cur.l.clone().sub(C.position), a = -this.oy * 1.1;
        d.applyAxisAngle(tmpW.set(0, 1, 0), a);
        d.y -= this.op * d.length() * 0.8;
        C.lookAt(tmpW.copy(C.position).add(d));
        this.view_();
        return;
      }

      const c = tmpV.copy(this.cur.l), d = C.position.clone().sub(c);
      const yw = Math.atan2(d.x, d.z) + this.oy;
      const L = d.length();
      const pt = clamp(Math.asin(clamp(d.y / L, -1, 1)) + this.op, -0.3, 1.25);

      C.position.set(
        c.x + Math.sin(yw) * Math.cos(pt) * L,
        Math.max(0.12, c.y + Math.sin(pt) * L),
        c.z + Math.cos(yw) * Math.cos(pt) * L
      );
    }

    C.lookAt(this.cur.l.x + Math.sin(t * 0.47) * w * 0.5, this.cur.l.y + Math.sin(t * 0.71) * w * 0.5, this.cur.l.z);
    this.view_();
  }

  private view_() {
    const asp = engine.w / engine.h;
    const fov = this.cur.f * (asp < 1.1 ? 1.35 : asp < 1.4 ? 1.12 : 1);
    if (this.showing !== 'preview' && Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Where the picture sits on the screen. */
  private lay(dt: number) {
    this.drop = lerp(this.drop, Math.min(this.dropT, this.headroom()), 1 - Math.exp(-dt * 4));
    this.camera.setViewOffset(engine.w, engine.h, engine.w * this.shift, engine.h * this.drop, engine.w, engine.h);
  }

  /**
   * How far up the picture can go before the top of somebody's hair slides under the bar at the top. All the way in,
   * closeness wins.
   */
  private headroom(): number {
    const close = this.shotKind !== 'wide' && this.shotKind !== 'est';
    // everybody in a car is close
    const who =
      close && this.subject && !this.off.has(this.subject) ? this.subject : this.set?.car ? this.onstage[0] : null;
    const p = who ? this.cast.get(who) : null;
    if (!p || !p.root.visible || p.posture === 'lie') return 1;
    const v = p.headTop(tmpV);
    this.camera.updateMatrixWorld();
    v.applyMatrix4(this.camera.matrixWorldInverse);
    if (v.z > -0.05) return 1;
    const y = 0.5 - v.y / (-v.z * Math.tan((this.camera.fov * Math.PI) / 360)) / 2;
    return clamp(y - (70 / engine.h) * clamp(this.zoomV / 0.15) + 0.14 * (1 - clamp(this.zoomV / 0.15)), -0.1, 1);
  }

  /** Shift the picture up so faces stay clear of the text, and step back when a panel of choices opens. */
  drop = 0.085;
  private pull = 0;
  private dropT = 0.085;
  private pullT = 0;

  panel(frac: number) {
    const m = 1 - 0.5 * clamp(this.zoomV / 0.55);
    this.dropT = clamp(0.085 + Math.max(0, frac - 0.2) * 0.42 * m, 0.085, 0.085 + 0.13 * m);
    this.pullT = clamp((frac - 0.2) * 1.5, 0, 0.62);
  }

  /** Side walls get out of the way when you look in from beyond them. */
  private cutaway() {
    const set = this.set!, p = this.camera.position;
    for (const w of set.walls || []) w.o.visible = w.nx ? (p.x - w.o.position.x) * w.nx > -0.02 : true;
    set.car?.cut?.(p);
    const k = this.sky.u.uK.value, out = 1 - clamp((this.zoomV - 0.55) / 0.2);

    if (this.land) {
      const m = this.land.material as THREE.Material;
      m.opacity = k * out;
      this.land.visible = m.opacity > 0.01;
    }

    if (this.view && !set.indoor) this.view.children.forEach((o: any) => (o.material.opacity = k));
    RVO.uOutK.value = k;
  }

  /**
   * A still of what's on the screen right now, without any buttons or text, cropped so the face that matters is in it.
   */
  snapshot(w = 960, h?: number): string | null {
    if (!this.set || this.showing !== 'live' || !engine.draw()) return null;
    const c = engine.canvas, W = c.width, H = c.height;
    h = h || Math.round((w * H) / W);
    const k = Math.min(W / w, H / h), sw = w * k, sh = h * k;
    let cx = W / 2, cy = H / 2;
    const who = this.subject || this.speaker || this.onstage[0];
    const q = who ? this.headScreen(who) : null;
    if (q) {
      cx = (q.x / engine.w) * W;
      cy = (q.y / engine.h) * H + sh * 0.24;
    }
    const x = clamp(cx - sw / 2, 0, W - sw), y = clamp(cy - sh / 2, 0, H - sh);
    const o = document.createElement('canvas');
    o.width = w;
    o.height = h;
    const g = o.getContext('2d');
    if (!g) return null;
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, x, y, sw, sh, 0, 0, w, h);
    return o.toDataURL('image/jpeg', 0.84);
  }

  // ---------- building and unbuilding ----------
  private anim: { t: number; d: number; from: number; to: number; done: () => void } | null = null;

  /** How much of the room holds together. Drops when you lose the other person. */
  sync = 1;
  private syncV = 1;
  private pulse = -1;
  private shift = 0;
  private tShift = 0;
  private spin = 0;
  showing: 'preview' | 'live' | 'gone' = 'live';

  /** Scan the room, what's in it and its people into points. */
  private cloud: Cloud | null = null;

  private sampled(): Cloud {
    const roots: THREE.Object3D[] = [...this.cast.values()].filter(p => p.root.visible).map(p => p.root);
    const n = cloudSize(engine.quality);
    this.set!.g.updateMatrixWorld(true);
    roots.push(...this.stuff.solids());
    const a = sample(this.set!.g, Math.round(n * (roots.length ? 0.8 : 1)), 3);
    if (!roots.length) return a;
    for (const p of roots) p.updateMatrixWorld(true);
    const q = roots.map((p, i) => sample(p, Math.round((n * 0.2) / roots.length), 11 + i)).filter(x => x.n);
    const m = a.n + q.reduce((s, x) => s + x.n, 0);
    const P = new Float32Array(m * 3), C = new Float32Array(m * 3);
    P.set(a.p);
    C.set(a.c);
    let o = a.n * 3;

    for (const x of q) {
      P.set(x.p, o);
      C.set(x.c, o);
      o += x.n * 3;
    }

    return { p: P, c: C, n: m, box: a.box };
  }

  scan(from: { p: Float32Array; c: Float32Array } | null) {
    const c = this.cloud || this.sampled();
    this.cloud = null;
    this.swarm.fill(c, from);
    this.swarm.pts.visible = true;
  }

  /**
   * Stand there as a cloud of points, seen from outside and turning slowly, in the middle of a rectangle on the screen
   * (in pixels).
   */
  preview(rect?: Rect) {
    this.anim?.done();
    this.anim = null;
    this.showing = 'preview';
    this.swarm.u.uFringe.value = 0;
    RV.uRv.value = -5;
    RVP.uRv.value = -5;
    this.zoomV = this.zoom;
    this.spin = 0;
    this.swarm.u.uFade.value = 1;
    this.swarm.u.uUp.value = 0;
    this.swarm.u.uT.value = 0;
    this.motes.pts.visible = false;
    this.key.castShadow = false;
    this.sky.u.uK.value = 0;
    this.grid.u.uK.value = 0.8;
    if (this.rain) this.rain.visible = false;
    if (this.snow) this.snow.visible = false;
    this.stuff.ghost(true);
    this.cloud = this.sampled();
    this.fit(rect);
  }

  /**
   * How far away the preview camera stands, and where it points on the screen, so that the whole room stays inside the
   * rectangle through its whole slow turn.
   */
  private pvR = 14;
  private static TURN = [-0.97, -0.7, -0.42, -0.14, 0.13];

  fit(rect?: Rect) {
    if (this.showing !== 'preview') return;
    const W = engine.w, H = engine.h;
    const q = rect || { l: 0, t: 64, r: W, b: H - 30 };
    const src = this.cloud?.p || (this.swarm.pts.geometry.getAttribute('position')?.array as Float32Array);
    if (!src) return;
    const P: THREE.Vector3[] = [];
    const step = Math.max(3, Math.floor(src.length / 3 / 900) * 3);
    for (let i = 0; i < src.length; i += step) P.push(V(src[i], src[i + 1], src[i + 2]));
    const cam = new THREE.PerspectiveCamera(33, W / H, 0.06, 200);
    const v = V(), w = (q.r - q.l) * 0.92, h = (q.b - q.t) * 0.94;
    let R = this.pvR, x0 = 0, x1 = 0, y0 = 0, y1 = 0;

    for (let it = 0; it < 6; it++) {
      const X: number[] = [], Y: number[] = [];

      for (const a of World.TURN) {
        this.pose0(cam, a, R);
        const xs: number[] = [], ys: number[] = [];

        for (const p of P) {
          v.copy(p).project(cam);
          if (v.z > 1) continue;
          xs.push((v.x * 0.5 + 0.5) * W);
          ys.push((-v.y * 0.5 + 0.5) * H);
        }

        xs.sort((a, b) => a - b);
        ys.sort((a, b) => a - b);
        const k = (l: number[], f: number) => l[Math.min(l.length - 1, Math.floor(l.length * f))];
        X.push(k(xs, 0.006), k(xs, 0.994));
        Y.push(k(ys, 0.006), k(ys, 0.994));
      }

      x0 = Math.min(...X);
      x1 = Math.max(...X);
      y0 = Math.min(...Y);
      y1 = Math.max(...Y);
      const need = Math.max((x1 - x0) / w, (y1 - y0) / h);
      if (Math.abs(need - 1) < 0.012) break;
      R = clamp(R * need, 5, 60);
    }

    this.pvR = R;
    this.swarm.u.uSize.value = R * 0.25;

    // Dots a few pixels wide, however far back it has to stand
    this.shift = this.tShift = ((x0 + x1) / 2 - (q.l + q.r) / 2) / W;
    this.drop = this.dropT = ((y0 + y1) / 2 - (q.t + q.b) / 2) / H;
  }

  private pose0(cam: THREE.PerspectiveCamera, a: number, R: number) {
    const c = this.mid;
    cam.position.set(c.x + Math.sin(a) * R, c.y + R * 0.46, c.z + Math.cos(a) * R);
    cam.lookAt(c.x, c.y - 0.25, c.z);
    cam.updateMatrixWorld(true);
  }

  /** Points fly in and settle. */
  gather(ms: number) { return this.run_(ms, 0, 1, x => (this.swarm.u.uT.value = x)); }

  private step: (x: number) => void = () => { };

  private run_(ms: number, from: number, to: number, f: (x: number) => void) {
    this.anim?.done();
    this.step = f;
    return new Promise<void>(res => {
      this.anim = { t: 0, d: Math.max(1, ms * clock.k), from, to, done: res };
      f(from);
    });
  }

  /** Surfaces spread out from the middle of the room, then the people. */
  async solidify(ms: number, c?: THREE.Vector3) {
    const big = this.swarm.u.uSize.value;

    if (this.showing === 'preview') {
      this.cur = { p: this.camera.position.clone(), l: V(this.mid.x, this.mid.y - 0.25, this.mid.z), f: 33 };
      this.mt = 1;
      this.shot('wide', null, { cut: false, dur: (ms / 1000) * 1.25 });
    }

    this.showing = 'live';
    this.light(this.time, this.weather);
    this.tShift = 0;
    this.key.castShadow = true;
    this.motes.pts.visible = this.set!.indoor || this.time === 'golden';
    RV.uRvC.value.copy(c || this.focusPoint());
    RVP.uRvC.value.copy(RV.uRvC.value);
    const far = 9;

    await this.run_(ms, 0, 1, x => {
      this.sky.u.uK.value = ease(clamp((x - 0.15) / 0.7));
      RV.uRv.value = x * far * (0.35 + 0.65 * x);
      RVP.uRv.value = clamp((x - 0.32) / 0.5) * 3.2 - 0.05;
      this.stuff.fade(clamp((x - 0.35) / 0.45));
      this.swarm.u.uFade.value = 1 - ease(clamp((x - 0.3) / 0.6));
      this.swarm.u.uT.value = 1;
      this.swarm.u.uSize.value = lerp(big, 1, ease(clamp(x * 1.6)));
    });

    RV.uRv.value = 99;
    RVP.uRv.value = 99;
    this.stuff.ghost(false);
    this.swarm.u.uFade.value = 0;
    this.swarm.u.uFringe.value = 0.85;
  }

  /** And back to points, which lift off. */
  async dissolve(ms: number, up = 1) {
    this.swarm.pts.visible = true;
    for (const p of this.cast.values()) if (p.calling) p.root.visible = false;

    await this.run_(ms, 1, 0, x => {
      this.sky.u.uK.value = ease(clamp((x - 0.1) / 0.7));
      RV.uRv.value = x * 7.5 * (0.3 + 0.7 * x);
      RVP.uRv.value = clamp((x - 0.25) / 0.6) * 3.2 - 0.05;
      this.stuff.fade(clamp((x - 0.3) / 0.5));
      this.swarm.u.uFade.value = clamp((1 - x) * 2.6);
      this.swarm.u.uUp.value = up * ease(clamp((0.55 - x) / 0.55));
      this.swarm.u.uFringe.value = 0;
    });

    RV.uRv.value = -5;
    RVP.uRv.value = -5;
    this.showing = 'gone';
  }

  /** Nothing hidden, nothing flying: the plain, finished room. */
  whole() {
    this.anim?.done();
    this.anim = null;
    this.sky.u.uK.value = 1;
    this.showing = 'live';
    this.stuff.fade(1);
    this.stuff.ghost(false);
    RV.uRv.value = RVP.uRv.value = 99;
    this.swarm.u.uFade.value = 0;
    this.swarm.u.uFringe.value = this.swarm.n ? 0.85 : 0;
    this.swarm.u.uUp.value = 0;
    this.tShift = this.shift = 0;
    this.key.castShadow = true;
  }

  private focusPoint() {
    const p = this.onstage.length ? this.cast.get(this.onstage[0])!.pos : V();
    return V(p.x, 0, p.z);
  }

  /** Something landed: a ring runs out across the floor. */
  ring() { this.pulse = 0; }

  private build(dt: number, t: number) {
    RV.uRvTime.value = t;
    Puppet.callT.value = t;
    const u = this.swarm.u;
    u.uTime.value = t;
    u.uPx.value = engine.r.getPixelRatio();
    this.grid.u.uTime.value = t;
    if (this.pulse >= 0) {
      this.pulse += dt * 0.85;
      if (this.pulse > 1) this.pulse = -1;
    }
    this.grid.u.uPulse.value = this.pulse;

    if (this.anim) {
      const a = this.anim;
      a.t += (dt * 1000) / a.d;
      const k = clamp(a.t);
      this.step(lerp(a.from, a.to, k));
      if (k >= 1) {
        this.anim = null;
        a.done();
      }
    }

    this.syncV = lerp(this.syncV, this.sync, 1 - Math.exp(-dt * 0.9));
    const set = this.set!;

    // Losing them: the room comes apart into light, from the corners in
    const [x0, z0, x1, z1] = this.solidTo;
    const far = clamp(1 - (0.74 - this.syncV) * 3.5);
    RV.uRvBox.value.set(
      lerp(x0, x1, far), RV.uRvBox.value.y, lerp(z0, z1, far), 0.1 + (1 - this.syncV) * (set.indoor ? 0.78 : 0.52)
    );
    u.uLoose.value = (1 - this.syncV) * 1.6;
    RV.uRvCol.value.copy(this.tint).lerp(new THREE.Color('#ffffff'), 0.2);
    RVP.uRvCol.value = RV.uRvCol.value;
    this.shift = lerp(this.shift, this.tShift, 1 - Math.exp(-dt * 3.2));

    if (this.showing === 'preview') {
      const dof = (engine as any).parts?.dof;
      if (dof && dof.bokehScale) dof.bokehScale = 0;

      // Sharp points, no blur
      this.spin += dt * 0.16;
      this.pose0(this.camera, -0.42 + Math.sin(this.spin) * 0.55, this.pvR);
      if (this.camera.fov !== 33) {
        this.camera.fov = 33;
        this.camera.updateProjectionMatrix();
      }
    }
  }

  /** Put the preview camera where it will stand, so the brain's points can be handed over without a jump. */
  aim0() {
    this.spin = 0;
    this.camera.aspect = engine.w / engine.h;
    this.build(0, 0);
    this.camera.setViewOffset(engine.w, engine.h, engine.w * this.shift, engine.h * this.drop, engine.w, engine.h);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
  }

  dispose() {
    this.camera.clearViewOffset();
    engine.hush(0);
  }
}

/** What rain and snow look like on a window pane. */
function wetGlass(wx: string) {
  return canvasTex('glass' + wx, 256, 256, (x, w, h) => {
    const r = rng(wx === 'rain' ? 5 : 6);
    x.clearRect(0, 0, w, h);
    if (wx === 'rain') {
      x.strokeStyle = 'rgba(225,238,245,.75)';
      x.fillStyle = 'rgba(225,238,245,.6)';

      for (let i = 0; i < 70; i++) {
        const a = r() * w, b = r() * h;
        x.lineWidth = 0.8 + r() * 1.5;
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(a + r() * 3 - 1.5, b + 8 + r() * 26);
        x.stroke();
      }

      for (let i = 0; i < 160; i++) {
        x.beginPath();
        x.arc(r() * w, r() * h, 0.6 + r() * 1.5, 0, 7);
        x.fill();
      }
    } else {
      x.fillStyle = 'rgba(255,255,255,.95)';
      for (let i = 0; i < 90; i++) {
        x.beginPath();
        x.arc(r() * w, r() * h, 0.8 + r() * 2, 0, 7);
        x.fill();
      }
    }
  });
}

/** Head shot of any cast member, for the briefing, cue cards and the people page. */
const shots = new Map<string, string>();

export function portrait(
  c: { id: string; as?: string; look?: string[] },
  player: Player,
  mood = 'warm',
  bg = '#16202a',
  size = 150
): string {
  const k = JSON.stringify([
    c, player.skin, player.hair, player.style, player.fem, player.pron, player.pskin, player.beard, player.glasses,
    mood, bg, size
  ]);
  let u = shots.get(k);
  if (u) return u;
  const s = new THREE.Scene();
  s.background = new THREE.Color(bg);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  const p = new Puppet(lookFor(c, player));
  s.add(p.root);
  p.place(0, 0, 0);
  p.lookAt = null;
  for (let i = 0; i < 12; i++) p.update(0.05);
  p.snapFace(mood);
  p.update(0.0001);
  const l = new THREE.DirectionalLight('#f4f8ff', 2.4);
  l.position.set(-2, 2.6, 3.4);
  const r = new THREE.DirectionalLight('#8fd6ff', 2.6);
  r.position.set(2.2, 2.6, -4.2);
  s.add(l, r);
  s.environment = softEnv(engine.r, '#8fb4cc', '#dfeaf2', '#26313c', 1);
  (s as any).environmentIntensity = 0.85;

  // From the shoulders to the top of the hair, however tall that is: buns and curls have to fit in, too
  const h = p.headY, low = h - 0.478 * p.scale;
  const high = Math.max(h + 0.3 * p.scale, p.headTop().y + 0.03);
  const mid = (low + high) / 2;
  const far = (high - low) / 2 / Math.tan((cam.fov * Math.PI) / 360);
  cam.position.set(0.24, mid + 0.12, far);
  cam.lookAt(0, mid, 0);
  cam.updateMatrixWorld();

  // A picture is always of the whole person, even while a place is coming together or falling apart
  const was = [RV.uRv.value, RVP.uRv.value, RV.uRvBox.value.w, RVP.uRvBox.value.w];
  const glow = RVP.uFaceK.value;
  RV.uRv.value = RVP.uRv.value = 99;
  RV.uRvBox.value.w = RVP.uRvBox.value.w = RVP.uFaceK.value = 0;
  u = engine.renderOnce(s, cam, size, size, bg);
  [RV.uRv.value, RVP.uRv.value, RV.uRvBox.value.w, RVP.uRvBox.value.w] = was;
  RVP.uFaceK.value = glow;
  p.dispose();
  // Its shapes would stay on the graphics card otherwise, about twenty for every round of Faces
  p.root.traverse(o => (o as THREE.Mesh).geometry?.dispose());
  shots.set(k, u);
  return u;
}
