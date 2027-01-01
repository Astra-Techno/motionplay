# Implementation status

Kept up to date after every milestone. "Done" means: built in, tests pass, limits written down. Nothing below has been tried on a real phone or TV unless it says so.

Last change: 1 January 2027.

## Phase A

- [x] R3 Audit: 109 findings ([`AUDIT_REPORT.md`](AUDIT_REPORT.md))
- [x] R4 The two failing browser tests: cause found and fixed; picture freeze on WebGPU's low tiers (G1) fixed
- [ ] R6 Player lock for all games
- [ ] R7 Calibration
- [ ] R8 Tracking profiles and diagnostics
- [ ] R9 Measurements
- [ ] R27 Pairing and recovery
- [ ] R28 Android start-up, crashes, commercial test app
- [ ] Existing games: fairness and privacy faults (G3 to G16)

## Phase B

- [ ] R21 Studio sessions, R22 operator desk, R23 billing, R24 numbers, R26 offline, R29 licences, R30 privacy and safety

## Phase C

- [ ] R5, R10 to R20, R25

## Phase D and E

- [ ] R28, R32 to R36, R39 to R42, phase E papers

## To go on after a break

1. Read this file, [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) and the open rows of the audit.
2. `npm ci`, `npm run setup:assets`, then `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npx playwright test --workers=2`.
