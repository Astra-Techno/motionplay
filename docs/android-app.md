# Android app (native tracking)

The Android app in `android/` is the same app a MoveNWow TV box would run. It lets you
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

The debug app is called MoveNWow and has the id `com.astratechno.motionplay.debug`.
Every build of main also replaces `motionplay-debug.apk` on the `android-latest` release page.
Every push to another branch (a pull request) replaces `motionplay-preview.apk` on the
`android-preview` release page instead, so a change can be tried before it is merged.
The StartupTN branch has a download of its own, `motionplay-startuptn.apk` on the
`android-startuptn` release page. It has the same id and key as the main app, so it installs over
it and back, and it replaces none of the other downloads.
The learning branch builds with `./gradlew -Plearning`: an app called **MoveNWow Learning (test)**
with the id `com.astratechno.motionplay.learning.debug` and its own icon, which sits beside
MoveNWow instead of replacing it. It has its own download, `motionplay-learning.apk` on the
`android-learning` release page. On a TV its QR code opens the phone's usual MoveNWow as the
camera, so the phone needs nothing new. Close the other MoveNWow on the TV first: a phone that
looks for a TV by itself may otherwise find that one.
The boxing branch does the same with `./gradlew -PringRivals`: **Ring Rivals (test)**,
`com.astratechno.motionplay.ringrivals.debug`, `motionplay-ring-rivals.apk` on the
`android-ring-rivals` release page (see `docs/ring-rivals.md`).

### Builds

| Property | What it builds |
| --- | --- |
| none | The free app, as above |
| `-Plearning`, `-PringRivals`, `-PpaintWorld` | The learning, boxing and painting test apps |
| `-Pcommercial` | The Commercial Edition: id `com.astratechno.motionplay.commercial` (`.debug` for the test build), name **MotionPlay Commercial (test)**, blue icon. Its phone link takes only phones that scanned the TV's code, so **both devices need this app**. Every build has a higher version number (minutes since 2026) |
| `-Pcommercial … assembleRelease` | The one to sell, signed with the owner's own key; stops with the reason when something is missing. See `docs/commercial-edition/DEPLOYMENT_GUIDE.md` |
| `-Pstore` (with any of them) | For app stores: no Update button, no permission to install apps |

The product's name stands in `android/gradle.properties` (`productName`); only the folder for
saved clips, Movies/MotionPlay, has its own.
`.github/workflows/commercial.yml` builds the commercial test app from its own branch and puts
`motionplay-commercial.apk` on the `android-commercial-test` page. In this workflow and in `android.yml` one job
builds, with no right to write, and another one publishes; `android-latest` waits for the **Checks** of the
same commit. The Gradle download has no pinned checksum yet: take `distributionSha256Sum` from
gradle.org/release-checksums and add it to `gradle-wrapper.properties`.

All test builds are signed with the same test key (`android/app/debug.keystore`, the standard
Android debug key settings; it is not a secret), so a new build installs over the last one.
Builds made before 2026-12-23 09:00 UTC used a different key each time: uninstall such a
build once before installing a newer one.

Paint Your World has a workflow of its own, `.github/workflows/paint-your-world.yml`. Every push to
its branch builds with `./gradlew -PpaintWorld`: **Paint Your World (test)**, with the id
`com.astratechno.motionplay.paintworld.debug`, which sits beside MoveNWow. Its download is
`motionplay-paint-your-world.apk` on the `android-paint-your-world` release page, and it writes to
no other page.

## Using it

1. Open MoveNWow and allow the camera.
2. Stand the phone (landscape) where its selfie camera sees your whole body, about 2 to 3 m
   away, and mirror its screen to the TV (Cast / Smart View) or use a USB-C to HDMI cable.
3. Pick a game. In the app there is no camera choice: the phone's camera is used.
4. Party mode asks for the microphone the first time it asks a player's name (Allow on the
   phone). Speech recognition and text to speech are the phone's own; the app keeps no sound.

Remote or keyboard: arrows move, OK presses Enter, Back goes back, Menu or Info shows or
hides the test numbers, the red key switches camera. On a phone or tablet the **Use as TV
camera** and **Switch camera** buttons are at the bottom left between games; press and hold
either one for the test numbers. Camera order: a USB camera (TV box), the selfie camera, the
back camera.

