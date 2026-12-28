/** Parenting styles: the quiz, what the answers mean, and which simulations fit. The two axes (warmth, and rules that hold) are Baumrind's and Maccoby and Martin's. */
export type Style = 'strict' | 'easy' | 'away' | 'steady';
export const STYLES: Style[] = ['steady', 'strict', 'easy', 'away'];
/** Where each one sits: [warmth, rules], both 0 to 1. */
export const AT: Record<Style, [number, number]> = { steady: [0.84, 0.8], strict: [0.2, 0.86], easy: [0.86, 0.2], away: [0.18, 0.18] };
export const STYLE: Record<Style, { name: string; lean: string; what: string; watch: string; tryit: string; color: string }> = {
  steady: { name: 'Steady', lean: 'You\u2019re mostly steady', color: '#7fe5ac', what: 'You\u2019re warm with your kids, and you mean what you say. That\u2019s the mix that goes with the best results in the research.', watch: 'Everybody slips when they\u2019re tired. Notice which way you go: do you start handing out punishments, or do you give in?', tryit: 'Keep asking before you decide. And when you mess up, tell them you messed up. They learn that from you too.' },
  strict: { name: 'Strict', lean: 'You lean strict', color: '#ff9b8a', what: 'You\u2019ve got clear rules and your kids know you mean them. You take this seriously, and that\u2019s a good thing.', watch: 'When a punishment is the first thing that happens, kids learn to hide stuff from you. And you end up being the one who\u2019s always mad.', tryit: 'Ask one question before you decide anything. And let them help make one of the rules this week.' },
  easy: { name: 'Easygoing', lean: 'You lean easygoing', color: '#ffd27a', what: 'Your kids know you love them, and they like being around you. They probably tell you things.', watch: 'Your \u201cno\u201d has turned into a \u201cmaybe,\u201d so they keep pushing. Then one day you\u2019ve had enough and you blow up, and nobody saw it coming.', tryit: 'Say no to one small thing this week. Say it once, and let them be mad about it. They\u2019ll be okay, and so will you.' },
  away: { name: 'Hands-off', lean: 'You lean hands-off', color: '#a9c4ff', what: 'You give your kids space and you don\u2019t hover. They\u2019ve probably learned to do a lot by themselves.', watch: 'If you\u2019re tired or busy most of the time, they stop coming to you. They still need you. They just figure you don\u2019t have time.', tryit: 'Ten minutes a day with no phone, doing whatever they want to do. Same time every day. That\u2019s the whole thing.' },
};
/** What came first when somebody answered: the rule, being close, giving the kid space, or making sure it never happens again. */
export type Lean = 'rule' | 'close' | 'space' | 'hard';
export const LEANS: Lean[] = ['rule', 'close', 'space', 'hard'];
/**
 * How it goes at your place: small things that are true or not, instead of "what would you do?". In the first version two readers who know the research found the
 * "good parent" answer 8 times out of 8, so everybody came out steady. Now there isn't one. Steady is rules and closeness together, over all eight. Always picking the answer that
 * looks the most responsible comes out as strict. Tested with eight made-up parents and three readers (docs/10-one-hundred.md, 73).
 */
