# Skybound · The Sun Vault

[Choose a camera or keyboard](http://localhost:5180/play/setup?game=skybound&change=1) or [play with the keyboard](http://localhost:5180/play/skybound?source=keyboard). Start MotionPlay with `npm run dev` from the repository root if the server is offline. For a separate phone and TV, open the setup route on the TV using the hosted HTTPS address. See [Phone camera](phone-camera.md).

## First run

**Camera play** opens in Easy. Stand where the camera can see your shoulders and hips. Once the prompt changes, raise a hand to start. Step to the right when the first sentry approaches and stay there until the next cue. Step back to centre for the second sentry. Wait for the yellow **Now** prompt before jumping or squatting. You can use either orientation. Hold still briefly after rotating so the camera can measure your stance again.

**Keyboard play** opens in Full. Press **Enter**. Move right onto the first coin trail, jump at the log and slide under the low gate. Return to the centre for the pair of stone sentries. At the missing span, jump just before the edge. The coins show one possible line through the course.

| Action | Keys |
| --- | --- |
| Change one lane | ← or →, A or D |
| Jump | ↑, W or Space |
| Slide or dive out of a jump | ↓ or S |
| Pause | P |
| Start, resume or retry | Enter |
| Toggle audio | M |

The game ends at the first collision or fall. One metre earns a point, a coin earns ten, and clearing a hazard row earns 25. After 24 coins, Sun Rush attracts nearby coins for six seconds and doubles their value. Three close gates form a slalom later in the run. Distance records stay in local browser storage.

## Choosing a run

On the title or results screen, choose a mode with a click, a tap or the arrow keys and Enter. On a TV remote, Up focuses the selected mode. Move left or right and press OK to select a mode, then OK again to start. A retry keeps your choice. Reloading restores the default for the input source.

- **Practice** gives you 600 m of coins with no obstacles. It never sets a record.
- **Easy** has one single wall, log or low gate every 40 m. Camera play stays at 10 m/s even during Sun Rush. The lane control tolerates small changes in stance. Moves can compensate for up to 200 ms of tracking delay. This is a limit in the simulation, not a measurement of your camera. Easy ends on a collision or at 800 m and keeps its own record in `skybound.easy.v1`.
- **Full** starts at 12 m/s and speeds up. It includes ravines, double walls and slaloms. Camera moves can compensate for up to 100 ms of tracking delay.

## What runs where

- `apps/web/src/games/skybound/run.ts` advances at 120 simulation steps per second. Contact depends on the runner's lateral position, foot height and head clearance throughout the obstacle's depth. An input alone cannot clear a hazard. The game uses authored collision bounds, gravity and a procedural skeletal fall.
- `world.ts`, `valley.ts`, `trackArt.ts` and `trails.ts` draw the curved roadway, piers, scenery, obstacles, pickups and effects. The track and hazards share the same distance coordinate. The renderer reuses models after they pass behind the camera.
- Two precomputed poses per grove bend the tips of the fronds while the trunks stay planted. Water uses a repeating flow texture on curved sheets, with moving spray near the impact rocks. Low quality omits spray. Reduced motion also disables the wind and slows the current. Distant road sections use simpler stonework.
- `runner.ts` poses the 20-bone skinned courier at runtime. `art/skybound/runner.blend` is the editable source. The exported GLB carries the skin and mesh. Run, slide, jump, fall and scarf motion are computed in the game.
- `SkyHUD.vue` and `game.ts` handle the title, controls, results, sound, scoring and game-kit integration. Fast keyboard starts are opt-in. The existing motion games retain their own session timing.

## Rebuilding the original assets

The runtime assets are included. The following commands replace the generated files. Save any manual Blender edits under a different name before regenerating.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' -b --factory-startup --python-exit-code 1 -P scripts/skybound_runner.py
node scripts/skybound_music.mjs
```

## Verification

Run `npx vitest run tests/unit/skybound.test.ts packages/motion-core/test/playerLock.test.ts` for simulated runs, delayed inputs, player selection and camera rotation. Run `npm run test:e2e -- tests/e2e/skybound.spec.ts` for WebGL2 keyboard, remote navigation and synthetic webcam checks. Measure motion recognition and latency separately with a player on the intended phone and TV.
