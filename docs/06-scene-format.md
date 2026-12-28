# Writing a simulation

This is a 3D life simulation for adults. The player walks into a normal place, somebody says something, and they pick what
to say or type their own. People react, it has consequences, and afterwards the player gets feedback and can rewind.

**Read `08-how-people-talk.md` first.** It decides how every word in here should sound. **Then `09-does-it-make-sense.md`,** which decides whether anybody can
follow it, **`13-lean-in.md`,** which decides whether anybody cares, and `12-one-life.md`, which says what's true about everybody. Then read two finished ones.

## Rules that aren't about words

1. **Every option is something a decent, tired person might really say.** No villain option, no saint option. At least one
   wrong option should be the one the *player* would have picked.
2. **The best option must not always be the longest, the softest, or the most therapist-like.** Sometimes it's a joke, a flat
   "no", toast, or nothing.
3. **Two good options are fine.** Score them close and let them lead to different good moments.
4. **Reactions are 1 to 3 lines and answer what the option meant,** not its exact words, because players also type their own.
5. **Consequences carry.** Set 2 or 3 flags and use every one of them later.
6. **Two to four endings** decided by relationship scores and flags. None is "you win".
7. American setting and spelling.
8. **When the player is the target** of racism, harassment or illness: no option prevents it, and notes never blame them.
9. **Hard limits.** No slurs. No explicit sex. Nothing sexual involving anyone under 18, at all. No methods of suicide or
   self-harm. No graphic violence. No real politicians or parties.

## The people (keep them consistent)

* **REMY**, your partner, 30s, teaches seventh-grade science. Funny when tired, goes quiet when hurt. The player picks
  he or she, so **always** use tokens: `{he} {him} {his} {hisp}`(his/hers) `{himself} {He} {His} {husband}`. Never write
  "he", "she", "wife" for Remy, Sasha or Quinn outside a token. Remy's father was Arthur (retired mailman, pickles,
  radio, lawnmowers). Remy's mother is Gloria. Remy has a brother.
* **DOT**, daughter, 7. Literal, determined, bargains like a lawyer. **CAL**, son, 15. Dry, private, kinder than he
  lets on. Both call the player `{Parent}` (becomes Mom or Dad).
* **MOM**, late 60s, warm and evasive. **DAD**, 72, retired electrician, talks about things instead of feelings.
  **NICO**, younger brother, 27, charming, drinks. **VAL**, older sister, 41, organized, does everything, resents it.
  **GLORIA**, Remy's mother, 64, generous, opinionated. **RAY**, uncle, 66, beloved, says terrible things.
* **DEV**, oldest friend, 32, jokes as armor. **THANDI**, friend, 34, public defender, Black, blunt, loyal. **OSCAR**,
  friend, 38, runs a small restaurant, divorced from Bettina, always short of money. **MIRELA**, neighbor, 78, widow,
  came from Romania in 1981.
* **GWEN**, your manager, 52, brisk, fair, tired. **HOLLIS**, executive, 58, charming, careless with people.
  **FARAH**, 29, reports to you, best on the team, Muslim, wears hijab. **LUIS**, 36, reports to you, six years on the
  Harlow account. **BRAM**, 40, peer, confident, takes credit. **EMIKO**, 25, junior, quiet, exact, from Columbus.
  **TUNDE**, 35, sales, colleague and friend, Nigerian American, from Baltimore.
* Everyone else is an ensemble player with a name: `man woman officer nurse doctor teacher guard clerk customer
  landlord date teen kid barkeep baby avatar`. Example: `woman(Amina: hijab)`, `man(Walter: old beard coat)`.
  `date(Sasha)` and `date(Quinn)` use the same he/she tokens as Remy. `avatar(You: home)` is a character who looks like
  the player (for scenes seen from the other side). Lines are written with the id in capitals: `MAN angry: ...`

Each one is one possible life, so facts may differ between scenes (Dad is alive in one, gone in another). Keep
personalities the same.

## Format

