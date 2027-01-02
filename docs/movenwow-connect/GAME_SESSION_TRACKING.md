# Rounds

`account/rounds.ts` makes rounds out of what the game page tells, the same for every game. A new game gets it without a line of its own.

| Question | Answer |
| --- | --- |
| When does a round begin? | when play begins, after the 3-2-1 |
| What is its length? | only the time that was played. Pauses are counted apart |
| Went back to its title | left, `restarted` |
| Nobody was seen when it ended | left, `not_seen` |
| The camera or the phone had gone | left, `camera_lost`. If the camera came back and play went on, it is no reason |
| Power cut, app killed | no end is invented: the round is in "started" only |
| Play again | `nth` counts up as long as the game stays open |

Tests: `tests/unit/accountRounds.test.ts`. The eight games: Skybound, Wall Volley, Six Ball Challenge, Brain Jump, Dance Twin, Paint Your World, Motion Warriors, Ring Rivals. No list of them stands in the code; they are found in `apps/web/src/games/`.

**Visits** (`account/visits.ts`): a press, a round or a camera that plays means "used", and for two minutes after it. Half an hour of nothing ends a visit. Loading the page again within five minutes is the same visit. After a power cut the visit ends at the last moment that was seen, with `end: unknown`.

Not recorded: paths of the body, how many played, a mode within a game.
