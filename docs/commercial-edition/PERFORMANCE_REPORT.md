# Performance report

Covers requirement R9 and the numbers behind R8. **Measured** here means: on a Linux computer without a
graphics card, with made-up players. **No number in this file comes from a real camera, phone, TV or person.** Those
cells say *pending* until the studio has measured them.

## The plan's targets

| Target | On this computer, simulated | On the studio's devices |
|---|---|---|
| Movement to picture under 150 ms | Not measurable here. Tracking settings add at most one reading to a fast move (tested) | pending: film it, see below |
| 60 pictures a second, never under 30 | Not meaningful: this computer draws in software | pending: diagnostics panel, **Drawing** and **Frame time** |
| 20 to 30 readings a second | Given to the tests, not measured | pending: panel, **Tracking** |
| Next game in under 5 s (warm) | 1.3 to 4.0 s here, see below | pending |
| Playing on within 2 s after a short gap | Moves count with the first reading after gaps of up to 2 s, and within 0.15 s after 5 s. The game adds its own 1.2 s and 3-2-1 once it has paused | pending |
| 8 hours without a break | not run | pending |
| No crash | Browser tests only | pending: 8 hours, then the panel's **Interruptions** and **Memory** |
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
| Cricket | 2.5 s | 1.9 s |
| Wall Volley | 2.2 s | 1.6 s |
| Brain Jump | 1.5 s | 1.3 s |
| Dance Twin | 1.7 s | 1.5 s |
| Skybound | 4.7 s | 4.0 s |

The slower of two runs, with other work going on beside it.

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
