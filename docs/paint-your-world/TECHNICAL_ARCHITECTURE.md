# Technical architecture

Paint Your World is one game folder, `apps/web/src/games/paint-your-world/`, found by the kit like
every other game. TypeScript, Vue 3 for the screens, Babylon.js for the engine, the kit's body
tracking (MediaPipe pose) for the hands. No new packages.

    core/         hands, following, sampling, symmetry, gestures, undo (pure, no DOM, tested alone)
    brushes/      fifteen brushes, one file each
    render/       the engine: pictures on the graphics chip, strokes, light, scenes, sheets
    living/ galaxy/ celebration/   what the modes add to the strokes
    audio/ moti/  notes and music; the companion
    export/ gallery/   pictures, films, what is kept on the device
    exhibition/   events, sessions that run by themselves
    ui/           screens and the toolbar
    game.ts       joins everything, once a frame
    state.ts      open screen, tools in hand, settings

## One frame

camera → body model (worker) → `HandsReader` → `HandGlide` → toolbar, or mode, or `StrokeSampler` →
strokes into their pictures → soft light → screen.

The body model runs at its own rate, usually 10 to 30 times a second; the canvas is drawn at the
screen's rate. The two never wait for each other.

## Drawing

The engine writes its own GLSL for WebGL2 and draws into half-float pictures (`render/press.ts`).
Strokes, mode objects and the scene are separate layers, so a brush can be erased without touching
the scene, and a saved picture is drawn again at its own size and not taken from the screen.
`ownPicture: true` in `info.ts` tells the kit to leave its own bloom and colour pass off, so colours
are the same on every device.

## Levels of detail

| Level | When                               | Canvas up to | Alive strokes (cost units) | Movements to undo | Sparks |
| ----- | ---------------------------------- | ------------ | -------------------------- | ----------------- | ------ |
| 0     | TV, slow phone, or "Fewer effects" | 1280 px      | 5                          | 14                | 260    |
| 1     | medium                             | 1600 px      | 26                         | 22                | 700    |
| 2     | strong                             | 1920 px      | 70                         | 30                | 1,600  |
| 3     | strong with power to spare         | 1920 px      | 160                        | 40                | 3,000  |

The kit measures the frame time and changes the level while playing. A finished stroke looks the same
on every level; what changes is how long it keeps moving.

## Adding a mode

A `ModeDefinition` in a folder of its own, joined to the list in `modes.ts`. `create()` returns a
`ModeRun`: `frame`, `hand` (true means the mode used the hand itself), `circle`, `erase`, `clear`,
`undo`, `canUndo`, `empty`, `dispose`. The mode asks for a picture behind or in front of the strokes
with `context.layer()`. It gets the same light as the strokes and is part of every saved picture.

## What was added to the kit

Small and optional, so other games are unchanged: `handMenu`, `ownPicture`, `descriptionTa` and the
shelf "relaxation" in `info.ts` (`docs/new-game.md`), a quieter band and pitched sounds for the
sound, and saving pictures next to clips (Android: Pictures/MotionPlay).

## What is kept, and where

| What                                        | Where                                    | How to remove                 |
| ------------------------------------------- | ---------------------------------------- | ----------------------------- |
| Settings                                    | `localStorage`, `paintworld.settings.v1` | clear the app's data          |
| Gallery: up to 100 pictures, 200 MB         | IndexedDB on the device                  | Gallery → Delete              |
| Event words, logo, background, song, counts | `localStorage` and IndexedDB             | Event → Remove all event data |

No camera picture, body data or name of a player is stored or sent. Files are named after the time.

## The test app

`.github/workflows/paint-your-world.yml` builds an app of its own (`motionplay-paint-your-world.apk`)
that installs beside MotionPlay and has a release page of its own. It runs only for its branch.
