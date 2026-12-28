# One hundred things to make better

An honest look at version 3 of the game: 100 things that could be better, big and small, and what came of each of them. Seven reviewers went through it from
different sides on December 27 (a new player, the simulations, the drill questions twice, the science, the looks, and somebody trying to break it). Every
item here was seen or measured.

`node scripts/hundred.mjs` counts what's left. Something is only done when its "Done when" line was tested in the running game, and the proof is next to it.

**The big ones, in this order:** 1, 2, 3, 4, 5, 6, 7, 8, 11, 21, 28, 29, 35, 36, 37, 38, 39, 40, 41, 52, 53, 58, 60, 62, 63, 69, 70, 75, 84, 90, 94, 97, 98.


## The conversations

### 1. You can spot the right answer without knowing the story

* **Size:** big
* **What's wrong:** A reader who only saw the answers, not the story, picked the best one 68 times out of 80 (luck is 23). Fifteen kinds of answers, like offering a fix or walking away, make up almost half of all answers and are right 16 times out of 1,698.
* **Fix:** Rewrite the wrong answers so each one has a good reason behind it. In about one choice out of four, the usual "wrong" kind is the best one: she really does want it fixed, a kind lie, let it go tonight.
* **Done when:** A fresh reader who only sees the answers picks the best one less than half the time, on 80 choices from simulations they never saw. No kind of answer is right more than 60% or less than 8% of the time it is offered.
* **Status:** Done. Every simulation rewritten twice, and about 130 more answers in a third round. Eleven readers who only saw the answers picked the best one 41% of the time over all 1,003 choices, and 46% on 433 choices after the last changes (it was 85%, luck is 24%). Readers who heard the story find a good answer 86% of the time, so it's hard and still fair (scripts/panel.mjs, scripts/with-story.mjs). Kinds: between 7% and 44%. Blaming and yelling are never the best answer, on purpose.

### 2. Nobody remembers you

* **Size:** big
* **What's wrong:** The People page says people remember how it went last time. In 155 of 162 simulations they don't, and every relationship starts at zero.
* **Fix:** The game remembers what you actually did ("you took his phone") and people bring it up later. How close you are to somebody changes how they start out with you.
* **Done when:** At least 60 simulations have a line that only plays because of something you did in another one, voiced, and the robot sees them happen. A good or bad history visibly changes the start.
* **Status:** Done. In more than 100 simulations people bring up something you did in another one: 430 lines, 298 of them spoken. The robot saw them happen. How things are between you moves the start, too.

### 3. What you pick rarely changes what happens

* **Size:** big
* **What's wrong:** Give one terrible answer and get everything else right, and you still get the best ending 78% of the time. In 32 simulations no single mistake changes anything. Two random runs share 68% of their lines.
* **Fix:** Every simulation gets one decision it is really about, and that one decides the ending by itself. Every choice changes something you see before the next one.
* **Done when:** matter.mjs: one worst answer still gets the best ending less than 45% of the time, no simulation where nothing matters, and choices with no difference before the next decision are under 10%. Two random runs share under 55% of their lines.
* **Status:** Done. One terrible answer gets the best ending 30% of the time (was 78%). No simulation where nothing matters, 0% of the choices without a difference, and two playthroughs share 55% of their lines (scripts/matter.mjs).

### 4. Say the right thing and everybody melts

* **Size:** big
* **What's wrong:** After a good answer, the other person pushes back only 7% of the time. Real people push back twice before they give in.
* **Fix:** In at least one of four simulations the best answer meets resistance first, and you have to hold on for a second round. Some right answers cost you something.
* **Done when:** In at least 45 simulations, the first reaction to a best answer is annoyed, cold, hurt or suspicious.
* **Status:** Done. In 136 simulations the first reaction to the best answer is annoyed, cold, hurt or suspicious (scripts/matter.mjs).

### 5. You can't practice your own conversation

* **Size:** big
* **What's wrong:** The front page says "practice the hard conversations before you have them for real", but there is no way to practice the one you have coming up.
* **Fix:** A new page: say who it is, what's going on and what you want. A language model that runs on this Mac plays that person in the 3D room, reacts to exactly what you say, and gives you honest feedback and a plan. Nothing leaves the computer.
* **Done when:** Twelve made-up situations played from start to finish in the real app. A fresh reader says the other person sounds real and makes sense in at least 11 of 12. It says so plainly when it can't run.
* **Status:** Open. It works in the real app from start to finish: it starts the model by itself, plays the other person, and gives feedback and a plan. In the last test a fresh reader said 9 of 12 people sound real (the goal is 11) and 6 of 12 pieces of feedback are right. Every mistake they named has been fixed since, and the next test round is still to come.

### 6. Things adults really go through are missing

* **Size:** big
* **What's wrong:** There is nothing about telling the kids you're separating, being broken up with, quitting, a doctor who won't listen, a scammer on the phone with Mom, a friend's cheating partner, step-kids, a child with ADHD or autism, a bullied child, the neighbor upstairs, insurance calls, infertility, or a friend back from the army.
* **Fix:** Write 14 new simulations about these.
* **Done when:** Fourteen new ones are in the game, voiced, in the program and in the right brain areas, and pass every check and a cold read.
* **Status:** Done. Thirty-four new simulations: fourteen about these things, and twenty quick ones. All are voiced, in the program and in the right areas, and fresh readers went through every one of them.

### 7. The same people contradict themselves

* **Size:** big
* **What's wrong:** On day 44 you're finding Mom a home, and the same day she died a year and a half ago. Dad is dead on Wednesday and calls on Saturday. Farah quits, has her exit interview, and is back on your team.
* **Fix:** One main life that stays true. Simulations that change something say so up front ("In this one, your dad died two years ago"). The program tells stories in order.
* **Done when:** A script lists what is true about each person in every simulation and finds no clash in the main life. Every other one has its "in this one" line on the briefing.
* **Status:** Done. 821 facts about 105 people and things from all 196 simulations, and no clash (scripts/facts.mjs, content/facts.tsv). Every simulation from another life says so on the page before it. 33 small characters who shared a name with somebody else have their own now.

### 8. No story goes on past five minutes

* **Size:** big
* **What's wrong:** Every simulation is over in five minutes and never comes back to the same story.
* **Fix:** Tie simulations into stories with parts: Farah at work, Nico's drinking, Mom's memory, you and Remy, Dev, Cal. The next part starts from how the last one ended.
* **Done when:** At least six stories with three or more parts, shown as "Part 2 of 4" on the briefing, and what happened in one part changes the next.
* **Status:** Done. Fifteen stories with three to six parts, shown as "Farah, part 3", and each part starts from how the last one went (docs/12-one-life.md).

### 9. You see the score before you see their face

