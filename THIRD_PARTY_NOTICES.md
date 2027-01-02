# Third-party assets

## Ultimate Space Kit, by Quaternius

- Licence: CC0 1.0 (public domain): free for personal and commercial use, no credit required. <https://creativecommons.org/publicdomain/zero/1.0/>
- Source: <https://quaternius.com/packs/ultimatespacekit.html>, downloaded 2026-12-17 as glb from <https://opengameart.org/content/ultimate-space-kit-by-quaternius>. Both pages state CC0.
- File: `packages/game-kit/assets/hero-frog.glb`, renamed and mesh-quantized by `scripts/quantize-glb.mjs` (normals/UVs/weights packed to 8/16-bit; shape and animation unchanged). The same quantization was applied to the project's own .glb models (Skybound runners/props, cricket batter/team/umpire/gear).
- Approved by the owner on 2026-12-17.

## Music and sounds

All CC0 1.0, downloaded 2026-12-17 from OpenGameArt; each page or licence file states CC0.

| File                                    | Made from                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| `sounds/go.ogg`, `good.ogg`, `win.ogg`  | "Short jingles" by Kenney, <https://opengameart.org/content/85-short-music-jingles> |
| `sounds/hit.ogg`                        | "Sci-fi Sounds" by Kenney, <https://opengameart.org/content/sci-fi-sounds>          |
| `sounds/tick.ogg`, `go.ogg`, `warn.ogg` | "50 CC0 Sci-Fi SFX", <https://opengameart.org/content/50-cc0-sci-fi-sfx>            |
| `sounds/smash.ogg`                      | "100 CC0 SFX", <https://opengameart.org/content/100-cc0-sfx>                        |
| `sounds/hit.ogg`, `smash.ogg`           | "100 CC0 SFX #2", <https://opengameart.org/content/100-cc0-sfx-2>                   |

The sounds were cut, mixed and levelled for this project. Files are in `packages/game-kit/assets/sounds/`.

## Skybound · The Sun Vault

- Original MotionPlay assets include the procedural geometry and textures in trackArt.ts and valley.ts, and the keyboard game's music in pursuit.ogg (made by `scripts/skybound_music.mjs`, shipped as Ogg Vorbis). Both cover images are pictures of the game.
- The runners (`art/runner*.glb` and `runner*.webp`) are an invented man and an invented woman, blended and dressed by `scripts/skybound/person/` from MakeHuman's core assets: body, skins, clothes, shoes, hair. They were released under CC0 1.0 by Data Collection AB, Joel Palmius and Jonas Hauquier (<https://static.makehumancommunity.org/about/license.html>) and taken from the npm package `ara3d-data` 1.4.0 (CC0-1.0). The badge on her shirt was removed. The man's backpack, belt and pouches are our own, made in code (`person/kitbag.py`).
- The runner's run (`art/run.json`, `scripts/skybound/person/run-recording.json`) is one stride of a recording from the CMU Graphics Lab Motion Capture Database, taken from the npm package `ara3d` 0.34.0 (MIT). The database may be used in commercial products, but its data may not be resold directly. "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- The valley, its light, its textures and the sky (`art/land.bin` and the `.webp` files) and the blocks and coins (`art/props.glb`) are computed by this project's own scripts in `scripts/skybound/`. No photographs or downloaded models are used. The pickup, wind, impact, footstep and fanfare sounds are original synthesized audio from `scripts/skybound_sounds.mjs`.

## The MoveNWow logo

The owner's own design. The name in it is drawn from Inter Bold by The Inter Project Authors (<https://github.com/rsms/inter>), SIL Open Font License 1.1; the letters are shapes, so no font file is shipped.

## Menu font

Anek Tamil by Ek Type, the same three unchanged cuts and licence as in Six Ball Challenge (below), copied into `packages/game-kit/assets/fonts/` for the home screen, settings, exhibition mode and Moti's words. For Tamil headings `AnekTamil-Variable-tamil.woff2` is beside them, the same unchanged file as on the website (below).

## Party mode fonts

