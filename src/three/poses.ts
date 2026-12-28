/**
 * Where hands, back and head go in every pose of the scripts. A hand is placed in one of these spaces, so it stays put when that
 * part moves: chest: meters on a straight body (0 = middle of the hips, 0.4 = shoulders), x to the person's left, z to the front
 * head: meters from the middle of the head face: x and y on the face, z = how far off the skin the palm is. The skin is looked
 * up, so it fits every head thigh: x sideways, y = how far along from hip (0) to knee (1), z = above the leg
 */
import type { HandPose } from './hands';
import type { V3 } from './clay';

export interface HandAt {
  in: 'chest' | 'head' | 'face' | 'thigh';
  /** The wrist, or with `palm` the middle of the palm. */
  p: V3;
  palm?: boolean;
  /** Where the fingers point, and which way the palm faces. In the same space. */
  f: V3;
  n: V3;
  /** Which way the elbow goes, always in chest space. */
  e: V3;
  h: HandPose;
  /** Lies on the clothes: pushed out until it touches them. */
  on?: boolean;
  /** This hand has nothing to do: it hangs down, or rests on the lap when they sit. */
  free?: boolean;
}

export interface Pose {
  L: HandAt;
  R: HandAt;
  /** Back: forward, turned, sideways. */
  lean?: V3;
  /** Head on top of that: down, turned, tilted. */
  head?: V3;
  /** Shoulders up. */
  up?: number;
  /** After how many lines it loosens into something quieter (0: it stays). */
  lasts?: number;
  then?: string;
}

const m = (p: V3): V3 => [-p[0], p[1], p[2]];

/** The same for the other hand. */
export const mirror = (h: HandAt): HandAt => ({ ...h, p: m(h.p), f: m(h.f), n: m(h.n), e: m(h.e) });
const both = (h: HandAt, o: Partial<Pose> = {}): Pose => ({ L: h, R: mirror(h), ...o });

const hang: HandAt = {
  in: 'chest', p: [0.232, -0.088, 0.022], f: [-0.04, -1, 0.12], n: [-1, 0.02, -0.12], e: [0.45, -0.1, -1], h: 'rest', free: true
};

const onHip: HandAt = {
  in: 'chest', p: [0.226, 0.075, -0.012], f: [-0.62, -0.42, 0.66], n: [-0.78, 0.1, -0.62], e: [1, 0.1, -0.5], h: 'cup'
};

const lap: HandAt = {
  in: 'thigh', p: [-0.012, 0.6, 0.012], palm: true, f: [-0.35, 1, -0.05], n: [0, 0, -1], e: [1, -0.4, -0.35], h: 'cup'
};

