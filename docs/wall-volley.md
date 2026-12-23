# Wall Volley

Keep a volleyball rally going against a rebound wall. Folder: `apps/web/src/games/wall-volley/`. Open `/play/wall-volley` (add `?source=keyboard` to play without a camera).

## Endless Rally (the first mode)

- A two-minute round with three lives. A ball that gets past the player costs a life and ends the rally; the round ends early when all three are gone.
- The ball comes back from the wall at one of three heights. A glowing ring on the floor shows where it will arrive, and the cue at the bottom says what to do.

| Ball | Perfect shot | Also works |
| --- | --- | --- |
| High | Set: both hands up | Smash |
| Middle | Bump: forearms together, low in front | Smash, set, dig |
| Low | Dig: squat | Bump |

- A swing of either hand (a punch move) is a smash: extra points and a fast ball.
- Score: 10 a hit, +40 for a perfect hit, +60 for a smash, +100 for a ring on the wall (gold rings ×2). Every 10 in a row raises the multiplier (×2 at 10, ×3 at 20). Every 8 hits is a level: faster balls, wider spread, more high and low balls, a third ring from level 4.
- Aim: the ball goes back towards where the character stands; leaning to one side pushes it further that way. A perfect hit or a smash curves to a ring within about 1.9 m, an ordinary hit within 1.1 m.
- The best rally is kept on the device (`wallvolley.rally.v1`).

## Controls

| Camera | Keyboard |
| --- | --- |
| Step left and right | ← → (tap to step, hold to run) |
| Both hands up | ↑ set |
| Forearms together | K bump |
| Swing a hand | F smash |
| Squat | ↓ dig |
| Raise a hand | Enter starts |

With a camera the character copies the player's arms and squat all the time.

## Files

- `rally.ts`: the rules, pure (ball flight, contact, scoring, targets, levels). Tested in `tests/unit/wallVolley.test.ts` with automatic players.
- `poses.ts`: set, bump and dig from the camera's joints (limits in `POSE`, first values, not tuned on real players).
- `arena.ts`, `player.ts`: the 3D scene and the player, built from simple shapes for mid-range Android devices; the crowd is left out on the low and TV tiers.
- `VolleyHUD.vue`, `hud.ts`: title, gameplay HUD and results, in the approved design's colours and fonts.
- Sounds: `node scripts/wall_volley_sounds.mjs`.

## Not built yet

The other six modes (Practice Arena, Target Smash, Time Attack, Brick Breaker, Double Trouble, Family Challenge), arena and character selection, the calibration and tutorial screens and the family leaderboard from the design.
