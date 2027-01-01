# Dance Twin

The guest dances and a cartoon twin on the TV copies them like a mirror, turns, raised knees and jumps included. It copies as soon as somebody is seen, also before a round. Folder: `apps/web/src/games/dance-twin/`. Open `/play/dance-twin` (add `?source=keyboard` to try it without a camera: the twin dances by itself, arrows, F and K pick steps).

## A round

- Title: the twin dances its own steps until somebody stands in front of the camera. Raise a hand, 3-2-1, and dance for 41 seconds (20 bars of the music).
- Dancing lights three arches on the stage, one star each. About 20 seconds of lively dancing light all three; standing still lights none. The livelier the dance, the more instruments play.
- **Or a dance to join in with** (`routines.ts`): three short ones, picked beside the start button. The twin shows every move and counts it; a move counts when both arms come close to it for a moment, on either side. The arches light with the moves that were joined.
- A guest who leaves pauses the round; the twin waves them back, and it goes on by itself.
- Results stay until 12 seconds after the guest has gone, then the title comes back.
- Outfit (9), hair (3), hair colour (7) and skin (5) are picked with the remote before or after a round. Only this choice of colours is stored, on the device; nothing about the guest is.

## The studio

**Studio** on the title opens free dancing without stars or an end, and makes a clip. The kit's part is `packages/game-kit/src/studio/` (`game.studio`), the game's `studio.ts` and `StudioPanel.vue`.

1. Dress the twin, and pick the music: our song, or an own song or video from the device (its sound only; up to 80 MB and 12 minutes). **Listen** plays it. The beat of an own song is looked for, so the twin's own steps fit; without a clear beat they go at a usual pace.
2. 15, 30 or 60 seconds, and **Only the twin** or **Me and the twin** (the camera's picture behind the twin).
3. **The question.** Before every recording the screen says what will be in the clip. With the camera it asks that everybody in the picture agrees, and a parent for every child. "Not yet" has the focus, so a stray OK records nothing.
4. A countdown (longer with the camera, to step back), then the recording with a red dot, and **Stop**.
5. Look at it again, **Save**, or **Delete and try again**. In the app it goes to Movies/MotionPlay in the gallery, in a browser to the downloads.

- The clip is drawn from the game's picture, the music and the MotionPlay name onto a canvas of its own. MP4 where the device can write it, else WebM; without either the studio is for dancing only and says so.
- Following the dancer comes first: 720 lines, 540 or 360, and fewer pictures a second, depending on how fast the game draws and how many readings arrive. In the app the camera's pictures come smaller and less often when readings are slow.
- Nothing is sent anywhere. The clip lives in memory until it is saved; deleting it, a new one or leaving frees it. An own song is not kept either.
- A TV whose camera is a phone gets only body points, never a picture, so there the clip has only the twin. To be in it yourself, open the studio on the phone or tablet that films you.
- Exhibition mode has no studio.

Checked in a browser on a computer: both kinds of clip, sound, length, saving and deleting (`tests/e2e/studio.spec.ts`). **Not checked: any real Android device.** Whether its WebView records, how fast, and whether the song stays in step has to be seen there.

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
