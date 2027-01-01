# `@mp/motion-core`

Game-agnostic, framework-free motion tracking engine (no Vue, Babylon, or DOM dependencies in pure modules). All video stays on the player's device; nothing is stored on disk or uploaded.

See [`architecture.md`](architecture.md) for the platform-wide data flow, stage rendering, signaling server, and phone camera pairing.

---

## Goals

1. **Controller-like responsiveness** — fire fast moves at onset via `earlyTriggers`, keep zero backlog in `FrameScheduler`, preserve capture-clock spacing with `RemoteClock`.
2. **Zero double actions** — hysteresis + return-to-neutral opposite-dodge lock + landing-crouch duck lock + multi-frame soft punch re-arm.
3. **Zero wrong actions** — low-latency One Euro filtering on control scalars, burst-safe velocity slopes, confidence gating on early triggers, symmetric two-hand upward `SET` guard, and squat-vs-kick arbitration.
4. **Crowd-proof focus locking** — `PlayerLock` + dynamic ROI cropping + privacy-safe torso colour signatures (`appearance.ts`) + `MultiPlayerLock` for 1–4 simultaneous player slots.

---

## Module Map (`packages/motion-core/src/`)

| Path | Responsibility |
| --- | --- |
| `tracking/frameScheduler.ts` | Zero-queue scheduler (`capacity` in-flight inferences, adaptive Hz/resolution, stall guard, arrival-clock skew guard, optional aspect-preserving ROI cropping + unmapping). |
| `tracking/pipeline.ts` | `createDetectionPipeline` (shared by body and hand models) with worker restarts and `knownReport` reuse. |
| `tracking/landmarkerClient.ts`, `delegateSelect.ts`, `parallelBackend.ts` | GPU vs CPU auto-benchmark on non-empty frames, parallel CPU workers, and `CpuTrackerTrial` thermal retirement on phones. |
| `tracking/remoteClock.ts` | 5 s sliding-minimum offset mapper for browser-paired phone `track` messages; `mapIfFresh` drops packets > `120 ms` late. |
| `body/config.ts` | All body tracking, smoothing, early-trigger, and arbitration tunables (`defaultBodyConfig`). |
| `body/bodyMotion.ts` | Converts normalized body landmarks into mirrored torso-unit state and exactly-once moves (`dodge`, `jump`, `duck`, `punch`, `kick`, optional `swing`). |
| `body/standStill.ts` | Resilient stand-still calibration tolerating slow, late, uneven, and shaky phones (`trouble: 'moving' \| 'hidden' \| 'slow'`). |
| `body/playerLock.ts` | Single-player focus lock using shoulder position, velocity path cost, torso size, home-spot recovery, overlap holds, and optional torso colour signatures. |
| `body/playerIdentity.ts` | `PlayerIdentity` (made-up id, shirt colour, size, build, spot) and what it learns from readings that surely show the player. |
| `body/personMatch.ts` | How two bodies are compared; shared by both locks. |
| `body/appearance.ts` | Pure, privacy-safe in-memory torso colour signature (8-bin hue histogram + chromaticity + neutral luminance) with `extractTorsoAppearance`, `blendAppearance`, `appearanceDistance`. |
| `body/roiCrop.ts` | Dynamic aspect-preserving crop around a locked player (`computePlayerRoi`, `unmapDetectionFromRoi`, `RoiTracker`). Smoothly widens back to `FULL_ROI` when the player is temporarily lost. |
| `body/multiPlayerLock.ts` | Who is who among `1..4` players at once; says `mixed` instead of guessing. |
| `body/twoPlayers.ts` | Two seats with their own calibration, moves and half of the screen, and their round. |
| `body/pairScore.ts`, `body/pairMeter.ts` | Points for two; counting crossings and unsure moments. |
| `body/skeleton.ts` | Camera-tilt-compensated 3D body skeleton for mirror-dance characters (`Dance Twin`, `Brain Jump`). |
| `body/swing.ts`, `body/bat.ts` | Two-handed 3D cricket swing detector (adapts down to 2–8 Hz cameras) and real bat/stick tracking state. |
| `body/session.ts` | Pure `GameSession` round state machine (`ready → countdown → playing → paused → finished`). |
| `body/index.ts` | `createBodyTracking`: wires pipeline, `PlayerLock`, `RoiTracker`, `BodyMotion`, and late-reading silence offset (`nowMs - lateMs`). |
| `oneEuro.ts`, `predict.ts` | Adaptive One Euro filters (`1D`/`2D`) and capped velocity look-ahead for hand aim. |