## A phone as the TV's camera

On a device with no camera (an Android TV), the game shows **No camera on this TV. Use your
phone as the camera** with a QR code, instead of stopping at "No camera found". The phone
runs this same app: it tracks the players with its own camera and sends the TV only the
body points over the home Wi-Fi. No server, no internet and no video.

1. Install the same build of the app on the TV and on the phone, and put both on the same
   Wi-Fi (not a guest network that keeps devices apart).
2. On the TV open Skybound and press Play. The QR code appears.
3. Scan it with the phone's camera app. The phone's browser opens the TV's small page; tap
   **Open MoveNWow**. The app opens on the phone in camera mode and connects to the TV,
   and the game on the TV starts by itself.
4. Stand the phone sideways near the TV, front camera facing the players, 2 to 3 m away.
   Keep the phone's screen on. **Stop** (or Back) on the phone ends camera mode.

The phone's screen shows the live camera picture (like a mirror for the front camera) with
the tracked body drawn on it, and a big sign in the same colour as the picture's edge:

| Sign | Meaning |
| --- | --- |
| Blue, **STARTING** | The camera is opening or the model is loading; no picture yet |
| Green, **CAMERA ON**, `1 player seen` | Pictures arrive and the player is in them |
| Yellow, **CAMERA ON**, `Nobody in view` | Pictures arrive, nobody is in them |
| Red, **CAMERA OFF** | Camera not allowed, an error, or no picture for 3 seconds; **Allow camera** or **Try again** |

The picture is the very one the tracker worked on (`PoseTracker.Listener.onPicture`, after the
pose was sent), so it adds no second camera stream, runs at the tracking rate and never leaves
the phone. `CameraHealth.java` decides the sign (unit tested), `CameraPanel.java` and
`CameraPreviewView.java` draw the screen. `moves/s sent` is on it only while the test numbers are switched on.

Without scanning: open the app on the phone and tap **Use as TV camera** at the
bottom left. A phone that was this TV's camera before connects by itself, also when the TV has
another address now. Otherwise it waits a moment for all TVs to answer and shows them; the free app
takes a single one at once, as before. Or type the address the TV shows. The commercial app connects
only to a TV whose code was scanned once.

**One phone at a time.** While a phone is connected no other one can take its place: a second phone
says **already uses another phone as its camera**. A phone that went silent keeps its place for ten
seconds; only somebody who scans the code on the TV can take over sooner. To change phones, open
**Settings → Use another phone** on the TV and press **Let (phone) go**. The phone that was let go
must scan again.

How it works (`PhoneCameraHost.java` on the TV, `TvCameraSender.java` on the phone,
`LinkProtocol.java`, `LinkV2.java`, `LinkSession.java`): the TV listens on UDP and TCP port 47821. The
phone sends one UDP packet per tracked frame (Int16 points, about 1.1 kB for two bodies with world points);
lost packets are not resent, the next pose replaces them. The TV pings the phone every half
second; the round trips line up the two clocks (`ClockSync.java`), so the game's
camera-to-game delay includes the Wi-Fi. The TCP port serves only the QR code's page, which
opens the app with `motionplay://link?h=<TV address>&p=<port>&k=<secret>` (or offers the download).

