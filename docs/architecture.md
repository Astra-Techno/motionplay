# Architecture

## Packages

- `packages/motion-core` (`@mp/motion-core`): game-agnostic hand tracking. No Vue, Babylon, or game rules. Pure modules take injected monotonic timestamps and a config object (default `defaultMotionConfig`).
- `packages/game-kit` (`@mp/game-kit`): everything around a game. `.` is the API for games (`defineGame`, `Game`, `createBodyFigure`, `createRoom`), `./app` starts an app (`startGameApp`, `gamesFromFolders`), `./styles.css` the look, `./internal/*` is for the old hand page only.
- `apps/web`: `main.ts` plus one folder per game in `src/games/`. How to add one: `docs/new-game.md`.

## motion-core layout (`packages/motion-core/src`)

| Path | Role |
| --- | --- |
| `types.ts` | Frozen-style contracts: `HandId`, landmarks, `HandDetection`/`HandSample`/`TrackingFrame`, `FrameProvider`, calibration profile, `AimSample`, gesture/input events. |
| `config.ts` | `MotionConfig` + `defaultMotionConfig`: tracking, calibration, aim (One Euro, dead zone, prediction), gesture tunables. |
| `oneEuro.ts` | `OneEuroFilter` (scalar) and `OneEuroFilter2D`. |
| `predict.ts` | `predictAhead`: capped short look-ahead. |
| `tracking/handLandmarker.ts`, `landmarkerClient.ts`, `landmarkerWorker.ts`, `landmarkerProtocol.ts` | MediaPipe Hand Landmarker, run in a Web Worker (GPU delegate with CPU fallback). The only DOM/worker-touching files. |
| `tracking/frameScheduler.ts` | One inference in flight per tracker (`capacity`), adaptive rate (15-30 Hz), in-order delivery, drops stale and late frames. |
| `tracking/parallelBackend.ts` | `ParallelBackend`: several CPU trackers, each frame goes to the least busy one. |
| `tracking/identity.ts`, `handFeatures.ts`, `handPose.ts` | Physical left/right identity and track generations; palm centre, finger extension, pose classification. |
| `tracking/gestureFSM.ts` | Per-hand gesture state machine (neutral, fist, open) emitting exactly-once events. Event names are still `charge_start` / `charge_cancel` / `release` (ironman origin), and the config keeps `autoFire*` / `combinedBlast*` fields; rename later if a second game needs it. |
| `tracking/calibration.ts`, `calibration/flow.ts`, `drill.ts` | Calibration sampling, profile build/validation (zod), default bounds, wizard state machine, aim drill. |
| `tracking/filter.ts` | `AimFilter`: One Euro + dead zone + prediction, per hand. |
| `tracking/aimPipeline.ts` | `TrackingFrame` -> calibrated, filtered `AimSample` and tracked/stale/lost status. |
| `tracking/index.ts` | `createHandTracking(frameProvider)`: scheduler + backend + identity. |

Not ported (ironman-specific): camera input provider, aim assist (needs enemies), calibration `feed.ts`. The WebRTC phone transport lives in `packages/game-kit/src/transport` (see Phone camera below).

## Data flow

```
camera frames (FrameProvider)
  -> FrameScheduler (rate, drop stale, 1 in flight)
  -> landmarker worker (MediaPipe; landmarks in unmirrored normalized coords)
  -> HandIdentityTracker  (left/right identity, track generation)  => TrackingFrame
  -> handFeatures / handPose (palm centre, finger extension)
       |-> GestureFSM  -> gesture events
       |-> calibration (mirror applied ONCE here) -> logical 1280x720 position
  -> AimFilter: One Euro (position + velocity) -> dead zone
  -> predictAhead (aim.predictMs, capped, off when still)
  -> AimSample { x, y, predicted? } -> game / renderer
```

## Aim smoothing and prediction

