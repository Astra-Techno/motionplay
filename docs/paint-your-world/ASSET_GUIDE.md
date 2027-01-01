# Assets

Everything seen and heard is made by this project. No photographs, no stock, no downloaded models or
sounds. The only outside files are three open fonts.

| What                                                              | Where                                              | Made by                                                                         |
| ----------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------- |
| 64 brush pictures (petals, wings, crystals, flames, lanterns ...) | `art/atlas.webp`, `art/atlas-small.webp`           | `scripts/paint_world/atlas.py`                                                  |
| Scenes, places, skies, stages                                     | drawn by GLSL while the game runs                  | `render/backgrounds.ts`, `living/places.ts`, `galaxy/places.ts`, `celebration/` |
| Small pictures in the menus                                       | `art/places`, `living/pictures`, `galaxy/pictures` | screenshots of the game itself                                                  |
| Cover                                                             | `cover.jpg`, `cover-small.jpg`                     | the game's own engine                                                           |
| 50 sounds, music parts                                            | `audio/files/*.ogg`                                | `scripts/paint_world/sounds.py`                                                 |
| Films                                                             | not in the app                                     | `scripts/paint_world/film.mjs`: the real game with a simulated player           |
| Fonts: Space Grotesk, Inter, Anek Tamil                           | `art/fonts`                                        | SIL Open Font License 1.1, licence files next to them                           |

## The atlas

8 × 8 cells of 256 px, row 0 at the top. It holds data, not colours: red is shade, green chooses
between three tints, blue is coverage. So one flower can have any colour, and it reacts to the light
of the scene. The small atlas (128 px cells) is for TVs and slow phones.

    python3 scripts/paint_world/atlas.py --only 8,20-23 --sheet out.png   # look at some cells
    python3 scripts/paint_world/atlas.py                                  # write both files

## Moti's voice

Moti's lines are in `moti/lines.ts`, English and Tamil. Recordings go to
`art/voice/<en|ta>/<line>.(mp3|ogg|wav|m4a)`; adding a file is enough. Until then the words are shown,
and spoken by the device where it has a voice for the language.

## Rules

- No third-party brands, characters or likenesses. A venue's own logo is loaded on the venue's
  device and never goes into the repository.
- Films and pictures of the game made with a simulated player are labelled so.