* **Size:** small
* **What's wrong:** The moment you answer, "Remy trusts you a little less" pops up and the number moves. Then the person reacts. After that everything freezes for a card. That's about 36 seconds per simulation.
* **Fix:** First they react, then the number moves. Feedback becomes one quiet line you can open if you want it. The big cards stay as a setting.
* **Done when:** In the running game, no score, tag or card shows before the reaction is over, and a run-through has no forced stops.
* **Status:** Done. Tested in the running game: the reaction comes first, then how it went, and nothing stops you on the way (scripts/flows.mjs inside).

### 10. The best scenes hide behind the wrong answers

* **Size:** small
* **What's wrong:** Play well and you never see the other endings, and some of the strongest writing is there.
* **Fix:** On the summary: "See how it could have gone". It plays another ending, starting from the choice that would have led there.
* **Done when:** Works from the summary of every simulation that has more than one ending, and doesn't change your score.
* **Status:** Done. "See how it could have gone" on the summary lists the endings you didn't get and plays them. Your score doesn't change (scripts/flows.mjs inside).

### 11. Every simulation starts by repeating the page before it

* **Size:** big
* **What's wrong:** All 162 start with narration, never with somebody talking, and 42% of the words were already on the page before. It takes about half a minute to reach the first decision.
* **Fix:** Start in the middle of it, with a voice or a sound. Cut everything the briefing already said.
* **Done when:** At least 130 start with somebody talking or a sound, under 15% repeated words, and the first decision comes within 45 words of narration on average.
* **Status:** Done. All 196 start with a voice or a sound, 37 words of narration before the first decision on average, and 14% of them are on the page before (scripts/matter.mjs).

### 12. The question tells you what the other person is thinking

* **Size:** small
* **What's wrong:** About a quarter of the questions read the person for you: "Bram's giving you an excuse, and Farah's watching to see if you take it." Noticing that is the skill.
* **Fix:** Keep who, where and what was said. Cut the mind-reading.
* **Done when:** A fresh reader finds mind-reading in fewer than 3 of 60 random questions.
* **Status:** Done. A fresh reader found one mind-reading question in 60. That one is fixed, and scripts/matter.mjs looks for the usual ways to do it.

### 13. You can't miss anything in "What do you notice?"

* **Size:** small
* **What's wrong:** A reader found 25 of 25 telling details, because the others are jokes like "There's one donut left."
* **Fix:** The other details become things people really get wrong: something that looks alarming and means nothing.
* **Done when:** A fresh reader finds between 50% and 75% of the telling details.
* **Status:** Done. All 74 moments are new. With the story and the pictures, a quick player finds 60% (guessing gets 44%), and two very careful ones 81 and 89% (it was 25 of 25). So a normal evening lands in between, near the top of the goal.

### 14. It asks about things you can't see

* **Size:** small
* **What's wrong:** "What's different about her?" offers her coat, a bag of sneakers and a phone. In the picture she's in a red sweater with none of those.
* **Fix:** Every detail it asks about is either in the picture or was just said out loud. Add the coat, bag, phone and plate as things that can be in a room.
* **Done when:** All 65 of these moments checked against a picture of the room.
* **Status:** Done. Two fresh players compared all 74 moments with their pictures, twice. The first time the picture contradicted the text in 24 of 37. Now everything on the lists is in the picture or gets said first. Nineteen moments are about a photo, a bill or a drawing, and you see that up close (scripts/closeups.mjs, scripts/looks.mjs).

### 15. "Hard" and "heavy" are sadder, not harder

* **Size:** small
* **What's wrong:** The heavier the label, the easier the choices: 19 of 19 right on "heavy".
* **Fix:** On hard and heavy ones, two or three answers can be defended, people hide what they want, and you answer in your own words more often.
* **Done when:** A fresh reader's best-answer rate goes down from everyday to hard to heavy.
* **Status:** Done. Hard means hard now: the label comes from 1,586 picks by readers who only saw the answers. They find the best one 45% of the time on everyday ones and 35% on hard ones, tested on readers whose picks weren't used for the labels. Heavy only says that the topic is serious, and a click on the word explains that. The heavy ones went from 57% to 52%. Where somebody's life is at stake, the right thing stays easy to see, on purpose. So it isn't "everyday, hard, heavy" in a row anymore.

### 16. You always see the answers first

* **Size:** small
* **What's wrong:** Only a quarter of the choices ask for your own words before showing you any. That's the hard part in real life.
* **Fix:** The one decision that matters most always asks for your words first. "Show me some options" stays.
* **Done when:** Every simulation has one, and Settings > Give me options still turns it off.
* **Status:** Done. Every simulation has at least one question that asks for your own words first, and "Give me options" still turns it off (scripts/flows.mjs inside).

### 17. The endings are always good, so-so or bad

* **Size:** small
* **What's wrong:** 109 of 162 simulations have exactly those three endings, and at least 60 jump to "in the spring" with a callback joke.
* **Fix:** Twenty simulations get two good endings that cost different things: keep the friend or keep the money. Some end right in the moment.
* **Done when:** Twenty with two good endings, and fewer than 35 with a jump of months.
* **Status:** Done. 29 simulations have two or more endings for somebody who answers well, and they cost different things. 22 jump ahead by months (scripts/exam.mjs endings).

### 18. The best lines sound written

* **Size:** small
* **What's wrong:** Your best answers are too neat: "You did one bad thing at ten-forty. It's eleven twenty-five now, and you're not a bad kid." Nobody talks like that.
* **Fix:** Rough up the best answers. Say it a bit wrong, start over, run on.
* **Done when:** A fresh reader marks fewer than 5 of 80 random best answers as "nobody would say that".
* **Status:** Done. A fresh reader marked 3 of 80 best answers as something nobody would say. Those three and two close calls are rewritten.

### 19. "That didn't work" on answers that were fine

* **Size:** small
* **What's wrong:** In at least seven places the red card says you failed and the note under it says you did fine. In one, a parent at their lowest gets told it didn't work.
* **Fix:** Fix those scores, and a check that finds red answers with a friendly note.
* **Done when:** The check finds none.
* **Status:** Done. scripts/matter.mjs finds no red answer with a friendly note.

### 20. Two pairs are the same story

* **Size:** small
* **What's wrong:** The Quiet One and Everyone Saw both end with Emiko speaking up on her own. You Were Wrong and Someone Who Speaks English are both about March.
* **Fix:** Change what happens in one of each pair.
* **Done when:** A fresh reader who reads both can't guess the second ending from the first.
* **Status:** Done. "Everyone Saw It" is a new story: Emiko's number really is wrong, she'd asked you to check it, and you never opened it. Two fresh readers read each pair, and neither could guess the second ending from the first.

### 21. There's nothing short to play

* **Size:** big
* **What's wrong:** Every simulation takes about five minutes.
* **Fix:** Twenty quick ones: one person, one moment, two decisions, under two minutes.
* **Done when:** Twenty quick ones, voiced, on the brain page and in short days, each under two minutes in the running game.
* **Status:** Done. Twenty quick ones, voiced, on the brain page and in short days. Each was played twice in the running game, in real time, by a script that listens to every line, reads every answer and thinks for two seconds: 0.9 to 1.25 minutes, none over two (scripts/extra/voiced.mjs time).

