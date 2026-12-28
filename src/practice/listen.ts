/**
 * "Really listen": the model that plays people in "Practice your own" also reads what the player types in a normal simulation.
 * First it decides whether one of the answers in the story is what the player meant. If none of them is, the other person says something back to
 * exactly what the player typed, and the question is still there.
 * The words in here were tested on 232 typed answers (scripts/extra/listen_test.mjs). Change them only together with that test.
 */
import { S } from '../core/state';
import { mac } from '../core/mac';
import { Ask, AskSure, MOODS, Odds, Setup, tidy, Turn, wrong, yes } from './talk';
import { ask, askSure, partner } from './model';

export interface Moment {
  /** The page before the simulation. */ before: string;
  /** Everything said so far. No `who`: narration. */ log: { who?: string | null; mood?: string; text: string }[];
  /** Who the player is talking to, if anybody. */ who: string | null;
  prompt: string;
  opts: { text: string; said: boolean }[];
  /** Things people type here that aren't one of the answers, and that the script has a reply to: a few ways to say each. */ replies?: string[][];
}

/** Switched on, and the model is awake. */
export const listening = () => mac.partner && !!S.set.listen && partner.state === 'ready';

const said = (m: Moment, you: string) =>
  m.log.slice(-7).map(l => (l.who ? `${l.who === 'You' ? you : l.who}${l.mood && l.mood !== 'neutral' ? ` (${l.mood})` : ''}: "${l.text}"` : `[${l.text}]`)).join('\n');

const UNDERSTAND = `This is one moment in a story game about real conversations. The player typed an answer in their own words. The story can go on with one of the listed answers, but only if that's what the player meant.

Give the number of the listed answer that makes the same point as the player: the same decision, the same attitude toward the other person, and for a question, asking about the same thing. The words can be completely different, and it can be shorter or longer. If the player says two things, go by the one that matters most. The test: would the player say "yes, that's what I meant"?
Give 0 if none of them passes that test: they only share the topic, the player asks about something else, says no where the answer says yes, makes a joke, insults somebody, or types nonsense.`;

const AS = (who: string, before: string) => `You are ${who}, in the middle of a real conversation, face to face.${before ? `

WHAT'S GOING ON (written for the person you're talking to, so "you" is them): ${before}` : ''}

How you talk:
- Out loud, like a regular American today, the way you've been talking so far. One or two short sentences, twenty words at most.
- Answer exactly what they JUST said, even if it's not what you were hoping for. A question gets an answer. If you'd need a fact that isn't written here, stay vague, or say you don't know.
- A joke gets a reaction to the joke. Something mean hurts, or makes you mad. If it makes no sense, say so. If they only do something, react to what they did.
- Stay on your side of it. One sentence doesn't change how you feel about all this. Don't agree to anything big, and don't settle anything.
- Never make up a name, a number, a place, a plan or something that happened.
- Only you talk. Don't repeat their words back to them, don't speak for them, and don't describe what anybody does.
- Never talk like a therapist or a book. Don't say "I hear you", "I appreciate", "I understand", "valid", "that means a lot", "fair enough".

Answer as JSON. "heard": what they just told you or asked you, in a few words. "feel": what that does to you, in a few words. "line": what you say out loud. "mood": how you look while you say it. If they're nice, it shows. Don't be annoyed without a reason.`;

