# One life, and a few others

The same people come back in 196 simulations, and they have to add up. This page says what's true in the **main life**, which simulations play in **another one**, and
which ones are parts of a **story**. If you write a simulation, check it here first. Then:

```
node scripts/facts.mjs            every clash, and an error if there is one
node scripts/facts.mjs dev        everything we know about Dev, and which simulation says so
node scripts/facts.mjs the-loan   the facts in one simulation
node scripts/facts.mjs --lives    every "In this one" line
```

The facts are in `content/facts.tsv`, one per line: person, what about them, what's true, simulation, life, words. The words have to be in the simulation exactly like that. So if you
change a fact, change its line too, and if you write a new simulation, add its facts.

## The main life

* **You** are 34, and you're married to **Remy**. You've got two kids, **Cal** and **Dot**, and a house with a mortgage, number 47, next door to **Mirela**. You moved here nine years
  ago, when Cal was six, and before that you lived in Dayton. Both times it was for your job. You broke your arm in August.
* **Getting around:** you drive to work. Your car's gray, it's eleven years old, and the back window won't stay up. It's in the shop sometimes, and then you take the bus. On Tuesdays
  you work downtown and take the 14 home. You used to take the train to work, and your stop's the last one on the line.
* **Money:** you make $81,000, or $95,000 with the bonus. There's $19,000 for the kids' college, $4,000 for a new car, and a small emergency fund. You're not broke.
* **Work:** your company makes machines for stores: card readers, label printers, scales. **Harlow** builds warehouses, and they're the biggest customer. You run a small team.
  **Luis** has been with you for six years and takes care of Harlow. He's got three kids, a daughter, Diego and Elias (6, who dies
  before `first-day-back`), and his mother-in-law has dementia and lives with them. **Farah**, 29, is the
  best on the team, and she's been there three years. **Emiko**, 25, is from Columbus. She started last fall, and she writes software. **Colin** started the same week and does the same
  job, but he mostly helps out **Bram's** team. Bram has the same job as you, he's from Belgium, and he's divorced. **Gwen**, 52, has been your boss for three years and there for
  twenty-one. **Hollis** is her boss, and he's got a boat. **Tunde**, 35, from Baltimore, is in sales, and he's your friend. You two have lunch every week. Nobody's getting laid off.
* **Remy** teaches seventh-grade science. You've been together a long time (no number). Remy's brother lives near you, and Remy's parents, **Gloria** and **Arthur**,
  live in Ohio: a flight away, or eight hours by car. Arthur, 74, was a mailman. Gloria visits in February, and Arthur dies in `the-call`.
* **Cal** is 15, and he runs cross-country. Wes was his best friend since they were six. Jonah's his friend, and he likes Mateo. **Dot** is 7, she's in second grade, and her birthday's in May. Her teacher is
  Ms. Okafor. She's got asthma and an inhaler, she weighs 44 pounds, and she's got a fish that you feed. No dog, and no cat till Remy brings one home.
* **Your parents** are both alive, and they live half an hour from you. **Mom** (Linda) is 68. She did the books at a lumberyard, she makes chicken almost every Sunday, and she's started
  forgetting things. Her doctor is Dr. Feldman. **Dad** is 72, a retired electrician, and he drives a truck he shouldn't. His brother Dennis died at fourteen. Mom's brother is your
  uncle **Ray**, and he's married to **Carol**.
* **Val** is 41, seven years older than you. She lives ten minutes from your parents and does everything. She's married, with two kids, and Kayla's 17. **Nico** is 27. He drinks, and his
  longest time without it was seventy-one days, this spring.
* **Friends:** **Dev** since eighth grade. **Thandi**, 34, for nine years. She's a public defender, and she's married to Marcus. **Oscar** has a restaurant. He was married to Bettina for
  nine years, they got divorced two years ago, and he marries Pilar. **Garrett** for twenty-two years, on the first Saturday of the month. **Mirela** is 78. She walked out of Romania
  in 1981 with a baby. Her husband's been dead for eleven years.
* **You** are mostly okay: no drinking problem, no temper worth a name, a normal amount of tired.

**Everybody has a name of their own.** For somebody new, pick a name that isn't in `content/facts.tsv`, and look with `node scripts/extra/names.mjs`: it lists every name that's in more
than one simulation.

## Other lives

Some simulations change something big. They start with a line in the header that the player sees on the briefing, in the list and in "What's going on?":

```
whatif: In this one, your dad died two years ago.
```

It always starts with "In this one,". One short sentence, plain, no drama. It has to be true, and it never gives away the ending.