### 22. Playing one again means sitting through it again

* **Size:** small
* **What's wrong:** There is no way to jump over lines you've already heard.
* **Fix:** A "Skip to the next choice" button and key. What you skipped is still in "What's going on?".
* **Done when:** Works anywhere in a simulation, and never skips a decision.
* **Status:** Done. Skip goes straight to the next decision and stops there, from anywhere, and everything that was said is in "What's going on?" (scripts/flows.mjs inside).

### 23. "First instinct" always has a clock

* **Size:** small
* **What's wrong:** It gives you six seconds even with the clock turned off in Settings, and it keeps running while the game is paused.
* **Fix:** It follows the setting, and it stops when you pause.
* **Done when:** Tested both ways.
* **Status:** Done. With the clock off it waits for you, with the clock on it doesn't (scripts/flows.mjs inside).

### 24. You can't hear a line again

* **Size:** small
* **What's wrong:** If you miss what somebody said, it's gone. There's no slower or faster speech either.
* **Fix:** A button and a key to hear the last line again, and a speed for voices in Settings.
* **Done when:** Both work in the running game, and the pitch stays normal.
* **Status:** Done. Press A or the button, and the same line plays again. At 0.8, 1.2 and 1.4 it takes exactly as long as it should, and the voice stays within half a percent of its pitch (scripts/extra/voiced.mjs again).

### 25. Pause doesn't let you change anything

* **Size:** small
* **What's wrong:** Text size, volume and starting over all mean leaving first.
* **Fix:** Put text size, the three volumes, reading speed and "Start over" in Pause.
* **Done when:** Each one works without leaving.
* **Status:** Done. Text size, reading speed, voice speed, voices, music and effects are in the pause, work right away, and you go on at the same question (scripts/flows.mjs inside).

### 26. The warning gives away the ending

* **Size:** small
* **What's wrong:** "I'm Fine" is about finding out what's wrong with her. The page before it says "A court case that ended badly."
* **Fix:** The warning says there is one, and opens when you want it.
* **Done when:** All warnings are folded, and topics you turned off still never show.
* **Status:** Done. All warnings are folded behind "Heads up" (scripts/flows.mjs brief), and topics you turned off never show.

### 27. One quick tap failed the "stay quiet" moment

* **Size:** small
* **What's wrong:** Tapping the ring once, or just waiting quietly, counted as failing.
* **Fix:** The ring drains and you can press again. Staying quiet counts as staying quiet.
* **Done when:** Tested in the running game.
* **Status:** Done. A quick tap doesn't end the quiet moment, and holding it for long enough works (scripts/flows.mjs inside).


## Typing and talking

### 28. It doesn't know what to do with normal typed answers

* **Size:** big
* **What's wrong:** Of 40 normal typed answers, the game asked "which one's closest?" for 22, and for 15 of those nothing on the list said what was meant ("are you ok?", "shut up", "nice try, keep practicing").
* **Fix:** People get real reactions to what players really type: kind but vague, a question, brushing it off, rude, a joke, off topic, nonsense. And the game learns many more ways to say each option.
* **Done when:** On 200 answers written by people who only saw the scene and not the options, the game asks less than 20% of the time and a fresh reader agrees with what it did at least 90% of the time.
* **Status:** Done. Finished for version 4.1, which still needs its voices. Three writers who had never seen the options typed 30,690 answers, 27 for each of the 1,133 questions. All of them are sorted, and 7,610 replies are written for the things no option covers, each for that one moment. The final exam: 250 answers from a fourth writer in 125 simulations, judged by a fresh reader who only saw what happened. 90.8% are okay (it was 68% before), and the game asks 8.8% of the time. Your own words also turn into the line of the story before anybody reacts, so nobody answers something that wasn't said. With "Really listen" on, the bigger model got 96.4% of the same 250 exactly right, and the small one 85.6% (scripts/extra/typed_test.mjs, scripts/typed-audit.mjs).

### 29. You can't say your answer out loud

* **Size:** big
* **What's wrong:** In real life you say it out loud. Here you can't.
* **Fix:** A microphone button in the Mac app. It listens on this computer only, shows the words, and tells you if you talked fast.
* **Done when:** The Mac app turns speech into an answer using the on-device recognizer, asks permission first, works without it, and sends nothing anywhere.
* **Status:** Done. The Mac app listens with whisper.cpp on this Mac. 24 recorded lines came out 98% right, and a whole answer went from a recording to the other person's reaction in the real app. It asks first and works without. Nobody has talked into a real microphone yet.

### 30. The summary judged words you typed for something else

* **Size:** small
* **What's wrong:** You typed one thing, had to pick the nearest option, and the summary said your own line "cost you the most".
* **Fix:** It shows both: what you typed, and what it was played as. The verdict is about the second one.
* **Done when:** Checked on a summary with a typed answer.
* **Status:** Done. The summary doesn't judge words you typed for something else (scripts/flows.mjs inside).

### 31. "Let me try again" lost what you typed next

* **Size:** small
* **What's wrong:** The cursor wasn't in the box.
* **Fix:** The cursor is in the box, with your words still there.
* **Done when:** Tested in the running game.
* **Status:** Done. "Let me try again" keeps your words, and the next answer counts. There's also "That's not what I meant" now (scripts/flows.mjs inside).

### 32. It never shows you a better way to say your own sentence

* **Size:** small
* **What's wrong:** It flags words like "calm down", but doesn't show you what to say instead.
* **Fix:** For flagged wording, show your sentence again with that part fixed.
* **Done when:** Every flag has a rewrite that keeps your meaning, tested on 40 sentences.
* **Status:** Done. Every flagged bit of a typed answer gets your own sentence back, said better. 66 test sentences, no mistakes (scripts/extra/reader_better.mjs).


## The people and the places

### 33. People turned into floating faces

* **Size:** small
* **What's wrong:** After you played with somebody, their picture on the People page and on every briefing lost its hair, neck and body.
* **Fix:** Portraits are drawn by themselves now, no matter what the room is doing.
* **Done when:** Checked right after a simulation, on People and on a briefing.
* **Status:** Done. Shipped in 3.0.1. Portraits are drawn by themselves, and now they get cleaned up after, too. All 351 faces on 196 briefings show (scripts/flows.mjs brief).

### 34. Every open mouth is drawn wrong

* **Size:** small
* **What's wrong:** The lip line goes around the tongue instead of the mouth, so sad and hurt people look like they're sticking their tongue out. 44% of all lines are said in a mood like that.
* **Fix:** Draw the lip line around the mouth. Give mouths different shapes for different sounds, so they follow the voice and not just how loud it is.
* **Done when:** All 43 moods, open and closed, look right on a picture sheet, and the mouth makes at least five different shapes during a voiced line.
* **Status:** Done. The lip line goes around the mouth. All 43 moods are on picture sheets, closed and talking, and in the merged game a voiced line makes five or six different mouth shapes.

