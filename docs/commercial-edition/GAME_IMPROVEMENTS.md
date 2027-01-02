# Game improvements

What changed in the eight games for the commercial release: the faults of audit 3 (numbers G…), then plan parts R13 to R17.

**Nothing here has been tried by a real person, with a real camera, phone or TV.** The tests use made-up players on a computer. Every number below (distances, speeds, hit windows, how hard a question is) is a first guess until people have played. All new Tamil text, on the screens and for Moti, has been read by no Tamil reader. No line has been recorded.

## For all games

- **One play style** (`game.style`, kit file `player/style.ts`): level (easy, normal, advanced, follows the player), no jump, no squat, seated, slower, bigger targets, more time, hand, calm effects. At home it is remembered on the device. In a hall it belongs to one visitor: memory only, and gone when the next one comes. Each game turns the words into its own numbers.
- **A report at the end of every round** (`game.report`): way of playing, level, how it ended, score, the game's own figures. Numbers only, nothing about who played, kept in memory, only the last one. All eight games call it. A round that is broken off is reported by the kit as `left`.
- **A new player starts anew**: learned delay, speed, hand, limits and level go when the camera follows somebody else.
- Scores of different levels are never on one best list.

Who follows which wish stands in "Players and difficulty" below.

## Players and difficulty (R11, R12)

### Players without an account

`packages/game-kit/src/profiles/`, page `/players` ("Who is playing?").

- Up to eight players on this device: a nickname, one of our twelve pictures, an age group, how they want to play, and how loud. Nobody has to type: a funny name is there with every picture. The page asks for a funny name, not the full name.
- The age group is chosen by hand (3 to 5, 6 to 10, 11 to 17, grown-up, older, or not said). No camera guesses it. It only sets where somebody starts; everything can be changed at once, and these starts are first guesses:

| Age group | Starts with |
| --- | --- |
| 3 to 5 | easy, slower, bigger targets, more time, calm picture |
| 6 to 10 | easy, more time |
| 11 to 17 | normal |
| Grown-up, not said | as every game starts by itself |
| Older | easy, slower, more time, calm picture; "no jumping", "no squats" and "sitting down" are offered and never set |

