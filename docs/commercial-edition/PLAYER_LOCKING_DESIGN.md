# Player locking: who the camera follows

Requirement R6, "Universal intelligent player locking". One player plays; others may stand, walk and wave in the picture. The rule everywhere: **if it is not sure who the player is, pause instead of guessing.**

Everything here was worked out and tested on a computer with made-up bodies. Nothing was tried with real people, a real camera, a phone or a TV yet (see the last section).

## The parts

| Part | Where |
| --- | --- |
| How two bodies are compared (path, size, colour); the same limits for one and for several players | `packages/motion-core/src/body/personMatch.ts` |
| Who the player is: `PlayerIdentity`, and what it learns | `body/playerIdentity.ts` |
| The choice in every reading | `body/playerLock.ts` (`PlayerLock`) |
| Shirt colour; the same sums in the Android app | `body/appearance.ts`, `TorsoAppearance.java`, checked against `android/app/src/test/resources/torso-colours.txt` |
| The player kept between games | `packages/game-kit/src/player/store.ts` |
| Words on the screen, English and Tamil | `packages/game-kit/src/player/words.ts` (the Tamil is **not reviewed** yet) |
| When the round stands still, the two buttons | `packages/game-kit/src/pages/GamePage.vue` |
| Several players at once, not used by a game yet | `body/multiPlayerLock.ts` |

## What is known about a player

`PlayerIdentity` holds a made-up id for this session (`p1`, `p2`…), the average shirt colour (13 numbers from 64 pixels), the torso's size in the picture, three proportions (shoulders, hips and legs against the torso) and the usual spot. No face is looked at, no picture is kept, nothing is stored, logged or sent. It lives in the memory of the open page and ends with

- "Change player" (`resetPlayer('change_player')`), "Next visitor", or the end of a studio session (`resetPlayer('session_end')`),
- three minutes in which no game saw anybody, or the page being closed.

The next game's lock takes it over when it uses the same kind of camera. It follows the same person at once if their shirt is in view; otherwise whoever is there becomes a new player after half a second. Games hear of a new player through `game.onPlayerChange(({ id, previous }) => …)`, never of the same one coming back.

## During a round

Locked from the countdown until the round ends, in every game.

| What happens | What the lock does |
| --- | --- |
| Player seen | `certainty: 'sure'` |
| A reading is missed, nobody near | Still `sure` for 250 ms, or two readings of a slow camera. The next reading counts at once, its moves too |
| Somebody stands where the player was, or the two cannot be told apart | `unsure`. The round stands still after 150 ms. Then two readings are needed, or 150 ms without a known shirt colour. When both people are seen again, clearly on their own paths, one is enough |
| Not seen for longer | `unsure`, after a second `lost`. The round stands still at once, and shows as paused after about a second. Score, time and the scene stay |
| Player back | By itself only when size **and** place fit, **and** the shirt when its colour is known. Place: within 1.5 torso lengths of where they were last, or at their spot. In their own shirt within 5 s up to 3 torso lengths. A reading without a colour is not a match, it waits for one with a colour |
| Player back somewhere else | They hold a hand up for 0.6 s. Not accepted: another shirt, or the person who was seen beside the player a moment ago |
| Another shirt on a body that never left the picture, nobody else about | Taken for a change of light. After 5 readings and 0.7 s of it, it is somebody else |
| Camera or phone starts again in the middle of a round | The new lock knows the player and waits for them |

**"Find me again"** (on the pause message and in the menu) keeps the round. Somebody who looks like the player is followed at once, wherever they stand; anybody else is asked to raise a hand. That is also the way for a player who took a jacket off. **"Change player"** (menu) ends the round, so in a running round it asks once. "Start again" keeps the player and measures them anew.

Shirt colours are compared softly: three shares (both coloured, both grey, one of each) that add up to 1, hue bins that overlap and go round. Distance up to 0.34 is the same shirt, from 0.50 another one. A hue shift of 8 degrees is at most 0.16 (it was 0.63 at some hues), a pale blue that loses a third of its saturation 0.16 (it was 1.00).

## Measured, simulated

Made-up people in a made-up room, 2 to 3 m from the camera, with the model's small errors, flickering light and a body in front hiding the one behind (`packages/motion-core/test/fixtures/people.ts`). 20 runs each; the free walks are 12 different ones, 4 runs each. "Wrong" is a reading in which the other person was passed on as the player. "Stood still" is the longest wait in any run.

| Scene | Shirts | Wrong at 7 / 15 / 30 readings a second | Stood still, longest |
| --- | --- | --- | --- |
| Parent walks behind a child | different, same or no colours | 0 / 0 / 0 | never |
| Parent walks in front of a child | different, same or no colours | 0 / 0 / 0 | 0.71 s |
| Two children cross | different, same or no colours | 0 / 0 / 0 | 0.57 s |
| Two people wander about freely, 12 s | different | 0 / 0 / 0 | 2.7 s |
| Two people of one size wander about freely | the same | 7.0 % / 0.9 % / 0 | 2.7 s |
| Two people of one size wander about freely | no colours | 7.8 % / 0.6 % / 0 | 3.3 s |
| Player leaves and walks back to the spot | any | 0 / 0 / 0 | followed again on the way in; at 7 readings a second up to 0.5 s after reaching the spot |
| Stranger on the spot, other shirt, also waving | different | 0 / 0 / 0 | until the player is back |

## Limits

- **Same size, same shirt, same spot:** a stranger who takes the place of a player who walked out is taken for the player after the pause. Nothing a body shows tells them apart. School uniforms and team shirts are such a case.
- **Two alike people who walk round each other fast, on a slow phone:** see the 7 % above. 15 readings a second or more, or different shirts, avoid it.
- **No colours** (an old phone app, or a phone page opened from a link without `torso=1`): only size, place and path are left.
- Only two bodies are looked for. With three or more people the player may not be among them; then the round waits. Looking for three costs model time on every route and needs a new phone message, so it was left out.
- A player in another shirt than before is somebody else until "Find me again". Strongly coloured party light can do the same.
- Between rounds somebody of the same size on the same spot keeps the last player's id when no colour tells them apart. "Change player" is the sure way.
- On Android the shirt of somebody alone is read ten times a second, not in every reading.

## Needs a real room

With `DIAG_LOG` on, at 2 to 3 m, with the phone and the webcam, in daylight and in the evening:

1. A parent walks behind and in front of the playing child, and stops there. Does the round wait, and go on by itself?
2. Two children of one size cross, in different shirts and in the same ones.
3. The player walks out and back, to the spot and beside it. Is the hand understood?
4. Light switched on and off, a window behind the player: does the shirt stay the same one?
5. A fast jump and a squat in Skybound: no stutter from missed readings?
6. Side-on play in the cricket game and turning round in Dance Twin: no pause without a reason?
7. The next game after the first: does it know the player? And after "Change player"?
8. Both buttons with the TV remote; the size of the words from 3 m; the Tamil read by a Tamil reader.
