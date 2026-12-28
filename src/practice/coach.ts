/** What the game says about the player's lines after "Practice your own". All of it is written by hand, and it only says what can be seen in the talk. A model this
 *  small mixes up who said what when it has to give advice, and it likes to make up a happy ending. No screens in here. */
import type { Heard, Setup, Turn } from './talk';

/** The words for the other person, in every form a sentence needs. */
export const wordsFor = (s: Setup) => {
  const [she, her, their, self] = { she: ['she', 'her', 'her', 'herself'], he: ['he', 'him', 'his', 'himself'], they: ['they', 'them', 'their', 'themselves'] }[s.pron], many = s.pron === 'they';
  /** "she goes", "they go" */ const v = (one: string, more: string) => (many ? more : one);
  return { N: s.name, /** Who a plan starts with: "she", or the name in the journal. */ who: she, she, her, their, self, She: she[0].toUpperCase() + she.slice(1), v };
};
type W = ReturnType<typeof wordsFor>;
type Lines = (w: W) => string[];
const one = <T>(L: T[], n: number) => L[Math.abs(n) % L.length];
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const plainly = (t: string) => t.toLowerCase().replace(/[\u2018\u2019]/g, '\'');
const DAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday|tonight|tomorrow|weekend|january|february|march|april|june|july|august|september|october|november|december';
const EXACT = new RegExp(`\\b(?:${DAYS})\\b|\\b\\d+\\b|\\b(?:one|two|three|four|five|six|ten|every other) (?:\\w+ )?(?:days?|weeks?|months?|nights?|hours?|times?|minutes?)\\b`, 'i');

