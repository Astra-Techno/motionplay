# Jungle Guardians | The Lost Kingdom
## Production plan for a motion-controlled living-room runner

**Decision** — Build one excellent 15-second stretch of the current runner, test it on the laptop webcam and a TV, then expand to 90 seconds. Keep Momo, the existing movement vocabulary and the forgiving scoring loop. Target a stylized jungle expedition with the legibility, responsiveness, audio and finish expected of a console game. The delivery platform remains a browser. Native console builds, platform certification and a new open-world game are outside this plan.

[Interactive model planner](polyfork-asset-planner.html) · [Runner](http://localhost:5180/play/jungle-guardians?source=webcam) · [Rendering arena](http://localhost:5180/arena) · [Existing visual direction](motionplay-console-quality-visuals-plan.md) · [Asset workflow](motionplay-master-starter-pack-and-blender-orm.md)

### 1. What must change first

| Current evidence | Decision | Evidence required to proceed |
|---|---|---|
| The player reports slow webcam controls. A local Chromium synthetic sample at 1366×768 delivered 20 Hz and processed about 10 Hz. Median inference was 50.3 ms and p95 was 80.9 ms. | Instrument tracking and render a low-cost baseline before increasing scene work. | Real motion-to-display measurements by device, plus a comparison with graphics on and off. |
| The camera steering simulation covers 90% of a lane in about 55 ms after detection. At 10 Hz a gesture can wait nearly a full 100 ms between processed samples. | Measure first visible response separately from arrival in the lane. Prioritize fresh observations, visible anticipation and reliable collisions. | First response and lane completion percentiles, false inputs and missed gestures. |
| The trail repeats similar arches, foliage shapes, flat light and evenly spaced encounters. | Author distinct vistas and quiet intervals. Reserve the jaguar gateway for a story beat. | Review a full-speed run with the HUD hidden. Observers can name the biome and safe lane without a text prompt. |
| The separate arena already runs HDR lighting, CSM, ACES, SSAO2, bloom, FXAA and fixed-step Havok. | Transfer individual features through the shared kit only after measuring them against the same replay. | A per-effect cost table on both renderers, with tracking active. |
| Six original Blender animals and a CC0 village construction kit are available. | Invest in the hero, wildlife and one coherent environment. Save the village for a distinct later chapter. | Turntables, contact sheets and gameplay clips reviewed from the actual chase camera. |

These are prior project observations from [PROGRESS.md](../PROGRESS.md). Synthetic camera results and a short keyboard capture cannot establish the physical latency target or sustained frame rate.

### 2. Polyfork audit and asset decision

Reviewed the [repository](https://github.com/lucas-martinic/polyfork-catalog) and its [catalog.json](https://github.com/lucas-martinic/polyfork-catalog/blob/main/catalog.json) snapshot on 19 December 2026. The JSON contained **4,297 asset records, 41 complete kits and 20 kits in production**. The repository indexes links. The model binaries live on Polyfork. Snapshot SHA-256 was `6057A12A3ED665B0835FEC9D63F5735ECAA959A51B2C642765B2FF4501286D38`. Recheck individual files before adoption because links can change.

**Current production path** — [CLAUDE.md](../CLAUDE.md) permits original or documented CC0 assets. Keep the original characters, Blender ruins and cascade. Use the last column below for custom work. Quaternius Standard village parts may supply secondary props after documenting their CC0 provenance in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md). Avoid medieval roofs and European streets in the jungle.

**Optional licensed path** — [Polyfork licensing](https://polyfork.dev/licensing) offers free low-poly mesh files under either its own terms or [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Neither is CC0. The [index license](https://github.com/lucas-martinic/polyfork-catalog/blob/main/LICENSE.md) is separate. If the owner expands the permitted asset set, prefer CC BY 4.0 for free GLBs served from the game. Include the supplied creator credit, title, source page, license link and modifications in the asset manifest, notices and game credits. Preserve supplied notices and avoid implying endorsement. The separate Polyfork license allows commercial projects without attribution but restricts standalone redistribution. Do not treat paid HD assets, private kits, preview images or source modules as CC BY meshes.

No approval or purchase is needed to follow the original-art path. No Polyfork asset was added to the game during this review. No remote JavaScript, Three.js runtime, catalog mirror or runtime CDN dependency is planned.

#### Shortlist and placements

Numbers are catalog estimates for one model. The linked planner multiplies them by proposed visible copies. Inspect each actual GLB before trusting geometry, scale, UVs, rigging, interiors, material counts or collision. A dagger marks a kit still in production. The first art comparison should use the palm, tropical fern and cave arch because these affect silhouettes at running speed.

| Scene | Candidate | Triangles | Visible | Role | Original alternative |
|---|---|---:|---:|---|---|
| Canopy | [Palm Tree](https://polyfork.dev/asset/palm-tree-a307da) | 645 | 4 | Frame skyline | Blender palm with three crown variants |
| Canopy | [Tropical Fern Bush](https://polyfork.dev/asset/tropical-fern-bush-c70147) | 655 | 8 | Track margins | Rework the existing folded leaf mesh |
| Canopy | [Fallen Log](https://polyfork.dev/asset/fallen-log-1685fb) | 484 | 1 | Jump cue | Bark and growth rings on the current log |
| Canopy | [Broken Stone Column](https://polyfork.dev/asset/broken-stone-column-c91287) | 700 | 3 | Collapsed sanctuary | Fracture the original jaguar pillars |
| Canopy | [Hanging Vine Run](https://polyfork.dev/asset/hanging-vine-run-4184f3) † | 704 | 2 | High canopy | Procedural vine splines |
| Canopy | [Tree Fern](https://polyfork.dev/asset/tree-fern-78320e) † | 794 | 2 | Midground silhouettes | Original fern crown on curved stem |
| Canopy | [Grass Tuft](https://polyfork.dev/asset/grass-tuft-a40a08) | 368 | 8 | Fill path seams | Batched grass blades |
| Cave | [Cave Overhang Arch](https://polyfork.dev/asset/cave-overhang-arch-b3ef4e) | 788 | 2 | Entry silhouette | Sculpt modular basalt opening |
| Cave | [Cave Rock Wall](https://polyfork.dev/asset/ruined-lair-wall-176561) | 576 | 6 | Seal horizon | Extend the Blender cascade rock mesh |
| Cave | [Crystal-Veined Slab](https://polyfork.dev/asset/crystal-veined-slab-375a56) | 372 | 4 | Light path edge | Vertex mask the existing pavers |
| Cave | [Glowing Crystal Cluster](https://polyfork.dev/asset/lair-crystal-column-877d1a) | 512 | 4 | Blue ambient clusters | Reshape crystal instancing source |
| Cave | [Crystal Shard](https://polyfork.dev/asset/crystal-shard-9e0a83) | 208 | 2 | Amber strike targets | Current crystal with a fracture state |
| Lagoon | [Log Plank Bridge](https://polyfork.dev/asset/log-plank-bridge-a5f74f) | 480 | 3 | Bridge span | Blender planks with rope rails |
| Lagoon | [River Stone Cluster](https://polyfork.dev/asset/river-stone-cluster-0b55bc) † | 476 | 6 | Whitewater breaks | Cascade rock variants |
| Lagoon | [Lotus Flower Cluster](https://polyfork.dev/asset/lotus-flower-cluster-bc129a) † | 774 | 3 | Quiet pools | Use folded petals in shoreline batches |
| Lagoon | [Lily Pad](https://polyfork.dev/asset/lily-pad-86edbb) | 398 | 6 | Pool scale cues | Low triangle leaf discs |
| Finale | [Treasure Chest](https://polyfork.dev/asset/legendary-chest-4abed4) | 964 | 1 | Treasure reveal | Original hinged chest with jaguar seal |
| Finale | [Hatching Egg](https://polyfork.dev/asset/hatching-egg-ff3379) † | 898 | 1 | Companion reveal | Original egg halves and shell chips |

At those counts the extra visible geometry is **16,344 triangles in the canopy, 8,984 in the cave, 9,006 in the lagoon and 1,862 in the finale**. These are four separate estimates. Include the outgoing and incoming chunks in a transition test. Instancing cuts submission overhead but still processes every visible triangle. Hero, track, VFX, shadows and overdraw are additional costs.

Defer other sets. The Nature & Forest kit includes temperate trees and camping props. Use compatible understory forms only. Pirate Cove supplies tropical silhouettes. Dragons Lair supplies stone and crystal geometry. Prehistoric Valley is a candidate for botanical accents. Loot & Lode contributes a single reward prop. Skip the dice-themed rune set and generic character replacements. One custom visual language should tie the scene together.

### 3. The playable experience

**Story** — A storm has dimmed the sanctuary. Momo carries a dormant sun seed to the waterfall shrine. Collect fruit to energize the backpack. Rescue a companion, choose a route, recover the seed's shell and restore light. The rescued companion celebrates even after a low-scoring run. Higher mastery changes the medal, animation and optional cosmetic rewards.

| Time | Play and direction | Camera and sound |
|---|---|---|
| Before timer | Center calibration, one practice lean each way, optional seated mode, ready gesture or button. Preview the next objective. | Stationary camera. Show a local abstract silhouette and readiness indicator. No automatic replay. |
| 0–15 s | **Sunlit Canopy**. Ellie gestures toward two fruit lines. Show lane change, an obvious log with a clear bypass, a low branch and one amber crystal. | Frame the distant waterfall through a split tree. Start with birds, footfalls, hand drums and a four-note fruit phrase. |
| 15–30 s | Broken stair terrace. A bird points to a hidden chest. Offer a safe line and a skill line. Telegraph the first fork with a violet arch on the left and a cyan sail on the right. | Widen gradually before the fork. Distinct shape and spatial cue for each side. |
| 30–60 s | **Crystal Cave** uses gem strikes, stone ribs and reflected violet light. **Splash Lagoon** uses exposed bridges, river gaps beside the path, vine ducks and waterfall mist. Preserve one accessible lane. | Share course timing and fork coordinates. Switch music layers, reverb and wildlife. Keep the horizon and controls stable. |
| 60–75 s | Second choice. Stay on the same route for a mastery sequence or cross to a short alternative. Trigger one seeded treasure opportunity. | Show the temple silhouette before entering. Preload the common finale, then retire the old branch. |
| 75–87 s | **Sun Gate**. Three short challenges, then golden fruit rain and a final choice of lanes. Shift hazards out of the landing area. | Build the music, warm the stone in one gradual change and bring the companion alongside. |
| 87–90 s | Stop collision scoring. Reveal the hatchling at the shrine, celebrate, show score, best streak, medal and replay. | Ease into a frontal shot only after control ends. Keep results readable until the next start. |

**First slice definition** — Author approximately 126 m, the distance the current speed curve travels in 15 s. Reuse twelve 12 m sections including overlap for the approach. Hand-place a foreground frame, a mid-distance landmark and an uninterrupted vanishing point. Keep early teaching opportunities at least two seconds apart. Keep the first two fruit strings and deterministic input contract so existing regression tests remain meaningful.

**Fairness** — Derive spawn distance from current speed, measured p95 response, action duration and recovery. Start trials with at least 1.4 s of readable silhouette and a later timing cue. Sweep collision over each time step. Validate all lane graphs for a traversable low-impact path, including a late change before a fork. Mark each pickup once. Stumbles cost a streak, never end a child's run. Reward optional strikes or jumps enough that following a safe fruit trail is a meaningful choice. Keep rarity cosmetic and deterministic for QA.

### 4. Art, camera and sound direction

- **World.** Use jade and blue-green shadows, warm limestone and amber rewards. Keep saturated yellow for fruit, striped amber for strikes, broad white upward chevrons for logs and scalloped blue undersides for ducks. Use silhouettes and icons as well as color. Preserve the middle of each lane as negative space. Crop-check every camera pose at 16:9 and ultrawide. Clip or fade scenery between camera and player, never the obstacle.
- **Hero.** Keep the Blender skeleton and goggle silhouette. Rework Momo's fur direction, expressive eyes, asymmetrical pack straps, paw grips, boot soles and trailing scarf in a shared atlas. Author whole movement clips with takeoff, airtime, touchdown and recovery, left and right plants, duck, punch, kick, pickup, stumble and finish. Drive stride by ground speed. Move the visual rig independently of collision state. Begin visible response on the first accepted sample. Blend between clips without delaying the collision window.
- **Companions.** Ellie teaches movement. Rio warns of a fork or chest. Tara, Bamboo and Dino have unique emergence, idle and celebration clips. Give each an anticipation and a player reaction. Keep most animals dormant outside their beats. Use a single visible companion during normal running.
- **Camera.** Keep a stable chase composition and a clear landing zone. Use the arena collision probes as a reference for clipping, then tune damping for the rail camera. Apply most smoothing to camera rotation and distant follow. Avoid camera roll on lane changes. Disable shakes, speed zoom and rapid transitions in reduced motion. No cuts while a decision is active.
- **Effects.** Pool foot dust, droplets, leaf puffs, sparks, chest particles and fractured gems separately. Add contact shadows, water edge foam, localized mist and moving leaf shadows. Trigger a short local glint and sound on contact. Never flash the whole screen. Give the player silhouette priority over effects.
- **Sound.** Produce original or documented CC0 loops with separated percussion, melody and ambience. Use synchronized music stems with gradual changes at route boundaries. Vary steps by surface, pan bird calls within a narrow range and duck ambience for warnings. Separate music, effects and accessibility cues. Test muted play, TV speakers and headphones.
- **Living room.** Keep score and progress inside a 5% safe area. Use large actions, compact icons and one instruction at a time. Verify from 2–3 m on a television. Support hands-free start, pause on tracking loss, recenter, controller reconnect, keyboard and replay without reloading. Save only preferences and local bests. No camera imagery in storage, logs, analytics or network requests.

### 5. Motion comes before extra rendering work

1. Log local aggregate timings for video-frame arrival, scheduler acceptance, inference start/end, pose-to-event, event-to-first-character-change and render submission. Track camera Hz, processed Hz, pose age, stale drops, worker occupancy, frame intervals and long tasks. Keep clocks in the same time domain. Browser submission is not a displayed photon.
2. Test the same 90-second seed on the laptop with keyboard only, camera plus simple geometry, full scene plus camera, and individual effects enabled. Repeat after warmup on WebGPU and WebGL2. Compare default selection with CPU and GPU overrides and one/two supported CPU workers. Record renderer, browser, camera mode, power state, resolution, display refresh, thermals and build.
3. Keep at most the freshest usable frame when a tracker becomes available. Never accumulate a FIFO of old poses. Compare 640×360 and 1280×720 for tracking confidence, especially feet. Evaluate lower inference resolution before lowering pose cadence. Use bounded velocity prediction only if a controlled replay improves missed moves without increasing false inputs. No prediction through loss or reversal.
4. Keep camera position steering and keyboard/controller lane steps as separate input adapters. Add setup calibration for torso width, neutral jitter and comfortable range, with standing, seated and low-impact presets. Offer side movement around every mandatory jump or kick. Verify the full torso and feet are in view before enabling kick recognition. Give clear local hints and allow recenter at any pause.
5. Validate physical latency with an offline 120 or 240 fps external recording showing the player and display together, with consent. Count frames from agreed movement threshold to first visible response and to 90% lane arrival. Report median, p95 and worst case separately. Use 50 attempts per action per target setup and a neutral/noise interval. Keep footage local and delete after scoring. Compare laptop display and TV with game mode on/off. Without a real test report the result as unverified.

#### Proposed acceptance targets

These are engineering hypotheses to validate during the slice. Reduce optional rendering cost before relaxing control quality. Do not label a device supported until it passes.

| Metric | Capable PC | Lower-end laptop / TV browser |
|---|---:|---:|
| Sustained render target with webcam | 60 FPS | 30 FPS |
| Frame interval p95 / p99 | ≤18 / 25 ms | ≤36 / 50 ms |
| Processed poses on a 30 Hz input | ≥24/s | ≥18/s |
| Physical first visible response p95 | <150 ms | <150 ms |
| Recognition in scripted trials | ≥95% per action | ≥95% per action |
| Unintended moves while neutral | ≤1 per 5 min | ≤1 per 5 min |
| Initial draw calls, including shadows | ≤150 | ≤80 |
| Main-view visible triangles | ≤250k | ≤100k |
| Estimated resident texture bytes | ≤192 MiB | ≤96 MiB |
| Compressed first playable game assets, excluding common engine and tracking payloads | ≤12 MiB | ≤8 MiB |

Profile the excluded engine, WASM and model downloads separately and report total cold-start time. Proposed first-interaction goal is 8 s on a warm connection/cache and 15 s on a measured 25 Mbps cold connection, excluding human permission time. Revise content packaging if the full payload cannot fit. Run 20 minutes and ten restarts per target. After warmup require no unbounded growth in active meshes, subscriptions, materials, sounds, workers or textures. Compare post-GC heap trends separately from GPU memory. Flag any action-time stall above 100 ms.

### 6. Implementation map

| Location | Work | Boundary |
|---|---|---|
| `packages/motion-core/src/body` and `tracking` | Timestamp counters, calibration options, recorded numeric pose fixtures, scheduler comparisons | Keep pure detection logic independent of Babylon and Vue. Preserve other games' defaults. |
| `packages/game-kit/src/input` and `pages/GamePage.vue` | Local diagnostics, quality override, accessible start, controller mapping, pause/reconnect | Offer shared settings through typed opt-ins. No direct game imports of kit internals. |
| `packages/game-kit/src/stage` | Extract optional shared lighting profiles proven in `apps/web/src/arena` | One engine, scene, camera and post-processing chain per session. Preserve the arena as a reference. |
| `apps/web/src/games/jungle-guardians/runner.ts` and `rules.ts` | Deterministic beat schedule, accessible lane validator, event IDs, medals and seeded rewards | Keep the current time-based runner and test frame-rate independence. Havok at 60 Hz is optional for decorative physical interactions only. |
| `world.ts`, `terrain.ts`, `encounters.ts` | Authored landmark chunks, visibility, LOD, pooled obstacles, route transitions | Reuse the existing track deformation and collision distances. Avoid a second invisible track. |
| `guardianView.ts`, `game.ts`, `consoleVisuals.ts` | Clip blending, camera, sound, effects, HUD, visual profiles | Drive all feedback from simulation events. No scoring from animation completion. |
| `scripts/`, `tests/unit/`, `tests/e2e/` | Export reports, repeatable seed runs, camera probes, screenshots and renderer comparison | Prefer existing Blender and Playwright tools. No new dependencies or subscriptions assumed. |

#### Art intake from Blender to Babylon

1. Create one asset record per candidate with internal ID, owner, provider ID, source page, license evidence, date, file hash, changes, dimensions in metres, pivot, triangle and primitive counts, texture dimensions, skin and clips, LOD group, collider and expected visible count. Block files lacking provenance. Keep source art outside public runtime folders.
2. Validate a small sample in Blender and a separate asset-review scene. Confirm world up, facing, feet at origin, normals, transforms, transparent edges, materials, UV density, animation names and bone weights. A low triangle count alone says nothing about style or animation readiness.
3. Build one shared palette and trim system. Use sRGB albedo, linear normals and linear packed occlusion/roughness/metallic maps. Start at 2K for the hero, 1K shared environment atlases and 512 for small props. Prefer vertex colors where sufficient. Check the kit loader's matte conversion before using it with authored PBR assets. Preserve material assignments for the hero and wet stone.
4. Author high, medium and distant variants. Start LOD testing around 180 px and 60 px projected size with hysteresis. Quantize transforms consistently. Reuse compatible opaque materials and thin instances for repeated stationary props. Bake distant light and contact shading. Use simple boxes, capsules and lane extents for collision.
5. Export pinned local GLBs and shared textures. Compare compressed bytes, first decode time, final memory and visual quality before adopting compression. Ensure any decoders are available locally. Prewarm shaders and pools before the countdown. Load the common shrine and cheap fork silhouettes first, fetch the selected branch details in the background, and retain a lightweight fallback if loading stalls.
6. Test orientation, fog, roughness and shadow bias in the arena lighting. Capture a side-by-side from the runner camera. Reject assets with obvious style mismatch, unreadable silhouettes, severe texture shimmer or material explosion.

#### Rendering tiers

- **Common** — WebGPU preferred with automatic WebGL2 fallback, stable camera, correct linear lighting, ACES, shared baked lighting, visible contact shadows and clear obstacle outlines.
- **High** — Test prefiltered HDR lighting, two or three sun cascades around the hero, selective bloom, half-resolution SSAO2 and FXAA one at a time. Use depth-tested sun shafts sparingly. Match the jungle HDR to canopy light. The arena's studio sky is a calibration asset.
- **Balanced** — One local shadow map, baked ambient occlusion, reduced reflection resolution, smaller particle pools and controlled internal resolution. Use the measured webcam profile.
- **Low** — Blob shadows, vertex shading, simpler water, fewer foliage layers, no screen-space AO or bloom. Keep all collision signals, companion silhouettes and timing.
- **Automatic switching** — Evaluate rolling frame and pose statistics together. Drop one expensive effect after about two seconds over budget. Restore one step only after ten seconds of headroom, ideally between sections. Exclude loading frames. Log which setting changed and why. Test all combinations with a locked quality override.

### 7. Delivery sequence and stop conditions

Planning estimate for a small team with gameplay, art/animation, sound and QA capacity. Dates depend on hardware access and review. Re-estimate after milestone 2.

| Milestone | Estimate | Deliverable and exit test |
|---|---|---|
| 0 · Baseline | 2–3 working days | QA and tracking engineer capture the same seed and motion trials across device tiers. Identify the largest latency contributor. |
| 1 · Controls | 3–5 days | Gameplay engineer delivers calibration, immediate steering, recovery, alternate moves and local timing report. Hold heavier effects on any tier that misses physical control targets. |
| 2 · First 15 seconds | 5–8 days | Artist and engineer deliver a distinctive vista, improved hero run and contact, one satisfying pickup chain and three obstacle types. Review normal-speed footage and frame costs. Require playtesters to identify the safe lane without coaching. |
| 3 · Full run | 8–12 days | Level and gameplay team builds both routes, both forks, rewards and reunion. Automated seeds cover every route pair, accessibility and replay. No unreachable mandatory action. |
| 4 · Finish | 5–8 days | Animation, audio and UX pass. All six characters have defined roles, quiet and reduced-motion play work, controller and webcam users can finish from the couch. |
| 5 · Release candidate | 4–6 days | Hardware matrix, soak, visual comparison, license audit and platform regression checks. Ship only passing profiles. Keep the previous runner available for rollback. |

**Total sequential estimate** — 27–42 working days before contingency. Review the estimate after the first milestone. No budget for purchases is assumed. If time is constrained, cut optional wildlife density, alternate cosmetics and extra locations first. Preserve tracking, hero quality, clear lanes, audio confirmation and the complete 90-second story.

### 8. Verification and handoff

- Record exact build, renderer, browser, resolution, seed, quality tier, power mode, webcam model and lighting. Compare the same seeds at 640×360, 1280×720, 1366×768 and 1920×1080. Test high-DPI and an actual TV. Include a 30 FPS constrained run, tab loss, calibration failure and gamepad disconnection.
- Unit-test at least 1,000 deterministic runs for valid lanes, route continuity, duplicate pickups, late strikes, replay and long frames. Use numeric pose fixtures for slow leaning, vertical motion, short strikes, jitter and partial loss. Include seated and low-impact cases.
- Extend Playwright for opening, late dodge, both fork choices, close obstacle, treasure, golden rain, companion reveal and replay. Inspect every capture on both renderers. Verify console errors, missing files and overlay clipping. Compare silent play with sound. Scripted body inputs verify game logic only.
- Run `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` and `npm run test:e2e`. Reuse `scripts/jungle-profile.mjs`, `scripts/jungle-camera.mjs --hd` and `scripts/jungle-adventure.mjs`. Save timings alongside footage and update [PROGRESS.md](../PROGRESS.md). Keep hardware claims separate from simulation.
- Release evidence should include the 15-second comparison, uninterrupted 90-second run, per-tier timing table, asset manifest, accessibility checklist, limitations and rollback instructions. The home card should depict an actual gameplay view.

**Immediate backlog** — Capture the current 15-second control baseline, build the first original palm/fern/arch composition in the arena, then run that same composition in the chase camera. Compare steering, art readability and frame cost before creating more scenery. Keep the optional Polyfork license decision independent of this work.
