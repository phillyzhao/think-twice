/**
 * One person in a simulation: how they're built, how they stand, move, look at you and talk. The parts live next door: heads.ts
 * and face.ts (the head and what's painted on it), hair.ts, hands.ts, shoes.ts, bodies.ts (body and clothes), poses.ts (where
 * hands and back go) and acting.ts (what they do by themselves while they talk and listen).
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/dom';
import { Actor, Manners, mannersOf } from './acting';
import { BONE, Bones, Build, BUILD, Figure, Outfit, Side, Sleeve, standHip, weave } from './bodies';
import { V3 } from './clay';
import { drawFace, Ex, Eyes, Brows, Mouth, FaceSpec, features, isGrown, KEYS, Mark, MOOD, mixc, S, tones, Voice } from './face';
import { makeHair, onBody, Piece, strands, coils, plaits, parts, HairWish } from './hair';
import { Hand, handMaterial, HandPose } from './hands';
import { grown, Head, headShape, HeadShape, makeHead, moveFace, Nose, young } from './heads';
import { canvasTex, grain } from './looks';
import { HandAt, mirror, Pose, POSES, POSTURES } from './poses';
import { Shoe, shoe, shoeMaterial } from './shoes';

export interface Look {
  skin: string;
  hair: string;
  style: string;
  iris?: string;
  age: FaceSpec['age'];
  fem: number;
  beard?: number;
  lips?: string;
  /** How much make-up, from none (0) to an evening out (1). */
  makeup?: number;
  freckles?: boolean;
  glasses?: string;
  hat?: 'cap' | 'hijab' | 'police';
  hatColor?: string;
  top: string;
  topColor: string;
  under?: string;
  bottom: string;
  bottomColor: string;
  shoes: string;
  h?: number;
  /** Wider (more than 1) or thinner. */
  build?: number;
  extra?: string[];
  /** Whose hair this is: the same name always gives the same locks. */
  seed?: string;
  /** Kinds of features, by name: see FACES and NOSES in heads.ts, EYES, BROWS and MOUTHS in face.ts. */
  face?: string;
  nose?: string;
  eyes?: string;
  brows?: string;
  mouth?: string;
  /** This person's own numbers on top of that. */
  own?: Partial<Omit<HeadShape, 'nose' | 'ear'>> & {
    nose?: Partial<Nose>;
    ear?: Partial<HeadShape['ear']>;
    eyes?: Partial<Eyes>;
    brows?: Partial<Brows>;
    mouth?: Partial<Mouth>;
  };
  body?: Partial<Build>;
  marks?: Mark[];
  beardKind?: FaceSpec['beardKind'];
  /** When it isn't the color of the hair. */
  beardColor?: string;
  browColor?: string;
  volume?: number;
  earrings?: HairWish['earrings'];
  polish?: string;
  frames?: 'round' | 'square' | 'half' | 'cat';
  sleeves?: Sleeve;
  tuck?: boolean;
  tie?: string | null;
  neckline?: Outfit['neckline'];
  pattern?: string;
  bottomPattern?: string;
  belt?: string;
  necklace?: string;
  trimColor?: string;
  /** A long-sleeved shirt under a T-shirt: its pattern. The color is `under`. */
  layer?: string;
  /** Sleeves that hang over the wrists. */
  overWrists?: boolean;
  shoe?: Shoe;
  accent?: string;
  /** How they carry themselves: hands that never rest (1) or hardly move (0). */
  lively?: number;
  /** What their hands do when there's nothing to say: names from STANDING, SITTING and REACH in acting.ts. */
  habits?: Partial<Manners>;
}

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------- shared with the rooms ----------
const mats = new Map<string, THREE.MeshStandardMaterial>();

export function cloth(c: string, rough = 0.86, amt = 0.07): THREE.MeshStandardMaterial {
  const k = c + rough + amt;
  let m = mats.get(k);

  if (!m) {
    const t = grain('cloth', '#ffffff', amt, 7).clone();
    t.repeat.set(3, 3);
    t.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, map: t });
    mats.set(k, m);
  }

  return m;
}

/** Rounded box from a p-norm ball: the basic shape the furniture is carved from. */
export function blob(
  rx: number,
  ry: number,
  rz: number,
  p = 2.8,
  seg = 10,
  deform?: (q: THREE.Vector3, d: THREE.Vector3) => void
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(2, 2, 2, seg, seg, seg);
  const P = g.getAttribute('position'), q = v(), d = v();
  for (let i = 0; i < P.count; i++) {
    d.fromBufferAttribute(P, i);
    d.set(Math.tan(d.x * 0.72) / Math.tan(0.72), Math.tan(d.y * 0.72) / Math.tan(0.72), Math.tan(d.z * 0.72) / Math.tan(0.72));
    const k = Math.pow(Math.abs(d.x) ** p + Math.abs(d.y) ** p + Math.abs(d.z) ** p, -1 / p);
    d.multiplyScalar(k);
    q.set(d.x * rx, d.y * ry, d.z * rz);
    deform?.(q, d);
    P.setXYZ(i, q.x, q.y, q.z);
  }
  return smooth(g);
}