```
title: The Cartwheel
id: the-cartwheel                 (same as file name, content/scenes/the-cartwheel.txt)
region: cerebellum                (from the plan)
role: parent
level: 1                          (from the plan; level 3 needs a content note)
minutes: 5
skills: notice, empathy, candor   (3 or 4 the scene really trains)
cast: dot, man(Walter: old beard coat)
playing: tunde                    (only when the player is switched into somebody else)
set: backyard, golden, clear      (place, time, weather)
notes: none                       (or a plain content note)
logline: One sentence that makes someone want to play it.
before: What's happened so far, in 2 to 4 short sentences.
goal: You want ... (one sentence)
whatif: In this one, ...           (only if something big is different from the main life. See 12)
story: Farah | 2                   (only if it's part of a story: its name, and which part)
quick: yes                         (a two-minute one: one person, one moment, two decisions)
caution: (parenting only) that grounding and strict rules usually aren't the best way. See 09.
strict: / easy: / away: / steady: (parenting only, all four) what a parent like that should watch for here
principle: Praise what they did   (a short plain name for the idea)
why: One to three sentences on why it works. Cite only from the approved list below, or cite nothing.
takeaway: One line to remember.
mission: One small thing to do in real life today.
ifthen: When X happens | I will Y
help: 988                         (only if relevant: 988 ed dv samhsa maternal rainn trevor gambling alz childhelp vets resolve)
---
== start
DOT excited: Did you see it?      start with a voice or a sound, not with narration
SPARE DOT                         what the main person says when the player types something that isn't one of the options. All seven, short, in their voice, true at any point
rude hurt: That's mean.           (swearing at them, insults)
huh confused: What?               (nonsense, "um", "test")
nice happy: Okay!                 ("are you okay?", "good job", "I love you")
ask confused: I don't know.       (a question the story has no answer to)
joke annoyed: I'm being serious!
off confused: What are you talking about?
quiet confused: Hello?            (they type nothing, or "I don't say anything")
--
> Narration.
[show cake table]                 puts a thing in the room. [hide cake] takes it away. [show phone hand DOT] puts it in somebody's hand
[door slam]                       also [door open] and [door close]. People open and close it by themselves when they come and go. [CAL exit slam]
(wide)                            camera: wide, close DOT, two DOT, push DOT, over DOT, low
[DOT hips]                        pose
DOT excited: A spoken line.       NAME mood: text
DEV to THANDI angry: Don't.       said to somebody else in the room. They turn to each other
[remember showed_up]              something other simulations can bring up later. Every flag you set can be, too: {the_cartwheel:laughed}
GUT laugh | cheer | fix | freeze  first instinct, one per scene, just before the most important choice. 1 to 4 words each.
?key What do you say?             the one decision this simulation is about. Exactly one on every path. It asks for the player's own words first, and it decides the ending
?type What do you say?            a choice. The prompt says what's going on and asks something. "?type" asks the player to type first. "?9" gives nine seconds.
* "What the player says." <ask>   option with a <move>. Quotes if spoken, no quotes if done.
  ~ other ways | to say it | short   2 to 5 paraphrases a player might type
  = empathy 3, notice 2; dot +2; +asked      skill scores 0 to 3; relationship change; set a flag (-flag clears it); ^strict = parenting style
  DOT warm: Reaction.
  # The note.
  -> beat_name                    optional jump
{!asked} * "Why didn't you say?" <blame>   only offered if that's true. At least 3 options must be left on every path
*! Say nothing. <wait>            the "!" marks what happens when the clock runs out. Timed choices need one.
--                                ends the options; everything after is shared by all of them
{asked} DOT proud: Only if the flag is set.      also {!asked}  {dot>=3}  {asked & dot>=3}  {style_strict}
                                  from other simulations: {i_hate_you:took}  {did_the_call}  {good_the_loan}  {poor_the_loan}  {close_remy}  {far_remy}
{outlive~twenty} REMY tired: You said twenty years.      only if the player really used that word. Somebody who types says it their own way, so never quote an option without this.
                                  And one for everybody else: {outlive & !outlive~twenty} REMY tired: You said I'd be fine.
{dot>=3} -> warm                  conditional jump; first match wins
-> cold

LOOK 2 What do you notice about her?   pick up to 2 details (add "| Those two" to change what the button says). "!" marks the telling ones. 4 to 7 details, each with a note.
* The casserole is still wrapped. ! @dish      @what it's about: a thing that was shown, or face hands body clothes room light sound said
  = notice 2; +saw_food
  # Note.

HOLD 8 Can you just stay next to {him} for a minute?   press and hold for 8 seconds
                                  if it isn't about staying quiet, add what to call it: HOLD 8 Keep typing. | You kept going. | You stopped. | Stop typing
held:
  = calm 3; remy +1
  REMY crying: ...
  # Note.
left:
  = calm 1
  > ...
--

CALC The question, with the numbers in it. | 7.5 ~0.1 | mL      answer, optional tolerance, unit
right:
  = number 3; +dose_ok
  > ...
wrong:
  = number 0; +dose_off
  > ...
  # The working, shown to everyone: 240 / 160 = 1.5, and 1.5 x 5 = 7.5.
--

[sound doorbell]  [music tender]  [light night]  [weather rain]  [set hospital night]  [wait 2]
LATER: What happened after.
END Title of this ending
```