- One Euro (Casiez et al. 2012): cutoff = `minCutoffHz + beta * |speed|`. Defaults `minCutoffHz 1.0`, `beta 0.02` (per px/s), `dCutoffHz 1.0`, tuned for 1280x720 px at 15-30 Hz.
- Dead zone: the published point trails the filtered one by `deadZonePx` and only moves once they differ by that much.
- A new track generation snaps to the raw position and clears velocity.
- Prediction: `predicted = position + velocity * predictMs`, offset capped at `predictMaxPx`, exactly zero below `predictMinSpeedPxPerS`, linear ramp up to twice that speed. `AimSample.x/y` stay un-predicted; `predicted` is an optional field for reticle display and is only present on valid samples.

## Game kit (`packages/game-kit/src`)

`pages/GamePage.vue` runs any game at `/play/<id>?source=webcam|phone`: it loads the game's code, builds the stage, starts the camera, and shows the hints, round screens, time, score and diagnostics. `game/runtime.ts` (pure) drives the callbacks: `onFrame` and `onMove` only while playing, `onRoundStart` at every new round, errors in a game are reported once and do not stop it. The phone stays connected between games; "Change camera" ends it.

Paths below are in the kit, except `playground/`, `pages/PlaygroundPage.vue` and `dev/e2eHook.ts` (hand page, `apps/web/src`).