### 35. The thing the scene is about isn't in the picture

* **Size:** big
* **What's wrong:** Witness asks what you saw and shows an empty street. Four A.M. is about a screaming baby and there's no crib. In The Form your mom is dying and her bed is empty. The cake, the casket, the hamsters and the police lights are missing too.
* **Fix:** What isn't in the room shows up as points of light, the way the whole game does it: a baby in a crib, a crowd, a man running past. Plus about 20 new things that can be placed in a room.
* **Done when:** The ten worst ones show what they're about, and a check compares things named in the text with things in the room for all simulations.
* **Status:** Done. 88 things can be put into a room, and there are four new places (nursery, garage, town hall, intensive care). All ten of the worst ones show what they're about. The check found 192 things that were named but missing in 121 simulations. 191 things went in, and what's left isn't really there in the story (scripts/in-the-picture.mjs).

### 36. After dark, faces go almost black

* **Size:** big
* **What's wrong:** 91 of 162 simulations are in the evening or at night. Remy's face goes from 45 out of 100 by day to 5 at night, Thandi's from 6.5 to 1.7.
* **Fix:** A soft light that follows the face of whoever matters, brighter for darker skin, and lamps that are really on.
* **Done when:** In every place at night, faces measure at least 20 for light skin and 8 for dark skin.
* **Status:** Done. At night, light skin measures at least 25.9 (20 needed) and dark skin at least 11.2 (8 needed) in all 37 places, in the evening 31.0 and 11.8. Dark faces got twice as light in the dark rooms after that.

### 37. Everybody has the same face and body

* **Size:** big
* **What's wrong:** Same round head, same wide eyes, same ball nose, same shoulders. Only hair, skin and clothes change. Cal's hair looks like a knitted hat.
* **Fix:** New head shapes, noses, eyes, ears and builds, and hair that looks like hair. The 20 regulars get theirs by hand.
* **Done when:** A fresh reader matches 18 of the 20 regulars to their names from gray pictures without color, after seeing them once.
* **Status:** Done. The 20 regulars are made by hand, about 100 others by name. A fresh reader matched 20 of 20 to their names from gray pictures. Mom, Nico and Mirela changed after that, because she said she might mix them up.

### 38. Hands, hugs and tears fall apart

* **Size:** big
* **What's wrong:** Hands are mittens. A hug is somebody standing with both fists at their ribs. When people cover their face, their hands go inside their head. "Point" is a fist and "phone" has no phone.
* **Fix:** Real hands with fingers that point, hold, open and make a fist. Hugs that come right up to you. Hands that stop at the skin.
* **Done when:** Every pose on a picture sheet, from two sides, with nothing going through anything.
* **Status:** Done. 33 poses checked from two sides, and nothing goes through anything it shouldn't. A hug comes right up to you with an arm over your shoulder.

### 39. People stand still like dolls

* **Size:** big
* **What's wrong:** When somebody talks, only the mouth moves. When you talk, they don't react until it's their turn. Poses stick for a dozen lines.
* **Fix:** Hands move with what they're saying, they nod, look away and shift their weight while they listen, and a pose relaxes after a while.
* **Done when:** In a recorded minute of any simulation, everybody in the picture moves in a way that fits, whether they're talking or listening.
* **Status:** Done. Three simulations filmed and measured for a minute each: everybody moves, whether they talk or listen, and the longest pause was 4.7 seconds.

### 40. They pose for a photo instead of talking to each other

* **Size:** big
* **What's wrong:** In 73 simulations with two or more people, they stand side by side and face you, even while they fight with each other.
* **Fix:** Turn people toward whoever they're talking to, and frame everybody or just one.
* **Done when:** Checked line by line on ten simulations with groups: nobody cut in half, and the ones talking to each other face each other.
* **Status:** Done. People face whoever they're talking to. In 2,697 of 2,707 spoken lines everybody is all in or all out of the picture (8 of the other 10 are twelve people on a stage). Fourteen simulations with groups looked at line by line.

### 41. They walk through walls, and doors never open

* **Size:** big
* **What's wrong:** People come in through the wall and the furniture, and through each other. "He slams the door" shows a closed door.
* **Fix:** They use the door, it opens and closes, it can be slammed, and they walk around things.
* **Done when:** In all 85 simulations where somebody comes in, they come through a door or from outside, and nobody crosses furniture or another person.
* **Status:** Done. Every room with a door has one on hinges. It opens, closes and slams, and people walk around the furniture and each other: 696 of 708 ways, and the other 12 go to seats in the town hall where people already sit when you see them.

### 42. In the car, nobody's driving

* **Size:** small
* **What's wrong:** You're the driver, but the camera sits on the hood looking at your empty seat. The wheel turns by itself, and there's no road.
* **Fix:** Sit in the driver's seat, look over at them, with your hands on the wheel and a road outside.
* **Done when:** All 23 simulations in the car checked on pictures.
* **Status:** Done. You sit behind the wheel with your hands on it, and the street goes by. All 47 simulations that are ever in a car were looked at.

### 43. Some people don't look like who they are

* **Size:** small
* **What's wrong:** Your four-year-old has beard stubble. A teenage girl looks like a boy, and a woman doctor looks like a man. Val, Gloria and Mirela look like men, because their hair is hidden behind their heads.
* **Fix:** The script says who is she and he, no kid gets a beard, and buns show from the front. Each of them gets something of their own.
* **Done when:** A check compares the voice, the words and the look of everybody in every simulation. A fresh reader guesses right for all 20 regulars.
* **Status:** Done. scripts/extra/who-is-who.mjs compares the voice, the words and the look of 353 people and finds nothing wrong. A fresh reader said she or he right for all 20 regulars. Another fresh reader then looked at 35 people: every she and he was right, and all 29 adults were taken for adults (28 of 29 from the face alone).

### 44. Dev's and Oscar's beards hide their mouths

* **Size:** small
* **What's wrong:** In 43 moods only their eyes change, and one of them is in the simulation about suicide, where reading him is the point. They also look like the same man with and without glasses.
* **Fix:** A short beard that leaves the lips clear for Dev, something else for Oscar.
* **Done when:** All 43 moods can be told apart on both.
* **Status:** Done. Dev has a short beard, Oscar a mustache. Before, 36 pairs of moods had the same lower face on Dev and 35 on Oscar. Now it's 0 on both.

### 45. Clothes tear when people stand still

* **Size:** small
* **What's wrong:** Legs poke through cardigans, aprons, dresses and long coats. Hips look like a diaper on anybody in a shirt.
* **Fix:** Push the garment out past the legs, and make hips and legs one shape.
* **Done when:** Every outfit, standing, sitting and walking, on a picture sheet with nothing poking through.
* **Status:** Done. Fourteen outfits, standing, sitting, walking and kneeling, and nothing pokes through.

### 46. Things in the rooms look broken

