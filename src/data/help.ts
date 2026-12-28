/** False in a build without the replies in content/typed (TYPED=0). */
declare const __TYPED__: boolean;
/** The keys, and what changed in each update. Both are one key or one click away: ? and Settings. */

/** A new key goes in here, and then it's on the list. `key` is what's printed on it. */
export const KEYS: { where: string; keys: [string, string][] }[] = [
  {
    where: 'Everywhere',
    keys: [
      ['?', 'This list'],
      ['/', 'Find something'],
      ['Esc', 'Close or go back'],
      ['Tab', 'Next button. Enter presses it'],
      ['cmd + and cmd \u2212', 'Bigger or smaller text. cmd 0 is normal'],
    ],
  },
  {
    where: 'In a simulation',
    keys: [
      ['Space', 'Next line'],
      ['S', 'Skip to the next choice'],
      ['A', 'Hear that again'],
      ['1 to 9', 'Pick an answer'],
      ['L', 'Look closer at a photo or a piece of paper'],
      ['M', 'Say it out loud (in the Mac app)'],
      ['W', 'Why did that work, or not?'],
      ['Z', 'That\u2019s not what I meant: go back and say it differently'],
      ['R', 'What\u2019s going on?'],
      ['Esc', 'Pause'],
      ['\u2212 and =', 'Move the camera back or closer'],
    ],
  },
  {
    where: 'In a drill',
    keys: [
      ['1 to 9', 'Pick an answer'],
      ['Enter', 'Next'],
    ],
  },
  { where: 'On the brain', keys: [['\u2212 and =', 'Zoom out or in']] },
];

/** The newest update comes first. The game shows its `short` line once, and the rest under "What's new". Change `v` with every update. */
export const NEWS: { v: string; short: string; items: string[] }[] = [
  ...(!__TYPED__ ? [] : [{
    v: '4.1',
    short: 'Type what you\u2019d really say. People have an answer for it now.',
    items: [
      'Thousands of new replies, each one for a single moment. Ask something, hug somebody or make a joke: they answer exactly that, and then it\u2019s your turn again.',
      'The game understands typed answers a lot better. It learned from more than 30,000 of them.',
      'When your words become a line of the story, you see that line right away. If it isn\u2019t what you meant, press Z.',
    ],
  }]),
  {
    v: '4.0.2',
    short: 'The person you practice with is a lot more real now.',
    items: [
      '\u201cPractice your own\u201d got a lot better. The other person stays on their own side of it, and the feedback only goes by what you both really said.',
      'Before you start, you see the one sentence you\u2019re there to say, and you can change it.',
      'A long evening of practice doesn\u2019t fill up your Mac\u2019s memory anymore.',
    ],
  },
  {
    v: '4.0',
    short: 'You can look for what\u2019s going on in your life now.',
    items: [
      'Every simulation is rewritten. The best answer isn\u2019t the obvious one anymore, and what you pick changes what happens next.',
      'Thirty-four new simulations. Twenty of them take under two minutes.',
      '\u201cWhat do you notice?\u201d is a real question now. If it\u2019s about a photo, a bill or a drawing, you see it up close.',
      'Find: type what\u2019s going on, like \u201cmy boss yells at me,\u201d and see what fits. Press / to get there.',
      'A star saves a simulation or a drill for later. After a simulation, you can watch the endings you didn\u2019t get.',
      'Click a skill on the Progress page to see what moved it and what to play next.',
      'The game keeps copies of your last five days by itself. You can get one back in Settings.',
      'Your partner can be she, he or they. And you can say you don\u2019t have a partner, or kids.',
      'Practice a conversation of your own before you have it. It\u2019s under More.',
      'In the Mac app, people can really listen to what you type. You turn it on in Settings, under \u201cHow you answer.\u201d',
      'The baseline test is shorter, picks up where you stopped, and says how sure it is.',
      'Hundreds of new questions in the drills, and every wrong answer says why it was wrong.',
      'New music, real sounds, and people who move and look more like people.',
    ],
  },
];