| Path | Role |
| --- | --- |
| `app.ts`, `pages/` | Vue Router: `/` game menu, `/play/<id>` game, `/play/setup` camera picker (+ phone pairing), `/playground?source=webcam\|phone` Hand Playground (`?mock=1` for scripted hands), `/camera` phone page, catch-all NotFound. Styles in `styles.css`. |
| `stage/` | Renderer-only (no Vue). `createStage`, `logicalToWorld`, `quality`, `graphics` (the home page's graphics setting), `physics`. |
| `input/` | `frameProvider` (`RemoteVideoFrameProvider` + `VideoElementFrameLoop`), `webcamFrameProvider` (getUserMedia on top of it), `createFrameProvider(source)` (`webcam \| phone \| mock`, the one factory), `cameraSource` (webcam detection, remembered choice, `source` query), `webcamTracking` (`createCameraTracking(source)`, typed errors, start/stop), `handInput` (TrackingFrame -> per-hand view), `mockHands` (`?mock=1`). |
| `transport/` | Framework-free WebRTC pairing: `signaling` (WebSocket client), `peer` (host offerer, phone answerer, LAN only), `session` (host and phone state machines with retry/renewal), `camera` (phone capture, wake lock), `activeConnection` (module store surviving navigation). |
| `playground/` | Playground scene (orbs, floor, Havok balls) and pure orb look helpers. |
| `account/`, `pages/account/` | Accounts, players, access and progress (`docs/account-growth-platform/APP_INTEGRATION.md`). Loaded only when `config/accounts.json` names a server; the app always has just `config`, `door`, `hooks`, `keys` and `shapes`. |
| `dev/e2eHook.ts` | `window.__mp`, installed only when `import.meta.env.DEV` and `?e2e=1`. Dynamic import behind the DEV check, so it is not in production bundles (verify: `grep -rl __mp apps/web/dist`). |

### Stage

- `createStage(canvas, opts)` tries `WebGPUEngine` (`IsSupportedAsync`, `initAsync`) and falls back to the WebGL2 `Engine`. `opts.forceWebGL` (page: `?renderer=webgl`) skips WebGPU. `engineKind` is `'webgpu' | 'webgl2'`.
- Play space: logical 1280x720 maps to 16 x 9 world units (80 px per unit, origin at the centre, +y up) via the pure `logicalToWorld` / `worldToLogical`. A fixed orthographic camera looks down +z; `orthoExtentsFor` letterboxes (extra margin, never crops) for other canvas aspect ratios.
- Look: hemispheric fill, directional key light with blurred shadows (high tier), `GlowLayer` on hand orbs, `DefaultRenderingPipeline` (bloom, FXAA; made only on tiers with post-processing). Games turn the glow layer off with `stage.useGlow(false)`, never `glow.isEnabled`, because the tier also switches it. Reduced motion lowers glow/bloom and disables orb breathing; nothing pulses faster than 0.25 Hz.
- Physics: `enableHavokPhysics(scene)` lazily imports `@babylonjs/havok` and its wasm (`?url`) only when a game asks, then enables physics v2. It resolves `null` with a console warning on failure; callers continue without physics. Hand orbs are `ANIMATED` (kinematic) bodies moved with `setTargetTransform`.

### Auto quality (`stage/quality.ts`)

Pure controller fed frame durations (clamped to 100 ms) and the tracker rate. Window = 60 frames. It ignores a 3 s warm-up (rendered time, so shader compilation and the first frames never count) and everything while `setLoading(true)` (the playground sets it during Havok/asset loading), so it cannot reach `low` during start-up. Average above 24 ms steps down one tier; a slow tracker (rate in (0, 25) Hz) only counts as pressure when frames are also not clearly healthy (average above 20 ms): a slow tracker in a worker is not a render problem, and a 0/unknown/stalled tracker (the page passes `null` when the scheduler reports `stalled` or `paused`) is ignored. Average below 20 ms (a steady 60 fps is 16.7 ms) for 3 consecutive windows steps up one tier; a step down within 4 windows of a step up doubles (max x4) the windows needed next time. Averages between 20 and 24 ms reset the streak. Every change records `{from, to, reason, count}` (`getLastChange()`), shown in the HUD.

A new size empties the canvas. Changed after a picture was drawn, the screen showed the empty canvas for one frame: every tier change was a blink. So a change (tier, spare power, window size, `giveWay`) only sets a mark, and the render loop applies it right before it draws the next picture (`tests/unit/stageBlink.test.ts`). While a round runs (`setInRound`), a tier that was too much once is not tried again, so the picture does not keep going sharp and soft.

| Tier | Hardware scaling | Bloom | Shadows | FXAA | Glow layer | Post pipeline | Pixel cap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| high | 1.0 | on | on | on | on | on | - |
| medium | 1.25 | on | off | on | on | on | - |
| low | 1.5 | off | off | off | on | on | - |
| lite (TV) | 1.5 | off | off | off | off | none | 1280x720 |

Scaling multiplies `1 / min(devicePixelRatio, 2)` and is capped at `MAX_SCALING` (1.5; 1.75 looked blurry). `scalingLevelFor` applies it. The lite tier also raises the level until the canvas renders at most 1280x720 pixels, so a TV page at device pixel ratio 2 (960x540 CSS pixels) no longer renders full 1080p, and never renders more pixels than low on the same screen.

The lite tier disposes the `DefaultRenderingPipeline`: the scene renders straight to the screen, with no half-float target and no full-screen passes, and the materials apply image processing (tone mapping, contrast) themselves, so colours stay the same. Stepping back up makes the pipeline again (one shader compile). Games read `stage.isLowDetail()` (low or lite) to leave out optional extras: Skybound's waterfall spray and dust chips, Jungle Guardians' light shafts and far arches, Meteor Dodge's trail and burst particles (half). The auto ladder reaches lite only after low is still over budget, so a computer that keeps up never sees it.

### The start of a game (`pages/GamePage.vue`)

The camera starts beside the 3D scene, not after it, and only in camera play. `state` is `loading` until the game is built, whatever the camera does meanwhile. The game's menu picture covers the canvas until the scene can be drawn whole (`stage.whenDrawn`, 2.5 s at most). A person who has just been found is asked to raise a hand at once: the hand counts while the standing pose is measured (`BodyState.raising`), the round begins once it is known, and "hold still" shows only when measuring takes over 1.2 s (`shownHint`). In the app, the menu has the body model loaded with the camera closed (`warm`), and the model's GPU and CPU are not timed while the page builds its scene (`busy`).

### Graphics setting (`stage/graphics.ts`)

The home page has a **Graphics** row: **Auto**, **TV (smooth)** and **Full detail**, remembered per device in `localStorage` (`motionplay.graphics.v1`, zod-validated) and read when a game or the playground starts. `?graphics=auto|tv|full` overrides it for one visit. With a TV remote, left and right move between the options, OK picks one, down goes to **Play** and up from **Play** comes back.

**The TV remote.** The app turns OK into Enter; the arrows arrive as arrow keys. When no screen of ours takes an arrow, Android's web view moves the focus itself (Chromium's spatial navigation). Until 2026-12-29 it could move it onto the 3D picture, because Babylon.js offers its canvas to the keyboard. Our screens then took the picture for a control of somebody else and stopped listening: the menu and all buttons were out of reach (owner report: "inner game controls not select using tv remote"). Ordinary browser tests never showed it, because Chrome on a computer does not move the focus with arrows. Now:

- `createStage` keeps the canvas out of the walk, and focus on anything that is no control counts as no focus (`nothingFocused()`).
- `useRemoteRows` walks the rows of a game's screen. When a pressed button goes away with its screen, the ring moves to the new screen's main button at once. A panel marked `data-remote-only` keeps the remote inside.
- `GamePage` answers every arrow and OK that nobody took: first the button of a message on the screen ("Try again", "Find me again"), else the menu button.
- The open menu stops a round in camera play and shows **Go on** first (`menuPaused`); closing it goes on after 3-2-1 once the player is seen. A finger on a phone pauses the same way.
- `tests/e2e/remote.spec.ts` walks every game with Chrome's `--enable-spatial-navigation`, which behaves like the web view.

`stage/spare.ts` (`SparePower`, read through `stage.hasSparePower()`) is for effects that only a fast device should run. It turns on when the High tier has kept its pictures under 18 ms for a while and the body tracker is not slow, then watches both: when pictures or body readings suffer, it turns off for the rest of the game. Locked High ("Full detail") is always on. Skybound uses it for live shadows, its mirror pool, corner shading and beams.

`stage/ultra.ts` (`stage.isUltra()`) is one step above that, in the stage alone: more dots, four looks at each of them, finer shadow pictures. On from the start with Full detail; Automatic tries it only on a computer that looks strong, never on a TV, a phone or in the app. It always has a way back down: see `commercial-edition/PERFORMANCE_REPORT.md`, "Tiers". Games still ask for the tier, which stays `high`.

| Setting | Start tier | Changes with frame rate | Canvas anti-aliasing (MSAA) |
| --- | --- | --- | --- |
| Auto on a computer, phone or tablet | high | yes, down to lite | on |
| Auto on a detected smart TV | lite | yes, up to high | off |
| TV (smooth) | lite | no (locked) | off |
| Full detail | high | no (locked) | on |

`isTvBrowser` looks for TV words in the user agent (Android TV, Google TV, Chromecast, BRAVIA, Fire TV `AFT…` models, Tizen, webOS, Mi Box, a bare `TV` device token and others). Some TV browsers (TV Bro, or Chrome asked for the desktop site) send a phone or desktop agent; for those, pick **TV (smooth)** by hand. MSAA is decided when the engine is made, so a change applies from the next game. A locked tier shows "fixed by the graphics setting" as the tier reason in the diagnostics panel.



### Webcam tracking (`input/`)

`WebcamFrameProvider` (user-facing, ideal 1280x720 @ 60 (`WEBCAM_IDEAL_FPS`; 30 fps cameras give 30), video only, `requestVideoFrameCallback` with rAF fallback) feeds `createHandTracking` (landmarker in a module Worker, main-thread fallback). `createHandInput` applies the default calibration (mirror once), `createAimPipeline` (One Euro + prediction) and the gesture FSM, exposing per hand `{present, aim, predicted, shape (open/fist/ambiguous/none), gesture}` plus `{trackingHz, inferenceMs, backend}`. Start failures are `WebcamTrackingError` with code `permission_denied | no_camera | insecure_context | model_load_failed | tracking_failed | unknown`; any failure releases the camera. In dev a Vite plugin serves `/public/wasm/*.js` raw, because the MediaPipe worker `import()`s them and Vite otherwise rejects public files.


