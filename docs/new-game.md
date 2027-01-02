# Make a new game

A game is one folder. The kit (`@mp/game-kit`) already does the menu, the camera and phone pairing, "raise a hand to start", 3-2-1, pause, time, score, play again and test recording.

## Steps

1. Make a folder for it. The folder name becomes the address: small letters, numbers and dashes. There are five games to look at; Dance Twin (`apps/web/src/games/dance-twin`) uses most of the kit. The small starter game, Star Catcher, was removed on 2026-12-23 and can be copied back from git history:

   ```bash
   git checkout f0366e5 -- apps/web/src/games/star-catcher
   git mv apps/web/src/games/star-catcher apps/web/src/games/my-game
   ```

2. Change the title and the one-line description in `info.ts`, and replace the menu pictures: `cover.webp` (1920 x 1080, hero on the right, calm on the left) and `cover-small.webp` (640 x 360). `featured: true` opens the menu with this game. Without pictures the menu shows colours. `shelves` names every shelf of the menu it stands on (`quick`, `sports`, `adventure`, `learning`, `dance`, `creativity`, `relaxation`, `family`); `category` is the older, coarser word and picks one shelf when `shelves` is left out. The menu loads this file of every game, so it imports `defineInfo` from `@mp/game-kit/info` and nothing that brings the 3D engine; code it needs later comes with `import()`.
3. Write the game in `game.ts` (and its rules in `rules.ts`, so they are easy to test).
4. Run `npm run dev` and open <http://localhost:5180>. The game is in the menu; there is no list to edit.
5. Before playing on the real server: `npm run build`.

