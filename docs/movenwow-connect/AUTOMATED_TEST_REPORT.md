# Automated tests

Run on 2027-01-02 on a cloud computer without a graphics card, camera or microphone. Recogniser, camera, people and Google are pretended; the database is a real MariaDB/MySQL.

| Suite | Result |
| --- | --- |
| Unit and integration | 3,140 passed, 1 skipped; passes in CI too |
| Types, lint | no errors (25 warnings, as before) |
| Server | all 2,194 checks passed |
| App in the browser | 297 tests: 296 passed, 1 failed (below) |
| Accounts, the whole path | 19 of 19 |
| Accounts, what the team does | 6 of 6 |
| Website | 167 of 167, 82 pages built |
| Dashboard, pictures in five sizes | 9 of 9, looked at |

17 of the 297 could not start at first, because this computer has another version of the browser than they ask for. With the path set right all 17 passed.

**After `main` was joined** (TVs from LG and Samsung, same-Wi-Fi pairing): unit and integration 3,215 passed, 1 skipped; pairing, camera and room tests 31 of 31; menu, remote, phone, feedback and voice pages 133 of 133; the website and the TV version build. The rest runs in CI on the pull request.

## The one that fails, also without this work

| Test | What happens |
| --- | --- |
| `desk.spec.ts:322`, two desks at once | Fails on this computer before and after this work alike, and passes in CI. The button that it wants to press is gone, because the other window was quicker. A matter of the test, not of the desk |

## Mended on the way

- `camera-errors.spec.ts:102`, red in CI since before this work, showed two real faults. A webcam that went away while the tracking model was loading was never missed, and never came back by itself. And a last picture on its way could count as "the camera is back" although it was gone. Both mended, each with a test of its own; the browser test then passed six times out of six.
- `UpdateNewsTest.java` compiles again.
- The website builds again.
- The server tests with PHP 8.2, the version of the hosting, run again in CI: one test needs a folder that it can write to.
- "A game rests for everybody" expected a note in the menu. Since the Commercial Edition the menu does not show such a game at all; the test says so now, and still checks the reason on the game's own page.

## New in this work

`connectVoice.test.ts` (every phrase of the brief, things that must not be commands, two games at once, asking first, silence, background), `connectFeedback.test.ts` (box, prompt, children), more in `accountRounds`, `transport-session` and `signaling`, server part 8-4-z, `connect.spec.ts` (nine), and one in `pairing.spec.ts` with a phone and a game in two browsers.

**What they cannot say:** whether a voice is understood. They hand text to the app.
