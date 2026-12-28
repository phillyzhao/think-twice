import * as THREE from 'three';
import type { Kit, V3 } from './kit';
import { CARRIED } from './things-carried';
import { HOME } from './things-home';
import { PAPERS } from './things-paper';
import { PUBLIC } from './things-public';
import { TABLE } from './things-table';

/**
 * Every thing a simulation can put in a room, show on a table or put in somebody's hand. Each one is a small model with
 * its bottom at y = 0, facing you (+z), in real meters. Rooms use the same models for their own clutter: put(k,
 * 'coffee', [x, y, z]). What's too big or too fast to stand in a room (a crowd, a car crash, somebody running past) is
 * made of points of light in figures.ts.
 */
export const PLACES = [
  'table', 'counter', 'floor', 'left', 'right', 'back', 'front', 'wall', 'bed', 'hand', 'outside', 'sink', 'near'
] as const;

export type Place = (typeof PLACES)[number];

/** Runs every frame while the thing is there. */
export type Live = (dt: number, t: number) => void;

export interface Make {
  seed: number;
  place: Place;
  /** Skin for the baby, like the rest of the family. */
  skin?: string;
  hair?: string;
  night?: boolean;
  /** What color, if the story says so. */
  color?: string;
  /** What's written on it, if the story says so (see says.ts). */
  says?: string;
  /** It's riding in a car, so it wears a seat belt. */
  car?: boolean;
}

export interface Thing {
  /** Width, height, depth. */
  size: V3;
  kind: 'solid' | 'points';
  /** Where it goes when nobody says. */
  at: Place;
  /**
   * How somebody carries it: in one hand, in front of them with both, hanging from one hand, or in their arms like a
   * baby.
   */
  hold: 'one' | 'two' | 'hang' | 'arms';
  /** The point on it that lies in the hand (p), how thick it is there (out, half of it), how it's turned (r) and scaled (s). */
  grip?: { p: V3; out?: number; r?: V3; s?: number };
  /** Carried from below, even though it's tall: a cake, an open laptop. */
  tray?: boolean;
  /** It hangs there with its wide side to you, whichever way they're turned. */
  faces?: boolean;
  /** One for each hand. The part called "left hand" goes into that one. */
  pair?: boolean;
  make?: (k: Kit, o: Make) => Live | void;
  /** Flat things lie down on a table and stand up in a hand. On a wall they hang flat against it. */
  lies?: boolean;
  /** Builds its own version when it hangs on a wall, so nobody has to turn it. */
  wall?: boolean;
}

/** Made of light: these are drawn by figures.ts. */
const LIGHT: Record<string, Thing> = {
  crowd: { size: [4.6, 1.8, 2.2], kind: 'points', at: 'back', hold: 'two' },
  crash: { size: [5, 1.8, 3], kind: 'points', at: 'outside', hold: 'two' },
  runner: { size: [0.6, 1.8, 0.8], kind: 'points', at: 'back', hold: 'two' }
};

export const THINGS: Record<string, Thing> = { ...HOME, ...TABLE, ...CARRIED, ...PAPERS, ...PUBLIC, ...LIGHT };

/** Build one into a room, as part of it. */
export function put(k: Kit, name: string, p: V3, ry = 0, s = 1, o: Partial<Make> = {}): THREE.Group {
  const d = THINGS[name];
  if (!d?.make) throw new Error('no thing called ' + name);
  const g = new THREE.Group(), old = k.g;
  g.name = name;
  k.g = g;
  const live = d.make(k, { seed: Math.floor(k.r() * 97), place: 'floor', night: k.night, ...o });
  k.g = old;
  if (live) k.ups.push(live);
  k.add(g, p, [0, ry, 0], s);
  return g;
}

export { hangingCoat } from './shapes';
export { heartScreen, hospitalBed } from './things-public';
