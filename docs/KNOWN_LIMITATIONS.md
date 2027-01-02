# Known limitations

For the free app. What studios, schools and events have to know stands in the [Commercial Edition's own list](commercial-edition/KNOWN_LIMITATIONS.md).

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
- A group's time counts only while they really play, and stays the same over several games, a new camera and a restart (up to 10 minutes). It never cuts a round: when it is used up the running round goes on to its end, its result stands for 6 seconds, then the next group is asked in. Only a round without an end of its own (Brain Jump, Skybound Full and Practice) is ended, 3 minutes later and never in the middle of a jump. A group that stands there for 90 seconds without playing makes room too.
- After a restart the show comes back by itself after 8 seconds on the home screen; any key or touch stops that and makes the wait 45 seconds (3 minutes on other pages, never on the camera choice). In a browser this needs the webcam: a phone has to be paired again by hand.
- A game that cannot start makes room for the next one after 10 seconds, one that never finishes loading after 90.
- Without a PIN a visitor who opens the menu can reach the home screen and the settings. The studio desk has PINs: see [the desk's guide](commercial-edition/OPERATOR_DASHBOARD_GUIDE.md).
- The strip's best scores and the games' own boards are still kept apart and begin their day differently (midnight, or 12 hours without a round). "Clear the numbers" and "Forget all players" clear all of them.

## Language

- One setting, **Language**, for Moti's voice and the kit's messages in every game. Until somebody chooses, Moti speaks Tamil and the messages are in English.
- **The kit's Tamil messages have not been read by a native speaker.** They were written by a computer. The table is `packages/game-kit/src/i18n/ta.ts`.
- Still English only: the titles and screens of Skybound, Wall Volley, Six Ball and Dance Twin, the settings and exhibition pages, and the pages that connect a phone.
- The numbers count rounds and groups, not different people.
- With **Real bat** allowed, keeping the space free is the organiser's job; the app cannot see everybody around the player.

## The app

- The APK is a debug build signed with the usual test key, made for testing by hand and not for a store.
- The Update button needs one install by hand first, and Android asks before every install. Tried on emulators, not on a real phone or TV.
- Going back to an older app is still by hand; only a test app can go back to the main one with the button.
- With an "Android System WebView" older than 92 the menu stays empty (seen on an Android 12 emulator with 91). Phones and TVs with a Play Store update it by themselves.
- Android 8 or newer, on ARM phones, tablets and TVs. iPhones can only use the web version.
