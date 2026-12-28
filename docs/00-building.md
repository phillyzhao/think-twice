# Building Think Twice, and where things are

It used to be called Understudy, and then Dry Run. The save key and the app's identifier still say Understudy, so nothing breaks and nobody
loses progress. **To rename the game, change `productName` in `package.json`.** That's the only place.

## Build

You need Node 20 or newer, and for the Mac app also Xcode's command line tools (`xcode-select --install`) on a Mac with Apple silicon.

```
npm install
node scripts/build.mjs          # dist/index.html, the game
node scripts/build.mjs --dev    # dist/dev.html, the same thing with the test hooks in src/dev.ts, for the checks below
node scripts/licenses.mjs       # dist/LICENSES.txt
app/build.sh [folder]           # both of the above, plus the Mac app, into ~/Downloads/<name>
```

**The voices aren't in this repository,** because they're 230 MB. Take the folder `voice` out of the browser version on the
[releases page](https://github.com/phillyzhao/think-twice/releases) and put it into `dist/`. Without it the game works, but nobody can be heard.

**`TYPED=0` in front of a build** leaves out the replies in `content/typed`. They're for version 4.1, and most of them don't have a voice yet. Version
4.0.2 was built with `TYPED=0 app/build.sh`.

On a drive that can't hold links (exFAT), use `npm install --no-bin-links`.

## Where things are

**What's in it**

| | |
|---|---|
| `content/scenes/*.txt` | the 196 simulations, in a small script language: `docs/06-scene-format.md` |
| `content/typed/*.txt` | what players type at each question, sorted, and what people answer when it isn't one of the options: "What players type" in `docs/06-scene-format.md` |
| `content/packs/*.txt` | questions for the drills and the baseline test: `docs/07-pack-format.md` |
| `content/facts.tsv` | everything the simulations say about the people in them, one fact per line. `node scripts/facts.mjs` finds clashes |
| `docs/08-how-people-talk.md` | how everybody in the game has to sound, and why. Read it before changing a word |
| `docs/09-does-it-make-sense.md` | how a simulation has to hang together, on every path, and how the ones about kids adapt to the player. Read this one too |
| `docs/12-one-life.md`, `docs/13-lean-in.md` | what's true about everybody, and what makes a choice hard to make |
| `docs/10-one-hundred.md` | the hundred things that were wrong with version 3, and how each one was fixed and proven |

**Simulations**

| | |
|---|---|
| `src/scene/` | the player that runs a simulation (sync, rewind, answers that aren't on the list, other endings), the microphone, the pause menu, and the summary |
| `src/core/reader.ts` | reads typed answers: a small language model (`encoder.ts` runs it, no library) compares the answer with every option. `wording.ts` says a sentence better. When a lot of options change: `node scripts/extra/reader_update.mjs`, see `scripts/extra/README.md` |
| `src/practice/` | "Practice your own": `talk.ts` is what the language model is told and what the game does with its answers, `coach.ts` the feedback, written by hand (the model only finds the moments), `live.ts` the room, `page.ts` the pages. `listen.ts` is "Really listen": the same model reads what the player types in a normal simulation. `model.ts` talks to it |
| `src/data/closeups.ts`, `src/scene/closeup.ts` | the photo, bill or drawing you see up close at "What do you notice?" The drawings, and what clicking on them does. `src/three/photo.ts` takes the photos, with the game's own people |
| `src/scene/clock.ts` | reads the time out of the narration, for the clocks on the walls |
| `src/core/they.ts` | puts the verbs right for a partner who goes by "they" |

**What you see**

| | |
|---|---|
| `src/three/world.ts` | one place and the people in it. `framing.ts` is the camera, `walk.ts` and `door.ts` how people get around, `holding.ts` what's in their hands |
| `src/three/homes.ts` `public.ts` `halls.ts` `outdoors.ts` `car.ts` | the places. `sets.ts` is the list of them, `vista.ts` what's outside the windows |
| `src/three/things*.ts` | the things a story is about. `stuff.ts` and `where.ts` find a spot for them, `says.ts` knows which version a simulation means |
| `src/three/puppet.ts` `bodies.ts` `face.ts` `hair.ts` `acting.ts` | people. Who looks like what is in `src/data/cast.ts` |
| `src/three/brain.ts`, `assemble.ts` | the brain, and rooms made of points |

**Drills and tests**

| | |
|---|---|
| `src/drills/` | the 33 drills and "Due Today". `core.ts` is what they all run on, `stage.ts` the brain behind them. `patterns.ts` `series.ts` `logic.ts` `amounts.ts` `space.ts` only make puzzles |
| `src/ui/tests.ts` | the Tests page and the parenting quiz (`src/data/parenting.ts`) |
| `src/ui/baseline.ts`, `test-run.ts` | the baseline test: going on where you stopped, the questions, the results |
| `src/data/parts.ts`, `src/core/measure.ts` | what the test asks, which level fits all the answers, and when a change is more than luck |
| `src/core/score.ts` | the sixteen skills. Heart comes from first plays, Mind from drills |
| `src/ui/knows.ts`, `src/ui/explain.ts` | "Somebody who knows you", and one sentence behind every number. A number without an entry in there shouldn't be on the screen |

**The program and the pages**

| | |
|---|---|
| `src/data/program.ts`, `src/core/ninety.ts` | the ninety days: themes, what somebody can pick to work on, and how a plan gets laid out |
| `src/core/plan.ts` | today's list, what comes back and when, weeks, how the help fades |
| `src/ui/today.ts` `days.ts` `week.ts` `life.ts` `journal.ts` | today, the program, the weekly page, plans and real conversations, the journal |
| `src/ui/find.ts`, `src/core/search.ts`, `src/data/topics.ts` | "What's going on in your life?" New words people might use go into `topics.ts` |
| `src/ui/start.ts` `hub.ts` `progress.ts` `you.ts` `help.ts` | the first screens, the brain page and the page before a simulation, Progress, Settings, the keys and what's new (`src/data/help.ts`: change it with every update) |
| `src/core/state.ts`, `src/core/save.ts` | the save: loading, copies, two windows (`state.ts`), and what a good one looks like (`save.ts`). Something new in the save? If a page would break without it, add it to the tables in `save.ts` |
| `src/styles/windows.css` | what changes in small and large windows |

**Sound and the app**

| | |
|---|---|
| `src/core/audio.ts` `mixer.ts` `music.ts` `compose.ts` `effects.ts` `voices.ts` | everything you hear: `docs/14-sound.md` |
| `app/` | the Mac app: the window, the microphone (`Ears.swift`, whisper.cpp), copies of the save, the daily reminder, and the practice partner (`Partner.swift`, llama-server). `src/core/mac.ts` is the page's side of it |
| `Practice partner/` | the language model for "Practice your own" (4.6 GB, not in this repository: the front page says where to get it). The app looks for this folder next to itself, in its own Library folder, and in a folder called Think Twice on every drive |
| `data/` | brain mesh, models, sounds, the typed-answer reader, voice index, speech checker (built by the scripts below) |

## Checks

**Scripts** (no browser)

```
node scripts/read.mjs <id>       # a simulation the way a player lives it: whole run-throughs that use every option. The best check there is
node scripts/check.mjs           # every simulation: syntax, unreachable endings, unused flags, questions that don't ask anything...
node scripts/facts.mjs           # does anybody contradict themselves in another simulation?
node scripts/whos-there.mjs      # who is in the room, by the game's own rules: people who walk in out of nowhere, or never leave
node scripts/picture.mjs         # narration that says "she's sitting" while she stands, "he's upstairs" while he's right there, and so on
node scripts/in-the-picture.mjs  # things the text says are there, next to what's really in the room
node scripts/matter.mjs [id]     # do the choices matter? One mistake, no difference, repeated lines, which kind of answer always wins
node scripts/panel.mjs           # can somebody who only sees the answers find the best one? (should be hard)
node scripts/with-story.mjs      # and somebody who heard the story? (should be fair)
node scripts/how-hard.mjs        # which simulations are really hard, by how often readers missed the best answer. --write puts "everyday" or "hard" into the scripts
node scripts/exam.mjs            # the final exam for somebody who has never read them: only the answers, only the details, only the questions
node scripts/they.mjs            # every sentence that changes for a partner who's "they"
node scripts/natural.mjs all     # does the talk sound like recorded speech? (natural.mjs <id> lists the worst lines)
node scripts/check-packs.mjs     # every question pack
node scripts/puzzles.mjs         # makes thousands of every kind of puzzle and solves them again in another way
node scripts/scores.mjs          # every promise about the numbers, with thousands of made-up players. After changing score.ts, measure.ts, parts.ts or puzzles.ts
node scripts/ninety.mjs          # made-up players live through ninety days: nothing late, lost or out of order. After changing the program or adding simulations
node scripts/saves.mjs           # breaks a save in thousands of ways
node scripts/practice.mjs 8791   # plays made-up "Practice your own" conversations against a running llama-server, or lets you type one yourself (start, say, end)
node scripts/coach.mjs they       # every line the feedback in "Practice your own" can say, to read through. It fails when one is broken
node scripts/extra/listen_test.mjs 8791   # "Really listen": what the model makes of 232 typed answers. Then `paper` for a fresh reader, and `score`
node scripts/hundred.mjs         # how many of the hundred are done
```

**The running game** (a dev build, in Chrome)

```
node scripts/flows.mjs [group]   # the promises, by clicking through them: brain tests simulation inside replies listen own first find brief progress keys saves files windows play
node scripts/layout.mjs pages    # anything covered or cut off, at six window sizes and two text sizes. Also: scenes, drills
node scripts/keyboard.mjs        # every page, day one and every drill with only the keyboard, in Chrome and in the Mac app's engine
node scripts/audit.mjs 1/3 1     # plays them all: crashes, hidden speakers, people sitting on air. Run 1/3, 2/3, 3/3 side by side
node scripts/robot.mjs 9 9       # a new player clicks through nine days; robot.mjs 90 7 86 plays the last week, robot.mjs mash 2500 clicks all over the place
node scripts/contrast.mjs        # unreadable text on any page
node scripts/typed.mjs check     # what players type: does every question have its answers, and are they in order?
node scripts/typed-audit.mjs     # plays all simulations by typing, and checks that each reply and option comes when it should
node scripts/closeups.mjs        # the close-ups (a photo, a bill, a drawing) as pictures, and whether every detail has its spot. --play: inside the game
node scripts/looks.mjs           # a picture of every "What do you notice?" moment, to compare with what the list says
node scripts/strip.mjs the-call  # one picture for every line of a run-through, on one sheet
node scripts/hear.mjs            # records what the game plays, so it can be measured. Nothing comes out of the speakers
```

## Limits

`Settings > Daily limits` is **off** by default (`limits: false` in `src/core/state.ts`): every simulation, day and test is open. A new player is asked
on the first run. To ship with limits on for everybody, change that one word.

## Changing what somebody says

Edit the text file, run `read.mjs`, `check.mjs` and `natural.mjs` on it, build. A changed line plays silently until its voice is recorded again:

```
node scripts/voice_lines.mjs                                 # list every spoken line
scripts/voices.sh record <id>                                # speaks what changed, listens back, says the bad ones again
.work/ttsenv/bin/python scripts/voices.py polish <id>        # a few more tries for lines that drift away from the character
.work/ttsenv/bin/python scripts/voices.py pack <id>          # dist/voice/<id>.js
```

Leave `<id>` out to do all of them (about three hours). Only what changed gets recorded, it can be stopped and started any time, and it
steps aside while somebody is playing. A new character needs a description in `scripts/casting.py` and one `scripts/voices.sh cast` first: that
makes up a few voices from the description, keeps the best one, and finds the same person angry, sad, excited and so on. Every line then
borrows its mood from one of those takes and its identity from the plain one, so nobody turns into somebody else between lines.

## Raw materials

The scripts keep what they need in `.work/`, which isn't in this repository: the voice maker (`ttsenv`, `tts`, `voices2`) and the listening model that checks sounds (`hf`). Everything can be fetched again:

| What | From | Used by |
|---|---|---|
| fsaverage brain surfaces and labels | FreeSurfer, via the nilearn/OSF mirror | `scripts/build_brain.py` |
| Furniture Bits, Restaurant Bits, City Builder Bits (CC0) | KayKit, github.com/KayKit-Game-Assets | `scripts/build_models.mjs` |
| Anybody, Atkinson Hyperlegible Next and Mono (OFL) | github.com/google/fonts | `data/fonts` |
| stsb-TinyBERT-L4, a small language model (Apache-2.0) | huggingface.co/cross-encoder | `scripts/extra/reader_train.py` |
| Qwen3-TTS 1.7B VoiceDesign and Base (Apache 2.0), Parakeet TDT 0.6B v2 (CC BY 4.0) | huggingface.co/mlx-community | `scripts/voices.py` |
| CLAP larger_clap_general (Apache 2.0) | huggingface.co/laion | `scripts/extra/listen.py`: says what a sound resembles, because whoever builds this may not be able to hear it |
| 63 recordings: doors, phones, sirens, rain and so on (CC0) | FSD50K, huggingface.co/datasets/Fhrozen/FSD50k | `scripts/sfx.py`, `scripts/rooms.py`. `docs/14-sound.md` says who recorded which |
| 2 recordings: tires and a heartbeat (CC0) | USC Cinema and Sunset Editorial, archive.org/details/SSE_Library_VEHICLES and SSE_Library_HUMAN | `scripts/sfx.py` |
| Captions of about 500 videos (yt-dlp), Santa Barbara Corpus, Switchboard, CHILDES | YouTube, UCSB, Hugging Face | study for `docs/08`, `data/speech-check.json` |