export const POSES: Record<string, Pose> = {
  rest: both(hang),
  sitrest: both(lap),
  /** Sitting on the floor with crossed legs, hands on the knees. */
  floorrest: both({
    in: 'thigh', p: [-0.03, 0.9, 0.02], palm: true, f: [-0.62, 0.72, -0.25], n: [0, -0.2, -1], e: [0.55, -1, -0.5], h: 'cup'
  }),
  /** Knees pulled up, arms around them. */
  floorhug: {
    L: { in: 'chest', p: [0.075, 0.2, 0.405], f: [-1, 0.05, -0.1], n: [0, -0.15, -1], e: [1, -0.55, 0.1], h: 'cup' },
    R: { in: 'chest', p: [-0.085, 0.165, 0.41], f: [1, 0.05, -0.12], n: [0, -0.15, -1], e: [-1, -0.55, 0.1], h: 'cup' }
  },
  armscrossed: {
    L: {
      in: 'chest', p: [-0.062, 0.232, 0.17], f: [-1, 0.2, -0.32], n: [-0.3, -0.05, -1], e: [0.95, -0.75, 0.25], h: 'grip',
      on: true
    },
    R: {
      in: 'chest', p: [0.072, 0.268, 0.195], f: [1, 0.05, -0.42], n: [0.35, -0.1, -1], e: [-0.95, -0.75, 0.3], h: 'flat',
      on: true
    },
    lean: [-0.03, 0, 0],
    lasts: 6
  },
  hips: both(onHip, { lasts: 5 }),
  lean: { L: onHip, R: { ...mirror(hang), p: [-0.25, -0.07, 0.035] }, lean: [0.01, 0, -0.07], head: [0, 0, 0.06] },
  headdown: both({ ...hang, p: [0.222, -0.09, 0.05] }, { lean: [0.12, 0, 0], head: [0.42, 0, 0], up: -0.012, lasts: 3 }),
  /** Sitting: elbows on the knees, hands hanging between them. */
  slump: both(
    { in: 'thigh', p: [-0.075, 0.98, -0.005], f: [-0.45, 0.35, -0.85], n: [-0.75, -0.2, 0.3], e: [1, -0.7, 0.1], h: 'rest' },
    { lean: [0.5, 0, 0], head: [0.2, 0, 0], up: 0.01, lasts: 5, then: 'sitrest' }
  ),
  point: {
    L: onHip,
    R: { in: 'chest', p: [-0.135, 0.36, 0.415], f: [0.16, 0.1, 1], n: [0.5, -0.86, 0], e: [-0.8, -0.8, -0.1], h: 'point' },
    lean: [0.05, 0.1, 0], lasts: 1
  },
  reach: {
    L: hang,
    R: { in: 'chest', p: [-0.09, 0.235, 0.42], f: [0.12, 0.02, 1], n: [0.42, 0.9, 0.0], e: [-0.6, -1, -0.1], h: 'open' },
    lean: [0.13, 0.08, 0], lasts: 2
  },
  phone: {
    L: {
      in: 'chest', p: [-0.045, 0.165, 0.185], f: [-1, 0.12, -0.1], n: [0, 0.35, -1], e: [0.95, -0.8, 0.1], h: 'cup', on: true
    },
    R: { in: 'head', p: [-0.222, -0.142, 0.03], f: [0.24, 0.95, 0.12], n: [1, -0.16, 0.05], e: [-0.85, -1, 0.3], h: 'phone' },
    head: [0.02, 0, -0.08]
  },
  text: both(
    { in: 'chest', p: [0.056, 0.205, 0.268], f: [-0.28, 0.62, 0.7], n: [-0.42, 0.55, -0.68], e: [0.75, -1, 0], h: 'phone' },
    { lean: [0.06, 0, 0], head: [0.32, 0, 0] }
  ),
  think: {
    L: { in: 'chest', p: [-0.032, 0.19, 0.18], f: [-1, 0.06, -0.12], n: [0, 0.5, -1], e: [0.95, -0.75, 0.1], h: 'cup', on: true },
    R: {
      in: 'face', p: [-0.028, -0.176, 0.006], palm: true, f: [0.3, 0.92, 0.12], n: [0.25, 0.42, -0.85], e: [-0.6, -1, 0.2],
      h: 'hold'
    },
    lean: [0.03, 0, 0],
    head: [0.07, 0.05, 0.07],
    lasts: 2
  },
  coverface: both(
    {
      in: 'face', p: [0.047, -0.03, 0.013], palm: true, f: [-0.1, 0.97, -0.12], n: [-0.12, -0.08, -1], e: [0.62, -1, 0.35],
      h: 'cup'
    },
    { lean: [0.17, 0, 0], head: [0.3, 0, 0], up: 0.02, lasts: 2, then: 'cry' }
  ),
  /** One hand wipes the eyes, the other arm holds on. */
  cry: {
    L: {
      in: 'chest', p: [-0.075, 0.215, 0.165], f: [-1, 0.24, -0.35], n: [-0.3, -0.05, -1], e: [0.95, -0.8, 0.25], h: 'grip',
      on: true
    },
    R: {
      in: 'face', p: [-0.066, -0.028, 0.012], palm: true, f: [0.4, 0.88, -0.05], n: [0.1, -0.1, -1], e: [-0.7, -1, 0.3], h: 'cup'
    },
    lean: [0.12, 0, 0],
    head: [0.24, 0, 0],
    up: 0.012,
    lasts: 4
  },
  hugself: {
    L: {
      in: 'chest', p: [-0.098, 0.292, 0.165], f: [-0.9, 0.42, -0.32], n: [-0.35, -0.1, -0.92], e: [0.95, -0.85, 0.45], h: 'grip',
      on: true
    },
    R: {
      in: 'chest', p: [0.098, 0.262, 0.19], f: [0.9, 0.42, -0.36], n: [0.35, -0.1, -0.92], e: [-0.95, -0.85, 0.5], h: 'grip',
      on: true
    },
    lean: [0.08, 0, 0],
    head: [0.1, 0, 0.03],
    up: 0.02,
    lasts: 6
  },
  /** Both hands pulled up into the sleeves, arms close to the body, shoulders up. */
  sleeves: both(
    { in: 'chest', p: [0.068, 0.15, 0.165], f: [-0.62, 0.3, 0.72], n: [-0.4, 0.2, -0.9], e: [0.55, -1, -0.35], h: 'fist' },
    { lean: [0.06, 0, 0], head: [0.14, 0, 0.04], up: 0.024 }
  ),
  drink: {
    L: hang,
    R: { in: 'head', p: [-0.088, -0.245, 0.225], f: [0.62, 0.3, -0.55], n: [0.55, 0.05, -0.75], e: [-0.8, -1, 0.1], h: 'hold' }
  },
  holdcup: {
    L: hang,
    R: { in: 'chest', p: [-0.155, 0.2, 0.235], f: [0.72, 0.12, 0.62], n: [0.62, 0.05, -0.72], e: [-0.55, -1, -0.3], h: 'hold' }
  },
  write: {
    L: { in: 'chest', p: [0.125, 0.09, 0.31], f: [-0.75, -0.12, 0.66], n: [0, -1, -0.1], e: [0.9, -0.6, 0], h: 'flat' },
    R: { in: 'chest', p: [-0.105, 0.115, 0.31], f: [0.5, -0.35, 0.8], n: [0.55, -0.82, -0.1], e: [-0.9, -0.6, 0], h: 'hold' },
    lean: [0.2, 0, 0], head: [0.3, 0, 0]
  },
  /**
   * Ten to two on the wheel of the car in Places' car.ts: its middle is half a meter in front of the driver, at the height of the
   * chest.
   */
  drive: both(
    {
      in: 'chest', p: [0.152, 0.418, 0.452], palm: true, f: [-0.3, 0.55, 0.78], n: [-0.72, -0.42, 0.55], e: [0.75, -1, -0.1],
      h: 'grip'
    },
    { lean: [0.03, 0, 0] }
  ),
  holdbaby: {
    L: { in: 'chest', p: [-0.045, 0.165, 0.235], f: [-1, 0.12, -0.02], n: [0, 0.75, -0.6], e: [0.95, -0.7, 0.1], h: 'cup' },
    R: { in: 'chest', p: [0.03, 0.135, 0.275], f: [0.95, -0.02, -0.12], n: [0, 0.62, -0.78], e: [-0.9, -0.8, 0.1], h: 'cup' },
    lean: [-0.03, 0, 0], head: [0.2, 0.18, 0.06]
  },
  /** Three full glasses, held out in front, very carefully. */
  carry: both(
    { in: 'chest', p: [0.108, 0.195, 0.27], f: [-0.38, 0.05, 0.9], n: [-0.92, 0.05, -0.36], e: [0.8, -1, 0], h: 'hold' },
    { lean: [-0.03, 0, 0], head: [0.12, 0, 0] }
  ),
  /**
   * Both arms straight up, chin up: a gymnast who just landed. Children have short arms and a lot of head, so theirs make more of
   * a V.
   */
  armsup: both({ in: 'chest', p: [0.3, 1.02, -0.01], f: [0.14, 1, -0.04], n: [-0.5, 0.05, 0.86], e: [1, 0, -0.35], h: 'open' }, {
    lean: [-0.09, 0, 0],
    head: [-0.13, 0, 0],
    up: 0.05
  }),
  armsupsmall: both(
    { in: 'chest', p: [0.43, 1.05, 0.27], f: [0.36, 1, 0.1], n: [-0.35, 0, 0.94], e: [1, -0.5, 0.5], h: 'open' },
    { lean: [-0.1, 0, 0], head: [-0.1, 0, 0], up: 0.055 }
  ),
  /** One hand up, like in school. */
  raisehand: {
    L: hang, R: { in: 'chest', p: [-0.255, 1.02, 0.05], f: [-0.04, 1, 0.03], n: [0.12, 0, 1], e: [-1, -0.1, -0.2], h: 'flat' },
    lean: [0.02, 0, 0.05], head: [-0.04, 0, -0.03], up: 0.03
  },
  raisehandsmall: {
    L: hang, R: { in: 'chest', p: [-0.36, 1.08, 0.29], f: [-0.2, 1, 0.1], n: [0.15, -0.1, 1], e: [-1, -0.5, 0.5], h: 'flat' },
    lean: [0.03, 0, 0.12], head: [-0.05, 0, -0.08], up: 0.05
  },
  /** Right up to you (Puppet takes the step): one arm over your shoulder, one around your back, their head next to yours. */
  hug: {
    L: { in: 'chest', p: [0.42, 0.62, 0.32], f: [-0.12, 0.05, 1], n: [-1, -0.1, -0.12], e: [1, 0.15, -0.2], h: 'cup' },
    R: { in: 'chest', p: [-0.1, 0.36, 0.42], f: [0.4, 0, 0.92], n: [0.9, 0, -0.4], e: [-1, -0.2, 0], h: 'cup' },
    lean: [0.1, 0, -0.03], head: [0.14, -0.16, -0.16], up: 0.03, lasts: 3
  },
  /** A child's arms only reach your waist: face against you, looking up. */
  hugsmall: {
    L: { in: 'chest', p: [0.25, 0.5, 0.36], f: [-0.5, 0.25, 0.82], n: [-0.85, 0, -0.5], e: [1, 0, 0], h: 'cup' },
    R: { in: 'chest', p: [-0.25, 0.47, 0.36], f: [0.5, 0.25, 0.82], n: [0.85, 0, -0.5], e: [-1, 0, 0], h: 'cup' },
    lean: [0.06, 0, 0], head: [-0.12, 0.34, 0.16], up: 0.02
  },
  /** From a chair or a bed they can only hold their arms out to you. */
  hugsit: both(
    { in: 'chest', p: [0.225, 0.36, 0.37], f: [-0.22, 0.14, 0.95], n: [-0.85, 0.32, -0.28], e: [0.9, -0.75, -0.1], h: 'open' },
    { lean: [0.16, 0, 0], head: [-0.04, 0, 0.1], lasts: 3 }
  ),
  /** Can't breathe: bent over, both hands around the throat, elbows out, face forward. The face is in puppet.ts. */
  choke: both(
    {
      in: 'head', p: [0.043, -0.272, 0.032], palm: true, f: [-0.3, 0.92, -0.25], n: [-0.75, 0.05, -0.65], e: [0.95, -0.8, 0.2],
      h: 'cup'
    },
    { lean: [0.72, 0, 0], head: [-0.46, 0, 0], up: 0.068 }
  ),
  /** One hand is behind their back. The other one just hangs there. */
  handbehind: {
    L: hang,
    R: { in: 'chest', p: [-0.12, 0.03, -0.17], f: [0.85, 0.1, -0.12], n: [0, 0.1, -1], e: [-1, -0.1, -0.75], h: 'fist' },
    lean: [0.03, 0, 0.02], head: [0.1, 0, 0.05]
  },
  /** Tired eyes, both fists. */
  rubeyes: both(
    {
      in: 'face', p: [0.04, 0.012, 0.03], palm: true, f: [-0.42, 0.86, -0.28], n: [-0.3, -0.1, -0.95], e: [0.95, -0.75, 0.2],
      h: 'fist'
    },
    { lean: [0.1, 0, 0], head: [0.2, 0, 0], up: 0.015 }
  ),
  /** Sitting: way over the table, forearms on it. */
  leanover: both(
    { in: 'chest', p: [0.115, 0.3, 0.32], f: [-0.7, -0.05, 0.7], n: [-0.1, -0.96, -0.25], e: [1, -0.35, 0.1], h: 'flat' },
    { lean: [0.52, 0, 0], head: [-0.38, 0, 0] }
  ),
  /** A mug in one hand, and the other one lies flat on top of it: no more, thanks. */
  coverup: {
    L: { in: 'chest', p: [-0.068, 0.272, 0.243], palm: true, f: [-1, 0.02, 0.12], n: [0, -1, 0], e: [1, -0.5, 0], h: 'flat' },
    R: {
      in: 'chest', p: [-0.155, 0.2, 0.235], f: [0.72, 0.12, 0.62], n: [0.62, 0.05, -0.72], e: [-0.55, -1, -0.3], h: 'hold'
    }
  },
  /** Sitting: both hands around the edge of the seat, right next to the legs, arms straight. */
  holdseat: both(
    { in: 'chest', p: [0.215, -0.045, 0.1], f: [-0.1, -0.86, 0.42], n: [-0.8, 0.1, -0.35], e: [0.35, 0.2, -1], h: 'grip' },
    { lean: [0.1, 0, 0], head: [0.06, 0, 0], up: 0.045 }
  ),
  /** Holding on to somebody else's wrist. Puppet puts the hand where that wrist is. */
  holdwrist: {
    L: hang,
    R: { in: 'chest', p: [-0.12, 0.24, 0.42], f: [0.1, 0.1, 1], n: [0.6, -0.8, 0], e: [-0.6, -1, 0], h: 'grip' },
    lean: [0.05, 0, 0]
  },
  /** Somebody's got hold of their arm, and they're pulling it back. */
  pulled: {
    L: hang,
    R: { in: 'chest', p: [-0.1, 0.27, 0.4], f: [0.1, 0.35, 0.95], n: [0.5, -0.85, 0.1], e: [-0.7, -1, 0], h: 'open' },
    lean: [-0.13, 0, 0], head: [0.04, 0, 0]
  },
  // these only show for a moment, as part of an action
  shrug: both(
    { in: 'chest', p: [0.325, 0.2, 0.2], f: [0.72, 0.12, 0.62], n: [-0.1, 0.96, 0.1], e: [0.35, -1, -0.4], h: 'open' },
    { head: [0, 0, 0.13], up: 0.05 }
  ),
  laugh: {
    L: { in: 'chest', p: [0.105, 0.175, 0.19], f: [-1, -0.12, 0.05], n: [0, 0, -1], e: [0.95, -0.7, 0], h: 'cup', on: true },
    R: { in: 'chest', p: [-0.14, 0.3, 0.17], f: [0.85, 0.42, 0], n: [0.1, 0, -1], e: [-0.95, -0.8, 0.1], h: 'cup', on: true }
  },
  wave: {
    L: hang,
    R: { in: 'chest', p: [-0.32, 0.56, 0.17], f: [-0.05, 1, 0.06], n: [0.05, 0, 1], e: [-0.8, -0.8, -0.3], h: 'open' }
  },
  clap: both({ in: 'chest', p: [0.045, 0.262, 0.28], f: [-0.02, 0.62, 0.78], n: [-1, 0, 0], e: [0.8, -1, 0], h: 'flat' }),
  flinch: both({ in: 'chest', p: [0.135, 0.44, 0.23], f: [0.05, 0.95, 0.28], n: [-0.15, -0.2, 1], e: [0.7, -1, 0], h: 'open' }),
  cheer: both({ in: 'chest', p: [0.27, 0.74, 0.06], f: [0.12, 1, 0.05], n: [-0.3, 0, 1], e: [1, -0.2, 0], h: 'open' }),
};

/**
 * How they sit, stand and lie: how high the hips are (null: worked out from the legs or the seat), where the feet go, how the
 * back leans.
 */
export const POSTURES: Record<string, { hip: number | null; back?: number; feet: [V3, V3]; lean?: number }> = {
  stand: { hip: null, feet: [[0.092, 0, 0.016], [-0.092, 0, -0.012]] },
  sit: { hip: null, feet: [[0.105, 0, 0.42], [-0.105, 0, 0.4]] },
  kneel: { hip: 0.452, feet: [[0.125, 0, 0.27], [-0.1, 0.02, -0.35]], lean: 0.05 },
  floor: { hip: 0.112, feet: [[0.105, 0, 0.43], [-0.098, 0, 0.4]], lean: 0.22 },
  lie: { hip: null, feet: [[0.085, 0, 0], [-0.085, 0, 0]] }
};