**Who may be the camera** (link version 2). The code on the TV holds a random secret after the `#`, a
part of an address that a browser keeps to itself, so it never goes over the Wi-Fi. Phone and TV prove
to each other that they have it (HMAC-SHA256) and make new keys for every connection (HKDF); from then
on each packet is encrypted and signed (AES-GCM) with a counter. Somebody else on the Wi-Fi can't
read the body points, send moves, disconnect the phone or repeat what they recorded. The secret works
for one phone; then the TV shows a new one. Both sides keep the key made from it (`Pairings.java`, in
the app's private files), which is why reconnecting needs no scanning. Limits: the small page itself
comes over plain http, so somebody who can change traffic on that Wi-Fi could swap it while a phone
loads it; and everybody can see that a MotionPlay TV is there. The free app also still speaks the
older version 1, without any proof, for phones and TVs with an older app; the commercial app does not.

While the TV shows its menu the phone looks only twice a second, and it rests too while its TV is
away. In standby the TV closes its ports; the phone comes back by itself.
The TV's test numbers show `phone camera <state> <phone> poses/s, clock offset, rtt`.

Not with the phone camera yet: party photos of the players (the photo comes from the TV's
own camera), and choosing which camera on the phone (the order is USB, front, back;
**Switch camera** on the phone's screen).

## When something goes wrong on the TV

- **The games' process dies** (no memory, a graphics driver crash): the app stays, shows the same page
  again and tells it `restarted`. A second time within two minutes it opens the menu, a third time it
  waits for a person (`RestartGuard.java`).
- **Android System WebView is missing or older than 92:** a screen says so, with the version and an
  **Update** button, instead of a black picture (`WebViewCheck.java`). Such a phone can still be a TV's
  camera.
- **Android closed the app in the background:** the page comes back, and a phone that was a TV's camera
  is one again.
- **No camera:** a TV without one never asks for the camera permission; the code for the phone appears.

None of this has been seen on a real device yet.

## What the page and the app say to each other

The messages are listed at the top of `packages/game-kit/src/input/nativeApp.ts`. The app answers the
page's `hello` with `app`: its id, build, and in `can` the messages it understands, so a page can ask
before it uses one. Older apps do not answer.

**Storage that survives pulling the plug** (`NativeStore.java`, `StoreRules.java`; for the page
`packages/game-kit/src/store/native.ts`): a small SQLite database, answered only after the data is on
the disk. `put`, `get`, `del` and `list` by name and key, up to 256 kB a value. Names that begin with
`log.` can only be added to; each entry carries the hash of the one before (`LedgerChain.java`), so a
changed or missing one shows. What belongs to `licence`, `money` and `native` is written by the app
only. A file that can't be read is put aside, not deleted. "Clear data" and uninstalling delete it all.

**What the page may load:** only files in the app. It gets the same Content-Security-Policy as from
the server (`WebAssetHandler.java`).

**Voice and privacy:** the device's own speech service listens to the spoken names. On most devices
that is Google's, and it may send the sound to Google. For a venue, tell people or leave it off.

## The test numbers

Hidden by default, so players never see them; the choice is remembered on the device. Menu or
Info on the remote shows them, and so does a long press on a camera button on a phone.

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

0. Show the test numbers (above).
1. Open Skybound and stand in view for 30 seconds after the benchmark line says `faster`.
2. Note `poses/s`, the model ms (median and p95), `camera->game` (median and p95) and
   `game fps`, and which delegate won with both numbers.
3. Do the same with the phone mirrored to the TV, and say how the moves feel there.

As a rough guide: 25 or more poses/s with `camera->game` under about 80 ms should feel
smooth; under 15 poses/s will feel late on fast moves.

## Camera rate, heat and reconnecting

- `FpsChoice.java`: every game asks the camera for at least 15 pictures a second; without that a dim
  room makes some cameras take 7 long, smeared ones. A room too dark for 15 gives the camera its
  own rate back.
- `DeviceHealth.java` counts the camera's own pictures, notices a dark picture and Android's heat
  status, and tells the page once a second (a phone tells its TV). A hot device follows at an even,
  lower rate instead of an uneven one. The page turns this into one sentence for the player
  (`packages/game-kit/src/input/cameraHealth.ts`).
- The quicker of GPU and CPU is remembered for this install of the app, and a clearly slower one is
  given up early.
- A phone that lost its TV looks for it by the TV's own number when its address changed (by name when
  the TV has an older app).
- The TV's clock may jump when it gets the time from the internet: silence is measured with a clock
  that never does, and the two clocks are then compared anew.

Tested with numbers in unit tests. **Not confirmed on a real device.**

## The Update button

When the main app on the `android-latest` page is newer than the one on the device, the menu shows
**Update ready** at the top right (one press Up on the remote, then OK). Settings, **App** always
leads to the same page. There: **Update now**, a progress bar, and Android's own installer, which
asks once more. The first time Android also wants its switch **Allow from this source** for
MoveNWow; the page opens that setting, and the update goes on by itself after Back. Scores and
settings stay.

- **Which is newer:** every GitHub build carries the time it was made (`BuildConfig.BUILD`, from
  `-PbuildTime`). Android's `versionCode` stays 1 on purpose: Android refuses a lower number, and
  test apps and older apps must still install over a newer one.
- **The version people see:** 1.0, 1.1 ... 1.9, 1.10 (owner's choice). Each build of main takes the next
  one by itself: `scripts/app-version.sh` goes on from what the `android-latest` page says, so nobody
  edits a file and a build that failed uses no number up. It is the app's `versionName` (Android's own
  page about the app), and stands in the release notes, in `motionplay-version.txt` and on the
  website. Nothing compares it. Every other build has the word `test` in its place.
- **Test apps:** only main's build is marked with `-PmainBuild`. Every other build says it is a test
  app: it gets the notice when main is newer, and Settings, **App** always offers **Get the main
  app**, also when that one is older. The learning app has no updates; it is another app.
- **Where from:** only `https://movenwow.com/`: `movenwow-version.txt` (time, size, SHA-256, version)
  and `movenwow.apk`. The address is in the app; the page can only ask. main's workflow puts both there
  (`website/tools/hosting/app-to-website.sh`), and the website's download button gives the same file.
- **Apps up to 1.4** were called MotionPlay and look on the release page `android-latest` for
  `motionplay-version.txt` and `motionplay-debug.apk`. main goes on filling it under those names, and
  the new app installs over the old one: same app id, same key. Once such an app has updated, it looks
  on the website. Made private, the repository gives them nothing any more.
- **What is installed:** a file with exactly that size and SHA-256, the same app id and the same
  signing key as the running app. Anything else is deleted. Note that the test key is public, so
  what really protects the download is https and who may write into the website's folder on the hosting.
- **Weak internet:** a broken download is tried again four times and goes on where it stopped, also
  after the app was closed. Without internet the menu is as always.
- **Never in the way:** nothing is asked or shown in a game or in exhibition mode, and a running
  download stops when a game opens the camera or the phone becomes a TV's camera.
- **Once by hand:** an app without the button can't get it by the button.

`Updater.java` (in `src/site/`; `src/store/` has one that only says "off") is the Android side, `UpdateDownload.java` and `UpdateInfo.java` the tested parts
without Android, `packages/game-kit/src/update/` the words. The workflow **Update button** presses
it with a remote's keys on emulators with Android 15 and 16 (`scripts/try-update.mjs`), against a
release page of its own, `android-update`. Started by hand it can also take the old app from another
commit (`old`), and update from the pages people really use (`real`).

## Files: a picture, a song, a clip

The page may ask for a file (an event logo, an own song); Android's own chooser shows it, and the app
sees only what was chosen. `ClipSaver.java` takes a finished clip from the page in parts and puts it
into Movies/MoveNWow in the gallery; a clip that breaks off is deleted. No storage permission is
needed from Android 10 on.

## Accounts

Off until `config/accounts.json` has the server's address; the app is then as it always was. With an address the native
part talks to the account server for the page: it keeps the sign-in locked with a key of the Android Keystore, and the page
inside the app never sees a token. Google's sign-in is Android's own sheet and is offered only where Google supports it; the
e-mail code works everywhere. It acts only when the page asks. In a text field OK on the remote now opens the
keyboard; in the games it is Enter, as before. Messages, set-up, the Google console and a test list:
[account-growth-platform/ANDROID_AND_TV.md](account-growth-platform/ANDROID_AND_TV.md). **Not confirmed on a real device.**

## Limits

- MediaPipe's Android API offers GPU and CPU only. NNAPI and NPU (the RK3588's NPU on the
  box) need another runtime (TFLite with NNAPI, or Rockchip RKNN) and are not used yet.
- Only body tracking runs natively. The hand page (`/playground`) is not linked and would
  not get native hands.
- The web version's phone pairing (QR code to a phone browser through the MoveNWow server)
  is hidden in the app. The app pairs app to app instead (see "A phone as the TV's camera").
- Only ARM phones and boxes (arm64-v8a, armeabi-v7a); x86 emulators are left out to keep the APK small.
- The WebView must be version 92 or newer.
