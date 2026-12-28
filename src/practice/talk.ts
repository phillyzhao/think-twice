/** "Practice your own": what the language model is told, and what the game does with its answers.
 *  No screens in here, so scripts/practice.mjs can play whole conversations with exactly the same rules. */

import { costOf, hello, missed, opener, plan, secretNote, whyBad, whyGood } from './coach';

export type Pron = 'she' | 'he' | 'they';
export interface Setup {
  name: string; /** Who they are to the player: "my boss", "my mom". */ who: string; pron: Pron; age: string;
  /** What's going on, in the player's words. */ what: string; /** What the player wants out of it. */ want: string;
  /** How this person gets when it's uncomfortable. */ ways: string[]; mood: 'good' | 'normal' | 'bad'; place: string;
}
/** The other person in their own words: "I" is them and "you" is the player. The player can fix all of it except `secret`, which they only find out by asking, or at the end. */
export interface Sheet {
  /** How they'd tell it. */ view: string; /** What both of them know. */ known: string; /** What they don't know yet, or don't see. */ blind: string; wants: string; sore: string; soft: string; secret: string;
  /** Two things they say all the time. */ habits: string;
  /** The one sentence the player came to say, in the player's words. They can change it. */ point: string;
}
export interface Turn { from: 'you' | 'them'; text: string; mood?: string; /** What the line before did to them, from -2 to 2. */ trust?: number; /** How they took it. */ heard?: Heard }
/** What kind of line the player's was, and what it does to how open the other person is. */
export const HEARD = { 'small talk': 0, honest: 0.6, question: 0.7, sorry: 1, 'owned up': 1.1, offer: 1, kind: 0.8, 'calm no': 0.2, joke: 0.1, vague: -0.3, excuse: -0.5, pushy: -0.5, lecture: -0.8, blame: -1.1, threat: -1.6, insult: -2 } as const;
export type Heard = keyof typeof HEARD;
export interface Review { happened: string; good: string; goodWhy: string; bad: string; badWhy: string; /** How to say it better. */ tip?: string; /** Until 4.0 the model wrote a line here. */ instead?: string; side: string; first: string; when: string; then: string; /** `when` with the name in it, for the journal. */ named?: string }
/** How likely the model found each token at one place in its answer. */
export type Odds = { token: string; top_logprobs?: { token: string; logprob: number }[] }[];
/** The same as `Ask`, and it also says how sure the model was about every token. */
export type AskSure = (messages: { role: string; content: string }[], schema: object, how: { tokens: number; heat: number }) => Promise<{ text: string; odds: Odds }>;
/** The chance that the answer is a yes, when the model could only say yes or no. */
export const yes = (a: { text: string; odds: Odds }) => {
  const at = a.odds.filter(t => /^\W*(yes|no)\W*$/i.test(t.token)).pop(), p = at?.top_logprobs?.filter(t => /^\W*yes\W*$/i.test(t.token)).reduce((n, t) => n + Math.exp(t.logprob), 0);
  return p ?? (/"yes"/.test(a.text) ? 1 : 0);
};
/** Asks the model for JSON that fits `schema`. Rejects when the model can't answer. */
export type Ask = (messages: { role: string; content: string }[], schema: object, how: { tokens: number; heat: number }) => Promise<string>;

export const MOODS = ['neutral', 'warm', 'happy', 'amused', 'relieved', 'calm', 'thoughtful', 'curious', 'confused', 'surprised', 'nervous', 'embarrassed', 'ashamed', 'sad', 'hurt', 'crying', 'tired', 'annoyed', 'angry', 'furious', 'cold', 'suspicious', 'sarcastic', 'pleading'] as const;
export const WAYS = ['goes quiet', 'gets loud', 'makes jokes', 'cries', 'changes the subject', 'turns it around on me', 'says it\u2019s fine when it isn\u2019t', 'gets formal', 'agrees and then doesn\u2019t do it', 'is nice about it but won\u2019t budge', 'walks away'];

const PRON = { she: ['she', 'her', 'her'], he: ['he', 'him', 'his'], they: ['they', 'them', 'their'] } as const;
const text = (max: number, min = 1) => ({ type: 'string', minLength: min, maxLength: max });
const obj = (props: Record<string, object>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });

/** Every place the player can pick: its name, the set, and the time of day. 'phone' is a hologram in the living room. */
export const PLACES: Record<string, [name: string, set: string, time: string]> = {
  kitchen: ['In the kitchen', 'kitchen', 'evening'], living: ['In the living room', 'livingroom', 'evening'], bedroom: ['In the bedroom', 'bedroom', 'night'], kidroom: ['In a kid\u2019s room', 'kidroom', 'evening'], porch: ['On the porch', 'porch', 'golden'], yard: ['In the backyard', 'backyard', 'day'], car: ['In the car', 'car', 'day'], street: ['Outside', 'street', 'day'],
  office: ['In an office', 'bossoffice', 'day'], desk: ['At work', 'office', 'day'], meeting: ['In a meeting room', 'meeting', 'day'], breakroom: ['In the break room', 'breakroom', 'day'], cafe: ['In a coffee shop', 'cafe', 'day'], restaurant: ['In a restaurant', 'restaurant', 'evening'], bar: ['In a bar', 'bar', 'night'], park: ['In the park', 'park', 'day'], hallway: ['In a hallway', 'hallway', 'day'], hospital: ['In a hospital', 'hospital', 'day'], school: ['At school', 'classroom', 'day'], phone: ['On the phone', 'livingroom', 'evening'],
};
const where = (s: Setup) => (/phone/i.test(s.place) ? 'on the phone' : 'face to face, ' + (PLACES[s.place]?.[0] || s.place).replace(/^(?:In|On|At|Outside)/, w => w.toLowerCase()).replace(/\u2019/g, '\''));
const DAY = { good: 'a good day. Rested, and on the player\'s side to begin with.', normal: 'a normal day.', bad: 'a bad day. Tired, short, and already annoyed about something else.' };
/** The way the player told it. */
const theirs = (s: Setup) => `IN THE PLAYER'S WORDS ("I" and "my" is the player):
- Who it is: ${s.name}, ${s.who}${s.age ? ', ' + s.age : ''} (${PRON[s.pron].slice(0, 2).join('/')})
- What's going on: ${s.what}
- What I want out of it: ${s.want || 'I\'m not sure yet.'}`;