To remove a game, delete its folder. Its id also stands in `website/contracts/games.json` (and in the server's table `games`); `tests/unit/gameCatalogue.test.ts` holds the two together. A game that keeps records on the device may get an adapter in `packages/game-kit/src/account/progress/adapters.ts`, so that each player of an account has their own.

## The smallest game

```ts
import { createBodyFigure, createRoom, defineGame } from '@mp/game-kit';

export default defineGame({
  roundSeconds: 60,
  setup(game) {
    createRoom(game.stage);
    createBodyFigure(game); // the player as a glowing figure
    game.onMove((move) => {
      if (move.type === 'punch') game.addScore(10);
    });
  },
});
```

## What `game` gives you

| Name | Use |
| --- | --- |
| `scene`, `stage` | Babylon.js scene, 16 x 9 units, origin in the middle, +y up. `stage.glow`, `stage.useGlow(false)` (no glow in this game), `stage.addShadowCaster(mesh)`, `stage.isLowDetail()` (true on the low and TV tiers: leave out optional extras such as spray, light shafts or extra particles). |
| `onRoundStart(fn)` | A new round begins: put everything back to the start. |
| `onFrame(fn)` | Every frame while playing: `(dtMs, player)`. Stops by itself while paused. |
| `onMove(fn)` | Every move while playing. |
| `onRoundEnd(fn)` | The round is over. |
| `onPlayerChange(fn)` | The camera follows somebody new (`{ id, previous }`): never during a round, and not when the same player comes back. |
| `style` | How this player wants to play: `level`, `noJump`, `noSquat`, `seated`, `slower`, `biggerTargets`, `longerWindows`, `hand`, `calmEffects`. Turn the words into your own numbers, and name the levels you have in `info.ts` (`levels`). Never put scores of two levels on one list. |
| `report({ mode, level, ended, score, stats })` | Once, when a round is over: what it came to, in numbers, nothing about who played. `ended` is `done`, `failed`, `left` or `practice`. |
| `calledAlso` in `info.ts` | What people call the game when they ask Moti for it, in English and Tamil, without the title itself: `['cricket', 'கிரிக்கெட்']`. |
| `onAnyFrame`, `onAnyMove` | Also between rounds. Effects only. |
| `phase` | `ready`, `countdown`, `playing`, `paused` or `finished`. |
| `addScore(n)`, `score` | Score, shown by the kit. Back to 0 at every new round. |
| `finish()` | End the round now (for example no lives left). Without `roundSeconds` this is the only end. |
| `random()` | Use instead of `Math.random`. |
| `showMessage(text, ms)` | Big words over the game, for example "JUMP!". |
| `playSound(name, { volume, rate, pan })` | `good`, `smash`, `hit`, `warn`, `win`, or your own. The kit plays `tick` and `go` for 3-2-1. |
| `loadSounds({ jump: url })` | Adds your own sounds (`.ogg`, imported with `?url`). |
| `band.play(song)`, `band.energy`, `band.beat` | Music from single notes of loaded sounds: parts join as `energy` grows, and `beat` tells where the music is. `play(null)` stops it. |
| `setMusic(url)` | Looping music; the kit makes it quieter between rounds. The player can switch all sound off (button or M). |
| `setLevel(level)` | For a game with levels: `easy`, `normal` or `hard`, said in `onRoundStart`. Nobody sees it; it goes into the family's list of rounds. |
| `setPanel(rows, key)` | Small table at the top right, for example lives. |
| `studio` | Free dancing with an own song, and recording a clip (`docs/dance-twin.md`). Ask everybody in the picture first, every time. |
| `muted` | The player has switched the sound off: stay silent when the game speaks by itself. |

For a view with depth call `stage.usePerspective()`: things fly towards the player from large z to z = 0. `createBodyFigure(game).root` moves and scales the figure.

### 3D models and the hero

- `const hero = await createHero(game)`: the player as an animated astronaut. Arms follow the player, moves come from `game.onAnyMove(hero.react)`. Place it with `hero.root.position`; also `hero.stumble()` and `hero.setPace(1)`. Make `setup` an `async` function.
- `const tree = await loadModel(game.scene, url)` with `import url from './assets/tree.glb?url'`: then `tree.createInstance('tree-1')` for as many copies as you like.
- `cardOnLeft: true` next to `roundSeconds` keeps the hero visible beside the start and result card.
- `crowd: true` in `info.ts`: made for a public place. Before a round a raised hand counts only from somebody about as near as the player, and whoever steps up clearly nearer to the camera for 0.7 s becomes the player. During a round nothing changes: the player stays the player.
- `batting: true` in `info.ts`: the player holds an imaginary bat, or a real one: `player.batting.bat` says whether the phone sees one and where it points. Two-handed swings arrive as `swing` moves, `player.batting` tells the hand they bat with and what the camera saw of their hands, and standing side-on does not count as leaving the picture. `game.setBattingSide('left')` fixes the hand. Example: Six Ball Challenge (`docs/cricket.md`).
- `dancing: true` in `info.ts`: the player dances and a character copies them. Turning side-on, coming nearer and never standing still do not count as leaving, and `player.skeleton` (the body in 3D) is there as soon as somebody is seen. Example: Dance Twin (`docs/dance-twin.md`).
- `handMenu: true` in `info.ts`: the game has screens of its own that are worked with a resting hand, and calm sessions instead of rounds. A raised hand starts nothing, the overlay asks for the start (`@start`), and there is no 3-2-1. `@leave` goes back to the menu. Example: Paint Your World (`docs/paint-your-world/TECHNICAL_ARCHITECTURE.md`).
- `ownPicture: true` in `info.ts`: the game draws its whole picture with GLSL programs of its own. It runs on WebGL2 everywhere, and the kit adds no bloom, glow or colour pass.
- `descriptionTa` in `info.ts`: the menu's line on a device whose language is Tamil.
- `autoResume: true` next to `roundSeconds`: a round that paused because the camera lost the player goes on by itself (after 3-2-1) once they are surely back; somewhere else than before, or when it may be another person, they raise a hand. The game says so on its own pause screen.
- Own screens with buttons: `useRemoteRows` moves the TV remote's focus over them (see "The TV remote" in `docs/architecture.md`). A key the game itself uses while a round runs must be taken with `preventDefault` in a capture listener: every arrow and OK that nobody takes goes to the game's menu. Speaking: `createMoti` with the game's lines (`docs/moti-voice.md`), never the device's voice directly.
- Only use models with a licence that allows commercial use (best: CC0), and add them to `THIRD_PARTY_NOTICES.md`.

- The menu button is at the bottom right in every game. What a game puts into that corner keeps `var(--menu-room)` free; the camera's small picture is at the top right while the player is looked for.
- Something about players is kept (names, photos, limits, scores)? Add `players.ts` with `forget()` and, for what must not stay, `tidy(now)`, and name it with its storage keys in `info.ts` (`players`). "Forget all players" and the nightly clean-up then reach it. Example: Wall Volley.
- The product's name comes from `BRAND`, the player's language from `language`; Moti's own from `voiceSettings.language`.
- Words a player reads are at least `var(--least)` large: 28 px on a TV of 1080 lines.
- Exhibition mode works by itself for every game: rounds end, the next visitor is asked in, and scores are counted. Hide what does not belong in a hall (settings, names, recording) with `exhibition.on`.

Meteor Dodge used all of these (removed 2026-12-23; it is in git history at f0366e5).

## Play without a camera

In a computer's browser every game also runs with the keyboard: choose "Use the keyboard", or open `/play/<id>?source=keyboard`. Enter starts, arrows dodge, jump and duck, F punches, K kicks, P pauses. The game code does not notice the difference. The app and a phone's browser never offer it (`keyboardOffered()`), and no text a player sees with a camera may name a key.

## Moves

| `move.type` | Details |
| --- | --- |
| `dodge` | `side`: `left` or `right` (the player's own, same as on the screen) |
| `jump`, `duck` | |
| `punch` | `hand`: `left` or `right`; `direction`: `forward`, `up`, `side` |
| `kick` | `leg`: `left` or `right` |
| `swing` | Only with `batting`. `side`: the hand they bat with; `atMs`: when the bat meets the ball; `power`: 0 to 1; `stroke`: what a real bat played, or null |

`player` has the same as continuous values: `dodging` (`left`, `right` or null while held), `airborne`, `ducking`, and `sideways`, `lean`, `rise`, `drop` in body lengths (1 = the player's shoulders to hips).

A player who stays to one side for 3 seconds gets a new middle there, so `dodging` and `sideways` go back to 0. Build games around moving and returning, not around standing at a place.

## Rules

- Import only `@mp/game-kit` and `@babylonjs/core/...`. Lint reports anything else from the kit.
- Keep moves big and simple, texts large (2-3 metres away), no strobing, no brands or known characters.
- Do not ask for a raised hand inside a game: it starts and continues rounds.
- Every screen must fit the window with no scrolling, on a phone upright (360x640) and on its side (640x360) as well as on a TV. Give a menu or results overlay its own full-window box with `v-fit-screen` (from `@mp/game-kit`): it shrinks the box with CSS `zoom` only when the content would spill out. Add the screen to `tests/e2e/fit.spec.ts`.