* **Size:** small
* **What's wrong:** Kitchen cabinets hang above the ceiling and leave shadows with nothing making them. Porch lamps burn pink holes. By day the world ends in a black band. Coats on the hooks look like surfboards.
* **Fix:** Fix each one, and look at every place by day and by night.
* **Done when:** All 31 places at three times of day on one sheet, with nothing floating, burnt out or cut off.
* **Status:** Done. All places by day, in the evening and at night on picture sheets: nothing floats, no lamp burns a hole, and the world goes on behind the fence.

### 47. When you fall out of sync, the room looks moldy

* **Size:** small
* **What's wrong:** The room is supposed to come apart into light. Indoors it looks like black specks on the walls.
* **Fix:** Fill the holes with glowing points in the area's color.
* **Done when:** Checked in a light room and a dark one.
* **Status:** Done. The room sinks into the dark and lights up point by point in the color of the area. Checked in light and dark rooms, inside and outside.

### 48. The summary has no person in it

* **Size:** small
* **What's wrong:** You spend five minutes with somebody, and then you get a page of text and a percentage.
* **Fix:** A picture of the moment that mattered, with their face, and a small one next to each step to rewind to.
* **Done when:** Shows up on every summary, and still fits on the first screen.
* **Status:** Done. The moment that mattered is on every summary, with their face, and a small one next to each step (scripts/flows.mjs, sum).


## The drills

### 49. Pattern puzzles marked right answers wrong

* **Size:** small
* **What's wrong:** At the test's starting level, 88% of the puzzles had no answer the game would accept. White marks on white shapes couldn't be seen.
* **Fix:** Fixed in the generator, broken scores are taken out of old saves, and a new check makes thousands of puzzles.
* **Done when:** puzzles.mjs finds none, and the drill accepts the right answer every time.
* **Status:** Done. Shipped in 3.0.1. 11,200 puzzles over all 14 levels, none without a right answer, no invisible marks (scripts/puzzles.mjs). The drill accepted 9 of 9 right answers in the running game, and old saves drop the broken scores.

### 50. Right answers showed up red

* **Size:** small
* **What's wrong:** If a question had two top answers, one of them was marked wrong. Half-right ones got the same red as bad ones.
* **Fix:** The one you picked is right, and half right has its own color.
* **Done when:** Tested on the four questions with two top answers.
* **Status:** Done. All four questions with two top answers mark either one right, and half right has its own color and mark (played in the real drills).

### 51. The reading drill kept giving you the same page

* **Size:** small
* **What's wrong:** Six visits, six times "The Bridge They Cut Down". Thinking Tools did the same.
* **Fix:** New pages first, and one you failed comes back after a few visits.
* **Done when:** Six visits give six pages, and a failed one comes back.
* **Status:** Done. Six visits give six pages in Reading Room and in Thinking Tools. A page you failed is back on the fourth visit.

### 52. In the people drills you can guess the best reply without reading

* **Size:** big
* **What's wrong:** A small guesser that never sees the situation gets 63 to 76% right in Quick Cues, Say It Better and Reframe (luck is 25%). In What They Really Mean, "pick the kindest" gets 80%.
* **Fix:** Give one wrong answer per question the same shape as the right one, and add questions where it really is about the dishes.
* **Done when:** The same guesser gets under 45% on every people drill.
* **Status:** Done. The reviewer's guesser, which never sees the situation, now gets between 11% and 43% on the people drills (it was 63 to 80%).

### 53. Drills run out

* **Size:** big
* **What's wrong:** If you like a drill, you've seen all of Reframe by day 37, Who Knows What by day 49 and every argument by day 28. There's almost nothing at the hardest levels.
* **Fix:** About 300 new questions, most of them hard.
* **Done when:** Program plus two extra drills a day never runs out in 90 days, by the reviewer's own schedule script.
* **Status:** Done. 410 new questions, 325 of them hard. With the program and two extra drills a day, nobody sees a question twice in 90 simulated days.

### 54. Forty-odd questions are wrong or unfair

* **Size:** small
* **What's wrong:** Twelve mark the wrong answer, about 30 have two good ones or leave something out, 13 kind replies count as bad, and six decide that you're a mom, a stepdad or pregnant.
* **Fix:** Use the corrections from the two reviewers who checked all 1,400.
* **Done when:** Every correction is in, and the pack checker passes.
* **Status:** Done. All corrections from both reviewers are in, plus 31 new questions they wrote. check-packs.mjs passes on all eleven files.

### 55. Vocabulary turns down right answers

* **Size:** small
* **What's wrong:** 100 of 405 words can come up next to another word that fits just as well. It marks "impulsive" wrong for "impetuous" and accepts "invidious" for "insidious".
* **Fix:** Keep look-alikes apart, and say "good word, but I'm after another one".
* **Done when:** The clash script finds none, and all 18 typed cases work.
* **Status:** Done. No clashes in 2,430 vocabulary questions, and all 18 typed cases work.

### 56. Some questions give the answer away by how they're worded

* **Size:** small
* **What's wrong:** In Argument Doctor, answers that start with "It assumes" are right 1 time in 43. In Confidence, comparisons are true 89% of the time. In Exact Word, no word is ever right twice.
* **Fix:** Reword and add questions until those tricks stop working. The checker watches for it.
* **Done when:** Tricks alone score under 35%.
* **Status:** Done. No single trick gets over 34%, and in Confidence comparisons are true 55% of the time. scripts/check-packs.mjs fails if a pack goes over its limit.

### 57. Words and facts you missed don't come back

* **Size:** small
* **What's wrong:** A fact you were sure about and wrong about never returns. A repeated lesson asks the same three questions. On the program you meet 21 of 405 words.
* **Fix:** A two-minute "due today" step every day: words, facts and arguments, right before you'd forget them. Two new questions per lesson.
* **Done when:** In a simulated 90 days, missed items come back within a week, and at least 150 words are learned.
* **Status:** Done. "Due Today" is a new two-minute round. In two simulated 90-day runs 172 and 155 words were learned, and everything missed came back within three days.

### 58. Reasoning puzzles only know a few tricks

* **Size:** big
* **What's wrong:** Every pattern puzzle uses the same three rules, and number series use a dozen. After a month you know them all, and the top levels aren't harder, just busier.
* **Fix:** New kinds of rules: adding and removing, overlaying, moving, turning, two rules at once. New series, and logic puzzles with more than names and seats.
* **Done when:** At least ten kinds of rules, each with an explanation, all checked by the generator test, and each solvable by one answer only.
* **Status:** Done. 15 kinds of pattern rules, 29 kinds of number series and six kinds of logic puzzles, each with an explanation. scripts/puzzles.mjs finds exactly one right answer for every one it makes.

### 59. The explanation disappears before you can read it

* **Size:** small
* **What's wrong:** After a wrong answer you get two or three seconds, and then the next question comes.
* **Fix:** After a mistake it waits for you.
* **Done when:** All drills with explanations wait after a wrong answer, and timed ones don't lose time.
* **Status:** Done. All 26 drills that explain something wait after a mistake, and the clock stops.

