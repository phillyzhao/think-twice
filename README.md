# Think Twice

**Practice the hard conversations before you have them for real.**

Your boss wants "five minutes." Your teenager says everything's fine. Somebody at dinner makes a joke that isn't one. In Think Twice, you walk into moments like these, say what you'd really say, and see what it does to the other person. Then you can go back and try it differently.

![The brain is the way in. Every area has its own simulations and drills.](docs/pictures/brain.jpg)

## Download

**[Get the newest version here](https://github.com/phillyzhao/think-twice/releases/latest)**

| | Works on | |
|---|---|---|
| **Mac app** | Macs with Apple silicon (M1 or newer), macOS 13.3 or newer | Has everything: you can say your answers out loud, and practice a conversation of your own |
| **Browser version** | Windows, Linux and Mac, in Chrome, Edge or Safari | Unzip it and open `index.html`. No installation, and it works offline |

It's free. There's no account, there are no ads, and nothing you type, say or do leaves your computer.

### Opening it on a Mac the first time

The app isn't registered with Apple, so your Mac says it can't check it.

1. Unzip it and drag **Think Twice** into your Applications folder.
2. Open it, and close the message.
3. Go to **System Settings > Privacy & Security**, scroll down, and click **Open Anyway**.

You only have to do that once.

## What's in it

* **196 simulations** with voices, in 3D: partners, parents, kids, siblings, friends, dates, coworkers, bosses, strangers, and yourself. People remember what you did last time. Twenty of them take less than two minutes.
* **Your own words.** Pick an answer or type your own. In the Mac app you can also just say it.
* **33 drills** for thinking: reasoning, math, memory, reading, arguments, statistics, faces, feelings, and what to say back.
* **A ninety-day program,** if you want a plan. Missing a day doesn't break anything.
* **Practice your own conversation** (Mac app). Say who it's with and what's going on. Then have it here first, with somebody who answers what you really said.

![A simulation](docs/pictures/simulation.jpg)

![The page before a simulation](docs/pictures/briefing.jpg)

## Practice your own conversation

This part needs one more file, because a small language model on your Mac plays the other person. It's 4.6 GB, and it needs about 5 GB of free memory while you use it.

1. Get [gemma-4-E4B-it-Q4_0.gguf](https://huggingface.co/ggml-org/gemma-4-E4B-it-GGUF/resolve/main/gemma-4-E4B-it-Q4_0.gguf) from Hugging Face.
2. In your Applications folder, make a folder called `Practice partner` next to Think Twice.
3. Put the file in there. That's it.

With the same file you can turn on **Settings > How you answer > Really listen**. Then people in all simulations answer exactly what you typed.

## Good to know

* **It's for adults (18+).** Some simulations are about grief, sex, racism, abuse, addiction and suicide. Each of those tells you first. You can skip any of them, or turn a whole topic off.
* **It isn't therapy, and it isn't an IQ test.** *Settings > What this is based on* says what the research supports and what it doesn't. There's more in [docs/01-research.md](docs/01-research.md).
* **If you're in trouble right now,** talk to a person. In the US, call or text 988 for a crisis, or call 1-800-799-7233 if somebody at home hurts or scares you. Everywhere else, [findahelpline.com](https://findahelpline.com) lists who to call.

## For people who want to look inside

Everything is in here: the simulations (`content/scenes`, in a small script language anybody can read), the game (`src`), the Mac app (`app`), and dozens of scripts that check it. [docs/00-building.md](docs/00-building.md) explains how to build it and where things are.

The simulations, the code and the voices were made with AI (Claude and Qwen3-TTS). The voices are made up from written descriptions, and none of them copies a real person.

The parts by other people, like the piano, the sounds, the fonts and the brain, are listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt) with their licenses. The game itself doesn't have an open source license yet. You're welcome to download it, play it and share the link.