### Tracking robustness (stall guard)

`FrameScheduler` never lets one bad frame stop tracking:

- Each run (bitmap + detect) has a guard timer (`tracking.detectTimeoutMs` 1500 ms; `firstDetectTimeoutMs` 8000 ms until the first completion, because GPU shaders compile lazily). On timeout the run is abandoned: `inFlight` is cleared, it is counted (`detectTimeouts`, drop reason `timeout`) and anything it produces later is ignored (a late bitmap is closed, a late detection is dropped).
- `tracking.maxConsecutiveFailures` (3) consecutive timeouts or detect errors recreate the backend: first a fresh worker, then (still failing) the main-thread backend. A successful detect resets the counters. `backendRestarts` / `lastRestartReason` are reported.
- Frame age is measured from arrival, not from the provider timestamp. The forwarded timestamp is the provider's only if it is strictly increasing and within 200 ms of arrival, else the arrival time (`chooseFrameTimestamp`, `timestampsReplaced` stat). `VideoElementFrameLoop` itself stamps frames with arrival time: WebRTC `expectedDisplayTime` can repeat, go backwards or sit in the future, which made every later frame look "not newer" and dropped it silently (a likely cause of the owner's `track 0 Hz`; not confirmed on the device).
- The `paused` flag is re-read on every frame (a missed `visibilitychange` cannot leave tracking paused). `stalled` = frames arrive but nothing completed for 2 s.
- The frame loop falls back from `requestVideoFrameCallback` to rAF polling when rvfc goes quiet for 1.5 s while the video plays. `RemoteVideoFrameProvider` restarts a paused element once frames stopped. The playground keeps the camera `<video>` in the document (1x1 px, opacity 0.01, not `display:none`) so Chrome keeps decoding after the setup page's preview unmounts.

### Hand-to-screen mapping and "Fit to my reach"

Default bounds are orientation-aware: `calibration.defaultBounds` (landscape) and `defaultBoundsPortrait` (aspect < 0.95, phone held upright; centred on y 0.39 so a chest-height hand sits mid-screen). `createDefaultCalibrationProfile` picks by aspect and uses the real source kind (`webrtc` for the phone, `webcam` for this computer; both are mirrored once, since captured frames are never mirrored, front or rear camera). `webcamTracking` re-reads the video aspect every 50 ms and rebuilds the profile when it moves more than 2 % (phone rotated, camera switched).

"Fit to my reach" (button on the playground) is `ReachCalibrator` (`calibration/reach.ts`): hands high and wide for 1.5 s of visible hands, then low and wide for 1.5 s. Per hand it takes trimmed extremes (5 % each end), shrinks them by `calibration.reachMargin` (10 %) so a relaxed reach hits the edges, derives the inner end from the body centre plus a half-distance cross-over, and builds bounds with the shared `buildHandCalibration` (mirror applied once, minimum-range check). A hand that was not seen keeps its default. Result is saved per source and orientation as a zod-validated `CalibrationProfile` in localStorage (`motionplay.reach.v1:<sourceId>`, see `input/reachProfile.ts`); "Reset" deletes it. Mock mode feeds the same calibrator through `unmapLogicalToPalm`.

### Diagnostics HUD

The playground HUD has a details panel (key `D` or the "i" button; visible by default): camera frames/s received, video size and orientation, frame delivery (`rvfc`/`polling`), frames processed/s, backend and delegate, drops by reason (busy / old / ts / timeout / error), detect timeouts and restarts, `STALLED` flag, hands tracked, mapping in use, quality tier and the reason of the last tier change. `input/diagnostics.ts` builds the values; the dev-only `window.__mp.diagnostics` / `.reach` mirror them.

