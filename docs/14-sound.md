# Sound

Whoever builds this may not be able to hear it, so everything in here can be checked without ears: by measuring, by looking at a picture of the sound, and by
asking an open-source listening model what it takes something for.

**House rules, learned the hard way:** no low buzzing waveforms, no low notes that slide, no noise without a clear shape. The first loading sound had all three,
and the player hated it. The glass tones when a place builds or falls apart are the ones that replaced it. Leave them alone.

## Where things are

| | |
|---|---|
| `src/core/audio.ts` | What the rest of the game uses. It only passes things on to the files below |
| `src/core/mixer.ts` | The audio context, one fader per kind of sound, stepping back for voices, going quiet when the window is hidden, `offline()` for tests |
| `src/core/scores.ts` | What the music is made of: the hub and 11 moods, 16 tunes, chord rows, left hands. **Change the music here** |
| `src/core/compose.ts` | Turns that into notes: voice leading, how a tune comes back, rests, a beat that breathes |
| `src/core/music.ts` | Plays the notes on real instruments, and picks what a simulation opens with |
| `src/core/effects.ts` | Interface sounds, the sounds in a simulation and their captions, the background of every place |
| `src/core/voices.ts` | People talking, phone and door, how fast, the shape of the mouth |
| `data/sfx.json` `rooms.json` `notes.json` `walla.json` | The sounds themselves, packed as text |

## The music

It's written while it plays. Every simulation has its own key and its own tune (picked by its id, so it's always the same one), and the tune comes along when the
mood changes: what was `tense` in the middle can come back `hopeful` at the end. Which chords, which left hand, how fast and how the tune is changed is
different every time.

| Mood | For | |
|---|---|---|
| `tender` | close talks, late at night | piano, a little strings |
| `warm` | somebody you've known forever | a slow three, the strings have the tune |
| `light` | a normal day | short piano notes, plucked strings |
| `playful` | kids, teasing, something silly | quick and plucked |
| `hopeful` | it's going somewhere | the fullest one |
| `after` | the drive home, the next morning | |
| `quiet` | talks where music would be in the way | hardly there |
| `uneasy` | something's off and nobody's saying it | no clear major or minor, plucked |
| `tense` | it's about to blow up | trembling strings, one repeated note |
| `dark` | serious and heavy | low and slow |
| `grief` | somebody's gone | one line and a lot of room |
| `none` | silence | |

`hub` is for outside the simulations. It gets a new tune every day, wanders to another key now and then, and rests longer the longer somebody sits there.

* **It follows the talk.** `heat(-1..1)` comes from the sync meter. Above 0.35 it takes the warmer chords, plays a bit fuller and higher. Below -0.35 it takes the
  cooler ones and doesn't always come home. After a big turn it doesn't wait: the change comes at the next bar.
* **It makes room.** When somebody talks it goes down by 8 dB within a fifth of a second and takes about three seconds to come back. While people talk a lot it
  plays fewer tunes and longer rests.

## Checking it

```
node scripts/music.mjs                      # reads the notes: wrong ones, silence, whether two plays are ever the same, whether a tune can be recognized
node scripts/hear.mjs music tender          # records a mood without a speaker, into .work/sound/out
python scripts/extra/listen_music.py        # what the listening model hears in it
python scripts/sfx.py --hear                # what it takes every sound for
python scripts/rooms.py --hear              # and every background
python scripts/loud.py                      # how loud everything is next to somebody talking. Run this after every change
```
(`python` is `.work/ttsenv/bin/python`.)

## Adding a sound

1. Find a public-domain clip. FSD50K on Hugging Face has 19,000 of them with their authors. The USC sound library on the Internet Archive has 180 folders of old film sounds
   (search for `SSE_Library`, `Red_Library` and `GOLD_TAPE`): noisier, but it has tires, hearts and machines nobody else has. Freesound itself asks programs to stay out, and so
   does BigSoundBank. Don't fetch from there, not even one file.
2. Put it in the list in `scripts/sfx.py`, run `sfx.py <name>`, then `sfx.py --hear <name>`. The model should say what it is, and nothing from the bad list. Describe it exactly: to this model, "breaking glass" is a car
   crash, and "a drinking glass breaking on the floor" is a glass.
3. Give it a volume and a caption in `effects.ts` and the name in `scripts/scene-format.mjs`. All the files are equally loud (the loudest 0.4 seconds are at -17 LUFS), so the volumes can
   be compared. Run `loud.py sfx`.

## Whose they are

**Instruments**

