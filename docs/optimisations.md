# Optimisations: all twelve, all games

> **Update, 1 January 2027:** occlusion queries are gone from every game. On WebGPU's low tiers
> they stopped the picture for good (Babylon draws their boxes with a module the app never loads),
> and on WebGL they did nothing, so every "Occlusion" line below describes what was tried.

> **Update, 2 January 2027:** the menu no longer loads the 3D engine, the model loader brings only
> the glTF extension our models use, and there is a tier above High. What is done, what is missing
> and the measured costs of every game: `commercial-edition/PERFORMANCE_REPORT.md`.

Owner request 2026-12-31: "Do everything now, all 12 in all games" — frustum
culling, occlusion culling, draw call batching, level of detail, billboard
impostors, light baking, object pooling, mesh quantization, trim sheets, tree
shaking, audio synthesis, procedural generation. The rule for this work: the
high tier keeps the look it had; the aggressive cuts land on low/lite (the TV
tiers). A hero who copies the player (runner, volley player, batter, twin,
Moti) is never impostored, LOD-dropped or degraded.

## Shared (game-kit, runs in every game)

`packages/game-kit/src/stage/optimise.ts`, exported from `@mp/game-kit`:

- `optimiseScene(scene, tier)` — the stage sweep (`createStage.ts`, re-run
  every 180 frames because games build meshes after the stage). Frustum
  culling: optimistic inclusion on high/medium, bounding-sphere-only on
  low/lite. Occlusion culling: Babylon occlusion queries only on low/lite,
  only for large (≥2.5 units) static frozen meshes, optimistic algorithm,
  conservative, 3 retries — a wrong answer costs a frame or two, never a
  missing wall. Meshes a game marked `alwaysSelectAsActiveMesh` (skinned
  heroes whose rest-pose bounds lie) are left alone.
- `Pool<T>` — bounded object pool with reset-on-release.
- `addDistanceLOD(mesh, low, distance)` + `lodTierScale(tier)` (1 / 0.85 /
  0.7 / 0.5) — formal Babylon LOD levels, distances scaled by tier.
- `makeBillboard(mesh)`, `freezeStatic(meshes)` (frozen world matrix, no
  bounding-info sync, unpickable — the light-baking companion: still things
  with baked light cost nothing per frame).
- `trimRect` / `applyTrimSheet` — atlas cell UVs with a bleeding inset.
- `quantizeUnit` / `quantizePositions` — 16-bit quantization helpers.
- `scatter(seed, count, w, d)` — deterministic seeded placement.

Audio synthesis (`packages/game-kit/src/game/synth.ts`): tick, go, good, warn
and hit are synthesised sample-by-sample (deterministic, tested); the five
`.ogg` files are gone. Smash, win, voice, music, crowd and band instruments
stay sampled.

Mesh quantization (`scripts/quantize-glb.mjs`, own code, no dependency):
every shipped `.glb` now uses `KHR_mesh_quantization` — normals/tangents
Int8, UVs Uint16, colours/weights Uint8, joints Uint8. Positions stay
Float32 on purpose: dequantizing them needs node transforms that would fight
the skeletons. About 1.7 MB saved across eight models; shape and animation
are meant to be unchanged. Re-run the script after re-exporting a model; it
is idempotent.

Tree shaking: `/arena` is a development page and no longer ships in the
production build (its JS chunk and 2.1 MB HDR go with it). `/playground`
stays: production pairing uses it. Babylon is imported deep everywhere;
`sideEffects` was deliberately not set false — scene-component side-effect
imports must keep working.

All game `.wav` files became Ogg Vorbis (ffmpeg, durations verified) or
synthesised sounds. Sound-making scripts in `scripts/` still write `.wav`;
convert with ffmpeg before shipping a regenerated sound.

## Per game

Legend: **was** = already there, verified; **now** = implemented in this
pass; **≈** = honest equivalent, reason given.

### Skybound

1. Frustum — was (valley/obstacle/mist visibility windows) + now mist range
   tier-gated; sky backdrop always-active on purpose.
2. Occlusion — ≈ sweep queries for large frozen meshes on low/lite; the
   moving, recycled valley uses distance windows instead (queries would lag).
