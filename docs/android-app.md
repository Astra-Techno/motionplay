# Android app (native tracking)

The Android app in `android/` is the same app a MotionPlay TV box would run. It lets you
measure real native tracking speed on an Android phone before buying box hardware.

- The web games are bundled in the APK and served offline at
  `https://appassets.androidplatform.net/` (a secure origin: no certificates, no server).
- The app opens the camera with CameraX and runs MediaPipe Pose Landmarker
  (`pose_landmarker_lite.task`, 2 bodies, confidence 0.3, the same settings as the web
  tracker) natively. Video never leaves the device.
- Each tracked camera frame goes to the page as one message through `MotionPlayNative`
  (androidx.webkit `addWebMessageListener`, allowed only for the app's own origin). The
  page uses those poses instead of the browser tracker (`packages/game-kit/src/input/nativeApp.ts`),
  so the games do not change.

## Build

The APK is built by GitHub Actions (`.github/workflows/android.yml`) on every push that
touches the app or the games. Download `motionplay-debug-apk` from the run's Artifacts
(sign in to GitHub), unzip it and install `app-debug.apk` on the phone (allow installs
from your browser or file manager when Android asks).

Locally, with the Android SDK (platform 36) and JDK 17 or newer:

```sh
npm ci
npm run setup:assets
npm run build
npm run android:assets   # copies the web build and the pose model into the app
cd android && ./gradlew assembleDebug testDebugUnitTest
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

The debug app is called MotionPlay and has the id `com.astratechno.motionplay.debug`.
Every build of main also replaces `motionplay-debug.apk` on the `android-latest` release page.
Every push to another branch (a pull request) replaces `motionplay-preview.apk` on the
`android-preview` release page instead, so a change can be tried before it is merged.
All builds are signed with the same test key (`android/app/debug.keystore`, the standard
Android debug key settings; it is not a secret), so a new build installs over the last one.
Builds made before 2026-12-23 09:00 UTC used a different key each time: uninstall such a
build once before installing a newer one.

## Using it

1. Open MotionPlay and allow the camera.
2. Stand the phone (landscape) where its selfie camera sees your whole body, about 2 to 3 m
   away, and mirror its screen to the TV (Cast / Smart View) or use a USB-C to HDMI cable.
3. Pick a game. In the app there is no camera choice: the phone's camera is used.
4. Party mode asks for the microphone the first time it asks a player's name (Allow on the
   phone). Speech recognition and text to speech are the phone's own; the app keeps no sound.

Remote or keyboard: arrows move, OK presses Enter, Back goes back, Menu or Info shows or
hides the overlay, the red key switches camera. On a touch screen, use the overlay's Hide,
Stats and Camera buttons. Camera order: a USB camera (TV box), the selfie camera, the back
camera.

## The overlay

| Line | Meaning |
| --- | --- |
| `poses/s` | Camera frames the model finished in the last second (the tracking rate) |
| `model GPU 18 ms (p95 25)` | Model time per frame on the chosen delegate, median and 95th percentile |
| `prep` | Turning the camera frame into an upright picture for the model |
| `GPU 18 / CPU 26 ms faster` | The start-up benchmark: 30 frames with a body on each; GPU stays unless CPU is more than 10 % faster |
| `camera->pose ready` | Sensor capture time to the pose being ready in the app |
| `camera->game` | Sensor capture time to the pose arriving in the game page (measured by the page on the same device clock) |
| `game fps` | Frames the game page draws per second |
| `clock` | Which clock the camera timestamps use (`realtime`, `uptime`; `arrival` means delays are not measurable on this device) |

Not included in `camera->game`: the time the game takes to draw the move, the screen's own
delay and any screen-mirroring delay to the TV. Those add to what you feel.

## What to measure on a phone

1. Open Skybound and stand in view for 30 seconds after the benchmark line says `faster`.
2. Note `poses/s`, the model ms (median and p95), `camera->game` (median and p95) and
   `game fps`, and which delegate won with both numbers.
3. Do the same with the phone mirrored to the TV, and say how the moves feel there.

As a rough guide: 25 or more poses/s with `camera->game` under about 80 ms should feel
smooth; under 15 poses/s will feel late on fast moves.

## Limits

- MediaPipe's Android API offers GPU and CPU only. NNAPI and NPU (the RK3588's NPU on the
  box) need another runtime (TFLite with NNAPI, or Rockchip RKNN) and are not used yet.
- Only body tracking runs natively. The hand page (`/playground`) is not linked and would
  not get native hands.
- Phone pairing is hidden in the app: it tracks its own camera.
- Only ARM phones and boxes (arm64-v8a, armeabi-v7a); x86 emulators are left out to keep the APK small.
- The WebView must support `WEB_MESSAGE_LISTENER` (Android System WebView 82 or newer).
