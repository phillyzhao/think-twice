/** Every drill in the game, and which part of the brain it belongs to. */
import { DRILL_SKILL } from '../core/state';
import { REGIONS } from '../data/regions';
import { BREATH } from './breath';
import { chart } from './chart';
import type { Drill } from './core';
import { due } from './due';
import { FACES } from './faces';
import { JUDGMENT } from './judgment';
import { MEMORY } from './memory';
import { NUMBERS } from './numbers';
import { PALACE } from './palace';
import { PEOPLE } from './people';
import { READING } from './reading';
import { REASONING } from './reasoning';
import { SHAPES } from './shapes';
import { SPEED } from './speed';

/**
 * Every drill ends the same way: how it went, in light, for a moment. Then the result page, with the whole round as a
 * small chart.
 */
const ending = (d: Drill): Drill => ({
  ...d,
  run: async c => {
    const o = await d.run(c);
    await c.finale(o);
    if (d.id !== 'breath') o.show ||= chart(o.items);
    return o;
  },
});
export const DRILLS: Drill[] = [
  ...NUMBERS,
  ...REASONING,
  ...MEMORY,
  ...PALACE,
  ...SHAPES,
  ...SPEED,
  ...JUDGMENT,
  ...FACES,
  ...PEOPLE,
  ...READING,
  ...BREATH,
].map(ending);
DRILLS.forEach(d => {
  if (d.id !== 'breath') DRILL_SKILL[d.id] = d.skill;
});
/** Rounds that aren't on the brain map, so they don't count as drills. The list for the day starts them. */
const EXTRA = [due].map(ending);
export const drill = (id: string) => [...DRILLS, ...EXTRA].find(d => d.id === id)!;
/** The part of the brain a drill belongs to, also for the rounds that aren't on the map. */
export const regionOf = (id: string) => REGIONS.find(r => r.drills.includes(drill(id)?.home || id))!;
export { dueNow } from './due';
export const PROGRAM_DRILLS = DRILLS.filter(d => d.id !== 'breath').map(d => d.id);
/** Which stage each drill lives on. The brain map owns the list. */
export const ON_STAGE: Record<string, string[]> = Object.fromEntries(REGIONS.map(r => [r.id, r.drills]));
for (const d of DRILLS)
  if (!REGIONS.some(r => r.drills.includes(d.id))) throw new Error('No region has the drill ' + d.id);
