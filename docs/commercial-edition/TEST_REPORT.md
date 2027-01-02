# Test report

What is tested, where, with which result, and what no test can tell. State: **2 January 2027**, Linux computer with 4 processor cores and **no graphics card**, Node 22.

**All of it is simulation.** No test on this page used a real TV, phone, webcam or person. That part is [`DEVICE_TESTING_CHECKLIST.md`](DEVICE_TESTING_CHECKLIST.md), and every line there is pending.

## How many

Counted with the tools themselves (`vitest --reporter=json`, `playwright test --list`, `@Test` in the Java files).

| Kind | Files | Tests | How to run |
| --- | --- | --- | --- |
| Unit and integration tests, TypeScript | 213 | 3,108 | `npx vitest run` |
| of these, motion-core | 30 | 643 | `packages/motion-core/test/` |
| of these, against the real pairing server | 3 | 36 | `tests/integration/` |
| of these, about the documents' links | 1 | 89 | `tests/unit/docLinks.test.ts` |
| Browser tests of the app | 32 | 287 | `npx playwright test` |
| Java tests of the Android app | 20 | 189 | `./gradlew testDebugUnitTest` |
| Browser tests of accounts, website and dashboard together | 9 | 57 | `npx playwright test -c tests/accounts` |
| Browser tests of the website | 7 | see `website/TEST_REPORT.md` | in `website/` |
| Server of the website against real databases | 25 parts | 2,091 single checks | `php website/server/tests/run.php` |

One unit test is skipped on purpose: it does not check, it writes the tables of the performance report when asked to.

## The results

