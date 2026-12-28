/** The clock on the wall shows what the story says. */
export type Time = [hour: number, minute: number];

const HOURS = 'one two three four five six seven eight nine ten eleven twelve'.split(' '), HOUR = `(${HOURS.join('|')})`;
const MINUTES: Record<string, number> = { five: 5, ten: 10, 'a quarter': 15, quarter: 15, fifteen: 15, twenty: 20, 'twenty-five': 25, half: 30 };
const LATE = '(?: o\'clock| in the (?:morning|afternoon|evening)| at night| a\\.m\\.| p\\.m\\.)';
const TIME = [
  '(\\d{1,2}):(\\d{2})', // 9:21
  `(${Object.keys(MINUTES).join('|')}) (after|past|to|till|of|before) ${HOUR}`, // ten to seven
  `${HOUR}(-thirty| thirty)?(?=${LATE}|, and|\\.|,)`, // four in the morning
  '(noon|midnight)',
].join('|');
const NOW = new RegExp(`\\b(?:It's|It is) (?:about |almost |already |only |just |still |maybe |like |around )*(?:${TIME})`, 'i');

/** "It's 9:21, everybody's here except Luis" is 9:21. A time that's only talked about ("he's supposed to be here by nine") doesn't count. */
export function timeIn(text: string): Time | null {
  const m = text.replace(/\u2019/g, '\'').match(NOW);
  if (!m) return null;
  const hour = (w: string) => (HOURS.indexOf(w.toLowerCase()) + 1) % 12;
  if (m[1]) return [+m[1] % 12, +m[2]];
  if (m[3]) {
    const by = MINUTES[m[3].toLowerCase()], h = hour(m[5]);
    return /after|past/i.test(m[4]) ? [h, by] : [(h + 11) % 12, 60 - by];
  }
  if (m[6]) return [hour(m[6]), m[7] ? 30 : 0];
  return [0, 0];
}

/** What the clock says when the story doesn't. */
export const usualTime = (time: string): Time =>
  (({ morning: [8, 40], golden: [5, 40], dusk: [7, 20], evening: [7, 50], night: [10, 20] }) as Record<string, Time>)[time] || [2, 10];

const DECISIONS = new Set(['choice', 'gut', 'look', 'hold', 'calc']);
/** The time somebody mentions before the first decision. Anything after that may be hours later, or in an ending. */
export function firstTime(steps: any[], from = 0): Time | null {
  for (let i = from; i < steps.length; i++) {
    const s = steps[i];
    if (DECISIONS.has(s.k) || (i > from && s.k === 'set')) return null;
    const t = s.k === 'nar' ? timeIn(s.text) : null;
    if (t) return t;
  }
  return null;
}
