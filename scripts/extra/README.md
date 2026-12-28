Tools you only need now and then.

## The reader: what did the player mean?

When somebody types an answer, `src/core/reader.ts` works out which option that is, or that it's none of them. It's a small
language model that runs inside the page. Nothing leaves the computer.

### When the scripts have changed

```
node scripts/extra/reader_update.mjs
```

That's all. It gets the reader ready for the words today's scripts use, tests it, prints the numbers, and replaces
`data/reader.bin.gz` only if it's good enough. ("Good" means as good as when it was made, not that it reaches the goal below.) It waits when
the Mac is short on memory. It took 7 minutes on a busy Mac, almost all
of it for the test, and 0.6 GB of memory.

* `--check` changes nothing and only prints the numbers for the reader that's there now
* `--train` teaches it today's scripts first. That's 300 steps on the graphics chip, 15 minutes and up to 2.9 GB of memory. When the
  scripts were rewritten it made almost no difference, so only do it when "new ways to say things" is a lot worse than in the table below

**When do you need it?** Not for a few new lines. It reads the options themselves, so it also understands ones it has never seen.
Run it when a lot of options are new.

**What the numbers mean**

* *The honest test, the half it was tuned on* and *the other half*: see below. The second one is the number to believe.
* *New ways to say things in today's scripts*: other ways to say an option (`~`) that were written after the reader was trained. It's the
  only number about today's scripts.
* *Asks*: how often the game asks "which one's closest?". *Right*: how often what it does is one of the things the judge allowed.
  *Goes ahead and is wrong*: the bad case. The other person answers something the player didn't say.

### The honest test

223 choices were drawn at random from all simulations (`reader_blind.mjs draw`, kept in `reader-test.json`). Somebody read each story
only up to the choice, without the options (`reader_blind.mjs show`), and typed two answers, the way players do: short, long, with
typos, jokes, questions, nonsense. Those 446 answers are in `reader-typed.txt`, and they were never changed after that. Only then were
the options shown (`reader_judge.mjs`), and every answer got a list of everything the game may fairly do with it
(`reader-judged.txt`): play this option, react to a joke, ask. That was before anybody knew what the game would do.

One half (107 choices) was used while building. The other half (116 choices) was judged at the very end, and run once.
`node scripts/extra/reader_test.mjs both` runs both with the game's own code. `--wrong` lists the mistakes.

What it was when this was written (28 December 2026):

| | asks | right | right when it goes ahead |
|---|---|---|---|
| the half it was tuned on (214 answers) | 17.8% | 78.0% | 74.4% |
| **the other half (232 answers)** | **11.6%** | **79.3%** | **77.1%** |
| 600 new ways to say things in the scripts | 5.3% | 84.5% | |
| the reader before this one, on the other half | 45.7% | 82.3% | 69.0% |

Asking almost always counts as right, because one of the three options it shows usually fits. That's why the old reader looks good in
the second column: it asked nearly every second time. The last column is the one a player feels. The goal was 90% right and asking
less than 20% of the time, so this isn't there yet.

The test keeps its own copy of the options it was made with, so it stays the same test when the scripts change. Nothing in it is ever
used for training: `reader_train.py` leaves those choices out.

### What it learns from

* every other way to say an option (`~` in the scripts)
* `reader-lessons.txt`: about 11,400 typed answers with what the game may do with each, written by hand for the choices in
  `reader-lesson-choices.json`. More than a third were written without seeing the options
* `reader-made-up.txt`: 83 situations that aren't in the game, with options and 1,200 answers
* `reader-kinds.txt`: jokes, questions, insults and nonsense that answer nothing
* `reader-old-choices.json.gz`: the options of the scripts before they were rewritten. Only for starting over
* `reader-base-choices.json.gz`: the options it was trained on, so the test knows which ones are new

To make it better at something, add answers to `reader-lessons.txt` and start over: `reader_train.py --base <folder>`, with the
files of `cross-encoder/stsb-TinyBERT-L4` in that folder (Apache-2.0, 58 MB, huggingface.co). With `--device mps` that took 20 minutes.
More lessons alone won't do much, though: twice as many made no difference for this small model. A stronger one (DeBERTa-v3-xsmall, which
also read the last spoken line) was exactly as good after a quarter of its training, and was stopped there.

### Version 4.1: it has seen the questions

Everything above asks "does it understand an answer to a question it has never seen?" But the game knows its 1,133 questions in advance. So for each one, three writers who hadn't seen the options typed 27 answers (30,690
in all). Somebody who knew the whole script sorted them, wrote more ways to type each option, and wrote about seven replies for the things no option covers. That's `content/typed` (see `docs/06-scene-format.md`), made
with `scripts/typed.mjs`.

When somebody types an answer now:

1. The exact words are looked up.
2. A quick word comparison (`closest` in `reader.ts`) picks the six most likely out of all options and replies. The right one is among them more than 98 times out of 100.
3. The model reads those six closely, each with the five typed examples that look most like the answer.
4. If it's sure enough, that option plays, or the reply gets said. If not, the game asks which one's closest.

```
node scripts/extra/typed_lessons.mjs                                     lessons out of .work/typed (nobody is compared with their own words)
.work/ttsenv/bin/python scripts/extra/typed_train.py --steps 1300        teaches it, 1.2 GB of memory, 15 minutes on a quiet Mac -> .work/typed/reader.bin.gz
node scripts/extra/typed_test.mjs exam x-pilot                           254 answers from a fourth writer, against a key somebody marked before the game got to try
```

### Files

* `typed_lessons.mjs`, `typed_train.py`, `typed_test.mjs`: the three above. `voiced.mjs` plays simulations in real time with their voices: how long the quick ones take, and if hearing a line again works

* `reader_update.mjs` the one command. `reader_choices.mjs` collects the options, `reader_train.py` gets it ready (and trains), `reader_test.mjs` tests
* `reader-base.bin.gz` what it knows before it sees today's scripts, with its full list of words. Not part of the page
* `reader_wasm.mjs` writes and checks the one heavy loop in `src/core/encoder.ts`, which is 269 bytes of WebAssembly
* `reader_lessons.mjs` prints choices so somebody can write lessons for them
* `reader_better.mjs` tests `src/core/wording.ts`: which words get flagged, and the player's own sentence said better. `--scripts` also
  lists good options in the scripts that a rule still hits

## Sounds

* `listen.py`  asks a listening model (LAION CLAP) what a sound sounds like. `sfx.py --hear`, `rooms.py --hear` and `listen_music.py` use it too
* `listen_music.py`  what it hears in the music, after `node scripts/hear.mjs music`

## Scripts

* `names.mjs`  names that are in more than one simulation. `rename.py`  gave 29 people a name of their own
* `tidy-flags.py`  takes out flags nothing reads

**Does a player agree with it?** `reader_test.mjs` compares with marks somebody made beforehand. `reader_outcomes.mjs show` tells in plain words what the game does with the same answers, for a fresh reader who says which ones aren't
okay, and `reader_outcomes.mjs score "3 17 40"` counts. That's the number that matters: the goal is 90%, while asking less than 20% of the time.
