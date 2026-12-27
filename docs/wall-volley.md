# Wall Volley

Keep a volleyball rally going against a rebound wall. Folder: `apps/web/src/games/wall-volley/`. Open `/play/wall-volley` (add `?source=keyboard` to play without a camera).

## Endless Rally (the first mode)

- A two-minute round with three lives; the slow practice before it is not counted. A ball that gets past the player costs a life and ends the rally; the round ends early when all three are gone.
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

## Before and between rounds

- **Warm-up first** (on the title screen, on by default): a player's first round starts with the body check (with a camera) and the practice.
- **Body check** (`bodyCheck.ts`): hands up, hands together, squat, each held for 0.6 s. The game then asks for a comfortable part of what this player reached (60 % of the reach and of the squat, one and a half times the gap between the hands), within safe bounds, instead of the usual limits in `poses.ts`. A step that does not work out keeps the usual limit after 9 s; **Skip check** ends it. Kept by name on the device for 30 days (`wallvolley.profiles.v1`: numbers only, no pictures).
- **Practice**: one slow ball for each move (bump, set, dig, smash, step), shown on a card and said out loud. No lives, no score; a missed ball is shown again, three times at most. **Skip practice** ends it (OK on the remote). `practice.ts`.
- **Auto pause**: the moment the camera loses the player everything stops; after 0.6 s the round pauses and the voice calls them back. When they have been back in view for 1.2 s it goes on after a 3-2-1, with the ball starting from the wall and no life lost. If they come back to another spot and are alone in the picture for 2 s, the camera takes them as the player again. Kit option `autoResume`.
- **Players: Take turns**: names in line, each with their best rally of the night; after a round the board shows and the turn passes on. A new player is asked their name out loud where the device can listen, or types it with the remote; otherwise they are "Player 3". Kept on the device (`wallvolley.turns.v1`), and a new night starts 12 hours after the last round. `turns.ts`, `turnStore.ts`; names from speech are the kit's `nameFromSpeech`, shared with Skybound's party mode.
- **Own shirts**: every named player gets a shirt nobody else wears (twelve colours, a number on the back and the chest). It shows on the character, beside the name on every board and in the score box. **Change shirt** goes to the next free colour. Kept with the names. `shirts.ts`; `player.ts` recolours the sculpted shirt's own points.
- **Players: Two teams**: Orange and Blue take turns, three rounds each, a different person every time, and add up their scores; then the winner is announced and the next round begins a new battle. Every round starts with the same ball speed, whoever plays, and nothing is remembered about the players. Kept for the night (`wallvolley.teams.v1`). `teams.ts`.
- **Party balls**: after a few hits, and then every four to six, the ball is a coconut, a balloon or a firework for one turn, never the same twice in a row. It is played like any other ball (the balloon arrives more slowly), bursts at the wall and gives 100, 100 or 200 extra points, more in a long rally. Not in the practice. `rally.ts`.
- **Music**: a drum plays under the rally, another instrument joins every few hits in a row, and at 20 the whole band plays the tune; a miss brings it back to the drum. **Music** on the title screen goes from on with the dance to on to off.
- **Dance**: with a camera, the player dances for ten seconds after the rally, before the results. The character turns to the room and copies them like a mirror, the view comes closer, soft coloured lights glide over the floor (they never blink) and the crowd cheers. Moving fills a bar; a full bar makes a Dance Star. It does not change the score or the board. It can be skipped with the remote, ends when the player walks off, and can be switched off with **Music** on the title screen. `dance.ts`.

## Speed that follows the player

`pace.ts` sets how fast the balls fly, on top of the levels: every hit makes the next balls 1 to 1.6 % faster, a miss 8 % slower, a second miss in a row 14 % slower, between 0.7 and 1.3 times the designed speed. A new player starts at 0.9. Below the designed speed balls also land closer to the player. A change starts with the next throw, never in the middle of a flight. Where a player ended is where their next round begins, a touch easier (kept with the body check, by name).