| Run | Where | Commit | Result |
| --- | --- | --- | --- |
| Unit and integration | this computer, by hand | `5de317a`, before this report | **3,012 passed, 0 failed, 1 skipped**, in 1 min 48 s |
| The same, with the program changes and tests of this report | this computer | `fb293d5` | 3,103 passed, 1 skipped, 2 failed: both were the check of the links, because two documents were not written yet. With them it passes (89 of 89) |
| The same again | this computer, while another job kept it at four to five times its load | `a27b955` | **Not clean:** 19, then 6 long tests ran into their time limit, a different set each time. No other kind of failure. The eight files of the first set passed when run alone; `ringRivalsGame.test.ts` ("is won by ducking and punching") still missed its 5 seconds alone, by 0.2 s and by 3.2 s, as long as the other job ran. **To do: one more full run on a quiet computer, or GitHub's run of this commit** |
| Java, those that need no Android | this computer, with a compiler and small stand-ins for Android's classes | the same | **169 of 169 passed** (18 of 20 files) |
| Java, all | GitHub, "Commercial test app" | `5de317a` | built and passed |
| Lint, types, unit | GitHub, "Checks" | `5de317a` | passed (3,012 and 1 skipped) |
| Test app, store build, release without a key is stopped | GitHub, "Commercial test app" | `5de317a` | passed |
| Browser tests, part 1 of 3 | GitHub, "Checks" | `5de317a` | passed |
| Browser tests, part 2 of 3 | GitHub, "Checks" | `5de317a` | passed |
| Browser tests, part 3 of 3 | GitHub, "Checks" | `5de317a` | 94 passed, **1 failed**: the webcam that was pulled out. Repaired since, next line |
| Webcam pulled out (the test that failed on GitHub) | this computer, 3 times | this branch, after the repair | passed 3 of 3 |
| Accounts, website and server | GitHub, "Accounts" | `4423a2a` (branch of the accounts) | passed, five pairs of database and PHP version |
| Endurance | this computer | see [Performance report](PERFORMANCE_REPORT.md#endurance-r32) | 58 minutes in three runs |

The endurance run exists as a workflow on GitHub and has not run there yet: GitHub starts it only from the main branch.

## What runs where, by itself

| Workflow | When | What |
| --- | --- | --- |
| `checks.yml` | every push to `main`, `claude/…`, `feature/…`, every pull request | lint, types, unit; all browser tests in three parts |
| `commercial.yml` | every push to the commercial branch | the same checks, the test app with its Java tests, the store build, the guard against a release without a key; then the download page |
| `android.yml` | pushes and pull requests that touch the app | the free app and its Java tests |
| `accounts.yml` | pull requests that touch accounts, server or website | databases, the whole path, pictures of every screen, speed before and after |
| `deploy-website.yml` | `main`, changes of the website | its own tests, then the upload |
| `update-button.yml` | by hand | the update button on a pretended Android phone and TV (emulator) |
| `endurance.yml` | each week and by hand, once it is on `main` | 40 minutes of a studio day without people |
| `commercial-release.yml` | by hand, switched off | checks, then the signed app |

## The sixteen kinds of part 33

Every kind has tests. None was missing; a guard for privacy (`waysOut.test.ts`) was added, because what may leave the device was written down but not held by a test.

| # | Kind | Main files | What it shows |
| --- | --- | --- | --- |
| 1 | Unit | `tests/unit/`, `packages/motion-core/test/` | Rules, sums, words and states, with injected time and chance |
| 2 | Integration | `tests/integration/signaling.test.ts`, `pairingRecovery.test.ts`, `pairingOrigin.test.ts` | Two ends of a pairing against the real server, with drops and restarts |
| 3 | Browser | `tests/e2e/` | Every game opened, played, paused and left; every size of screen |
| 4 | Motion gesture replay | `packages/motion-core/test/replay/`, `tests/unit/motionReplayReport.test.ts`, `packages/motion-core/test/swing.test.ts` | Made-up moves at 7, 15 and 30 readings a second: found, missed, invented |
| 5 | Player identity | `packages/motion-core/test/playerLock.test.ts`, `playerScenarios.test.ts`, `tests/unit/playerStore.test.ts`, `shirtColour.test.ts` | Who the player is, over gaps, games and changes of light |
| 6 | Calibration | `packages/motion-core/test/calibrationReport.test.ts`, `tests/unit/calibrationKit.test.ts`, `positionGuide.test.ts` | The report, the one instruction, seated players, a moved phone |
| 7 | Spectator interference | `playerScenarios.test.ts`, `packages/motion-core/test/twoPlayers.test.ts` | People who cross, stand in front, wave, or wear the same shirt, and one **known limit** written as a test |
| 8 | TV remote | `tests/unit/remoteRows.test.ts`, `tests/e2e/remote.spec.ts` | Every control reached by arrows and OK, in every game |
| 9 | Gesture navigation | `tests/unit/handsPointer.test.ts`, `handsChooser.test.ts`, `handsLayer.test.ts`, `tests/e2e/hands.spec.ts` | Pointing, resting, trembling, crossed arms, and what a hand may never press |
| 10 | Session management | `tests/unit/studioPlay.test.ts`, `studioDesk.test.ts`, `playClock.test.ts`, `tests/e2e/studio-mode.spec.ts` | Welcome to goodbye, more time, pauses, emergency, queue |
| 11 | Billing | `tests/unit/studioLedger.test.ts`, `studioNumbers.test.ts`, `tests/e2e/desk.spec.ts` | Thousands of commands in random order: money, receipts and time always agree |
| 12 | Licence validation | `tests/unit/licence.test.ts`, `licenceTools.test.ts`, `tests/e2e/licence.spec.ts`, `LicenceTest.java` | The same 40 cases in Java, TypeScript and Node |
| 13 | Offline recovery | `tests/unit/studioArchive.test.ts`, `nativeStore.test.ts`, `cameraRecovery.test.ts`, `tests/e2e/desk-archive.spec.ts`, `room-renewal.spec.ts`, `StoreTest.java` | Power cuts, reloads, no network, a lost phone, a camera pulled out |
| 14 | Privacy | `tests/unit/waysOut.test.ts`, `players.test.ts`, `profiles.test.ts`, `pageDoors.test.ts`, `security.test.ts`, `voicePhoto.test.ts` | What can leave the device, what is deleted, doors for visitors, nobody filmed or listened to in a hall |
| 15 | Performance regression | `tests/e2e/budgets.spec.ts`, `load-size.spec.ts`, `tests/unit/quality.test.ts`, `stageBlink.test.ts` | Draw calls, memory on the chip and size of the programs under a limit |
| 16 | Android build | `commercial.yml`, `android.yml`, `android/app/src/test/` | The app is built and has the right id; its rules that need no device |

Operator's phone: `tests/unit/consoleCrypto.test.ts`, `consoleBridge.test.ts`, `tests/e2e/console.spec.ts`, `console-desk.spec.ts`, `ConsoleTest.java`.

## Found while writing this report

| Fault | Found by | State |
| --- | --- | --- |
| A webcam that was pulled out looked alive again for a moment, because a last picture still came from a copy of its track; the message and the pause went away | `camera-errors.spec.ts` failed on GitHub three times, and here each time | Repaired in `input/frameProvider.ts`, with a unit test that fails without it |
| The desk's "Save the game's numbers" could never work on a TV: the desk opens in the game's place, and the numbers went with the game | Reading, for the device checklist | The last game's numbers stay now (`lastDiagnostics`), with a test |
| At home and in an exhibition nobody was told to keep the floor free | Reading, for part 30 | Two lines while a game opens, in both languages, with a test |

## Tests that sometimes fail

Browser tests fail on GitHub's computers now and then: these are slow, have no graphics card, and draw every picture in software. Long unit tests (whole cricket matches, two players) run into their time limit when the computer does something else at the same time. None of them has been made softer.

| Test | How often | What is known |
| --- | --- | --- |
| `hands.spec.ts`, "a raised hand still starts a round, and another game is one hold away" and "on the menu: no camera until it is asked for…" | One of the two in each of two runs on 2 January (commits `8195e27`, `9affc68`); both passed in the next one | A made-up hand has to rest on a button for a second of pictures. On a starved computer too few readings come. Whether a slow TV feels the same is a question for the [device checklist](DEVICE_TESTING_CHECKLIST.md#c6-without-touching-anything) |
| `camera-errors.spec.ts`, "a webcam that is pulled out…" | In all three runs of 2 January | **Was a real fault**, repaired, see above |
| `tv-text.spec.ts`, "home and camera choice"; `account.spec.ts`, "on a TV: the question about figures…"; `app.spec.ts`, "menu: every kind of game…" | In runs of the night of 1 to 2 January, before the branches were joined | Did not fail again in the runs after it |
| `paint-your-world.spec.ts`, "with hands alone" | Once, before | Cause found in test and game, repaired: see [Game improvements](GAME_IMPROVEMENTS.md#paint-your-world-r18) |

If a browser test fails: run it alone, three times (`--repeat-each=3 --workers=1`). Fails again: it is a fault. Passes three times: write it into this table, with the date.

## What is pretended

| In the tests | In truth |
| --- | --- |
| Bodies drawn by a program, with trembling, gaps and hidden limbs | People in real clothes and light. How Google's body model errs when two overlap was never seen |
| The browser's green test picture as a camera | A webcam with noise, blur and a wire |
| A pretended Android app that answers the page | The app itself on a device |
| Java tests without Android: cameras, Keystore, storage and sound are stand-ins or left out | The parts that differ from maker to maker |
| Software drawing | A graphics chip, with its own faults and heat |
| A clock that the test moves | A device whose clock is wrong |
| UPI codes read as text | A bank's app |

## What no test covers

- Whether it is **fun**, understood, or safe. Whether a child finds the button.
- Delay, pictures a second, heat, battery and loudness on any device.
- Real Wi-Fi in a hall full of phones; standby and updates of TVs; a webcam in a TV's socket.
- Installing, updating and the sold app's signature on a device. The release workflow has never run.
- Safari, Firefox, Windows' own drivers. All browser tests are Chromium on Linux.
- The Tamil and the voices.
- Attacks by somebody skilled. The security tests hold our own rules and are no review from outside.