A beat runs top to bottom. After an option's reaction the scene continues after `--`. If a beat ends without a jump it
runs into the next beat in the file.

**Lists.** Skills, heart: `notice empathy calm candor limits repair perspective courage`; mind: `reasoning memory number
language space speed focus judgment`.
Moves: `validate ask reflect stay comfort praise-work praise-person honest fix minimize joke mock dismiss blame defend
apologize own boundary refuse confront escalate withdraw comply deflect inform act invite disclose lecture interrogate
appease lie wait`.
Moods: `neutral warm happy excited proud amused playful hopeful relieved calm thoughtful curious confused surprised
shocked nervous anxious afraid embarrassed ashamed guilty sad hurt crying grieving numb tired annoyed angry furious cold
contempt disgust suspicious stern sarcastic pleading jealous pained drunk bored flirty smug`.
Poses: `call` is somebody on the other end of the phone and `texts` is somebody texting you (both appear as a hologram, and it ends with `exit`; no `enter` needed), `unseen` is somebody you can hear but not see, behind a door or a curtain (they can say lines without walking in; it ends with `enter`), `speaker` is somebody you only hear, out of somebody else's phone, `carry` is holding three full glasses, `phone` is a person in the room who is on a call, `text` is looking at the screen, `floor` lies down on the floor, `ground` sits on it, `counter` is up on the kitchen counter, `onbed` stands on the bed.
`stand sit floor ground counter onbed lean armscrossed hips slump headdown coverface cry hugself shrug point reach phone text turnaway turnback
kneel lie laugh wave clap pace drink flinch nod shakehead slam think holdbaby write drive jump hug enter exit call texts unseen carry closer back shades noshades`. (`shades` puts sunglasses on somebody, even before they come in, and `noshades` takes them off.)

Poses that show what a "What do you notice?" detail says. They all stay until that person's next pose:

| Line | What you see |
| --- | --- |
| `[DOT face happy]` | only the face changes, any mood from the list above, nobody says anything |
| `[WOMAN lookdown]` | eyes on the floor, the arms keep doing what they were doing (`headdown` also moves the arms, and ends after a few lines) |
| `[REMY read]` | holds up what's in their hands and looks at it |
| `[THANDI holdout]` | holds what's in their hands as far away as the arms go |
| `[NICO coverup]` | the other hand lies flat on top of the mug |
| `[DOT handbehind]` | one hand behind the back |
| `[DOT holdseat]` | sits and holds on to the edge of the chair |
| `[AVATAR rubeyes]`, `[MAN choke]` | tired eyes; both hands at the throat, bent over |
| `[REMY asleep]` | lies down with closed eyes. In a car or on a chair the head drops. The next line or pose wakes them up |
| `[MAN leanover]` | sits and leans way over the table, across from the other person |
| `[MAN sitalone]` | takes the chair at a table where nobody else sits (the break room in "The New Guy") |
| `[GUARD far]` | the other end of the room, `closer` or `stand` brings them back |
| `[REMY between DOT]` | a step in front of Dot, but you still see most of her |
| `[MAN holdwrist WOMAN]`, `[WOMAN footup]` | he's got her by the wrist; she's got one foot up against the nearest big thing |
| `[MAN wet]`, `[REMY wetsleeve]` | a big wet spot on the shirt; one wet sleeve. These two last for the rest of that place |

