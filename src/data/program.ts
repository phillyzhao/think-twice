/**
 * The program: its themes, what a player can ask to work on, and what the planner knows about each simulation. Which
 * simulation comes on which day is worked out in core/plan.ts, from what the player picked and what they've played.
 */
import type { Card } from '../core/ninety';
import { restDay, twoLives, WEEKS_LONG, weekOfDay } from '../core/ninety';
import { aims, ninety } from '../core/plan';

export interface Theme {
  name: string;
  /** For weeks with more than one theme: "Your kids and money". */ short: string;
  line: string;
}
export const THEMES: Record<string, Theme> = {
  notice: { name: 'Noticing', short: 'noticing', line: 'See what\u2019s going on before you decide what it means.' },
  temper: { name: 'Staying calm', short: 'staying calm', line: 'The second between what you feel and what you do.' },
  listen: { name: 'Listening', short: 'listening', line: 'Hearing what they\u2019re really trying to tell you.' },
  honest: {
    name: 'Being honest',
    short: 'being honest',
    line: 'Saying it straight, saying it soon, and skipping the speech.',
  },
  no: { name: 'Saying no', short: 'saying no', line: 'Short, friendly, and without ten reasons.' },
  partner: { name: 'The person you live with', short: 'your partner', line: 'Dishes, money, and making up after.' },
  kids: { name: 'Kids', short: 'your kids', line: 'They\u2019re watching how you react.' },
  family: {
    name: 'The family you came from',
    short: 'your parents and siblings',
    line: 'You\u2019re grown up. They still see you at twelve.',
  },
  friends: {
    name: 'Friends and dating',
    short: 'friends and dating',
    line: 'Showing up, asking, and sticking around when it gets uncomfortable.',
  },
  grief: { name: 'Hard news', short: 'hard news', line: 'When you can\u2019t fix it and they need you anyway.' },
  work: { name: 'Work and power', short: 'work', line: 'How you treat people who can\u2019t really say no to you.' },
  money: { name: 'Money', short: 'money', line: 'Who pays, who owes, and what nobody wants to bring up.' },
  bias: { name: 'Bias', short: 'bias', line: 'What you\u2019d already decided before you looked.' },
  strangers: {
    name: 'Strangers',
    short: 'strangers',
    line: 'Everybody\u2019s watching. Somebody has to say something.',
  },
  later: {
    name: 'Practice for later',
    short: 'practice for later',
    line: 'Not your life right now. It might be one day, and it\u2019s good practice anyway.',
  },
  all: { name: 'All of it at once', short: 'everything', line: 'Same you, everywhere you go.' },
};
/** "What do you want to work on?" Each one is also a theme. */
export const AIMS: { id: string; name: string }[] = [
  { id: 'temper', name: 'My temper' },
  { id: 'partner', name: 'My partner' },
  { id: 'kids', name: 'My kids' },
  { id: 'family', name: 'My parents and siblings' },
  { id: 'friends', name: 'Friends and dating' },
  { id: 'work', name: 'My boss and my job' },
  { id: 'no', name: 'Saying no' },
  { id: 'honest', name: 'Being honest' },
  { id: 'bias', name: 'Bias and race' },
  { id: 'grief', name: 'Grief and hard news' },
  { id: 'money', name: 'Money' },
];
const list = (a: string[]) => (a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
/**
 * What a week is called. One theme has its own name and line. Two or more are put together, and the first one is the
 * main one.
 */
export function themeName(keys: string[], picked: string[] = []): Theme {
  const L = keys.filter(k => THEMES[k]);
  if (L.length < 2) return THEMES[L[0]] || THEMES.all;
  const t = list(L.map(k => THEMES[k].short));
  return {
    name: t[0].toUpperCase() + t.slice(1),
    short: t,
    line: L.filter(k => picked.includes(k)).length > 1 ? 'You picked these, so they come first.' : THEMES[L[0]].line,
  };
}

// ---------- what the planner knows about a simulation ----------
const GROUP: Record<string, string> = {
  partner: 'partner',
  parent: 'kids',
  child: 'family',
  sibling: 'family',
  friend: 'friends',
  date: 'friends',
  colleague: 'work',
  boss: 'work',
  citizen: 'strangers',
  self: 'self',
};
export const groupOf = (s: any): string => GROUP[s.role] || 'self';
/**
 * What each one is about, besides who it's with. t temper, n saying no, h being honest, b bias, g hard news, m money, o
 * noticing, l listening. New ones that aren't here get theirs from `guess`.
 */
const CODE: Record<string, string> = {
  t: 'temper',
  n: 'no',
  h: 'honest',
  b: 'bias',
  g: 'grief',
  m: 'money',
  o: 'notice',
  l: 'listen',
  P: 'partner',
  K: 'kids',
  F: 'family',
  R: 'friends',
  W: 'work',
  S: 'strangers',
};
const ABOUT: Record<string, string> = Object.fromEntries(
  `after:hg aisle-nine:boS aisle-seven:tS ask-for-the-money:hm bedtime-round-four:no before-them:hR
before-you-were-born:lg between-them:nlh biscuit:gh bram-did-it-again:ht burnout:nh cal-fifteen:ho cal-tells-you:bl
clearing-the-house:gl credit:hm culture-fit:b day-three:n dev-isnt-joking:gol do-we-want-one:hl dont-fix-it:lo
dot-hit-someone:ht double-or-nothing:mol elevator-out:bnt eleven-minutes:t every-tuesday:bo everyone-saw:hot
exit-interview:lh farah-resigns:olh first-day-back:go five-more-minutes:h forty-dollars-over:hmo four-a-m:t
friendly:Roh give-me-the-keys:nt glorias-visit:nt good-news:lhW gwens-door:ghn her-other-mother:hl highlight-reel:oh
homework-war:t hotel-bar:nh i-hate-you:tn i-need-help:h i-told-you-already:lo laid-off:ghm last-call:t
letting-someone-go:gh long-sleeves:ol luis-is-slipping:h man-on-the-train:bot mirelas-story:lo mold:nm
mom-asks-who-you-are:gl moving-mom:glo nico-2am:nm nico-drinks:lo night-shift:gol nine-nothing:lo nine-years:nh
nobody-came:ol one-drink:n parent-teacher-night:tl pass-the-potatoes:btn phone-at-dinner:ol plan-b:mhn platform-two:to
public-comment:t red-light:t reply-all:t robin:bK room-14:gl round-it-up:hn row-f:t second-day:ot second-drink:o
separate-sides:hl she-didnt-tell-you:to shes-fine:olg slow-down:on someone-who-speaks-english:bn splitting-it:mh
sunday-lunch:to suspicious-person:b table-nine:t table-six:bnF take-nine:t the-call:gl the-cartwheel:ol the-check:moh
the-chores-strike:tl the-cleaner:b the-complaint:lt the-compliment:h the-dealership:mn the-dishes-again:lh
the-dishes:tol the-dose:t the-drive-home:lo the-envelope:mnh the-eulogy:gh the-favorite:lt the-flinch:tK the-form:g
the-fourteen:b the-fourteenth:gh the-group-chat:ho the-group-text:th the-hand:n the-hotline:hm the-house-on-alder:gmh
the-interpreter:gb the-joint-account:mht the-keys:lh the-kid-you-were:l the-kind-exit:hn the-lie:hto the-loan:mnh
the-lump:g the-new-guy:o the-nightmare:t the-nine-oclock-rule:lh the-notification:ht the-old-friend:bnt
the-only-one:bn the-piano:l the-prayer-room:b the-quiet-one:ob the-raise-pool:mbh the-recipe:lo the-reorg:hg
the-rest-of-the-week:t the-resumes:b the-reunion:hR the-scale:ol the-street:t the-tab-you-left-open:h the-talk:h
the-toast:h the-town-hall:hng the-traffic-stop:bt the-vape:t the-voicemail:gF the-wedding:hP three-grey-dots:n
three-twelve:t through-the-wall:o twelve-weeks:gl twenty-minutes:tm two-offers:lh visiting-hours:g week-five:gl
weekend-four:n what-you-said:th where-are-you-from:bh where-did-you-hear-that:bl witness:boh you-hurt-me:ht
you-know-no-one:oR you-said-maybe:nh you-were-wrong:h your-review:th denied:mto fidget:oh fourth-of-july:ol
its-me-grandma:mot its-probably-stress:hg month-twenty-six:gl not-my-mom:tn sixty-days:gh telling-the-kids:ghK
the-other-mom:to two-weeks:nh upstairs:tn we-should-talk:hg what-you-saw:h quick-are-you-mad:th quick-bad-time:ol
quick-bus-stop:ol quick-can-we-talk:o quick-candles:om quick-coffee-name:bo quick-episode-eight:h quick-fish-jelly:h
quick-gas-money:mo quick-haircut:h quick-hang-out:ohn quick-heres-fine:t quick-hot-mic:h quick-must-be-nice:lo
quick-notice-anything:oh quick-other-side:bot quick-some-id:bo quick-tip-screen:mh quick-twenty-bucks:mo
quick-wrong-chat:th`
    .split(/\s+/)
    .map(x => x.split(':')),
);
/**
 * For a simulation that isn't in the list: its skills, its part of the brain, and its own words say what it's about.
 */
function guess(s: any): string[] {
  const out: string[] = [],
    [a, b] = s.skills || [],
    first = (k: string) => a === k || b === k,
    t = [s.title, s.logline, s.before, s.goal, s.notes, s.principle, s.whatif].join(' ');
  if (first('calm') || ['amygdala', 'brainstem'].includes(s.region)) out.push('temper');
  if (first('limits')) out.push('no');
  if (first('candor')) out.push('honest');
  if (first('notice')) out.push('notice');
  if (s.region === 'auditory' || a === 'empathy') out.push('listen');
  if (
    /\b(died|dying|death|funeral|cancer|biops|diagnos|miscarr|infertil|terminal|grie[fv]|divorc|separating|broke up|breaking up|laid off)/i.test(
      t,
    )
  )
    out.push('grief');
  if (/\$\d|\b(money|loan|salary|rent|a raise|the bill|scam|insurance|debt)\b/i.test(t)) out.push('money');
  if (
    /\b(racis|Black\b|Muslim|immigrant|accent|hijab|nonbinary|gay\b|trans\b|wheelchair|disab|autis|ADHD|foreign|bias|prejudic)/i.test(
      t,
    )
  )
    out.push('bias');
  return out;
}
const fitsOf = (s: any): string[] =>
  [...new Set([groupOf(s), ...(ABOUT[s.id] !== undefined ? [...ABOUT[s.id]].map(c => CODE[c]) : guess(s))])].filter(
    k => THEMES[k],
  );

/** The regulars, and the other ways a script talks about them. */
const PEOPLE: [string, RegExp][] = [
  ['remy', /\bRemy\b(?!(?:\u2019|')s (?:dad|mom|mother|father|brother|best friend))|\byour (?:partner|husband|wife)\b/],
  ['dot', /\bDot\b|\byour daughter\b/],
  ['cal', /\bCal\b|\byour (?:real )?son\b/],
  ['mom', /\bMom\b|\byour (?:mom|mother|parents)\b/],
  ['dad', /\bDad\b|\byour (?:dad|father|parents)\b/],
  ['arthur', /\bArthur\b|\bRemy(?:\u2019|')s dad\b/],
  ...[
    'Nico',
    'Val',
    'Gloria',
    'Ray',
    'Dev',
    'Thandi',
    'Oscar',
    'Gwen',
    'Hollis',
    'Farah',
    'Luis',
    'Bram',
    'Emiko',
    'Tunde',
    'Mirela',
  ].map(n => [n.toLowerCase(), new RegExp(`\\b${n}\\b`)] as [string, RegExp]),
];
const isRegular = (id: string) => PEOPLE.some(([k]) => k === id);
/** Who a text is about. If you're Dot in this one, "your parents" are the player and Remy, and Mom's husband is Dad. */
function named(t: string, playing?: string): string[] {
  if (playing === 'dot' || playing === 'cal') t = t.replace(/\byour (?:parents|mom|dad)\b/g, 'Remy');
  if (playing === 'mom') t = t.replace(/\byour husband\b/g, 'your dad').replace(/\byour (?:daughter|son)\b/g, '');
  return PEOPLE.filter(([, r]) => r.test(t)).map(([k]) => k);
}
/** "It's years ago", "it's a few years from now", "it's back in May". */
const SHIFT = /\bit(?:\u2019|')s (?:back in \w+|[^,]*? (?:ago|from now))/i;
/**
 * Which version of somebody's life each script tells. A script says so itself, in its `whatif:` line ("In this one,
 * your dad walked out nine years ago"). The parts of one story are the same version, and so are scripts that say the
 * same thing, or that happen at the same time in the past.
 */
function versions(scenes: any[]): Record<string, string> {
  const up: Record<string, string> = {},
    top = (k: string): string => ((up[k] ??= k) === k ? k : (up[k] = top(up[k]))),
    join = (a: string, b: string) => {
      up[top(a)] = top(b);
    };
  const told = scenes.filter(s => s.whatif),
    line = (s: any) => s.whatif.toLowerCase();
  for (const s of told) {
    const when = line(s).match(SHIFT)?.[0];
    if (s.story) join('story ' + s.story.name, line(s));
    if (when?.endsWith('ago')) join(when, line(s));
  }
  return Object.fromEntries(told.map(s => [s.id, top(line(s))]));
}
/** Who's in a simulation, and which version of them: '' is how they usually are. */
function livesOf(s: any, version?: string): Record<string, string> {
  const who = s.playing?.id,
    out: Record<string, string> = {};
  for (const p of [...s.cast.map((c: any) => c.id), who, ...named([s.before, s.logline, s.goal].join(' '), who)])
    if (p && isRegular(p)) out[p] = '';
  if (!version) return out;
  for (const p of named(s.whatif, who)) out[p] = version;
  if (who && isRegular(who)) out[who] = version;
  if (SHIFT.test(s.whatif)) for (const p of ['remy', 'dot', 'cal', 'mom', 'dad']) if (p in out) out[p] = version;
  return out;
}
/**
 * The player's own life: with Remy, with kids, or not in this one. Not a rule, because the script says so up front, but
 * it's nicer if they aren't mixed in one week.
 */
function meanwhile(s: any, lives: Record<string, string>): Record<string, string> {
  const w = s.whatif || '',
    out: Record<string, string> = {};
  if (/\b(?:single|by yourself|Sasha|Quinn|Jamie)\b/.test(w)) out.love = 'other';
  else if ('remy' in lives) out.love = '';
  if (/\bdon(?:\u2019|')t have kids\b|\bby yourself\b|\bjust moving in\b|-year-old\b/.test(w)) out.home = 'other';
  else if ('dot' in lives || 'cal' in lives) out.home = '';
  return out;
}

/**
 * The first of these two has to be over before the second one changes things. Farah still works for you in "The New
 * Guy".
 */
const STILL: Record<string, string[]> = {
  'farah-resigns': ['the-new-guy', 'your-review', 'quick-coffee-name', 'the-raise-pool'],
  'first-day-back': ['quick-twenty-bucks'],
  'quick-haircut': ['plan-b'],
  'quick-can-we-talk': ['where-are-you-from'],
};
/**
 * The simulations a script looks back at, like `{i_hate_you:took}` or `{good_the_loan}`. Those lines are only there if
 * they've been played by then.
 */
function looksBack(s: any, known: Set<string>): string[] {
  const out = new Set<string>();
  for (const [, how, name, flag] of JSON.stringify(s.beats).matchAll(
    /"v":"(did_|good_|poor_)?([a-z0-9_]+)(:[^"]*)?"/g,
  )) {
    const id = name.replace(/_/g, '-');
    if ((how || flag) && id !== s.id && known.has(id)) out.add(id);
  }
  return [...out];
}
/** What should have been played before this one, and how much it matters. */
const wantsOf = (s: any, known: Set<string>): [string, number][] => [
  ...(STILL[s.id] || []).map(id => [id, 900] as [string, number]),
  ...looksBack(s, known).map(id => [id, 60] as [string, number]),
];

/**
 * The order they were written in, one line a week. It's where the planner starts from, and how days from before version
 * 4 are remembered.
 */
const WRITTEN =
  `the-cartwheel shes-fine|forty-dollars-over the-dishes|mirelas-story phone-at-dinner|you-know-no-one the-compliment|the-recipe every-tuesday|second-drink farah-resigns
red-light i-hate-you|reply-all the-nightmare|the-street three-twelve|aisle-seven twenty-minutes|your-review bedtime-round-four|platform-two take-nine
dont-fix-it the-drive-home|the-complaint good-news|the-lie nico-drinks|before-you-were-born parent-teacher-night|exit-interview the-dishes-again|what-you-said between-them
luis-is-slipping ask-for-the-money|weekend-four the-loan|bram-did-it-again you-hurt-me|the-kind-exit the-joint-account|the-toast i-need-help|the-check five-more-minutes
splitting-it glorias-visit|sunday-lunch|the-notification two-offers|separate-sides laid-off|the-fourteenth do-we-want-one|the-tab-you-left-open before-them
homework-war nine-nothing|where-did-you-hear-that the-vape|nobody-came the-chores-strike the-dose|cal-tells-you the-talk|dot-hit-someone cal-fifteen|biscuit her-other-mother
the-keys the-favorite|moving-mom double-or-nothing|mom-asks-who-you-are the-voicemail|nico-2am day-three|the-house-on-alder visiting-hours|nine-years the-scale
the-call week-five|last-call give-me-the-keys|twelve-weeks the-group-text|room-14 plan-b|dev-isnt-joking three-grey-dots|the-eulogy slow-down
the-lump the-dealership|night-shift four-a-m|the-form the-piano|the-wedding|the-new-guy the-quiet-one|first-day-back eleven-minutes
credit the-nine-oclock-rule|the-reorg gwens-door|second-day burnout mold|round-it-up the-envelope|the-raise-pool letting-someone-go|everyone-saw you-were-wrong
where-are-you-from the-prayer-room|culture-fit the-resumes|someone-who-speaks-english the-cleaner|the-hand friendly|table-six the-only-one|robin the-old-friend the-reunion
aisle-nine the-traffic-stop|suspicious-person witness table-nine|the-fourteen man-on-the-train|pass-the-potatoes the-interpreter|elevator-out public-comment|long-sleeves the-group-chat
the-hotline one-drink row-f|after hotel-bar|the-flinch through-the-wall clearing-the-house|the-town-hall|the-kid-you-were highlight-reel|opening-night`
    .split('\n')
    .map(w => w.split('|').map(d => d.split(' ')));
/** What day `d` was, before the program could be changed. */
export const oldDay = (d: number): string[] => (restDay(d) ? [] : WRITTEN[weekOfDay(d)]?.[(d - 1) % 7] || []);
const HOME: Record<string, number> = {};
WRITTEN.forEach((w, i) => w.forEach((L, k) => L.forEach(id => (HOME[id] = i * 7 + k + 1))));
/** The last day belongs to this one. */
export const FINALE = 'opening-night';
/**
 * The very first simulation, by what the player picked: easy, quick to get into, and clearly about that. Never the
 * second part of a story.
 */
export const OPENER: Record<string, string> = {
  '': 'the-cartwheel',
  temper: 'upstairs',
  partner: 'the-dishes',
  kids: 'the-cartwheel',
  family: 'the-recipe',
  friends: 'shes-fine',
  work: 'weekend-four',
  no: 'you-said-maybe',
  honest: 'forty-dollars-over',
  bias: 'where-are-you-from',
  grief: 'shes-fine',
  money: 'the-check',
};

/**
 * The player's own life, as far as the program needs to know. When you're switched into somebody else, it doesn't
 * matter.
 */
export interface Home {
  partner: boolean;
  kids: boolean;
}
export const needsPartner = (s: any) =>
  !s.playing && (s.role === 'partner' || s.cast.some((c: any) => c.id === 'remy'));
export const needsKids = (s: any) =>
  !s.playing && (s.role === 'parent' || s.cast.some((c: any) => c.id === 'dot' || c.id === 'cal'));
export function cardsOf(scenes: any[], aims: string[], home: Home): Card[] {
  const V = versions(scenes),
    known = new Set<string>(scenes.map(s => s.id));
  const cards = scenes.map((s): Card => {
    const fits = fitsOf(s),
      last = s.id !== FINALE && ((!home.partner && needsPartner(s)) || (!home.kids && needsKids(s))),
      lives = s.id === FINALE ? {} : livesOf(s, V[s.id]);
    if (last) fits.push('later');
    return {
      id: s.id,
      min: s.minutes || (s.quick ? 2 : 5),
      level: s.level || 1,
      quick: !!s.quick,
      group: groupOf(s),
      fits,
      lives,
      soft: s.id === FINALE ? {} : meanwhile(s, lives),
      cast: s.cast.map((c: any) => c.id).filter(isRegular),
      story: s.story?.name ? s.story : undefined,
      wants: s.id === FINALE ? [] : wantsOf(s, known),
      home: HOME[s.id] || 0,
      mine: !last && aims.some(a => fits.includes(a)),
      last,
    };
  });
  // If most of a story is practice for later, the rest of it goes along: the part where you're Cal comes between the
  // ones where he's your son.
  for (const c of cards) {
    const parts = c.story && !c.last ? cards.filter(x => x.story?.name === c.story!.name) : [];
    if (parts.filter(x => x.last).length > parts.length / 2)
      Object.assign(c, { last: true, mine: false, fits: [...c.fits, 'later'] });
  }
  return cards;
}

/** Themes in the order they come when nobody asked for anything else. */
const USUAL = [
  'notice',
  'temper',
  'listen',
  'honest',
  'partner',
  'kids',
  'family',
  'friends',
  'grief',
  'work',
  'bias',
  'strangers',
];
/** Between them these cover every simulation, so they're never left out. */
const NEEDED = ['partner', 'kids', 'family', 'friends', 'work', 'strangers'];
/** If there aren't enough easy ones about something to fill a week, it shares the week with one of these. */
const COMPANY: Record<string, string[]> = {
  grief: ['listen', 'notice', 'honest'],
  money: ['honest', 'no'],
  bias: ['strangers', 'notice'],
  no: ['honest', 'temper'],
  friends: ['notice', 'listen'],
  family: ['listen', 'friends', 'notice'],
  partner: ['listen', 'honest'],
  temper: ['notice', 'listen'],
  honest: ['notice', 'work'],
  kids: ['listen', 'temper'],
  work: ['honest', 'notice'],
  strangers: ['bias', 'notice'],
  notice: ['listen'],
  listen: ['notice'],
};
/**
 * A theme (or a few) for each of `weeks` weeks. What the player picked comes first and comes back, and the rest follows
 * in the usual order. `first` is true when these are the first weeks of the program, where nothing heavy is allowed
 * yet.
 */
export function themesFor(aims: string[], cards: Card[], home: Home, weeks = WEEKS_LONG, first = true): string[][] {
  const A = aims.filter(a => THEMES[a] && !(a === 'partner' && !home.partner) && !(a === 'kids' && !home.kids)),
    n = A.length < AIMS.length - 1 ? A.length : 0,
    all = [['all']],
    room = weeks - 1;
  if (room < 1) return all;
  // Practice for later gets the weeks at the end, as many as it needs. The last week takes some of it too.
  const minutes = (L: Card[]) => L.reduce((a, c) => a + c.min, 0),
    week = minutes(cards) / weeks,
    late = minutes(cards.filter(c => c.last)) / week - 0.5;
  const end = Array.from({ length: Math.max(0, Math.min(Math.ceil(late), Math.floor(room * 0.6))) }, () => ['later']);
  const front = room - end.length,
    need = Math.ceil(cards.length / weeks) - 1,
    used = new Set<string>();
  /**
   * About how many of these can share week `w` without two versions of somebody's life in it. What the week is mainly
   * about comes first. In the very first week the harder ones only count half, because it should be mostly easy ones.
   */
  const fill = (keys: string[], w: number, take = false) => {
    const L: Card[] = [],
      own = (c: Card) => +c.fits.includes(keys[0]) + (keys.length > 1 && c.mine ? 1 : 0);
    let n = 0;
    for (const c of cards
      .filter(c => !c.last && !used.has(c.id) && (c.level < 3 || !first || w > 1) && keys.some(k => c.fits.includes(k)))
      .sort((a, b) => own(b) - own(a) || a.level - b.level)) {
      if (n >= need * 1.3) break;
      if (!L.some(x => twoLives(x, c))) {
        L.push(c);
        n += first && !w && c.level > 1 ? 0.5 : 1;
      }
    }
    if (take) L.slice(0, need).forEach(c => used.add(c.id));
    return n;
  };
  /** One other theme for company, if there isn't enough to fill the week: the one that helps the most. */
  const enough = (keys: string[], w: number) => {
    let L = keys.slice();
    if (L.length < 2 && fill(L, w) < need * 1.15) {
      const best = (COMPANY[keys[0]] || []).map(k => ({ k, n: fill([...L, k], w) })).sort((x, y) => y.n - x.n)[0];
      if (best) L = [...L, best.k];
    }
    fill(L, w, true);
    return L;
  };
  // What they picked: the first two or three weeks, and after that every other week until it's used up.
  const h = Math.ceil(n / 2),
    mine =
      n === 0
        ? []
        : n === 1
          ? [[A[0]], [A[0]]]
          : n === 2
            ? [[A[0]], [A[1]], A]
            : n === 3
              ? [
                  [A[0], A[1]],
                  [A[2], A[0]],
                  [A[1], A[2]],
                ]
              : [A.slice(0, h), A.slice(h), A.slice(0, h), A.slice(h)];
  const others = USUAL.filter(
      k => !A.includes(k) && !(k === 'partner' && !home.partner) && !(k === 'kids' && !home.kids),
    ),
    out: string[][] = [];
  let rest = others.slice();
  for (const m of mine.slice(0, front)) out.push(enough(m, out.length));
  const left = () => cards.filter(c => c.mine && !used.has(c.id)).length,
    must = rest.filter(k => NEEDED.includes(k)).length;
  let again = n ? Math.max(0, Math.min(3, front - out.length - must, Math.round(left() / need))) : 0;
  const slots = front - out.length - again;
  for (const k of ['notice', 'listen', 'honest', 'temper', 'grief', 'bias'])
    if (rest.length > slots) rest = rest.filter(x => x !== k);
  const themes = rest.map(k => [k]);
  while (themes.length > slots && themes.length > 1) {
    const a = themes.shift()!;
    themes[0] = [...a, ...themes[0]];
  } // a short plan: themes share weeks
  for (let k = 0; themes.length || again > 0; k++) {
    if (out.length >= front) break;
    if (again > 0 && (k % 2 || !themes.length)) {
      again--;
      out.push(enough(mine[Math.floor(k / 2) % mine.length], out.length));
    } else if (themes.length) out.push(enough(themes.shift()!, out.length));
  }
  while (out.length < front) out.push(enough([NEEDED[(out.length * 4 + 1) % NEEDED.length]], out.length));
  return [...out, ...end, ...all];
}

// ---------- the calendar ----------
export const TEST_DAYS = [1, 30, 60, 90];
/** In part two the big moments ask for your own words first, and in part three all of them do. */
export const ACTS = [
  { n: '1', name: 'Getting into it', from: 1, to: 30 },
  { n: '2', name: 'Your own words', from: 31, to: 60 },
  { n: '3', name: 'No hints', from: 61, to: 90 },
];
export const actOf = (d: number) => ACTS.find(a => d >= a.from && d <= a.to) || ACTS[2];
/** Week 0 to 12 in the program, and on from there after day 90. */
export const weekOf = (d: number) => (d > 90 ? Math.floor((d - 1) / 7) : weekOfDay(d));
export const isDark = (d: number) => (d > 90 ? d % 7 === 0 : restDay(d));
/** The simulations planned for a day. */
export const scenesOf = (d: number): string[] => ninety().days[d] || [];
/** The day a simulation is planned for, or was played on. 0 if it isn't in the ninety days. */
export const dayOf = (id: string): number => ninety().at[id] || 0;
/** What a week is about. */
export const themeOf = (w: number): Theme => themeName(ninety().themes[w] || ['all'], aims());
export const UNGRADED = new Set([
  'the-traffic-stop',
  'the-hand',
  'the-only-one',
  'the-interpreter',
  'elevator-out',
  'visiting-hours',
]);
