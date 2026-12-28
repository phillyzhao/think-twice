/**
 * Words that need care: feelings that look alike, and vocabulary that means almost the same. Nothing here touches the
 * page, so scripts/puzzles.mjs can check it.
 */
import { shuffle } from '../core/dom';

/**
 * Feelings that look alike, in groups of four. Any one of the four can be the right one, so the choices don't give it
 * away. Every feeling is in one to three groups.
 */
export const ALIKE = [
  'happy amused proud relieved',
  'sad hurt numb embarrassed',
  'angry disgust contempt suspicious',
  'afraid surprised anxious hurt',
  'jealous suspicious angry hurt',
  'proud contempt amused suspicious',
  'anxious afraid sad embarrassed',
  'surprised happy afraid relieved',
  'numb relieved sad contempt',
  'jealous sad anxious disgust',
].map(x => x.split(' '));

/** Words so close that they should never be offered next to each other. */
export const APART: string[][] =
  `plausible credible compelling|wary vigilant skeptical cynical|feasible viable|prudent pragmatic|tedious mundane|explicit concise coherent candid|brazen flagrant
pervasive ubiquitous|opaque cryptic convoluted dubious|stoic nonchalant|intrepid formidable|fraught contentious|forthright unequivocal|capricious mercurial|insidious pernicious|opulent ostentatious
cursory perfunctory terse|laconic terse taciturn succinct pithy|taciturn diffident|wry sardonic rueful wistful|despondent jaded bereft|gratuitous tangential incongruous|effusive fervent
nebulous tenuous quixotic|onerous esoteric|gregarious garrulous|obstinate incorrigible|cogent succinct|implacable inexorable|inchoate nascent|intransigent recalcitrant|profligate feckless
phlegmatic stolid insouciant|reprieve respite solace|animosity malice disdain|inertia apathy disdain|acrimony rancor|penchant propensity|equanimity fortitude forbearance deference
invective vitriol polemic|ennui malaise torpor|ignominy opprobrium|perfidy chicanery|erode undermine|alleviate mitigate|rebuke denounce|allay assuage|mollify placate|acquiesce capitulate
deride disparage|equivocate vacillate obfuscate|recant repudiate|ostensibly nominally`
    .split(/[|\n]/)
    .map(x => x.split(' '));

/**
 * When you have to type the word: other words that fit the meaning, the first letter and the length. They get another
 * try, not a miss.
 */
export const ALSO: Record<string, string[]> = {};
for (const x of 'specious spurious|spurious specious|impetuous impulsive|affable amiable|propensity proclivity|animosity antipathy|insolent impudent|disparage denigrate|coerce compel|innate inborn|concede confess|censure condemn|transient temporary|obsolete outdated|benevolent beneficent|soporific somnolent|maudlin mawkish|pervasive prevalent'.split(
  '|',
)) {
  const [w, o] = x.split(' ');
  (ALSO[w] ||= []).push(o);
}
/** Real words that are one letter away from one in the pack. */
const REAL = ['ingenious', 'voracity', 'invidious', 'disparate'];

export interface Word {
  w: string;
  pos: string;
  lv: number;
  mean: string;
  ex: string;
}
/** How many letters have to change to get from one word to the other. */
export function letters(a: string, b: string): number {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++)
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[b.length];
}
/**
 * Words that can stand next to this one as wrong answers: the same part of speech, about as rare, and never one that
 * means the same.
 */
export const rivals = (all: Word[], w: Word) =>
  shuffle(all.filter(x => x.pos === w.pos && x.w !== w.w && !APART.some(g => g.includes(w.w) && g.includes(x.w))))
    .sort((a, b) => Math.abs(a.lv - w.lv) - Math.abs(b.lv - w.lv))
    .slice(0, 12);
export const three = (all: Word[], w: Word) => shuffle(rivals(all, w)).slice(0, 3);
/** What somebody typed: right, right with a typo, another good word, or wrong. */
export function judge(typed: string, w: Word, all: Word[]): 'yes' | 'typo' | 'also' | 'no' {
  if (typed === w.w) return 'yes';
  if (ALSO[w.w]?.includes(typed)) return 'also';
  if (all.some(x => x.w === typed) || REAL.includes(typed)) return 'no';
  return w.w.length > 7 && letters(typed, w.w) <= 1 ? 'typo' : 'no';
}