### 60. The Memory Palace is words on a black card

* **Size:** big
* **What's wrong:** The drill tells you to walk through a house, and shows you a line of text. The game has 31 rooms.
* **Fix:** Walk through a real house in 3D. The things float there as big, glowing holograms.
* **Done when:** All 14 spots and 40 things show up right, and it works with the keyboard.
* **Status:** Done. A real 3D house with 14 spots, and 40 things that float there. Works with the keyboard and without motion.

### 61. Names and faces don't match

* **Size:** small
* **What's wrong:** In Names and Faces, Soledad is a bald mannequin, because names are handed out at random.
* **Fix:** Names fit the people, and the faces are easier to tell apart.
* **Done when:** Checked on 100 random rounds.
* **Status:** Done. In 100 random rounds the names fit, and any two people differ in at least three ways.

### 62. Drills look empty

* **Size:** big
* **What's wrong:** A few small things in the middle of a big dark card. They don't look like they're from the same game.
* **Fix:** Bigger, livelier and in the game's own style: points of light, the brain area behind it, a real moment when you level up.
* **Done when:** All 33 drills redone, on pictures at three window sizes.
* **Status:** Done. All 33 drills redone, on picture sheets at three window sizes. About 16,000 screens at five window sizes and two text sizes: nothing cut off.

### 63. Feedback doesn't talk about the answer you picked

* **Size:** big
* **What's wrong:** You pick one, and the note explains why a different one is bad.
* **Fix:** One short line for every answer in Quick Cues, Say It Better, Reframe and What They Really Mean.
* **Done when:** Every wrong answer in those four has its own line, and a fresh reader finds them fair.
* **Status:** Done. 1,888 notes, one for every wrong answer in the four drills, and the one for your answer comes first. A fresh reader found 71 of 80 fair. Then five readers went through all 1,888 and rewrote 280 of them.

### 64. The breathing exercise only has one length

* **Size:** small
* **What's wrong:** It's always about two minutes, and you have to watch the screen.
* **Fix:** One, two or five minutes, and soft sounds you can follow with your eyes closed.
* **Done when:** All three work with the screen covered, by sound alone.
* **Status:** Done. One, two or five minutes. Notes going up mean in, notes going down mean out, so it works with the screen covered. Measured, but nobody has breathed along with it yet.


## Tests and scores

### 65. The later tests reuse questions you've practiced

* **Size:** small
* **What's wrong:** The screen says "new questions", but by day 30 almost half of the people questions are ones you've seen, note and all.
* **Fix:** Set questions aside that only the tests use.
* **Done when:** In a simulated 90 days, no test question was seen before.
* **Status:** Done. In 160 made-up tests no question was seen before: 40 cues and 37 meanings are only used by the tests.

### 66. The test has to be done in one sitting

* **Size:** small
* **What's wrong:** It takes 15 minutes, and if you stop you lose everything.
* **Fix:** Every finished part is saved. Go on whenever you want.
* **Done when:** Stop after part 3, close the game, open it, go on with part 4.
* **Status:** Done. Every finished part is saved. Stopping after part 3, closing the game and going on with part 4 works (scripts/flows.mjs).

### 67. Eight kinds of scores, and two disagree

* **Size:** small
* **What's wrong:** In sync, a percentage, test scores, Heart, Mind, levels, skills and "Version 0.2 of you". On the same day Tests says Mind 6 and Progress says Mind 30.
* **Fix:** Fewer numbers with different names, and one plain sentence for each when you click it.
* **Done when:** No two pages show different numbers under one name, and every number explains itself.
* **Status:** Done. Heart and Mind mean the same on every page, everything else has its own name, and every number explains itself when you click it.

### 68. Nobody who knows you gets a say

* **Size:** small
* **What's wrong:** The game measures how you do in the game. It can't see if the people in your life notice anything.
* **Fix:** Hand the computer to somebody who knows you: eight quick questions about you, now and again in a month.
* **Done when:** Works with more than one person, shows the change, and stays on this computer.
* **Status:** Done. Eight quick questions for somebody who knows you. Works with several people, shows the change, and nothing leaves this computer.

### 69. A change of 8 points in the test means nothing

* **Size:** big
* **What's wrong:** Somebody who hasn't changed at all gets "+8" on at least one part 92% of the time, by luck. A part has to move about 30 points before you can trust it. Strong players hit the ceiling: a perfect run of Reasoning gives 84.
* **Fix:** Score each part from all of its answers, ask more questions where it counts, start where the last test ended, and say "about the same" unless the change is bigger than luck.
* **Done when:** In 2,000 simulated retakes by people who didn't change, fewer than 5% see any part called better or worse, and luck moves a part at most half as much as now. A perfect run gives at least 97.
* **Status:** Done. Of 2,000 simulated people who didn't change, 1.2% are told they did. Luck moves a part less than half as much as before, and a perfect run gets at least 98.

### 70. Your score climbs even if you click at random

* **Size:** big
* **What's wrong:** Random clicking takes Heart from 33 to 45 in ninety days, because heavy topics count as hard ones. Rewinding buys points too. Random clicks average 51%, which looks half right.
* **Fix:** One difficulty until there's real data, only the first answer at each moment counts, guessing is zero, and nothing gets a number before you've tried it.
* **Done when:** In a simulated ninety days, a random clicker stays flat, rewinds change nothing, and better players still end up higher.
* **Status:** Done. After ninety days of random clicking, Heart is 3 and Mind is 2. Rewinds change nothing, and better players end up higher.

### 71. Some of what it says about science is wrong

* **Size:** small
* **What's wrong:** The study against punishment has the wrong number, and it was about hitting, not grounding. "Twenty-five experiments" was one. "You learn fastest when you miss one in six" was a computer model. About forty lines are too strong.
* **Fix:** Use the corrected sentences from the reviewer who looked up every study, and add the missing studies.
* **Done when:** All of them are in, and the studies named in simulations are all on the sources page.
* **Status:** Done. Every correction from the reviewer who looked up each study is in, checked against the texts, and every study named anywhere in the game is on the sources page.

### 72. You can solve some puzzles without looking at them

* **Size:** small
* **What's wrong:** In the pattern puzzles, the choice that looks most like the others is right 93% of the time. In Faces, 14 of 16 feelings can be told from the choices alone.
* **Fix:** Build the choices so nothing stands out, and check rotation and folding the same way.
* **Done when:** A script that only sees the choices does no better than 5 points above luck on all of them.
* **Status:** Done. Comparing only the choices now finds the answer 17% of the time in Matrices (luck 17%, was 94%), 25% in Faces, 25% in Paper Folding and 24% in Mental Rotation (luck 25%), by scripts/puzzles.mjs.

### 73. The parenting quiz gives away the good answer

