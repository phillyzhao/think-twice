import type { Player } from '../data/cast';
import { CARS } from './car';
import { HALLS } from './halls';
import { HOMES } from './homes';
import type { BuiltSet, Kit } from './kit';
import { OUTDOORS } from './outdoors';
import { PUBLIC } from './public';

/**
 * Every place in the game. Each one is a function that builds it out of a kit, and says where people stand, sit and
 * come from.
 */
export interface SetOpt {
  time: string;
  weather: string;
  work: boolean;
  seed: number;
  /** One extra word from the simulation: a lamp in the car, a pharmacy on the street. */
  prop?: string;
  /** For hands on a steering wheel, or somebody in a bed. */
  player?: Player;
  /** Who you are in this one, if you aren't yourself. */
  me?: { id: string; as?: string; look?: string[] } | null;
}

export type B = (k: Kit, o: SetOpt) => BuiltSet;
export const SETS: Record<string, B> = { ...HOMES, ...PUBLIC, ...HALLS, ...OUTDOORS, ...CARS };