3. Batching — was: merged `Batch` props, instanced tiles/obstacles/coins.
4. LOD — was valley/boardwalk near-far + far trees and falls that drop out
   where the fog ends, the same on every tier (coins, lamps and shade sheets
   dropped out sooner on weak tiers for a while, in plain sight).
   Obstacles and jump/duck arrows never LOD out: they are gameplay cues.
5. Impostors — ≈ sky plane, lamp halo quads, shade sheets, mist particles.
   Combined lamp halos are not billboarded: rotating around the tile origin
   would swing them off the posts, and splitting adds draws on weak tiers.
6. Light baking — was (vertex-colour valley, boardwalk lightmap, unlit
   materials) + now `freezeStatic` on never-moving sources.
7. Pooling — was obstacle/coin/tile pools + now firework spark pool,
   in-place gap list and mist gradients (no per-frame allocation there).
8. Quantization — was `land.bin` Int16/Uint8 + now quantized GLBs.
9. Trim sheets — was: `props.webp` region atlas, eight-board `wood.webp`.
10. Tree shaking — was deep imports + now party screens lazy-loaded.
11. Audio synthesis — now coin synthesised (B5→E6, same length/level);
    foot/thud stay sampled (a synth would not match), now Ogg.
12. Procedural — was seeded course/valley + now sun shafts from `scatter()`.

### Wall Volley

1. Frustum — sweep + now crowd no longer always-active (one merged mesh; its
   sphere spans both stands so it rarely culls — the win is no bounds sync).
2. Occlusion — sweep on low/lite; hall meshes stop bounds sync; plain hall
   frozen. Visibility sets were already there.
3. Batching — was: crowd one draw, hall one mesh per part, instanced
   sparks/streaks, pooled rings. Now panel glows frozen.
4. LOD — now wall panels drop on low/lite (`addDistanceLOD`), crowd bounce
   half-rate on lite, ball/trail tessellation tier-gated. Hero untouched.
5. Impostors — was crowd cards (16 people × 3 moods, one atlas); now halo
   uses `makeBillboard`.
6. Light baking — was hall lightmaps + vertex colours; freezing extended.
7. Pooling — was spark/streak/ring pools; now trail points use kit `Pool`
   (was an allocation per frame), shirt repaint reuses its buffer.
8. Quantization — was: `person.bin`/`hall.bin`/`player.bin` Int16/Int8/Uint8.
9. Trim sheets — was crowd/hall/person atlases. Ball textures deliberately
   not atlased (a full atlas would download more); party balls now lazy.
10. Tree shaking — deep imports verified; party-ball textures lazy. Dance
    code not split: an async start race for a small pure module.
11. Audio synthesis — now pok/pop/thunk synthesised; cheer/band sampled Ogg.
12. Procedural — was seeded crowd/songs; now confetti from `scatter()`.

### Six Ball Challenge (cricket)

1. Frustum — now rigid gear (bat, stumps, ball) culls normally; skinned men,
   shadow flats and the camera-wrapping backdrop stay always-active, with
   the reasons written in code.
2. Occlusion — sweep (big-screen frame/face qualify via `freezeStatic`) +
   existing visibility sets. No queries on the backdrop: they would only cost.
3. Batching — was one mesh/material per backdrop picture, merged screen
   frame, one mesh per firework burst. Fielders cannot instance: five
   distinct skeletons. Net −2 draws on low/lite (hair LOD).
4. LOD — now bowler/umpire cut-out hair drops on low/lite; firework rays and
   ring tessellation tier-gated; small-texture variants were already there.
   The batter never LODs.
5. Impostors — now firework bursts and hit flash are `makeBillboard`;
   crowd/stands were already a picture impostor with a shader crowd.
6. Light baking — was: ray-traced unlit backdrop; now `freezeStatic` on
   stadium stills and both wickets. People stay lamp-lit: they animate.
7. Pooling — now fireworks around kit `Pool`, lazy (nothing built until the
   first six), reuse proven by test, dispose leak fixed.
8. Quantization — now quantized GLBs (batter/team/umpire/gear).
9. Trim sheets — was atlases: one picture per man, one for the fielding
   side, one for bat+stumps+ball. Re-authoring UVs would risk the look for
   no draw-call gain.
