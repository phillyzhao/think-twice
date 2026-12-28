/**
 * What's written on things, by simulation. When a story says the sign says PILAR'S, that's what it has to say in the
 * picture too. Anything that isn't here gets something general: a form, a list, OPEN. A script can also say it itself:
 * [show note counter "214"]. Sometimes it's not a word but which one it is: a photo of one old man, a mug with a dog.
 */
export const SAYS: Record<string, Record<string, string>> = {
  'the-wedding': { sign: 'PILAR\u2019S', note: 'Bettina' },
  'luis-is-slipping': { papers: 'INVOICE' },
  'second-drink': { note: 'MENU' },
  'the-prayer-room': { whiteboard: 'SALES\n1:00' },
  'the-interpreter': {
    note: 'INTERPRETER\nINT\u00c9RPRETE\nTH\u00d4NG D\u1ecaCH VI\u00caN\nINTERPR\u00c8TE\nT\u0141UMACZ'
  },
  'where-are-you-from': { mug: 'BRUGES', coffee: 'dog', keys: 'bowling pin' },
  'the-dishes': { openbag: 'paper' },
  'plan-b': { van: 'VANISHED' },
  'twelve-weeks': { mug: 'Gogo' },
  'aisle-nine': { pan: 'heart' },
  'visiting-hours': { whiteboard: 'LUNCH:\nSOUP', note: 'VAL IS\nCOMING\nAT SIX', photo: 'old man', tv: 'weather' },
  'the-nine-oclock-rule': { letter: 'NINE\nMEANS\nNINE' },
  'bedtime-round-four': { papers: 'WHO MAKES\nLUNCH\n1. Dev' },
  'i-told-you-already': { note: '214', openbag: 'banana' },
  'she-didnt-tell-you': { openbag: 'paper', envelope: 'IMPORTANT' },
  'the-new-guy': { note: 'RESERVED FOR FINANCE' },
  'the-envelope': { breadbasket: 'bread' },
  'the-lie': { spill: 'tea' },
  'the-keys': { papers: 'Lenny', pillow: 'bed' },
  'glorias-visit': { hook: 'inhaler', trashbag: 'spices', papers: '1. make bed\n*PROPERLY*' }
};

/**
 * One extra word for a place the story only gets to later. The `prop:` line of a script is about the place it starts
 * in. In "The Hand" you go home in the back of a cab, so that car has somebody else at the wheel.
 */
export const PROPS: Record<string, Record<string, string>> = {
  'the-hand': { car: 'cab' },
  // rooms where one thing is different from every other time you're in them
  upstairs: { kidroom: 'bunkbed' },
  'the-fourteenth': { bedroom: 'drawer' },
  'first-day-back': { breakroom: 'peeledeyes' },
  'the-new-guy': { breakroom: 'cornertable' },
  'the-prayer-room': { meeting: 'unused' },
  'bedtime-round-four': { kidroom: 'octopus' },
  'glorias-visit': { kitchen: 'keyrack' },
  'the-lie': { kitchen: 'twomugs' },
  'aisle-nine': { store: 'baking' },
  // The number on somebody's house. Yours is 47. In "Suspicious Person" the seven fell off, until Tunde brings a new one.
  'suspicious-person': { 'porch evening': '4' },
  'before-you-were-born': { porch: '1409' },
  'clearing-the-house': { porch: '1409' },
  'sunday-lunch': { porch: '1409' },
  'quick-gas-money': { porch: '1409' },
  'mirelas-story': { porch: '45' },
  'day-three': { porch: '212' },
  'you-hurt-me': { porch: '88' },
  'the-only-one': { porch: '630' },
  'elevator-out': { hallway: 'outoforder', porch: '16' },
  'not-my-mom': { porch: '9' }
};

/**
 * Which version of a thing a simulation means. The script says `[show cake table]`, and in "Nobody Came" that's an
 * octopus somebody made at one in the morning. Names on the right don't work in scripts by themselves if they aren't in
 * THINGS of scene-format.mjs.
 */
export const VERSIONS: Record<string, Record<string, string>> = {
  'nobody-came': { cake: 'octopuscake' },
  'twelve-weeks': { cake: 'sparkler' },
  biscuit: { dog: 'olddog' },
  'do-we-want-one': { toy: 'teddybear' },
  'the-fourteenth': { hat: 'babyhat', papers: 'calendar', shoes: 'muddyshoes' },
  'the-wedding': { note: 'namechair' },
  'the-lie': { brokenglass: 'brokenmug', mess: 'sugar' },
  'bedtime-round-four': { toy: 'octopus', teddybear: 'octopus' },
  'two-offers': { boxes: 'flatboxes' },
  'you-know-no-one': { dish: 'sandwiches', cake: 'homecake' },
  'the-keys': { papers: 'calendar', pills: 'pillrow', envelope: 'insurance' },
  'nico-drinks': { coffee: 'mug' }
};