const obj = (props: Record<string, object>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
const talk = (system: string, user: string) => [{ role: 'system', content: system }, { role: 'user', content: user }];

export const understand = (m: Moment, typed: string) => ({
  messages: talk(UNDERSTAND,
    `${m.before ? `The story so far ("you" is the player): ${m.before}\n\n` : ''}What just happened:\n${said(m, 'THE PLAYER')}\n\nThe question for the player: ${m.prompt}\n\nThe listed answers:\n${m.opts.map((o, i) => `${i + 1}. ${o.said ? `"${o.text}"` : `(does this) ${o.text}`}`).concat((m.replies || []).map((L, i) => `${m.opts.length + i + 1}. something like ${L.slice(0, 3).map(x => `"${x}"`).join(' or ')}`)).join('\n')}\n\nThe player typed: ${typed}`),
  schema: obj({ n: { type: 'integer', minimum: 0, maximum: m.opts.length + (m.replies?.length || 0) } }),
});
/** The last few lines as a real back and forth, so the model knows which side it's on. */
export function answerBack(m: Moment & { who: string }, typed: string) {
  const turns: { role: string; content: string }[] = [{ role: 'system', content: AS(m.who, m.before) }];
  const add = (role: string, content: string) => {
    const last = turns[turns.length - 1];
    if (role === 'user' && last.role === 'user') last.content += '\n' + content;
    else turns.push({ role, content });
  };
  add('user', '(You two are talking.)');
  for (const l of m.log.slice(-8)) {
    if (l.who === m.who) add('assistant', JSON.stringify({ heard: '', feel: '', line: l.text, mood: l.mood && (MOODS as readonly string[]).includes(l.mood) ? l.mood : 'neutral' }));
    else add('user', l.who === 'You' ? l.text : l.who ? `(${l.who} says: "${l.text}")` : `(${l.text})`);
  }
  add('user', `${typed}\n\n(That was them, to you. What they still haven't answered: ${m.prompt})`);
  return {
    messages: turns,
    schema: obj({ heard: { type: 'string', maxLength: 90 }, feel: { type: 'string', maxLength: 80 }, line: { type: 'string', maxLength: 150 }, mood: { type: 'string', enum: MOODS } }),
  };
}

/** A second look at what they say back: yes or no. */
const check = (question: string) => ({ messages: [{ role: 'user', content: question }], schema: obj({ ok: { type: 'string', enum: ['yes', 'no'] } }) });
const fits = (m: Moment & { who: string }, typed: string, line: string) =>
  check(`${m.before ? `The story ("you" is the player): ${m.before}\n\n` : ''}What just happened:\n${said(m, 'THE PLAYER')}\n\nTHE PLAYER: ${typed}\n${m.who}: "${line}"\n\nIs that last line something ${m.who} would really say back to exactly that? Say no if it sounds like the player's own line, mixes up who's who or who did what, doesn't answer what was said, or makes up a new fact.`);
/** How sure the model was about its number. */
export function sureOf(odds: Odds, n: number): number {
  const at = odds.find(t => /^\s*\d$/.test(t.token)), p = at?.top_logprobs?.find(t => t.token.trim() === String(n));
  return p ? Math.exp(p.logprob) : 0;
}

/**
 * What the player meant. `n`: one of the answers, from 1, and how sure that is. `reply`: nothing fits, and this is what the other person says back.
 * `near`: hard to tell, so the game asks, with the likeliest ones first. Null when the model is too slow or broken.
 */
export interface Heard {
  n: number;
  sure: number;
  reply?: { line: string; mood: string };
  /** Which of the replies in the script fits, from 0. */ told?: number;
  near?: number[];
}
/** Below this, nobody can tell which one they meant. */
const SURE = 0.75;
/** What the second look has to say, at least. */
const YES = 0.5;

export async function listen(
  m: Moment,
  typed: string,
  how: { ask: Ask; askSure: AskSure } = { ask, askSure },
  patience = 12000,
): Promise<Heard | null> {
  const look = async (q: { messages: { role: string; content: string }[]; schema: object }) => yes(await how.askSure(q.messages, q.schema, { tokens: 30, heat: 0 }));
  const think = async (): Promise<Heard | null> => {
    const q = understand(m, typed), a = await how.askSure(q.messages, q.schema, { tokens: 30, heat: 0 });
    const n = Number(JSON.parse(a.text).n) || 0, sure = sureOf(a.odds, n);
    const near = m.opts.map((_, i) => i + 1).sort((x, y) => sureOf(a.odds, y) - sureOf(a.odds, x)).slice(0, 3);
    const picked = n > 0 && n <= m.opts.length, told = n - m.opts.length - 1;
    if (told >= 0 && told < (m.replies?.length || 0) && sure >= SURE) return { n: 0, sure, told };
    // Somebody who asks a question wants an answer to it, even if one of the lines in the story is close
    if (picked && sure >= SURE && !(m.who && asks(typed) && !asks(m.opts[n - 1].text))) return { n, sure };
    if (picked && sure < SURE) return { n: 0, sure, near };
    if (m.who) {
      const reply = await speak(m as Moment & { who: string }, typed, how.ask, async (line, you) => (await look(fits(you, typed, line))) >= YES);
      if (reply) return { n: 0, sure, reply };
    }
    return picked ? { n, sure } : { n: 0, sure, near };
  };
  try {
    return await Promise.race([think(), new Promise<null>(r => setTimeout(() => r(null), patience))]);
  } catch {
    return null;
  }
}

/** Is it a question? People leave out the question mark. */
const asks = (t: string) =>
  /\?/.test(t) || /^(?:(?:so|ok|okay|wait|but|um|hey|well)[, ]+)*(?:who|what|when|where|why|how|which|did|do|does|are|is|was|were|can|could|would|will|have|has)\b/i.test(t.trim());

type Facing = Moment & { who: string };
/** Their answer, or nothing when it doesn't come out right three times in a row. */
async function speak(m: Facing, typed: string, ask: Ask, good: (line: string, m: Facing) => Promise<boolean>) {
  const b = answerBack(m, typed), last = b.messages[b.messages.length - 1];
  const talk: Turn[] = [...m.log.filter(l => l.who === m.who).slice(-5).map(l => ({ from: 'them' as const, text: l.text })), { from: 'you' as const, text: typed }];
  let note = '';
  for (let k = 0; k < 3; k++) {
    const messages = note ? [...b.messages.slice(0, -1), { role: 'user', content: `${last.content}\n(${note})` }] : b.messages;
    const j = JSON.parse(await ask(messages, b.schema, { tokens: 130, heat: 0.5 + k * 0.2 })), line = tidy(String(j.line || ''));
    const why = wrong(line, talk, { name: m.who } as Setup) || (same(line, typed) ? 'You just repeated what they said. Answer it.' : null);
    if (!why && (await good(line, m))) return { line, mood: String(j.mood || 'neutral') };
    note = why || `Not "${line}". That doesn't answer what they said, or it's not your side of it. You're ${m.who}, and THEY just said or did that to you.`;
  }
  return undefined;
}
const plainWords = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
/** Nearly every word of it is the player's own. */
function same(line: string, typed: string) {
  const a = plainWords(line), b = new Set(plainWords(typed));
  return a.length > 1 && a.filter(w => b.has(w)).length / a.length > 0.8;
}
