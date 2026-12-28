# Drill content packs

Between the simulations, the player does short drills. These files hold their questions: `content/packs/*.txt`, one file per drill.

```
node scripts/check-packs.mjs              # all of them, in a second or two
node scripts/check-packs.mjs cues --why   # one of them, with what gives the answers away
```

Fix every error. Warnings are worth a look.

## House style

Read `docs/08-how-people-talk.md` first. Then:

* Plain and friendly, the way people talk today. American spelling. These are adults, not students. No "Great job", no jargon without a gloss, no
  counselor talk ("I hear you", "your feelings are valid"), no long dashes, straight quotes, no groups of three adjectives.
* No real politicians, parties or brands. Never print a slur.
* Names from many backgrounds, none of them cliches.
* The player's partner is "your partner" and "they". Never a husband, a wife, a boyfriend or a girlfriend. Other people can have those.
* Nobody assumes that the player is a man, a woman, a mom or a dad. "You're a parent" is as far as it goes.
* Punishing a kid is never the best answer.
* Check that the situation isn't already in the pack, or in one of the simulations.

## Cards

```
== id | level 1-5 | tag | Title | test
> Text. Use several ">" lines for several paragraphs.
? Question
* A wrong answer
  # What that answer would do. One short line, only about this answer.
* The right answer !
* A wrong answer
  # ...
* A wrong answer
  # ...
# Why the best one works. 1 to 3 sentences.
```

* **Title** only in `reading` and `tools`.
* **Scores.** In `cues`, `better` and `reframe` every answer ends with a score and there's no `!`: `* "Okay. Which part?" [3]`. 3 lands well, 2 is fine,
  1 is weak, 0 does harm. Exactly four answers, at least one [3], at least one [0] or [1]. A [2] has to be clearly less good than the [3], for a reason
  you can say in one line. If you can't say it, it's two right answers.
* **A note under an answer** starts with two spaces and a `#`. In the game it's `o.x`, and it's the first thing you read after you pick that answer.
  Every wrong answer in `cues`, `better`, `reframe` and `under` needs one. The other packs can have them.
  * One short line (34 words at the most), friendly and specific. Say what would happen: "He'd say no, even if that's why he came in."
  * It can only use what the text says. Don't make up a sister.
  * Give credit where it's due: "Good catch. She'd probably say 'no, I'm sure,' though."
  * Vary how they start. The checker warns when one opening turns up too often.
* **The question's own note** (`#` at the start of a line) is about the best answer. It comes second, so it shouldn't say the same thing again.
* **`| test`** at the end of the first line sets an item aside for the baseline test. No drill ever deals it (`x.test === true`), so it's always new in the
  test. Four tests in ninety days need 36 `cues` and 32 `under`. The checker wants 40 and 36, and at least four at every level.
* **`tag`** is the heart skill it trains, in the packs about people: notice empathy calm candor limits repair perspective courage.
* `//` starts a comment.

## The answers mustn't give it away

A player who never reads the situation shouldn't get far. The checker plays that player and fails the pack when guessing works:

* **The guesser** learns from most of the questions which words, openings, lengths and punctuation win, and then guesses the rest without seeing the
  situation. Luck is 25%. The limit is 45% (35% in Exact Word).
* **Tricks**: always the longest, always the shortest, the kindest, the one with a question mark, the one with a next step, the one with a number or a day,
  never the one that starts with "It assumes", crossing out words that were right before, and so on. The limit is 35% (40% in Thinking Tools and Reading Room).
* **Lopsided words**: an opening, a word or a shape that's used often has to be right sometimes, and not nearly always.
* **The best answer is the longest** no more than 38% of the time.
* **Exact Word**: common feelings (relief, envy, regret...) have to be right more than once.
* **Confidence**: half true, at every level. Also for the ones that compare, the ones with a number, the ones with "only" or "every", and the long ones.

What works when you write:

* Give one wrong answer the same shape and the same warmth as the best one. It's wrong because of something in the situation: he's already standing in the
  doorway, she said it three times, the meeting's in two minutes.
