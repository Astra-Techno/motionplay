# Motion Warriors

One-to-one motion fighting: your body is the controller. Single player
against the computer first; local two-player is a later phase. Built from
the owner's concept document (Motion Warriors Complete Game Concept v1.0,
1 January 2027) on branch `feature/motion-warriors`. Working title —
"Motion Warriors" is descriptive and the fighting-game name space is
crowded ("Power Warriors", "Stickman Warriors", "Street Warrior Fighting
Games" and similar exist; no exact prominent "Motion Warriors" fighting
game was found in a quick web check on 2027-01-01, but that is not
trademark or domain clearance). Fallback name: **Kolam Clash**.

## Assumptions taken (owner had not locked Phase 0)

- Stylised/cartoon fighters in game; realistic art only for marketing.
- Elemental powers with Tamil identity: Agni (fire, the Madurai Boxer),
  Cyber (plasma machine), Titan (earth guardian).
- 1P vs AI, 3 fighters, 2 arenas (Ancient Temple, Cyber City).
- Modes: Quick Fight, Training, basic Career. Best of three 60-second
  rounds, 100-point health scale, five difficulties
  (Kids/Beginner/Normal/Hard/Master).

## Gestures (six core, eight recognised)

| Gesture | Body move | Effect |
| --- | --- | --- |
| Punch left/right | controlled forward arm motion | jab/cross, combo building |
| Guard | both hands up at face height, held | chip damage only, drains guard meter; guard break stuns |
| Dodge left/right | gentle sideways lean | evades same-side punch and power; perfect-dodge window 250 ms |
| Duck | small knee bend (seated: dip) | evades punches, not power |
| Charge | both hands raised, held | builds special meter, drains stamina |
| Power | two-hand forward push | spends 50 special, heavy elemental wave |

Keyboard (development/testing): F punch, arrow keys dodge/duck, jump key
charges, K power, Enter starts, P pauses.

Fairness: stamina stops flailing (global 350 ms punch cooldown in the
gesture engine), every AI attack telegraphs first (power longest), AI
never reads future input and never attacks while tracking is lost.
Tracking loss pauses the match and freezes the timer; no damage is taken
while the player is unseen.

## Architecture

All in `apps/web/src/games/motion-warriors/`, auto-discovered by the game
registry. Games import `@mp/game-kit` and Babylon deep imports only.

- `types.ts` — shared contract: fighters, arenas, difficulties, match state.
- `combat.ts` — pure combat simulation (injected time, immutable updates):
  damage/stamina/guard/special, combos, guard break, perfect dodge,
  rounds, timeout/draw replay, pause with clock shift.
- `ai.ts` — pure deterministic AI (seeded RNG): observe/telegraph/attack/
  guard/dodge/recover/counter/retreat FSM, five difficulty profiles,
  adaptation to repeated player gestures on Hard/Master.
- `gestures.ts` + `fixtures.ts` — pure gesture engine over body landmarks:
  calibration (shoulder width, torso length, guard height, reach scale,
  seated), ready/candidate/accepted/recovery/reset states, hysteresis,
  cooldowns, deterministic conflict order (defence first), tracking-loss
  safety. Fixtures are synthetic landmark sequences, not recordings.
- `fighters.ts`, `arena.ts`, `effects.ts` — procedural Babylon art:
  primitive-built cartoon fighters with authored pose animation, kolam-ring
  temple and neon cyber-city arenas with instanced crowds, pooled particle
  effects. Uses the game-kit optimisation layer (merged statics, freeze,
  billboards, scatter, pools, low-detail tiers). No model files.
- `ui.ts` + `WarriorHUD.vue` — attract/home, character select, tutorial,
  fight HUD, pause, results, settings, training. TV-remote rows, fit-screen
  panels, English/Tamil throughout.
- `audio.ts` — ten synthesised sound effects (no audio files): punch,
  block, dodge whoosh, three elemental power sounds, bell, count tick,
  crowd cheer, UI select.
- `i18n.ts` — 109 English/Tamil strings plus 30 Moti commentary lines
  (9 kinds). Recordings would live in `art/voice/<en|ta>/mw_<kind>_<n>.mp3`;
  none exist yet, so Moti speaks with subtitles/speech synthesis fallback.
- `career.ts` + `persistence.ts` — ranks Rookie to Legend, XP, unlocks
  (Cyber City, Titan, costumes), difficulty recommendation, training
  score/grade; versioned local save with corruption-tolerant parsing.
  Venue leaderboard stores score and date only, never names.
- `game.ts` — integration: kit round flow, camera adapter, AI loop,
  exhibition attract mode (45 s idle), commercial session counting.

Privacy: camera video never leaves the device; only landmarks/moves cross
the phone-to-TV link, as with every MotionPlay game.

## Asset licences

Everything is own work: procedural meshes, canvas-painted textures
(kolam ring, backdrops), synthesised audio, and a generated concept-art
cover image. No third-party assets, brands or likenesses. No strobing;
reduced-flash and reduced-motion settings are honoured.

## Known limitations

- Fighters are stylised primitive builds, not rigged GLB characters; live
  upper-body retargeting from the concept document is not implemented —
  authored poses react to recognised gestures instead.
- Gesture thresholds are tuned against synthetic fixtures only.
- Tamil strings are plausible but not native-speaker checked.
- Career is basic (rank ladder + unlocks); no tournament/survival/boss.
- No local or online two-player yet.
- Results accuracy is approximated from landed/blocked counts.