## Voice

Every line is in `lines.ts`, in English and Tamil. `announcer.ts` says one line at a time: a line about the next ball cuts praise short, and nothing waits in a queue. `guide.ts` picks the line during a round (which way to step, which move, combos, last life, last ten seconds), `usher.ts` between rounds and in a pause. During a rally the same move is not called again and again.

What speaks (`speaker.ts`):

1. a recording `art/voice/<en|ta>/<line>.(mp3|ogg|wav|m4a)`, if there is one (there are none yet);
2. the device's own voice: Android's text to speech in the app (a voice kept on the device first), the browser's elsewhere;
3. English, with a note on the title screen, when the device has no Tamil voice.

Many TVs have no Tamil voice, so recordings are the sure way: drop files named after the lines into the folder, nothing else to change.

## Controls

| Camera | Keyboard |
| --- | --- |
| Step left and right | ← → (tap to step, hold to run) |
| Both hands up | ↑ set |
| Forearms together | K bump |
| Swing a hand | F smash |
| Squat | ↓ dig |
| Raise a hand | Enter starts |

With a camera the character copies the player's whole body all the time (see below).

## The player model

`art/player.bin` is an original player sculpted in code by `node scripts/wall_volley_player.mjs` (rounded shapes melted together, turned into a mesh and thinned out; no other program or package needed). It has one part per joint of the game's rig (pelvis, torso, head, upper arms, forearms, thighs, shins, feet), about 26,000 triangles and 346 KB (16-bit positions, 8-bit normals and colours). Colours are in the points, so each part is one draw call; the eyes and the numbers are two more. `model.ts` reads it; `player.ts` hangs the parts on its joints. The shorts (the pelvis part) and the shirt (the torso part) are cloth: `cloth.ts` bends them over the hips and the waist every frame, so nothing opens or sticks out when he leans, squats or lifts a knee. All other parts are stiff. If the file cannot be loaded, the player is built from simple shapes instead. The four move pictures (`art/pose-*.webp`) and the menu picture (`cover.jpg`) show the same player, drawn from the game's own scene.

## Copying the player

With a camera the character does what the player does, all the time: arms, legs, lean, turned hips and shoulders, squat, jump and head. The pose model's 3D points become `BodyState.skeleton` (`packages/motion-core/src/body/skeleton.ts`: the player's own right, up and forward, smoothed, with the camera's angle taken out while the player stands upright), and `copyBody` in `player.ts` points every limb the same way. The lowest foot stands on the floor. Shots are still judged by `poses.ts`, so copying changes nothing about what counts as a hit.

