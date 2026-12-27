# Known limitations

## Not confirmed on real devices

Everything new on this branch was checked by automatic tests, with drawn or simulated players, and in a browser on a computer without a graphics card. Not confirmed on a phone, tablet or TV: speed, delay, heat, dim rooms, finding the TV again, the TV remote, Moti's voice, recording a clip inside the Android app, and a long day in exhibition mode. See [`DEVICE_TESTING_CHECKLIST.md`](DEVICE_TESTING_CHECKLIST.md).

## Tracking

- One player at a time. Up to two bodies are seen, so a crowd right behind the player can confuse it.
- One ordinary camera only estimates depth: a punch or an arm straight at the camera is less exact than one to the side.
- Fingers and faces are not followed. The twin's smile, blinking and hands play by themselves.
- The time from camera to screen is an estimate. It leaves out the TV's own delay, which "game mode" on the TV lowers.
- Below about 12 readings a second quick moves are missed. The game says what may help, but cannot make a slow phone fast.

## Moti's voice

- There are no recordings yet. Until then the device's voice speaks, and it sounds like a device.
- Many TVs have no Tamil voice. Moti's Tamil is then only shown (Wall Volley speaks English instead).
- With the device's voice the mouth follows the words, not the sound.
- Nobody has checked the Tamil yet.

## Brain Jump

- The Tamil, the lessons and the split into ages have not been seen by a teacher.
- Animal sounds are spoken words, not recordings.
- No accounts, no progress per child, no dashboard for schools.

## Dance Twin studio

- On a TV whose camera is a phone, a clip shows only the twin: the phone sends points, no picture.
- MP4 or WebM, whichever the device can write. Some phones and apps do not play WebM. A device that can write neither does not offer recording.
- Protected songs (bought or streamed with a lock) cannot be read. Whoever shares a clip with an own song needs the right to that song.
- On a slow device the clip gets smaller and has fewer pictures a second.
- No selfie avatar, no facial expressions, no sharing by QR code.

## Exhibition mode

- Best scores are for the device and the day. Two TVs do not share them.
- The numbers count rounds and groups, not different people.
- With **Real bat** allowed, keeping the space free is the organiser's job; the app cannot see everybody around the player.

## The app

- The APK is a debug build signed with the usual test key, made for testing by hand and not for a store.
- The Update button needs one install by hand first, and Android asks before every install. Tried on emulators, not on a real phone or TV.
- Going back to an older app is still by hand; only a test app can go back to the main one with the button.
- With an "Android System WebView" older than 92 the menu stays empty (seen on an Android 12 emulator with 91). Phones and TVs with a Play Store update it by themselves.
- Android 8 or newer, on ARM phones, tablets and TVs. iPhones can only use the web version.
- Wall Volley with **Full detail** shows a pale floor in the test browser, as before this branch. The TV setting does not.