---

## Hardening Rules in `BodyMotion`

Key tunables in `packages/motion-core/src/body/config.ts`:

| Tunable | Default | Purpose |
| --- | --- | --- |
| `signalSmoothing` | `{ minCutoffHz: 3.0, beta: 8.0, dCutoffHz: 1.5 }` | High-cutoff One Euro smoothing applied to `sideways`, `rise`, `drop`, arm extension, and leg lift before threshold and slope checks (previously only drawn joints were smoothed). |
| `minSlopeSpanMs` | `25 ms` | Prevents worker bursts or `RemoteClock` `+0.01 ms` clamps from dividing tiny jitter by near-zero `dt` and firing fake early moves. |
| `maxSlopeGapMs` | `250 ms` | Keeps the newest 2 samples in `RecentValues` even when camera gap exceeds `speedWindowMs` (`100 ms`), so `< 10 Hz` cameras still receive early triggers. |
| `earlyMinVisibility` | `0.6` | Aggressive early triggers require crisp landmarks; blurry frames fall back to safer full `enter` thresholds. |
| `oppositeDodgeLockMs` | `320 ms` | Blocks opposite-side *early-trigger* dodges after returning inside `dodgeExit` (neutral), stopping snap-back overshoot from firing `dodge:right` → `dodge:left`. Deliberate full cross-overs (`dodgeEnter: 0.40`) still fire immediately. Shared `'dodge'` cooldown key (`moveCooldownMs: 200 ms`). |
| `landingDuckLockMs` | `350 ms` | Suppresses **both** early and full `duckEnter` triggers right after landing from a jump so deep landing crouches never trigger false ducks. |
| `punchRearmFrames` / `punchHardRearm` | `2` / `0.15` | Soft re-arm requires 2 consecutive folded frames (blocks single-frame `z`-depth flicker doubles); a clear recoil drop (`>= 0.15` or `<= punchFolded - 0.04`) re-arms immediately for crisp rapid double punches. |
| Symmetric `SET` guard | `oExt >= punchEarly && otherAbove > 0.15` | Order-independent current-frame check: raising both arms upward together (Wall Volley `SET` or hands-free start gesture) suppresses false `punch: up` events. Single-arm uppercuts still fire normally. |
| Squat-vs-kick arbitration | `airborne \|\| ducking` | Suppresses new kicks during jumps or deep squats (asymmetric knee bends). |

---

## Focus Locking & Crowd Handling

### 1. Dynamic ROI Cropping (`body/roiCrop.ts`)
- Enabled automatically in `createBodyTracking` when `lockPlayer()` is called (opt-out with `roiLock: false`). Disabled by default when `motion.batting` is `true` so wide side-on bat swings are never cropped.
- Updates `RoiTracker` using the **arrival clock** (`arrivedMs ?? timestampMs`), matching `FrameScheduler`'s `roiProvider` clock so slow inference (`> 250 ms`) never prematurely widens the crop.
- `FrameScheduler` preserves the crop's real pixel aspect ratio when resizing into the inference box and transparently unmaps returned landmarks back to full-frame `[0..1]`.
- If the locked player disappears, `RoiTracker` holds the crop briefly (`expandAfterMs: 250 ms`) then smoothly expands back to `FULL_ROI` (`fullAfterMs: 900 ms`) so they can never get trapped outside the crop.

