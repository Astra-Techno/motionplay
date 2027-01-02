# Implementation status

Every requirement of the plan, read anew from the code on **2 January 2027**. R6 is part 6 of the plan. A later independent audit checks this page.

The states are those of part 41:

- **Verified**: implemented and verified. Only for what a computer alone can show.
- **Device pending**: implemented and tested on a computer, physical verification pending.
- **Partly**: a named piece is missing.
- **Not done** · **Blocked**: waits for somebody outside the program.

Nothing was tried on a real TV, phone or with a person. Short paths: `kit/` is `packages/game-kit/src/`, `core/` is `packages/motion-core/src/`, `games/` is `apps/web/src/games/`.

## Ground

| R | Requirement | State | Main files | Guide |
| --- | --- | --- | --- | --- |
| 1, 2 | The aim and the working rules | Rules, no function: nothing invented, nothing removed for a green test | `CLAUDE.md` | [Plan](IMPLEMENTATION_PLAN.md) |
| 3 | Audit | Verified | 109 findings: 96 fixed, 9 partly, 4 open | [Audit](AUDIT_REPORT.md) |
| 4 | The failing browser tests | Verified | `kit/game/sounds.ts`, `apps/web/vite.config.ts` | [Audit](AUDIT_REPORT.md#the-failing-browser-tests-plan-part-4) |
| 5 | Competitive analysis | Verified (with sources) | none | [Analysis](COMPETITIVE_ANALYSIS.md) |

## Tracking

| R | Requirement | State | Main files | Guide |
| --- | --- | --- | --- | --- |
| 6 | Player lock for all games | Device pending | `core/body/playerLock.ts`, `playerIdentity.ts`, `personMatch.ts`, `kit/player/store.ts` | [Player locking](PLAYER_LOCKING_DESIGN.md) |
| 7 | Calibration | Device pending | `core/body/calibrationReport.ts`, `comfort.ts`, `kit/calibration/` | [Calibration](CALIBRATION_ENGINE.md) |
| 8 | Tracking profiles, diagnostics | Device pending | `core/trackingProfile.ts`, `kit/diag/` | [Motion core](MOTION_CORE_IMPROVEMENTS.md#profiles) |
| 9 | Delay and accuracy, measured | Device pending: simulated numbers only | `scripts/measure/`, `packages/motion-core/test/replay/` | [Performance](PERFORMANCE_REPORT.md) |
| 20 | Two players, as a test | Device pending; no game uses it, as planned | `core/body/twoPlayers.ts`, `multiPlayerLock.ts`, `kit/lab/` | [Two players](TWO_PLAYER_ARCHITECTURE.md) |
| 27 | Pairing and recovery | Device pending | `kit/transport/`, `kit/input/cameraRecovery.ts`, `cameraTrouble.ts`, `apps/server/src/` | [Motion core](MOTION_CORE_IMPROVEMENTS.md#pairing-and-recovery-browser) |

## Menu, players, games

| R | Requirement | State | Main files | Guide |
| --- | --- | --- | --- | --- |
| 10 | Choosing without a remote | Device pending | `kit/hands/` | [Gestures](GESTURE_NAVIGATION.md) |
| 11 | TV menu | Partly: a game may show a short film on its card, and no game has one | `kit/pages/HomePage.vue`, `kit/game/shelves.ts` | [Games](GAME_IMPROVEMENTS.md#the-menu) |
| 12 | Players and difficulty | Device pending; who follows which wish stands in the guide | `kit/profiles/`, `kit/player/style.ts` | [Games](GAME_IMPROVEMENTS.md#players-and-difficulty-r11-r12) |
| 13 | Skybound | Device pending | `games/skybound/` | [Games](GAME_IMPROVEMENTS.md) |
| 14 | Wall Volley | Device pending; some words English only | `games/wall-volley/` | [Games](GAME_IMPROVEMENTS.md) |
| 15 | Six Ball Challenge | Device pending; not for seated players, some words English only | `games/cricket/` | [Games](GAME_IMPROVEMENTS.md) |
| 16 | Brain Jump | Device pending; no teacher has read it | `games/brain-jump/` | [Games](GAME_IMPROVEMENTS.md#brain-jump-r16) |
| 17 | Dance Twin | Device pending; some words English only | `games/dance-twin/` | [Games](GAME_IMPROVEMENTS.md) |
| 18 | Paint Your World | Device pending | `games/paint-your-world/` | [Games](GAME_IMPROVEMENTS.md#paint-your-world-r18) |
| 19 | Goals and challenges | Device pending | `kit/progress/`, `goals.ts` of each game | [Games](GAME_IMPROVEMENTS.md#goals-and-challenges-r19) |
| 25 | Moti everywhere | Device pending; **no line is recorded** | `kit/companion/`, `kit/voice/` | [Moti](MOTI_COMPANION.md) |

## Studio

| R | Requirement | State | Main files | Guide |
| --- | --- | --- | --- | --- |
| 21 | Studio sessions | Device pending | `kit/venue/studioPlay.ts`, `useStudio.ts`, `StudioLayer.vue` | [Studio](STUDIO_MODE_GUIDE.md) |
| 22 | Operator's desk, and the phone | Device pending | `kit/desk/`, `kit/venue/controller.ts`, `consoleBridge.ts`, `ConsoleServer.java` | [Desk](OPERATOR_DASHBOARD_GUIDE.md) |
| 23 | Billing | Device pending: writes down, takes no payment | `kit/venue/rules.ts`, `ledger.ts`, `kit/desk/DeskMoney.vue` | [Billing](BILLING_GUIDE.md) |
| 24 | Numbers of the studio | Device pending | `kit/venue/numbers.ts`, `csv.ts`, `transfer.ts` | [Desk](OPERATOR_DASHBOARD_GUIDE.md) |
| 26 | Without the internet, power cuts | Device pending | `kit/venue/backend.ts`, `snapshot.ts`, `NativeStore.java` | [Performance](PERFORMANCE_REPORT.md#the-studios-list-of-events) |
| 29 | Licences | Partly: of the features only end, games and operator's phone are enforced; no renewal server; keys are the owner's | `kit/venue/licence.ts`, `licenceCheck.ts`, `Licence.java`, `scripts/licence/` | [Licensing](LICENSING_GUIDE.md#what-a-licence-does) |
| 30 | Privacy and safety | Partly: the app does not ask for a guardian's yes, staff do; no lawyer, no Tamil reader | `kit/venue/safety.ts`, `comfort.ts`, `tests/unit/waysOut.test.ts` | [Privacy and safety](PRIVACY_AND_SAFETY.md#part-30-point-by-point) |

## App, speed, tests

| R | Requirement | State | Main files | Guide |
| --- | --- | --- | --- | --- |
| 28 | Android: start, crashes, test app, signing, channels | Partly: test app is built; the sold app is **blocked** until the owner makes the keys | `android/app/`, `commercial.yml`, `commercial-release.yml` | [Deployment](DEPLOYMENT_GUIDE.md) |
| 31 | Speed and memory | Partly: compressed textures left out, 50 Hz TVs open (C24, C25) | `kit/stage/`, `tests/e2e/budgets.json` | [Performance](PERFORMANCE_REPORT.md#what-was-looked-at-and-what-is-missing-r31) |
| 32 | Endurance | Device pending: 58 minutes simulated, 8 hours not done | `scripts/endurance/`, `endurance.yml` | [Performance](PERFORMANCE_REPORT.md#endurance-r32) |
| 33 | Sixteen kinds of tests | Verified: all sixteen exist; two browser tests are unsteady | `tests/`, `packages/motion-core/test/` | [Test report](TEST_REPORT.md#the-sixteen-kinds-of-part-33) |
| 34 | Physical tests | **Not done.** The list is written | none | [Device checklist](DEVICE_TESTING_CHECKLIST.md) |

## Around it

| R | Requirement | State | Main files | Guide |
| --- | --- | --- | --- | --- |
| 35 | Website | Verified as a list; the website itself belongs to another team | none | [Website needs](WEBSITE_NEEDS.md) |
| 36 | Real screenshots, two rounds of refinement | Partly: being done beside this | `scripts/visual/` in that work | `VISUAL_REVIEW.md`, to come |
| 37 | Phases; E only as papers | Verified as papers. Motion Warriors exists already | `games/motion-warriors/` | [Later](FUTURE_EXPANSION.md) |
| 38 | The event of 8 January and its freeze | Cancelled by the owner on 1 January 2027 | none | [Plan](IMPLEMENTATION_PLAN.md#changed-since-the-plan-was-written) |
| 39 | Documents | Partly: the final report is missing | `docs/commercial-edition/` | [Index](README.md) |
| 40 | When something counts as done | A rule. By it nothing for players is done before the devices were tried | none | this page |
| 41 | Second, independent audit | Not done | none | none |
| 42 | Joining it to the main branch | Not done. Only with the owner's yes | none | [Release checklist](COMMERCIAL_RELEASE_CHECKLIST.md#3-keys-and-the-signed-app) |

## What waits for whom

| Who | What |
| --- | --- |
| Owner | The [30-minute round](DEVICE_TESTING_CHECKLIST.md#a-the-30-minute-round), the keys, prices, the yes for the main branch |
| Lawyer, accountant, Tamil reader, teacher | [Release checklist, 2](COMMERCIAL_RELEASE_CHECKLIST.md#2-words-law-and-insurance) |
| Programmer | Guardian's yes in the app if the lawyer wants it; licence features; 50 Hz TVs; the English words of older games; recordings once they exist |

To go on after a break: `npm ci`, `npm run setup:assets`, then `npm run lint`, `npm run typecheck`, `npx vitest run`.