Both under the SIL Open Font License 1.1, downloaded 2026-12-23 from the Google Fonts repository (<https://github.com/google/fonts>), unchanged. Each licence file sits next to its font in `apps/web/src/games/skybound/art/fonts/`. Approved by the owner on 2026-12-23 ("Add a festive font").

| File                    | Font                                                                     | Licence file        |
| ----------------------- | ------------------------------------------------------------------------ | ------------------- |
| `LilitaOne-Regular.ttf` | Lilita One by Juan Montoreano, from `ofl/lilitaone`                      | `OFL-LilitaOne.txt` |
| `Baloo2.ttf`            | Baloo 2 (variable weight) by Ek Type, from `ofl/baloo2/Baloo2[wght].ttf` | `OFL-Baloo2.txt`    |

## Wall Volley

- Fonts: the same two unchanged OFL files as Skybound's party mode (above), copied with their licence files into `apps/web/src/games/wall-volley/art/fonts/`, as the approved Wall Volley design uses Lilita One and Baloo 2.
- The hall (`art/hall/`) is original: modelled, painted and lit by this project's own scripts (`scripts/wall_volley/hall*.py`, Blender as the tool). No photographs or downloaded models. The balls and targets are drawn by our scripts too (`scripts/wall_volley/balls.py`, `arena.ts`).
- The player (`art/person.bin`, `art/person*.webp`) and the spectators (`art/crowd*.webp`) are invented people, blended and dressed by `scripts/wall_volley/person/` and `scripts/wall_volley/crowd.py` from MakeHuman's core assets: body, skins, clothes, shoes, hair. They were released under CC0 1.0 by Data Collection AB, Joel Palmius and Jonas Hauquier (<https://static.makehumancommunity.org/about/license.html>) and taken from the npm package `ara3d-data` 1.4.0 (CC0-1.0). Badges on the clothes were removed. One outfit and three hairstyles in the crowd come from MakeHuman's community asset packs in the same package, also CC0 1.0: `wdg_mycenaean_tunic` by wdg, `toigo_blunt_bob` by Margaret Toigo, `rehmanpolanski_hair_bun_brown` by RehmanPolanski and `elvs_french_braid_variation` by Elvaerwyn.
- The menu covers and the four move pictures on the title screen are pictures of the game's own scene (2026-12-28). The older player (`art/player.bin`) is an original model sculpted in code (`scripts/wall_volley_player.mjs`); the cricket game still uses it, and the shape-built player in `player.ts` is the fallback. The ball, smash, wall and target sounds are original synthesized audio from `scripts/wall_volley_sounds.mjs`. The music is original too: written for this game (`songs.ts`) and played on instruments synthesized by `scripts/wall_volley_music.mjs`; no samples, recordings or existing tunes.

## Six Ball Challenge (cricket)

- Font: Anek Tamil by Ek Type (<https://github.com/EkType/Anek>), SIL Open Font License 1.1, no reserved font name; part of the look the owner asked for on 2026-12-26. Three cuts made from it (Bold with Latin letters, Bold with Tamil letters, Expanded ExtraBold with Latin letters) are in `apps/web/src/games/cricket/fonts/` with the licence, `OFL-AnekTamil.txt`.
- The batter, bowler, fielders and umpire (`art/batter.*`, `team.*`, `umpire.*` and their `-small.webp`) are invented people, blended and dressed by `scripts/cricket/people/` from MakeHuman's core assets: bodies, skins, clothes, shoes, hair. So are the spectators in the pictures of the stands (`scripts/cricket/stadium/people.py`). The assets were released under CC0 1.0 by Data Collection AB, Joel Palmius and Jonas Hauquier and taken from the npm package `ara3d-data` 1.4.0 (CC0-1.0), as for Skybound's runner. Helmet, pads, gloves, bat, ball, stumps and all kits are our own, made in code; the letters and numbers on them are Anek Tamil (above). No real team, player or sponsor is shown.
- The bowler's run-up (`art/run.json`) is the same stride from the CMU Graphics Lab Motion Capture Database as Skybound's (above, with its terms). "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." All strokes, the bowling action and the signals are our own.
- The stadium, the crowd and the grass (`art/stands.*`, `art/field.*`) are our own pictures, made in code and traced in Blender by `scripts/cricket/stadium/`; no photo or texture from elsewhere is in them.
- The boards carry only MotionPlay's own name. The sounds in `sounds/` are our own; some others, and the ball's trail, are Wall Volley's, above. The menu covers are pictures of the game's own scene (2026-12-28).

## Ring Rivals

- The robots, gloves, ring, lamps, sounds (`art/*.bin`, `art/*.webp`, `sounds/`) and the menu picture are our own, made in code by `scripts/ring_rivals/`. The robots are our own designs and copy no known character.
- The player is Wall Volley's (above) in another shirt. The spectators in the picture of the hall and the boxer on the menu picture are invented people, blended and dressed by `scripts/ring_rivals/crowd.py` from MakeHuman's core assets (body, skins, clothes, shoes, hair), CC0 1.0, npm package `ara3d-data` 1.4.0, as for Skybound's runner. Badges on clothes were left out.
- The words are set in Anek Tamil, the same files as Six Ball Challenge's (above).
- Whoosh, cheer, crowd, roar and groan are Wall Volley's and Six Ball Challenge's own sounds (above).

## Dance Twin

- Fonts: Lilita One and the Latin letters of Anek Tamil Bold, the same unchanged files as above, copied with their licence files into `apps/web/src/games/dance-twin/art/fonts/`.
- The twin (`art/twin.bin`, `art/face.png`, `art/knit.png`) is an original character sculpted and painted in code by `scripts/dance_twin.mjs`; the stage is built in code (`stage.ts`). The music is original too: written for this game (`song.ts`) and played on instruments synthesized by `scripts/dance_twin_music.mjs`; no samples, recordings or existing tunes. The menu covers are pictures of the game's own scene.

## Brain Jump

- Fonts: Lilita One and two cuts of Anek Tamil Bold (Latin and Tamil letters), the same unchanged files as above, copied with their licence files into `apps/web/src/games/brain-jump/art/fonts/`.
- Moti is Dance Twin's own character in other colours, and two of Dance Twin's synthesized instruments play the chimes (above). The school yard is built in code (`stage.ts`), the slates and kolams are painted in code (`paint.ts`), and the small pictures are drawn by us (`ThingPicture.vue`, `drawings.ts`). The menu covers are pictures of the game's own scene. There are no voice recordings yet.

## Website

- Fonts, unchanged Google Fonts web cuts downloaded 2026-12-28, all under the SIL Open Font License 1.1: Space Grotesk by Florian Karsten (Latin), Inter by Rasmus Andersson (Latin) and Anek Tamil by Ek Type (Tamil). Files and licences are in `website/src/assets/fonts/`. Space Grotesk and Inter are the fonts of the owner's website plan.
- The films in `website/media/` are recorded from the games themselves by `website/tools/media/`. The logo mark, rooms, furniture and screens in the pictures are our own, made in code, with Blender as the tool. No photographs are used.
- The people in the pictures of rooms are invented, made by `website/tools/media/` from MakeHuman's core assets (body, skins, clothes, shoes, hair), CC0 1.0, npm package `ara3d-data` 1.4.0, as for Skybound's runner. Badges on clothes were left out.
- The light around those rooms comes from Poly Haven pictures, CC0 1.0, npm package `@pmndrs/assets` 1.7.0.
- The body tracker is the same MediaPipe build and model that the games use.

## Paint Your World

- Fonts: Space Grotesk (Florian Karsten), Inter (Rasmus Andersson) and Anek Tamil (Ek Type), all under the SIL Open Font License 1.1, cut to the letters needed (Latin, and Tamil for Anek Tamil). Each licence file sits next to its font in `apps/web/src/games/paint-your-world/art/fonts/`.
- Everything else is original: the brush pictures (`scripts/paint_world/atlas.py`), the sounds and music (`scripts/paint_world/sounds.py`), the scenes, places and occasions (GLSL in the game's own code), the covers and small pictures (drawn by the game). No photographs, stock pictures, samples or downloaded models. See `docs/paint-your-world/ASSET_GUIDE.md`.
