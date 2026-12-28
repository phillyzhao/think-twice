# The ninety days

**Nobody has to follow it.** With `Settings > Daily limits` off, which is how the game ships, every day, simulation and test is open, and you can play as many days in a
row as you want. With limits on, it's one day per calendar day, because spacing it out is what makes it stick. New players get asked which one they want, and can switch any time.

**There isn't one plan. There's yours.** At the start you say what you want to work on: your temper, your partner, your kids, your parents and siblings, friends and dating, your job,
saying no, being honest, bias and race, grief, money. As many as you like, and you can change it any time (Program > Change). Those come first and keep coming back, and everything
else follows. Without a pick you get the usual order.

**What's always true, whatever you pick** (`node scripts/ninety.mjs` checks it):

* Every simulation comes once in ninety days, and the last day belongs to `opening-night`.
* The parts of a story come in order, at least two days apart, usually three to nine.
* Nothing at level 3 in the first two weeks.
* Never two versions of the same person's life in one week. (Your dad's dead in one, and calls in another.)
* No partner, or no kids? Those simulations go to the back, as **practice for later**. A few come earlier, because there are about ten different versions of "you and Remy", and
  each needs a week of its own.
* "The New Guy" comes before Farah quits. A few more pairs like that are in `program.ts` (`STILL`).

**What it tries for:** easier before harder, days of about the same length, a theme for every week with one or two simulations that don't fit it (so the theme doesn't give the
answer away), and if a script looks back at another one (`{i_hate_you:took}`), the other one first. That works out for about 85 of 100.

**A normal day, 25 to 30 minutes**

1. Breathe (2 min). Not on day one: the very first thing is a conversation.
2. Due today (3 min): words, facts and arguments you're about to forget, and a few new words
3. Two or three simulations, with one or two drills in between
4. What comes back, if anything is due: just the one moment that went wrong (1 min each)
5. Wrap up (3 min): one question, and your plans and missions that are still open

**Your day, your way.** "Change today" on the list: swap something, skip it, or "I only have ten minutes" (a two-minute simulation, one short drill, what's due). What you skip moves to
another day. There's an undo.

**Every seventh day has nothing new.** You look back: did a real conversation happen this week, and how did it go? Then your numbers, your own words, what to work on next, and one thing
the game noticed that you haven't seen yet.

**What comes back.** A simulation under 72% comes back after 2, 7 and 21 real days, until it went well three times. More than half of the time that's a *different* simulation about the
same skill, otherwise it's only the moment that went wrong. When a lot is due, something new makes room.

**Help fades.** In the first thirty days about a third of the choices ask for your own words before they show you any. Days 31 to 60: about two thirds, the ones with the most riding on them.
After that: all of them. `Settings > Your answers` always has the last word.

**Weeks, not chains.** You pick how many days a week (4 to start with). A week counts when it has that many. The first week only needs the days it had left. Missing a day costs nothing,
and a missed week only starts a new row. A day ends at four in the morning.

**Baseline tests** on days 2, 30, 60 and 90, and any time from the Tests page: six short parts, about 16 minutes, saved after each one. The first one can wait: it's offered on
three days in the first week. It's for comparing you to you. It isn't an IQ score.

**After ninety:** one simulation a day and what's due, about 15 minutes. First whatever you haven't played, then the ones that went the worst and the longest ago. The weekly page goes on.

| Part | Days | What changes |
|---|---|---|
| 1. Getting into it | 1 to 30 | you usually pick from a few answers |
| 2. Your own words | 31 to 60 | the big moments ask for your words first |
| 3. No hints | 61 to 90 | all of them do |

**Three ways to play each one:** *With suggestions* (no clock), *No hints* (you type), *Real time* (you type, and there's a clock).

**Rewind:** from the summary you can go back to any moment and play on from there.

**Your version** (overall level): 0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.9, 1.0.

## Where it is in the code

| | |
|---|---|
| `src/data/program.ts` | themes, what somebody can pick, and what the planner knows about each simulation. New simulations don't have to be added anywhere: it reads their header, and guesses what they're about |
| `src/core/ninety.ts` | lays out the ninety days. Every rule and every wish has a price, and it looks for the cheapest plan. Same picks, same plan. About half a second |
| `src/core/plan.ts` | what's on today's list, what comes back, weeks, help, plans and missions |
| `src/ui/today.ts`, `days.ts`, `week.ts`, `life.ts`, `journal.ts` | the pages |
| `scripts/ninety.mjs` | nine made-up players, sixty random picks, midnight and the clocks changing. Run it after changing any of these, and after adding simulations |
