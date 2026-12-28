/** What time the story says it is, in seconds since midnight, and how far the simulation was when it said so. */
export const storyTime: { seconds: number | null; at: number | null } = { seconds: null, at: null };

/**
 * The time right now, for every clock on a wall and every phone: what the story said, and it goes on from there. If it
 * didn't say anything, some time that fits the light outside. `t` is the simulation's own clock, in seconds.
 */
export function timeNow(t: number, night = false): number {
  if (storyTime.seconds === null) return (night ? 2.05 : 10.15) * 3600 + t;
  storyTime.at ??= t;
  return storyTime.seconds + t - storyTime.at;
}

/** 21:21 as somebody's phone shows it: 9:21. */
export function onPhone(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, '0')}`;
}
