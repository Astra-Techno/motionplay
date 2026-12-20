# Skybound · The Sun Vault

[Open Skybound locally](http://localhost:5180/play/skybound). Start MotionPlay with `npm run dev` from the repository root if the server is offline. The launcher card opens the keyboard game directly.

## First run

Press **Enter**. Step right onto the first coin trail, jump at the log and slide under the low gate. Return to the centre for the pair of stone sentries. At the missing span, jump just before the edge. The coins show one possible line through the course. Staying in the centre will end your run at the first sentry.

| Action | Keys |
| --- | --- |
| Change one lane | ← or →, A or D |
| Jump | ↑, W or Space |
| Slide or dive out of a jump | ↓ or S |
| Pause | P |
| Start, resume or retry | Enter |
| Toggle audio | M |

The game ends at the first collision or fall. One metre earns a point, a coin earns ten, and clearing a hazard row earns 25. After 24 coins, Sun Rush attracts nearby coins for six seconds and doubles their value. Three close gates form a slalom later in the run. Distance records stay in local browser storage.

## Practice and easy

Two toggles sit above the start button on the title and end screens. Only one can be on.

- **Practice · no obstacles**: the same course with coins only, at the starting speed of 12 m/s. It ends by itself at 600 m and never sets a record.
- **Easy · slow obstacles**: a steady 10 m/s, one obstacle row every 40 m, only single side walls, low logs and low gates (no ravines, double walls or slalom). The front and back of each obstacle and near misses are forgiven, and camera moves count up to 0.2 s late (0.1 s in the full game). The run ends at the first collision or at the 800 m finish line. Easy keeps its own best in local storage (`skybound.easy.v1`), separate from the full game's record. Move hints show throughout.

Both choices reset when the page reloads and need a click or tap.

## What runs where

- `apps/web/src/games/skybound/run.ts` advances at 120 simulation steps per second. Contact depends on the runner's lateral position, foot height and head clearance throughout the obstacle's depth. An input alone cannot clear a hazard. The game uses authored collision bounds, gravity and a procedural skeletal fall.
- `world.ts`, `valley.ts`, `trackArt.ts` and `trails.ts` draw the curved roadway, piers, scenery, obstacles, pickups and effects. The track and hazards share the same distance coordinate. The renderer reuses models after they pass behind the camera.
- `runner.ts` poses the 20-bone skinned courier at runtime. `art/skybound/runner.blend` is the editable source. The exported GLB carries the skin and mesh. Run, slide, jump, fall and scarf motion are computed in the game.
- `SkyHUD.vue` and `game.ts` handle the title, controls, results, sound, scoring and game-kit integration. Fast keyboard starts are opt-in. The existing motion games retain their own session timing.

## Rebuilding the original assets

The runtime assets are included. The following commands replace the generated files. Save any manual Blender edits under a different name before regenerating.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' -b --factory-startup --python-exit-code 1 -P scripts/skybound_runner.py
node scripts/skybound_music.mjs
```

## Verification

Run `npx vitest run tests/unit/skybound.test.ts` for the simulation, route and session tests. Run `npm run test:e2e -- tests/e2e/skybound.spec.ts` for a local WebGL2 keyboard test. The keyboard route requires no camera permission. Motion recognition and TV performance have not been calibrated for this game.