Sets: `livingroom kitchen bedroom kidroom backyard porch street carpark car office meeting bossoffice breakroom bar
hotelbar restaurant cafe hospital waitingroom nursing chapel park classroom field bus train platform store stage hallway empty`.
Times: `morning day golden dusk evening night`. Weather: `clear rain snow fog`.
Cars roll by default: `[car park]` stops the street going past, `[car drive]` starts it again.
Sounds, all of them real recordings. Doors and phones: `doorbell knock door slam keys creak footsteps phone (somebody calls you) calling (you call somebody, it's ringing) buzz`.
Around the house: `kettle microwave dishes water sizzle pour clink (glasses, a toast) glass (it breaks) drawer chair clock (ticking) alarm (an alarm clock) smokealarm vacuum flush tv zipper paper bass (loud
music next door) muffled (voices through a wall)`. People and animals: `baby kids (playing outside) laugh (a whole group) cheer (a group, "surprise!") applause crowd (talking) cough sneeze heartbeat dog cat`.
Out and about: `siren horn brakes crash carstart cardoor train thunder fireworks splash (into a pool) whistle (a referee) camera`. Work, school, stores: `typing printer elevator (its ding) register monitor
bell (one ding: a counter, a timer, a bus stop button) shopbell schoolbell churchbell`.
Music: `tender` close, late at night. `warm` somebody you've known forever. `light` a normal day. `playful` kids, teasing. `hopeful` it's going somewhere. `after` the drive home, the next morning. `quiet` hardly
there, for talks where music would be in the way. `uneasy` something's off. `tense` it's about to blow up. `dark` serious and heavy. `grief` somebody's gone. `none`. It follows the sync meter by itself, so one
or two changes per simulation are plenty.
Things for `[show]`: `crib baby cake casket cages suitcase backpack coat bag shoes boxes flowers gift envelope papers laptop phone book plate dish pizza bottles beer wine coffee pills inhaler vape ball bike dog cat fishtank tv console guitar piano microphone podium crowd hospitalbed monitor wheelchair walker cane policecar brokenglass spill candle tree balloons tools printer whiteboard trophy photo mirror clock keys money receipt ring letter newspaper hat umbrella toy blanket pillow mess dishes stroller crash runner
van calendar sign jar pan mug basket pie teddybear babyhat medicine bowl note openbag openbook hammer trashbag jacket foil hook clipboard twobeers drawer muddyshoes sleeper wineglass mail can bareplace chart mailbox map crackers salad breadbasket tablet puzzle octopus`
(`tree` is a Christmas tree; `crash` and `runner`, somebody running past, are made of points of light). Places for them: `table counter floor left right back front wall bed
hand outside sink`, and `near NICO`, on the table right in front of somebody (without a table, a small one comes with it).
Words on a note, a sign, a mug, a whiteboard, an envelope or papers go in quotes: `[show note counter "BACK/AT 6"]`, with a slash for a new line. What a simulation always needs (Pilar's sign, the 214) is in `src/three/says.ts`, and so is
which version of a thing or a room it means: an octopus cake, muddy shoes, the bunk bed in two pieces.
Looks: `she he hijab old young little beard glasses bald cap suit coat hoodie uniform apron scrubs robe vest home dress gray black
brown blond red white long short curly bun dark tan light wheelchair heavy thin me`.

## Size

5 to 6 interactive moments (at least 4 real `?` choices, plus a LOOK, HOLD or CALC where it earns its place). 4 options
is the norm. 90 to 170 lines. Use a LOOK in about a third of scenes and a HOLD in about a quarter. A quick one has two decisions, 35 to 60 lines, one person, one place.

**"What do you notice?" has to be true.** Everything a detail says is in the picture or was said a moment before, and nothing in the picture says the opposite. Take the picture and compare: `node scripts/looks.mjs <id>`.
If the moment is about something flat (a photo, a bill, a screen, a drawing), the player sees that thing up close. Those are drawn in `src/data/closeups.ts`, by the id of the simulation. Every detail has a spot there, and a
word from its text says which one, so if you change a detail, change the drawing too, and run `node scripts/closeups.mjs <id>`.

**The clock on the wall** follows the story: `> It's 9:21, and everybody's here except Luis.` sets it to 9:21. Without a time it shows a usual one for morning, day, evening or night.

## Approved evidence (for `why:` only)

You may cite these as (Name, year) and nothing else, and only for what they really showed. Say "went with" when it's a link, not a cause.

* **Gunderson 2013**: 53 children. Process praise at ages 1 to 3 went with liking challenge five years later.
* **Dazzi 2014**: asking about suicide does not raise suicidal thoughts.
* **Eyal 2018**: in 25 experiments, trying to imagine somebody's view didn't help. In the last one, some people got to ask, and that did. Never "25 experiments showed asking works".
* **Herrera 2018**: living it in first person in a VR headset stuck with people longer than imagining it. A regular screen did less. This game is a regular screen.
* **Huang 2017**: follow-up questions made strangers like each other more. Not kids, not customers, not partners.
* **Lieberman 2007**: in a brain scan, finding the word for the feeling on a photo of a face calmed the brain's alarm a little. Not your own feelings, not out loud.
* **Levenson and Gottman 1985**: one small study of 19 couples.
* **Gable 2004**: couples who get excited about each other's good news tend to be closer.
* **Lewicki 2016**: when people *rated* apologies, owning it counted the most and asking to be forgiven the least.
* **Kalla and Broockman 2020**: almost 7,000 voters. Swapping stories without judging lowered prejudice a little, for months. Arguing by itself did nothing.
* **Lai 2016**: quick bias fixes fade within days. **Sackett 2022**: structured interviews predict job performance best.
* **Fischer 2011**: each person is less likely to help when others are around, but that fades once it's clearly an emergency. **Philpot 2020**: on street cameras in three countries, somebody stepped in nine times out of ten.
* **Gollwitzer and Sheeran 2006**: if-then plans work. **Kross 2014**: talking to yourself as "you" steadies you under stress.
* **Balban 2023**: five minutes of long exhales a day lifted mood. **Fincham 2023**: in 400 people, slow breathing did no better than a pretend version.

Common knowledge without a citation is fine if you phrase it modestly.

## Finish

Run `node scripts/read.mjs <id> --notes` and read every run-through as a stranger. Then run `node scripts/check.mjs <id> <id> ...`
from the project root. Fix every ERROR. Then fix warnings: prompts that don't ask anything, unused flags, best option
longest, cliches, over-long lines, endings never reached.

## What players type

Every simulation has a second file, `content/typed/<id>.txt`. It's what the game has learned about typed answers: more ways to say each option, and what people say back to the things
that aren't an option. One block for each question, in the order of the script:

```
? The question, word for word
1 ~ is it over for good | u still seeing him       more ways to type option 1 (in the order of the script)
2 ~ who was it
REMY ashamed: Since October. So, like four months.  a reply. NAME mood: line, or * and what happens. Two steps at most
= +told_her                                         only when later lines would forget what they just typed: a flag the script already has
~ how long was it going on | when did it start      what it answers. Then the same question is asked again
```

The ways aren't made up at a desk. People who had never seen the options typed what they'd say, and then somebody who knew the whole script sorted it and wrote the replies.

* `node scripts/typed.mjs show <id>` prints the questions without the options, for the ones who type. Their lines go into `.work/typed/in/<letter>-<name>.txt`
* `node scripts/typed.mjs author <id>` prints the script and everything they typed, numbered. The sorting goes into `.work/typed/out/<id>.txt`, with numbers instead of the words
* `node scripts/typed.mjs write` makes the real files out of that, and `node scripts/typed.mjs check` looks at all of them
* `node scripts/extra/typed_test.mjs left-out` says how good it is: it sorts with two of the three writers and tests with the third

When a question changes in the script, its block here has to change too. The build stops if a question isn't there anymore. A question without a block still works, just not as well.
A reply never changes anything: nobody agrees, leaves or gives in, because every option can still be picked after it.
