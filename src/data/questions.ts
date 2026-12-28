/**
 * One question at the end of every day. It fits what was played, and none of them comes back until all of them have
 * been asked.
 */
import { hash } from '../core/dom';
import { home, markSeen, unseen } from '../core/plan';
import { S } from '../core/state';

/** Who or what a question is about, the same words the program uses for its themes. '' fits any day. */
const ASK: Record<string, string[]> = {
  '': [
    'What did you almost say today, and didn\u2019t?',
    'Which one of today\u2019s is still in your head? Why that one?',
    'If that was you in there today, what would you have wanted somebody to do?',
    'When did something like today\u2019s happen to you for real?',
    'If you asked the other person, what would they say happened?',
    'Who did you like being around today?',
    'What\u2019s one thing you keep getting away with?',
    'Is there somebody you should text?',
    'When\u2019s the last time you changed your mind about somebody?',
    'What did you put off today?',
    'What was the best part of today?',
    'What was the most annoying part of today? Will it still bug you next week?',
    'Who helped you today, even a little?',
    'What did you do today that you\u2019d want a kid to copy?',
    'What\u2019s something nice somebody said to you that you still remember?',
    'What are you tired of explaining?',
    'What would you do differently if you got today back?',
    'Who haven\u2019t you talked to in too long?',
    'What did you say today that came out wrong?',
    'What do people usually get wrong about you?',
    'When did you last say sorry? What for?',
    'When did somebody last say sorry to you? Did it help?',
    'What are you better at than you were a year ago?',
    'What did you want today that you didn\u2019t ask for?',
    'Who would you call if your car broke down tonight?',
    'What\u2019s one conversation you\u2019re not looking forward to?',
    'What made you laugh today?',
    'What\u2019s the kindest thing you saw anybody do this week?',
    'What do you do when you don\u2019t know what to say?',
    'Who makes you nervous to talk to? What do you think would happen?',
    'What do you wish you\u2019d said years ago?',
    'What are you pretending is fine?',
    'What did you do today just because somebody expected it?',
    'When do you talk too much? And when don\u2019t you talk enough?',
    'What would you like somebody to ask you about?',
    'What\u2019s the last thing you were wrong about?',
    'Who do you act different around? Different how?',
    'What would your best friend say you should stop doing?',
    'What did you find out about yourself today that you didn\u2019t love?',
    'What\u2019s something small you could do for somebody tomorrow?',
    'Who\u2019s been quiet lately?',
    'What\u2019s a fight you won and wish you hadn\u2019t?',
    'What do you do when you\u2019re tired that you\u2019d never do when you\u2019re not?',
    'What could you stop apologizing for?',
    'What did you do today that took some guts?',
    'If tomorrow goes well, what happened?',
    'What was in your head the last time you couldn\u2019t sleep?',
    'What\u2019s a promise you made lately? How\u2019s it going?',
    'What would you tell a friend who had the day you just had?',
    'What did you do today that nobody saw?',
  ],
  partner: [
    'What does your partner do that you never say thanks for?',
    'What\u2019s the fight you two keep having? What is it about when it isn\u2019t about that?',
    'When did you two last talk about something that wasn\u2019t plans or chores?',
    'What do you do when you\u2019re mad at your partner? What do they do?',
    'What would you want your partner to know about your week?',
    'When do you feel close to your partner?',
    'What are you keeping score of at home?',
    'When did you last see your partner really happy? What was going on?',
    'What do you do that drives your partner up the wall?',
    'What did you two stop doing for each other that you used to do?',
    'What would tonight look like if you went first and said sorry?',
    'What are you waiting for your partner to notice?',
  ],
  kids: [
    'What did your kid do lately that was great, and you didn\u2019t say anything?',
    'If your kid did an impression of you, what would they say?',
    'When did you last tell your kid you were wrong?',
    'What\u2019s a rule in your house that nobody can explain?',
    'What does your kid talk about that you only half listen to?',
    'What do you want your kid to remember about this year?',
    'When do you lose it with your kid? What time of day is it usually?',
    'What are you worried about for your kid? Is that what they\u2019re worried about?',
    'What did your parents do that you swore you\u2019d never do? Have you?',
    'What is your kid good at that has nothing to do with school?',
    'When did your kid last tell you something they didn\u2019t have to?',
    'What would your kid say you\u2019re always busy with?',
    'What do you do when your kid cries?',
  ],
  kid: [
    'When you were a kid, who was easy to talk to? What did they do?',
    'What did you get in trouble for as a kid? Was it fair?',
    'What did you need to hear when you were seven?',
    'What did grown-ups say to you when you were little that you still think about?',
  ],
  family: [
    'What does your family never talk about?',
    'Who in your family do you sound like when you\u2019re mad?',
    'What would you ask your mom or dad if you knew you\u2019d get a straight answer?',
    'When you\u2019re around your family, how old do you feel?',
    'What do you and your family remember differently?',
    'Who does all the work in your family? Do they know you see it?',
    'What\u2019s the nicest thing your family ever did for you?',
    'What did you get from your parents that you\u2019re glad about?',
    'What are you still mad at your family about? Do they know?',
    'What story does your family always tell about you? Is it true?',
    'Who in your family would you call first with bad news? And with good news?',
    'What should you ask somebody in your family while you still can?',
  ],
  friends: [
    'Which friend would tell you the truth? When did they last do it?',
    'Who do you keep meaning to see?',
    'Which friend do you always call, and which one always calls you?',
    'What do you know about a friend that you\u2019ve never asked them about?',
    'When did a friend last really need you? What did you do?',
    'Which friend did you lose without ever having a fight?',
    'If you were doing really badly, what would you want a friend to do?',
    'When did you last feel left out?',
    'What do you do for your friends that nobody asks you to do?',
    'Is there a friend you\u2019re a little jealous of? What about?',
    'What did somebody do on a date that you still think about?',
    'How can you tell when somebody likes you, and when they\u2019re just being nice?',
  ],
  work: [
    'Who at work does good stuff that nobody sees?',
    'What would you tell your boss if it couldn\u2019t hurt you?',
    'What do people at work say about you when you\u2019re not there?',
    'When did you last get credit for something you didn\u2019t do alone?',
    'What did you say yes to at work this week that should\u2019ve been a no?',
    'Who did you interrupt lately?',
    'What would make Monday better?',
    'What does everybody at your work know, and nobody says?',
    'When did you last ask for help at work?',
    'If you were your own boss, would you like working for you?',
    'What\u2019s the last thing somebody said about your work that stung and was fair?',
    'Who\u2019s new where you work? What do you know about them?',
    'When did you stay quiet in a meeting and wish you hadn\u2019t?',
    'If you quit tomorrow, what would you miss?',
  ],
  strangers: [
    'Which stranger was nice to you lately?',
    'When did you last see something that wasn\u2019t right? What did you do?',
    'Who do you see all the time without knowing their name?',
    'What did you decide about somebody today before they said a word?',
    'When did somebody step in for you?',
    'When you didn\u2019t say something, what would\u2019ve made it easier?',
    'When were you the one in the way today?',
  ],
  temper: [
    'What does your body do right before you get mad?',
    'What did you last yell about? What was it really about?',
    'What always gets you, even though it\u2019s small?',
    'Who gets you at your worst?',
    'How did people get mad in the house you grew up in?',
    'What do you do that actually calms you down?',
    'When did you wait before you answered, and you\u2019re glad you did?',
    'What did you almost send today?',
  ],
  no: [
    'What did you say yes to that you didn\u2019t want to do?',
    'Who\u2019s the hardest person for you to say no to?',
    'What goes through your head when somebody\u2019s disappointed in you?',
    'What do you do for people that you\u2019d like to stop doing?',
    'Who said no to you in a nice way once? How did they do it?',
    'What do you do when somebody won\u2019t take no for an answer?',
    'What would you have time for if you said no once this week?',
  ],
  honest: [
    'What little lie did you tell this week? What was it for?',
    'What\u2019s something true you haven\u2019t told anybody?',
    'Who can you tell the truth to without practicing it first?',
    'What are you hoping nobody asks you about?',
    'What should you have brought up a month ago?',
    'When did somebody tell you something hard, and you were glad they did?',
    'What do you say is fine when it isn\u2019t?',
    'When did being honest cost you something? Would you do it again?',
  ],
  bias: [
    'When did somebody decide something about you before they knew you?',
    'What did you grow up hearing about other people that you don\u2019t believe anymore?',
    'Who do you never see at your table, at your work, or on your street?',
    'When did you last hear something racist and not say anything? What stopped you?',
    'Who do you trust right away? Who do you have to think about?',
    'When were you the only one like you in the room?',
    'What did you get wrong about somebody because of how they looked or talked?',
    'What don\u2019t you ever have to think about that other people do?',
    'Who could you ask about something you don\u2019t get?',
  ],
  grief: [
    'Who do you miss?',
    'What do you still have that belonged to somebody who\u2019s gone?',
    'What did somebody say to you on a really bad day that helped?',
    'What did somebody say on a really bad day that didn\u2019t help at all?',
    'What small thing always reminds you of somebody?',
    'Who do you know who\u2019s going through something right now? When did you last check on them?',
    'What\u2019s the worst news you ever had to give somebody?',
    'When something awful happens to you, how do you want people to act around you?',
    'What would you tell somebody you can\u2019t tell anymore?',
    'What would you do with one more normal afternoon with somebody who\u2019s gone?',
  ],
  money: [
    'What did your family say about money when you were a kid?',
    'Who owes you, and does it bother you?',
    'What do you spend money on that you don\u2019t tell people about?',
    'What would you do with a thousand dollars you didn\u2019t expect?',
    'When did money last make something weird between you and somebody?',
    'What do you pay for just so you don\u2019t have to talk about it?',
  ],
  notice: [
    'What was different about somebody today?',
    'What did you only notice later today?',
    'Who looked tired today?',
    'What did somebody not say today?',
  ],
  listen: [
    'What did somebody try to tell you today?',
    'When did you start giving advice before they were done talking?',
    'Who really listens to you? How can you tell?',
    'What could you have asked today, and didn\u2019t?',
    'What does somebody you love go on and on about? Why does it matter to them?',
  ],
};
export interface Question {
  id: string;
  q: string;
  about: string;
}
export const QUESTIONS: Question[] = Object.entries(ASK).flatMap(([about, L]) =>
  L.map(q => ({ id: hash(q).toString(36), q, about })),
);
const BY = new Map(QUESTIONS.map(q => [q.id, q]));

/**
 * The question for today. `about` is what today's simulations were about. Something that fits comes first, then one
 * that fits any day. Questions about a partner or kids are only for people who have one.
 */
export function questionFor(about: string[]): Question {
  const h = home(),
    topics = new Set([...about, ...(about.includes('kids') || about.includes('family') ? ['kid'] : [])]);
  const ok = QUESTIONS.filter(q => !(q.about === 'partner' && !h.partner) && !(q.about === 'kids' && !h.kids));
  // Two days about what was played, and then one of the others.
  const any = S.day % 3 === 0 ? 8 : 3,
    fit = (id: string) => {
      const q = BY.get(id)!;
      return !q.about ? any : topics.has(q.about) ? 6 : -50;
    };
  return BY.get(
    unseen(
      'question',
      ok.map(q => q.id),
      fit,
    ),
  )!;
}
export const asked = (q: Question) => markSeen('question', q.id);
