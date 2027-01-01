# Moti as a companion (R25)

Moti already spoke in seven of the eight games and in the studio. Between them were gaps: nobody spoke in Ring Rivals, at the menu, when the camera went, or after a goal. Now one part of the kit fills them for every game: `packages/game-kit/src/companion/`. No game had to change for it.

**No line of his has been recorded, neither the old ones nor these.** The device's own voice says them where it has one; otherwise they are only shown. We make no claim that it sounds natural. **No Tamil reader has checked the Tamil.**

## Moments

| Moment | Who spoke before | Now |
| --- | --- | --- |
| Welcome at the menu | nobody | Once after the start, 3 lines, shown beside today's cards |
| Back from a game | nobody | 3 lines, at most every 4 minutes |
| Calibration, camera advice, warm-up | the kit (`calibration/words.ts`), every game with a camera | unchanged |
| First time in a game | each game teaches itself; Dance Twin and Brain Jump greet | 2 calm lines where the game says nothing |
| Tutorials | Wall Volley, Motion Warriors, Brain Jump and Skybound (a missed jump) | unchanged: only a game knows its moves |
| Encouragement during play | Skybound, Wall Volley, Dance Twin, Motion Warriors, Paint Your World | 5 lines, only after 35 s of play and 25 s of silence; never in Brain Jump or Paint Your World |
| Comments on a move | each game: cricket shots, Wall Volley hits, perfect dodges, arches, circles | unchanged |
| End of a round | all but Ring Rivals | 4 lines where the game says nothing |
| It did not work out | Skybound, Wall Volley, Six Ball Challenge, Motion Warriors, Brain Jump's hints | 4 lines where the game says nothing. About the next time, never about the player |
| Practice is over | nobody | 2 lines |
| Achievement, small goal, challenge, new best | Skybound, Wall Volley (new best) | 6 lines; a best that the game has told is not told again |
| Player out of the picture | Wall Volley, Brain Jump, Paint Your World, the studio | 3 lines after 3.5 s where nobody has called them |
| Player is back | Wall Volley, the studio | 2 lines, only for somebody who was called |
| Camera or phone gone, and back | nobody (only shown) | 2 lines, and 1 |
| A good while of play (25 min) | Wall Volley reminds of the arms | 2 lines about water and sitting down, at the end of a round |
| Birthday | the studio (the operator writes the greeting), Paint Your World's celebration | also in an exhibition whose event name says birthday |
| Studio: welcome, safety, two minutes, last round, next player, step back | `venue/studioLines.ts` | unchanged; the companion is silent in a studio |
| Goodbye | the studio | also at the thank-you of an exhibition, 2 lines |

## Rules

- **The game goes first.** A moment that a game has spoken to is dropped. He waits for a quiet second, and a line that has waited too long is not said.
- **He never talks over anybody.** As soon as a game begins to speak, his own line ends.
- **No repetition.** The lines of a moment are like cards: none comes twice until all others were said, and never the same twice in a row. Each moment has its shortest pause besides. Motion Warriors uses the same cards for its comments now (`LineDeck` in the kit); before, two kinds of comments in turn could bring the same line again.
- **Tone.** Short, kind, a little funny. Never about how somebody looks or how well they do it, never mocking, and nothing that hurries.

## How much he talks

Settings, "Moti talks", for every game at once:

| Setting | What is heard |
| --- | --- |
| Much, Normal | everything; much has shorter pauses |
| Little | only what helps: lost player, lost camera, something reached, a break |
| Only what must be | the end of a round and of the time, safety, goodbye |

- **Brain Jump** has its own speaker. Questions, hints, answers and the end of a round are always said, because they are the game. The greeting, "Now the questions!" and "Who wants to play next?" follow the setting. What is not said still stands on the screen.
- **Paint Your World** has its own choice (friendly, funny, calm, silent). The setting for all games can only make him quieter there.
- **Motion Warriors** showed its comments even when they were switched off. No longer.
- "Moti's voice: Off" and the sound switch leave the words on the screen; "Show Moti's words" takes those away.

## Recording them

Put a file at `packages/game-kit/assets/voice/companion/<en|ta>/<key>.mp3`; the keys are in `companion/lines.ts`. It is used at once. These lines and the studio's are not on the recording sheet (`docs/moti-voice-sets.md`) yet.

## Open

- Whether he speaks too often or too seldom: only people in a room can tell.
- On a device without a Tamil voice he is silent, and only his words are shown.
- A browser may refuse to speak at the menu before the first key or tap. The words are shown all the same.
- At home nobody tells him a birthday, and we do not ask for one.
