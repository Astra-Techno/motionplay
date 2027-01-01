# Implementation plan

How the owner's plan "MotionPlay Commercial Edition 1.0" (42 parts, 1 January 2027) is carried out. Requirement IDs are the plan's part numbers: R6 is part 6, "Universal intelligent player locking". Where things stand is in [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md).

## Changed since the plan was written

- The event on 8 January 2027 is cancelled (owner, 1 January). Part 38 and its freeze on 5 January no longer apply; the phases run in the plan's own order.
- The owner bought `movenwow.com`. The website is being renamed in its own branch. The app keeps the name MotionPlay until the owner decides; the name is kept in one place so that a change is small.
- Work happens on `feature/commercial-edition-v1-fp7utw` (the session's push target adds the last part of the name). Nothing goes to `main` without the owner's own yes.

## Phases

| Phase | Parts | What comes out |
| --- | --- | --- |
| A, P0 | R3, R4, R6, R7, R8, R9, R27, part of R28, R31 | Audit, green checks, one player lock for all games, calibration, tracking profiles, phone link that cannot be taken over, recovery, first test app |
| B, P0 | R21 to R24, R26, R29, R30 | Studio sessions, queue, operator desk, billing, numbers, licences, offline use, safety and privacy |
| C, P1 | R5, R10 to R20, R25 | Hands-free menus, launcher, profiles and difficulty, progression, Paint Your World, Moti, each game, two-player test |
| D, P1 | R28, R32 to R36, R39 to R42 | Signing and channels prepared, endurance tests, website list, screenshots, guides, second audit, pull request |
| E, P2 | R37 E | Written only: architecture for later games, full multiplayer, subscriptions, other countries |

## How the work is split

Separate working copies, each with its own files, joined on the commercial branch after lint, types, unit tests and the browser tests that touch the change:

1. **Identity:** motion-core's body lock, colours, the identity kept between games.
2. **Link:** pairing and reconnecting in the browser version, lost cameras, the phone's video fallback.
3. **Android:** the phone-to-TV link, start-up, crashes, durable storage, the commercial build and its workflow.
4. **Kit:** pages around the games: pause, exhibition, messages, text size.
5. **Calibration and profiles**, then **games**, once 1 to 4 are joined.

## Decisions

- **Extend, not replace.** Exhibition mode grows into Commercial Studio Mode; `PlayerLock` stays the matcher under a new identity; the phone link keeps its packet layout with a new, signed version.
- **Pause instead of guessing.** A player is taken back without a button only when position or size and shirt colour agree. No face is looked at and no picture is kept.
- **Money and time are kept outside the page's small storage:** in the app in a database, in a browser in IndexedDB, as a list that is only added to.
- **No new packages** without the owner's yes.
- **Its own test app.** `MotionPlay Commercial (test)` has its own app id and its own release page (`android-commercial-test`) and installs beside MotionPlay. No other release is touched.
- **Keys are the owner's.** The app signing key, the update signing key and the licence signing key are made by the owner and never enter the repository.