## Server and phone camera

`apps/server` (`@mp/server`, NodeNext ESM, run with `tsx`): Express serves `apps/web/dist`, `/healthz`, `/api/pairing-origin` (LAN origin for the QR) and the `/ws` signaling WebSocket. Default port 9443 (ironman keeps 8443). HTTPS only when `TLS_CERT` and `TLS_KEY` are set (bound to `LAN_HOST`, which must be a private IPv4, else `0.0.0.0` with a warning); otherwise plain HTTP on `127.0.0.1`. Security: exact-match Origin allow-list for the socket, CSP and other headers, per-connection token-bucket rate limit, per-IP connection cap, 128-bit room tokens compared in constant time, room TTL (`ROOM_TTL_SECONDS`, default 300), log redaction (tokens, SDP and ICE are never logged). The signaling protocol (`packages/shared/src/protocol.ts`, zod, versioned) is a plain source folder imported by relative path from both the server and the web app (there is no workspace package for it).

Pairing flow: the host page (`/play/setup`, phone card) opens `/ws`, sends `create_room` and shows a QR for `https://<LAN IP>:9443/camera#token=...` (token in the fragment, never sent to the server in a request line). The phone opens it, joins with the token (the token is the authorization, so no approval click), the host creates the WebRTC offer (recvonly video, no STUN/TURN: LAN host candidates only), the phone answers with its camera track. Frames become a `RemoteVideoFrameProvider` owned by `activeConnection`, one instance for the whole connection; when the phone drops and rejoins the new stream is swapped in, so tracking keeps its subscription. Expired rooms and lost sockets are renewed automatically; the playground shows the current QR while the phone is away. The server keeps a room for 120 s after its host's socket dropped, a paired phone is known by its own secret, and another phone is asked about on the screen: see `commercial-edition/MOTION_CORE_IMPROVEMENTS.md`, "Pairing and recovery (browser)".