// ---------- before it starts ----------
/** Things people say all the time. Everybody gets two. The model would give all of them "you know what I mean?" */
const SAYS = {
  any: ['Look.', 'I mean...', 'Honestly?', 'You know what?', 'Come on.', 'Seriously?', 'It\'s fine.', 'That\'s not the point.', 'Here\'s the thing.', 'Oh my God.', 'I don\'t know.', 'Give me a break.', 'It is what it is.'],
  older: ['For crying out loud.', 'I\'ll tell you what.', 'Oh, please.', 'Suit yourself.', 'Don\'t get me started.', 'Well,', 'That\'s just how it is.', 'God forbid.', 'Good grief.', 'Let me tell you something.'],
  younger: ['Dude.', 'That\'s crazy.', 'For real?', 'No, yeah,', 'I can\'t.', 'It\'s whatever.', 'Bro,', 'Not gonna lie,', 'Wait, what?', 'I\'m good.'],
  work: ['My hands are tied.', 'Let me think about it.', 'That\'s above my pay grade.', 'We\'ll see.', 'Let\'s take this offline.'],
};
const some = <T>(L: readonly T[], n: number) => L.map(x => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
const years = (s: Setup) => parseInt(s.age, 10) || (/old|elder|grand|retired/i.test(s.age + ' ' + s.who) ? 70 : /teen|kid|child/i.test(s.age) ? 15 : 40);
const phrases = (s: Setup) => some([...SAYS.any, ...(years(s) >= 55 ? [...SAYS.older, ...SAYS.older] : years(s) < 33 ? [...SAYS.younger, ...SAYS.younger] : []), ...(/boss|manager|work|landlord|client|customer|colleague|teacher|principal/i.test(s.who) ? SAYS.work : [])], 4).filter((x, i, L) => L.indexOf(x) === i).slice(0, 2);

interface Made { who: string; blind: string; view: string; known: string; wants: string; sore: string; soft: string; secret: string }
/** Two made-up ones, all the way through. Without them it forgets which side it's on. */
const SIDES: { player: string; side: Made }[] = [
  { player: 'Rob, my brother, 32 (he/him). He borrowed my car and brought it back with an empty tank, again. He never asks. What I want: He asks first, and he fills it up.', side: { who: 'I\'m Rob, your brother, and this is about me borrowing your car.', blind: 'I don\'t know that you were late for work because of me.', view: 'I needed it for an hour, and you were at work anyway. I was going to fill it up, and then I ran late. We\'ve always shared stuff, so I didn\'t think I had to ask.', known: 'I borrowed your car on Tuesday and brought it back empty. It wasn\'t the first time.', wants: 'I want to keep borrowing it now and then without it turning into a whole thing.', sore: 'When you act like I stole it.', soft: 'When you tell me it made you late, because I\'d never do that to you on purpose.', secret: 'My own car\'s been dead for two weeks, and I can\'t pay for the repair right now.' } },
  { player: 'Nina, my neighbor, 44 (she/her). Her son plays the drums until midnight. We have a newborn, and nobody sleeps. What I want: No drums after nine.', side: { who: 'I\'m Nina, your neighbor, and this is about my son and his drums.', blind: 'I don\'t know that your baby wakes up from it every night.', view: 'My son finally found something he loves, and he\'s a different kid since he started. I hear it, too, but I figured the walls were thicker than that. Nobody ever said a word to me.', known: 'My son plays most evenings, sometimes until midnight. You have a newborn.', wants: 'I want him to keep playing, because it\'s the first thing that\'s been good for him in a year.', sore: 'When you talk about my son like he\'s a noise problem.', soft: 'When you ask me for one thing, like a time, and don\'t make him the bad guy.', secret: 'The guy downstairs yelled at him last month, and he didn\'t touch the drums for a week.' } },
];
const listed = (m: Made) => (Object.keys(m) as (keyof Made)[]).map(k => `- ${k}: ${m[k]}`).join('\n');
const SHEET = (s: Setup) => obj({ who: { type: 'string', pattern: `^I'm ${s.name.replace(/[^\w ]/g, '.')}, [^"]{12,200}[.]$` }, blind: { type: 'string', pattern: '^I (?:don\'t know|don\'t realize|have no idea) (?:that|how|why|you) [^"]{8,220}[.]$' }, view: text(480, 50), known: text(300, 12), wants: text(260, 10), sore: { type: 'string', pattern: '^When [^"]{8,200}[.]$' }, soft: { type: 'string', pattern: '^(?:When|If) [^"]{8,220}[.]$' }, secret: text(300, 20) });
const SHEET_ASK = (s: Setup) => { const she = PRON[s.pron][0], N = s.name; return `Somebody is about to have a hard conversation in real life and wants to practice it first. You'll be the other person. Before that, tell the story from the other person's side. In your version, "I" is the other person and "you" is the player.

${SIDES.map(x => `THE PLAYER: ${x.player}\nTHE OTHER SIDE:\n${listed(x.side)}`).join('\n\n')}

Now this one.
THE PLAYER: ${N}, ${s.who}${s.age ? ', ' + s.age : ''} (${PRON[s.pron].slice(0, 2).join('/')}). ${s.what} What I want: ${s.want || 'I\'m not sure yet.'}
When it gets uncomfortable, ${N}: ${s.ways.join(', ') || 'nobody knows yet'}. Today ${she} ${s.pron === 'they' ? 'are' : 'is'} having ${DAY[s.mood]} They'll talk ${where(s)}.

Keep the facts the way they are: who did what, whose it is, names, numbers, days. ${N} is on ${N}'s side, with ${PRON[s.pron][2]} own good reasons. ${N} isn't a villain and isn't a pushover, and wants something else than the player does. Plain, everyday words.
- who: "I'm ${N}, ...", who we are to each other, and what of mine this is about.
- blind: what I don't know yet. If something happened between us or we talked about it, I know it. What I don't know is what the player found out, saw, did or decided and hasn't told me. If I know all of that, then what I'm not seeing. It starts with "I don't know" or "I don't realize".
- view: what I did and why it made sense to me. Two or three sentences. Nothing that I have no idea about.
- known: the facts I know, too, with the numbers and days from the player's story. Nothing that I have no idea about. No opinions.
- wants: what I want for myself here.
- sore: what makes me defensive about this.
- soft: what would really get through to me.
- secret: what I'm scared of, embarrassed about or tired of in this, and haven't told you. It explains why I act like this about it. Small and human. Not a tragedy, a crime or an illness, and not about somebody new.`; };

/** Whoever or whatever is theirs in the player's story has to be "my" in their own. */
const THEIRS = /\b(his|her|their) (?:new |own |little |old |ex-?)?(girlfriend|boyfriend|wife|husband|partner|son|daughter|kids?|child|baby|mom|dad|mother|father|parents|brother|sister|friends?|dog|cat|car|house|party|wedding)\b/gi;
/** Fine in a report, and nobody says it about their own life. */
const REPORT = /\b(?:prioriti\w+|financial\w*|frequen\w+|perspective|relationship|celebration|validat\w*|appreciat\w*|boundar\w+|navigat\w*|presence|attend\w*|tardiness|logistics|unilateral\w*|undermin\w*|coordinat\w*|implement\w*|momentum|well-being|arrangement|sustain\w*)\b/i;
/** The first thing that's wrong with it: which part, and what to tell the model. */
function off(s: Setup, j: Made): [keyof Made, string] | null {
  const N = s.name, parts = ['view', 'known', 'blind', 'wants', 'sore', 'soft', 'secret'] as const, [she, her, their] = PRON[s.pron], find = (f: (x: string) => boolean) => parts.find(k => f(j[k]));
  for (const m of s.what.matchAll(THEIRS)) if (m[1].toLowerCase() === their && !new RegExp(`\\bmy (?:\\w+ )?${m[2]}`, 'i').test(j.who + j.view + j.wants + j.secret)) return ['view', `The player says "${m[0]}". You're ${N}, so that's YOUR ${m[2]}: "my ${m[2]}". You're on your own side, and on the side of your people.`];
  if (alike(j.wants, s.want) > 0.55) return ['wants', `That's what the player wants. ${N} wants something else, for ${her === 'them' ? 'themselves' : her === 'him' ? 'himself' : 'herself'}.`];
  for (const k of ['who', 'view', 'known', 'wants', 'secret'] as const) if (shared(j.blind, j[k]) > (k === 'known' ? 1 : 2)) return [k, `You have no idea about this yet: "${j.blind}" So leave that out completely.`];
  if (shared(j.known, s.want) > 2) return ['known', `You don't know yet what the player wants from you: "${s.want}" Leave that out.`];
  let k = find(x => new RegExp(`\\b${N}(?:'s)? (?:is|was|has|had|wants|thinks|feels|knows|did|does|said|says)\\b|\\bthe player\\b|\\bPlayer\\b`).test(x)); if (k) return [k, `${N} tells it. "I" is ${N}, and "you" is the player.`];
  k = find(x => SIDES.some(e => Object.values(e.side).some(y => alike(x, y) > 0.7 && y.length > 14))); if (k) return [k, 'That\'s from another story. This one is about something else.'];
  k = find(x => /[[\]{}<>]/.test(x)); if (k) return [k, 'There\'s a blank in it. You don\'t know that name, so say it without one, like "the dog".'];
  k = find(x => unfinished(x) || GARBLED.test(x) || !/[.!?]['")]*$/.test(x)); if (k) return [k, 'That isn\'t a whole sentence.'];
  k = find(x => BOOKISH.test(x) || REPORT.test(x)); return k ? [k, `Nobody says "${(j[k].match(BOOKISH) || j[k].match(REPORT))![0]}" about their own life. Use everyday words.`] : null;
}

/** Words from a report, not from a conversation. */
const BOOKISH = /\b(?:acknowledg\w*|clarif\w*|address(?:es|ed|ing)? (?:the|this|your|that)|regarding|incident|resolution|discuss\w*|compensation|commit(?:ted|ting|ment)? to|contribut\w*|(?:the|living|current) (?:guest|situation|matter|individual)|ensur\w*|maintain\w*|express\w*|accountab\w*|sustainable|going forward|ongoing|frustrat\w+ (?:with|by|about)|concern(?:s|ed)? (?:about|regarding|with))\b/i;
/** Warming up instead of saying it. */
const WARMUP = /\b(?:can|could) (?:we|i) (?:just )?(?:talk|chat|speak|have|get|grab)\b|\b(?:got|have) (?:a|like a|a few|a couple(?: of)?|five|ten) (?:quick )?(?:sec|second|minute|min|moment)|\b(?:need|want|wanted|have) to (?:talk|speak|chat|bring up|ask you something|tell you something)\b|\b(?:hop(?:e|ed|ing)|like|love) (?:that )?(?:we|to) (?:(?:could|can) )?(?:talk|chat)\b/i;
/** They say it to the other person, so that person is "you". Unless the story has somebody else in it who's also a she or a he. */
const OTHERS = { she: /\b(?:daughter|sister|mom|mother|wife|girlfriend|aunt|niece|grandma|woman|girl|lady)\b/i, he: /\b(?:son|brother|dad|father|husband|boyfriend|uncle|nephew|grandpa|man|guy|boy)\b/i, they: /./ };
const aside = (s: Setup, x: string) => s.pron !== 'they' && !OTHERS[s.pron].test(s.what + ' ' + s.want) && new RegExp(`\\b(?:${s.pron}|${PRON[s.pron][1]})\\b`, 'i').test(x.replace(/"[^"]*"/g, ''));

/** What's going on, what they want, and the one sentence that says it. */
const POINTS: [string, string, string][] = [
  ['My brother borrowed my car and brought it back with an empty tank, again.', 'He fills it up before he brings it back', 'You brought my car back empty again, and I was late for work. Fill it up next time.'],
  ['I quit my job on Monday. My wife doesn\'t know.', 'She hears it from me', 'I quit my job on Monday, and I wanted you to hear it from me.'],
  ['My boss wants the report by Friday and I won\'t make it.', 'Two more days', 'The report won\'t be done by Friday. I need until Tuesday.'],
  ['My cousin forgot my graduation. She never said anything about it.', 'I want her to know that it hurt, and why she forgot', 'You missed my graduation, and that hurt. What happened?'],
  ['My friend invited me to her show. I can\'t go, and I keep dodging her texts.', 'I tell her no without hurting her', 'I can\'t come to your show, and I should\'ve told you sooner.'],
];
/** If the player only got to say one sentence, this would be it. */
export async function pointOf(s: Setup, ask: Ask): Promise<string> {
  const q = [{ role: 'user', content: `Somebody is going to have a hard conversation. If they only got to say one sentence out loud, which one would it be? The thing itself: what happened, and what they want from the other person. The other person is "you". Plain words, the way people really talk.\n\n${POINTS.map(([a, b, x]) => `What's going on: ${a}\nWhat I want out of it: ${b}\nThe sentence: ${x}`).join('\n\n')}\n\nNow this one. They say it to ${s.name}, ${s.who}.\nWhat's going on: ${s.what}\nWhat I want out of it: ${s.want || 'I\'m not sure yet.'}` }]; let best = '', m = q;
  for (let n = 0; n < 4; n++) {
    const x = tidy((await json<{ sentence: string }>(ask, m, obj({ sentence: text(230, 12) }), { tokens: 100, heat: 0.3 + n * 0.2 })).sentence), stiff = (x.match(BOOKISH) || x.match(STIFF))?.[0];
    const story = big(`${s.what} ${s.want} ${s.who} ${s.name}`), extra = big(x).filter(w => !story.some(v => v.startsWith(w.slice(0, 5)) || w.startsWith(v.slice(0, 5))));
    /** "His girlfriend" is "your girlfriend" when they talk to him. */ const whose = [...s.what.matchAll(THEIRS)].find(m => m[1].toLowerCase() === PRON[s.pron][2] && !new RegExp(`\\byour (?:\\w+ )?${m[2]}|\\b(?:she|he|her|him|they|them)\\b`, 'i').test(x));
    const why = [
      /[[\]{}<>]/.test(x) && 'There\'s a blank in it. Say it without the name.',
      (GARBLED.test(x) || unfinished(x)) && 'It isn\'t a whole sentence.',
      n < 3 && extra.length > 3 && `Nobody said anything about "${extra[0]}" or "${extra[1]}". Only what's in their story.`,
      n < 2 && /^(?:\w+, )?(?:you (?:need|have) to|you must|stop|i need you to|i want you to)\b/i.test(x) && 'Start with what happened. The ask comes after that.',
      n < 3 && whose && `It's about ${s.name}'s ${whose[2]}, so say "your ${whose[2]}".`,
      POINTS.some(p => alike(p[2], x) > 0.7) && 'That\'s from another talk.',
      WARMUP.test(x) && 'That only says they want to talk. Say the thing itself.',
      (aside(s, x) || new RegExp(`\\b(?:tell|ask|want|need|with) ${s.name}\\b`).test(x)) && `They're saying it TO ${s.name}, so it's "you".`,
      x.length > 165 && 'That\'s too long. One sentence, two at most.',
      n < 1 && shared(x, s.want) < Math.min(2, big(s.want).length) && `It has to say what they want out of it, too: "${s.want}"`,
      stiff && `Nobody says "${stiff}". Use an easier word.`,
    ].find(Boolean);
    if (!why) return x; if (!best || !stiff) best = x; m = [...q, { role: 'assistant', content: JSON.stringify({ sentence: x }) }, { role: 'user', content: why + ' Write it again.' }];
  }
  return best;
}

/** `soon` gets the player's one sentence first, so there's something to read while the rest takes its time. */
export async function getReady(s: Setup, ask: Ask, soon?: (point: string) => void): Promise<Sheet> {
  const point = await pointOf(s, ask); soon?.(point);
  const q = [{ role: 'user', content: SHEET_ASK(s) }], shape = SHEET(s), j = await json<Made>(ask, q, shape, { tokens: 620, heat: 0.6 }), tried = new Map<string, number>(); for (const k of Object.keys(j) as (keyof Made)[]) j[k] = tidy(j[k]);
  // One part at a time. After two tries it stays the way it is: the player sees all of it and can fix it
  for (let n = 0; n < 6; n++) {
    const x = off(s, j); if (!x) break; const [k, why] = x, times = (tried.get(k) || 0) + 1; tried.set(k, times);
    if (times > 2) break;
    const fixed = await json<Partial<Made>>(ask, [...q, { role: 'assistant', content: JSON.stringify(j) }, { role: 'user', content: `Only "${k}" isn't right yet. You wrote: "${j[k]}" ${why} Write just that part again.` }], obj({ [k]: (shape as any).properties[k] }), { tokens: 190, heat: 0.6 + times * 0.15 }); if (fixed[k]) j[k] = tidy(fixed[k]);
  }
  for (const k of ['view', 'known', 'blind', 'wants', 'sore', 'soft', 'secret'] as const) { const L = j[k].match(/[^.?!]+[.?!]+['")]*\s*/g) || [], whole = L.filter(x => !GARBLED.test(x) && !/[[\]{}<>]/.test(x)); if (whole.length && whole.length < L.length) j[k] = whole.join('').trim(); }
  return { view: `${j.who} ${j.view}`, known: j.known, blind: j.blind, wants: j.wants, sore: j.sore, soft: j.soft, secret: j.secret, habits: phrases(s).map(x => `"${x}"`).join(' and '), point };
}

/** The first thing they say. They don't know yet what it's about. */
export const openingFor = (s: Setup) => hello(s, years(s), Math.floor(Math.random() * 60));

// ---------- the talk ----------
/** How open they are, from 0 (done with you) to 10. It moves with what the player says, and it decides how much they give. */
export const startAt = (s: Setup) => ({ good: 5, normal: 4, bad: 2.5 })[s.mood];
const step = (open: number) => (open < 2 ? 'You\'re close to walking away. Short. You don\'t agree to anything.' : open < 4 ? 'You\'re guarded. You push back on what they just said. You don\'t agree to anything yet.' : open < 6 ? 'You\'re listening, but you\'re not convinced. Say what bothers you about it, or ask for something specific.' : open < 8 ? 'You\'re coming around. You can admit one thing. You don\'t say yes yet: say what\'s still missing for you, or ask for something back.' : 'You trust them on this now. You can agree to something real, in your own way.');

/** People type "im", "dont" and "shouldve". */
const APOS: Record<string, string> = Object.fromEntries('i\'m i\'ve i\'ll don\'t won\'t can\'t didn\'t doesn\'t isn\'t wasn\'t aren\'t weren\'t haven\'t hasn\'t couldn\'t wouldn\'t shouldn\'t ain\'t you\'re you\'ve you\'ll that\'s what\'s let\'s they\'re he\'s she\'s there\'s should\'ve could\'ve would\'ve how\'s where\'s who\'s'.split(' ').map(w => [w.replace('\'', ''), w]));
const spell = (t: string) => t.toLowerCase().replace(/\u2019/g, '\'').replace(/[a-z]+/g, (w, at, all) => (all[at - 1] === '\'' || all[at + w.length] === '\'' || w === 'ill' || w === 'hell' ? w : APOS[w] || w)).replace(/\bur\b/g, 'your').replace(/\bu\b/g, 'you').trim();

/** The ones that are easy to tell from the words alone. The model decides the rest. */
export function plain(t: string): Heard | null {
  const s = spell(t), has = (r: RegExp) => r.test(s);
  if (has(/\b(?:bitch|asshole|dumbass|moron|psycho|piece of shit|screw you|go to hell|fuck (?:you|off)|hate you)\b|(?<!\bi |\bi'll |\bi will |\bme |\bto )\bshut up\b/) || has(/\byou(?:'re| are)? (?:\w+ ){0,3}(?:idiot|stupid|pathetic|loser|selfish|lazy|crazy|liar|worthless|disgusting|useless)\b/) && !has(/\byou(?:'re| are) not\b|\bif you\b/)) return 'insult';
  if (has(/\bor (?:i'm (?:calling|leaving|gone|done|telling|out)|i'll|i will|you'll|you're|else)\b|\b(?:then|or) you (?:won't|can't|will never) see\b|\b(?:sue|lawyer|report you|call the (?:cops|police)|you'll regret|last chance|i'm warning you)\b/)) return 'threat';
  if (has(/\b(?:can|could|should) (?:we|i) (?:just )?(?:talk|chat|ask you something|tell you something|get (?:a|ten|five|a few|a couple))\b|\b(?:got|have) (?:a|like a|one) (?:sec|second|minute|min|moment)\b/) && s.length < 80) return 'small talk';
  if (has(/\bsorry\b[^.?!]*\b(?:but i\b|but you\b|but it\b|if (?:you (?:feel|felt|got|took|think)|i (?:hurt|offended|upset))|that you feel|you feel that way)/)) return 'excuse';
  if (has(/\bi (?:really |just |honestly )*(?:can't|cannot|won't) (?:come|go|make it|do it|be there|lend|afford|this time)\b|\bi'm not (?:coming|going to make it)\b|\bi wish i could\b/)) return 'calm no';
  if (has(/\bsorry (?:you|to hear|about your|for your|things|that happened|it's been)\b/)) return has(/\?/) && has(/\b(?:could|can|would) (?:you|we|she|he|they)\b/) ? 'offer' : 'kind';
  if (has(/\byou (?:always|never)\b|\bwhy (?:would|do|did|are|can't|won't|don't) you (?:always|never|even|just)\b|\b(?:your|ur) fault\b|\bbecause of you\b|\bhow (?:could|dare) you\b|\byou (?:didn't|don't) even\b|\bguess (?:my|i wasn't|i'm not|it got)\b|\bmust be nice\b|\bif you say so\b|\bthanks for (?:nothing|telling me|letting me know)\b|\b(?:did|do) it again\b.*\byou\b|\bagain,? (?:didn't|did|aren't) you\b|\bwhat(?:'s| is) wrong with you\b|\byou (?:ruined|lied|only care|made me)\b|\byou (?:did|do|'re doing) (?:it|this|that|both) (?:again|anyway)\b|\byou (?:don't|didn't|never) (?:actually |really |even )?(?:care|listen|give a|think about (?:me|us|anybody))\b|\byou(?:'re| are) (?:just )?(?:being|acting)\b/)) return 'blame';
  if (has(/\bmy (?:fault|bad)\b|\bi (?:messed|screwed|fucked) (?:it |this )?up\b|\b(?:on|that's) me\b|\bi was wrong\b|\bi should(?:'ve| have)\b|\bi shouldn't have\b|\bi lied\b/)) return 'owned up';
  if (has(/\bsorry\b|\bi apologi[sz]e\b/)) return 'sorry';
  if (has(/^(?:ok(?:ay)? |so |well |and |but )*(?:what if|how about|could we|can we|maybe we|we could|let's|would it help|would you be (?:ok|okay|up)|do you want (?:me|to))\b|\bwhat if (?:we|i|you|they|he|she)\b|\bi (?:can|could|'ll|will) (?:do|take|pay|cover|work|come|help|bring|give|stay|split|handle)\b|\bmeet (?:you )?(?:halfway|in the middle)\b/)) return 'offer';
  if (has(/^(?:ok(?:ay)? |so |well |and |but |wait |hey )*(?:what|how|when|where|who|which|is|are|did|do|does|was|were|can you tell|has|have)\b[^.!]*\?\s*$/) && !has(/^(?:hey |hi )*(?:how are you|how's it going|what's up|you ok|how was)/)) return 'question';
  if (has(/^(?:ok(?:ay)? |so |well |but |no |please |can you |could you |will you )*(?:just (?:do|say|tell|answer|fix|stop|give|listen|go|call|pay|admit|let|send)|stop) ?(?:\w+)?|^(?:like )?(?:i said|i told you|i already (?:said|told you))\b|\bhow many times\b/)) return 'pushy';
  if (has(/\b(?:thank you (?:for|so much)|thanks (?:for|so much)|take your time|no (?:rush|pressure)|when(?:ever)? you're ready|i'm here|i'm not mad|that (?:sucks|sounds (?:hard|rough|awful))|i get it|(?:that|it|yeah|ok|okay)[, ]+makes sense|i love (?:you|that|when)|means a lot|i'm glad|proud of you|you've been (?:great|so))\b/)) return 'kind';
  if (has(/^(?:hey|hi|hello|yo|morning|good (?:morning|evening))?[ ,!.]*(?:\w+[ ,!.]*)?(?:how are you|how's it going|what's up|how was your \w+|what are you (?:up to|doing)|what(?:'s|s)? cooking)?[?!. ]*$/) && s.length < 60) return 'small talk';
  if (has(/\byou (?:should|need to|have to|gotta|ought to|better)\b/)) return 'lecture';
  if (has(/\bi (?:need|want|'d like|would like|feel|felt|was hoping|was (?:scared|hurt|worried|embarrassed))\b|\b(?:it|that) (?:hurt|scared|worries|bothers|bothered)\b/)) return 'honest';
  return null;
}
/** What has to be in a line before it counts as something cold. The small model hears an attack in every unpleasant fact, and then it's unfair to the player. */
const PROOF: Partial<Record<Heard, RegExp>> = {
  blame: /\byou (?:always|never|just|only|keep|don't even|didn't even|can't even|couldn't even|lied|ruined|stole)\b|\bwrong with you\b|\bthanks to you\b|\bare you (?:serious|kidding|for real)\b|\bunbelievable\b|\byou're (?:so|being|acting|just|the one who)\b/,
  pushy: /!|^(?:no|nope)[,. ]|\bor not\b|\byes or no\b|\bi don't care\b|\bi'm not (?:leaving|asking|done)\b|\bright now\b|\bjust (?:do|say|tell|answer|fix|stop)\b/,
  lecture: /\byou (?:need to|have to|should|shouldn't|ought to|gotta|can't just|better)\b|\bwhen i was your age\b|\bdo you (?:know|realize|understand) how\b|\byou know (?:this|better)\b/,
  excuse: /\bbut\b|\bnot my fault\b|\bi (?:didn't mean|was just|was only|had to)\b|\bit's not like\b/,
  threat: /\bif\b.{3,70}\b(?:i'm|i'll|i will|we'll)\b|\breport(?:ing)?\b|\blawyer\b|\bcourt\b|\bpolice\b/, insult: /$^/,
  kind: /\b(?:thank|love|glad|proud|good|great|nice|trust|miss|care|careful|know you|get it|not mad|take your time|you're (?:a|not|really|so|doing)|listening|for you|here for|means|sweet|friend|worried about you|not alone|don't have to|if you'll)\b/,
  'owned up': /\bi (?:did|didn't|hid|lied|forgot|broke|lost|messed|screwed|should|shouldn't|was (?:wrong|late|mean|unfair))\b|\b(?:on me|my (?:fault|bad))\b|\bashamed\b/,
};
/** The kind of line it was: what the words say for sure, and only then what the model thinks. */
export function kindOf(line: string, model: Heard): Heard {
  const sure = plain(line); if (sure) return sure; const s = spell(line), asks = /\?/.test(s), n = s.split(/\s+/).length, normal: Heard = /\b(?:what if|how about|could we|can we|maybe we|we could|would you|could you|can you|will you)\b/.test(s) && asks ? 'offer' : asks ? 'question' : 'honest';
  const proof = PROOF[model]; if (proof && !proof.test(s)) return normal;
  return (model === 'small talk' && n > 9) || (model === 'vague' && n > 6 && /\d|\bbecause\b|\b(?:hurt|scared|worried|need|want)\b/.test(s)) ? normal : model in HEARD ? model : normal;
}
const KINDS = (you = 'you') => `small talk: nothing real yet. honest: says what's going on, what they want or how they feel, without attacking. question: really wants to know. sorry: a real sorry. owned up: admits they did something wrong. offer: a solution or a compromise. kind: thanks, praise, caring. calm no: says no without a fight. joke. vague: hints or stalls. excuse: talks their way out of something they did. pushy: demands, or says the same thing again without answering. lecture: tells ${you} how to be. blame: accuses ${you}, like "you always" or "this is your fault". threat: or else. insult: a mean name or a put-down.`;

const LINE = (moods: readonly string[]) => obj({ got: text(140, 4), heard: { enum: Object.keys(HEARD) }, sore: { type: 'boolean' }, soft: { type: 'boolean' }, thinking: text(140, 4), line: text(240, 2), mood: { enum: moods } });
/** Which faces make sense right now. Only somebody who cries when it's hard cries, and nobody beams at you while they're on guard. */
function moods(s: Setup, open: number) {
  const does = (r: RegExp) => s.ways.some(w => r.test(w));
  return MOODS.filter(m => (m === 'crying' || m === 'pleading' ? does(/cries/) : m === 'furious' ? does(/loud/) && open < 3 : m === 'angry' ? open < 5 : m === 'cold' ? open < 4 : ['happy', 'relieved', 'warm'].includes(m) ? open > 4.4 : m === 'amused' ? open > 3 || does(/joke/) : m === 'calm' ? open > 3 : true));
}
/** What they do when it gets uncomfortable, from where they stand. */
const DOES: Record<string, string> = { 'goes quiet': 'go quiet and answer with a word or two', 'gets loud': 'get loud', 'makes jokes': 'make a joke out of it', cries: 'tear up', 'changes the subject': 'change the subject', 'turns it around on me': 'turn it around and bring up something THEY did', 'says it\u2019s fine when it isn\u2019t': 'say it\'s fine when it isn\'t', 'gets formal': 'get stiff and formal', 'agrees and then doesn\u2019t do it': 'say yes to get it over with, without a day or a plan', 'is nice about it but won\u2019t budge': 'stay nice and don\'t budge', 'walks away': 'try to end it and get out of there' };
const RULES = (s: Setup, c: Sheet) => { const N = s.name; return `You are ${N}${s.age ? ', ' + s.age : ''}, in a real conversation, ${where(s)}. You're ${s.who.replace(/\bmy\b/gi, 'their').replace(/\bme\b/gi, 'them')} ("they" is the person you're talking to). They're practicing this here before they have it for real, so it only helps if you react the way ${N} really would.

THIS IS YOU, in your own words ("I" is you, ${N}. "You" is the person you're talking to):
${c.view}
What both of us know already: ${c.known} (None of that is news to you, so don't act surprised.)
What I want: ${c.wants}
What sets me off: ${c.sore}
What gets through to me: ${c.soft}
What I don't know yet: ${c.blind} (You only find that out when they tell you. Don't bring it up before that, and be surprised when they do.)
What I haven't told you: ${c.secret} (Say it only if they ask about something that leads there, or once you trust them.)
Things I say, once in a while and not every time: ${c.habits}

WHEN IT GETS UNCOMFORTABLE, YOU: ${s.ways.map(w => DOES[w] || DOES[w.replace(/'/g, '\u2019')] || w).join('. Or you ') || 'get a little short'}.

How you talk:
- Out loud, like a regular American today. One or two short sentences. Contractions. You don't always finish a thought.
- Answer what they JUST said. If they asked you something, answer that first. If they offer something, say yes, no, or what's wrong with it. If they hint at something, ask what they mean. Use the details above, not vague ones.
- Be concrete when you defend yourself, the way people are: a day, a name, one small thing that happened. Keep it the same for the rest of the talk.
- You're on your own side. If they complain about you, or about somebody or something that's yours, you defend it, explain it or play it down. You never make their complaint for them. Being a little unfair is fine.
- Bad news or a big ask hits you first. You don't get over it in one line.
- Kind and clear words soften you a bit at a time. Blaming, lecturing, insults or a fake sorry make you push back, or go quiet.
- Never talk like a therapist, a boss in a training video or a book. Don't say "I hear you", "I appreciate", "I understand", "valid", "boundaries", "communicate", "process", "space", "that means a lot", "fair enough".
- Every line says something new. Never use the same words or the same excuse twice. Don't end every line with a question.
- Only you talk. Don't speak for them, and don't describe what anybody does.
- If they get sexual or cruel, you say that's not okay and you leave.

Answer as JSON.
"got": what they just told you, asked you or did to you, from where you stand, in a few words. "heard": what kind of line it was. Go by how they said it, not by whether you like the topic. ${KINDS()}
"sore": true only if that line hit what sets you off. "soft": true only if it's the kind of thing that gets through to you.
"thinking": what you think and don't say, in a few words. "line": what you say out loud. "mood": how you look while you say exactly that.`; };

const STIFF = /\b(?:i hear you|i (?:really )?appreciate|i understand (?:that|your|how)|valid|boundar(?:y|ies)|communicat\w*|validat\w*|that means a lot|moving forward|navigate|unpack|hold(?:ing)? space|safe space|as an ai|the player|language model|emotional\w*|what (?:support|that) looks like|i respect (?:that|your)|prioriti[sz]e|perspective|transparen\w+|reach out|circle back)\b/i;
/** "don're", "we'nt": the model slips like that once in a while. */
const GARBLED = /\b(?:do|did|does|is|was|are|were|wo|ca|have|has|had|would|could|should|ai)n'(?!t\b)\w*|\b\w+'(?!(?:s|t|re|ve|ll|d|m|em|all|cause|til|n|bout|clock|am)\b)[a-z]+|\b(\w{3,}) \1\b/i;
/** It stops in the middle: there was no room left for the rest, or the model lost the thread. */
const CUT = /\b(?:a|an|the|and|but|or|if|we|i|gotta|gonna|wanna|my|your|our|their|because|cause|than|into|new|another|some|very|more of|kind of)[.!?]?['"]*$|\/\w?\/?[.!?]?$/i;
export const unfinished = (t: string) => CUT.test(t.trim());

/** "Maybe" is only a maybe when they say something like it. The model hears one everywhere. */
const HEDGE = /\b(?:see (?:about|if|whether)|do my best|working on it|maybe|might|we'll see|i'll see|see what(?! we can do)|think about it|look into|let me (?:see|check|ask|think)|i(?:'ll|'d| can| could| will) try|talk again|not (?:official|sure|promising)|give me (?:a|some) (?:day|time|week)|couple of (?:days|weeks)|possibl[ey]|if (?:i|we) can)\b/i;

/** Somebody who talks like this just said yes. */
const PROMISE = /^(?:(?:okay|ok|yeah|yes|alright|fine),? )?deal\b|\b(?:i'll|i will|i can|we can|we'll|let's|we could (?:look|try|do|talk|sit|start)|(?:yeah|yes|okay|ok|sure|fine)[,.]? (?:i|we|that|fine|sure|deal)|that works|doable|i'm (?:okay|ok|fine|good) with|sounds (?:good|fine|great)|works for me|(?:mon|tues|wednes|thurs|fri|satur|sun)day(?:'s| is)? (?:fine|good|okay|works)|(?:mon|tues|wednes|thurs|fri|satur|sun)day works)\b/i;

/**
 * How it went. Asked for a summary, a small model makes up a happy ending. So it only answers small questions about one line at a time, and the game puts the
 * answer together from what was really said and from the advice in coach.ts. The two questions about a line were tried out on 160 lines: no made-up yes.
 */
export async function review(s: Setup, c: Sheet, talk: Turn[], how: { ask: Ask; askSure: AskSure }, left = false, /** Gets `happened` as soon as it's known. */ soon?: (happened: string) => void): Promise<Review> {
  const { ask, askSure } = how, N = s.name, NAME = N.toUpperCase(), she = PRON[s.pron][0], at = (i: number) => talk[i]?.text || '', long = (i: number) => at(i).split(/\s+/).length;
  const point = c.point || s.want || s.what, mine = talk.flatMap((t, i) => (t.from === 'you' ? [i] : [])), all = mine.map(at);
  const yesNo = async (q: string, first: string) => yes(await askSure([{ role: 'user', content: q }], obj({ [first]: text(110, 3), a: { enum: ['yes', 'no'] } }), { tokens: 70, heat: 0 }));

  // 1. Did they say what they came to say? Everything they said, taken together, or one line that clearly says it (tried out on 24 talks, all of them right)
  const asks = (i: number) => `Somebody came to tell ${N}: "${point}"\nWhat they said just now: "${at(i)}"\n\nFirst "says": what that line says, in a few words. Then "a": is it the same thing they came to say, or the biggest part of it? "yes" or "no". Saying hello, asking for a minute, hinting, or only naming the topic is a "no".`;
  let told = -1, exactly = false;
  if (await yesNo(`Somebody practiced a hard conversation with ${N}. What they came to say: "${point}"\n\nEverything they said:\n${all.map(x => `- "${x}"`).join('\n')}\n\nFirst "told": what they told ${N}, in a few words. Then "a": does ${N} know now what they came for, or the biggest part of it, even if the words are different? "yes" or "no". A hint or only the topic is a "no".`, 'told') >= 0.88) {
    const same = (i: number) => shared(at(i), point), most = Math.max(...mine.map(same)), L = mine.filter(i => same(i) >= Math.max(1, most * 0.6)).slice(0, 4); told = L[0] ?? mine[0]; exactly = same(told) > 1;
    if (L.length > 1) { let top = 0; for (const i of L) { const p = await yesNo(asks(i), 'says'); if (p > top + 0.05) { top = p; told = i; } if (p > 0.6) break; } exactly = top >= 0.3; }
  } else for (const i of mine) { const same = shared(at(i), point); if (long(i) > 3 && await yesNo(asks(i), 'says') >= (same > 1 ? 0.3 : 0.5)) { told = i; exactly = true; break; } }

  // 2. How did it end? A yes needs the words for it, and only the last things they said count
  const back = talk.flatMap((t, i) => (t.from === 'them' && told >= 0 && i > Math.min(told, talk.length - 4) ? [i] : [])), real = back.filter(i => talk[i].heard !== 'small talk' && long(i) > 2), replies = (real.length ? real : back).slice(-3), end = replies[replies.length - 1] ?? talk.length - 1, q = (i: number) => `"${at(i)}"`, gone = left ? ` Then ${she} walked away.` : '';
  /** The part of a line that promises something. */ const promise = (i: number) => (at(i).replace(/,? but /g, '. ').match(/[^.?!]+[.?!]*/g) || []).map(x => cap(x.trim() || '?')).filter(x => PROMISE.test(x) && !HEDGE.test(x) && !/\?$|\b(?:can't|won't|not|don't)\b/i.test(x))[0];
  /** All of it, unless a "but" comes after the yes. */ const pledge = (i: number) => (/\b(?:but|can't|won't|don't|not)\b/i.test(at(i)) ? promise(i) : at(i));
  const agreed = replies.filter(promise).sort((a, b) => shared(at(a), `${point} ${s.want}`) - shared(at(b), `${point} ${s.want}`) || a - b).pop(), unsure = HEDGE.test(at(end)), no = !unsure && agreed !== end && told >= 0 && (await json<{ a: string }>(ask, [{ role: 'user', content: `What the player wants from ${N}: ${point}\n\nPLAYER: "${at(end - 1)}"\n${NAME}: "${at(end)}"\n\nFirst "does": what ${N} does in that last line, in a few words. Then "a": "says no" if ${N} refuses, denies it, or pushes back. "asks" if it's only a question. "other" if it's none of that.` }], obj({ does: text(90, 3), a: { enum: ['other', 'asks', 'says no'] } }), { tokens: 60, heat: 0 })).a === 'says no';
  const happened = told < 0 ? `You never quite said what you came to say: "${point}"${left ? ` And ${she} walked away.` : ''}`
    : agreed !== undefined && no ? `You said it. ${cap(N)} said yes to something: "${pledge(agreed)}" And then ${she} said: ${q(end)}${gone}`
    : agreed !== undefined ? `You said it, and ${N} said yes to something: "${pledge(agreed)}" Is that what you came for, or only a piece of it?${gone}`
    : unsure ? `You said it. ${cap(N)} didn't say yes, but it isn't a no either: ${q(end)}${gone}`
    : no ? `You said it, and ${N} didn't go along with it. ${cap(she)} said: ${q(end)}${gone}`
    : `You said it. The last thing ${she} said was: ${q(end)}${gone}`;
  soon?.(happened);

  // 3. Two of the player's lines. The numbers from the talk pick them, and the words themselves
  /** They apologized for it themselves, a line or two later. */ const tookBack = (i: number) => mine.filter(j => j > i && j <= i + 4).some(j => /\b(?:came in (?:hot|too hard)|low one|that was (?:mean|harsh|unfair|too much)|i(?:'m| am|m) (?:lecturing|yelling)|lecture thing|sorry (?:i|for|about) (?:snapp|yell|that|came)|didn'?t mean it like)/i.test(at(j)) && took(i) < 1);
  const took = (i: number) => talk[i + 1]?.trust || 0, kind = (i: number): Heard => kindOf(at(i), talk[i + 1]?.heard || 'vague'), cost = (i: number): number => costOf(at(i), all) || (tookBack(i) ? 1.2 : 0), thin = (i: number) => (long(i) < 4 ? 0.7 : 0) + (kind(i) === 'small talk' ? 0.6 : 0), asked = (i: number) => i > 1 && /\?/.test(at(i - 1));
  const worth = (i: number) => took(i) + (i === told && exactly ? 1 : 0) - thin(i) - cost(i), good = mine.slice().sort((a, b) => worth(b) - worth(a))[0];
  const chance = (i: number) => (told < 0 && asked(i) && took(i) > -1 && !['question', 'offer', 'kind'].includes(kind(i)) ? 0.9 : 0), pain = (i: number) => took(i) - chance(i) - cost(i), rest = mine.filter(i => i !== good && !(i === told && exactly && !cost(i) && took(i) >= 0)), bad = (rest.length ? rest : mine).slice().sort((a, b) => pain(a) - pain(b))[0];
  const skipped = told < 0 && chance(bad) > 0 && !cost(bad), fine = !skipped && !cost(bad) && (pain(bad) > 0.2 || ['honest', 'question', 'offer', 'kind', 'sorry', 'owned up', 'calm no'].includes(kind(bad)) || (kind(bad) === 'small talk' && !cost(bad) && mine.indexOf(bad) < 2)), n = talk.length, spot = mine.indexOf(good), better = whyBad(s, at(bad), kind(bad), all, n);
  /** Did what they kept to themselves come out after all? Only when a part of it came in the same words: the model thinks it did every time. */
  const out = () => { const them = talk.filter(t => t.from === 'them').map(t => t.text); return c.secret.split(/[,;.]| and | because /).map(big).some(p => them.some(x => { const L = p.filter(w => big(x).some(v => v.startsWith(w) || w.startsWith(v))); return L.length / p.length >= 0.5 && (L.length > 1 || L.some(w => w.length > 8)); })); };
  return {
    happened, good: at(good), goodWhy: whyGood(s, at(good), kind(good), mine.slice(Math.max(0, spot - 2), spot).map(kind), good !== told || !exactly ? '' : spot < 2 ? 'early' : spot > 3 ? 'late' : 'there', n),
    ...(fine ? { bad: '', badWhy: '' } : { bad: at(bad), badWhy: skipped ? missed(s, asked(bad)) : tookBack(bad) && !costOf(at(bad), all) ? 'You took this one back yourself a moment later. You noticed, and that\'s the hard part.' : better.why, tip: skipped ? '' : tookBack(bad) && !costOf(at(bad), all) ? 'Next time, start with the line that came after it.' : better.tip }),
    side: secretNote(s, out(), mine.some(i => /\?/.test(at(i))), n), first: opener(s, point, point.length), ...plan(s, talk, left, n),
  };
}
/** How many of the bigger words are in both. "Chip" and "chipping" are the same one, and so are "nine" and "9". */
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const big = (t: string) => [...new Set(t.toLowerCase().replace(/\b(?:10|\d)\b/g, d => NUMBERS[+d]).replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(w => (w.length > 3 || NUMBERS.includes(w)) && !/^(?:that|this|with|have|just|your|you're|what|when|they|them|from|about|really|been|like|know|want|need|some|more|there|were|will|would|could|should|because|going|don't|can't|i've|it's|make|made|making|sure|something|thing|things|stuff|trying|time|feel|feeling|think|thought|right|good|didn't|wasn't|isn't|i'm|we're|they're|that's|actually|little|bit|lately|sometimes|maybe|also|only|even|much|very|into|over|then|than|here|when|where|said|tell|told|does|doing|done|being|always|never|again|still)$/.test(w)))];
const shared = (a: string, b: string) => { const y = big(b); return big(a).filter(w => y.some(v => v.startsWith(w) || w.startsWith(v))).length; };

// ---------- small things ----------
/** What llama-server wants to be asked. */
export const request = (messages: { role: string; content: string }[], schema: object, how: { tokens: number; heat: number }) => ({ messages, max_tokens: how.tokens, temperature: how.heat, top_p: 0.95, min_p: 0.08, cache_prompt: true, chat_template_kwargs: { enable_thinking: false }, response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } } });
async function json<T>(ask: Ask, m: { role: string; content: string }[], schema: object, how: { tokens: number; heat: number }): Promise<T> {
  let last: unknown = null;
  for (let n = 0; n < 3; n++) { try { const t = await ask(m, schema, { ...how, heat: how.heat + n * 0.1 }); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { last = e; } }
  throw last;
}
/** Straight quotes, no long dashes, no stray quotes around it, no name in front. */
export const tidy = (t: unknown) => String(t ?? '').replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, '\'').replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/^\s*"([^"]*)"\s*$/, '$1').replace(/\s+/g, ' ').trim();
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
/** Three sentences at most, and it never stops in the middle of one. */
function short(t: string) { const s = t.match(/[^.?!]+[.?!]+["']?|[^.?!]+$/g) || [t]; let out = s.slice(0, 3).join('').trim(); if (!/[.?!"']$/.test(out) && out.length > 190) out = out.replace(/[^.?!]*$/, '').trim() || out + '...'; return out; }
const words = (t: string) => t.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
const alike = (a: string, b: string) => { const x = new Set(words(a)), y = new Set(words(b)); if (!x.size || !y.size) return 0; let n = 0; for (const w of x) if (y.has(w)) n++; return n / Math.min(x.size, y.size); };

/** Small words that don't make a phrase. */
const SMALL = /^(?:that|this|with|have|just|your|you're|what|what's|when|they|them|from|about|really|been|like|know|want|need|some|more|there|were|will|would|could|should|because|going|don't|can't|didn't|i've|i'm|it's|that's|think|thought|mean|okay|yeah|well|then|than|here|look|sure|right|good|something|things?|make|made|feel|feels)$/;
/** A pet phrase: three words in a row they've said before, or one bigger word for the third time that the player didn't just use. */
export function loops(line: string, before: string[], you: string): boolean {
  const split = (x: string) => x.toLowerCase().replace(/\u2019/g, '\'').replace(/[^a-z' -]/g, ' ').split(/\s+/).filter(Boolean), threes = (x: string) => { const w = split(x); return w.slice(2).map((_, i) => w.slice(i, i + 3)).filter(g => g.some(y => y.length > 3 && !SMALL.test(y))).map(g => g.join(' ')); };
  const had = new Set(before.flatMap(threes)), count = (w: string) => before.filter(b => split(b).includes(w)).length, yours = new Set(split(you));
  return threes(line).some(g => had.has(g)) || split(line).some(w => w.length > 3 && !SMALL.test(w) && !yours.has(w) && count(w) > 1);
}

/** Reading from their own page, or starting every line the same way. */
function recites(line: string, c: Sheet, talk: Turn[]): string | null {
  const page = [c.view, c.known, c.blind, c.wants, c.sore, c.soft, c.secret].flatMap(x => x.match(/[^.?!]+/g) || []), mine = talk.filter(t => t.from === 'them').map(t => t.text), begins = (x: string) => x.toLowerCase().replace(/[^a-z' ]/g, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
  const lower = (x: string) => x.toLowerCase().replace(/\u2019/g, '\''), theirsNow = talk.filter(t => t.from === 'you').map(t => lower(t.text)).join(' '), own = lower([c.view, c.known, c.wants, c.secret].join(' '));
  for (const m of lower(line).matchAll(/\bmy (\w{3,})/g)) if (new RegExp(`\\bmy (?:\\w+ )?${m[1]}\\b`).test(theirsNow) && !new RegExp(`\\bmy (?:\\w+ )?${m[1]}\\b`).test(own)) return `It's "your ${m[1]}", not "my ${m[1]}".`;
  if (line.split(/\s+/).length > 6 && page.some(x => big(x).length > 3 && big(x).filter(w => big(line).includes(w)).length / Math.min(big(x).length, big(line).length || 1) > 0.65)) return 'Shorter, and in other words. The way it comes out in the moment.';
  if (mine.slice(-2).some(x => begins(x) === begins(line)) || (c.habits.match(/"([^"]+)"/g) || []).map(x => x.replace(/"/g, '')).some(h => line.startsWith(h.replace(/[.?]$/, '')) && mine.some(x => x.includes(h.replace(/[.?]$/, ''))))) return 'Start it differently.';
  return null;
}

/** What to do better on the next try, or null when the line is fine. The model sometimes takes a note for something the player said ("What typo?"), so every note has to be harmless if it does. */
export function wrong(line: string, talk: Turn[], s: Setup): string | null {
  if (line.length < 2) return 'Say something out loud.';
  if (STIFF.test(line)) return `Plain, everyday words. Not "${line.match(STIFF)![0]}".`;
  if (GARBLED.test(line)) return 'Short, simple words.';
  if (/^\s*(?:player|you|me)\s*:/i.test(line) || /[*_[\]{}]/.test(line)) return 'Only what you say out loud. No names in front, no actions.';
  const mine = talk.filter(t => t.from === 'them');
  if (mine.some(t => alike(t.text, line) > (words(line).length < 4 ? 0.99 : 0.74)) || loops(line, mine.map(t => t.text), talk[talk.length - 1]?.from === 'you' ? talk[talk.length - 1].text : '')) return 'Say something you haven\'t said yet, in other words.';
  const them = talk[talk.length - 1]; if (them?.from === 'you' && words(line).length > 4 && alike(them.text, line) > 0.85) return 'Use your own words, and answer them.';
  if (new RegExp(`^${s.name}\\b\\s*[:,]`, 'i').test(line)) return 'Don\'t say your own name.';
  return null;
}

export interface Said { mood: string; heard: Heard; trust: number; line: string; open: number; leaves: boolean }
export async function answer(s: Setup, c: Sheet, talk: Turn[], open: number, ask: Ask): Promise<Said> {
  const m: { role: string; content: string }[] = [{ role: 'system', content: RULES(s, c) }, { role: 'user', content: /phone/i.test(s.place) ? '(They call you, and you pick up.)' : '(They walk up to you.)' }];
  for (const t of talk) m.push(t.from === 'you' ? { role: 'user', content: t.text } : { role: 'assistant', content: JSON.stringify({ got: '', heard: t.heard || 'small talk', sore: false, soft: false, thinking: '', line: t.text, mood: t.mood || 'neutral' }) });
  const you = talk[talk.length - 1]?.text || '', last = m[m.length - 1], sure = plain(you), about = big(`${c.point} ${s.what}`), raised = talk.some(t => t.from === 'you' && shared(t.text, about.join(' ')) > 0);
  const news = ['owned up', 'calm no', 'blame', 'threat', 'insult', 'lecture'].includes(sure || '') || (raised && !talk.slice(0, -1).some(t => t.from === 'you' && shared(t.text, about.join(' ')) > 0)), way = s.ways.length ? s.ways[talk.length % s.ways.length] : '', does = DOES[way] || DOES[way.replace(/'/g, '\u2019')] || '';
  /** Small models follow what they read last. */ const now = [news && raised ? `That hits you. Show it first${does && open < 7 ? `: this is when you ${does}` : ''}.` : '', sure ? `That was: ${sure}.` : '', !raised ? 'You have no idea yet what this is about. Don\'t guess and don\'t bring anything up. Small talk, or ask what\'s up.' : sure === 'offer' ? 'They want something exact from you. Say yes, no, or what\'s missing, before anything else.' : /\?/.test(you) ? 'They asked you something. Answer that first.' : '', step(open)].filter(Boolean).join(' ');
  if (last.role === 'user') last.content += `\n\n(${now})`;
  const cold = ['blame', 'threat', 'insult', 'lecture', 'pushy'].includes(sure || ''), /** Nobody smiles at an insult, and nobody's annoyed by "hi". */ faces = moods(s, open).filter(x => (cold ? !['warm', 'happy', 'amused', 'relieved', 'calm', 'curious', 'thoughtful'].includes(x) : !raised && s.mood !== 'bad' ? ['neutral', 'warm', 'happy', 'amused', 'calm', 'curious', 'tired', 'confused'].includes(x) : open <= 5.5 || !['annoyed', 'suspicious', 'sarcastic', 'cold', 'angry'].includes(x))); let best: Omit<Said, 'open' | 'leaves'> | null = null;
  for (let n = 0, note = ''; n < 3; n++) {
    const j = await json<{ heard: Heard; sore: boolean; soft: boolean; mood: string; line: string }>(ask, note ? [...m.slice(0, -1), { role: 'user', content: last.content + `\n(${note})` }] : m, LINE(faces), { tokens: 230, heat: 0.6 + n * 0.15 });
    j.heard = kindOf(you, j.heard); const kind = HEARD[j.heard] ?? 0, before = talk.filter(t => t.from === 'them').pop()?.heard;
    /* the same kind of thing twice in a row works half as well, and only some kinds really get through */ const again = kind > 0 && before === j.heard ? 0.45 : 1, trust = kind * again + (j.soft && kind >= 0.7 ? 0.5 : 0) - (j.sore && kind < 0.3 ? 0.5 : 0);
    best = { mood: faces.includes(j.mood as typeof MOODS[number]) ? j.mood : 'neutral', heard: j.heard in HEARD ? j.heard : 'small talk', trust: Math.max(-2, Math.min(2, trust)), line: short(tidy(j.line)) };
    const why = wrong(best.line, talk, s) || recites(best.line, c, talk); if (!why) break; note = why;
  }
  /* on a bad day the bad things count more */ const next = Math.max(0, Math.min(10, open + best!.trust * (best!.trust < 0 ? (s.mood === 'bad' ? 1.3 : 1) : s.mood === 'good' ? 1 : 0.8)));
  return { ...best!, open: next, leaves: next <= 0.3 };
}

// ---------- when the player is stuck ----------
const IDEAS = obj({ straight: text(200), question: text(200), other: text(200) });
/** Three things they could say next, in their own style. */
export async function ideas(s: Setup, c: Sheet, talk: Turn[], ask: Ask): Promise<string[]> {
  const mine = talk.filter(t => t.from === 'you').map(t => t.text), q = `Somebody is practicing a hard conversation with ${s.name} and doesn't know what to say next.

${theirs(s)}

What gets through to ${s.name}, in ${PRON[s.pron][2]} own words: ${c.soft}

So far:
${talk.slice(-8).map(t => `${t.from === 'you' ? 'PLAYER' : s.name.toUpperCase()}: ${t.text}`).join('\n')}

Give the player three different things to say to ${s.name} now. Each one is one or two short sentences, the way a normal person talks out loud today, and it answers the last thing ${s.name} said.${mine.length ? ` The player talks like this: ${mine.slice(-3).map(t => '"' + t + '"').join(' ')}` : ''}
- straight: says the real thing, clearly, with a fact in it, and without blaming.
- question: asks ${s.name} something they'd really want to know.
- other: something neither of those does. Admit something, offer something, or take a break.
No "I understand", "I appreciate", "I feel like you", "communicate" or "perspective".`;
  for (let n = 0; ; n++) { const j = await json<Record<string, string>>(ask, [{ role: 'user', content: q }], IDEAS, { tokens: 240, heat: 0.8 + n * 0.1 }), L = [j.straight, j.question, j.other].map(tidy).filter(x => x && !STIFF.test(x) && !GARBLED.test(x) && !unfinished(x)); if (L.length > 1 || n > 1) return L; }
}

// ---------- afterwards ----------
