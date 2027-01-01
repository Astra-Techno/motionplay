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
- Motion Warriors' career, the goals of Skybound and every best list still belong to the device, not to a player. Whoever wants something for each player keeps it under `currentPlayer.id`.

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

## Still open

- Older words on the screens of Wall Volley, Six Ball Challenge and Dance Twin, and some of Skybound's party mode, are English only (G13).
- Moti's new lines are spoken by the device's voice, or only shown where it has none. They stand at the end of `docs/moti-voice-sets.md`, so the numbers on the first recording sheet stay right.
- Nobody has looked at any of the new screens on a real TV.