Sources: `'webcam'` (local getUserMedia, owned and stopped by the caller), `'phone'` (the active connection's provider, never stopped directly; the playground disposes the connection when it closes) and `'mock'` (`?mock=1`, scripted hands, no video). All real sources feed the same motion-core pipeline. `docs/phone-camera.md` has the owner how-to. Zod runs with `jitless` (`zodConfig.ts`, first import in `main.ts`) so its `new Function` probe does not trip the CSP.

### Phone-side tracking

- Protocol (`packages/shared/src/protocol.ts`): host `track_request { task: body | hand | off }`; phone `track_status { task, state: starting | running | unavailable | stopped, reason?, hz? }` and `track { task, seq, t, w, h, ms, n, wl, d }`. `d` is `trackCodec.ts`: Int16 little-endian, scale 1e4, base64, with optional world points and handedness; max 1400 chars. The server relays the three types only inside a paired room, role-checked, with a separate token bucket (`TRACK_RATE_LIMIT_DEFAULTS` 35/s, burst 50) inside the total per-connection budget.
- Phone (`transport/session.ts` phone side, `input/phoneTracker.ts`): `createPhoneTracker` runs `createDetectionPipeline` on the local camera stream. Nothing is sent during a 2 s warm-up; under 10 Hz after it, or no model, reports `unavailable` and video resumes. While `running`, the video sender is paused (`PhonePeer.setVideoPaused`, `replaceTrack(null)`), sends go through a token bucket (30/s on average, bursts of 3, so camera timing wobble drops nothing) and are skipped when the socket buffers more than 1 kB (about one message). Body messages carry only the 13 `BODY` joints (x, y, visibility) and 3D points for shoulders, elbows and wrists (`TRACK_BODY_JOINTS`, `TRACK_BODY_WORLD_JOINTS`; protocol v2).
- Direct link: the host's `HostPeer` opens one WebRTC data channel (`TRACK_CHANNEL_LABEL`, unordered, `maxRetransmits: 0`) beside the video. While it is open and holds under 1 kB, the phone sends each `track` message there instead of through the server (no server trip, no TCP wait for a lost packet); otherwise it uses the relay as before, with the same `seq` numbering. The host validates direct messages with `parseTrackMessage` and the same paired/task/state checks as relayed ones. The peer is LAN only (no STUN), so across networks everything goes through the relay. On a TV (`movesOnly`) the peer is data-only (no video transceiver; the phone answers without attaching its camera), local is retried every 15 s while relaying, and a ping/pong on the channel measures round-trip/jitter (`transport/localLink.ts`). `PhoneTrackingStats.directShare`, the setup-screen mode line (EN/TA) and the HUD backend `phone-direct` show which way results come.
- Host (`transport/session.ts` host side, `input/phonePipeline.ts`): `createPhonePipeline` switches between `phone` (decoded track messages) and `video` (lazily created local pipeline on the WebRTC stream). Late or duplicate `seq` values are dropped. `RemoteClock` (`motion-core/tracking/remoteClock.ts`) maps the phone's capture time onto the host clock (lowest offset over 5 s, strictly increasing) so `BodyMotion`, the One Euro filter and `AimGlide` see the real frame spacing. A WebRTC failure while the phone tracks keeps the session streaming over signaling.

## Delegate auto-selection and reach lead-in (T9)

- `createTrackingBackend` honours `delegateMode` (`auto` | `gpu` | `cpu`; the web app maps `?delegate=`, motion-core never reads the location). In `auto` a `BenchmarkBackend` runs the first detections on GPU, loads the CPU landmarker in the background, runs the same number on CPU and keeps the faster median (GPU on a tie within 10 %). `delegateReport` (delegate, reason `benchmark|override|fallback`, both medians) is exposed through `TrackingStats` to the HUD and the remote diagnostics log. Restarts reuse the decision.
- Parallel trackers: `parallelism` (web app: 2 on 8+ cores, else 1; `?trackers=1..4` overrides). Extra trackers are CPU only and start after the benchmark has decided on CPU; with two, CPU is chosen unless GPU is more than twice as fast. A tracker that fails to start is dropped. Each result takes as long as before (latency is not lower), but twice as many frames are tracked. A result that finishes after a newer one was delivered is dropped (`late`).
- `AimGlide` (render side) times motion by capture time (`HandView.sampledAt`) plus the average delay, because results do not arrive evenly.
- `ReachCalibrator` phases: `get_ready_high`, `high`, `get_ready_low`, `low`, `done`, `failed` (`hands_not_seen` | `range_too_small`). Lead-in samples are ignored and capture counts only while both hands are visible. Config: `calibration.reachLeadInMs`, `reachCaptureMaxMs`.

## Body tracking (`packages/motion-core/src/body/`)

The main input for games. Camera frames -> `tracking/pipeline.ts` (shared with hands; `task: 'body'` loads `/models/pose_landmarker_lite.task`) (with `torsoColor`, each body also gets its shirt's coarse colour, read from the picture the model saw) -> `PlayerLock` (+ `RoiTracker` dynamic crop while locked) -> `BodyMotion` -> `BodyFrame { state, events }`. Full details and controller-grade hardening rules are in [`motion-core.md`](motion-core.md).

- Several people (`body/playerLock.ts`): the pose model looks for `tracking.numPoses` bodies (2: the player and one other, so the player's own tracking survives someone in the picture). The phone sends up to `TRACK_MAX_DETECTIONS.body` (2) bodies, so webcam and phone go through the same choice on the computer. `PlayerLock` follows one person by path, torso size, build and shirt colour (`body/personMatch.ts`, distances in that person's torso lengths). Unlocked (title and end screens), someone else takes over by holding a hand up for `raiseSwitchMs` or when the player has been gone `switchAfterMs`; a takeover measures the new player from scratch. `GamePage` locks it from the countdown until the round ends, in every game alike: only the player is followed, and while it is not sure who that is the round stands still and then pauses. The player has an id for the session (`body/playerIdentity.ts`), and the next game's lock takes them over (`game-kit/src/player/store.ts`). How they are taken back, the limits and the simulated numbers are in [`commercial-edition/PLAYER_LOCKING_DESIGN.md`](commercial-edition/PLAYER_LOCKING_DESIGN.md). Each extra pose costs model time, and with fewer people in view than `numPoses` MediaPipe keeps running its person detector every frame; with `numPoses: 1` the lock still refuses anyone else, it just cannot see the player while the other person is tracked.

- Units: 1 = the player's torso length. The player stands still for `readyMs`; spot, height and torso are measured (`body/standStill.ts`), then everything is relative to that. Slow, late, uneven and slightly shaky readings only make that take longer: a gap counts as at most 400 ms of standing, one odd reading is left out, and more sway is allowed the longer it takes. When it still does not finish, `BodyState.trouble` says why (`moving`, `hidden`, `slow`); `CameraHelp.vue` shows the bar and the reason on every start screen.
- Readings carry the time the picture was taken and arrive later (`DetectionFrame.arrivedMs`). Silence is counted from the arrival: counting from the picture made a phone whose readings are 0.4 s old lose its player at every tick, and "hold still" never finished.
- Inside the Android app with its own camera, one chip draws the game and runs the pose model. When the newest reading is over 330 ms old for 3 s (`stage/trackerShare.ts`), the picture settles on the lightest tier at 20 frames a second while waiting and 30 while playing. A TV with a phone as its camera never does this.
- Mirrored once, in `BodyMotion`: the player's right is screen right.
- `events`: `dodge` (side), `jump`, `duck`, `punch` (hand, direction), `kick` (leg: one foot quickly above the other, so both feet must be in view). Separate enter and exit levels give one event per movement; `sequence` increases by one.
- `state`: continuous values for steering (`sideways`, `lean`, `rise`, `drop`, `arms`, `legs`), flags (`dodging`, `airborne`, `ducking`), `hint` for the player, and smoothed `joints` in logical 1280x720 space, the same size whatever the distance. `skeleton` (when the pose model's 3D points are there) is the whole body in metres in the player's own directions, for a character that copies the player.
- Punches use the model's 3D points, because an arm moving towards the camera hardly moves in the picture.
- A player who steps aside and stands still there for `asideHoldMaxMs` gets a new standing spot (by the hips, so a held lean stays a dodge).
- A few missed frames are ignored (`lostMs`); after `forgetMs` the next person is measured again. Turning the phone also measures again.
- Early triggers (`earlyTriggers`, on by default): a dodge, jump, duck, punch or kick also counts once it is past its early level and still moving that way fast (a line fit over `speedWindowMs` 100 ms), so quick moves fire before they finish. The early dodge, jump, duck and kick levels sit above their exit levels, so one movement stays one event. No early duck within 500 ms of landing a jump. Synthetic-skeleton simulation: 10-45 ms sooner per move at 30 results/s, no extra false moves.
- Short punches are found as the arm turns back; a straight one at the camera by a quick elbow rise at steady fist height. Kicks use feet and knees, relative to the player's own stance.
- `state.raised`: a hand held above the head, the hands-free "yes".
- `GameSession` (`body/session.ts`): the round flow every game uses, driven once per rendered frame: `ready -> countdown -> playing -> finished`, with `paused` when the player leaves the view. A hand held up for `holdMs` starts, continues and plays again; it must come down before it counts again. Games that decide their own end use `roundMs: Infinity` and `finish()`.
- Tunables: `body/config.ts`. The diagnostics log records every move and the peak values per second for tuning.
- Web: `input/bodyCamera.ts`, `body/bodyFigure.ts`, `pages/GamePage.vue` (all in the game kit).