export function smooth(g: THREE.BufferGeometry) {
  g.computeVertexNormals();
  const P = g.getAttribute('position'), N = g.getAttribute('normal');
  const m = new Map<string, THREE.Vector3>(), ks: string[] = [];

  for (let i = 0; i < P.count; i++) {
    const k = `${Math.round(P.getX(i) * 8192)},${Math.round(P.getY(i) * 8192)},${Math.round(P.getZ(i) * 8192)}`;
    ks.push(k);
    const n = m.get(k) || v();
    n.x += N.getX(i);
    n.y += N.getY(i);
    n.z += N.getZ(i);
    m.set(k, n);
  }

  for (const n of m.values()) n.normalize();
  for (let i = 0; i < P.count; i++) {
    const n = m.get(ks[i])!;
    N.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

// ---------- materials ----------
/**
 * Skin lets some light through: where it turns away from the light it goes warm instead of gray. Light that only grazes it fades
 * out early, which also hides the ragged edge of a nose's own shadow.
 * On dark skin weak light counts for more, the way a film crew puts an extra lamp next to the camera: in a bar at night, a feeling
 * has to be as easy to read on Thandi's face as on Remy's. In daylight `more` is close to 0. (It must not grow faster than the
 * light fades, or the darkest side of a face would end up brighter than the rest.)
 */
function glowing(m: THREE.MeshPhysicalMaterial, tone: string) {
  const c = new THREE.Color(tone), fill = ss(0.56, 0.26, tones(tone).L);

  m.onBeforeCompile = s => {
    s.uniforms.uBlood = { value: new THREE.Color().setRGB(0.95, 0.36 + c.g * 0.25, 0.24 + c.b * 0.2) };
    s.uniforms.uFill = { value: fill };
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
float gets = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(1.));
gets /= max(dot(material.diffuseColor, vec3(1.)), .001);
float more = uFill * exp(-2.6 * gets);
reflectedLight.directDiffuse *= 1. + 4.5 * more;
reflectedLight.indirectDiffuse *= 1. + 4.5 * more;
reflectedLight.indirectDiffuse += .55 * more * material.diffuseColor;`
    ).replace(
      '#include <lights_physical_pars_fragment>',
      `#include <lights_physical_pars_fragment>
uniform vec3 uBlood;
uniform float uFill;
void RE_Direct_Skin(
  const in IncidentLight l0, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn,
  const in PhysicalMaterial mat, inout ReflectedLight r
) {
  float d = max(dot(n, l0.direction), 0.);
  IncidentLight l = l0;
  l.color *= pow(d, .42);
  RE_Direct_Physical(l, p, n, v, cn, mat, r);
  r.directDiffuse += l0.color * uBlood * mat.diffuseColor * d * (1. - d) * smoothstep(0., .25, d) * .24;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin
`
    );
  };

  m.customProgramCacheKey = () => 'skin';
  return m;
}

const skins = new Map<string, THREE.MeshPhysicalMaterial>();

const freshSkin = (c: string, map?: THREE.Texture) => glowing(
  new THREE.MeshPhysicalMaterial({
    color: map ? '#ffffff' : c, map: map || null, roughness: 0.6, sheen: 0.2, sheenColor: new THREE.Color('#f0b49c'),
    sheenRoughness: 0.55
  }),
  c
);

const skinMat = (c: string) => {
  let m = skins.get(c);
  if (!m) skins.set(c, (m = freshSkin(c)));
  return m;
};

/** The skin of the body. On the neck it's darker under the chin, because hardly any light gets there. */
const bodySkin = (c: string) => {
  const key = 'body' + c;
  let m = skins.get(key);
  if (m) return m;
  const T = tones(c), map = canvasTex('neck' + c, 4, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h), at = (v: number, k: number) => g.addColorStop(1 - v, mixc(c, T.dark, k));
    at(1, 0.62);
    at(0.74, 0.56);
    at(0.56, 0.36);
    at(0.4, 0.17);
    at(0.24, 0.05);
    at(0.12, 0);
    at(0, 0);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  });
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  skins.set(key, (m = freshSkin(c, map)));
  return m;
};

const fabrics = new Map<string, THREE.MeshStandardMaterial>();

const fabric = (kind: string, color: string) => {
  const k = kind + color;
  let m = fabrics.get(k);

  if (!m) {
    const wool = /knit|wool|terry|fleece|cable/.test(kind);
    m = new THREE.MeshStandardMaterial({ map: weave(kind, color), roughness: wool ? 0.95 : 0.84, side: THREE.DoubleSide });
    fabrics.set(k, m);
  }

  return m;
};

const hairs = new Map<string, THREE.Material>();

function hairMat(p: Piece, l: Look): THREE.Material {
  const c = p.jaw ? l.beardColor || l.hair : l.hair;
  const k =
    p.stuff +
    (
      p.stuff === 'cloth' || p.stuff === 'cloth2' ? l.hatColor || l.accent :
      p.stuff === 'scalp' ? c + l.skin :
      p.stuff === 'metal' ? l.accent :
      c
    );

  let m = hairs.get(k);
  if (m) return m;
  const mk = (map: THREE.Texture, rough: number) => new THREE.MeshStandardMaterial({ map, roughness: rough });

  switch (p.stuff) {
    case 'coil': m = mk(coils(c), 0.82); break;
    // hardly any shine, or a light from behind draws a white thread on every braid
    case 'plait': m = new THREE.MeshPhysicalMaterial({ map: plaits(c), roughness: 0.85, specularIntensity: 0.3 }); break;
    case 'scalp': m = mk(parts(c, l.skin), 0.7); break;
    case 'cloth':
      m = new THREE.MeshStandardMaterial({
        map: weave(l.hat === 'hijab' ? 'plain' : 'twill', l.hatColor || l.accent || '#c5553f'),
        roughness: 0.86,
        side: THREE.DoubleSide
      });
      break;
    case 'cloth2':
      m = new THREE.MeshStandardMaterial({
        map: weave('plain', l.hat === 'hijab' ? mixc(l.hatColor || '#5c7d86', '#0c1418', 0.45) : '#14171c'),
        roughness: l.hat === 'hijab' ? 0.9 : 0.4,
        side: THREE.DoubleSide
      });
      break;
    case 'metal':
      m = new THREE.MeshStandardMaterial({
        color: l.accent || '#e0b050',
        metalness: l.earrings === 'pearls' ? 0 : 0.75,
        roughness: 0.28
      });
      break;
    default: m = mk(strands(c), 0.52);
  }

  hairs.set(k, m);
  return m;
}

// ---------- how old, how tall ----------
const TALL: Record<string, number> = { baby: 0.42, kid: 0.72, teen: 0.94, adult: 0.97, older: 0.96, old: 0.925 };

const AGES: Record<string, Partial<Build>> = {
  kid: {
    leg: 0.88, torso: 0.86, shoulders: 0.132, waist: 0.122, hips: 0.127, belly: 0.42, limb: 0.96, thigh: 0.92, neck: 0.046,
    neckW: 0.043, stoop: 0, slope: 0.7, head: 1.27, hand: 0.94, foot: 0.98, chest: 0.86, seat: 0.35
  },
  baby: { leg: 0.7, torso: 0.8, head: 1.4 },
  teen: {
    leg: 1.04, shoulders: 0.158, waist: 0.12, hips: 0.134, limb: 0.82, thigh: 0.86, neck: 0.088, neckW: 0.049, belly: 0,
    chest: 0.88, stoop: 0.1, slope: 0.7, head: 1.03, seat: 0.15
  },
  adult: { head: 0.91, neckW: 0.063, neck: 0.078 },
  older: { head: 0.93, neckW: 0.062, belly: 0.32, stoop: 0.12, waist: 0.146, slope: 0.7 },
  old: { head: 0.94, neckW: 0.06, belly: 0.36, stoop: 0.26, waist: 0.146, limb: 0.92, thigh: 0.92, slope: 1, neck: 0.066, leg: 0.96 }
};

function buildOf(l: Look): Build {
  const f = l.fem > 0.5 && l.age !== 'kid' && l.age !== 'baby';
  const w = l.build ?? 1;
  const b = { ...BUILD, ...AGES[l.age] } as Build;

  if (f) {
    b.shoulders *= 0.9;
    b.waist *= 0.88;
    b.hips *= 1.05;
    b.bust = l.age === 'teen' ? 0.35 : 0.75;
    b.neckW *= 0.86;
    b.limb *= 0.88;
    b.seat += 0.25;
    b.hand *= 0.9;
    b.foot *= 0.9;
    b.slope += 0.15;
    b.chest *= 0.95;
  }

  if (w !== 1) {
    const k = w - 1;
    b.shoulders *= 1 + k * 0.6;
    b.waist *= 1 + k * 1.5;
    b.hips *= 1 + k * 1.1;
    b.belly = Math.max(0, b.belly + k * 3.4);
    b.limb *= 1 + k * 1.1;
    b.thigh *= 1 + k * 0.9;
    b.neckW *= 1 + k * 0.7;
    b.chest *= 1 + k * 0.5;
  }

  return { ...b, ...l.body };
}

const HANG = new Float32Array(12), DOWN = v(0, -1, 0), tmpA = v(), tmpB = v(), tmpC = v(), tmpD = v();
const M4 = new THREE.Matrix4(), QA = new THREE.Quaternion();
const EU = new THREE.Euler(0, 0, 0, 'YXZ');

/** Two bones from s that reach for t. The middle joint goes toward the pole. */
function reachFor(
  s: THREE.Vector3,
  t: THREE.Vector3,
  a: number,
  b: number,
  pole: THREE.Vector3,
  mid: THREE.Vector3,
  end: THREE.Vector3
) {
  const d = tmpA.subVectors(t, s);
  const L = clamp(d.length(), Math.abs(a - b) + 0.02, a + b - 0.0015);
  d.normalize();
  const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1);
  const n = Math.sqrt(1 - c * c);
  const p = tmpB.copy(pole).addScaledVector(d, -pole.dot(d));
  if (p.lengthSq() < 1e-6) p.set(0, 0, -1);
  p.normalize();
  mid.copy(s).addScaledVector(d, a * c).addScaledVector(p, a * n);
  end.copy(s).addScaledVector(d, L);
}

/** A hand's turn, from where the fingers point and which way the palm faces. */
function handTurn(f: THREE.Vector3, n: THREE.Vector3, o: THREE.Quaternion) {
  const y = tmpC.copy(f).normalize().negate();
  const z = tmpD.copy(n).addScaledVector(y, -n.dot(y));
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1);
  z.normalize();
  const x = tmpA.crossVectors(y, z);
  M4.makeBasis(x, y, z);
  return o.setFromRotationMatrix(M4);
}

/** What an action can change about the body on top of a pose. */
interface Moves {
  lean: THREE.Vector3;
  /** The head. */
  hd: THREE.Vector3;
  hip: THREE.Vector3;
  feet: Record<Side, THREE.Vector3>;
  /** The whole figure at once, for cartwheels and jumps. */
  turnBody: THREE.Vector3;
  moveBody: THREE.Vector3;
}

/** Where a hand is on its way from one pose to the next. */
interface Trip {
  t: number;
  d: number;
  p: THREE.Vector3;
  q: THREE.Quaternion;
  e: THREE.Vector3;
}

interface Goal {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  e: THREE.Vector3;
  h: HandPose;
  on: boolean;
  palm: number;
  free: boolean;
}

/** Somebody who can't breathe: mouth and eyes wide open, brows up, red in the face. Everything else is fear. */
const CHOKING: Partial<Ex> = {
  mo: 1, mw: -0.25, te: 0, sm: -0.2, lid: 1.5, by: 1, ba: 0.75, tr: 0.6, bl: 1, sw: 0.7, gx: 0, gy: 0.1
};

/** Where a hand goes if that's somewhere in the room and not on their own body, like somebody else's wrist. */
export interface Reach {
  p: THREE.Vector3;
  f: THREE.Vector3;
  n: THREE.Vector3;
  h: HandPose;
  palm?: boolean;
}

/** One foot up against something. `to` says which way that is from here, `far` and `high` where the sole goes. */
export interface Brace {
  side: Side;
  to: THREE.Vector3;
  far: number;
  high: number;
}

/** Hands that keep doing this while somebody walks. In every other pose they swing along. */
const BUSY = new Set([
  'sleeves', 'hug', 'hugsmall', 'hugsit', 'armsup', 'armsupsmall', 'raisehand', 'raisehandsmall', 'phone', 'text', 'holdbaby',
  'hugself', 'armscrossed', 'carry', 'holdcup', 'cry', 'coverface'
]);

/**
 * Short names that come back everywhere below: `b` is how somebody is built, `N` where every part is right now (it follows, softly,
 * what the pose and the acting ask for), `S` the spine, `B` the bones, `act` a one-off action like a nod or a wave.
 * Lengths are meters on a person of normal size. `scale` makes them bigger or smaller at the very end.
 */
export class Puppet {
  root = new THREE.Group();
  body = new THREE.Group();
  head = new THREE.Group();

  /** Follows the chest. The origin is in the middle of the hips. */
  chest = new THREE.Group();

  /** For things carried in front of the body: 4 cm above the hips, turns with the chest. */
  torso = new THREE.Group();
  look: Look;
  spec: FaceSpec;
  scale: number;
  build: Build;
  figure!: Figure;
  headForm!: Head;

  private faceTex!: THREE.CanvasTexture;
  private ctx!: CanvasRenderingContext2D;
  private skull!: THREE.Mesh;
  private jaws: THREE.BufferGeometry[] = [];
  private palms!: Record<Side, Hand>;
  private wrist = { L: new THREE.Group(), R: new THREE.Group() };
  private foot = { L: new THREE.Group(), R: new THREE.Group() };
  private bones!: Bones;

  private cur: Ex = { ...MOOD.neutral };
  mood = 'neutral';
  private blink = 0;
  private nextBlink = 2 + Math.random() * 3;
  talking = false;
  amp = 0;
  private said: Voice = { open: 0, wide: 0, round: 0 };
  private dirty = 1;
  private t = Math.random() * 50;
  energy = 0.4;

  /** How the mouth is held right now, 0 to 1 each. If nobody sets it, it's made up from `amp`. */
  voice: Voice = { open: 0, wide: 0, round: 0 };
  private heard: Voice = { open: 0, wide: 0, round: 0 };
  private heardAt = -9;
  private vowel: Voice = { open: 1, wide: 0.3, round: 0.1 };
  private low = true;
  private unpainted = 1;

  /** Somebody else is talking to them. */
  listening = false;
  private own: HandPose | null = null;

  posture = 'stand';
  slide = false;

  /** Eyes shut, and nothing in the room gets their attention. */
  asleep = false;
  private shut = 0;

  /** Looking down at what's in their hands, or at the floor. The arms keep doing what they were doing. */
  eyesDown = false;

  brace: Brace | null = null;
  private braced = 0;
  private reaches: Partial<Record<Side, Reach>> = {};

  /** Leaning in (+) or away (-) without getting up. */
  tilt = 0;
  seatH = 0.46;
  private armsNow = 'rest';
  private asked = '';
  lookAt: THREE.Vector3 | null = null;
  pos = v();
  private goal = v();
  yaw = 0;
  private goalYaw = 0;
  private walk = 0;
  private speed = 0;
  action: { id: string; t: number; d: number } | null = null;
  visible = true;
  props: Record<string, THREE.Object3D> = {};
  onArrive: (() => void) | null = null;
  lieY = 0;
  walkSpeed = 1.5;
  wheel?: THREE.Group;
  actor: Actor;

  private now = {
    hip: v(), lean: v(), head: v(), up: 0, feet: { L: v(), R: v() }, toe: { L: 0, R: 0 }, yaw: 0, pitch: 0, roll: 0, sway: 0,
    near: 0, long: 0
  };
  private trip: Record<Side, Trip>;
  private was: Record<Side, Goal>;
  private hidden = false;
  private tall: number;

  constructor(l: Look) {
    this.look = l;
    this.build = buildOf(l);
    this.scale = (l.h ?? 1) * TALL[l.age] * (l.fem > 0.5 && l.age !== 'kid' ? 0.965 : 1);

    const h = young0(l);
    const f = features({ eyes: l.eyes, brows: l.brows, mouth: l.mouth }, h, l.age, l.fem, {
      eyes: l.own?.eyes,
      brows: l.own?.brows,
      mouth: l.own?.mouth
    });

    this.spec = {
      skin: l.skin, hair: l.hair, iris: l.iris || '#5a3a22', age: l.age, fem: l.fem, beard: l.beard, lips: l.lips,
      makeup: l.makeup ?? (isGrown(l.age) && l.fem > 0.5 ? (l.lips ? 0.4 : 0.28) : 0), freckles: l.freckles, ...f, marks: l.marks,
      beardKind: l.beardKind, beardColor: l.beardColor, browColor: l.browColor,
      nose: { y: h.nose.y, wide: h.nose.wide }
    };

    this.headForm = makeHead(h);

    const b = this.build;
    this.tall = 0.5 * b.torso + b.neck + 0.19 * b.head;
    const mk = (): Trip => ({ t: 1, d: 1, p: v(), q: new THREE.Quaternion(), e: v() });
    const gk = (): Goal => ({ p: v(), q: new THREE.Quaternion(), e: v(), h: 'rest', on: false, palm: 0, free: true });
    this.trip = { L: mk(), R: mk() };
    this.was = { L: gk(), R: gk() };
    this.actor = new Actor(l.lively ?? 0.5, l.seed || l.style + l.skin, habitsOf(l));
    this.now.hip.set(0, standHip(b), 0);
    this.dress();
    this.settle();
  }

  // ---------- putting somebody together ----------
  private dress() {
    const l = this.look, b = this.build, sk = bodySkin(l.skin);
    this.root.add(this.body);
    this.torso.position.y = 0.04;
    this.chest.add(this.torso);
    this.body.add(this.head, this.chest, this.wrist.L, this.wrist.R, this.foot.L, this.foot.R);
    const vest = l.top === 'vest';
    const tie =
      l.tie !== undefined ? l.tie :
      l.top === 'suit' && l.fem < 0.5 ? (l.extra?.[0]?.startsWith('#') ? l.extra[0] : '#7c2f33') :
      null;

    const wear: Outfit = {
      top: l.top, topColor: vest ? l.under || '#5a4636' : l.topColor, under: vest ? l.topColor : l.under || '#f3efe6',
      bottom: l.bottom === 'pants' && l.top === 'scrubs' ? 'scrubs' : l.bottom, bottomColor: l.bottomColor, skin: l.skin,
      fem: l.fem, extra: l.extra || [], sleeves: l.sleeves, tuck: l.tuck, tie, neckline: l.neckline, pattern: l.pattern,
      bottomPattern: l.bottomPattern, belt: l.belt, necklace: l.necklace, trimColor: l.trimColor, layer: l.layer,
      overWrists: l.overWrists
    };

    this.figure = new Figure(b, wear, fabric, sk);
    this.body.add(...this.figure.meshes);
    const old = l.age === 'old' || l.age === 'older';
    const hm = handMaterial(l.skin, map => freshSkin(l.skin, map), l.polish, old);
    this.palms = {
      L: new Hand(1, hm, b.hand, 0.9 + 0.1 * b.limb + (l.age === 'kid' ? 0.12 : 0)),
      R: new Hand(-1, hm, b.hand, 0.9 + 0.1 * b.limb + (l.age === 'kid' ? 0.12 : 0))
    };
    this.wrist.L.add(this.palms.L.mesh);
    this.wrist.R.add(this.palms.R.mesh);

    const kind: Shoe =
      l.shoe ||
      (
        l.top === 'suit' || l.top === 'vest' ? 'dress' :
        l.age === 'kid' || l.age === 'teen' || l.top === 'hoodie' || l.top === 'tee' || l.top === 'scrubs' ? 'sneaker' :
        l.fem > 0.5 ? 'flat' :
        'loafer'
      );

    for (const s of ['L', 'R'] as Side[]) {
      const m = new THREE.Mesh(
        shoe(kind),
        shoeMaterial(
          kind,
          l.shoes,
          kind === 'flat' || kind === 'slipper' ? (l.bottom === 'tights' ? l.bottomColor : l.skin) :
          kind === 'sneaker' ? '#e9e6de' :
          '#2c2c34'
        )
      );

      m.castShadow = m.receiveShadow = true;
      m.scale.set(s === 'L' ? b.foot : -b.foot, b.foot, b.foot);
      this.foot[s].add(m);
    }

    this.makeHead(sk);
    this.bones = {
      hip: v(), hipQ: new THREE.Quaternion(), spine: this.figure.spine, arm: { L: limb(), R: limb() },
      leg: { L: { h: v(), k: v(), a: v() }, R: { h: v(), k: v(), a: v() } }, head: { at: v(), q: new THREE.Quaternion() }
    };
  }

  private makeHead(sk: THREE.Material) {
    const l = this.look, h = this.headForm, c = document.createElement('canvas');
    c.width = c.height = S;
    this.ctx = c.getContext('2d')!;
    this.faceTex = new THREE.CanvasTexture(c);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 8;
    void sk;
    this.head.scale.setScalar(this.build.head);

    const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      this.head.add(o);
      return o;
    };

    const mine = (g: THREE.BufferGeometry) => {
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', g.getAttribute('position').clone());
      q.setAttribute('normal', g.getAttribute('normal'));
      q.setAttribute('uv', g.getAttribute('uv'));
      q.setIndex(g.index);
      q.userData = g.userData;
      this.jaws.push(q);
      return q;
    };

    this.skull = add(mine(h.geo), freshSkin(l.skin, this.faceTex));
    const locks = makeHair(h, {
      style: l.style, hair: l.hair, age: l.age, fem: l.fem, skin: l.skin, hat: l.hat, hatColor: l.hatColor, seed: l.seed,
      volume: l.volume, beard: l.beard, beardKind: l.beardKind, lipY: this.spec.mouth!.y, earrings: l.earrings
    });
    for (const p of locks) {
      const o = add(p.jaw ? mine(p.geo) : p.hangs ? this.hanging(p.geo) : p.geo, hairMat(p, l));
      // the tips of a beard would draw a ragged line on the shirt
      if (p.jaw) o.castShadow = false;
    }

    if (l.glasses) this.head.add(this.spectacles(l.glasses, l.frames || 'round'));
  }

  /** Long hair and scarves: which points lie on the body, where that is, and how firmly. The rest belongs to the head. */
  private loose: {
    geo: THREE.BufferGeometry;
    rest: Float32Array;
    nor: Float32Array;
    id: Uint32Array;
    at: Float32Array;
    k: Float32Array;
  }[] = [];
  private hung = new Float32Array(12);

  private hanging(g: THREE.BufferGeometry) {
    const q = new THREE.BufferGeometry(), P = g.getAttribute('position');
    const kid = this.look.age === 'kid' || this.look.age === 'baby';
    const id: number[] = [], at: number[] = [], k: number[] = [];
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i);
      if (y > -0.06) continue;
      id.push(i);
      at.push(...onBody(P.getX(i), y, P.getZ(i), kid, h => this.figure.girth(h)));
      k.push(ss(-0.06, kid ? -0.17 : -0.26, y));
    }
    q.setAttribute('position', P.clone());
    q.setAttribute('normal', g.getAttribute('normal').clone());
    q.setAttribute('uv', g.getAttribute('uv'));
    q.setIndex(g.index);
    this.loose.push({
      geo: q, rest: P.array as Float32Array, nor: g.getAttribute('normal').array as Float32Array, id: new Uint32Array(id),
      at: new Float32Array(at), k: new Float32Array(k)
    });
    return q;
  }

  /** When the head turns, the ends of long hair stay where they lie on the body, and what's in between follows halfway. */
  private hang() {
    if (!this.loose.length) return;
    const S = this.figure.spine, H = this.head, size = 1 / H.scale.x, tall = this.build.torso, M = HANG;
    QA.copy(H.quaternion).invert();
    // the chest as the head sees it: three directions and a place
    [S.x[6], S.y[6], S.z[6]].forEach((d, c) => {
      tmpA.copy(d).applyQuaternion(QA);
      M[c] = tmpA.x;
      M[4 + c] = tmpA.y;
      M[8 + c] = tmpA.z;
    });
    tmpA.subVectors(S.p[6], H.position).applyQuaternion(QA);
    M[3] = tmpA.x;
    M[7] = tmpA.y;
    M[11] = tmpA.z;

    let moved = 0;
    for (let i = 0; i < 12; i++) moved = Math.max(moved, Math.abs(M[i] - this.hung[i]));
    if (moved < 0.0012) return;
    this.hung.set(M);

    for (const l of this.loose) {
      const p = l.geo.getAttribute('position') as THREE.BufferAttribute;
      const n = l.geo.getAttribute('normal') as THREE.BufferAttribute;
      const P = p.array as Float32Array, N = n.array as Float32Array;
      for (let q = 0; q < l.id.length; q++) {
        const i = l.id[q] * 3, k = l.k[q], u = 1 - k, x = l.at[q * 3], y = (l.at[q * 3 + 1] - 0.42) * tall, z = l.at[q * 3 + 2];
        const nx = l.nor[i], ny = l.nor[i + 1], nz = l.nor[i + 2];
        for (let c = 0; c < 3; c++) {
          const r = c * 4;
          P[i + c] = l.rest[i + c] * u + (M[r] * x + M[r + 1] * y + M[r + 2] * z + M[r + 3]) * size * k;
          N[i + c] = l.nor[i + c] * u + (M[r] * nx + M[r + 1] * ny + M[r + 2] * nz) * k;
        }
      }
      p.needsUpdate = n.needsUpdate = true;
    }
  }

  /** Glasses that sit on this nose and reach these ears. */
  private spectacles(color: string, kind: string, dark = false) {
    const g = new THREE.Group(), h = this.headForm, E = this.spec.eyes!;
    const rim = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.25 });
    const y = E.y + (kind === 'half' ? -0.012 : 0.001);
    const z = Math.max(h.front(E.x, y).z, h.front(E.x * 0.42, y).z - 0.004) + 0.019;
    const R = dark ? 0.048 : kind === 'half' ? 0.036 : 0.043;
    const thick = dark ? 0.0052 : 0.0042;

    const outline = (a: number): [number, number] => {
      const c = Math.cos(a), s = Math.sin(a);
      const p = kind === 'square' || dark ? 3.6 : kind === 'cat' ? 2.6 : 2.05;
      const k = Math.pow(Math.abs(c) ** p + Math.abs(s) ** p, -1 / p);
      let x = c * k * R * (kind === 'round' ? 1.02 : 1.12);
      let q = s * k * R * (kind === 'round' ? 0.98 : kind === 'half' ? 0.62 : 0.84);
      if (kind === 'cat') q += 0.007 * Math.max(0, c) * Math.max(0, s + 0.3);
      return [x, q];
    };

    for (const s of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 28; i++) {
        const [px, py] = outline((i / 28) * Math.PI * 2);
        pts.push(v(s * (E.x + px), y + py, z - Math.max(0, px) * 0.16));
      }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 44, thick, 7, true), rim);
      g.add(m);

      const e = outline(0)[0];
      const a = v(s * (E.x + e), y + 0.008, z - e * 0.16);
      const ear = v(s * (h.around(Math.PI / 2, y).x + 0.004), y + 0.007, -0.004);
      const mid = v(s * (h.around(1.2, y).x + 0.011), y + 0.008, 0.055);

      g.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              a, v(a.x + s * 0.005, a.y, a.z - 0.02), mid, ear, v(ear.x - s * 0.002, y - 0.012, -0.024)
            ]),
            20, thick * 0.85, 6
          ),
          rim
        )
      );

      const glass = new THREE.Mesh(
        lens(pts, v(s * E.x, y, z)),
        dark
          ? new THREE.MeshStandardMaterial({ color: '#0b0c10', roughness: 0.12, metalness: 0.4, side: THREE.DoubleSide })
          : new THREE.MeshPhysicalMaterial({
            color: '#dfeef4', roughness: 0.06, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false
          })
      );

      glass.renderOrder = 2;
      g.add(glass);
    }

    const x0 = E.x - outline(Math.PI)[0] * -1;
    const top = h.front(0, y + 0.006).z + 0.007;

    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            v(-Math.abs(x0), y + 0.006, z), v(-0.007, y + 0.0105, Math.max(z, top) + 0.002),
            v(0.007, y + 0.0105, Math.max(z, top) + 0.002), v(Math.abs(x0), y + 0.006, z)
          ]),
          12, thick, 7
        ),
        rim
      )
    );

    g.traverse((o: any) => {
      if (o.isMesh && !o.material.transparent) o.castShadow = true;
    });
    return g;
  }

  // ---------- moods and poses ----------
  setMood(m: string) {
    if (MOOD[m]) {
      this.mood = m;
      this.energy =
        ({
          excited: 1, happy: 0.75, furious: 1.1, angry: 0.9, playful: 0.7, drunk: 0.7, amused: 0.5, anxious: 0.6, pleading: 0.6,
          numb: 0.05, tired: 0.12, sad: 0.15, grieving: 0.05, cold: 0.12, crying: 0.15, calm: 0.25, ashamed: 0.1
        } as any)[m] ??
        0.4;
    }
  }

  /** What the arms are doing: a name from POSES, or "rest" and "sitrest". */
  get arms() { return this.armsNow; }

  set arms(id: string) {
    if (id === this.armsNow) return;
    this.leave(0.55);
    this.armsNow = id;
    this.own = null;
    this.actor.posed();
  }

  /** To put something in somebody's hand: the wrist is the origin, the fingers point along -y, the palm looks along +z. */
  hand(s: Side): THREE.Object3D { return this.wrist[s]; }

  /** What the hands are doing. Poses set it. Set by itself it holds until the next pose. */
  get hands(): 'rest' | 'open' | 'point' | 'fist' | 'hold' {
    const h = this.own || this.was.R.h;
    return (['open', 'point', 'fist', 'hold'].includes(h) ? h : 'rest') as any;
  }

  set hands(h) { this.own = h === 'rest' ? null : h; }

  /** Send one hand to a place in the room, or with null let it do what the pose says again. */
  reach(s: Side, r: Reach | null) {
    if (!r === !this.reaches[s]) {
      if (r) this.reaches[s] = r;
      return;
    }
    this.leave(0.5);
    if (r) this.reaches[s] = r;
    else delete this.reaches[s];
  }

  /** Something spilled on their shirt, or their sleeve went into the sink. It stays wet. */
  soak(where: 'front' | 'sleeve') {
    this.figure.soak(where);
    // they don't put that arm behind their back, or you'd never see it
    if (where === 'sleeve') this.wetArm = true;
  }

  private wetArm = false;

  /** Where a shoulder is in the room. */
  shoulder(s: Side) { return this.body.localToWorld(this.bones.arm[s].s.clone()); }

  /** Remember where the hands are now, so they travel from here to the next place. */
  private leave(d: number) {
    for (const s of ['L', 'R'] as Side[]) {
      const t = this.trip[s], g = this.was[s];
      t.p.copy(g.p);
      t.q.copy(g.q);
      t.e.copy(g.e);
      t.t = 0;
      t.d = d;
    }
  }

  /** Turn a script pose into posture + arms + one-off action. */
  pose(id: string) {
    if (id === 'shades' || id === 'noshades') return this.showProp('shades', id === 'shades');
    const act = (d: number) => {
      this.leave(0.3);
      this.action = { id, t: 0, d };
    };
    if (['stand', 'sit', 'kneel', 'lie', 'slump'].includes(id)) this.tilt = 0;
    this.asleep = id === 'asleep';
    if (['stand', 'sit', 'kneel', 'lie'].includes(id)) this.eyesDown = false;
    this.own = null;

    switch (id) {
      case 'stand':
        this.posture = 'stand';
        this.arms = 'rest';
        break;
      case 'sit':
        this.posture = 'sit';
        // What they were asked to do on the way to the chair still counts: [CAL sit] [CAL text]
        if (!this.asked || this.arms !== this.asked) this.arms = 'sitrest';
        this.asked = '';
        break;
      case 'kneel':
        this.posture = 'kneel';
        this.arms = 'rest';
        break;
      case 'lie':
        this.posture = 'lie';
        this.arms = 'rest';
        break;
      case 'asleep': this.arms = this.posture === 'sit' ? 'sitrest' : 'rest'; break;
      case 'slump': this.arms = this.posture === 'stand' ? 'headdown' : 'slump'; break;
      case 'coverup':
      case 'holdseat':
      case 'choke':
      case 'handbehind':
      case 'rubeyes':
      case 'leanover':
      case 'holdwrist':
      case 'pulled':
      case 'armscrossed':
      case 'hips':
      case 'coverface':
      case 'cry':
      case 'hugself':
      case 'point':
      case 'reach':
      case 'phone':
      case 'text':
      case 'think':
      case 'write':
      case 'drive':
      case 'holdbaby':
      case 'headdown':
      case 'carry':
      case 'hug':
      case 'sleeves':
      case 'armsup':
      case 'raisehand':
        this.arms = id;
        this.asked = this.walking ? id : '';
        break;
      case 'lean': this.arms = this.posture === 'stand' ? 'lean' : 'sitrest'; break;
      case 'drink':
        this.arms = 'holdcup';
        this.asked = this.walking ? 'holdcup' : '';
        act(2.4);
        break;
      case 'shrug': act(1.6); break;
      case 'laugh': act(2.2); break;
      case 'wave': act(2.0); break;
      case 'clap': act(2.4); break;
      case 'nod': act(1.1); break;
      case 'shakehead': act(1.7); break;
      case 'flinch': act(0.9); break;
      case 'slam': act(0.8); break;
      case 'jump': act(1.3); break;
      case 'cartwheel':
        this.posture = 'stand';
        this.arms = 'rest';
        act(1.5);
        break;
      case 'cartwheelfail':
        this.arms = 'rest';
        act(1.7);
        break;
    }

    this.actor.posed();
    this.hold();
  }

  /** What's in their hands. */
  private hold() {
    const a = this.armsNow;
    this.showProp('phone', a === 'phone' || a === 'text');
    this.showProp('phoneL', false);
    this.showProp('cup', a === 'drink' || a === 'holdcup' || a === 'coverup');
    this.showProp('baby', a === 'holdbaby');
    this.showProp('glasses', a === 'carry');
    this.showProp('pen', a === 'write');
  }

  /** Hands empty again. */
  rest() {
    this.arms = this.posture === 'sit' ? 'sitrest' : 'rest';
    this.hold();
  }

  private showProp(id: string, on: boolean) {
    let p = this.props[id];
    if (p || !on) {
      if (p) p.visible = on;
      return;
    }

    const R = this.wrist.R, k = this.build.hand;
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(...at);
      o.rotation.set(...turn);
      o.castShadow = o.receiveShadow = true;
      to.add(o);
      return o;
    };

    if (id === 'phone') {
      const g = new THREE.Group();
      g.position.set(0.002, -0.088 * k, 0.034 * k);
      g.rotation.set(0.06, 0, 0.05);
      R.add(g);
      mesh(blob(0.034, 0.07, 0.0048, 5, 6), new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.25 }), g);

      // The lit side faces away from the palm
      const s = new THREE.Mesh(
        new THREE.PlaneGeometry(0.06, 0.128),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfeaff').multiplyScalar(1.4) })
      );
      s.position.z = 0.0052;
      g.add(s);
      p = g;
    } else if (id === 'cup') {
      const g = new THREE.Group();
      g.position.set(0, -0.07 * k, 0.041 * k);
      g.rotation.z = Math.PI / 2;
      R.add(g);

      mesh(
        new THREE.CylinderGeometry(0.0335, 0.027, 0.094, 20),
        new THREE.MeshPhysicalMaterial({ color: '#cfe3e6', roughness: 0.12, transparent: true, opacity: 0.55 }),
        g
      );

      mesh(
        new THREE.CylinderGeometry(0.0305, 0.026, 0.05, 20),
        new THREE.MeshStandardMaterial({ color: '#c98a3c', roughness: 0.3 }),
        g,
        [0, -0.016, 0]
      );

      p = g;
    } else if (id === 'pen') {
      p = mesh(
        // thicker than a real one, and red, so you can tell from across the room that somebody's writing
        new THREE.CylinderGeometry(0.0072, 0.0032, 0.19, 10),
        new THREE.MeshStandardMaterial({ color: '#c9382c', roughness: 0.35 }),
        R,
        [-0.022, -0.085 * k, 0.05 * k],
        [0.7, 0, 0.5]
      );
    } else if (id === 'glasses') {
      const g = new THREE.Group();
      this.chest.add(g);
      g.position.set(0, 0.262, 0.345);
      const glass = new THREE.MeshPhysicalMaterial({ color: '#dff1f5', roughness: 0.12, transparent: true, opacity: 0.38 });
      const juice = new THREE.MeshStandardMaterial({ color: '#f39a2b', roughness: 0.35 });
      for (const [x, z] of [[-0.046, 0], [0.046, 0], [0, 0.075]] as const) {
        mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.15, 18, 1, true), glass, g, [x, 0, z]);
        mesh(new THREE.CylinderGeometry(0.0385, 0.033, 0.115, 18), juice, g, [x, -0.017, z]);
      }
      p = g;
    } else if (id === 'shades') {
      p = this.spectacles('#15161a', 'square', true);
      this.head.add(p);
    } else if (id === 'baby') {
      const g = new THREE.Group();
      this.chest.add(g);
      g.position.set(0.018, 0.232, 0.258);
      g.rotation.set(0.1, 0.12, 1.32);
      const wrap = fabric('fleece', '#dfe8ea');
      mesh(blob(0.078, 0.15, 0.074, 2.3, 10, (q, d) => { q.x *= 1 - 0.18 * ss(0, -1, d.y); }), wrap, g);
      mesh(blob(0.078, 0.07, 0.066, 2.2, 10), wrap, g, [0, 0.168, -0.014]);
      mesh(blob(0.06, 0.063, 0.06, 2.1, 10), skinMat(this.look.skin), g, [0, 0.176, 0.018]);
      const ink = new THREE.MeshStandardMaterial({ color: '#2a1712', roughness: 0.6 });
      for (const s of [-1, 1]) mesh(blob(0.0095, 0.0022, 0.004, 2, 4), ink, g, [s * 0.021, 0.176, 0.0765]);
      mesh(blob(0.008, 0.0065, 0.008, 2, 4), skinMat(mixc(this.look.skin, '#c2543c', 0.2)), g, [0, 0.165, 0.079]);
      p = g;
    }

    if (p) {
      this.props[id] = p;
      p.visible = on;
    }
  }

  // ---------- on the phone ----------
  /** On the other end of a phone call: you can see them, but they're made of light, because they aren't really here. */
  calling = false;
  static callT = { value: 0 };
  private flesh = new Map<THREE.Mesh, any>();

  call(on: boolean) {
    if (on === this.calling) return;
    this.calling = on;

    const light = (m: THREE.Material) => {
      const c = m.clone();
      c.transparent = true;

      c.onBeforeCompile = s => {
        s.uniforms.uCallT = Puppet.callT;
        s.vertexShader =
          'varying float vCallY;\n' +
          s.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n vCallY = (modelMatrix * vec4(transformed, 1.)).y;'
          );
        s.fragmentShader =
          'varying float vCallY; uniform float uCallT;\n' +
          s.fragmentShader.replace(
            '#include <opaque_fragment>',
            `#include <opaque_fragment>
  float cl = .5 + .5 * sin(vCallY * 380. - uCallT * 6.);
  float cg = dot(gl_FragColor.rgb, vec3(.3, .55, .15));
  float cr = 0.;
#if defined(STANDARD) || defined(TOON) || defined(PHONG) || defined(LAMBERT)
  cr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
#endif
  vec3 glow = vec3(.36, .78, 1.) * (sqrt(max(cg, 0.)) * 1.05 + .12 + cr * .9);
  gl_FragColor.rgb = mix(gl_FragColor.rgb * 1.5, glow, .66) * (.9 + .16 * cl);
  gl_FragColor.a *= min(1., .74 + .16 * cl + cr * .3);`
          );
      };

      c.customProgramCacheKey = () => 'call' + m.type;
      return c;
    };

    this.root.traverse((o: any) => {
      if (!o.isMesh || !o.material) return;
      if (on) {
        this.flesh.set(o, o.material);
        o.material = Array.isArray(o.material) ? o.material.map(light) : light(o.material);
        o.castShadow = false;
      } else {
        const m = this.flesh.get(o);
        if (!m) return;
        o.material = m;
        o.castShadow = true;
      }
    });

    if (!on) this.flesh.clear();
  }

  // ---------- being somewhere ----------
  /** Skip the blend and stand (or sit) properly at once. */
  settle() {
    for (const s of ['L', 'R'] as Side[]) this.trip[s].t = 1;
    for (let i = 0; i < 8; i++) this.update(0.16, i === 7);
  }

  /** Under the blankets: arms and legs are out of sight. */
  tuck(on: boolean) {
    this.hidden = on;
    for (const s of ['L', 'R'] as Side[]) this.wrist[s].visible = this.foot[s].visible = !on;
    this.figure.fold(on);
  }

  /** Be where you were going, already in position. */
  finish() {
    this.pos.copy(this.goal);
    this.yaw = this.goalYaw;
    this.settle();
  }

  place(x: number, z: number, yaw: number) {
    this.pos.set(x, 0, z);
    this.goal.copy(this.pos);
    this.yaw = this.goalYaw = yaw;
    this.sync();
  }

  moveTo(x: number, z: number, yaw?: number) {
    this.goal.set(x, 0, z);
    if (yaw !== undefined) this.goalYaw = yaw;
  }

  turn(yaw: number) { this.goalYaw = yaw; }

  get walking() { return this.pos.distanceToSquared(this.goal) > 0.0009; }

  private hipFor(posture: string) {
    const b = this.build;
    return posture === 'sit' ? this.seatH / this.scale + 0.088 :
      posture === 'stand' || posture === 'lie' ? standHip(b) :
      (POSTURES[posture].hip ?? 0.5) * (posture === 'kneel' ? mixLeg(b) : 1);
  }

  get headY() {
    return this.lieY + (this.posture === 'lie' ? 0.2 : (this.now.hip.y + this.tall) * this.scale);
  }

  /** Head height once this person has finished standing up, sitting down or getting on the floor. */
  get restY() {
    const q = this.walking && !this.slide && this.posture !== 'lie' ? 'stand' : this.posture;
    return q === 'lie' ? this.headY : this.lieY + (this.hipFor(q) + this.tall) * this.scale;
  }

  headWorld(o = v()) { return this.head.getWorldPosition(o); }

  /** The very top of the hair or hat, in the room. */
  private topY = 0;

  headTop(o = v()) {
    if (!this.topY) {
      this.head.updateWorldMatrix(true, true);
      const inv = this.head.matrixWorld.clone().invert();
      const b = new THREE.Box3(), c = new THREE.Box3();

      this.head.traverse((m: any) => {
        if (!m.isMesh) return;
        m.geometry.computeBoundingBox();
        b.union(c.copy(m.geometry.boundingBox).applyMatrix4(inv.clone().multiply(m.matrixWorld)));
      });

      this.topY = Math.max(0.15, b.max.y);
    }
    return this.head.localToWorld(o.set(0, this.topY, 0));
  }

  private sync() {
    this.root.position.set(this.pos.x, this.lieY, this.pos.z);
    this.root.rotation.y = this.yaw;
    this.root.scale.setScalar(this.scale);
  }

  // ---------- every frame ----------
  update(dt: number, lay = true) {
    this.t += dt;
    const t = this.t, N = this.now, b = this.build, k = 1 - Math.exp(-dt * 7.5);
    const kf = 1 - Math.exp(-dt * 12);

    // walking there
    const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    let wantYaw = this.goalYaw;
    const moving = dist > 0.03;

    if (moving) {
      this.speed = lerp(this.speed, Math.min(this.walkSpeed, dist * 3.2 + 0.25), 1 - Math.exp(-dt * 6));
      const st = Math.min(dist, this.speed * dt);
      this.pos.x += (dx / dist) * st;
      this.pos.z += (dz / dist) * st;
      if (dist > 0.35) wantYaw = Math.atan2(dx, dz);
      this.walk += (st / (0.6 * b.leg * this.scale)) * Math.PI;
    } else {
      this.speed = lerp(this.speed, 0, k);
      this.slide = false;
      if (this.onArrive) {
        const f = this.onArrive;
        this.onArrive = null;
        f();
      }
    }

    let dy = wantYaw - this.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.yaw += dy * (1 - Math.exp(-dt * 5.5));
    const wk = clamp(this.speed / 0.9);
    const stepping = wk > 0.04 && moving && !this.slide;

    // what the pose asks for
    const posture = moving && this.posture !== 'lie' && !this.slide ? 'stand' : this.posture;
    const PS = POSTURES[posture];
    const kid = this.look.age === 'kid';

    let arm =
      posture === 'floor' && (this.arms === 'rest' || this.arms === 'sitrest') ? (kid ? 'floorrest' : 'floorhug') :
      this.arms === 'hug' && posture !== 'stand' ? 'hugsit' :
      kid && POSES[this.arms + 'small'] ? this.arms + 'small' :
      this.arms;

    if (moving && !BUSY.has(arm) && !arm.startsWith('hold:')) arm = 'rest';
    const base: Pose = POSES[arm] || POSES.rest, act = this.action;

    const lean = v(...(base.lean || [0, 0, 0]));
    const hd = v(...(base.head || [0, 0, 0]));
    let up = base.up || 0, fast = false;
    lean.x += (PS.lean || 0) + this.tilt;
    const hip = v(0, this.hipFor(posture), 0);
    const feet = { L: v(...PS.feet[0]), R: v(...PS.feet[1]) };
    const toe = { L: 0, R: 0 };
    let roll = 0, turn = 0, dangling = false;
    const wide = b.hips / 0.15;
    feet.L.x *= wide;
    feet.R.x *= wide;

    if (posture === 'sit') {
      const J = hip.y - BONE.joint;
      const knee = BONE.ankle + BONE.shin * b.leg;
      const T = BONE.thigh * b.leg;
      const fz = Math.sqrt(Math.max(0.01, T * T - (J - knee) ** 2));
      feet.L.z = fz + 0.03;
      feet.R.z = fz - 0.012;
      const kn = this.look.fem > 0.5 ? 0.78 : 1.12;
      feet.L.x *= kn;
      feet.R.x *= kn;

      if ((dangling = J > knee + T * 0.72)) {
        // A high stool: the feet hang
        const d = J - (T * 0.3 + BONE.shin * b.leg) - BONE.ankle;
        feet.L.y = feet.R.y = Math.max(0, d);
        feet.L.z = feet.R.z = T * 0.86;
        toe.L = toe.R = 0.25;
      }
    }

    if (posture === 'kneel') toe.R = 1.05;

    if (posture === 'floor') {
      if (this.look.age === 'kid') {
        // Criss-cross
        feet.L.set(-0.085, 0.012, 0.205);
        feet.R.set(0.085, 0.02, 0.272);
      } else {
        feet.L.z *= b.leg;
        feet.R.z *= b.leg;
      }
    }

    const idle = posture === 'sit' ? POSES.sitrest : posture === 'floor' ? POSES[kid ? 'floorrest' : 'floorhug'] : null;
    const at = (s: Side) => (idle && base[s].free ? idle[s] : base[s]);
    const goals = { L: this.goalFor(at('L'), 'L'), R: this.goalFor(at('R'), 'R') };
    const turnBody = v(), moveBody = v();
    if (this.talking) this.asleep = false;
    if (this.asleep && posture === 'sit') hd.add(tmpA.set(0.42, 0, 0.16));
    if (this.eyesDown && !moving) hd.x = Math.max(hd.x, 0.5);

    // a jolt every second or so: they're trying to cough, and nothing comes
    if (arm === 'choke') lean.x += 0.07 * Math.max(0, Math.sin(t * 5.6)) ** 6;

    if (arm === 'rubeyes')
      for (const s of ['L', 'R'] as Side[]) {
        goals[s].p.x += 0.007 * Math.sin(t * 8.5) * (s === 'L' ? 1 : -1);
        goals[s].p.y += 0.006 * Math.cos(t * 8.5);
      }

    if (act) {
      act.t += dt;
      const q = act.t / act.d;
      if (q >= 1) {
        this.action = null;
        this.leave(0.4);
        if (act.id === 'cartwheelfail') this.posture = 'floor';
      } else {
        const r = this.perform(act.id, q, goals, { lean, hd, hip, feet, turnBody, moveBody }, posture);
        up += r.up;
        fast = r.fast;
      }
    }

    // what they do by themselves
    const A = this.actor.update(dt, {
      mood: this.mood, energy: this.energy, talking: this.talking, listening: this.listening, moving, arms: arm, posture,
      amp: this.said.open, acting: !!act, old: this.look.age === 'old', kid: this.look.age === 'kid', dangling
    });

    if (A.relax && !this.own)
      this.arms =
        POSES[this.arms]?.then && (POSES[this.arms].then !== 'sitrest' || this.posture === 'sit') ? POSES[this.arms].then! :
        this.posture === 'sit' ? 'sitrest' :
        'rest';

    lean.add(A.lean);
    hd.add(A.head);
    up += A.up;

    if (posture === 'stand' && !stepping) {
      hip.x += A.weight * 0.024;
      roll -= A.weight * 0.045;
      hip.y -= Math.abs(A.weight) * 0.004;
      turn += A.turn;
    }

    if (!act && !moving)
      for (const s of ['L', 'R'] as Side[])
        for (const { at: h, k: much } of this.wetArm && s === 'R' ? [] : A.hand[s])
          this.blend(goals[s], this.goalFor(s === 'R' ? mirror(h) : h, s), much);

    if (posture === 'sit')
      for (const s of ['L', 'R'] as Side[]) {
        const d = A.feet[s];
        feet[s].x += d[0];
        feet[s].y += d[1];
        feet[s].z += d[2];
      }

    if (this.arms === 'cry' || this.arms === 'coverface') {
      lean.x += 0.018 * Math.sin(t * 7.5) * (0.5 + 0.5 * Math.sin(t * 0.9)) + 0.01 * Math.sin(t * 13);
      up += 0.012 * Math.max(0, Math.sin(t * 3.7));
    }

    if (stepping)
      this.stride(wk, hip, feet, toe, goals, lean, base === POSES.rest || arm === 'lean', r => (roll += r), r => (turn += r));
    if (stepping) fast = true;

    const against = posture === 'stand' && !stepping ? this.brace : null;
    this.braced = lerp(this.braced, against ? 1 : 0, k);
    if (against) {
      // one foot up there, and the rest of them pushes away from it
      const { side, to, far, high } = against, ankle = far - BONE.ankle;
      feet[side].set(to.x * ankle, high - BONE.ankle, to.z * ankle);
      toe[side] = 0;
      hip.addScaledVector(to, -0.06);
      lean.x -= 0.12 * to.z;
      lean.z += 0.12 * to.x;
    }
    for (const s of ['L', 'R'] as Side[]) if (this.reaches[s] && !stepping) goals[s] = this.goalAt(this.reaches[s]!, s);

    // move there softly
    N.hip.lerp(hip, fast ? kf : k);
    N.lean.lerp(lean, k);
    N.head.lerp(hd, fast ? kf : k);
    N.up = lerp(N.up, up, k);
    N.roll = lerp(N.roll, roll, k * 0.7);
    N.sway = lerp(N.sway, turn, k);
    const kfeet = Math.min(1, fast ? kf * 2 : k);
    N.feet.L.lerp(feet.L, kfeet);
    N.feet.R.lerp(feet.R, kfeet);
    N.toe.L = lerp(N.toe.L, toe.L, kfeet);
    N.toe.R = lerp(N.toe.R, toe.R, kfeet);

    N.long = lerp(N.long, /^(armsup|raisehand)/.test(arm) ? 1 : 0, k);
    N.near = lerp(N.near, this.arms === 'hug' && posture === 'stand' && !moving ? 1 : 0, 1 - Math.exp(-dt * 3.4));
    if (N.near > 0.002) {
      moveBody.x -= (kid ? 0 : 0.125) * N.near;
      moveBody.z += (kid ? 0.16 : 0.2) * N.near;
    }
    this.sync();
    this.placeBody(act, turnBody, moveBody, posture);
    const B = this.bones;
    B.hip.copy(N.hip);
    EU.set(0, N.sway, N.roll);
    B.hipQ.setFromEuler(EU);
    const breath = A.breath;
    tmpD.set(N.lean.x, N.lean.y - N.sway * 0.6, N.lean.z - N.roll * 1.25);
    this.figure.spine.set(B.hip, B.hipQ, tmpD, breath);
    this.gaze(dt, act, posture, A);
    this.limbs(dt, goals, posture, breath);

    {
      const k1 = this.arms === 'sleeves' && this.figure.coversHands ? 1 : 0;
      if (Math.abs(k1 - this.inside) > 0.002) {
        this.inside = lerp(this.inside, k1, 1 - Math.exp(-dt * 6));
        this.figure.pulled = this.inside;
        const m = clamp(1 - this.inside * 1.05, 0.001, 1);
        for (const s of ['L', 'R'] as Side[]) {
          this.palms[s].mesh.scale.setScalar(m);
          this.palms[s].mesh.visible = m > 0.12 && !this.hidden;
        }
        fast = true;
      }
    }

    if (lay) {
      this.beat = !this.beat;
      if (this.beat || fast || this.talking || dt > 0.03 || this.trip.L.t < 1 || this.trip.R.t < 1) this.figure.pose(B);
      this.hang();
    }
    this.express(dt, act, A, lay);
  }

  /** Turns a place from the pose table into a goal in body space. */
  private goalFor(h: HandAt, s: Side): Goal {
    const g: Goal = { p: v(...h.p), q: new THREE.Quaternion(), e: v(...h.e), h: h.h, on: !!h.on, palm: 0, free: false };
    const f = v(...h.f), n = v(...h.n), S = this.figure.spine, b = this.build;
    const pa = this.palms[s].palmAt;
    const cq = S.q[6];

    if (h.in === 'chest') {
      const kx = b.shoulders / 0.178, ky = b.torso;
      g.p.x *= Math.abs(h.p[0]) > 0.15 ? Math.max(kx, b.hips / 0.15) : 0.5 + 0.5 * kx;
      this.fromChest(g.p, ky);
      f.applyQuaternion(cq);
      n.applyQuaternion(cq);
    } else if (h.in === 'thigh') {
      const L = this.bones.leg[s];
      const ax = tmpB.subVectors(L.k, L.h).normalize();
      const x = tmpC.set(1, 0, 0).applyQuaternion(this.bones.hipQ).clone();
      const up = v().crossVectors(ax, x).normalize();
      const R = this.figure.legR(0.12 + 0.24 * h.p[1]) * 1.02 + 0.017;

      const side = h.p[0];
      g.p.copy(L.h).lerp(L.k, h.p[1]).addScaledVector(x, side).addScaledVector(up, R + h.p[2]);
      const to = (q: V3) => v().addScaledVector(x, q[0]).addScaledVector(ax, q[1]).addScaledVector(up, q[2]);
      f.copy(to(h.f));
      n.copy(to(h.n));
    } else {
      const H = this.head;
      let q = g.p;

      if (h.in === 'face') {
        const a = this.headForm.front(h.p[0], h.p[1]);
        q.set(a.x, a.y, a.z + h.p[2]);
        if (Math.abs(h.p[1]) > 0.15) {
          q.y = h.p[1];
          q.z = Math.min(q.z, this.headForm.front(h.p[0] * 0.5, -0.15).z + 0.012);
        }
      }

      q.multiplyScalar(H.scale.x).applyQuaternion(H.quaternion).add(H.position);
      f.applyQuaternion(H.quaternion);
      n.applyQuaternion(H.quaternion);
    }

    f.normalize();
    if (h.palm) {
      g.palm = pa;
      g.p.addScaledVector(f, -pa).addScaledVector(n.clone().normalize(), -0.012);
    }
    handTurn(f, n, g.q);
    g.e.applyQuaternion(cq);
    return g;
  }

  /** The same for a place in the room. */
  private goalAt(r: Reach, s: Side): Goal {
    const turn = this.body.getWorldQuaternion(new THREE.Quaternion()).invert();
    const f = r.f.clone().applyQuaternion(turn).normalize();
    const n = r.n.clone().applyQuaternion(turn).normalize();
    const p = this.body.worldToLocal(r.p.clone());
    if (r.palm) p.addScaledVector(f, -this.palms[s].palmAt).addScaledVector(n, -0.012);
    const e = v(s === 'L' ? 0.6 : -0.6, -1, -0.2).applyQuaternion(this.figure.spine.q[6]);
    const g: Goal = { p, q: new THREE.Quaternion(), e, h: r.h, on: false, palm: 0, free: false };
    handTurn(f, n, g.q);
    return g;
  }

  /** From the measurements of a straight body to where that is now, stiff as the chest. */
  private fromChest(p: THREE.Vector3, ky = this.build.torso) {
    const S = this.figure.spine, y = (p.y - 0.42) * ky, x = p.x, z = p.z;
    return p.copy(S.p[6]).addScaledVector(S.x[6], x).addScaledVector(S.y[6], y).addScaledVector(S.z[6], z);
  }

  private blend(a: Goal, b: Goal, k: number) {
    if (k <= 0) return;
    a.p.lerp(b.p, k);
    a.q.slerp(b.q, k);
    a.e.lerp(b.e, k);
    if (k > 0.5) {
      a.h = b.h;
      a.on = b.on;
    }
  }

  /** One-off actions, laid over the pose. q runs from 0 to 1. */
  private perform(
    id: string,
    q: number,
    g: Record<Side, Goal>,
    o: Moves,
    posture: string
  ): { up: number; fast: boolean } {
    const t = this.t;
    const w = Math.sin(Math.min(1, q) * Math.PI);
    const to = (p: Pose, m: number, sides: Side[] = ['L', 'R']) => sides.forEach(s => this.blend(g[s], this.goalFor(p[s], s), m));
    let up = 0, fast = false;
    const inout = (a: number, b: number) => ss(0, a, q) * ss(1, b, q);

    switch (id) {
      case 'shrug': {
        const m = inout(0.24, 0.7);
        to(POSES.shrug, m);
        up = 0.055 * m;
        o.hd.z += 0.13 * m;
        o.hd.x -= 0.04 * m;
        break;
      }
      case 'laugh': {
        const m = inout(0.15, 0.75), a = Math.sin(t * 17) * (1 - 0.6 * q);
        to(POSES.laugh, m);
        o.lean.x += (posture === 'sit' ? -0.06 : -0.1) * m + 0.05 * a * m;
        o.hd.x += (-0.2 + 0.045 * Math.sin(t * 17 + 1)) * m;
        up = (0.02 + 0.014 * a) * m;
        break;
      }
      case 'wave': {
        const m = inout(0.2, 0.75), a = Math.sin(t * 9.5);
        const p = { ...POSES.wave.R, p: [-0.32 - 0.055 * a, 0.56, 0.17] as V3, f: [-0.05 - 0.32 * a, 1, 0.06] as V3 };
        this.blend(g.R, this.goalFor(p, 'R'), m);
        o.hd.z += 0.05 * m;
        break;
      }
      case 'clap': {
        const m = inout(0.15, 0.8), gap = Math.abs(Math.sin(t * 9)) * 0.085;
        for (const s of ['L', 'R'] as Side[]) {
          const p = POSES.clap[s], x = s === 'L' ? 1 : -1;
          this.blend(g[s], this.goalFor({ ...p, p: [x * (0.019 + gap), p.p[1], p.p[2]], f: [x * gap * 1.8, 0.62, 0.78] }, s), m);
        }
        fast = true;
        break;
      }
      case 'nod': o.hd.x += 0.2 * Math.sin(q * Math.PI * 4) * w; break;
      case 'shakehead':
        // Big enough to see from across a room
        o.hd.y += 0.52 * Math.sin(q * Math.PI * 5) * Math.sqrt(w);
        o.lean.y += 0.06 * Math.sin(q * Math.PI * 5 - 0.5) * w;
        o.hd.x += 0.05 * w;
        break;
      case 'flinch':
        to(POSES.flinch, w * 0.85);
        o.lean.x -= 0.2 * w;
        o.hd.x += 0.1 * w;
        o.hd.y += 0.22 * w;
        o.hip.z -= 0.08 * w;
        up = 0.045 * w;
        fast = true;
        break;
      case 'slam': {
        const a = ss(0, 0.35, q) * ss(0.62, 0.42, q);
        const d = q > 0.42 ? ss(1, 0.62, q) : 0;
        const fist = { ...POSES.point.R, h: 'fist' as HandPose, f: [0.1, 0.1, 1] as V3, n: [1, 0.1, 0] as V3 };
        this.blend(g.R, this.goalFor({ ...fist, p: [-0.17, 0.58, 0.27] }, 'R'), a);
        this.blend(g.R, this.goalFor({ ...fist, p: [-0.15, 0.075, 0.36] }, 'R'), d);
        o.lean.x += 0.17 * ss(0.4, 0.5, q) * ss(1, 0.6, q);
        fast = true;
        break;
      }
      case 'jump':
        o.moveBody.y = Math.max(0, Math.sin(q * Math.PI * 3)) * 0.17;
        to(this.look.age === 'kid' ? POSES.armsupsmall : POSES.cheer, w);
        o.hip.y -= 0.045 * Math.max(0, -Math.sin(q * Math.PI * 3));
        fast = true;
        break;
      case 'cartwheel':
      case 'cartwheelfail': {
        const fail = id === 'cartwheelfail';
        const gq = ss(0.12, fail ? 0.62 : 0.88, q);
        const a = gq * Math.PI * 2 * (fail ? 0.86 : 1);
        const e = fail ? ss(0.6, 0.82, q) : 0;
        o.turnBody.z = -a * (1 - e);
        o.moveBody.x = lerp((gq - 0.5) * (fail ? 1.1 : 1.7), 0.55, e);
        o.moveBody.y = 0.55 * Math.sin(Math.min(Math.PI, a / 2)) * (fail ? 0.75 : 0.35) * (1 - e);

        for (const s of ['L', 'R'] as Side[]) {
          const x = s === 'L' ? 1 : -1;

          this.blend(
            g[s],
            this.goalFor(
              { in: 'chest', p: [x * 0.23, 0.86, 0], f: [x * 0.12, 1, 0.1], n: [0, 0, 1], e: [x, 0, 0], h: 'open' },
              s
            ),
            1
          );

          this.blend(
            g[s],
            this.goalFor(
              { in: 'chest', p: [x * 0.29, 0.02, -0.16], f: [x * 0.3, -0.3, -1], n: [0, -1, 0.2], e: [x, 0, -0.5], h: 'flat' },
              s
            ),
            e
          );

          o.feet[s].set(lerp(x * 0.42, x * 0.16, e), lerp(0.12, 0, e), lerp(0, 0.5, e));
        }

        o.hip.y = lerp(o.hip.y, 0.115, e);
        fast = true;
        break;
      }
      case 'drink': {
        const m = inout(0.3, 0.72);
        this.blend(g.R, this.goalFor(POSES.drink.R, 'R'), m);
        o.hd.x -= 0.15 * m;
        break;
      }
    }

    return { up, fast };
  }

  /** One step after the other. */
  private stride(
    wk: number,
    hip: THREE.Vector3,
    feet: Record<Side, THREE.Vector3>,
    toe: Record<Side, number>,
    g: Record<Side, Goal>,
    lean: THREE.Vector3,
    swing: boolean,
    roll: (r: number) => void,
    turn: (r: number) => void
  ) {
    const s = this.walk, L = 0.205 * wk * this.build.leg, w = this.build.hips / 0.15;

    for (const q of ['L', 'R'] as Side[]) {
      const x = q === 'L' ? 1 : -1, p = s + (q === 'L' ? 0 : Math.PI), c = Math.cos(p);
      const air = Math.max(0, Math.sin(p));
      // On the floor the foot goes straight back, then it swings forward in an arc
      feet[q].set(
        x * 0.07 * w,
        air * 0.075 * wk + 0.05 * ss(0.35, 1, c * (Math.sin(p) < 0 || c > 0.6 ? 1 : 0)) * wk * 0.6,
        -c * L
      );
      toe[q] = wk * (0.55 * ss(0.45, 1, c) - 0.34 * ss(-0.55, -1, c));
    }

    hip.y -= 0.02 * wk * (0.5 + 0.5 * Math.cos(s * 2)) + 0.006 * wk;
    hip.x += 0.014 * wk * Math.sin(s) * -1;
    roll(0.035 * wk * Math.sin(s));
    turn(0.09 * wk * Math.cos(s));
    lean.x += 0.045 * wk;
    lean.y -= 0.15 * wk * Math.cos(s);

    if (swing)
      for (const q of ['L', 'R'] as Side[]) {
        const c = Math.cos(s + (q === 'L' ? 0 : Math.PI)), S = this.figure.spine;
        g[q].p.addScaledVector(S.z[6], 0.165 * wk * c + 0.03).addScaledVector(S.y[6], 0.02 + 0.03 * Math.max(0, c));
      }
  }

  private placeBody(act: Puppet['action'], turn: THREE.Vector3, move: THREE.Vector3, posture: string) {
    const b = this.body;
    b.rotation.set(0, 0, 0);
    b.position.set(0, 0, 0);

    if (posture === 'lie') {
      b.rotation.x = -Math.PI / 2;
      b.position.set(0, 0.125, standHip(this.build));
    } else if (act && act.id.startsWith('cart')) {
      const c = 0.8;
      b.rotation.z = turn.z;
      b.position.set(move.x + Math.sin(turn.z) * c, move.y * 0.25 + c - Math.cos(turn.z) * c, 0);
    } else b.position.copy(move);
  }

  /** Eyes lead, the head follows, the chest gives a little. */
  private gaze(dt: number, act: Puppet['action'], posture: string, A: ReturnType<Actor['update']>) {
    const N = this.now, S = this.figure.spine, b = this.build, B = this.bones;
    let ly = 0, lp = 0;
    const base = S.point(0, 0.5, 0, tmpD).clone();

    if (this.lookAt && !this.asleep && !this.eyesDown && this.arms !== 'choke' && !(act && act.id.startsWith('cart'))) {
      const eye = this.body.localToWorld(base.clone().addScaledVector(S.y[7], b.neck + 0.19 * b.head));
      const d = tmpA.subVectors(this.lookAt, eye);

      if (posture === 'lie') {
        d.applyAxisAngle(tmpB.set(0, 1, 0), -this.yaw);
        const y = d.y;
        d.y = -d.z;
        d.z = y;
      }

      const yw = Math.atan2(d.x, d.z) - (posture === 'lie' ? 0 : this.yaw) - N.lean.y - N.sway * 0.4;
      ly = Math.atan2(Math.sin(yw), Math.cos(yw));
      lp = -Math.atan2(d.y, Math.hypot(d.x, d.z));
      if (Math.abs(ly) > 1.5) {
        ly = 0;
        lp = 0;
      }
      ly = clamp(ly, -1.05, 1.05);
      lp = clamp(lp, -0.7, 0.7);
    }

    // asleep on their back, the head rolls over to one side
    const away = this.asleep ? v(posture === 'lie' ? 0.5 : 0, 0, 0) : v(A.away.x, A.away.y, 0);
    ly = lerp(ly, clamp(ly + away.x, -1.05, 1.05), 1);
    lp = clamp(lp + away.y, -0.6, 0.75);
    const kl = 1 - Math.exp(-dt * 5);
    N.yaw = lerp(N.yaw, ly, kl);
    N.pitch = lerp(N.pitch, lp, kl);
    const down = clamp(N.head.x / 0.4), stoop = b.stoop;
    const hx = N.head.x + N.pitch * 0.62 * (1 - down) - N.lean.x * 0.68 - stoop + this.cur.hp;
    const hy = N.head.y + N.yaw * 0.72 * (1 - down * 0.7);
    const hz = N.head.z + this.cur.hr - N.lean.z * 0.45;

    // the neck takes part of it and carries the head forward
    EU.set(hx * 0.45 + 0.1 + stoop * 0.95, hy * 0.35, hz * 0.4);
    QA.setFromEuler(EU).premultiply(S.q[7]);
    const pivot = base.addScaledVector(tmpB.set(0, 1, 0).applyQuaternion(QA), b.neck + 0.012);
    EU.set(hx, hy, hz);
    this.head.quaternion.setFromEuler(EU).premultiply(S.q[7]);
    const hs = b.head;
    this.head.position.copy(pivot).add(tmpB.set(0, 0.178 * hs, 0.008 * hs).applyQuaternion(this.head.quaternion));
    B.head.q.copy(this.head.quaternion);
    B.head.at.copy(this.head.position).add(tmpB.set(0, -0.1 * hs, -0.022 * hs).applyQuaternion(this.head.quaternion));

    this.eyes.x = (N.yaw - hy) * 0.8 + away.x * 0.55;
    if (this.eyesDown) away.y = Math.max(away.y, 1.1);
    this.eyes.y = (N.pitch * (1 - down) - (hx + N.lean.x * 0.68 + stoop - this.cur.hp - N.head.x)) * 0.9 + away.y * 0.7;
  }

  private eyes = { x: 0, y: 0 };
  private beat = false;
  private inside = 0;

  /** Arms and legs: from the goals to bones. */
  private limbs(dt: number, g: Record<Side, Goal>, posture: string, breath: number) {
    const N = this.now, B = this.bones, S = this.figure.spine, b = this.build;
    this.chest.position.copy(S.p[6]).addScaledVector(S.y[6], -0.42 * b.torso);
    this.chest.quaternion.copy(S.q[6]);

    for (const s of ['L', 'R'] as Side[]) {
      const x = s === 'L' ? 1 : -1, G = g[s], tr = this.trip[s];
      if (this.own && (s === 'R' || this.own === 'open' || this.own === 'fist' || this.wrist.L.children.length > 1))
        G.h = this.own;

      if (tr.t < 1) {
        tr.t = Math.min(1, tr.t + dt / tr.d);
        const u = tr.t, e = u * u * u * (u * (u * 6 - 15) + 10);
        G.p.lerpVectors(tr.p, G.p.clone(), e);
        G.q.copy(tr.q.clone().slerp(G.q, e));
        G.e.lerpVectors(tr.e, G.e.clone(), e);

        // Not through the body on the way: first the wrist, then the palm, then the fingers
        const out = Math.sin(Math.PI * u);
        if (out > 0.02) {
          this.figure.clear(G.p, 0.035 * out);
          for (const k of [1, 2.1]) {
            const at = tmpD.set(0, -this.palms[s].palmAt * k, 0).applyQuaternion(G.q).add(G.p), was = at.clone();
            this.figure.clear(at, 0.03 * out);
            G.p.addScaledVector(at.sub(was), ss(0, 0.3, out));
          }
        }
      }

      const L = this.was[s];
      L.p.copy(G.p);
      L.q.copy(G.q);
      L.e.copy(G.e);
      L.h = G.h;

      if (G.on) {
        const palm = tmpD.set(0, -this.palms[s].palmAt, 0).applyQuaternion(G.q).add(G.p);
        const p0 = palm.clone();
        this.figure.clear(palm, 0.013);
        G.p.add(palm.sub(p0));
        this.figure.clear(G.p, 0.03);
      }

      // the shoulder goes along when the arm goes up or across
      const sh = tmpC.set(x * b.shoulders * 0.985, 0.395 - 0.014 * b.slope, -0.002 + 0.12 * b.stoop);
      this.fromChest(sh);
      sh.addScaledVector(S.y[6], N.up + breath * 0.003);
      const d = v().subVectors(G.p, sh), len = d.length() || 1;
      const high = clamp((d.dot(S.y[6]) / len + 0.1) / 1.1);
      const ahead = clamp(d.dot(S.z[6]) / 0.5);
      const across = clamp((-x * d.dot(S.x[6])) / 0.4);
      sh
        .addScaledVector(S.y[6], 0.045 * high)
        .addScaledVector(S.x[6], -x * (0.02 * high + 0.012 * across))
        .addScaledVector(S.z[6], 0.028 * ahead + 0.016 * across - 0.01 * high);

      const a = B.arm[s];
      const k = (b.torso * 0.5 + b.leg * 0.5) * (1 + (this.look.age === 'kid' ? 0.3 : 0.08) * N.long * high);
      a.s.copy(sh);
      a.pole.copy(G.e).normalize();
      reachFor(a.s, G.p, BONE.arm * k, BONE.fore * k, a.pole, a.e, a.w);
      this.figure.clear(a.e, 0.03 + 0.02 * b.limb);
      const w = this.wrist[s];
      w.position.copy(a.w);
      w.quaternion.copy(G.q);
      this.easeWrist(a, w.quaternion);
      this.palms[s].set(G.h);
      this.palms[s].stir(this.actor.stir(s === 'L'));
      this.palms[s].update(dt);

      const j = B.leg[s];
      j.h.set(x * this.figure.hipX, -BONE.joint, 0).applyQuaternion(B.hipQ).add(B.hip);
      const f = N.feet[s], ankle = tmpD.set(f.x, f.y + BONE.ankle, f.z);
      if (posture === 'lie') ankle.set(f.x, BONE.ankle, 0);
      const pitch = N.toe[s];

      if (pitch > 0) {
        // Up on the toes: the ankle rises around the ball of the foot
        ankle.y += Math.sin(pitch) * 0.1;
        ankle.z += (1 - Math.cos(pitch)) * 0.1;
      }

      const pole =
        posture === 'floor'
          ? (this.look.age === 'kid' ? v(x, 0.42, 0.25) : v(x * 0.26, 1, 0.05))
          : v(x * (posture === 'sit' ? 0.02 : 0.1), 0.02, 1);
      if (posture === 'kneel' && s === 'R') pole.set(0, -0.6, 1);
      const up = this.brace?.side === s ? this.braced : 0;
      pole.lerp(tmpC.set(x * 0.3, 0.9, 0.5), up);
      const kk = b.leg;
      reachFor(j.h, ankle, BONE.thigh * kk, BONE.shin * kk, pole, j.k, j.a);
      const ft = this.foot[s];
      EU.set(pitch, x * (posture === 'lie' ? 0.35 : 0.13), 0);
      ft.quaternion.setFromEuler(EU);
      if (up > 0.01) {
        // the sole against it, toes pointing up
        const { to } = this.brace!;
        const flat = new THREE.Matrix4().makeBasis(v(to.z, 0, -to.x), v(-to.x, 0, -to.z), v(0, 1, 0));
        ft.quaternion.slerp(QA.setFromRotationMatrix(flat), up);
      }
      ft.position.copy(j.a).add(tmpB.set(0, -BONE.ankle, 0).applyQuaternion(ft.quaternion));
    }
  }

  /** Wrists only bend so far. Past that, the hand gives in. */
  private easeWrist(a: Bones['arm']['L'], q: THREE.Quaternion) {
    const fore = tmpA.subVectors(a.w, a.e).normalize();
    const f = tmpB.set(0, -1, 0).applyQuaternion(q);
    const c = f.dot(fore), an = Math.acos(clamp(c, -1, 1)), max = 1.12;
    if (an > max) {
      const ax = tmpC.crossVectors(f, fore);
      if (ax.lengthSq() < 1e-6) return;
      ax.normalize();
      q.premultiply(QA.setFromAxisAngle(ax, an - max));
    }
  }

  // ---------- the face ----------
  /** Nobody told us the shape of the sounds, only how loud: pick a new one at every syllable. */
  private listen(dt: number): Voice {
    const V = this.voice, H = this.heard;

    if (V.open !== H.open || V.wide !== H.wide || V.round !== H.round) {
      H.open = V.open;
      H.wide = V.wide;
      H.round = V.round;
      this.heardAt = this.t;
    }

    if (!this.talking) return { open: 0, wide: 0, round: 0 };
    if (this.t - this.heardAt < 0.4) return V;

    const a = clamp(this.amp);

    if (a < 0.16) this.low = true;
    else if (this.low) {
      this.low = false;
      this.vowel = VOWELS[Math.floor(Math.random() * VOWELS.length)];
    }

    void dt;
    return {
      open: a * this.vowel.open,
      wide: this.vowel.wide * Math.min(1, a * 2),
      round: this.vowel.round * Math.min(1, a * 2)
    };
  }

  private express(dt: number, act: Puppet['action'], A: ReturnType<Actor['update']>, lay: boolean) {
    const t = this.t, m = this.asleep ? MOOD.neutral : MOOD[this.mood];
    let ch = 0;
    const laughing = act?.id === 'laugh', choking = this.arms === 'choke';

    for (const q of KEYS) {
      let goal = m[q] + (this.asleep ? 0 : A.face[q] || 0);
      if (choking) goal = CHOKING[q] ?? MOOD.afraid[q];
      if (this.eyesDown && q === 'lid') goal = Math.min(goal, 0.6);
      if (this.arms === 'hug' && q === 'lid') goal *= 0.12;
      if (laughing) goal = MOOD.happy[q] + (q === 'mo' ? 0.35 : q === 'lid' ? -0.75 : 0);
      if (q === 'gx') goal = clamp(goal + this.eyes.x, -1.25, 1.25);
      if (q === 'gy') goal = clamp(goal + this.eyes.y, -1, 1.15);
      const n = lerp(this.cur[q], goal, 1 - Math.exp(-dt * (q === 'gx' || q === 'gy' ? 16 : 8.5)));
      ch += Math.abs(n - this.cur[q]);
      this.cur[q] = n;
    }

    this.nextBlink -= dt;
    if (A.blink) this.nextBlink = 0;
    if (this.nextBlink <= 0 && this.blink <= 0) {
      this.blink = 1;
      this.nextBlink = Math.random() < 0.14 ? 0.24 : 2 + Math.random() * 3.8;
    }
    if (this.blink > 0) {
      this.blink = Math.max(0, this.blink - dt * 6.6);
      ch += 0.1;
    }
    const shut = lerp(this.shut, this.asleep || this.arms === 'rubeyes' ? 1 : 0, 1 - Math.exp(-dt * 7));
    ch += Math.abs(shut - this.shut);
    this.shut = shut;
    const bl = Math.max(shut, this.blink > 0 ? Math.sin(Math.min(1, this.blink) * Math.PI) ** 0.8 : 0);

    const w = this.listen(dt), s = this.said, ks = 1 - Math.exp(-dt * 24);

    for (const q of ['open', 'wide', 'round'] as const) {
      const n = lerp(s[q], w[q], ks);
      ch += Math.abs(n - s[q]) * 2;
      s[q] = n;
    }

    if (this.cur.tr > 0.12 || this.cur.sw > 0.45) ch += 0.05;
    this.dirty += ch;

    this.unpainted += dt;

    // Thirty new faces a second are plenty, and painting one is the most expensive thing here
    if (this.dirty > 0.012 && this.visible && lay && this.unpainted > 0.022) {
      this.dirty = this.unpainted = 0;
      this.paint(t, bl, s);
    }
  }

  private paint(t: number, bl: number, s: Voice) {
    drawFace(this.ctx, this.spec, this.cur, t, bl, s);
    this.faceTex.needsUpdate = true;
    const jaw = clamp(Math.max(0, this.cur.mo) * 0.7 + s.open * 0.75 * (1 - 0.3 * s.round));
    const joy = Math.max(0, this.cur.sm);
    for (const g of this.jaws) moveFace(g, jaw, joy);
  }

  snapFace(m = this.mood) {
    this.setMood(m);
    Object.assign(this.cur, MOOD[m] || MOOD.neutral);
    this.blink = 0;
    this.nextBlink = 3;
    this.paint(this.t, 0, { open: 0, wide: 0, round: 0 });
  }

  dispose() {
    // Not the materials: the game may still be warming up their shaders (compileAsync), and that never ends if one of them is gone
    this.faceTex.dispose();
    this.jaws.forEach(g => g.dispose());
    this.loose.forEach(l => l.geo.dispose());
    this.figure.dispose();
    this.palms.L.dispose();
    this.palms.R.dispose();
    this.root.removeFromParent();
  }
}

/** Trousers with nothing hanging over them have pockets. Long loose hair gets tucked away, and glasses slip. */
function habitsOf(l: Look): Manners {
  // somebody whose hands like pockets doesn't have any in a dress
  const none = l.top === 'dress' || l.bottom === 'tights';
  const own = { ...l.habits };
  if (none && own.stand) own.stand = own.stand.map(h => (h.startsWith('pocket') ? 'folded' : h));

  const loose = /^(wavy|long|bob|blunt|curlylong|braids|locs|swept|mop)$/.test(l.style) && !l.hat;
  const pockets =
    /^(pants|slim|wide)$/.test(l.bottom) &&
    !/^(suit|coat|robe|dress|cardigan|scrubs)$/.test(l.top) &&
    !l.extra?.includes('apron');
  const formal = l.top === 'suit' || l.top === 'uniform' || l.top === 'vest';

  return mannersOf(
    {
      seed: l.seed || l.style + l.skin, age: l.age, fem: l.fem, pockets, glasses: !!l.glasses, loose, covered: l.hat === 'hijab',
      formal
    },
    own
  );
}

/** Shapes of the mouth: ah, eh, ee, oh, oo, uh. */
const VOWELS: Voice[] = [
  { open: 1, wide: 0.25, round: 0 }, { open: 0.7, wide: 0.6, round: 0 }, { open: 0.42, wide: 1, round: 0 },
  { open: 0.85, wide: 0, round: 0.65 }, { open: 0.5, wide: 0, round: 1 }, { open: 0.6, wide: 0.2, round: 0.15 }
];

const limb = () => ({ s: v(), e: v(), w: v(), pole: v(0, 0, -1) });
const mixLeg = (b: Build) => 0.35 + 0.65 * b.leg;

function young0(l: Look): HeadShape {
  const { eyes, brows, mouth, ...own } = l.own || {};
  void eyes;
  void brows;
  void mouth;
  const s = headShape(l.face, l.nose, own);
  if (l.hat === 'hijab') s.ear.size = 0;

  if (l.age === 'kid' || l.age === 'teen' || l.age === 'baby') return young(s, l.age);
  const g = grown(s, 1 - clamp(l.fem));
  return l.age === 'old' ? {
    ...g,
    ear: { ...g.ear, size: g.ear.size * 1.14 },
    nose: { ...g.nose, len: g.nose.len * 1.08, tip: g.nose.tip * 1.06 }
  } : g;
}

function lens(rim: THREE.Vector3[], c: THREE.Vector3) {
  const g = new THREE.BufferGeometry(), P = [c.x, c.y, c.z + 0.002];
  const I: number[] = [];
  rim.forEach(q => P.push(q.x, q.y, q.z));
  for (let i = 0; i < rim.length; i++) I.push(0, 1 + i, 1 + ((i + 1) % rim.length));
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((rim.length + 1) * 2).fill(0.5), 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

void DOWN;
