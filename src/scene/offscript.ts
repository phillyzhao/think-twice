/** What kind of thing did the player just type, when it isn't one of the options? Every main person has a line ready for each kind (SPARE in the scripts). */
import type { Read } from '../core/reader';
export type Spare = 'rude' | 'huh' | 'nice' | 'ask' | 'joke' | 'off' | 'quiet';

/** Only words that are aimed at somebody. "What kind of asshole does that?" is on their side. */
const RUDE = /^(?:\w+ )?(?:fuck (?:you|off|u)|go (?:to hell|fuck yourself)|screw (?:you|u)|shut (?:the (?:fuck|hell) )?up|piss off|get lost|eat shit|i (?:fucking )?hate you|bite me)\b|\b(?:you'?re|you are|ur|u r|you) (?:such |just |a |an |so |being |the |fucking )*(?:idiot|moron|loser|bitch|asshole|dumbass|pathetic|worthless|disgusting|piece of (?:shit|crap))\b/i;
/** The same words, meant well: "shut up, that's amazing", "nobody thinks you're a loser". */
const FRIENDLY = /\bshut up[!., ]*(?:that'?s|no way|really|seriously|ok(?:ay)?|you did|are you|omg|oh my god)\b|\b(?:nobody|no one|not|never|don'?t)\b[^.!?]*\b(?:you(?:'?re)?|ur|u)\b/i;
/** Saying nothing, in all the ways people type that. */
export const QUIET = /^[*("']?(?:\.+|\u2026|nothing|silence|silent|no comment|(?:i )?(?:just )?(?:say|do) nothing|(?:i )?(?:just )?(?:stay|keep|be|stand there|sit there|sit) (?:quiet|silent)(?:ly)?|(?:i )?(?:just )?(?:don'?t|dont|do not) (?:say|do|answer|respond|reply|speak|react)(?: anything| a word| back)?|(?:i )?shrugs?|(?:i )?(?:just )?(?:stand|sit) there)[*)."'!]*$/i;

/** Real words without a vowel, the way people type them. */
const SHORT = /^(?:h+m+|m+h+m+|sh+|brb|btw|wtf|smh|tbh|nvm|thx|pls|plz|ppl|gtg|ffs|br+|tsk|psst|pf+t*|ngl|sry|bff|grr+|zz+)$/;
/** Letters mashed at random: hardly any vowels, or words nobody has ever used. A number can be a real answer ("How much do you tip?"). */
function gibberish(text: string): boolean {
  const words = text.toLowerCase().match(/[a-z]+/g) || [];
  if (!words.length) return !/\d/.test(text);
  const odd = words.filter(w => {
    const once = w.replace(/(.)\1{2,}/g, '$1'); // "nooooo" is a real "no", "aaaaaa" isn't anything
    return !SHORT.test(w) && ((once.length < 2 && w.length > 3) || (once.length > 2 && !/[aeiouy]/.test(once)) || /[bcdfghjklmnpqrstvwxz]{5,}/.test(once));
  });
  return odd.length / words.length > 0.5;
}

/** Null when it sounds like a real try at an answer, even if none of the options says it: then the game asks which one's closest. `written`: this question has replies of its own. Then the general
 *  ones only come when it's plain what kind of thing this is, and never for a question: "I don't know" is a bad answer to most of them. */
export function offScript(text: string, read: Pick<Read, 'go' | 'kind' | 'kindConf'>, written = false): Spare | null {
  const t = text.replace(/\u2019/g, "'").trim();
  if (read.go) return null;
  if (QUIET.test(t)) return 'quiet';
  if (gibberish(t)) return 'huh';
  if (RUDE.test(t) && !FRIENDLY.test(t)) return 'rude';
  if (written && read.kind && (read.kind === 'ask' || read.kindConf < 0.6)) return null;
  return read.kind as Spare | null;
}

/** Words that don't say what something is about. */
const LITTLE = new Set("a an the and or but so if of to in on at by for with about from as is are was were be been am i im ive ill id me my mine we us our you your youre youll youve he him his hes she her shes it its they them their this that thats these those there here yes yeah yep do does did have has had can could will would should just really very too gonna wanna gotta like okay ok oh um uh well hey".split(' '));
const bare = (t: string) => t.toLowerCase().replace(/['\u2019]/g, '').match(/[a-z0-9]+/g) || [], stem = (w: string) => w.replace(/(?:ing|ed|es|s)$/, '');
/** Does what they typed already say everything that the story's line says? If not, the line has to be heard, too, or somebody will answer something that nobody said. */
export function saysItAll(typed: string, line: string): boolean {
  const all = bare(line), core = all.filter(w => !LITTLE.has(w)), want = new Set((core.length ? core : all).map(stem)), got = new Set(bare(typed).map(stem));
  return [...want].filter(w => got.has(w)).length / Math.max(1, want.size) >= 0.75;
}
