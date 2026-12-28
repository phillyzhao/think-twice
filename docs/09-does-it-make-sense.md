# Does it make sense?

The player tested version 2 and said: *"some of the conversations still don't make logical sense or maybe i'm not engaged
in the situation."* Both are true, and they are the same problem. Each line sounded real on its own, but played in a row
they skip steps, hint instead of saying, and never tell the player what they're deciding.

**The test for every simulation: somebody half-watching, on their first try, never goes "wait, what?"** Not once, on any
path, whatever they picked.

Read it the way it's played, not the way it's written:

```
node scripts/read.mjs <id>              # complete run-throughs that use every option and every {if} between them
node scripts/read.mjs <id> --notes      # the same, with the feedback after each choice
```

The `.txt` file hides the problems, because all four reactions sit neatly next to each other. The run-through shows them.

## What goes wrong (all of these were in the game)

1. **The question isn't a question.** 783 of our 809 prompts were lines like "He noticed the phone." or "Nobody's moving."
   The player gets four answers and has no idea what's being asked.
   → Every `?` prompt says what's going on in plain words and then asks: "He just said he hates you. **What do you say?**"
   "She has to drive an hour to give a mom her son's shoes back. **What do you say?**" "The car's still rolling. **What do
   you do?**" One or two short sentences. Name the problem, don't hint at it. HOLD and LOOK prompts too: "It got quiet.
   Can you let it be quiet for a minute?"
2. **The next line only follows from one of the options.** He goes ice cold ("Okay. Cool. Good talk."), and the very next
   shared line is him being sorry. She yells, and two seconds later she's making coffee. After every `--`, read the next
   three lines straight after *each* reaction. If one of them doesn't fit, fix it with an `{if}` line, a bridge ("Neither
   of you says anything for a while. Then..."), some time passing, or by moving the line into the options it fits.
3. **The facts change.** You let him keep his phone, and then it's lying on the counter. You call the store from your car,
   and the next second you're inside it. She said yes to a ride, and the ending says she never went. Track who has what,
   who knows what, who's in the room, what time it is, and what was agreed, on every path. If a choice makes something
   true, set a flag and use it.
4. **The ending ignores what you did.** Every ending has to follow from the player's choices, and the player should be able
   to say why they got it. Decide it with flags about what happened first, and relationship points second.
5. **Mystery words.** "If you're not on, it just keeps going without you." What is "it"? Anything called *it, that, this,
   he, she, they, the thing* must have been named in the last couple of lines. New names get introduced the first time:
   "Jonah, his best friend."
6. **Nobody says why.** She yells "Don't touch it!" and we never find out what or why. When somebody blows up, goes quiet,
   apologizes or suddenly tells you something personal, the reason has to be on screen, right before or right after.
7. **You have to be a detective.** A story about a baker that is secretly about her own fall, a symbol, a callback to
   something said once five minutes ago. Real people playing a game miss that. Say it. "Are you talking about the baker,
   or about you?" Subtext is fine in a person's *voice*; it's not fine for the *facts*.
8. **The game makes the big decision for you.** "You just took his phone" is the interesting choice, and the player didn't
   get to make it. Never narrate the player doing or saying something important. Make it the first choice.
9. **You don't know why you should care.** Two new lines in the header fix most of this (below).
10. **An option that can't be said right now.** "Well, why didn't you just tell me?" after he told you. Options can have an
    `{if}` now.
11. **The other person answers something else.** The reaction has to answer what the option *meant*. Players also type their
    own words, so it must still work if they said the same thing differently.
12. **Everybody recovers instantly.** If you were cruel in the last choice, it still shows in the next beat. One `{if}` line
    is usually enough: "{hurt} She doesn't sit back down."

## New in the script format

```
before: What's happened so far. 2 to 4 short sentences: who they are to you, what led up to this, why it matters today.
goal: One sentence that starts with "You want". What you're hoping to get out of this.
```

Both are shown before the simulation starts and in the "What's going on?" panel during it. `before` can give background the
scene doesn't have to explain anymore, but the scene itself must still make sense to someone who skipped it. Don't spoil
the turn. If you're somebody else in this one (`playing:`), `before` says who you are: "You're Farah. You're 29..."

Options can be conditional, and at least 3 have to be left on every path:

```
{!asked} * "Well, why didn't you just tell me that?" <blame>
```

## How to fix one

1. Run `node scripts/read.mjs <id> --notes`. Read each run-through start to finish as a player who's hearing this for the
   first time. Write down every "wait, what?", every spot where you don't know what's being asked, and every spot where
   you stop caring.
2. Fix the script. Usually that is: every prompt, `before` and `goal`, a handful of bridges and `{if}` lines, one or two
   reactions, the way the ending is picked. Sometimes a beat has to be rewritten. If the whole premise is confusing, change
   the premise and keep the idea.