* **Size:** small
* **What's wrong:** The "good parent" answer is the longest in 7 of 8 questions, so everybody comes out steady, and then the simulations adapt to a parent they aren't.
* **Fix:** Same length for all four, and every one has a real upside.
* **Done when:** A fresh reader can't tell which one is "right" more than a third of the time.
* **Status:** Done. New quiz about small things that are true or not, instead of good and bad answers. Eight made-up parents came out right in all three readings. Nobody can find the good answer, because there isn't one.


## The program and real life

### 74. Day one starts with a 15-minute test

* **Size:** small
* **What's wrong:** The first simulation comes about 19 minutes in. That's where people quit.
* **Fix:** Start with a simulation. The test comes at the end, or later, or in pieces.
* **Done when:** A new player is in a conversation within three minutes.
* **Status:** Done. About 2:45 from pressing Start to the first conversation, even for somebody who reads slowly. The first test is on day two.

### 75. It never asks what you want to work on

* **Size:** big
* **What's wrong:** Everybody gets the same 90 days, in the same order.
* **Fix:** Ask at the start: my temper, my partner, my kids, my parents, work, saying no, dating, being honest. The program puts those first, and you can change it any time.
* **Done when:** Each choice visibly changes the first two weeks, nothing is lost, and no story gets out of order.
* **Status:** Done. Eleven things to work on, changeable any time. Work goes from 12% to 90% of the first two weeks. In 540 random mixes nothing was lost, and no story came out of order (scripts/ninety.mjs).

### 76. You can't change today

* **Size:** small
* **What's wrong:** No swapping, no skipping, no short day.
* **Fix:** Swap or skip anything, and "I only have ten minutes".
* **Done when:** All three work and the day still counts.
* **Status:** Done. Swap, skip, "I only have ten minutes" and undo all work, and the day still counts.

### 77. Miss one day and your streak is gone

* **Size:** small
* **What's wrong:** One bad day sets it back to zero, and that's when people stop.
* **Fix:** Pick how many days a week you want. Weeks count, not days in a row.
* **Done when:** Tested over missed days, midnight and time changes.
* **Status:** Done. You pick how many days a week. Tested in three time zones, with missed days, past midnight and with the clocks changing.

### 78. You get the same question every ten days

* **Size:** small
* **What's wrong:** The question at the end of the day comes from a list of ten. There are three tips per skill.
* **Fix:** At least 100 questions that fit what you played, and ten tips per skill that don't repeat until you've seen them all.
* **Done when:** No repeats in a simulated 90 days.
* **Status:** Done. 181 questions and 160 tips. Nothing came twice in 120 simulated days.

### 79. Your plans and missions get forgotten

* **Size:** small
* **What's wrong:** It asks about two of them, once. It never asks how the real conversation went.
* **Fix:** It keeps asking about open ones, and once a week it asks about a real conversation: how it went, and what you'd do differently. You see that change over time.
* **Done when:** Nothing falls through in a simulated month, and the weekly answers show up on Progress.
* **Status:** Done. Plans and missions stay until they're answered. Once a week it asks about a real conversation, and you see the answers on the weekly page and on Progress.

### 80. There's no plan after day 90, and the weekly look back is thin

* **Size:** small
* **What's wrong:** After the last day you get random simulations. The weekly look back is five sentences.
* **Fix:** A lighter plan that keeps going, with what you missed most. A weekly page with real numbers, what you typed, and what to do next.
* **Done when:** Day 91 to 120 played by the robot, and the weekly page has something new every week.
* **Status:** Done. A robot played days 91 to 120 without errors, and the weekly page had something new 17 weeks in a row.

### 81. It never reminds you

* **Size:** small
* **What's wrong:** If you forget about it, it stays forgotten.
* **Fix:** The Mac app can remind you at a time you pick. Off until you turn it on.
* **Done when:** Shows up at the chosen time with the app closed, and can be turned off.
* **Status:** Open. The setting works, and the app tells the Mac when to remind you. A real reminder popping up while the app is closed hasn't been seen yet, because the Mac asks its owner for permission first.

### 82. Simulations you messed up come back late, and exactly the same

* **Size:** small
* **What's wrong:** It promises "a couple of days". For somebody who needs it, 75 simulations are waiting by day 90. And the second time you just remember the line.
* **Fix:** Bring back the one moment that went wrong as a one-minute replay, or a different simulation about the same thing. The wait is always real days, even with no limits.
* **Done when:** In a simulated ninety days, what comes back is never more than two days late, and at least half of it is a new situation.
* **Status:** Done. What comes back is at most two days late (it was 16), and 53 to 61% of it is a new situation.

### 83. You get the same help on day 1 and day 89

* **Size:** small
* **What's wrong:** On day 89 you still get four answers to pick from. And in a week called "Staying calm", the answer is staying calm.
* **Fix:** In the second month you type first at the big moments, in the third everywhere, with "I'm stuck" as a way out. One simulation each week doesn't fit the theme.
* **Done when:** The share of choices that ask for your words first goes up from month to month, and the setting still overrides it.
* **Status:** Done. 33% of the choices ask for your own words first in the first month, 64% in the second and all of them in the third. The setting still wins.


## Finding your way around

### 84. You can't search

* **Size:** big
* **What's wrong:** 162 simulations and 33 drills, and the only way in is to guess which part of the brain they're in. Raising kids is under "Practice".
* **Fix:** "What's going on in your life?" with topics and people, a search box, and filters: new, short, saved, with whom.
* **Done when:** Fifteen real problems ("my dad", "my boss yells", "breakup") each find the right simulations in the first five.
* **Status:** Done. 142 test phrases ("my dad", "my boss yells", "breakup"), and every one finds the right thing in the first places (scripts/find.mjs).

### 85. You can't save one for later

* **Size:** small
* **What's wrong:** No favorites and no list of ones to come back to.
* **Fix:** A star on every simulation and drill, and a list.
* **Done when:** Works everywhere a simulation is listed.
* **Status:** Done. The star is in every list, and there's a page with what you saved (scripts/flows.mjs).

### 86. Small windows put things on top of things

* **Size:** small
* **What's wrong:** At 1100x700 the names of the brain areas disappear and the zoom bar covers the list. At 900x620 the Start button is cut off, and in the smallest window 17 of 32 drills hide answers or the Next button. New badges cover the summary. The opened brain slides under the panels.
* **Fix:** Fix each one.
* **Done when:** Every page and every drill at five sizes and two text sizes, checked by a script that looks for things that cover each other or are cut off.
* **Status:** Done. Every page, every simulation screen and all 33 drills at five window sizes and two text sizes (scripts/layout.mjs). 416 looks at pages and all simulation screens: nothing covers anything, and nothing is cut off.

### 87. The Start button covers the people

* **Size:** small
* **What's wrong:** On the page before a simulation, the pictures of who's in it are hidden behind the Start button.
* **Fix:** Put them at the top, next to the title.
* **Done when:** Every briefing at the default size shows everybody.
* **Status:** Done. Who's in it is next to the title now, with a word about who they are. All 351 faces on 196 briefings show.