## Outstanding Phase 6 checklist (owner/hardware)

- [ ] Real TV + phone session: gesture success and false-trigger rates for
      all six gestures, normal and dim room, seated mode.
- [ ] Latency feel, frame rate, heat/battery over a long session on the
      target TV tier; reconnect and TV rediscovery mid-match.
- [ ] TV remote walk of every screen; voice volume and Moti lines heard.
- [ ] Playtests with at least five first-time players; tune difficulty and
      gesture thresholds from what they do, not what they say.
- [ ] Native-speaker Tamil check of UI and Moti lines; record Moti voice
      clips if wanted.
- [ ] Name clearance: domain + trademark check for "Motion Warriors"
      (fallback Kolam Clash) before public/commercial use.
- [ ] Venue/school pilot with pricing evidence; operator all-day run.
- [ ] Android/store release work if pursued (debug-signed APK today).
- [ ] Merge to main only with the owner's explicit yes.

## Optimisations (all twelve, 2027-01-01)

Applied on top of the shared game-kit layer (`docs/optimisations.md`).
High tier keeps its look; aggressive cuts are low/lite only. Measured in
this environment (software rendering): initial game chunk
118,875 → 67,590 bytes with arena/fighters/effects lazy
(19,740 + 16,760 + 7,210 bytes loaded on demand); arena draw meshes
temple 35 → 33 high, 34 → 22 lite, cyber-city 29 → 24 high, 25 → 17
lite; arena textures 3 → 2 per arena; low-tier fighter meshes
39/40/41 → 16/17/17 and vertices roughly halved; power-wave meshes
9 → 4, ring pulse 2 → 1. No frame-rate or hardware numbers are claimed.

1. **Frustum culling** — already via the stage `optimiseScene` sweep;
   now every fighter/effect `alwaysSelectAsActiveMesh` exception is
   removed (merged joint-space bounds are exact in every pose, unlike
   skinned heroes) and bounding info is refreshed after merges. Only
   arena floor/backdrop stay always-active.
2. **Occlusion culling** — shared sweep queries on low/lite for large
   frozen statics only; fighters/effects explicitly opt out
   (`OCCLUSION_TYPE_NONE`, nothing frozen), idle pooled items disabled
   and burst systems stopped, not merely emptied.
3. **Draw call batching** — merged torch/neon dressing, thin-instanced
   crowd on low/lite (2 draws), per-joint vertex-colour fighter merges
   on low, merged ring/wave parts on all tiers. Cross-joint merging is
   not done: joints move against each other.
4. **Level of detail** — tier detail tables for fighters/effects/arena
   (segments, aura, particles), `addDistanceLOD` drops for arena
   dressing scaled by `lodTierScale`. No distance LOD on fighters:
   fixed framing means it would never fire or fire mid-fight. Heroes
   are never dropped or impostored.
5. **Billboard impostors** — low-tier aura and wave-halo spheres become
   `makeBillboard` glow cards; arena halo/crowd/backdrop cards where
   honest. High tier keeps geometry.
6. **Light baking** — canvas-painted baked arena lighting, vertex-colour
   baked fighter joints on low, unlit emissive effects, `freezeStatic`
   dressing. Fighter materials are not frozen: emissive/alpha animate.
7. **Object pooling** — kit `Pool` for bursts/rings/waves retained;
   per-burst colour/object allocations removed (bounded cache, scratch
   objects), HUD cue/combo/subtitle writes allocation-free and
   change-only, idle frames dirty nothing.
8. **Mesh quantization** — no GLB files exist, so the equivalent:
   arena normals/UVs/colours quantized to normalized Int8/Int16/Int8
   buffers (positions stay Float32, as in the quantized GLBs), fighter
   vertex colours round-tripped through 16-bit `quantizeUnit`, UVs and
   normals dropped where textureless/unlit (8 + 12 bytes/vertex).
   Honest limit: no normalized-Int16 GPU path for fighter colours, so
   that part saves no upload bytes; the real wins are dropped
   attributes and lower tessellation.
9. **Trim sheets** — arena canvas paintings consolidated into atlases
   with `trimRect`/`applyTrimSheet` (3 → 2 textures per arena, low/lite
   pixel bill under 60% of high, test-pinned). Fighters have no canvas
   textures to atlas; the vertex-colour bake is the equivalent, and
   effects share one 64×64 sprite.
10. **Tree shaking** — arena/fighters/effects and the HUD are lazy
    chunks, not static imports (chunk numbers above); deep Babylon
    imports retained; `sideEffects: false` deliberately not set.
11. **Audio synthesis** — all ten SFX synthesised, no audio files;
    added deterministic synthesised music loops per arena (temple
    slower than cyber-city, energy-gated parts) and half-rate synthesis
    on low tiers with per-rate URL caching.
12. **Procedural generation** — seeded `scatter()` for crowd, dressing,
    lamps, spark jitter and music; no `Math.random` in gameplay paths
    (test-guarded). Babylon's particle integrator still randomises
    inside a burst; that is documented in code.

Not verified on hardware: low/lite baked-colour and billboard look,
frustum-culled fighters at screen edges during dodge/defeat, occlusion
queries on a real TV GPU, synthesised music heard, lazy-chunk first-open
delay on a slow connection. These join the Phase 6 checklist above.
