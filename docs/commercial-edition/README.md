# MoveNWow Commercial Edition: the documents

MoveNWow for studios, schools, events and gaming centres: games that are played with the whole body in front of a TV, with a phone or a webcam as the camera.

**Where it stands (2 January 2027):** built, and tested on a computer with made-up players. **Nobody has tried it on a real TV, phone or with real people yet, and it is not for sale yet.** The next step is the [30-minute round](DEVICE_TESTING_CHECKLIST.md#a-the-30-minute-round).

## Who reads what

| You are | Read first | Then |
| --- | --- | --- |
| **The owner**, before anything else | [COMMERCIAL_RELEASE_CHECKLIST.md](COMMERCIAL_RELEASE_CHECKLIST.md): what has to happen until the first paying customer | [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md), [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) |
| **The owner**, setting up | [OPERATOR_DASHBOARD_GUIDE.md](OPERATOR_DASHBOARD_GUIDE.md): PINs, prices, staff, numbers, copies | [BILLING_GUIDE.md](BILLING_GUIDE.md), [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md), [LICENSING_GUIDE.md](LICENSING_GUIDE.md) |
| **An operator**, first day | [STUDIO_MODE_GUIDE.md](STUDIO_MODE_GUIDE.md): a session from beginning to end, and what to do when something goes wrong | [BILLING_GUIDE.md](BILLING_GUIDE.md), [PRIVACY_AND_SAFETY.md](PRIVACY_AND_SAFETY.md#playing-safely) |
| **Somebody who tests** | [DEVICE_TESTING_CHECKLIST.md](DEVICE_TESTING_CHECKLIST.md) | [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md) |
| **A lawyer, an insurer, a parent** | [PRIVACY_AND_SAFETY.md](PRIVACY_AND_SAFETY.md) | [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) |
| **A teacher** | [GAME_IMPROVEMENTS.md](GAME_IMPROVEMENTS.md#to-be-checked-by-a-teacher): what to look at in Brain Jump | |
| **A Tamil reader** | [PRIVACY_AND_SAFETY.md](PRIVACY_AND_SAFETY.md#for-the-wall), then the app itself in Tamil | [GAME_IMPROVEMENTS.md](GAME_IMPROVEMENTS.md#to-be-checked-by-a-tamil-reader) |
| **The website team** | [WEBSITE_NEEDS.md](WEBSITE_NEEDS.md): what may be said, and what not | |
| **A programmer** | [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), [`docs/architecture.md`](../architecture.md) | The table below |
| **An auditor** | [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), [TEST_REPORT.md](TEST_REPORT.md), [AUDIT_REPORT.md](AUDIT_REPORT.md) | |

## All of them

| Document | What it holds |
| --- | --- |
| [AUDIT_REPORT.md](AUDIT_REPORT.md) | The 109 faults found at the start, and the state of each |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | The phases, and what was decided on the way |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Every requirement: state, files, guide |
| [COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md) | What people complain about in such products, with sources |
| [MOTION_CORE_IMPROVEMENTS.md](MOTION_CORE_IMPROVEMENTS.md) | Pairing, recovery, accuracy, profiles |
| [PLAYER_LOCKING_DESIGN.md](PLAYER_LOCKING_DESIGN.md) | Who the camera follows, and when it waits |
| [CALIBRATION_ENGINE.md](CALIBRATION_ENGINE.md) | How a player is found and measured |
| [GESTURE_NAVIGATION.md](GESTURE_NAVIGATION.md) | Choosing with a hand in the air |
| [TWO_PLAYER_ARCHITECTURE.md](TWO_PLAYER_ARCHITECTURE.md) | Two people at once: a test page, no game yet |
| [GAME_IMPROVEMENTS.md](GAME_IMPROVEMENTS.md) | The eight games, players, levels, goals, the menu |
| [MOTI_COMPANION.md](MOTI_COMPANION.md) | When Moti speaks |
| [STUDIO_MODE_GUIDE.md](STUDIO_MODE_GUIDE.md) | For operators |
| [OPERATOR_DASHBOARD_GUIDE.md](OPERATOR_DASHBOARD_GUIDE.md) | The desk, and the operator's phone |
| [BILLING_GUIDE.md](BILLING_GUIDE.md) | Money that is written down |
| [LICENSING_GUIDE.md](LICENSING_GUIDE.md) | Making, giving, renewing and taking back a licence |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | Keys, signing, channels, updates |
| [PRIVACY_AND_SAFETY.md](PRIVACY_AND_SAFETY.md) | People's data, safe play, texts for the wall |
| [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md) | Speed, memory, endurance, the eight hours |
| [TEST_REPORT.md](TEST_REPORT.md) | Every kind of test, and its result |
| [DEVICE_TESTING_CHECKLIST.md](DEVICE_TESTING_CHECKLIST.md) | What only real devices and people can show |
| [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) | What it can't do |
| [COMMERCIAL_RELEASE_CHECKLIST.md](COMMERCIAL_RELEASE_CHECKLIST.md) | From today to the first paying customer |
| [WEBSITE_NEEDS.md](WEBSITE_NEEDS.md) | For the website team |
| [FUTURE_EXPANSION.md](FUTURE_EXPANSION.md) | Eight ideas for later |

To come: `VISUAL_REVIEW.md` (pictures of every screen), `FINAL_COMPLETION_REPORT.md` and the second audit.

## Rules for these papers

- A document never says more than the program does. "Tested" means on a computer, unless it names the device and the day.
- Made up, guessed or not read by a Tamil reader: it says so.
- No prices, customers, names of persons, keys or ways around a protection: the repository is public.
- `npx vitest run tests/unit/docLinks.test.ts` checks that every link and every file named here exists, and that this page names every document.