* Sometimes it really is about the dishes. Sometimes the reason isn't nice. Sometimes the best answer is a flat no, or a joke, or five words.
* When the pack fails, use `--why`. It lists the words that win and lose, and the questions that get guessed every time. Then give some best answers what only
  the wrong ones had, and the other way around.
* When you're done, put it away for a day. Then answer everything without the key. Where you don't agree with it, or two answers are just as good, fix it or
  cut it.

## The packs

| Pack | Now | What it is |
|---|---|---|
| `reading` | 56 | Reading Room. Original passages of 200 to 340 words, 4 or 5 questions each. History, natural science, technology, psychology, art, medicine, economics, law, philosophy, argument and short fiction, where the questions are about what somebody knows, wants or hides. Facts must be true. Level 5 is like the hardest graduate-exam passages. Questions: main point, inference, meaning in context, purpose, what would weaken it, tone. Quote the passage in the note and say which paragraph ("Paragraph two: ..."), because the game lights that paragraph up. |
| `tools` | 52 | Thinking Tools. A two-minute lesson (80 to 160 words with one concrete example) on one idea, then exactly **five** questions that apply it to something new. The first three come right after the lesson. **Four and five are for when the lesson comes back**, without the page, so they have to be about something different and make sense by themselves. Tag = judgment or number. Any arithmetic must be right. |
| `argument` | 133 | Argument Doctor. A short argument as people really make them (an email, an ad, a relative at dinner), then "What is the biggest problem with this?", "What does this take for granted?", "Which fact would hurt this most?" or similar. Sometimes the argument holds, and it's the reply to it that doesn't. Tag = the flaw in two words. |
| `exact` | 132 | Exact Word. A small scene in the second or third person that never names the feeling. "Which word fits best?" with four close neighbors. The note explains the difference between the best word and the closest wrong one. Tag = feeling family. |
| `under` | 151 | What They Really Mean. Somebody complains, snaps or goes quiet, with a line of context. "What's this most likely about?" It has to follow from the context. About a third is plain (the dog, the snow, the hearing aid) and some of it isn't nice. Tag = what it's about. |
| `minds` | 82 | Who Knows What. Tiny stories about who knows, believes, or thinks somebody else believes something. Level 1 is one false belief, level 5 is "Ana thinks that Ben doesn't know that Carla saw". Exactly one answer must follow from the text. Tag = order. Check each one by listing what each person saw. |
| `cues` | 253 | Quick Cues. One line somebody says to you with very little context (partner, child, friend, parent, colleague, boss, stranger; good news as well as bad), then four replies in quotes. Include bias, grief, flirting, money, apology, praise, refusal, power. |
| `better` | 110 | Say It Better. What you're about to say is vague, harsh or cowardly. Four other ways to say it. The [3] is honest **and** usable. One wrong answer should be too soft to mean anything. Write it as `You're about to say: "..."`, because the game shows that part as a draft. |
| `reframe` | 108 | Reframe. A situation and the thought it sets off, as `You're thinking: "..."`. Four other thoughts. The [3] is true and it helps. Wrong ones: fake cheer, blaming yourself, denial, revenge. Sometimes the first thought was too nice, and the best one is "No, that's not okay." |
| `vocab` | 405 | One per line: `word \| n v adj adv \| level \| meaning in 12 words or fewer, without the word \| a sentence that uses the word and shows its meaning`. Words an educated adult wants to own: laconic, equivocate, tacit, inchoate, probity. Level 1 is common in good newspapers, 5 is rare. |
| `confidence` | 341 | One per line: `T or F \| level \| statement \| the truth in a sentence or two, with the number or the reason`. You must be certain of every one: stable facts about places, science, history, language, the body, nature. Nothing that changes from year to year. False ones should be widely believed or close to right, and true ones should sound wrong. Put where you checked it in a comment right above: `// source: nasa.gov/...`. The first 40 letters of a statement have to be unique, because the save remembers it by them. |

The smallest number of items per pack is in `scripts/pack-format.mjs`. It's there so that a drill lasts: with the program and two extra drills a day,
nobody has to see a question again within ninety days unless it's due.