### 2. Privacy-Safe Torso Appearance (`body/appearance.ts`)
- With `backendOptions.torsoColor`, `tracking/landmarkerTask.ts` reads 64 pixels of every body's shirt from the very picture the model saw (scaled to 96 px), in every reading. Webcam, phone video and the browser phone that tracks by itself all use this; the Android app does the same sums in `TorsoAppearance.java`. Both are checked against one file of numbers, `android/app/src/test/resources/torso-colours.txt`.
- Hue bins and the line between grey and coloured are soft, so a small change of light is a small distance. `compareColour` answers `same`, `different`, `unclear` or `unknown`; no colour is `unknown`, never a match.
- **Privacy**: the pixels live only inside the call, in a reused buffer; only 13 numbers leave it, in memory. Nothing is saved, logged or uploaded.
- What `PlayerLock` does with it is in [`commercial-edition/PLAYER_LOCKING_DESIGN.md`](commercial-edition/PLAYER_LOCKING_DESIGN.md).

### 3. Multi-Player Focus Lock (`body/multiPlayerLock.ts`)
- Pure `MultiPlayerLock`: `1..4` players at once. Before a round the place decides (`zones`), during it the person. Two people who could have been exchanged are told apart by what they look like or not at all: then both are `mixed`, and nobody is followed.
- `TwoPlayers` puts two seats on it: own calibration, moves, half of the play space, and the round. Design, numbers and what has to be measured first: [TWO_PLAYER_ARCHITECTURE.md](commercial-edition/TWO_PLAYER_ARCHITECTURE.md).
- No game uses either. The test page is `/lab/two`.

---

## Live vs. Not-Yet-Wired Paths

| Input Path | `BodyMotion` Hardening | `PlayerLock` | `RoiTracker` | Live `appearance` Sampling |
| --- | --- | --- | --- | --- |
| Local webcam (`game-kit`) | Active | Active | Active (except `batting`) | Active (`torsoColor`) |
| Paired browser phone — video fallback | Active | Active | Not yet (the game's own pipeline does not get the crop) | Active (`torsoColor`) |
| Paired browser phone — `track` messages | Active | Active | N/A (phone tracks) | Active (the phone sends the 13 numbers, when its page was opened with `torso=1`) |
| Android native (`CameraX` + `PoseTracker.java`) | Active | Active | N/A (native tracks) | Active (`TorsoAppearance.java` → `nativeApp.ts`) |

---

## Tests

- `packages/motion-core/test/bodyMotion.test.ts` — baseline move, calibration, early-trigger, and placement tests
- `packages/motion-core/test/controllerFeel.test.ts` — dodge overshoot, slalom, jump landing duck, burst timestamp jitter, 7 Hz early triggers, blurry visibility gating, noisy depth-dip punch, rapid double punch, squat vs. kick
- `packages/motion-core/test/focusLock.test.ts` — torso appearance separation, `PlayerLock` bystander rejection, ROI crop/unmap/auto-expand, `FrameScheduler` aspect-preserving crop, `MultiPlayerLock` 2-player zone claim & crossing
- `tests/unit/allGamesMotion.test.ts` — all 5 existing games (`skybound`, `wall-volley`, `cricket`, `dance-twin`, `brain-jump`) driven through `BodyMotion` + `PlayerLock` + `RoiTracker` with exact `bodyCamera.ts` configs
- `tests/unit/shirtColour.test.ts` — the shirt's sums against the file shared with the Android app, and small changes of light
- `packages/motion-core/test/playerScenarios.test.ts` — made-up people in a made-up room (`fixtures/people.ts`): crossings, spectators, leaving and returning, at 7, 15 and 30 readings a second

All thresholds remain first/synthetic-tuned values; physical webcam, phone, TV, Wi-Fi jitter, and live-crowd checks still require an on-device pass with `DIAG_LOG` (see `.agents/skills/motion-lag/SKILL.md`).