| What | From | License |
|---|---|---|
| Piano: 20 keys, soft, and 12 of them a bit harder | Salamander Grand Piano V3 by Alexander Holm, [archive.org/details/SalamanderGrandPianoV3](https://archive.org/details/SalamanderGrandPianoV3), files from [github.com/sfzinstruments/SalamanderGrandPiano](https://github.com/sfzinstruments/SalamanderGrandPiano) | **CC BY 3.0: has to be credited** |
| Strings, held, trembling and plucked: 31 notes | VSCO 2 Community Edition by Versilian Studios, [github.com/sgossner/VSCO-2-CE](https://github.com/sgossner/VSCO-2-CE) | CC0 |
| Hand chimes: 8 notes. The whistle. Clap and hi-hat in `bass` | Versilian Community Sample Library, [github.com/sgossner/VCSL](https://github.com/sgossner/VCSL) | CC0 |

**Made for the game:** `calling` (the ringing tone of American phones is defined as 440 and 480 hertz together), `monitor` (a heart monitor is a small speaker playing a tone; the USC library has
an EKG, but the listening model takes it for an alarm clock almost as often), `bass` (our own four bars on real drums and a real bass, through a wall). `crowd`, `tv` and `muffled` are the game's own
voices on top of each other.

**Sounds and backgrounds:** all CC0. `brakes` and `heartbeat` are from the USC library, the rest is from Freesound by way of [FSD50K](https://huggingface.co/datasets/Fhrozen/FSD50k) (Fonseca and
others, 2020). Nobody asks for credit. Here it is anyway.

| Name | Recorded by | Page |
|---|---|---|
| baby | PickleJones | [01 baby crying hard.wav](https://freesound.org/people/PickleJones/sounds/151085/) |
| door | JOAQUIND | [puertamaderacerrandose3.wav](https://freesound.org/people/JOAQUIND/sounds/327934/) |
| slam | FunWithSound | [Door Slam.MP3](https://freesound.org/people/FunWithSound/sounds/361167/) |
| horn | Audy_Leonard | [Car Horn](https://freesound.org/people/Audy_Leonard/sounds/431841/) |
| brakes | USC Cinema and Sunset Editorial | [SSE Library: VEHICLES](https://archive.org/details/SSE_Library_VEHICLES), "Several skids in parking structure; small" |
| kettle | sethlind | [Tea kettle boiling whistling.wav](https://freesound.org/people/sethlind/sounds/265017/) |
| knock | SoundsForHim | [Knock on door #1.MP3](https://freesound.org/people/SoundsForHim/sounds/399663/) |
| applause | kijjaz | [20170516 Applause in a small classical music recital](https://freesound.org/people/kijjaz/sounds/393571/) |
| glass | 13F_Panska_Tlolkova_Matilda | [broken_glass.wav](https://freesound.org/people/13F_Panska_Tlolkova_Matilda/sounds/378321/) |
| doorbell | FrogPrince79 | [DoorBell1.wav](https://freesound.org/people/FrogPrince79/sounds/203944/) |
| thunder | aaronstar | [NM-Mejor-Lado-Thunder-01.wav](https://freesound.org/people/aaronstar/sounds/194849/) |
| buzz | qubodup | [New Pm.flac](https://freesound.org/people/qubodup/sounds/182857/) |
| heartbeat | USC Cinema and Sunset Editorial | [SSE Library: HUMAN](https://archive.org/details/SSE_Library_HUMAN), "Human heartbeat" |
| phone | OmegaZeta | [Motorola_Ultra_Classic.wav](https://freesound.org/people/OmegaZeta/sounds/112211/) |
| siren | conleec | [AMB_Siren_Police_Misc_Stationary_001.wav](https://freesound.org/people/conleec/sounds/159743/) |
| dog | nick121087 | [Dog Barking](https://freesound.org/people/nick121087/sounds/274471/) |
| bell | fran ber | [LS100848  hotelbel (3).wav](https://freesound.org/people/fran%20ber/sounds/240649/) |
| alarm | vrodge | [House_alarm clock_loud.aif](https://freesound.org/people/vrodge/sounds/119523/) |
| register | monotraum | [cash register.wav](https://freesound.org/people/monotraum/sounds/387992/) |
| train | swelltoe77 | [Subway Station Amb 04.wav](https://freesound.org/people/swelltoe77/sounds/160529/) |
| fireworks | Mr Sensible | [Shells1.mp3](https://freesound.org/people/Mr%20Sensible/sounds/14742/) |
| microwave | JarredGibb | [Microwave Bleeps 01.wav](https://freesound.org/people/JarredGibb/sounds/219506/) |
| keys | timgormly | [KeyJingle.aif](https://freesound.org/people/timgormly/sounds/145383/) |
| footsteps | singingmonk02 | [Footsteps2.wav](https://freesound.org/people/singingmonk02/sounds/388509/) |
| laugh | snakebarney | [Small Crowd Laughing](https://freesound.org/people/snakebarney/sounds/138112/) |
| cheer | jessepash | [Crowd.Yay.Applause.25ppl.Short.wav](https://freesound.org/people/jessepash/sounds/139972/) |
| dishes | RutgerMuller | [Sounds For Earthquakes - Kitchen Utilery 2 Metal.wav](https://freesound.org/people/RutgerMuller/sounds/51105/) |
| water | RutgerMuller | [Tap Water Open.aif](https://freesound.org/people/RutgerMuller/sounds/104016/) |
| typing | davidkyoku | [Typing with a keyboard](https://freesound.org/people/davidkyoku/sounds/152887/) |
| zipper | Kyodon | [zipper H2 recorder bag.wav](https://freesound.org/people/Kyodon/sounds/153413/) |
| carstart | vacuumfan7072 | [toyota camry startup better.wav](https://freesound.org/people/vacuumfan7072/sounds/322552/) |
| cardoor | monotraum | [car door close.wav](https://freesound.org/people/monotraum/sounds/208695/) |
| cat | peridactyloptrix | [Cat meowing x5](https://freesound.org/people/peridactyloptrix/sounds/214759/) |
| cough | graveyard love | [cough in a hallway.mp3](https://freesound.org/people/graveyard%20love/sounds/181171/) |
| sneeze | domvoice | [Female Sneeze](https://freesound.org/people/domvoice/sounds/150231/) |
| clock | bmusic92 | [Clock.mp3](https://freesound.org/people/bmusic92/sounds/232921/) |
| clink | MootMcnoodles | [clink.wav](https://freesound.org/people/MootMcnoodles/sounds/426596/) |
| pour | theneedle.tv | [water pour into glass_near_nm.wav](https://freesound.org/people/theneedle.tv/sounds/316686/) |
| sizzle | applauseav | [BACON FRYING SIZZLE POP.wav](https://freesound.org/people/applauseav/sounds/239639/) |
| printer | diniunicorn | [Officejet Printer](https://freesound.org/people/diniunicorn/sounds/330312/) |
| flush | thefinn666 | [toilet flush.mp3](https://freesound.org/people/thefinn666/sounds/167429/) |
| paper | 13GPanska_Langerova_Lucie | [crumpling paper.wav](https://freesound.org/people/13GPanska_Langerova_Lucie/sounds/378286/) |
| drawer | Vehicle | [drawer-open-01.wav](https://freesound.org/people/Vehicle/sounds/319635/) |
| chair | SpliceSound | [Wooden chair, slide scrape on wood floor.wav](https://freesound.org/people/SpliceSound/sounds/188204/) |
| camera | ftpalad | [Camera Shutter.aif](https://freesound.org/people/ftpalad/sounds/119903/) |
| elevator | cognito perceptu | [elevator bell doors.wav](https://freesound.org/people/cognito%20perceptu/sounds/18768/) |
| schoolbell | jameswrowles | [Bell better mic  off axis2.wav](https://freesound.org/people/jameswrowles/sounds/323238/) |
| churchbell | SamuelGremaud | [BELLS](https://freesound.org/people/SamuelGremaud/sounds/429175/) |
| shopbell | 13GPanska_Jirova_Tereza | [2. Small_bells.WAV](https://freesound.org/people/13GPanska_Jirova_Tereza/sounds/378274/) |
| smokealarm | SpliceSound | [Smoke detector alarm, distant neighboring room perspective.w](https://freesound.org/people/SpliceSound/sounds/369847/) |
| kids | cognito perceptu | [playground 1.wav](https://freesound.org/people/cognito%20perceptu/sounds/61503/) |
| crash | PauliusI | [Car Crash_EXT.wav](https://freesound.org/people/PauliusI/sounds/346299/) |
| creak | stondi | [floorboards creaking](https://freesound.org/people/stondi/sounds/248258/) |
| vacuum | PhilllChabbb | [Commercial Vacuum](https://freesound.org/people/PhilllChabbb/sounds/249575/) |
| splash | yurkobb | [jump-into-water-02.flac](https://freesound.org/people/yurkobb/sounds/280220/) |
| birds (background) | TicAshfield | [Birdsong 02 (Carmarthen).aif](https://freesound.org/people/TicAshfield/sounds/245703/) |
| birds2 (background) | TicAshfield | [Birdsong 03 (Carmarthen).aif](https://freesound.org/people/TicAshfield/sounds/245702/) |
| crickets (background) | rayjensen | [Soft, Chilled Crickets Field Recording](https://freesound.org/people/rayjensen/sounds/202749/) |
| street (background) | blaukreuz | [120308_NYTbldg02.wav](https://freesound.org/people/blaukreuz/sounds/212186/) |
| car (background) | gabirel | [Driving.WAV](https://freesound.org/people/gabirel/sounds/369245/) |
| bus (background) | musicbrain | [On the bus #1](https://freesound.org/people/musicbrain/sounds/215685/) |
| train (background) | AlexanderChe | [Metro_train_interior_161021_0293.wav](https://freesound.org/people/AlexanderChe/sounds/363737/) |
| rain (background) | nialldoran | [rain, sm57.wav](https://freesound.org/people/nialldoran/sounds/101676/) |
| rainin (background) | bastipictures | [rain against window](https://freesound.org/people/bastipictures/sounds/243774/) |
| air (background) | domrodrig | [Air conditioner; idling_1-2.aif](https://freesound.org/people/domrodrig/sounds/119067/) |