10. Tree shaking — deep imports verified; firework geometry lazy via pool.
11. Audio synthesis — bounce thunk synthesised (shared recipe); clap and
    willow stay sampled Ogg — the two most-heard sounds, not listen-verified
    as synth. Crowd/roar/groan sampled.
12. Procedural — now firework rays from seeded `scatter()`; no `Math.random`
    in the folder.

### Dance Twin

1. Frustum — sweep + now confetti culls with honest fixed bounds. Twin stays
   always-active: skinned, copying the guest.
2. Occlusion — sweep + `freezeStatic` for the whole still stage; studio
   visibility set was already there.
3. Batching — was merged bulbs/cabinets/confetti; now speaker cones are one
   sphere + three instances, beams share one material.
4. LOD — now tier-gated tessellation everywhere, and fewer far lights
   on low/lite. Halos and far lights never drop out: the hall looked switched off.
5. Impostors — ≈ glow/halo/far-light cards are flat alpha-gradient sheets
   pre-turned to the fixed camera, batched per set. Per-card billboards
   would multiply draws; rotating a merged set would swing it.
6. Light baking — was unlit vertex-colour stage, baked twin shading, no
   shadow maps; freezing extended.
7. Pooling — now confetti around kit `Pool`; only live bits step per frame.
8. Quantization — was `twin.bin` 24 bytes/vertex (Int16 positions, Int8
   normals, Uint8 colour/bones/weights). Remaining Float32 UVs (~60 KB)
   would need a format change for ~30 KB: not done.
9. Trim sheets — was `face.png` 4×4 atlas; now remapped via `trimRect`.
10. Tree shaking — deep imports; now StudioPanel lazy-loaded.
11. Audio synthesis — kit tick/good synthesised; band instruments are the
    music and stay sampled (now Ogg).
12. Procedural — now far lights and confetti bursts from seeded `scatter()`.

### Brain Jump

1. Frustum — sweep + now petals cull with fixed yard bounds.
2. Occlusion — sweep on low/lite for large frozen yard meshes; slates occlude
   nothing meaningful in one yard, so no extra sets.
3. Batching — was far yard one mesh, board frames merged; now all six slate
   legs merge across boards (3 draws → 1), kolams share one material.
4. LOD — now a tier table (petals, ring segments, knob sides, kolam texture,
   slate canvas scale, flowers, cloud resolution); high = shipped look.
   Distance LOD deliberately not used: fixed camera, spread-mesh origins
   would pop.
5. Impostors — palms/flowers/petals were painted cards; now clouds are true
   `makeBillboard` impostors on low/lite, frozen cards on high/medium.
6. Light baking — was unlit vertex-colour paint; now flowers and (low/lite)
   slate legs too. Frames stay lit: their glow animates.
7. Pooling — now petals around kit `Pool`, no per-burst allocation.
8. Quantization — ≈ colours/normals round-trip through 16-bit quantization
   helpers, but Babylon has no normalized-Int16 attribute path here, so GPU
   upload stays Float32 and no GPU memory is saved today. The real saving is
   texture memory: ~5.4 MB RGBA on high, ~2.0 MB low, ~1.7 MB lite
   (computed from texture sizes). No GLB in this game.
9. Trim sheets — now three kolams share one atlas via `applyTrimSheet`.
   Slates deliberately not atlased: they repaint per question and an atlas
   would re-upload all three faces per change.
10. Tree shaking — deep imports; borrowed bell/keys files gone. Question
    topics not lazy-loaded: the deck and voice manifest enumerate them all.
11. Audio synthesis — now bell and keys synthesised at the same pitch,
    length and level; voice and win stay sampled.
12. Procedural — was generated questions/yard; now marigold beds from seeded
    `scatter()`, never on earth or kolams.

## Not verified

Nothing here was measured on a real phone, tablet or TV. Listen to the
synthesised sounds and the Ogg conversions (especially the cricket crowd
loop seam) on the demo TV; check low/lite LOD pop, billboard clouds, the
kolam atlas, lazy panel first-open, quantized skinned models, and that
occlusion queries never hide a large still mesh. See PROGRESS.md.
