# Performance report

Covers requirements R9, R31, R32 and the performance part of R33, and the numbers behind R8. **Measured** here means: on a Linux computer without a
graphics card, with made-up players. **No number in this file comes from a real camera, phone, TV or person.** Those
cells say *pending* until the studio has measured them.

## The plan's targets

| Target | On this computer, simulated | On the studio's devices |
|---|---|---|
| Movement to picture under 150 ms | Not measurable here. Tracking settings add at most one reading to a fast move (tested) | pending: film it, see below |
| 60 pictures a second, never under 30 | Not meaningful: this computer draws in software | pending: diagnostics panel, **Drawing** and **Frame time** |
| 20 to 30 readings a second | Given to the tests, not measured | pending: panel, **Tracking** |
| Next game in under 5 s (warm) | 1.2 to 3.7 s here, see below | pending |
| Playing on within 2 s after a short gap | Moves count with the first reading after gaps of up to 2 s, and within 0.15 s after 5 s. The game adds its own 1.2 s and 3-2-1 once it has paused | pending |
| 8 hours without a break | 58 minutes in three runs (see "Endurance") | pending: "Eight hours on the real TV" |
| No crash | None in those runs | pending: 8 hours, then the panel's **Interruptions** and **Memory** |
| No switch to a wrong player | Simulated scenes: see `PLAYER_LOCKING_DESIGN.md` | pending: two people crossing, 50 times |

## How to measure from the camera to the screen

The panel's **Move to picture** is an estimate: it leaves out what the TV itself needs to show a picture (often 20 to
100 ms; switch the TV to its game mode). To measure the whole way, use the slow-motion film of any phone:

1. Put a second phone on a stand so that it sees the player's hand **and** the TV. Film at 240 pictures a second.
2. Open a game that draws the hands, or Wall Volley. Hold the hand still, then flick it to the side. Ten times.
3. Step through the film. Count the pictures from the first one where the hand has moved to the first one where the hand on
   the TV moves. Each picture is 4.2 ms at 240 a second.
4. Write down the middle value of the ten, with the phone, the TV, its picture mode, the profile and the readings a second.

For a move that scores (a punch), film the flash on the screen instead. That also holds the time the movement itself
needs until it can be told apart, so it is always longer.

## The diagnostics panel

For the operator, off by default: Settings, **Tracking test numbers**, or **Test numbers** in the game's menu, or the D key.
It has the camera's pictures, readings, model time, drawing, frame time (average, and what 95 of 100 stay under), the
network's round trip, the estimated delay, confidence, what was left out, interruptions, the page's memory (where the
browser tells), the profile and the picture quality. Yellow is near the target, red is off it. "Not measured" stands where
nobody knows.

`exportDiagnostics()` from `@mp/game-kit` gives the same as JSON, with the lowest, average and highest value since the game was
opened, for the studio's desk. Numbers only: no player, no picture, no address.

## Switching games

`node scripts/measure/warm-switch.mjs <address>`, production build, software drawing, made-up player. From the choice
until the picture is there and the player is known:

| Game | First time | Again |
|---|---|---|
| Skybound | 4.1 s | 3.7 s |
| Wall Volley | 1.9 s | 1.7 s |
| Cricket | 1.8 s | 1.8 s |
| Ring Rivals | 1.6 s | 1.6 s |
| Dance Twin | 1.5 s | 1.4 s |
| Brain Jump | 1.3 s | 1.2 s |
| Motion Warriors | 1.3 s | 1.2 s |
| Paint Your World | 1.4 s | 1.2 s |

The slower of two runs, 2 January 2027. The menu stood there for six seconds first, as it does when somebody chooses.

## What was looked at, and what is missing (R31)

Numbers in this part were counted or measured on 2 January 2027 on a Linux computer with 4 processor cores and 15 GB,
**without a graphics card** (the browser draws in software). Counts and sizes are the same on any computer, times are not.