- The wishes of whoever plays now are the live ones (`playStyle`, Moti's voice, the sound switch). A level changed inside a game belongs to that player. Everybody else's wait in `motionplay.players.v1` until their turn. The guest has wishes of their own, exactly as before there were players.
- In a hall or a studio nobody is anybody: no page, no chip, no player is used, and the family's players are not touched.
- "Remove" (pressed twice) and "Forget all players" in the settings really delete: name, picture, age group and wishes.
- Cricket, Paint Your World and Motion Warriors keep a hand, a chair or a level of their own. They start afresh when another player opens them (`newPlayerIn`).
- Goals and challenges belong to each player. Motion Warriors' career, the small goals inside Skybound and every best list still belong to the device, not to a player. Whoever wants something for each player keeps it under `currentPlayer.id`.

With an account signed in, the account's players are used in place of these, never both. `profiles/core.ts` turns what the family chose there into the words of the games; nothing is sent back:

| In the account | Here |
| --- | --- |
| easy, normal, hard | easy, normal, advanced, and nothing else from the age |
| no level | the start of the age group |
| under 8, 8 to 12 | 6 to 10 |
| 13 to 17 | 11 to 17 |
| 18 and over | grown-up |
| seated | sitting down |
| less flashing, less movement | calm picture |
| bigger text | nothing yet: no game changes its letters |

"Under 8" may be a child of three. Somebody who wants the calmest start chooses it with "Make it easier"; that stays on this device until the family changes the player in the account.

### Who follows which wish

Read in the code of every game on Jan 2, 2027. "Not needed": the game never asks for that move. "No": the wish changes nothing there.

| Game | Level | Slower | Bigger targets | More time | No jump | No squat | Sitting | Hand | Calm picture |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Skybound | course; follows on Easy | pace 0.8 | near misses forgiven | near misses forgiven | no gaps to jump | no gates to duck | by leaning | not needed | yes |
| Wall Volley | ball speed; follows | 0.85 | bigger rings | 0.15 s more | not needed | no low balls | near balls, no low ones | not needed: both arms | yes |
| Six Ball Challenge | ball speed; follows | slow ball | help with the bat (new) | help with the bat | not needed | not needed | **no** | yes | yes |
| Brain Jump | questions; follows | longer look | smaller step | longer look (new) | other answer | not needed | yes | not needed: either | yes |
| Dance Twin | the dances; no "follows": plays as normal | the easy dances | more room for the arms (new) | more room for the arms (new) | not needed | not needed: legs do not count | arms are enough | not needed: mirrored | yes |
| Motion Warriors | rival; "follows" suggests the next rival | rests longer (new) | **no** | warns longer (new) | not needed | blocking is enough; the practice leaves it out (new) | yes | not needed: both | yes |
| Ring Rivals | which robot | rests and warns longer | **no** | warns longer | no low sweeps | no hooks | both of these | not needed: both | no flash, few sparks (new) |
| Paint Your World | not a contest: none | not needed | **no** | not needed | not needed | not needed | yes | yes | yes |

Still open: Six Ball Challenge has no way to bat on a chair, so a studio does not offer it to a seated visitor. The two fighting games have no bigger targets, because any punch towards the rival already counts. All numbers are first guesses.

### "Follows you" and fair scores

How each score list treats a round whose difficulty follows the player, read in the code:

- **Skybound**: a list of its own, and made-easier runs another one (`bests.ts`).
- **Wall Volley**: one list for each way to play, level and "easier". Following the player is a level of its own; it is also how the game starts by itself, so the oldest list is that one.
- **Six Ball Challenge**: the list `follows`, and with help `follows+help`.
- **Motion Warriors**: nothing changes inside a match. "Follows you" only suggests the next rival, and a match counts for the level it was played at. Points and experience grow with that level. The career does not know whether the rival was made calmer, so an easier match earns the same as a plain one of its level: no person is ranked by it, but it is not a fair comparison between two people.
- **Ring Rivals**: records are for each robot, and each robot is one fixed level. A gentler robot can be beaten, but sets no record.
- **Brain Jump, Dance Twin, Paint Your World**: no list that compares people.
- **The studio's boards** (`venue/boards.ts`): one list for each game, way and level, with `adaptive` as a level of its own and `+comfort` for a visitor's wishes. Never mixed.

So no list mixes rounds that follow the player with rounds of a fixed level.

### The menu

`pages/HomePage.vue`, `game/shelves.ts`. Ten kinds of games in a column, the chosen game's picture over the whole screen, and large cards of one kind below. One page without scrolling.

- A game says its shelves in `info.ts` (`shelves: ['quick', 'sports']`); without them its old `category` picks one. Empty shelves are not shown. "Recently Played" comes after the first game. "Challenges" appears as soon as a file `HomeToday.vue` stands in a folder of the kit; `HandsSwitch.vue` finds its place in the header the same way.
- Only games that open are offered: not those the studio's desk, its licence or the account's server has closed. A game that needs a sign-in or a newer app stays and says so.
- The picture moves slowly (transform only). It stands still with reduced motion or "Calm picture". `clip` in `info.ts` can name a few silent seconds of the real game; no game has one yet.
- Beside Play: how hard, the camera choice, and the game played last. In a studio with a running session that card shows the minutes left.
- On phones the card of the last game is left out; "Recently Played" has it too.

Speed of the built app, before and after, on a busy computer without a graphics card, 1280x720, processor slowed four times, the middle of 15 runs in turns (least to most in brackets):

| | Before | After |
| --- | --- | --- |
| First picture | 1468 ms (1040 to 1864) | 1380 ms (1092 to 1780) |
| Play has the ring and can be pressed | 1380 ms (938 to 1675) | 1311 ms (990 to 1702) |
| Code of the first visit, packed | 870 KB in 109 files | 887 KB in 117 files |
| Pictures of the first visit | 934 KB, 9 files | 799 KB, 6 files |

An earlier series of 11 runs gave 1029 and 1116 ms. So the two are equally fast within what this computer can tell. No game's code is loaded by the menu (`app.spec.ts` checks it). Nothing was measured on a TV.

Not tried on a TV, with a real remote or with a real hand. The Tamil words of the menu, the players' pages and three games' descriptions have been read by no Tamil reader.

## Skybound (G3, G4, G5, G9, G14 to G17, R13)

- A crash in Easy, and in a hall, costs a little over a second and the run goes on. The first wall stands at 66 m in a side lane. Full still ends at a crash.
- After a pause the way ahead is clear for 20 m.
- Courses without jumps, without squats, or seated. The obstacles that need the left-out move are not built. These runs have their own best list.
- Advanced level; Full with checkpoints; an Easy pace that follows the player.
- After a failed jump or slide the screen says what the camera saw: nothing, too early, or too late.
- Small goals, three at a time, and rush lights that come with the metres of all runs. None of them asks for a jump or a squat.
- Party photos are off until the host switches them on. Then every player is asked and has to raise a hand, with a line for parents. No hand, no photo.
- Old evenings are cleared at the next player or round, not only when the game is opened. Hall visitors leave no record of their own.
- Left out: a choice of the runner's own colours. His skin and clothes share one picture, so it needs new artwork.

## Wall Volley (G7, G8, G12, G16, R14)

- The ball speed of a visitor is never handed to the next one.
- The coconut, balloon and firework can be seen from their first throw.
- A hit counts from when the camera took the picture, so a slow phone is not punished.
- 30 and 60 second challenges, and free practice without clock, lives or a score that counts. Each has its own best.
- Chosen levels with a fixed speed, or a speed that follows the player as before.
- Easy arms: no balls above the head. A reminder asks for the other arm when one does nearly all the work.

## Six Ball Challenge (G10, G11, G21, R15)

- The learned delay starts afresh from the camera's own slow average for every player. In a hall the hand and the speed go too.
- One top list for each speed, and separate ones with help.
- Practice without an end, a chase against a made-up team, and a small cup of three matches. The teams are invented (Coconut Crew, Monsoon Mates, Temple Town Tigers).
- Help with the bat, and a ball that gets faster or slower with the player.
- The menu no longer names a stick or a bat where a hall does not allow one.

## Brain Jump (R16)

- **Puzzles** (21): what comes next in a row, and which one does not belong, with the reason said after the answer. A test finds a row that could go on in two ways.
- **Remember it** (14): three pictures are shown, the slates turn over, and one is asked for. After a wrong answer they are shown once more.
- Moon, diamond and pentagon.
- **Questions follow the child**, always within the chosen age: two right at once in a row bring harder ones, two with help (or one that Moti had to show) bring easier ones. Or a grown-up picks easier, any or harder. What counts as hard is worked out from the ages a question is for (`weight` in `content.ts`), not measured on children.
- Five or ten questions a round.
- **Class page**, off until a teacher switches it on under "For grown-ups": how many questions of each topic were right at once, and which often needed help. Counts only: no names, no times, no order of who played. It stays on the device, has a button to clear it, goes with "Forget all players", and a hall counts nothing.

It shows what was asked and answered. **It does not show that anybody learned something, and nothing in the product may say so.**

### To be checked by a teacher

- the ages of every new question, and the order from easier to harder
- "Which one does not belong?": can a child give a good reason for another answer? For example apple, banana, dog; crow, duck, elephant; onion, carrot, banana
- rows with four places (1 2 1 3 …) for seven to ten year olds
- four and a half seconds to look at the three pictures, for three to five year olds
- whether the class page's words could be taken for a test result

### To be checked by a Tamil reader

- all new lines: `next_one`, `yes_next`, `odd_*`, `look`, `where_was`, `yes_memory`, `hint_puzzles`, `hint_memory`, `done_ten`, and the three new shapes (நிலா, சாய்சதுரம், ஐங்கோணம்)
- the words on the grown-ups' and class pages (`screen` in `words.ts`)
- spoken or written style: the questions use spoken Tamil, as the older ones do

## Dance Twin (G6, G17, R17)

- **Three short dances** (Sunshine Roll, Disco Corner, Knee Party): the twin shows each move and counts it, the guest joins in. A move counts when both arms come close to it for a quarter of a second; either side is fine and the legs do not matter. Standing there with hanging arms counts nothing. Three arches for 30, 55 and 80 % of the moves at the normal level.
- How close is close enough (`loose` in `routines.ts`) was set on drawn poses. Real arms on a real camera may need more room, above all for "Hands on your hips".
- Free dancing, where the twin copies the guest, is as it was.
- A finished clip is deleted after 60 seconds with nobody there and no key pressed, with a countdown on the screen, and at once when somebody else becomes the player.
- The party lights stay on a weak TV.

## Motion Warriors, Ring Rivals, Paint Your World

Checked for the same faults; these were found and fixed.

- **Motion Warriors**: the match ran on during 3-2-1 and while nobody was there. Now it waits, and ends after 10 seconds alone. A visitor's settings and wins are not kept. It uses the device's language.
- **Ring Rivals**: Tamil on every screen, a fair start after a pause, robots that leave out attacks which need a jump or a duck when the player cannot do them, nothing kept in a hall.
- **Paint Your World**: the device's language, and the last person's reach, hand and chair are forgotten.
- "Forget all players" reaches all three.

## Goals and challenges (R19)

Code: `packages/game-kit/src/progress/`. Every game's own goals: `apps/web/src/games/<game>/goals.ts`. Page: `/progress`.

**What it is.** Personal bests, 4 or 5 achievements and 3 small goals for each of the eight games, a path of 3 to 5 steps from practice on, two or three challenges for the day and two for the week, and a few extras for the eye. All of it is free, on this device, and works without the internet.

**What it is not.** No rows of days, no countdown, no reminder, no points to spend, no luck, no money. A challenge that was not done is gone, and nobody hears of it. No goal asks for strength, height, getting tired, a long time, or playing every day. Everything that could be played or chosen before is still open from the start.

| Part | How it works |
| --- | --- |
| Source | Only the round reports (`game.report`). `left` changes nothing. `practice` counts for goals about practice and for nothing else |
| Personal best | One for each game, way, level and kind of help. "Follows you" has its own, so it never beats a fair score. The first round of a kind has nothing to beat; a new best is told once. What Skybound and Wall Volley had kept before counts as the guest's |
| No best | Paint Your World and Dance Twin: more strokes or wilder dancing is not better |
| Day and week | Chosen on the device from the local date, the games in the app and the play style (no jump, no squat, seated, slower, level). The same date gives the same ones on every device. All of a day together are guessed at ten minutes or less. A week begins on Monday |
| A clock that jumps back | The day it shows goes on where it was. The last 12 days and weeks are remembered, so nothing is given twice |
| Ideas | After some steps: "Normal could suit you now". Never more than an idea; nothing is changed or locked |
| After a round | One line at most: achievement, else challenge, best, idea, small goal |
| Extras | Three colours for the menu pages and three rings around the player's picture, by the number of achievements; two rush lights in Skybound and two outfits in Dance Twin. New colours in code, no new artwork |
| Settings | "Goals and challenges" On/Off. Off: nothing is counted or shown, nothing is deleted. "Forget all players" deletes all of it, the page deletes one player's |
| Hall and studio | Nothing of a visitor is counted, kept or shown. The studio's owner may switch on "Challenge of the day on the screen" (off at first): one line between the slides of an empty game, the same for everybody, not counted |

**Whose they are.** Everything is kept under the player's id (`progress/who.ts`). It follows `currentPlayer.id`; deleting a player deletes their goals.

**The launcher** shows today's cards with `progress/HomeToday.vue` (prop `games`: only the games offered there). It is one `data-row` for the remote.

**A game without goals** works the same, and its best score is kept. To add some, write a `goals.ts` beside `info.ts` with `defineGoals` and name it in `info.ts` (`goals: async () => (await import('./goals')).default`). An id never changes its meaning.

### With accounts, later

Goals stay on the device today. What is kept has the accounts' own shape: one document for every game (`best`, `count`, `set`) and achievements with a time. A test checks that a full one passes the accounts' `clean`, fits the 24,000 bytes, and that no name in it meets a name of the adapters (ours have a dot).

- **No adapter was added.** The locker keeps what other devices brought (`base`) for each game, not for each adapter. A second adapter for the same game would overwrite it, and counts would be added twice. It also swaps the games' storage when the player changes, while goals are already kept by player.
- **No "game" of its own, either**: the server refuses a game that is not in its catalogue (`unknown_game`).
- **The safe way in:** in the locker, join `bookOf(id).docs[game]` into that player's document of the same game, with the locker's `me` in place of `here` in the counts, and hand on the achievements with `takeMarks`. The server takes any code of a game it knows. This needs the accounts' own tests and was not done here.
- The codes `first-win`, `ten-dodges`, `warrior-rank`, `first-robot`, `champion` and `all-robots` mean the same as in the accounts, and a test holds them together. Here they are counted from the rounds played since this was added; the accounts read the games' whole career. So somebody with an old career may reach them there first.
- Days, weeks, extras in use and the on/off switch stay on the device.

**Open.** All numbers (how many coins, how many minutes) are first guesses, tried by nobody. The Tamil has been read by no Tamil reader. Skybound's own three goals of a run (`missions.ts`) are still there beside these, for what one run brings. Seen on a computer only.

## Still open

- Older words on the screens of Wall Volley, Six Ball Challenge and Dance Twin, and some of Skybound's party mode, are English only (G13).
- Moti's new lines are spoken by the device's voice, or only shown where it has none. They stand at the end of `docs/moti-voice-sets.md`, so the numbers on the first recording sheet stay right.
- Nobody has looked at any of the new screens on a real TV.

## Paint Your World (R18)

An audit of the merged game against part 18: its code read, its tests run, and pictures looked at of all modes, brushes and the main screens (made by `node scripts/paint_world/look.mjs <folder>`). Everything with made-up hands on a computer without a graphics card.

| Asked for | Found | How it was checked |
| --- | --- | --- |
| Free Paint, Living Art, Galaxy Creator, Magic Symmetry, Celebration Art | All five work, with both hands | Pictures; long test; browser tests for Free Paint, Magic Symmetry and Celebration Art |
| Fifteen brushes | All fifteen draw, each in its own way | One picture with all of them; names in both languages |
| Two hands, one hand | Work. One hand: holding it still lifts the brush and sets it down | Browser test with two hands; unit tests for one. Not with a person |
| Undo, redo | Work, newest first, also for plants and planets; 14 (TV) to 40 steps | Browser tests, unit tests, 480 undos in the long test |
| Clear asks first | Yes. The safe answer is the large one, and undo brings the picture back | Browser test, pictures in both languages |
| Local gallery | Keeps, renames, removes, paints a picture again. Full: says so and throws nothing away. Off in a hall | Browser and unit tests |
| Picture export, film | PNG and JPEG; the film has no camera picture in it | Browser tests. Not on a phone or TV |
| Tamil and English | Every text in both. Two long Tamil words stand a few pixels over the edge of their buttons, on purpose, instead of being cut off. **No Tamil reader has checked any of it** | Pictures |
| An event's own names and colours | Work: title, guests one after the other, colours, logo | Picture, browser tests, unit tests |
| Slow devices | Four levels; the lowest has a smaller picture, short-lived effects and no deep canvas | Code, and the numbers in `docs/paint-your-world/PERFORMANCE_REPORT.md`. **Not on a real TV** |
| Memory limits, long sessions | Nothing grows, see below | Long test |
| Losing the player draws nothing | **Three faults, corrected**, see below | New unit tests that fail without the corrections |

**Long test** (`node scripts/paint_world/soak.mjs 20`, faster than real time, highest level, nothing filled by the graphics chip): 795 strokes, 480 undos, 20 changes of mode with all brushes, places, menus, clear and lost hands.

| After | Memory of the page | Textures | Pictures on the chip | Page nodes |
| --- | --- | --- | --- | --- |
| start | 16.0 MB | 20 | 38 MB | 369 |
| 5 min, 224 strokes | 21.1 MB | 17 | 36 MB | 421 |
| 10 min, 414 strokes | 22.0 MB | 17 | 36 MB | 421 |
| 15 min, 575 strokes | 21.4 MB | 17 | 36 MB | 421 |
| 20 min, 795 strokes | 21.5 MB | 17 | 36 MB | 420 |

**Corrected**

- **A wrist that the camera read far away for one picture drew a line across half the screen** and back. Now one such reading is left out. If the hand is really there, it begins a new line.
- **A player hidden for a moment** (up to 0.4 s, also while it is not sure who they are) whose hand was somewhere else afterwards got a straight line between the two places. Now that is a new line. A quick sweep of the arm stays one line, also at 15 readings a second.
- **Another player** went on with the brush as the last one left it: held down by their gesture, and with the line still open. Now every line ends and the brush is up.
- **A hand that stayed where "Start" had been chose the next screen's card by itself** after a good second. Now a hand has to move a little after every choice.
- The report at the end of a round counted the strokes of the picture before once more after "Keep painting" or "New picture".

**The browser test "with hands alone"** that failed once under heavy load: partly the test, partly the game. The test waited for a button that had been chosen in the moment after its last look; it asks now whether the choice was made. Looking for that showed the fourth fault above, which has a browser test of its own. And the body model sometimes sees a person in the test camera's green picture; a made-up player no longer hears of that. The event test "a lifted hand begins" failed about once in eight, also before this work: it took what the canvas paints by itself for the visitor's line. It waits for a real one now.

**Open**

- All of it on a phone, a TV and with people: `docs/paint-your-world/PHYSICAL_TEST_CHECKLIST.md`.
- A shorter jump of the wrist can't be told from a quick movement, and is drawn: up to 0.7 torso lengths at 15 and more readings a second, up to about two at 7.
- In Galaxy Creator and Living Art a jump may leave one puff or flower at the wrong place. Undo takes it back.
