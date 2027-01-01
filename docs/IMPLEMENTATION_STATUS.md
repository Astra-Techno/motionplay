# Implementation status

State of the branch for StartupTN, against the owner's plan. Baseline: main at `d452b93` (pull requests 32 to 36 were read and are kept).

- **Done**: built, and checked by automatic tests or in a browser on a computer.
- **Partly**: something of it is missing; the last column says what.
- **Needs a device**: built, but only a real phone or TV can show that it works. Nobody has confirmed these.
- **Not built**: left out, with the reason.

## Stability

| Asked for | Before | Now | Notes |
| --- | --- | --- | --- |
| `phoneCameraLink.test.ts`, `cricketOver.test.ts` | type errors, tests passed | Done | The tests say the same as before; only their types were wrong |
| Browser tests | 43 of 59 passed on GitHub | Done | See "Test results". Causes: tests older than the menu, a picture too heavy for the test computer, and real faults: the page's security policy stopped a library, the sound key did nothing while loading, `/body` kept a stray query |
| Checks on every push | no | Done | `.github/workflows/checks.yml` |
| Camera connection lifecycle | yes | Needs a device | A stopped phone camera is now noticed even where the browser's clock runs on |
| Standalone Android tracking | yes | Needs a device | At least 15 pictures a second asked for in every game |
| Phone finds the TV again | same address only | Needs a device | Also when the TV's address changed |
| Switching games, freeing memory | 2 graphics contexts left after 20 switches | Done | 0 left; nothing draws into a closed game |
| Sound lifecycle | yes | Done | Voice, music and an own song stop with the game |
| App in the background and back | yes | Needs a device | A TV says when the phone's app is in the background |
| TV remote | menu inside a game not reachable | Needs a device | Reaches every control of every screen in all five games; tested with the web view's own arrow keys on (`tests/e2e/remote.spec.ts`) |

## Home screen

| Asked for | Before | Now | Notes |
| --- | --- | --- | --- |
| Gaming, Learning, Entertainment | one row | Done | A new game picks its shelf in `info.ts` |
| Large picture, focus, one typeface | partly | Done | Anek Tamil, bundled (OFL), so Tamil looks the same everywhere |
| Quick play, recently played, camera state | no | Done | Starts with the camera used last |
| Settings, exhibition | no | Done | |
| Phone, tablet, TV, offline | yes | Done | Every screen is tested to fit without scrolling |

## Tracking

| Asked for | Before | Now | Notes |
| --- | --- | --- | --- |
| Slow or uneven tracking | adaptive share, two model runs compared | Needs a device | Steady camera rate, the quicker of GPU and CPU remembered, the slower given up early |
| A child's height | levels for grown-ups | Done | A raised hand counts from 38 degrees off straight up instead of about 30 for small arms (drawn bodies) |
| Player in a crowd | locking, nearest player | Done | Unchanged; exhibition mode uses it in every game |
| Lost for a moment, reconnecting | pause and go on | Done | An answer or a start no longer counts on a reading that is only repeated |
| Low light, heat, weak Wi-Fi | no | Needs a device | One plain sentence says what helps |
| Test view | Android numbers only | Done | Settings, **Tracking test numbers**. What cannot be measured says so; camera to screen is called an estimate |
| Before and after | | Partly | See "Measurements": what needs a phone is not measured |

## Moti's voice

| Asked for | Before | Now | Notes |
| --- | --- | --- | --- |
| One system, keys and file names kept | two of their own | Done | [`moti-voice.md`](moti-voice.md) |
| Tamil and English, recordings, device voice, offline | in two games | Done | All five games. Recordings: none yet |
| Queue, priorities, no doubles, interrupting | Wall Volley only | Done | |
| Quieter music, subtitles, volume | no | Done | |
| Reactions of each game, moving mouth | no | Done | Mouth on Dance Twin's Moti (also in Brain Jump) |
| List for recording | a list of 100 lines | Done | 750 lines, always equal to the app |

## Brain Jump

| Asked for | Before | Now | Notes |
| --- | --- | --- | --- |
| Activities | 63 | Done | 217 in 8 topics; the 63 are still there |
| Colours, food, animals and their sounds, objects | no | Done | Sounds are spoken words, not animal recordings |
| Tamil vowels and consonants, English words, adding and taking away | a few | Done | |
| Ages 3 to 5, 5 to 7, 7 to 10 | no | Done | A teacher should look at the split |
| Hold time, step size, practice, sitting | fixed | Done | For grown-ups page |
| Old readings choosing an answer | **possible** | Done | Fault found and fixed, with a test: one reading and then silence used to choose |
| Checked Tamil, pronunciation, drawings | | Partly | Automatic checks only; people still have to look |
| School dashboard | | Not built | Put off, as planned |