| Point | State | Where |
|---|---|---|
| Frustum culling | Done, every game: a sweep every 180 pictures, the cheap test on Low and Lite | `stage/optimise.ts` |
| Occlusion culling | **Off on purpose.** On WebGPU Babylon draws its test boxes with a module this app does not load, and the picture stopped for good on the low tiers; on WebGL it changed nothing. The games are single rooms | `stage/optimise.ts` |
| LOD | Skybound, Wall Volley, Cricket and Motion Warriors drop far parts; the others have a fixed camera and change their detail by tier. A hero who copies the player is never simplified | `addDistanceLOD`, each game's tier table |
| Mesh batching | Done, every game: merged still parts, one mesh for a crowd | each game |
| Instancing | Skybound, Wall Volley, Dance Twin, Ring Rivals, Motion Warriors. Brain Jump, Cricket and Paint Your World have no many-times-the-same mesh that isn't merged already | each game |
| Object pooling | Kit `Pool` or an own fixed pool in every game that has sparks, balls or obstacles | `Pool`, each game |
| Texture compression | **Partly.** WebP and JPEG on the disk, plain RGBA on the chip. KTX2 would need an encoder and a 200 to 500 kB decoder; not done. See the table of MB below for what it would save (about three quarters of a game's own pictures) | |
| Mesh quantization | Done, every `.glb` and every own `.bin`; positions stay Float32 on purpose | `scripts/quantize-glb.mjs` |
| Light baking | Done: vertex colours or lightmaps in every game's scenery; live shadows only on High and Ultra | each game |
| Particle limits | Fixed pools. Skybound's mist 110 (26 on the low tiers), Motion Warriors' burst has a fixed capacity; Paint Your World has a budget of points for each tier | `air.ts`, `effects.ts`, the paint engine |
| Audio synthesis | Done for short sounds; music, crowds and hits people hear most stay recorded (Ogg) | `game/synth.ts` |
| Lazy loading | **Was broken, now fixed**: see "What a start loads" | `game/info.ts`, `loadModel.ts` |
| Shader complexity | No SSAO, mirrors or soft shadows below High; nothing full-screen at all on Lite | `stage/quality.ts` |
| Graphics memory | Counted for every game and tier, with a test that fails when it grows | `tests/e2e/budgets.json` |
| JavaScript memory, listeners, timers, disposal | 15 visits to each game: nothing grows. See below | `scripts/measure/visits.mjs` |
| Camera resources | One leak found and fixed: see "The picture that was lost" | `input/trackFrameLoop.ts` |

### Tiers

| Tier | Who gets it | Picture |
|---|---|---|
| Ultra | "Full detail" picked by hand; Automatic only on a computer that looks strong (a known graphics card, or WebGPU with 8 GB and 8 cores), only after everything ran smoothly for a while. Never by itself on a TV, a phone or in the Android app | Every dot of a 1440p screen (4K without a camera on the same device) in place of 1600 x 900, each dot looked at four times for smoother edges, shadow pictures of 2048 in place of 1024 |
| High | Automatic starts here on a computer, a tablet or a phone | Full scene, bloom, shadows; live extras when there is power left |
| Medium | One step down | 80 % of the dots each way, no live shadows |
| Low | | 67 % of the dots each way, no bloom, no FXAA, fewer extras |
| Lite | A TV starts here | At most 1280 x 720, no full-screen passes |

Ultra adds no new pictures or models. It goes by itself: at the first slow look (0.75 s over 19.5 ms on average) when Automatic
tried it, and it is not tried again until the app is opened anew; after three looks over 24 ms when it was picked by hand.
High with its extras is then left. The steps are tested with made-up times (`quality.test.ts`, `stageBlink.test.ts`). **Nobody
has seen Ultra on a real graphics card yet.**

### What a picture costs

The heaviest picture of the title screen and the first seconds of play, 640 x 360. MB: everything on the graphics chip, the
targets that bloom and shadows need included. `tests/e2e/budgets.spec.ts` fails when a game needs more than the budget (15 to
25 % above these).

| Game | Draw calls: Lite, Full detail | Thousand corners | MB on the chip |
|---|---|---|---|
| Skybound | 62, 107 to 171 | 426, 991 to 1508 | 79, 158 |
| Wall Volley | 23, 39 | 97, 234 | 53, 154 |
| Cricket | 45, 66 | 288, 344 | 45, 121 |
| Ring Rivals | 37, 39 | 126, 127 | 32, 115 |
| Dance Twin | 45, 49 | 238, 317 | 22, 62 |
| Brain Jump | 34, 36 | 172, 183 | 23, 68 |
| Motion Warriors | 47, 112 | 170, 534 | 18, 72 |
| Paint Your World | 19, 19 | 19, 12 | 39, 95 |

### What a start loads

Programs in kB as they lie on the disk, before packing for the way.

| | Before | Now |
|---|---|---|
| The menu | 3252 | 663 |
| A game and the 3D engine, after the menu | 3227 to 3597 | 2311 to 2693 |

Every game's `info.ts`, which the menu reads, took one word from the whole kit, and the 3D engine came with it. And the
loader for models brought every extension there is; our models use one. Now the menu comes first and the engine 2.5 s later,
while the menu stands still. `tests/e2e/load-size.spec.ts` and a lint rule keep it so; `tests/unit/optimise.test.ts` says when
a new model needs an extension that is left out.

### Fifteen visits to each game

`node scripts/measure/visits.mjs 15`: from the menu into the game, a round for three seconds with the browser's test camera,
back to the menu, and then a count of what is still held after the garbage was collected. From the third visit to the last:

| Game | Heap, MB: 3rd and 15th visit | DOM nodes | Listeners | Graphics contexts, workers, sounds, cameras left | Timers | Errors |
|---|---|---|---|---|---|---|
| Skybound | 24.1, 26.8 | +0 | +0 | 0, 0, 0, 0 | +0 | 0 |
| Wall Volley | 18.9, 21.6 | +0 | +0 | 0, 0, 0, 0 | +0 | 0 |
| Cricket | 21.7, 24.4 | +0 | +0 | 0, 0, 0, 0 | +0 | 0 |
| Ring Rivals | 17.6, 20.0 | +0 | +0 | 0, 0, 0, 0 | +0 | 0 |
| Dance Twin | 17.3, 19.9 | +0 | +0 | 0, 0, 0, 0 | +0 | 0 |
| Brain Jump | 17.1, 19.5 | +0 | +0 | 0, 0, 0, 0 | +0 | 0 |
| Motion Warriors | 17.6, 20.1 | +0 | +0 | 0, 0, 0, 0 | +0 | 0 |
| Paint Your World | 16.1, 18.4 | +2 | +0 | 0, 0, 0, 0 | +0 | 0 |

The 0.2 MB a visit are the browser's own, and the same for every game. Cricket's 2.0 MB over eight visits, taken apart: 1.9 MB are
machine code that the browser makes of programs that run often, the rest its records of fetched files and long tasks. In the
half hour of the endurance run the same page went from 18.1 to 19.4 MB and stayed there.

### The picture that was lost

A long run of Paint Your World had told once of a camera picture that was never closed. The cause was in the kit: a game that
ends stopped reading the camera while the browser was bringing the next picture, and on a busy computer that one was lost
with its memory. Made to happen in a browser with a busy page: in 5 of 12 rounds of a dozen stops each. The loop now takes
that last picture, closes it, and only then lets the camera go: in none of 42 such rounds (504 stops).

## The studio's list of events

A busy month, 100 sessions a day, made with the real desk (`tests/unit/helpers/busyStudio.ts`): 11 400 entries with about 54 000
events, 15 MB, and 9.6 MB of snapshots beside it. Twelve of them in a real browser's database
(`node scripts/measure/studio-months.mjs 12 100`):

| | Before | Now |
|---|---|---|
| The list | 183 MB | 32 MB, in 252 packs |
| A start | 1.4 s (everything read) | 0.24 s (the last two months) |
| A start without a snapshot | 19 s | 19 s |
| An old month when it is looked at | | 0.17 s |
| Exporting all twelve, checking the chain | | 2.9 s, 6.1 s |

- **A start** reads the last two months, and older days only where somebody still owes money. An older month comes when a page
  of the desk shows it, a file is saved, or money is given back for it.
- **Old months are closed into packs** by themselves: 500 entries at a time, after a start or a session, only while nobody
  plays. Everything that reads the list reads through them. All twelve months had the same totals, tables and export before and
  after. An entry that was changed from outside is never packed, and "Check the record" still finds it.
- **A power cut** in the middle leaves the list as it was: a pack and the entries it replaces change in one step of the
  database. Tested in a real browser; on Android the same step was tried with SQLite itself, not yet on a device.
- **Snapshots** were only made when the app was opened, never while it stayed on: fixed.
- **Room.** The app's own storage takes 256 MB now (64 before, which a busy studio would have filled in the third month). Such a
  studio needs about 4 MB a month, a studio with 30 sessions a day about 1.3 MB. From 70 % on the desk says so on every page,
  more than a year before the end at the busiest studio. "Checks" shows how full it is.
- After this an **older version of the app** can't read the closed months. They are not lost; the newer app has them again.

## Endurance (R32)

`node scripts/endurance/run.mjs --minutes 40` is a studio day without people: a made-up Android app tells of made-up people in front
of the camera, and a second window is the operator's desk. `--list` names the scenarios, `--scenario` picks some, `--seed` changes
the order of chance.

| Scenario | What happens |
|---|---|
| `switching` | every game from the menu, a round, and back |
| `sessions` | ten sessions in a row: paused, given more time, stopped, paid back, from the queue |
| `paid` | one paid minute to its end, with people walking by, a lost player and a change of players |
| `camera`, `phone` | the camera fails or falls silent; the phone that is the camera loses the Wi-Fi |
| `offline`, `hidden`, `reload` | no internet; the page in the background; loaded anew in the middle of a round |
| `games` | the operator sends a guest through the games and sets the station back |
| `recording` | a clip: recorded, looked at, saved, thrown away |

It fails when an error was not caught, a screen does not go on, paid time runs while nobody plays or is not what was bought,
the list does not add up (the state against the list, the list against itself, receipts without gaps, and what the script sold), or
memory, DOM nodes, listeners, timers, workers, sounds or cameras grow beyond a limit. GitHub runs it each week and by hand
(`endurance.yml`) and keeps the report.

**The runs of 2 January 2027**, on the computer named above and often with other work going on beside them:

| Run | Minutes | Laps | Sessions | Events | Heap of the game's window, MB: after the first round of scenarios, at the end | Complaints |
|---|---|---|---|---|---|---|
| Everything, seed 2 | 32.8 | 53 | 96 | 1033 | 35.6, 37.2 | 3 |
| `sessions` alone, seed 3 | 10.1 | 32 | 320 | 2810 | 27.5, 29.0 | 0 |
| Everything, seed 5 | 15.0 | 23 | 45 | 471 | 35.4, 37.0 | 0 |

Every paid minute that was played to its end was 60 000 ms long, paid time stood still in every pause, and money, receipts and
sessions agreed with what the script had sold. Pictures on the chip stayed at 43.6 MB, and timers, workers, sounds and cameras
at the same count. No error was left uncaught.

The three complaints were the script's own. Twice it waited for a round to go on by itself after other people had walked through
the picture; the game asks for a raised hand then, on purpose, and the script raises one now. Once it counted 6.8 s of play in
0.8 s: it had read the desk's display, which a busy computer updates late; it reads the clock itself now. Two earlier runs, of 16 and
9 minutes, were used to put the script right and are not counted.

What the work on it found in the app: snapshots that were never made while the app stayed on, the lost camera picture, and a menu
that loaded the 3D engine. All three are fixed and described above.

It says nothing about heat, a real camera, a real Wi-Fi or a TV's memory. That part is **pending**.

### Eight hours on the real TV

Before: the newest app on the TV and on the phone; the phone on its stand **with its charger**; the TV box where it will stand
later, not in the open. Write down the TV, its box, the phone, both Android versions, the app's version and the room's temperature.
In **Settings** switch **Tracking test numbers** on. Graphics: Automatic.

1. Hour 0: start the studio with staff sign-in and packages. Note the first row of the table.
2. Play through the day as the studio would: sessions of 10 minutes one after the other, each in another game. Without enough
   people, one person plays the first round of a session and then pauses it.
3. In each hour do one of these: pull the router's plug for a minute; close the phone's app and open it; let two people walk
   through the picture; press Home on the remote and come back; take the phone out of its stand and put it back; end a session
   early; give more time; give money back. Hour 4: pull the TV box's plug in the middle of a session.
4. Every hour write down one row, in the same game (Wall Volley), two minutes into a round:

| Hour | Pictures / s | Frame time, 95 of 100 | Readings / s | Delay | Memory | Picture quality | Interruptions | Phone: battery, hot? | What went wrong |
|---|---|---|---|---|---|---|---|---|---|

5. At the same time: desk, **Checks**, **Save the game's numbers** (`diagnostics.json`). Each file holds the lowest, average and
   highest value since that game was opened.
6. At the end: desk, **Checks**, **Check the record**; compare **Money** with the day's own notes on paper; save a copy of the day.

How to read it: pictures and readings that fall slowly from hour to hour while the phone or the box gets hot are **heat**: more air,
another place, or a lower tracking profile. Memory that grows by about the same each hour and never falls back is a **leak**: send
the files. A quality that changes more than twice an hour means the TV is between two tiers: pick **TV (smooth)** by hand.
Passed: no crash, never under 30 pictures a second for longer than a moment, the last hour within 10 % of the first, money and
minutes right, and the cut in hour 4 cost the player at most two seconds.

## The checks in CI (R33)

| Check | When | What |
|---|---|---|
| `budgets.spec.ts` | every push | draw calls, corners, MB on the chip, for every game on Lite and with Full detail |
| `load-size.spec.ts` | every push | kB for the menu and for each game, from the built app |
| `desk-archive.spec.ts`, `studioArchive.test.ts` | every push | months of events, packs, a power cut, two windows |
| `quality.test.ts`, `stageBlink.test.ts` | every push | every step between the tiers, Ultra included |
| `endurance.yml` | weekly, and by hand | 40 minutes of the above |

Counts and not milliseconds: GitHub's computers are slow and never the same. A change that needs more on purpose writes the new
number into `budgets.json`; `BUDGETS=show` prints the measured ones.

## Moves, by profile and readings a second

Made by `node scripts/measure/motion-replay.ts` with simulated readings on a computer. They compare settings with each
other. They don't say how often a real player's punch is found.

<!-- replay -->

Every joint up to 0.03 torso lengths off, readings up to 15 ms uneven, 80 ms from camera to page. Each cell: found, and ms from the start of the movement to the game.

**Balanced**

| Movement | 7/s | 15/s | 30/s |
|---|---|---|---|
| Fast punch (0.25 s) | 98 %, 231 ms | 100 %, 162 ms | 100 %, 158 ms |
| Punch (0.45 s) | 100 %, 267 ms | 100 %, 199 ms | 100 %, 195 ms |
| Slow punch (0.8 s) | 100 %, 350 ms | 100 %, 312 ms | 100 %, 299 ms |
| Jump (0.5 s) | 100 %, 250 ms | 100 %, 200 ms | 100 %, 179 ms |
| Squat (1 s) | 100 %, 329 ms | 100 %, 286 ms | 100 %, 268 ms |
| Lean (0.7 s) | 100 %, 289 ms | 100 %, 234 ms | 100 %, 219 ms |
| Side step (1 s) | 100 %, 261 ms | 100 %, 226 ms | 100 %, 211 ms |
| Small jump, after five of them | 82 %, 212 ms | 100 %, 190 ms | 100 %, 177 ms |
| Shallow squat, after five of them | 100 %, 329 ms | 100 %, 334 ms | 100 %, 297 ms |
| Small lean, after five of them | 100 %, 307 ms | 100 %, 276 ms | 100 %, 265 ms |
| False moves a minute, in all of these | 0.0 | 0.0 | 0.0 |
| False moves a minute: standing and swaying | 0.0 | 0.0 | 0.0 |
| False moves a minute: arms down slowly and up | 0.0 | 0.0 | 1.2 |
| Trembling of a still player, torsos | 0.007 | 0.005 | 0.004 |
| Drawn hand beside the true one, torsos: plain, looking ahead | 0.24, 0.23 | 0.20, 0.17 | 0.18, 0.13 |

**Low delay**

| Movement | 7/s | 15/s | 30/s |
|---|---|---|---|
| Fast punch (0.25 s) | 98 %, 231 ms | 100 %, 159 ms | 100 %, 152 ms |
| Punch (0.45 s) | 100 %, 267 ms | 100 %, 198 ms | 100 %, 191 ms |
| Slow punch (0.8 s) | 100 %, 350 ms | 100 %, 306 ms | 100 %, 299 ms |
| Jump (0.5 s) | 100 %, 248 ms | 100 %, 197 ms | 100 %, 177 ms |
| Squat (1 s) | 100 %, 328 ms | 100 %, 285 ms | 100 %, 267 ms |
| Lean (0.7 s) | 100 %, 280 ms | 100 %, 229 ms | 100 %, 211 ms |
| Side step (1 s) | 100 %, 261 ms | 100 %, 221 ms | 100 %, 211 ms |
| Small jump, after five of them | 86 %, 211 ms | 100 %, 190 ms | 100 %, 172 ms |
| Shallow squat, after five of them | 100 %, 329 ms | 100 %, 319 ms | 100 %, 295 ms |
| Small lean, after five of them | 100 %, 305 ms | 100 %, 276 ms | 100 %, 261 ms |
| False moves a minute, in all of these | 0.1 | 0.0 | 0.0 |
| False moves a minute: standing and swaying | 0.0 | 0.0 | 0.0 |
| False moves a minute: arms down slowly and up | 0.0 | 0.0 | 2.0 |
| Trembling of a still player, torsos | 0.007 | 0.006 | 0.005 |
| Drawn hand beside the true one, torsos: plain, looking ahead | 0.23, 0.21 | 0.18, 0.14 | 0.16, 0.09 |

**Accurate**

| Movement | 7/s | 15/s | 30/s |
|---|---|---|---|
| Fast punch (0.25 s) | 96 %, 231 ms | 100 %, 188 ms | 100 %, 173 ms |
| Punch (0.45 s) | 100 %, 267 ms | 100 %, 238 ms | 100 %, 221 ms |
| Slow punch (0.8 s) | 100 %, 355 ms | 100 %, 328 ms | 100 %, 307 ms |
| Jump (0.5 s) | 100 %, 250 ms | 100 %, 226 ms | 100 %, 212 ms |
| Squat (1 s) | 100 %, 364 ms | 100 %, 334 ms | 100 %, 311 ms |
| Lean (0.7 s) | 100 %, 311 ms | 100 %, 275 ms | 100 %, 265 ms |
| Side step (1 s) | 100 %, 300 ms | 100 %, 258 ms | 100 %, 243 ms |
| Small jump, after five of them | 64 %, 224 ms | 100 %, 236 ms | 100 %, 226 ms |
| Shallow squat, after five of them | 100 %, 448 ms | 100 %, 403 ms | 100 %, 374 ms |
| Small lean, after five of them | 100 %, 403 ms | 100 %, 340 ms | 100 %, 326 ms |
| False moves a minute, in all of these | 0.0 | 0.0 | 0.0 |
| False moves a minute: standing and swaying | 0.0 | 0.0 | 0.0 |
| False moves a minute: arms down slowly and up | 0.0 | 0.0 | 0.8 |
| Trembling of a still player, torsos | 0.006 | 0.005 | 0.004 |
| Drawn hand beside the true one, torsos: plain, looking ahead | 0.25, 0.25 | 0.21, 0.21 | 0.19, 0.19 |

**Light**

| Movement | 7/s | 15/s | 30/s |
|---|---|---|---|
| Fast punch (0.25 s) | 98 %, 231 ms | 100 %, 159 ms | 100 %, 152 ms |
| Punch (0.45 s) | 100 %, 267 ms | 100 %, 198 ms | 100 %, 191 ms |
| Slow punch (0.8 s) | 100 %, 350 ms | 100 %, 306 ms | 100 %, 299 ms |
| Jump (0.5 s) | 100 %, 248 ms | 100 %, 197 ms | 100 %, 177 ms |
| Squat (1 s) | 100 %, 328 ms | 100 %, 285 ms | 100 %, 267 ms |
| Lean (0.7 s) | 100 %, 280 ms | 100 %, 229 ms | 100 %, 213 ms |
| Side step (1 s) | 100 %, 261 ms | 100 %, 221 ms | 100 %, 211 ms |
| Small jump, after five of them | 86 %, 211 ms | 100 %, 190 ms | 100 %, 173 ms |
| Shallow squat, after five of them | 100 %, 329 ms | 100 %, 319 ms | 100 %, 295 ms |
| Small lean, after five of them | 100 %, 305 ms | 100 %, 276 ms | 100 %, 261 ms |
| False moves a minute, in all of these | 0.0 | 0.0 | 0.0 |
| False moves a minute: standing and swaying | 0.0 | 0.0 | 0.0 |
| False moves a minute: arms down slowly and up | 0.0 | 0.0 | 1.6 |
| Trembling of a still player, torsos | 0.007 | 0.006 | 0.005 |
| Drawn hand beside the true one, torsos: plain, looking ahead | 0.23, 0.22 | 0.19, 0.14 | 0.16, 0.10 |

**Back after a gap in the readings** (moves count again, ms after the first reading)

| Gap | 7/s | 15/s | 30/s |
|---|---|---|---|
| 0.3 s | 0 | 0 | 0 |
| 1 s | 0 | 0 | 0 |
| 2 s | 0 | 0 | 0 |
| 5 s | 148 | 80 | 29 |

<!-- /replay -->