export const QUIZ: { q: string; a: Record<Lean, string> }[] = [
  {
    q: 'What\u2019s on your fridge?',
    a: {
      rule: 'A list of who does what. It\u2019s got names on it, and somebody\u2019s always arguing with it.',
      close: 'Drawings. Some of them are three years old, and I still can\u2019t throw one out.',
      space: 'A pizza menu. If they need something from me, they text me.',
      hard: 'A list of who\u2019s grounded, and till when.',
    },
  },
  {
    q: 'What\u2019s the last thing you said no to?',
    a: {
      rule: 'A sleepover on a school night. It\u2019s been four days, and I\u2019m still hearing about it.',
      close: 'A snake. We talked about it for a while, and now we\u2019re getting a lizard.',
      space: 'I don\u2019t say no that much. Mostly they just do it, and it\u2019s fine.',
      hard: 'The phone, till Sunday. They hate it, and they know exactly what they did.',
    },
  },
  {
    q: 'It\u2019s nine at night. What\u2019s going on at your place?',
    a: {
      rule: 'The lights are out, and somebody\u2019s calling me back in there for water.',
      close: 'We\u2019re all on the couch, and nobody\u2019s said the word \u201cbed\u201d yet.',
      space: 'They\u2019re doing their thing, and I\u2019m finally doing mine. I think there\u2019s a light on in there.',
      hard: 'It\u2019s dead quiet. I don\u2019t wanna hear one word after lights out.',
    },
  },
  {
    q: 'Your kids do an impression of you. What do they say?',
    a: {
      rule: '\u201cShoes. Teeth. Shoes.\u201d',
      close: '\u201cOkay, but this is the last one.\u201d',
      space: '\u201cAsk me later.\u201d',
      hard: '\u201cBecause I said so.\u201d They do the voice and everything.',
    },
  },
  {
    q: 'How do you find out that they messed something up?',
    a: {
      rule: 'I look in the backpacks on Thursdays, and they get real nice to me on Wednesdays.',
      close: 'They tell me everything. I know stuff about other people\u2019s kids that I shouldn\u2019t.',
      space: 'I mostly don\u2019t. They handle it, and I hear about it like a month later.',
      hard: 'I can tell from their face. Then they lose something for it, and that\u2019s that.',
    },
  },
  {
    q: 'What was dinner like last night?',
    a: {
      rule: 'At the table, like always. One of them ate four green beans, and it took an hour.',
      close: 'They got to pick. So we had noodles, and we had noodles the night before that, too.',
      space: 'Everybody made their own. Somebody had cereal, and nobody died.',
      hard: 'You eat what\u2019s on your plate, or you sit there till you do. Somebody sat there.',
    },
  },
  {
    q: 'They\u2019re mad at you. How do you know?',
    a: {
      rule: 'They tell me it\u2019s not fair. Then they do it anyway, as slowly as they can.',
      close: 'They tell me, for like an hour, and by the end I\u2019m usually the one who\u2019s sorry.',
      space: 'They go to their room, and they come out when they\u2019re over it. I leave them alone.',
      hard: 'A door slams. And then they\u2019ve lost their phone, too.',
    },
  },
  {
    q: 'What do they come to you for?',
    a: {
      rule: 'To ask how much screen time they\u2019ve got left. There\u2019s a timer, and they fight with it.',
      close: 'Bad dreams, who likes who, what to wear. I don\u2019t get a lot of sleep.',
      space: 'Rides, and when the Wi-Fi\u2019s down. The rest they figure out by themselves.',
      hard: 'Permission. They have to ask me first, for pretty much everything.',
    },
  },
];
/**
 * From the answers to the four styles. Rules and closeness together are steady. Closeness without rules is easygoing, and punishing is strict. Rules by themselves are somewhere in between:
 * steady for somebody who's also close now and then, and strict for somebody who also punishes.
 */
export function styleOf(got: Lean[]): Record<Style, number> {
  const n = (k: Lean) => got.filter(x => x === k).length;
  const both = Math.min(n('rule'), n('close')),
    more = n('rule') - both,
    soft = Math.max(0, Math.min(1, 0.4 + 0.25 * Math.min(n('close'), 2) - 0.35 * n('hard')));
  return { steady: 2 * both + more * soft, strict: more * (1 - soft) + n('hard'), easy: n('close') - both, away: n('space') };
}
/** Good places to start for each kind of parent. The first one is about exactly that style. */
export const FOR: Record<Style, string[]> = {
  strict: ['she-didnt-tell-you', 'i-hate-you', 'the-lie', 'the-vape', 'cal-fifteen'],
  easy: ['you-said-maybe', 'bedtime-round-four', 'aisle-seven', 'the-chores-strike', 'homework-war'],
  away: ['i-told-you-already', 'phone-at-dinner', 'the-drive-home', 'the-scale', 'nobody-came'],
  steady: ['the-rest-of-the-week', 'the-street', 'dot-hit-someone', 'the-piano', 'the-talk'],
};
/** The four simulations written for one style each. */
export const OWN = Object.fromEntries(STYLES.map(s => [FOR[s][0], s])) as Record<string, Style>;