## Dance Twin studio

| Asked for | Before | Now | Notes |
| --- | --- | --- | --- |
| 41-second game | yes | Done | Unchanged |
| Free dance, dressing, own song, sound of a video | no | Done | |
| Listen, countdown, 15 / 30 / 60 s, look again, save | no | Done | |
| Person and twin in one clip, with sound and brand | no | Done | In a browser with a camera. On a TV with a phone camera only the twin, because the phone sends no picture |
| Tracking before picture | | Done | Size and rate follow the device |
| Asking first, on the device only, cleaned up | | Done | Before every clip; "Not yet" has the focus |
| Recording inside the Android app | | Needs a device | |
| Selfie avatar, faces, sharing by QR | | Not built | P2, after the studio has proved itself |

## Exhibition mode

| Asked for | Now | Notes |
| --- | --- | --- |
| Games show themselves, rotation, time per group | Done | A round is never cut |
| Start by gesture, what to do next, camera readiness | Done | |
| Reset when a visitor walks away | Done | |
| Best scores of the day, numbers without names | Done | Kept 14 days |
| Event name and logo, organiser's page, pause everything, next visitor | Done | Also with the remote's Play/Pause |
| Real bat off | Done | The organiser can allow it |
| Goes on by itself after a failure, a restart or a visitor at Home | Done | Tried in a browser on a computer only |
| One group clock over all games | Done | `packages/game-kit/src/venue/`; also meant for paid sessions |
| A long day in a hall | Needs a device | |

## Test results

| Check | Main at `d452b93` | This branch |
| --- | --- | --- |
| Types (`npm run typecheck`) | 2 errors | none |
| Lint | no errors | no errors, 7 warnings (several small components in one test file) |
| Unit tests (`npm run test`) | 1,255 passed | 1,334 passed |
| Browser tests (`npm run test:e2e`, on GitHub) | 43 passed, 16 failed | 80 tests; the result of the newest run stands on the pull request |
| Android build and Java tests (GitHub) | passed | passed |

In a browser on a computer, all five games: started, played and paused with the keyboard in windows the size of a phone, a tablet and a TV; started by a raised hand and paused when the player walks off, with a made-up player in front of the camera; opened and played without a network once loaded (`tests/e2e/all-games.spec.ts`). A paired phone camera, dropped links, a locked screen and a camera that stops are tried with a second browser as the phone (`tests/e2e/pairing.spec.ts`). Whole rounds of every game run in the unit tests.

**Not tested: a real phone, tablet or TV, real players, phone calls and other sounds in between, heat and long days.**

## Measurements

Before is main at `d452b93`, after is this branch. "Computer" is a test computer without a graphics card, so its numbers compare the two builds and say nothing about a phone or TV.

| What | Before | After | Where |
| --- | --- | --- | --- |
| Raised hand on a small child's arm: widest angle that counts | about 30° | 38° or more | drawn body, unit test |
| Raised hand of a grown-up | unchanged | unchanged | drawn body, unit test |
| Brain Jump: an answer from one reading and then silence | chosen | never chosen | unit test |
| Graphics contexts left after 20 game switches | 2 | 0 | computer, Chrome |
| Script memory after 20 game switches | stable, 17 to 19 MB | stable, 17 to 19 MB | computer, Chrome |
| Pictures drawn per second, 320 x 180, TV setting: Skybound | 6.8, 6.2 | 7.0 | computer, Chrome |
| ... Wall Volley | 10.7, 8.8 | 11.3 | computer, Chrome |
| ... Six Ball Challenge | 13.3 | 12.4 | computer, Chrome |
| ... Dance Twin | 13.4 | 12.0 | computer, Chrome |
| ... Brain Jump | 19 to 44 | 17 to 45 | computer, Chrome; too uneven to compare |
| Lowest camera rate asked for, games without a bat | none | 15 pictures/s | the app's own rule, unit test |
| Size of the app | 40.0 MB | 40.1 MB | GitHub |

The drawing speeds differ no more than two runs of the same build do, so nothing got clearly faster or slower to draw.

**Not measured**, because it needs a phone: camera rate in a dim room, model time, readings a second, Wi-Fi delay, camera-to-screen time and heat, before and after. The tracking test shows them on the device; [`DEVICE_TESTING_CHECKLIST.md`](DEVICE_TESTING_CHECKLIST.md) says when to write them down.