// ---------- the best line ----------
/** Why it worked, by how it came across. */
const GOOD: Record<Heard, Lines> = {
  honest: w => [`You said it straight, and you didn't make ${w.N} the bad guy. That's hard to argue with.`, `You told ${w.her} how it is for you. Nobody can tell you that's wrong.`],
  question: w => [`You asked, and it sounded like you wanted to know. That gave ${w.N} room to tell you ${w.their} side.`, 'You asked instead of guessing. It\'s hard to stay mad at somebody who\'s really asking.'],
  sorry: () => ['You said sorry and didn\'t put a "but" behind it.', 'A plain sorry. That takes the fight out of most people.'],
  'owned up': w => [`You took your part of it. After that, ${w.N} didn't have to prove it to you.`, `You said it before ${w.she} could throw it at you. That takes guts.`],
  offer: w => [`You put something on the table. Now there was something ${w.she} could say yes to.`, 'You didn\'t stop at what\'s wrong. You came with an idea.'],
  kind: w => ['That was warm, and it didn\'t cost you your point.', `You gave ${w.N} something good. It's a lot harder to stay on guard after that.`],
  'calm no': () => ['You said no, and nobody had to yell about it.', 'A no without ten excuses. That\'s harder than it looks.'],
  joke: () => ['That let some air out of the room. A small joke can do that, as long as the real thing still gets said.'],
  'small talk': () => ['A normal hello. That\'s fine, as long as you get to it soon.'],
  vague: w => [`This is the closest you got. ${w.N} could tell there was something.`],
  excuse: w => [`It wasn't smooth, but you stayed in it. ${w.N} can tell this matters to you.`],
  pushy: w => [`It wasn't smooth, but you didn't back off. ${w.N} can tell this matters to you.`],
  lecture: w => [`It wasn't smooth, but you didn't back off. ${w.N} can tell this matters to you.`],
  blame: w => [`It wasn't smooth, but you didn't back off. ${w.N} can tell this matters to you.`],
  threat: w => [`It came out hard, but ${w.N} knows where you stand now.`],
  insult: w => [`It came out way too hard, but ${w.N} knows where you stand now.`],
};
const COLD: Heard[] = ['blame', 'lecture', 'pushy', 'insult', 'threat', 'excuse'];
/** `before`: how the player's two lines before that came across. `told`: that's where they said it, and how far into the talk that was. */
export function whyGood(s: Setup, line: string, kind: Heard, before: Heard[], told: 'early' | 'late' | 'there' | '', n: number): string {
  const w = wordsFor(s), t = plainly(line), where = { early: `You got to it right away, so ${w.N} never had to wonder what this was about. `, late: 'This is where you said it. ', there: 'This is where you said it. ', '': '' }[told];
  const vague = ['vague', 'small talk', 'joke'].includes(kind), feels = /\b(?:hurt|hurts|scared|worried|tired|worn out|miss|stung|sad|ashamed|afraid|sick about|can't sleep|haven't slept|heart|lonely|matter less|left out)\b/.test(t), wants = /\b(?:i need|i want|i'd like|i just need|can you|will you|would you|please)\b|(?:^|[.!?,] )(?:just )?tell (?:him|her|them|me|\w+,)/.test(t);
  const why = told && vague ? '' : (kind === 'sorry' || kind === 'owned up') && before.some(b => COLD.includes(b)) ? 'You caught yourself and took it back. Most people can\'t do that in the middle of a fight.'
    : (kind === 'offer' || told) && EXACT.test(t) ? (kind === 'offer' ? 'You made it exact. A day or a number is a lot easier to say yes to than "more" or "less."' : `There's a fact in it, so there was nothing for ${w.her} to guess.`)
    : kind === 'question' && /\b(?:what|how|why)\b[^?]*\b(?:you|your|you're|for you)\b[^?]*\?/.test(t) && !/\b(?:can|could|will|would) you\b/.test(t) ? `You asked how it is for ${w.her}. That's where most people open up.`
    : kind === 'honest' ? (feels ? `You told ${w.her} how it is for you. Nobody can tell you that's wrong.` : wants ? `You said what you need. ${cap(w.N)} knew what a yes would look like.` : `You said it straight, and you didn't make ${w.N} the bad guy. That's hard to argue with.`)
    : one(GOOD[kind](w), n);
  return cap(where + why).trim();
}

// ---------- the one to work on ----------
interface Bad { why: Lines; /** How to do it better, with a line from somebody else's talk. */ tip: string }
const TIP = {
  blame: 'Say what happened and what it did to you, and leave out what kind of person that makes them. With a roommate, "You never help" starts a fight. "I did the dishes four nights in a row, and I\'m worn out" starts a talk.',
  vague: 'Say the thing, with a fact in it. At work, "It\'s been a lot lately" could be anything. "I closed the store six nights in a row" can\'t.',
};
const BAD: Record<Heard, Bad> = {
  vague: { why: w => [`${w.N} couldn't tell what you wanted from ${w.her} there. When people have to guess, they usually guess something worse.`, `That could've meant a lot of things, so ${w.N} got to pick one.`], tip: TIP.vague },
  'small talk': { why: () => ['There\'s nothing wrong with this line. It just didn\'t get you any closer.'], tip: 'One line of hello is plenty. After that, "I came over because..." does the job.' },
  excuse: { why: w => [`It might be true, but it sounded like an excuse. First, ${w.she} ${w.v('wants', 'want')} to know that you get it. The reasons can come later.`, `You explained yourself, and ${w.N} heard "it's not my fault."`], tip: 'Start with what it did to them. Somebody who forgot to pick up a friend could say, "You stood there in the rain for an hour because of me." The reasons can wait.' },
  pushy: { why: () => ['You pushed harder here. People who feel pushed push back.'], tip: 'Answer what they just said first, and then say yours once more, slower. Somebody with a deadline could say, "I know Friday\'s tight. So what can we cut?"' },
  lecture: { why: w => [`You told ${w.N} how to be. Even when you're right, that's where most people stop listening.`, 'That sounded a little like a teacher talking to a kid.'], tip: 'Ask, or say what it did to you. "You need to be more careful with money" sounds like a parent. "I got scared when I saw the card was maxed out. What happened?" doesn\'t.' },
  blame: { why: w => [`${w.N} probably heard an attack there. Then ${w.she} ${w.v('has', 'have')} to defend ${w.self}, and nobody listens while they do that.`], tip: TIP.blame },
  threat: { why: w => [`Now it's about who wins. ${w.N} might give in to that, but ${w.she} won't forget it.`, `"Or else" works once. After that, ${w.N} is only looking for a way around you.`], tip: 'Say what you need and why. "I start work at five. I need the music off by eleven." If you really are going to do something about it, say that once, calmly, as a fact.' },
  insult: { why: w => [`That one hurt, and it's the part ${w.N} is going to remember.`, 'After a line like that, nothing else you say gets through.'], tip: 'Say what happened instead. "You ate the lunch I packed for my shift, and I worked ten hours on nothing."' },
  joke: { why: w => [`It's hard to tell if you're serious when you joke about it. So ${w.N} didn't have to take it seriously.`], tip: 'Say it once without the joke. "That stung a little. I worked on that cake all day."' },
  honest: { why: () => ['There\'s nothing wrong with this one. If you want to make one line stronger, make it this one.'], tip: 'Put a fact in it: when, how often, how much.' },
  question: { why: () => ['It\'s a fair question. If you want to make one line stronger, make it this one.'], tip: 'Ask one thing at a time, and then wait for the answer.' },
  sorry: { why: w => [`It's a nice thing to say. It just didn't tell ${w.N} what you need.`], tip: 'After "I\'m sorry" comes what you\'re going to do. "I\'m sorry I missed it. I\'ll be there on the 14th."' },
  'owned up': { why: () => ['There\'s nothing wrong with this one. If you want to make one line stronger, make it this one.'], tip: 'Say what you\'re going to do about it, too.' },
  offer: { why: () => ['It\'s a good idea. It could be more exact.'], tip: 'Who does what, and by when? "I\'ll take the kids on Tuesdays" beats "I\'ll help more."' },
  kind: { why: w => [`It's a nice thing to say. It just didn't tell ${w.N} what you need.`], tip: 'You can be kind and still say it, both in the same breath. "I love having you over. I need the dog to stay home, though."' },
  'calm no': { why: () => ['There\'s nothing wrong with this one. If you want to make one line stronger, make it this one.'], tip: 'A no is fine without a reason. One reason is plenty.' },
};
const sorrys = (t: string) => (plainly(t).match(/\bsorry\b|\bapologi[sz]e\b/g) || []).length;
/** Things that are easy to see in the words themselves, the clearest one first. `cost`: how much it hurts, so it can be the line to work on even when they took it well. */
const SEEN: { is: (t: string, all: string[]) => boolean; cost: number; why: (w: W, all: string[], t: string) => string; tip: string }[] = [
  { is: t => /\b(?:must be nice|guess (?:my|i'm not|i wasn't|it got|you forgot|you were too)|good for you|if you say so|how nice for you|looked (?:really |so |like )*(?:fun|great|nice|like you (?:had|were))|(?:wasn't|not) sure i (?:made|was on) the (?:list|cut)|know exactly what i missed|thanks for (?:nothing|telling me|letting me know)|no thanks to you)\b/.test(t), cost: 1.4, why: w => `That was a dig. It feels good for a second, and ${w.N} hears that you're mad but has to guess why.`, tip: 'Say what\'s under it. "Must be nice" can be "I wish you\'d asked me, too."' },
  { is: t => /\b(?:same as when|just like (?:when|last time|you did)|like (?:that time|when you)|remember when you|you did the same)\b/.test(t), cost: 1.3, why: w => `You brought in something old. Now there are two fights, and ${w.N} gets to pick the easier one.`, tip: 'Keep the old one for another day. One at a time.' },
  { is: t => /\byou (?:always|never)\b/.test(t), cost: 1.3, why: w => `"Always" and "never" are easy to fight. ${w.N} only has to find one time when it wasn't true.`, tip: 'Pick the one time you mean. "On Tuesday I waited forty minutes."' },
  { is: (t, all) => sorrys(t) > 1 || (sorrys(t) === 1 && all.reduce((n, x) => n + sorrys(x), 0) > 3), cost: 1.1, why: (w, all) => `You said sorry ${all.reduce((n, x) => n + sorrys(x), 0)} times in this talk. After the first one, ${w.N} has to take care of you.`, tip: 'Say it once and mean it. Then say what you came for.' },
  { is: t => t.split(/\s+/).length > 48, cost: 0.8, why: w => `That was a lot at once. ${w.N} can pick the part that's easiest to answer.`, tip: 'One thing at a time. Then wait.' },
  { is: t => little(t).length > 1, cost: 0.6, why: (w, all, t) => `${little(t).slice(0, 3).map(x => `"${cap(x)}."`).join(' ')} Little words like that make it sound like it doesn't matter much.`, tip: 'Say it once without them.' },
];
const little = (t: string) => [...new Set(t.match(/\b(?:kinda|kind of|sort of|i guess|just wanted to|no big deal|never ?mind|if that'?s ok(?:ay)?|or whatever|a little bit)\b/g) || [])];
/** How much a line hurts by its words alone. */
export const costOf = (line: string, all: string[]) => SEEN.find(x => x.is(plainly(line), all))?.cost || 0;
/** Why the weakest line was weak, and how to do it better. */
export function whyBad(s: Setup, line: string, kind: Heard, all: string[], n: number): { why: string; tip: string } {
  const w = wordsFor(s), t = plainly(line), seen = kind === 'insult' || kind === 'threat' ? undefined : SEEN.find(x => x.is(t, all));
  return seen ? { why: cap(seen.why(w, all, t)), tip: seen.tip } : { why: cap(one(BAD[kind].why(w), n)), tip: BAD[kind].tip };
}
/** They never said it, and this was a chance to. */
export const missed = (s: Setup, asked: boolean) => { const w = wordsFor(s); return cap(asked ? `${w.N} asked you, and you went around it. That was the moment to say it.` : `${w.N} still couldn't tell what this was about. When people have to guess, they usually guess something worse.`); };

// ---------- what they kept to themselves ----------
/** `asked`: the player wanted to know how it is for them. */
export function secretNote(s: Setup, found: boolean, asked: boolean, n: number): string {
  const w = wordsFor(s);
  return found ? `${w.She} told you that one. People don't tell everybody.`
    : asked ? one([`Did you see that coming? "What's this like for you?" is a good way to get there, with a long wait after it.`, 'Things like that come out late, usually right after a silence. So leave one.', `Next time, you could ask, "Is there something else?" and then really wait.`], n)
    : `You didn't ask a single question this time. One would do: "What's this like for you?"`;
}
// ---------- the real one ----------
/** How to start: something that gets them over the edge, and then the thing itself. */
export function opener(s: Setup, point: string, n: number): string {
  const L = [`${s.name},`, `${s.name}, I've been putting this off.`, 'This isn\'t easy for me, so I\'ll just say it.'], start = one(L, n), thing = point.replace(new RegExp(`^${s.name.replace(/[^\w ]/g, '.')},? `, 'i'), '');
  return `${start} ${start.endsWith(',') && !/^I\b/.test(thing) ? thing[0].toLowerCase() + thing.slice(1) : cap(thing)}`;
}
type Step = [when: string, then: string];
/** What they said today, and what to do when it comes again. */
const TODAY: { is: RegExp; plan: (w: W) => Step }[] = [
  { is: /\bwhat's the big deal\b|\b(?:not|no|isn't|wasn't) (?:a |that |such a |some )?(?:big|huge) (?:deal|disaster)\b|\b(?:why|see why) (?:is |that's |it's )?(?:that's |this is )?such a big deal\b|\boverreact/, plan: w => [`${w.who} ${w.v('says', 'say')} it's not a big deal`, 'say, "It is to me. That\'s why I\'m telling you."'] },
  { is: /\b(?:i'll think about it|we'll see|i'll see|talk about (?:it|that|this) (?:later|more|some other)|let me (?:see|think|look|check)|(?:can|could) see about|not right now|some other time)\b/, plan: w => [`${w.who} ${w.v('puts', 'put')} it off`, 'ask, "Okay. When can I ask you again?" And I\'ll get a day.'] },
  { is: /\b(?:budget|frozen|can't promise|nothing i can do|hands are tied|not up to me|policy|can't just|out of my hands)\b/, plan: w => [`${w.who} ${w.v('says', 'say')} ${w.she} can't`, 'ask, "Okay. What can you do?"'] },
  { is: /\bwhat do you want (?:me to do|from me)\b|\bwhat (?:exactly |specifically )?(?:are you looking|do you want)\b/, plan: w => [`${w.who} ${w.v('asks', 'ask')} what I want`, 'have one thing ready, with a day on it. One, not three.'] },
  { is: /\byou (?:always|never|don't even|didn't even)\b|\bwhat about (?:you|the time you)\b|\byou're the one\b|\blying to me\b/, plan: w => [`${w.who} ${w.v('brings', 'bring')} up something I did`, 'say, "You might be right, and I want to hear about it. After this, okay?"'] },
  { is: /\bi don't know\b/, plan: w => [`${w.who} ${w.v('says', 'say')} "I don't know"`, 'say, "That\'s okay. What\'s your gut say?" And then I\'ll wait.'] },
];
/** What to do when they do the thing they always do. The keys are the ones the player picks from. */
const PLAN: [way: RegExp, plan: (w: W) => Step[]][] = [
  [/quiet/, w => [[`${w.who} ${w.v('goes', 'go')} quiet`, 'wait. Ten seconds feels long, and that\'s okay. Then I\'ll ask, "What are you thinking?"'], [`${w.who} ${w.v('goes', 'go')} quiet`, 'say, "You don\'t have to answer right now. I just wanted you to know."']]],
  [/loud/, w => [[`${w.who} ${w.v('gets', 'get')} loud`, 'get quieter, and say, "I want to keep talking. I can\'t do it while we\'re yelling."'], [`${w.who} ${w.v('gets', 'get')} loud`, 'say, "Let\'s take ten minutes. I\'m coming back to this, though."']]],
  [/joke/, w => [[`${w.who} ${w.v('makes', 'make')} a joke out of it`, 'laugh if it\'s funny, and then say, "Okay, but I mean it."']]],
  [/cries/, w => [[`${w.who} ${w.v('starts', 'start')} to cry`, 'stop talking and stay right there. I can be sorry that it hurts and still mean it.'], [`${w.who} ${w.v('starts', 'start')} to cry`, 'say, "Take your time. I\'m not going anywhere." And I won\'t take it back.']]],
  [/subject/, w => [[`${w.who} ${w.v('changes', 'change')} the subject`, 'say, "We can talk about that next. I need to finish this one first."']]],
  [/turns it around/, w => [[`${w.who} ${w.v('brings', 'bring')} up something I did`, 'say, "You might be right, and I want to hear about it. After this, okay?"']]],
  [/fine/, w => [[`${w.who} ${w.v('says', 'say')} it's fine and it doesn't sound fine`, 'say, "It doesn\'t sound fine. I\'d rather hear it now than in three weeks."']]],
  [/formal/, w => [[`${w.who} ${w.v('gets', 'get')} stiff and formal`, 'stay normal and ask, "You sound mad at me. Are you?"']]],
  [/agrees/, w => [[`${w.who} ${w.v('says', 'say')} yes a little too fast`, 'ask, "Great. When?" And I won\'t leave without a day.']]],
  [/budge/, w => [[`${w.who} ${w.v('stays', 'stay')} nice and nothing moves`, 'ask, "What would have to change for you to say yes?"']]],
  [/walks/, w => [[`${w.who} ${w.v('walks', 'walk')} away`, `let ${w.her} go, and say, "I want to finish this. Tonight or tomorrow, you pick."`]]],
  [/./, w => [[`${w.who} ${w.v('says', 'say')} no right away`, 'ask, "What\'s the hardest part about it for you?" And then I\'ll just listen.']]],
];
/** What really happened in this practice counts more than what the player ticked before it. */
export function plan(s: Setup, talk: Turn[], left: boolean, n: number): { when: string; then: string; named: string } {
  const them = talk.filter(t => t.from === 'them').slice(1), mood = (...m: string[]) => them.some(t => m.includes(t.mood || '')), short = them.slice(-4).filter(t => t.text.split(/\s+/).length < 5).length > 1;
  const did = [left && 'walks away', mood('crying') && 'cries', mood('furious') && 'gets loud', them.length > 3 && short && 'goes quiet'].find(Boolean) as string | undefined;
  const said = did ? undefined : them.slice(-4).reverse().map(t => TODAY.find(x => x.is.test(plainly(t.text)))).find(Boolean), way = did || one(s.ways.length ? s.ways : ['x'], n);
  const step = (w: W): Step => (said ? said.plan(w) : one(PLAN.find(([r]) => r.test(way))![1](w), n)), [when, then] = step(wordsFor(s));
  // In the journal it stands alone, so there it's "Karen gets loud"
  return { when: `If ${when}`, then: `I'll ${then}`, named: cap(step({ ...wordsFor(s), who: s.name, v: x => x })[0]) };
}

// ---------- before it starts ----------
/** What people say when you walk up, by room. Nobody knows yet what it's about. */
const HI: Record<string, string[]> = {
  kitchen: ['Hey. There\'s coffee, if you want some.', 'Hey. Did you eat yet?', 'Oh, hey. Careful, that pan\'s hot.'], living: ['Oh, hey. I didn\'t hear you come in.', 'Hey. You want to pick something to watch?', 'Hey. Sit down, you\'re making me nervous.'], bedroom: ['Hey. What time is it?', 'Hm? I was almost asleep.', 'Hey. What\'s up?'], kidroom: ['Hey. Watch your step, there\'s Lego everywhere.', 'Oh, hey. I was just cleaning up in here.'],
  porch: ['Hey. Nice out tonight, isn\'t it?', 'Hey. Pull up a chair.'], yard: ['Hey. Watch the hose.', 'Hey! Can you hold this for a second?'], car: ['You okay with the radio on?', 'Hey. Seat belt.'], street: ['Oh, hey! Where are you headed?', 'Hey. I was just on my way out.'],
  office: ['Hey, come on in. What\'s up?', 'Morning. Grab a seat.', 'Hey. Quick one, or should I close the door?'], desk: ['Morning. Did you see that email?', 'Hey. One second, let me save this. Okay, what\'s up?'], meeting: ['Hey. Is it just the two of us?', 'Hey, sit anywhere.'], breakroom: ['Hey. The coffee\'s terrible today, just so you know.', 'Morning. How\'s it going?'],
  cafe: ['Hey! I got us a table.', 'Hey, you made it. Did you order yet?'], restaurant: ['Hey. I\'m starving. Did you look at the menu?', 'Hey! Did you find parking okay?'], bar: ['Hey! What are you drinking?', 'Hey. It\'s loud in here, huh?'], park: ['Hey. Nice day, huh?', 'Hey! Want to walk a little?'],
  hallway: ['Oh, hi. Were you looking for me?', 'Hey. You heading out?'], hospital: ['Hey. Thanks for coming.', 'Hey. You didn\'t have to come all this way.'], school: ['Hey. What are you doing here?', 'Hi. Come on in, everybody\'s gone.'], phone: ['Hey! What\'s up?', 'Hello? Oh, hey.', 'Hey, can you hear me okay?'],
};
const TEEN: Record<string, string[]> = { bedroom: ['Can you knock?', 'What.'], kidroom: ['Can you knock?', 'What.'], phone: ['What\'s up?', 'Yeah?'], x: ['Hey.', 'What?', 'What\'s for dinner?'] }, KID: Record<string, string[]> = { x: ['Look what I made!', 'Can I have a snack?', 'Watch this!'] }, BAD_DAY = ['Hey.', 'Yeah?', 'What\'s up?'];
const WORKS_FOR_YOU = ['You wanted to see me?', 'Hey. Am I in trouble?', 'Morning. What\'s up?'];
export function hello(s: Setup, years: number, n: number): string {
  const L = /\bworks? for me\b|\bmy (?:employee|assistant|intern)\b|\bon my team\b/i.test(s.who) ? WORKS_FOR_YOU : years < 10 ? KID.x : years < 18 ? TEEN[s.place] || TEEN.x : s.mood === 'bad' ? BAD_DAY : HI[s.place] || ['Oh, hey. What\'s up?', 'Hey. How\'s it going?'];
  return one(L, n);
}