What it cannot do: one camera only estimates depth, so an arm straight at the camera is less exact than one to the side; there are no fingers; legs are copied only while the camera sees them (otherwise the knees bend with the player's height); it follows with the delay of the camera link. A phone paired through the browser sends 3D points for the arms only; the app sends the whole body.

## How a hit meets the ball

A move counts from a little before the ball arrives to a little after, as before. The ball itself never turns round in the air: a move shown early waits until the ball is at the hands, a late one brings the hands to the ball in 0.08 s, and over the last part of its flight the ball bends towards the character's real hands (`Rally.hands`). A ball nobody plays slows down in front of the player and drops. Before a serve the ball pops out of the wall instead of hanging there.

## Look and feel

- Player with the keyboard: shot timelines with wind-up, contact and follow-through (a set springs up and reaches high, a smash winds back, strikes and follows through while the other arm points at the ball, a dig rises out of the squat). Without a camera the player also loads for the coming ball (knees bend, hands ready). A smash turns the shoulders back and through; standing still the body breathes and shifts its weight; a ring or ten in a row brings a little jump for joy. Side shuffles lift the feet in turn, the head follows the ball, a miss slumps the shoulders. With a camera the arms copy the player all the time.
- Player size: drawn 1.45 times larger than life (`playerScale`), about 35 % taller on the screen than in the first version, with the whole body in view.
- Ball: spins around the axis across its flight (faster on a smash), squashes on contact, lights itself and is drawn a little larger near the wall. A halo shines through the player when the ball is behind them and turns gold when it is time to play it. A ribbon trail (`trail.ts`, one draw call, all tiers) is blue, gold after a perfect hit, orange with sparks after a smash.
- Hits: wall flash and sparks, the grid cell that was hit lights up, rings burst with a starburst; gold rings play a short slow motion (not with reduced motion) and the camera pushes in a little. The crowd on both stands jumps and raises its arms; a cheer plays on rings and every 10 in a row.
- Power smash: a deep boom at the hands and at the wall, a short tremble of the view that dies away, a ring of pressure over the floor, orange light, sparks and a second ring where the ball lands, one soft pulse of the screen's edge (once a second at most). With reduced motion the tremble and the pulse are off. The ball's sound rises a little with every hit of a rally.
- Light: the ball lights the floor under it and the wall where it lands; the light strips brighten slowly with the crowd. Targets, flashes and sparks are drawn as soft light, not as solid shapes.
- Full detail adds a live mirror in the varnish for what moves (ball, targets, player), only while the device has power to spare (`stage.hasSparePower()`). Everything else looks the same on every setting.

## The hall

Maple floor with a painted court, padded and felt walls with wooden slats, steel roof, stands with benches and a rail, cloth banners and a rebound wall of 24 matt panels in a steel frame with thin light in the seams. It is modelled in code and lit once by Blender's Cycles (`scripts/wall_volley/hall.py`), so the TV shows finished light: no lamps, no shadows and no reflections to work out while playing.

| File in `art/hall/` | What it holds |
| --- | --- |
| `hall.bin` | One mesh for everything that stands (7,600 triangles, light in the corner colours), the sign and the light strips |
| `walls.webp` | Rebound wall, back and side walls, roof, banners, sign and boards, each photographed straight ahead with its light |
| `wood.webp`, `paint.webp` | Colour of the maple strips and of the court paint; they repeat every 2.5 m |
| `light.webp` | Light and shade on the floor; multiplies the colour |
| `shine.webp` | What the varnish mirrors, seen from the camera's usual place (0, 3.3, -7); added on top |

`hall.ts` draws it with six drawing calls; `-small` pictures are for the low and TV settings. If the files cannot be loaded, a plain hall of flat colours takes their place. The floor and walls go darker for the dance (`dim`). To rebuild it (Python 3 with `numpy`, `Pillow` and `bpy==5.3.1`; about 15 minutes on four cores, a smaller number is a faster, noisier draft):

```bash
python scripts/wall_volley/hall.py 0.4
python scripts/wall_volley/hall_pack.py
```

## Files

- `rally.ts`: the rules, pure (ball flight, contact, scoring, targets, levels). Tested in `tests/unit/wallVolley.test.ts` with automatic players.
- `poses.ts`: set, bump and dig from the camera's joints (usual limits in `usualFit` and `POSE`, not tuned on real players; the body check replaces the first).
- `hall.ts`, `hallShapes.ts`: the hall (above). `stands.ts` says where the seats are.
- `arena.ts`, `player.ts`: the ball, targets, effects, lamps and camera, and the player. `tests/unit/wallVolleyScene.test.ts` builds the scene on Babylon's NullEngine and plays rounds through it on both detail levels (it checks that the code runs, not how it looks).
- `VolleyHUD.vue`, `hud.ts`: title, gameplay HUD and results, in the approved design's colours and fonts.
- Sounds: `node scripts/wall_volley_sounds.mjs`.
- Music: original. `node scripts/wall_volley_music.mjs` makes the instruments (`art/band/`, 118 KB in all), `songs.ts` says what they play, and the kit's band (`packages/game-kit/src/game/band.ts`) plays it in time.

## Not built yet

The other six modes (Practice Arena, Target Smash, Time Attack, Brick Breaker, Double Trouble, Family Challenge) and arena and character selection.