| Simulations | whatif |
|---|---|
| `after` | In this one, Remy had an affair. |
| `aisle-seven` | In this one, you've got a four-year-old. |
| `do-we-want-one` | In this one, you and Remy don't have kids, and you've never talked about it. |
| `four-a-m` `night-shift` | In this one, it's seven years ago, and Dot's a baby. |
| `friendly` | In this one, you're single. |
| `her-other-mother` | In this one, you adopted Dot. |
| `month-twenty-six` | In this one, you and Remy don't have kids, and you've been trying for a baby. |
| `not-my-mom` | In this one, you just moved in with Jamie, and Jamie's got a nine-year-old. |
| `second-drink` | In this one, you're single, and you just met Sasha. |
| `slow-down` | In this one, you and Sasha kept seeing each other. |
| `splitting-it` | In this one, you and Remy don't have kids, and you're just moving in together. |
| `telling-the-kids` | In this one, you and Remy are splitting up. |
| `the-fourteenth` | In this one, you and Remy lost a baby in January. |
| `the-kind-exit` | In this one, you've been dating Sasha for two months. |
| `the-lump` | In this one, Remy found a lump two weeks ago. |
| `three-grey-dots` | In this one, you're single, and Sasha stopped texting you back. |
| `we-should-talk` | In this one, you've been with Taylor for a year. |
| `what-you-said` | In this one, Remy's dad died two years ago. |
| `clearing-the-house` `the-house-on-alder` | In this one, it's a few years from now, and both your parents are gone. |
| `double-or-nothing` | In this one, it's a few years from now, and your mom's gone. |
| `mom-asks-who-you-are` `moving-mom` `the-form` `the-voicemail` | In this one, it's a few years from now, and your dad's gone. |
| `nine-years` | In this one, your dad walked out nine years ago. |
| `the-eulogy` | In this one, your dad was cruel to all of you, and he just died. |
| `through-the-wall` | In this one, your parents fight a lot. |
| `visiting-hours` | In this one, it's a few years from now, and your husband's gone. |
| `five-more-minutes` | In this one, you've wanted to be a nurse for six years. |
| `gwens-door` `the-reorg` `the-town-hall` | In this one, your company's running out of money. |
| `laid-off` | In this one, it's two years ago, and you work someplace else. |
| `letting-someone-go` | In this one, Bram works for you. |
| `round-it-up` | In this one, you test emergency buttons for older people. |
| `second-day` | In this one, you run an office supply store. |
| `sixty-days` | In this one, your company's laying people off. |
| `someone-who-speaks-english` | In this one, you run a store that sells cash registers, and Tunde works for you. |
| `the-complaint` | In this one, you work at the customer service desk in a big store. |
| `the-envelope` | In this one, your job is buying boxes for a company. |
| `the-hotline` | In this one, they laid off eleven people in March. |
| `the-joint-account` | In this one, you got laid off two years ago. |
| `the-resumes` | In this one, you run a small office, and Bram works for you. |
| `twelve-weeks` | In this one, you just got a new job. |
| `two-weeks` | In this one, you work at a food pantry. |
| `biscuit` | In this one, you've got an old dog named Biscuit. |
| `burnout` `i-need-help` | In this one, you haven't been okay for a while. |
| `fidget` | In this one, Dot gets in trouble at school all the time. |
| `mold` | In this one, you live by yourself in an apartment. |
| `nobody-came` | In this one, it's back in May, and Dot's turning seven. |
| `one-drink` | In this one, you quit drinking 140 days ago. |
| `opening-night` | In this one, you're inside the simulation, and everybody in here knows it. |
| `quick-tip-screen` | In this one, you're broke till Friday. |
| `the-flinch` | In this one, you've got a temper, and it's getting worse. |
| `the-kid-you-were` | In this one, you get to go back and sit next to yourself at nine. |
| `the-scale` | In this one, Cal's been skipping lunch, and nobody's noticed. |
| `upstairs` | In this one, you live in an apartment. |

`nobody-came` is still the main life, just last May. So the main life can remember it. It can't remember any of the others.

The ones where you're somebody else (`playing:`) don't need a line, because it's the same life. `gwens-door`, `visiting-hours` and `through-the-wall` have one because something else is
different, too. If you see another clash, add a line.

## Stories

Parts of a story come in order, a few days apart. The next part starts from how the last one went: `{farah_resigns:stayed}`, `{good_the_loan}`. Each part still works alone for
somebody who never played the others.

```
story: Farah | 3
```

| Story | Parts, in order |
|---|---|
| Farah | `the-prayer-room` `you-were-wrong` `the-only-one` (you're Farah) `farah-resigns` `exit-interview` |
| Emiko | `where-are-you-from` `the-quiet-one` `eleven-minutes` `everyone-saw` `the-hand` (you're Emiko) |
| Luis | `luis-is-slipping` `the-nine-oclock-rule` `credit` `first-day-back` |
| Bram | `reply-all` `bram-did-it-again` `ask-for-the-money` |
| The layoffs | `gwens-door` (you're Gwen) `the-reorg` `the-town-hall` |
| Nico | `nico-drinks` `sunday-lunch` `nico-2am` `day-three` (you're Nico) |
| Mom's memory | `the-voicemail` `moving-mom` `mom-asks-who-you-are` `visiting-hours` (you're Mom) `the-form` `clearing-the-house` |
| Dev | `last-call` `you-hurt-me` `plan-b` `dev-isnt-joking` |
| Oscar | `you-know-no-one` `between-them` `the-loan` `give-me-the-keys` `the-toast` `the-wedding` |
| Thandi | `shes-fine` `aisle-nine` `twelve-weeks` |
| Remy and Arthur | `glorias-visit` `the-call` `week-five` |
| Dishes | `the-dishes` `dont-fix-it` `the-dishes-again` (you're Remy) |
| Sasha | `second-drink` `slow-down` `the-kind-exit` |
| Cal | `the-drive-home` `i-hate-you` `cal-fifteen` (you're Cal) `cal-tells-you` `the-talk` |
| Dot and school | `homework-war` `she-didnt-tell-you` `dot-hit-someone` |

If two parts of a story don't fit (Luis's reason for being late, how long somebody has worked for you, what the company makes), change the narration, `before`, and if you have to a
spoken line, until they do.
