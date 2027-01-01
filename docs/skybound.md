# Skybound · The Sun Vault

[Choose a camera or keyboard](http://localhost:5180/play/setup?game=skybound&change=1) or [play with the keyboard](http://localhost:5180/play/skybound?source=keyboard). Start MotionPlay with `npm run dev` from the repository root if the server is offline. For a separate phone and TV, open the setup route on the TV using the hosted HTTPS address. See [Phone camera](phone-camera.md).

## First run

**Camera play** opens in Easy. Stand where the camera can see your shoulders and hips. Once the prompt changes, raise a hand to start. The first sentry stands in a side lane, so you can watch it go by. Step aside, as the cue says, for the next one. Wait for the yellow **Now** prompt before jumping or squatting. You can use either orientation. Hold still briefly after rotating so the camera can measure your stance again.

**Keyboard play** opens in Full. Press **Enter**. Move right onto the first coin trail, jump at the log and slide under the low gate. Return to the centre for the pair of stone sentries. At the missing span, jump just before the edge. The coins show one possible line through the course.

| Action | Keys |
| --- | --- |
| Change one lane | ← or →, A or D |
| Jump | ↑, W or Space |
| Slide or dive out of a jump | ↓ or S |
| Pause | P |
| Start, resume or retry | Enter |
| Toggle audio | M |

Full ends at the first collision or fall. One metre earns a point, a coin earns ten, and clearing a hazard row earns 25. After 24 coins, Sun Rush attracts nearby coins for six seconds and doubles their value. Three close gates form a slalom later in the run. Distance records stay in local browser storage.

## Choosing a run

On the title or results screen, choose a mode with a click, a tap or the arrow keys and Enter. On a TV remote, Up focuses the selected mode. Move left or right and press OK to select a mode, then OK again to start. A retry keeps your choice. Reloading restores the default for the input source.

- **Practice** gives you 600 m of coins with no obstacles. It never sets a record.
- **Easy** has one single wall, log or low gate every 40 m. Camera play stays at 10 m/s even during Sun Rush. The lane control tolerates small changes in stance. Moves can compensate for up to 200 ms of tracking delay. This is a limit in the simulation, not a measurement of your camera. A collision costs a little over a second, then the runner gets up with the way ahead cleared; Easy ends at 800 m and keeps its own record in `skybound.easy.v1`.
- **Advanced** goes at Full's speed and puts walls and logs or gates in one row.
- **Course** leaves out jumps, squats or both, or is played seated. **Checkpoints** give a Full run more lives. Each kind of run keeps its own best (`bests.ts`).
- **Full** starts at 12 m/s and speeds up. It includes ravines, double walls and slaloms. Camera moves can compensate for up to 100 ms of tracking delay.

## What runs where

- `apps/web/src/games/skybound/run.ts` advances at 120 simulation steps per second. Contact depends on the runner's lateral position, foot height and head clearance throughout the obstacle's depth. An input alone cannot clear a hazard. The game uses authored collision bounds, gravity and a procedural skeletal fall.
- `world.ts`, `valley.ts`, `boardwalk.ts`, `trackArt.ts`, `props.ts` and `trails.ts` draw the curved bridge, scenery, obstacles, pickups and effects. The track and hazards share the same distance coordinate. The renderer reuses models after they pass behind the camera.
- `moves.ts` works out how the runner moves, without drawing: a recorded run, and poses for standing, jumping, sliding, changing lanes and falling. `runner.ts` puts the turns on his 21 bones. `cast.ts` draws his sun shadow. See [the runner](#the-runner).
- `SkyHUD.vue` and `game.ts` handle the title, controls, results, sound, scoring and game-kit integration. Fast keyboard starts are opt-in. The existing motion games retain their own session timing.

## The valley's look

The scenery is made ahead of time, so a TV gets nearly the same picture as a fast computer. `art/land.bin` holds eight pieces of valley, 16 m each, in a full and a simple version: cliffs, trees, undergrowth, pools and falls. The sunlight, the shade under the trees and the light thrown back by the ground were ray traced once in Blender and are stored in the corner colours, so the game draws all of it without a lamp.

| Effect | How it is done | Where |
| --- | --- | --- |
| Cracked cliffs (displacement) | Real relief in the mesh, finer cracks in `rock.webp` | everywhere |
| Branching trees | Each branch splits into two or three thinner ones, four times | everywhere, fewer splits far away |
| Leaves, ferns, ivy (alpha masking) | Cut-out cards from `leaves.webp`, moved by `Breeze` | everywhere |
| Rock, moss, bark, wood textures | Computed by `textures.py`; `MossyRock` lets moss settle in the cracks | everywhere |
| Moving water (flow map) | `RunningWater`: the corner colour says where the water runs and foams | everywhere |
| Mist and spray (particles) | `air.ts` | everywhere, a quarter as many on low and TV; none with reduced motion |
| Shadows of the railing and the trees | Worked out ahead and painted on. Live and softer with distance (PCSS) with spare power | painted everywhere |
| Corner shading | In the ray-traced light. Live as well (GTAO) with spare power | painted everywhere |
| Pool as a mirror | The sky and a dark bank. A live mirror with spare power | simple version everywhere |
| Light shafts and haze | Soft panes of light. Beams from the finished picture with spare power | simple version everywhere |
| Glowing lanterns | Bright glass with a halo, brighter at night. Bloom with spare power | halo everywhere |

"With spare power" means `stage.hasSparePower()`: the High setting, after a few seconds of smooth pictures and steady body readings. The live effects go for good in that game when either suffers. **Full detail** in the graphics setting always has them. See `stage/spare.ts` in [the architecture](architecture.md).

- `valley.ts` loads the pieces and shows the full version near the player: up to 58 m on High, 42 on Medium, 26 on Low and 22 on TV.
- `surfaces.ts` and `atmosphere.ts` hold the shaders, each written for WebGL2 and for WebGPU, because the translator Babylon.js would otherwise fetch is not on the device.
- `live.ts` switches the live shadows, mirror and beams on and off.
- Nothing from the scenery may stand over the road: `tests/unit/skyboundLook.test.ts` checks `land.bin` for it.

## The runner

An invented man or an invented woman. He is an explorer: a green shirt with rolled-up sleeves, loose khaki cargo trousers with mud on them, boots, a canvas backpack, a belt and pouches (after the owner's picture of 2026-12-28). She wears a T-shirt, jeans and trail shoes. They are not likenesses of anyone. The **Runner** switch on the start screen picks who runs, and a button does the same in party mode; the choice is kept on the device (`who` in `mode.ts`). The second runner is loaded only when somebody picks them.

- **Body, face, hair, clothes** come from MakeHuman's own free models (CC0 1.0), blended, dressed and recoloured by `scripts/skybound/person/`. Clothes are hung on them as cloth in Blender, so they fall in folds. The shade under the chin and between the parts is worked out once and stored in the corner colours. The hem of her shirt and the loose ends of his straps flutter a little (`Breeze`).
- **The explorer's clothes and kit** (`person/explorer.py`, `person/kitbag.py`): the creases, seams, pockets and mud are painted from the fine cloth into the picture, so that the light mesh still shows them. Backpack, straps, belt and pouches are one distance field shaped round his clothes, thinned and painted like the blocks. The backpack has a bone of its own, `pack`, which `runner.ts` moves: it bobs after every step. After a fall he lies back on it.
- **His hair** (`person/locks.py`) is about 480 tufts that grow out of the scalp round a whorl at the back of the crown: longer and tousled on top, short at the sides. Each is a bent strip with strands painted on it, lit as one soft shape. The scalp under them is painted in the same colour and fades out at the neck and temples.
- **The run** is a recorded one, from the CMU motion capture database: one stride in 32 pictures (`art/run.json`). Everything else is posed in `moves.ts` and blended with it.
- **His shadow** has his own shape on every device. `cast.ts` draws a light version of him (4,200 triangles) from the sun into a small picture, 128 dots wide on the TV setting, and lays it on the bridge.
- **Cost:** 19,400 (her) and 21,700 triangles (him) and two drawing calls, the same speed as the cartoon courier before them in software drawing. The TV setting loads a smaller picture for him.
- **The woman** is built by the same scripts (`person/woman.py`), does every move with the same recorded run, and has her own body lengths in `art/run-woman.json`. Her ponytail swings a little (`Breeze`). Her shirt is hung on a smoothed body, so that it bridges small hollows.
- The head stays under the low gates in a slide, the feet stay on the boards and no move jumps: `tests/unit/skyboundRunner.test.ts` checks it.

## The blocks and the coins

A carved stone guardian to pass, a red log on stone cradles to jump, a timber gate to slide under, and heavy gold coins.

- `scripts/skybound/props.py` shapes each block as a distance field, wears it down with noise and cracks, and works out its stone, wood, paint, moss, shade and sunlight once for every dot of one shared picture (`art/props.webp`, half size for low and TV). So the blocks need no lamp in the game. The guardian has 4,400 triangles; the log, beam and posts are built from flat faces and have under 800 together.
- What tells the player what to do still glows: the arrows, the guardian's eyes and his gem (`trackArt.ts`). Colours are the ones from before: red to pass or jump, teal to slide under. At night a warm share is added, so the blocks stay as easy to see.
- Each block lays its own shadow on the bridge, as a flat sheet from `art/props-shade.webp`. A guardian has one for each lane, cut off at the railing. The sheets disappear where live shadows take over.
- The coins turn, so they are lit in the game: a gold picture that mirrors a painted sky (`art/gilt.webp`) and, except on low and TV, a relief.
- **Cost:** the same speed as the blocks before them in software drawing.
- `tests/unit/skyboundProps.test.ts` checks that every block fits the space the rules of the run give it.

## Rebuilding the original assets

The runtime assets are included. The following commands replace the generated files. Save any manual Blender edits under a different name before regenerating.

```bash
node scripts/skybound_music.mjs
```

The valley needs Python 3 with `numpy`, `Pillow` and Blender's module (`pip install bpy==5.3.1`). Run the scripts in this order from the repository root; the last one takes about two minutes on four cores. A smaller number is a faster, noisier draft.

```bash
python scripts/skybound/textures.py
python scripts/skybound/leaves.py
python scripts/skybound/sky.py
python scripts/skybound/land.py 160
python scripts/skybound/props.py      # needs scipy and scikit-image as well; about four minutes
```

The runners need the same Python modules and MakeHuman's data, which is not in this repository. He takes about five minutes, she 90 seconds. Add `man` or `woman` to build only one.

```bash
npm pack ara3d-data@1.4.0 && mkdir -p /tmp/human && tar xzf ara3d-data-1.4.0.tgz -C /tmp/human
MAKEHUMAN=/tmp/human/package python scripts/skybound/person/build.py
```

## Verification

Run `npx vitest run tests/unit/skybound.test.ts packages/motion-core/test/playerLock.test.ts` for simulated runs, delayed inputs, player selection and camera rotation. Run `npm run test:e2e -- tests/e2e/skybound.spec.ts` for WebGL2 keyboard, remote navigation and synthetic webcam checks. Measure motion recognition and latency separately with a player on the intended phone and TV.
