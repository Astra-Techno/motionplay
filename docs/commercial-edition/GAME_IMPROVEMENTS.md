# Game improvements

What changed in the eight games for the commercial release: the faults of audit 3 (numbers G…), then plan parts R13 to R17.

**Nothing here has been tried by a real person, with a real camera, phone or TV.** The tests use made-up players on a computer. Every number below (distances, speeds, hit windows, how hard a question is) is a first guess until people have played. All new Tamil text, on the screens and for Moti, has been read by no Tamil reader. No line has been recorded.

## For all games

- **One play style** (`game.style`, kit file `player/style.ts`): level (easy, normal, advanced, follows the player), no jump, no squat, seated, slower, bigger targets, more time, hand, calm effects. At home it is remembered on the device. In a hall it belongs to one visitor: memory only, and gone when the next one comes. Each game turns the words into its own numbers.
- **A report at the end of every round** (`game.report`): way of playing, level, how it ended, score, the game's own figures. Numbers only, nothing about who played, kept in memory, only the last one. All eight games call it. A round that is broken off is reported by the kit as `left`.
- **A new player starts anew**: learned delay, speed, hand, limits and level go when the camera follows somebody else.
- Scores of different levels are never on one best list.

| Game | Level | Slower | No jump | No squat | Seated | Bigger targets | More time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Skybound | yes, follows too | yes | yes | yes | yes, by leaning | near misses forgiven | near misses forgiven |
| Wall Volley | yes, follows too | yes | never needed | yes | yes | yes | yes |
| Six Ball Challenge | yes, follows too | yes | never needed | never needed | | | yes |
| Brain Jump | yes, follows too | longer look | yes | never needed | yes | smaller step | |
| Dance Twin | the three dances | easy level | never needed | never needed | arms are enough | | |
| Motion Warriors, Ring Rivals, Paint Your World | see their sections | | | | | | |

An empty field: the game does not use that wish yet.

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
