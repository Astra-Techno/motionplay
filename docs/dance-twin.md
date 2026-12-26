# Dance Twin

The guest dances and a cartoon twin on the TV copies them like a mirror, turns, raised knees and jumps included. It copies as soon as somebody is seen, also before a round. Folder: `apps/web/src/games/dance-twin/`. Open `/play/dance-twin` (add `?source=keyboard` to try it without a camera: the twin dances by itself, arrows, F and K pick steps).

## A round

- Title: the twin dances its own steps until somebody stands in front of the camera. Raise a hand, 3-2-1, and dance for 41 seconds (20 bars of the music).
- Dancing lights three arches on the stage, one star each. About 20 seconds of lively dancing light all three; standing still lights none. The livelier the dance, the more instruments play.
- A guest who leaves pauses the round; the twin waves them back, and it goes on by itself.
- Results stay until 12 seconds after the guest has gone, then the title comes back.
- Outfit (9), hair (3), hair colour (7) and skin (5) are picked with the remote before or after a round. Only this choice of colours is stored, on the device; nothing about the guest is.

## What is copied, and what plays by itself

The phone sends the body's joints, no picture. Fingers and faces are not among them: hands stay softly open, and blinks, smiles and happy shut eyes play by themselves (`twin/face.ts`).

- `twin/puppet.ts` turns joints into bone turns. Limbs point where the guest's do; because the twin has a big head and short arms, its hands are kept out of its head and body, and its feet stay on the floor and a shoe apart.
- `twin/follow.ts`: with few readings a second the twin glides from one to the next, one reading behind; with 22 or more nothing is delayed.
- `guest.ts`: the mirror, jumps (only what rises quickly counts, so coming nearer is no jump) and the arches.
- `dancer.ts`: the guest's dance or the twin's own, and the glide between them.
- `dancing: true` in `info.ts` keeps the tracking on a dancer who turns side-on, comes nearer or never stands still (`docs/new-game.md`).

## The twin apart from its stage

`createTwin(scene, model, pictures)` in `twin/` knows no stage, light, game or camera, so the same twin can later stand somewhere else. `stage.ts` is only the place around it.

The twin is an original character, sculpted in code: `node scripts/dance_twin.mjs` writes `art/twin.bin`, `art/face.png` and `art/knit.png` (about 20 seconds). The music (`song.ts`) was written for this game and plays on instruments made by `node scripts/dance_twin_music.mjs`.

## Cost

About 50 drawing calls and 90,000 triangles at the TV setting (the twin alone: 17 and 55,000), less than Six Ball Challenge. No shadow maps, one small texture for the face and one for the knitting. Lights swell with the music and never flash; with "reduce motion" they stand still.

## Not checked yet

A real phone and TV: frame rate, how close the copy feels at the phone's own rate, and how the music sounds.