3. Make the player's choices matter more. At least twice per simulation, somebody should bring up something you did
   earlier ("You said five minutes, and then you never came back out").
4. Run `read.mjs` again and read it again, all of it. Repeat until there's nothing left. Then `node scripts/check.mjs <id>`
   must show 0 errors and no warnings you can fix.

**Keep what works.** Spoken lines by the characters are recorded, so a line you don't touch costs nothing and a line you
change has to be recorded again. Change a spoken line only when it's part of the problem, and never just to make it
different. Narration, options, notes and prompts are free. Keep the id, title (unless it's a riddle), region, role, level,
cast, place and the main idea. Keep it about the same length: 4 to 6 decisions, 90 to 170 lines.

Everything in `08-how-people-talk.md` still applies: plain, modern, run-on, nobody says anything wise. Clear does **not**
mean stiff. "So his dad's just gone?" is clear. "I am upset because my father has departed" is not how anybody talks.

## The picture has to say the same thing

You're writing for a stage, and the player sees it. "She's in the bathtub with the curtain closed" doesn't work if she's standing in the
hallway in front of you. Neither does a friend who texts you at 11 p.m. and is somehow next to your bed.

* Somebody is in the room from the start if they do or say anything there before the next change of place. If the story brings them in later,
  write `[NAME enter]`. When it says they leave, write `[NAME exit]`, or they'll stand there through the ending.
* Put the pose **before** the narration that describes it: `[DOT sit]`, then `> She's sitting at the table.`
* On the phone: `call`. Texting: `texts`. Behind a door or a curtain: `unseen`. Asleep or in bed: `lie`. On the floor: `ground`.
* When time jumps ahead in the same place, clear out whoever isn't part of the next bit.
* Don't write colors, clothes or things in people's hands unless they're really there. The room can't show a casserole.

`node scripts/whos-there.mjs` and `node scripts/picture.mjs` find most of these on every path without opening the game. `scripts/strip.mjs <id>`
takes a picture of every line.

## Parenting simulations

The player is a parent, and told us: *"putting strict rules and grounding your kid isn't the best way to go about
things ... you should warn people that and honestly even let it be something they actively choose."* And: *"add something
where it sees your parenting style and with that uses situations within your parenting style to help you."*

So in every simulation where the player is the parent (`role: parent`, not the ones where you play the kid):

* **Punishing is always the player's choice, never ours.** If the old version started with the kid already grounded or the
  phone already taken, start earlier.
* **Strict isn't the right answer.** Being firm is fine when it comes with warmth and a reason. Taking things away,
  grounding, threats and speeches should score low, and the note says why in a friendly way. So should giving in and
  checking out. Usually the best answer asks first, stays calm, and keeps one clear limit.
* **`caution:`** goes in the header of every simulation where grounding or punishing is one of the options. One to four plain
  sentences that say it's usually not the best way and that they can still choose it. See `i-hate-you`.
* **Four styles.** The game knows how the player tends to parent, from a short quiz and from what they pick:
  `strict` (lots of rules, not much talking), `easy` (easygoing: lots of love, "no" turns into "maybe"), `away` (hands-off:
  tired, busy, lets it go), `steady` (warm, and means it). Never make fun of any of them.
  * Tag every option that shows a style, at the end of its `=` line: `= limits 1, calm 0; cal -3; +took, ^strict`. Tag most
    options in most choices. Leave out the ones that don't say anything about style.
  * In the setup, one line for each style, so the situation is *theirs*: `{style_strict} > Last time this happened, you
    grounded him for two weeks. It worked for nine days.` These come from what a parent like that would really have done
    before. The scene must also work with none of the four (the player skipped the quiz).
  * Once or twice later, the kid reacts to the kind of parent they've got: `{style_strict & took} CAL tired: You always go
    straight to taking stuff.`
  * Four header lines, `strict:` `easy:` `away:` `steady:`, one or two sentences each: what a parent like that should watch
    out for *in this situation*, and one thing to try. They're shown before and after. Friendly, specific, no lecture.
* **Evidence you may cite** in `why:` (besides the list in `06-scene-format.md`): Pinquart 2017, a review of 1,435 studies: warm
  parents with clear rules who gave kids a say had kids with slightly fewer behavior problems, and harsh control went with more. It goes both ways.
  Talwar and Lee 2011: 3- and 4-year-olds at a school that **hit** kids lied more after breaking a rule than kids at a school that used time-outs
  (94% against 56%), and were better at it. That's about hitting, **not about grounding**, so never use it against grounding. Stattin and Kerr 2000: parents
  mostly know what their teenagers are up to because the kids tell them, not because they check. AAP 2018 (the American Academy of Pediatrics): yelling at
  kids or shaming them barely works in the short run and doesn't work in the long run. The same doctors suggest short, calm consequences. These show what
  goes together, not proof of what causes what, so say "went with", not "causes".
