/**
 * What people type when something's going on, and what that means for the simulations.
 *
 * Every simulation has a card: its title, what it's about, its content note, and a few tags (@role:boss @with:luis @skill:repair @region:insula).
 * `say` is what the player might type. `has` is what the card says when a simulation really is about that, and `near` when it only touches it.
 * Nothing in here names a simulation, so a new one is found as soon as it exists. `node scripts/flows.mjs find` checks
 * a hundred real phrases against all this (scripts/find-phrases.mjs).
 */
export interface Topic {
  id: string;
  /** People count a little less than what's going on. */ who?: boolean;
  say: RegExp;
  has: RegExp;
  near?: RegExp;
}

const WHO: Omit<Topic, 'who'>[] = [
  {
    id: 'boss',
    say: /\b(boss(es)?|manager|supervisor|ceo|higher ?ups?|director|management)\b/,
    has: /@role:colleague.*@with:gwen\b/,
    near: /@with:(gwen|hollis)\b/,
  },
  {
    id: 'coworker',
    say: /\b(co-?workers?|colleagues?|team ?mates?|(people|someone|somebody|guy|woman) at work|the office)\b/,
    has: /@role:(colleague|boss)/,
  },
  {
    id: 'employee',
    say: /\b(employees?|my (team|staff|crew)|reports? to me|works? for me|direct reports?|managing people|(being|new) (a )?(boss|manager)|someone i manage)\b/,
    has: /@role:boss/,
  },
  {
    id: 'customer',
    say: /\b(customers?|clients?|customer service|retail)\b/,
    has: /@with:customer|\bcustomer/,
    near: /@with:clerk/,
  },
  {
    id: 'partner',
    say: /\b(husband|wife|spouse|partner|boyfriend|girlfriend|bf|gf|fianc[eé]e?|marriage|married|my relationship|significant other|roommates? with my)\b/,
    has: /@role:partner/,
    near: /@with:remy/,
  },
  {
    id: 'ex',
    say: /\b(my ex|exes|ex-? ?(wife|husband|boyfriend|girlfriend)|divorced?)\b/,
    has: /\bex-(wife|husband)|divorce|break up with|affair/,
  },
  {
    id: 'kid',
    say: /\b(kids?|child|children|son|daughter|parenting|step ?(son|daughter|kids?)|my (boy|girl)s?|(bad|good|better|terrible|worst) (parent|mom|dad|mother|father)|as a parent)\b/,
    has: /@role:parent|@role:partner.*@with:(dot|cal)\b/,
    near: /@with:(dot|cal)\b/,
  },
  {
    id: 'small',
    say: /\b(toddlers?|preschoolers?|little (ones?|kids?)|(two|three|four|five|six|seven|2|3|4|5|6|7)[ -]?(year|yr)s?[ -]?olds?)\b/,
    has: /@role:parent.*@with:(dot|kid)\b/,
    near: /@role:parent/,
  },
  {
    id: 'teen',
    say: /\b(teen(s|ager|agers|age)?|tweens?|high ?school(er)?s?|adolescents?|(thirteen|fourteen|fifteen|sixteen|13|14|15|16|17)[ -]?(year|yr)s?[ -]?olds?)\b/,
    has: /@role:parent.*@with:cal\b/,
    near: /@with:(cal|teen)\b/,
  },
  {
    id: 'baby',
    say: /\b(bab(y|ies)|newborn|infant|new (mom|dad|parents?)|postpartum|maternity|paternity)\b/,
    has: /@with:baby|new parent|postpartum/,
    near: /\bbaby\b/,
  },
  {
    id: 'mom',
    say: /\b(moms?|mothers?|mum|mommy|mama)\b(?! ?-?in-? ?law)/,
    has: /@with:mom\b|\byour mom\b/,
    near: /@role:child/,
  },
  {
    id: 'dad',
    say: /\b(dads?|fathers?|papa|daddy|my old man)\b(?! ?-?in-? ?law)/,
    has: /@with:dad\b|\byour dad\b/,
    near: /@role:child|\b(their|his|her|remy's) dad\b|death of a parent/,
  },
  {
    id: 'parents',
    say: /\b(my parents?|folks|(aging|elderly|old) parents?|parents (are|getting|keep|want|won'?t))\b/,
    has: /@role:child|@with:(mom|dad)\b/,
    near: /aging parent|parents (are|who)/,
  },
  {
    id: 'inlaws',
    say: /\b(in-? ?laws?|(mother|father|parents|sister|brother)[ -]in[ -]law)\b/,
    has: /@with:gloria|mom has been staying with you/,
  },
  { id: 'sister', say: /\bsisters?\b(?! ?-?in-? ?law)/, has: /@with:val\b/, near: /@role:sibling/ },
  { id: 'brother', say: /\bbrothers?\b(?! ?-?in-? ?law)/, has: /@with:nico\b/, near: /@role:sibling/ },
  {
    id: 'siblings',
    say: /\b(siblings?|brothers? and sisters?|sisters? and brothers?)\b/,
    has: /@role:sibling|@with:(val|nico)\b/,
  },
  {
    id: 'family',
    say: /\b(family|relatives?|uncles?|aunts?|cousins?|thanksgiving|holidays?|christmas)\b/,
    has: /@with:ray\b|thanksgiving|sunday lunch|family party/,
    near: /@role:(child|sibling)/,
  },
  {
    id: 'friend',
    say: /\b(friends?|friendships?|bff|bestie|budd(y|ies)|pals?)\b/,
    has: /@role:friend/,
    near: /@with:(dev|thandi|oscar)\b/,
  },
  {
    id: 'date',
    say: /\b(dates?|dating|tinder|hinge|bumble|crush|situationship|single|ghost(ed|ing)?|seeing someone|flirt(s|ed|ing)?|likes me)\b/,
    has: /@role:date|flirting|@with:date\b/,
  },
  { id: 'neighbor', say: /\b(neighbou?rs?|next door)\b/, has: /\bneighbor/ },
  {
    id: 'stranger',
    say: /\b(strangers?|random (guy|person|man|woman)|(guy|man|woman|person|somebody|someone) (on|at|in) the (street|bus|train|store|bar|subway|road))\b/,
    has: /@role:citizen/,
    near: /@region:motor/,
  },
  {
    id: 'police',
    say: /\b(police|cops?|officers?|pulled over|arrest(ed)?|911)\b/,
    has: /@with:officer|police|call 911|pulled over/,
  },
  { id: 'doctor', say: /\b(doctors?|nurses?|hospital)\b/, has: /@with:(doctor|nurse)\b|hospital/ },
];

const WHAT: Topic[] = [
  // ----- anger, fights, making up
  {
    id: 'yelling',
    say: /\b(yell(s|ed|ing)?|scream(s|ed|ing)?|shout(s|ed|ing)?|angry|anger|mad|furious|temper|rage|snapped|snap(s|ping)? at|los(e|ing|t) (it|my temper)|blow(s|ing)? up|blew up|pissed|humiliat\w+)\b/,
    has: /\byell|scream|shout|furious|\bmad\b|slammed|humiliat|blamed you/,
    near: /@skill:calm|@region:amygdala/,
  },
  {
    id: 'myanger',
    say: /\b((i'?m|i am|i get|when i|i got) (so |too |always |really )?(angry|mad|get mad|get angry)|my (anger|temper|rage)|i (yell(ed)?|snap(ped)?|lost it|lose it|scream(ed)?)|(stay|staying|calm(ing)?) (calm|down)|control myself|no patience|los(e|ing) (my )?patience)\b/,
    has: /about to start yelling|scared of how mad|slammed (your hand|a door)|you got mad|frightens a child|you're writing back|out of his truck|really loud fight|road rage|you've got nothing left/,
    near: /@skill:calm/,
  },
  {
    id: 'badparent',
    say: /\b((bad|terrible|awful|worst|good|better) (parent|mom|dad|mother|father)|(parent|mom|dad)(al)? guilt)\b/,
    has: /scared of how mad|slammed your hand|frightens a child|you have a phone|you've got nothing left|you're hearing about it/,
  },
  {
    id: 'fighting',
    say: /\b(fight(s|ing)?|fought|argu(e|es|ed|ing|ments?)|conflicts?|bicker(ing)?|keep fighting|confront\w*|disagree\w*)\b/,
    has: /\bfight|argument|arguing|yelling at|shouting|don't agree|won't talk to each other|same fight/,
    near: /@region:(cingulate|amygdala)/,
  },
  {
    id: 'sorry',
    say: /\b(sorry|apologi[sz]e|apology|apologies|make (it )?up (to|for|with)|make amends|forgiv\w+|i (messed|screwed|fucked) up|my fault|i was wrong|i hurt)\b/,
    has: /@skill:repair.*(\bused the worst|you slammed|you were wrong|and you didn't|\bsorry\b)|sorry|apolog/,
    near: /@skill:repair/,
  },
  {
    id: 'hurt',
    say: /\b(hurt(s)? (me|my feelings)|betray(ed|al|s)?|let me down|behind my back|made fun of me|embarrassed me|disappointed)\b/,
    has: /he doesn't know you're upset|told everybody|left off|nobody told you|behind your back/,
    near: /@skill:candor.*@role:friend|@role:friend.*@skill:candor/,
  },
  {
    id: 'estranged',
    say: /\b(estranged?|no contact|(not|aren'?t|don'?t|won'?t|stopped) (talk(ing)?|speak(ing)?)( to (me|each other))?( anymore)?|cut (me |him |her |them )?off|reconnect(ing)?|haven'?t (talked|spoken))\b/,
    has: /walked out|won't talk to each other|who left|favorite was|you keep telling her it's fine|fighting over/,
    near: /@role:sibling|@region:hippocampus/,
  },

  // ----- love
  {
    id: 'breakup',
    say: /\b(break(ing)? ?-?up|broke up|breakups?|dump(ed|ing)?|end(ing)? (it|things) with|split(ting)? up|separat(ed|ion|ing)|leav(e|ing) (him|her|them|my (husband|wife|partner|boyfriend|girlfriend)))\b/,
    has: /break up|hasn't texted you back/,
    near: /@role:date|affair|divorce/,
  },
  {
    id: 'cheating',
    say: /\b(cheat(s|ed|ing|er)?|affairs?|unfaithful|infidelity|trust issues|sexting|texting (someone|somebody|another)|tempt(ed|ation))\b/,
    has: /affair|cheat|texted .{0,20} a heart|closeness that somebody/,
    near: /\bporn|jealous/,
  },
  {
    id: 'theirs',
    say: /\b(should i (tell|say)|(is|he's|she's) cheating on (him|her|them)|(tell|telling) (him|her|them|my friend) (that )?(he|she|they))\b/,
    has: /about cheating/,
  },
  {
    id: 'jealous',
    say: /\b(jealous(y)?|env(y|ious)|compar(e|ing|ison)|everyone else (has|is)|behind in life|fomo)\b/,
    has: /jealous|you didn't get|new kitchen|sound more impressive|feeling worse and worse/,
    near: /@region:(precuneus|occipital).*@role:self|dream job/,
  },
  {
    id: 'ghosted',
    say: /\b(ghost(ed|ing|s)?|left on read|(won'?t|doesn'?t|didn'?t|hasn'?t|not|stopped) (text|texted|texting|answer|answering|call|calling)( me)?( back)?)\b/,
    has: /hasn't texted|texted you back|stopped answering|can't stop checking your phone/,
    near: /@role:date/,
  },
  {
    id: 'sex',
    say: /\b(sex(ual)?|intima(cy|te)|libido|sexless|porn|consent|making out|hook(ed|ing)? up)\b/,
    has: /\bsex\b|intimacy|\bporn|making out|about consent|the talk with your|about asking first/,
  },
  {
    id: 'wantkids',
    say: /\b((want|wants|having|have|try(ing)? for|start(ing)?) (kids|a baby|children|a kid|a family)|child ?-?free)\b/,
    has: /having (a kid|kids)|about having kids/,
  },
  {
    id: 'movein',
    say: /\b(mov(e|ing) in( together)?|live together|living together|long distance|relocat\w+|new city|move for (my|his|her|their) job)\b/,
    has: /moving in together|big job in|only room for one|belongs to both of you/,
    near: /staying with you/,
  },
  {
    id: 'wedding',
    say: /\b(weddings?|best man|maid of honor|bridesmaid|groom|bride|rehearsal dinner)\b/,
    has: /wedding/,
  },

  // ----- home and kids
  {
    id: 'chores',
    say: /\b(chores?|dishes|clean(ing)?( up)?|house ?work|laundry|mess(y)?|trash|nag(s|ging)?|mental load|around the house|(helps?|lifts a finger|does (anything|nothing)) (out )?(at home|with the (house|kids))|do everything (myself|around here|at home))\b/,
    has: /dishes|dirty pan|chores|on strike/,
    near: /kitchen/,
  },
  {
    id: 'tantrum',
    say: /\b(tantrums?|melt ?-?downs?|throw(s|ing)? a fit|misbehav\w+|(won'?t|doesn'?t|never) listen(s)?|disrespect\w*|talk(s|ing)? back|acting out)\b/,
    has: /melt ?-?down|tantrum|screaming on the floor|under the kitchen table|calling you back|on strike/,
    near: /@role:parent.*@with:(kid|dot)\b/,
  },
  {
    id: 'bedtime',
    say: /\b(bed ?time|go to (bed|sleep)|nightmares?|monsters?)\b/,
    has: /supposed to be asleep|nightmare|closet/,
  },
  {
    id: 'school',
    say: /\b(school|teachers?|principal|suspended|detention|grades?|home ?work|classmates?|report card|fail(ed|ing|s)? (a |the |his |her |my |their )?(\w+ )?(class|test|exam|quiz|course))\b/,
    has: /\bschool|math problem|teacher|\bson's d\b/,
    near: /finals/,
  },
  {
    id: 'hitting',
    say: /\b(hit(s|ting)?|bit(es|ing)?|push(ed|es|ing)|punch(ed|ing)?|fight(ing)? at school|bull(y|ied|ying|ies))\b/,
    has: /hit a kid|hit another|been laughed at|bull(y|ied)/,
  },
  {
    id: 'quit',
    say: /\b(quit(s|ting)? (piano|soccer|a sport|sports|lessons|the team|band)|gives? up on|losing (a )?game|lost the game|bad at sports)\b/,
    has: /wants to quit|just lost nine/,
  },
  {
    id: 'phones',
    say: /\b(phones?|screen ?time|screens|scroll(ing)?|social media|instagram|tiktok|video ?games?|gaming|ipad|tablet|(always|constantly) online)\b/,
    has: /still on his phone|you have a phone|going through your phone|group chat|staring at it|phone at dinner/,
  },
  {
    id: 'privacy',
    say: /\b(privacy|(go(es|ing)?|went|gone|look(s|ed|ing)?) (through|at|in) (my|his|her|their) (phone|stuff|room|texts?|messages?|e?mails?)|(read(s|ing)?|check(s|ed|ing)?) (my|his|her|their) (phone|texts?|messages?|e?mails?|diary|journal|dms?)|snoop(ed|ing)?|spy(ing)?|nudes?|private photos?|leaked)\b/,
    has: /going through your phone|private photo|you read it/,
  },
  {
    id: 'comingout',
    say: /\b(gay|lesbian|bi(sexual)?|queer|trans(gender)?|non-? ?binary|pronouns?|c(o|a)m(e|ing) out|lgbtq?\+?)\b/,
    has: /likes a boy|comes out to|goes by "they/,
    near: /@with:cal.*consent|consent.*@with:cal/,
  },
  {
    id: 'food',
    say: /\b((not|isn'?t|stopped|won'?t) eat(ing)?|eating disorder|anorexi\w+|bulimi\w+|body image|weight|diet(ing)?|skinny)\b/,
    has: /bathroom scale|stopped eating|buying lunch/,
  },
  {
    id: 'step',
    say: /\b(step ?-?(dad|mom|father|mother|parents?|son|daughter|kids?|child(ren)?|family)|blended family|(partner|boyfriend|girlfriend|husband|wife)'?s (kids?|son|daughter|child))\b/,
    has: /partner's kid|not my mom/,
  },
  { id: 'adoption', say: /\b(adopt(ed|ion|ing)?|birth (mom|mother|parents?)|foster)\b/, has: /adopted/ },
  { id: 'party', say: /\b(birthday( party)?|nobody (came|showed up))\b/, has: /birthday party/ },
  { id: 'fever', say: /\b(fever|sick (kid|child|baby|son|daughter)|medicine|dose)\b/, has: /fever|the dose/ },
  {
    id: 'crybaby',
    say: /\b((won'?t|doesn'?t|never) stop crying|crying baby|colic|at the end of my rope)\b/,
    has: /baby's been screaming|crying baby/,
  },

  // ----- work
  {
    id: 'raise',
    say: /\b(raises?|salary|under ?paid|paid less|pay (gap|raise|rise)|(un)?fair pay|promot(ed|ion)|negotiat\w+ (my )?(pay|salary|offer))\b/,
    has: /ask for a raise|make less than|in raises|promotion|do the same job for/,
  },
  {
    id: 'credit',
    say: /\b(tak(e|es|ing) credit|took credit|credit for|st(eal|ole|eals|ealing) my (idea|ideas|work))\b/,
    has: /like it was his|for something luis did|presented your work/,
    near: /\bbram\b|cut off/,
  },
  {
    id: 'review',
    say: /\b(reviews?|feedback|critici[sz]\w+|evaluation|performance)\b/,
    has: /yearly review|coworkers said about you|missed his third deadline|say something nice|every time luis was late/,
    near: /@region:broca.*@role:boss/,
  },
  {
    id: 'late',
    say: /\b(always late|late (to|for) work|show(s|ing)? up late|missed? deadlines?|slacking|not doing (his|her|their) job|lazy (coworker|employee))\b/,
    has: /was late|third deadline/,
    near: /@role:boss/,
  },
  {
    id: 'firing',
    say: /\b((have|need|had|how|going) to (fire|let)|fir(e|ing) (someone|somebody|him|her|an? \w+)|let(ting)? (someone|somebody|him|her|them|people) go|terminate)\b/,
    has: /you have to fire|losing their job|lay ?off|laid off/,
    near: /@role:boss.*@region:(broca|prefrontal)/,
  },
  {
    id: 'jobloss',
    say: /\b(laid ?-?off|lay ?-?offs?|lost my job|(got|was|been|getting) fired|unemploy\w+|redundan\w+|severance)\b/,
    has: /laid off|layoffs|losing (a|their) job|losing their jobs/,
  },
  {
    id: 'hatejob',
    say: /\b((hate|dread|miserable at|sick of|can'?t stand) (my |going to |this )?(job|work)|toxic (job|workplace|boss|work))\b/,
    has: /still at work|weekends, and your manager|quit in september|yelling at .*@role:colleague/,
  },
  {
    id: 'onmycase',
    say: /\b(on my (case|back)|pick(s|ed|ing)? on me|micro-? ?manag\w+|never good enough for|treats? me like)\b/,
    has: /said about you|weekends, and your manager|blamed you|write down a number|yelling at .*@role:colleague/,
    near: /@role:colleague.*@with:gwen/,
  },
  {
    id: 'toomuch',
    say: /\b(over ?-?time|over ?-?work\w*|extra (work|shifts?|hours)|weekends?|too much work|work-?life|say(ing)? no|boundar(y|ies)|people[ -]pleas\w+|push ?over|walk(s)? all over me)\b/,
    has: /weekends, and your manager|one more little thing|still at work/,
    near: /@skill:limits|say no\b/,
  },
  {
    id: 'burnout',
    say: /\b(burn(ed|t|ing)? ?-?out|exhaust(ed|ion|ing)|stress(ed|ful)?|overwhelmed|(so|too|always) tired|drained|worn out|no energy|cry(ing)? at work)\b/,
    has: /burned out|exhaust|crying in front|nothing left|haven't been doing okay/,
    near: /@region:brainstem/,
  },
  {
    id: 'meeting',
    say: /\b(meetings?|interrupt(ed|s|ing)?|talk(ed|s|ing)? over( me)?|cut off|speak(ing)? up|nobody listens)\b/,
    has: /cut off|in this meeting|in front of (twelve|fourteen|thirty) people|nobody's saying anything/,
  },
  {
    id: 'quitjob',
    say: /\b(quit(ting)? (my|his|her|the) job|resign\w*|new job|job offers?|counter ?-?offer|start(ing)? a business|best (employee|person) (is leaving|quit))\b/,
    has: /quit in september|quit his job|best person on your team|offered a big job|dream job|person quits/,
  },
  {
    id: 'hiring',
    say: /\b(hir(e|ing)|interview(s|ing)?|candidates?|r[eé]sum[eé]s?|culture fit)\b/,
    has: /interview|résumé|culture fit/,
  },
  {
    id: 'wrongwork',
    say: /\b(fraud|unethical|whistle ?-?blow\w*|illegal|cover(ing)? (it )?up|brib(e|ed|ery|es)|falsif\w+|safety|report(ing)? (my )?(boss|company))\b/,
    has: /look fake|playoff tickets|safety number|write down a number|fraud/,
  },
  {
    id: 'mistake',
    say: /\b((big |huge |made a )?mistake(s)?|(i|she|he) broke (it|something)|blame(d|s)? (me|for))\b/,
    has: /might be her fault|too much in change|you were wrong|blamed you/,
  },
  {
    id: 'newguy',
    say: /\b(new (guy|girl|person|coworker|hire|employee)|eats? (lunch )?alone)\b/,
    has: /new guy|first day|lunch by himself/,
  },
  {
    id: 'complaint',
    say: /\b(complain(s|ed|ing|t|ts)?|refund|angry customer|bad service)\b/,
    has: /furious|blew up|yelling about his son/,
    near: /@with:customer/,
  },

  // ----- money
  {
    id: 'money',
    say: /\b(money|broke|debts?|bills?|loans?|lend(ing)?|lent|borrow(ed|ing|s)?|owes?|owed|afford|credit cards?|budget|financ\w+|savings|split(ting)? the (bill|check|rent)|venmo|expensive)\b/,
    has: /\bmoney|\$\d|credit card|owes you|debt|thousand dollars|can't afford|\bloan\b|dollars too much|bill for/,
    near: /@region:(parietal|orbital)/,
  },
  {
    id: 'lending',
    say: /\b(lend(ing)?|lent|borrow(ed|ing|s)?|owes? me|loan(ed)? (to )?(a |my )?(friend|brother|sister|family)|money (with|between|and) friends?|friends? and money)\b/,
    has: /ask you for money|owes you|dollars from you|split it|sixty dollars/,
  },
  {
    id: 'debt',
    say: /\b(debts?|i owe|credit cards?|can'?t pay|broke|behind on (rent|bills))\b/,
    has: /hidden debt|credit card bill|emergency fund|dollars from you/,
  },
  {
    id: 'haggle',
    say: /\b(car (dealer(ship)?|salesm[ae]n)|dealerships?|haggl\w+|sales(man|person)|buy(ing)? a car|bargain(ing)?)\b/,
    has: /salesman|test-drove/,
  },
  {
    id: 'landlord',
    say: /\b(landlords?|rent(al|ing)?|apartments?|tenants?|mold|repairs?|evict\w+|won'?t fix)\b/,
    has: /landlord/,
  },
  {
    id: 'inherit',
    say: /\b(inherit(ance|ed)?|(the|a|my (dad|mom|father|mother)'?s) will|left (me|her|him) (the|everything|nothing)|parents'? house|estate)\b/,
    has: /left your sister|inheritance|cleaning out their house/,
  },
  {
    id: 'honesty',
    say: /\b(too much change|found (money|a wallet)|keep it|honest(y)?|do the right thing)\b/,
    has: /forty dollars too much|isn't true|write down a number|playoff tickets/,
  },

  // ----- body, loss, hard nights
  {
    id: 'death',
    say: /\b(die(s|d)?|dying|death|dead|passed(?! (over|out|up|by|the|my))( away)?|grie(f|ve|ving|ved)|funerals?|mourn(ing)?|lost (my|a|someone|somebody|his|her|their)|widow(er|ed)?|condolences?|eulog(y|ies)|miss (him|her|them)|killed)\b/,
    has: /\bdied|dying|\bdeath|grief|funeral|now he's dead|parents who have died/,
    near: /@region:insula/,
  },
  {
    id: 'unheard',
    say: /\b(doctors?|nurses?|hospital|medical|clinic)\b.*\b(serious(ly)?|listen(s|ed|ing)?|believe[sd]?|dismiss(ed|es|ive)?|in my head|gaslight\w*)\b/,
    has: /doctor thinks|doctor who thinks/,
  },
  {
    id: 'forgot',
    say: /\b(forgot|missed|forgetting)\b.{0,30}\b(anniversary|birthday|day|date)\b/,
    has: /forgot what day/,
  },
  {
    id: 'sick',
    say: /\b(sick|ill|illness|cancer|biopsy|diagnos(is|ed)|surgery|chemo(therapy)?|tumou?r|terminal|hospice|test results?)\b/,
    has: /biopsy|diagnosis|really sick|is dying|very sick parent/,
    near: /@with:(doctor|nurse)\b/,
  },
  {
    id: 'dementia',
    say: /\b(dementia|alzheimer'?s?|(doesn'?t|don'?t|can'?t) (remember|recogni[sz]e) me|memory loss|losing (her|his) memory|(keeps|started) forgetting)\b/,
    has: /dementia/,
    near: /starting to forget|aging parent|third time in a week/,
  },
  {
    id: 'aging',
    say: /\b(aging|ageing|elderly|getting (old|older)|nursing homes?|assisted living|care ?-?giv\w+|shouldn'?t (be )?driv(e|ing)|take (away )?(the|his|her) keys)\b/,
    has: /aging parent|dementia|talk to him about driving|place for her to live|very sick parent|starting to forget/,
    near: /@role:child/,
  },
  {
    id: 'miscarriage',
    say: /\b(miscarr\w+|pregnan(t|cy)|infertil\w+|ivf|still ?-?born|lost (the|our|a|her) baby)\b/,
    has: /miscarriage|pregnancy/,
  },
  {
    id: 'pet',
    say: /\b(dogs?|cats?|pets?|hamsters?|puppy|kitten|vet|put(ting)? (him|her|it|our dog|my dog|the dog) down)\b/,
    has: /\bdog\b|hamster|the vet/,
  },
  {
    id: 'suicide',
    say: /\b(suicid\w+|(kill|hurt|harm)(ing)? (myself|himself|herself|themselves)|end (my|his|her|their) life|(don'?t|doesn'?t|didn'?t) want to (live|be here|be alive)|want(s)? to die|self-? ?harm)\b/,
    has: /suicid|giving his stuff away/,
  },
  {
    id: 'depressed',
    say: /\b(depress\w+|hopeless|numb|(not|isn'?t|aren'?t|ain'?t) (okay|ok|doing (well|okay|good))|mental health|therap(y|ist)|empty inside|sad all the time|so sad)\b/,
    has: /low mood|haven't been doing okay|hasn't been okay|says she's fine|postpartum depression/,
    near: /suicid|@region:insula/,
  },
  {
    id: 'anxious',
    say: /\b(anxi\w+|panic(king|ky)?|nervous|worr(y|ied|ying|ies)|over ?-?think\w*|spiral\w*|racing thoughts|can'?t (breathe|calm down|relax))\b/,
    has: /panic attack|says she's dying|can't sleep|waiting it out|no idea if/,
    near: /@region:brainstem|@skill:calm.*@role:self/,
  },
  {
    id: 'sleep',
    say: /\b((can'?t|cannot|not|don'?t|trouble) sleep(ing)?|insomnia|awake|3 ?a\.?m\.?|middle of the night|up all night|sleepless)\b/,
    has: /can't sleep|asleep upstairs and|three in the morning|baby's finally asleep|1:20 in the morning/,
    near: /@region:brainstem|in the morning/,
  },
  {
    id: 'addict',
    say: /\b(alcohol\w*|drink(s|ing|er)?( too much)?|drunk|sober|sobriety|addict\w*|drugs?|relaps\w+|rehab|pills|weed|recovery|hung ?over|aa)\b/,
    has: /a lot to drink|(drinks|drinking) (a lot|too much)|heavy drinking|\bdrunk|sobriety|newly sober|had a drink in|relapse|alcohol/,
    near: /@with:nico\b/,
  },
  { id: 'vape', say: /\b(vap(e|es|ing)|smok(e|es|ing)|nicotine|juul|cigarettes?)\b/, has: /\bvape|nicotine/ },
  { id: 'gamble', say: /\b(gambl\w+|bet(s|ting)?|casinos?|poker|slot machines?|lottery)\b/, has: /betting|gambling/ },
  {
    id: 'abuse',
    say: /\b(abus\w+|domestic violence|bruis(e|es|ed|ing)|(hits|beats|hit|hurts|chokes) (her|him|them|me)|controlling|afraid of (him|her|my (husband|wife|boyfriend|girlfriend|partner)))\b/,
    has: /being hurt by her husband|by the wrist|long sleeves/,
  },

  // ----- out in the world
  {
    id: 'racism',
    say: /\b(racis(t|m)|racial(ly)?|prejudiced?|bigot\w*|discriminat\w+|stereotyp\w+|xenophob\w+|islamophob\w+|immigrants?|hijab|micro ?-?aggressions?|profil(ed|ing)|where (are you|i'?m) from|follow(ed|ing|s) .{0,24}(store|shop)|people like me)\b/,
    has: /racist|racism|black (woman|man|driver)|\bhijab|immigrants|culture fit|where (she's|are you) from|speaks english|suspicious for|religion at work|keeps following/,
    near: /@region:tpj/,
  },
  {
    id: 'onlyone',
    say: /\b(only (one|woman|man|black|person)( (like me|of color))?|token|don'?t (fit in|belong)|outsider|stand(ing)? out)\b/,
    has: /singled out|only one in the room|culture fit|where she's from|use a wheelchair|make it complicated/,
  },
  {
    id: 'politics',
    say: /\b(politic(s|al|ally)|vot(e|ed|es|ing)|elections?|immigration|conspiracy|news)\b/,
    has: /who he voted for|about immigrants/,
    near: /racist joke/,
  },
  { id: 'joke', say: /\b((racist|offensive|sexist|mean|bad) jokes?|jokes? about)\b/, has: /racist joke/ },
  {
    id: 'faith',
    say: /\b(religio\w+|pray(er|ers|ing|s)?|church|mosque|synagogue|faith|muslims?|jewish|christians?)\b/,
    has: /\bpray|religion|muslim|hijab/,
  },
  { id: 'disability', say: /\b(wheel ?chair|disab\w+|accessib\w+|deaf|blind)\b/, has: /wheelchair/ },
  {
    id: 'harass',
    say: /\b(harass\w*|grop(ed|ing)|touch(ed|es|ing) me|creep(y|s)?|inappropriate|unwanted|assault\w*|stalk\w*|cat ?-?call\w*|hit(s|ting)? on me|metoo|won'?t leave me alone)\b/,
    has: /unwanted touch|hand on your back|harassment|by the wrist|yelling at a woman/,
    near: /goes quiet in the middle|humiliated/,
  },
  {
    id: 'emergency',
    say: /\b(chok(e|es|ing)|cpr|first aid|heimlich|emergency|ambulance|passed out|collapsed)\b/,
    has: /choking|chokes|on the ground at the/,
  },
  {
    id: 'bystander',
    say: /\b(by ?-?stander|step(ping)? in|do something|stand(ing)? up for|nobody (helps|helped|does|did)|intervene|witness(ed)?|saw (someone|somebody|a))\b/,
    has: /nobody's (helping|saying)|everybody's looking at their phones|somebody else is gonna help|you saw a|people are looking right/,
    near: /@region:motor/,
  },
  {
    id: 'road',
    say: /\b(road rage|cut (me|him|her) off|traffic|honk(ed|ing)?|bad drivers?|pulled over|car accident)\b/,
    has: /cut him off|pulled over|out of his truck/,
  },
  { id: 'homeless', say: /\b(homeless|panhandl\w+|beggars?|unhoused)\b/, has: /homeless/ },
  { id: 'barfight', say: /\b(bar fight|starting a fight|wants to fight)\b/, has: /spilled a beer|out of his truck/ },

  // ----- you
  {
    id: 'speech',
    say: /\b(public speaking|speech(es)?|present(ing|ations?)|toast|stage fright|microphone|eulogy|talk(ing)? in front of)\b/,
    has: /giving the toast|at the microphone|talk to everyone|supposed to read it|speech about/,
  },
  {
    id: 'social',
    say: /\b(small talk|(don'?t|dont|didn'?t) know (any ?one|any ?body|a soul)|know no ?-?one|social(ly)? (anxiety|awkward\w*)|awkward|new people|networking|shy|introvert\w*|at a party|parties|reunion)\b/,
    has: /party where you don't know|high school reunion|small talk|ate? lunch by himself|eaten lunch by himself/,
    near: /company party|work party|@region:faces/,
  },
  {
    id: 'leftout',
    say: /\b(left ?-?out|exclud(ed|ing)|not invited|(didn'?t|never) invite(d)? me|without me|lonely|loneliness|no friends|ignored|alone)\b/,
    has: /nobody told you|not one kid|lunch by himself|where you don't know anybody/,
  },
  {
    id: 'reading',
    say: /\b(read(ing)? (people'?s?|someone|somebody|the room|faces|signals|signs)|can'?t (tell|read)|mixed signals|what (she|he|they) (really )?(means?|thinks?|wants?)|body language|social cues)\b/,
    has: /@region:faces|says she's fine|no idea if you're right/,
  },
  {
    id: 'failure',
    say: /\b(fail(ed|ure|ing|s)?|ashamed|shame|embarrass\w*|regrets?|loser|(not|never) good enough|worthless|imposter|(hate|beat(ing)?) myself( up)?|insecure|self-? ?(esteem|worth|doubt)|confidence)\b/,
    has: /ashamed|beat yourself up|something dumb you said|didn't get|sound more impressive|you were wrong|feeling worse/,
    near: /@region:precuneus/,
  },
  {
    id: 'praise',
    say: /\b(compliments?|prais(e|ed|ing)|good news|can'?t take a compliment|proud of)\b/,
    has: /something nice about your work|big promotion|cartwheel/,
  },
  {
    id: 'putoff',
    say: /\b(procrastinat\w+|put(ting)? (it|things|stuff|everything) off|motivation|unmotivated|last minute|(can'?t|cannot) (start|get started)|lazy|discipline)\b/,
    has: /putting it off|haven't started it/,
    near: /@region:striatum.*@role:self/,
  },
  {
    id: 'identity',
    say: /\b(who (am i|i am)( anymore)?|lost myself|no hobbies|nothing for (me|myself)|identity|just a (mom|dad)|mid-?life)\b/,
    has: /just for you|who were you before/,
    near: /@region:precuneus/,
  },
  {
    id: 'helpask',
    say: /\b(ask(ing)? for help|need help|hate asking)\b/,
    has: /haven't been doing okay|ask you for money/,
    near: /@skill:courage.*@role:friend/,
  },
  {
    id: 'fixing',
    say: /\b((just )?listen(ing)?( better)?|give(s|ing)? advice|fix(ing)? (it|everything|people'?s problems)|venting|be there for|support(ive|ing)?|comfort(ing)?|what (do i|to) say to)\b/,
    has: /how to fix it|says she's fine/,
    near: /@region:(auditory|insula)/,
  },
  {
    id: 'lying',
    say: /\b(l(ie|ies|ied|ying)|liars?|dishonest|(the )?truth|secrets?|hid(e|es|ing)|sneak\w*|caught (him|her|them))\b/,
    has: /says it was the wind|begged her not to|let something slip|just fell out of|says she walked into|you've been saying|isn't true|\blie\b|didn't mean to tell|never told you|hidden debt|you want the truth|somebody didn't mention|hearing about it .{0,30}from somebody/,
    near: /still haven't told/,
  },
  {
    id: 'trust',
    say: /\b(tell(s)? me (nothing|anything)|(doesn'?t|won'?t|never|stopped) (tell(s|ing)?|talk(s|ing)? to) me|shuts? (me )?out|open(s|ing)? up|(tell|talk)s? to me anymore)\b/,
    has: /let something slip|from somebody else's mom|begged her not to|says he's fine|says she's fine/,
    near: /@region:auditory/,
  },
];

export const TOPIC: Topic[] = [...WHO.map(t => ({ ...t, who: true })), ...WHAT];

/** What each drill is good for, in the words people use. A new drill without a line here is still found by its name and description. */
export const DRILL_WORDS: Record<string, RegExp> = {
  maths: /\b(math\w*|arithmetic|mental math|numbers|calculat\w+|percent\w*|tip(ping)?|multiply|times tables?)\b/,
  line: /\b(math\w*|estimat\w+|numbers|guess(ing)? sizes)\b/,
  problems: /\b(math\w*|word problems?|numbers)\b/,
  series: /\b(math\w*|patterns?|sequences?|logic|puzzles?|iq)\b/,
  matrices: /\b(patterns?|logic|puzzles?|iq|reasoning|intelligen\w+)\b/,
  relations: /\b(logic(al)?|reasoning|iq)\b/,
  deduce: /\b(logic(al)?|puzzles?|clues?|reasoning|sudoku)\b/,
  codebreaker: /\b(puzzles?|games?|codes?|mastermind|logic)\b/,
  nback: /\b(memory|(can'?t|cannot) (focus|concentrate)|concentrat\w+|brain training)\b/,
  spans: /\b(memory|remember (things|numbers))\b/,
  palace: /\b(memory|memori[sz]\w+|remember\w*|forget\w*|study(ing)?|lists?|exams?)\b/,
  names: /\b(names?|(remember|forget)\w* (people|who|faces|names)|meeting people)\b/,
  turn: /\b(spatial|rotat\w+|directions|parking|shapes?|3d)\b/,
  fold: /\b(spatial|shapes?|origami|fold\w*)\b/,
  quick: /\b(attention|reaction( time)?|fast(er)?|notic\w+ things|driving|(can'?t|cannot) focus)\b/,
  symbols: /\b(speed|fast(er)?|quick(er)?|think faster|slow)\b/,
  ink: /\b(focus\w*|concentrat\w+|distract\w*|attention|adhd)\b/,
  hold: /\b(impuls\w+|self-? ?control|stop myself|think before|focus\w*|adhd|blurt\w*)\b/,
  switch: /\b(multi-? ?task\w*|focus\w*|concentrat\w+|attention)\b/,
  bandit: /\b(gambl\w+|risk\w*|decisions?|luck|choices?)\b/,
  faces: /\b(faces?|expressions?|read(ing)? people'?s?|emotions?|autis\w+|body language|social cues)\b/,
  cues: /\b(what (to|do i) say|conversations?|respond|comeback|social skills|small talk)\b/,
  under:
    /\b(sarcas\w+|hints?|what (they|he|she) (really )?means?|passive aggressive|read(ing)? (people|faces|between)|between the lines|social cues)\b|\bread(ing)? people'?s/,
  minds:
    /\b(perspective|other people'?s|point of view|empath\w+|what (they|people|others) think|read(ing)? (people|minds|faces))\b/,
  better:
    /\b(how (do i|to) (say|word|tell)|wording|say it (better|nicely)|polite\w*|apologi[sz]e|apology|say(ing)? sorry|feedback)\b/,
  exact: /\b(feelings?|emotions?|(new|right|more) words?|vocabulary|name (what|my))\b/,
  reframe:
    /\b(negative thoughts?|overthink\w*|anxi\w+|worst case|catastroph\w+|calm down|worr\w+|stress\w*|spiral\w*)\b/,
  vocab: /\b(vocab\w*|(new|big|more|learn\w*) words?|words|english|sat)\b/,
  reading:
    /\b(read(ing)?( comprehension| faster| more)?(?! (people|faces|minds|someone|the room|between))|books?|comprehension|learn\w* (new )?words)\b/,
  argument:
    /\b(debat\w+|win(ning)? arguments?|fallac\w+|logic|persuad\w+|critical thinking|fake news|misinformation)\b/,
  confidence: /\b(over ?confiden\w+|how sure|(am i|being) (right|wrong)|judg\w+|trivia|facts)\b/,
  tools: /\b(think(ing)? (better|clearly)|bias(es)?|decisions?|critical thinking|mistakes in thinking|statistics)\b/,
  breath: /\b(breath\w*|calm( down)?|relax\w*|anxi\w+|panic\w*|stress\w*|meditat\w+|sleep\w*|angry|anger|heart rate)\b/,
};

/** The doors on the search page: the parts of a life, in the words people use for them. */
export const AREAS: { id: string; name: string; has: RegExp }[] = [
  { id: 'work', name: 'Work', has: /@role:(colleague|boss)/ },
  { id: 'love', name: 'Your partner', has: /@role:partner/ },
  { id: 'kids', name: 'Your kids', has: /@role:parent/ },
  { id: 'parents', name: 'Your parents', has: /@role:child|@with:(mom|dad|gloria)\b/ },
  { id: 'siblings', name: 'Brothers and sisters', has: /@role:sibling|@with:(val|nico)\b/ },
  { id: 'friends', name: 'Friends', has: /@role:friend/ },
  { id: 'dating', name: 'Dating', has: /@role:date|@with:date\b/ },
  { id: 'strangers', name: 'Strangers', has: /@role:citizen/ },
  {
    id: 'money',
    name: 'Money',
    has: /\bmoney|\$\d|credit card|owes you|debt|thousand dollars|dollars too much|ask for a raise|in raises|betting|salesman|left your sister|landlord/,
  },
  {
    id: 'loss',
    name: 'Loss and illness',
    has: /\bdied|dying|\bdeath|grief|funeral|now he's dead|have died|biopsy|diagnosis|really sick|dementia|miscarriage|pregnancy|sick child/,
  },
  {
    id: 'habits',
    name: 'Drinking and habits',
    has: /a lot to drink|drinking (a lot|too much)|\bdrunk|sobriety|newly sober|had a drink in|relapse|betting|\bvape|\bporn|still on his phone|you have a phone|haven't started it/,
  },
  {
    id: 'fair',
    name: 'Race, faith and fairness',
    has: /racist|racism|black (woman|man|driver)|\bhijab|immigrants|culture fit|where she's from|speaks english|suspicious for|religion at work|wheelchair|goes by "they|likes a boy|suspected of stealing|\bpray|two résumés|wrong person may be blamed|contempt/,
  },
  {
    id: 'you',
    name: 'Just you',
    has: /@role:self|haven't been doing okay|burned out|what you do that's just for you|laid off at ten|say something nice about your work|something nice about your work/,
  },
];

/** Somebody who types this may need more than a game. The page shows real help before anything else. */
export const REAL_HELP: [RegExp, string][] = [
  [
    /\b(suicid\w+|kill(ing)? myself|(want|wanna|going) to die|end (my life|it all)|(don'?t|dont) (want to|wanna) (live|be here|be alive|exist)|self-? ?harm\w*|hurt(ing)? myself|cut(ting)? myself)\b/,
    '988',
  ],
  [
    /\b((he|she|they|husband|wife|boyfriend|girlfriend|partner|ex) (hits|hit|beats|beat|chokes|choked|hurts|threatens|slapped|slaps) me|abusive (husband|wife|partner|boyfriend|girlfriend|relationship)|(i'?m|im) (scared|afraid) of (him|her|my (husband|wife|boyfriend|girlfriend|partner|ex))|being abused|domestic violence)\b/,
    'dv',
  ],
  [/\b(raped?|sexual(ly)? assault\w*|molest\w*|forced me to)\b/, 'rainn'],
  [
    /\b((i'?m|im|i am) (an )?(alcoholic|addict(ed)?)|(can'?t|cant) stop (drinking|using)|overdos\w+|i relapsed)\b/,
    'samhsa',
  ],
  [
    /\b((can'?t|cant) stop gambling|gambling (problem|addiction)|lost (everything|it all) (gambling|betting))\b/,
    'gambling',
  ],
  [/\b(postpartum|hate my baby|hurt my baby|shake (my|the) baby)\b/, 'maternal'],
  [/\b(eating disorder|anorexi\w+|bulimi\w+|making myself throw up|starving myself)\b/, 'ed'],
  [
    /\b(hit my (kid|child|son|daughter|baby)|scared i('?ll| will) hurt my (kid|child|son|daughter|baby)|child abuse)\b/,
    'childhelp',
  ],
];