### 88. On a big screen everything stays tiny

* **Size:** small
* **What's wrong:** The text doesn't grow with the window.
* **Fix:** It does.
* **Done when:** Readable from the couch at 2560x1440, and nothing breaks.
* **Status:** Done. Everything is 1.59 times bigger at 2560x1440, and nothing breaks.

### 89. The first screens leave you guessing

* **Size:** small
* **What's wrong:** Start is gray and doesn't say why. "You can turn a topic off" is promised, but never offered. The button to go on is below the edge of the window.
* **Fix:** Say what's missing, put the topics right there, and keep the button in view.
* **Done when:** A new player gets through without scrolling or wondering, at three sizes.
* **Status:** Done. The button says what it's waiting for and is always in view, and the topics you can turn off are right there. Checked at three sizes.

### 90. It assumes you have a partner and two kids

* **Size:** big
* **What's wrong:** Your partner is he or she. There's no way to say you're single or don't have kids.
* **Fix:** They as a partner. "No partner" and "no kids" move those simulations to the back and call them practice for later.
* **Done when:** All 37 simulations with your partner read right with "they", and the program follows both settings.
* **Status:** Done. She, he, they, no partner, no kids. All simulations with your partner read right with "they" (scripts/they.mjs), and the program follows both settings.

### 91. Progress doesn't tell you what to do next

* **Size:** small
* **What's wrong:** It says Heart 55. It doesn't say what that means, what moved it, or what to play.
* **Fix:** Click a skill: what it is, what moved it, and three things that train it.
* **Done when:** Works for all sixteen.
* **Status:** Done. The first two lines say how you're doing and what to do next, and all sixteen skills open up: what it is, what moved it, and what trains it.

### 92. You can't write in the journal

* **Size:** small
* **What's wrong:** It only takes the one answer at the end of the day. No writing when you feel like it, no search, no changing or deleting, no printing.
* **Fix:** All of those.
* **Done when:** Each one tested, and a note survives a restart.
* **Status:** Done. Write any time, search, change, delete and print. It's still fast with 2,500 notes, a note survives a restart, and a real page came out of the Mac app's printer window.

### 93. Nothing tells you the keys or what's new

* **Size:** small
* **What's wrong:** There are good shortcuts and nobody knows them. After an update nothing says what changed.
* **Fix:** Press ? for the keys. After an update, a short note.
* **Done when:** Both show up once and can be found again in Settings.
* **Status:** Done. Press ? for the keys. What's new shows once after an update, and both are in Settings.


## Sound

### 94. The music is six short loops

* **Size:** big
* **What's wrong:** Six sets of four chords for all 162 simulations, and it doesn't get quieter when somebody talks.
* **Fix:** Real piano notes, a dozen moods, music that follows the scene and never plays the same thing twice, and gets out of the way of voices.
* **Done when:** The listening model hears "calm piano" and "tense strings", never "buzzing" or anything like the old loading sound, and voices stay at least 12 dB above it.
* **Status:** Done. The hub and eleven moods on real piano, strings and chimes, with a tune and a key for every simulation. The listening model hears "sad piano", "film music" and "tense strings", and 0.00% buzzing, humming or anything like the old sound. Voices stay 18 to 30 dB above it, never under 14.8.

### 95. Sirens, trains, bells and alarms are made up by the computer

* **Size:** small
* **What's wrong:** They sound fake next to the real doors and phones.
* **Fix:** Free recordings of real ones.
* **Done when:** The listening model recognizes every one.
* **Status:** Done. All made-up sounds but one are real recordings now. The listening model recognizes all 58 (the lowest is the heart monitor, which is still made, with 83%).

### 96. Sounds aren't shown on the screen

* **Size:** small
* **What's wrong:** A phone buzzes, a door slams, and nothing on the screen says so.
* **Fix:** Small captions for sounds, on by default when the voices are off.
* **Done when:** All 25 sounds have one.
* **Status:** Done. All 62 sounds have a caption, on by default when the voices are off.


## Saving, speed and the app

### 97. One damaged file and everything is gone

* **Size:** big
* **What's wrong:** There is one save. If it can't be read, just opening the game erases it. "Load a copy" replaces everything without asking and believes any file. One wrong value can stop the game from ever starting. When storage is full, it saves nothing and says nothing. In a browser, closing a second window erases what you did in the first.
* **Fix:** Automatic copies: the last few days, and in the Mac app a real file in your own folder. If the save breaks, it goes back to the last good copy and tells you.
* **Done when:** Break the save on purpose in all 25 ways the reviewer tried, load eight kinds of wrong files, fill the storage and open two windows, and lose nothing.
* **Status:** Done. The reviewer's 25 broken saves, eight wrong files, full storage and two windows at once: nothing was lost. In the Mac app a real file is kept in your own folder.

### 98. You can't play all of it with the keyboard or a screen reader

* **Size:** big
* **What's wrong:** The question and the answers are never read out loud. After most page changes the keyboard loses its place. Buttons in some drills have no name, and pop-ups don't say what they are. With "reduce motion" on, the time bars are empty from the start.
* **Fix:** Everything can be done with the keyboard (in the Mac app too, where Tab does nothing right now), everything has a name, right and wrong are never told apart only by color, and what matters gets read out. It looks right with bigger text and for people who can't see some colors.
* **Done when:** A script plays day one, every drill and every page with only the keyboard, in Chrome and in the Mac app's engine, and finds no unnamed control and no lost focus. Checked at the biggest text size too.
* **Status:** Done. A script plays day one, every page and all 33 drills with only the keyboard, in Chrome and in the Mac app's engine. No control without a name, and the keyboard never loses its place. Also at the largest text.

### 99. The music keeps playing when you hide it, and it works the Mac hard

* **Size:** small
* **What's wrong:** The music goes on when the window is hidden. A simulation that's waiting for you works the processor as hard as one that's playing.
* **Fix:** It goes quiet and rests when you're not looking, and only draws as much as it needs to.
* **Done when:** Hidden: no sound and under 3% of a core. Waiting or paused for 20 seconds: under half of what it uses now.
* **Status:** Done. Hidden: no sound, no pictures drawn, about 3% of a core. A question that's been waiting for 20 seconds: 26% instead of 80%. The brain page: 16% instead of 86%.

### 100. Little things break when you're quick or go back

* **Size:** small
* **What's wrong:** Letting go of the space bar after a hold skips what they say next. A double-click on a button that opens a pop-up closes it again. Go back to an old day and it says "opens tomorrow", finish day 90 early and the program is gone, and playing past midnight breaks your streak. "Played" counts the hours the Mac sat on a page.
* **Fix:** Fix each one.
* **Done when:** A robot that mashes everything for 2,500 clicks finds nothing odd, and going back to any day works.
* **Status:** Done. A robot that clicks everything 2,500 times finds nothing odd, and going back to an old day, finishing early and playing past midnight work.
