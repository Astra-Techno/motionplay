# MoveNWow on LG webOS and Samsung Tizen TVs

Status 2 Jan 2027: software built and merged; **no real LG/Samsung TV, remote, or
store review verified yet**. The owner has Android, LG and Samsung TVs — the test
protocol below is the next step. Plan and platform research:
`~/workspace/projects/movenwow-webos-tizen-plan.md` (workspace, not repo).

## Architecture

One hosted web build, two thin store shells, phone does all camera tracking.

```
LG TV (.ipk shell, webos/) ──┐
                             ├─► https://tv.movenwow.com (TV build + /ws pairing)
Samsung TV (.wgt, tizen/) ───┘            ▲
                                          │ wss, moves/landmarks only
                                   Phone browser (camera + MediaPipe on phone)
```

- LG camera access is partner-only; Samsung camera hardware is rare. Phone-as-camera
  is the product on both. Video never leaves the phone; only moves travel.
- TV internet is required (hosted build + server pairing). Offline exhibition is
  Android-only for now.
- Support floor: **2023+ TVs** (LG webOS 23 / Samsung Tizen 7, Chromium 94).

## TV build

- `npm run build:tv` → `apps/web/dist-tv/`: target chrome94 (JS+CSS), WebGL2 forced
  (no WebGPU attempt on TV UA or TV build), lite quality tier default, MediaPipe
  `wasm/`+`models/` excluded (phone tracks). Measured 2 Jan 2027: dist-tv 35.29 MB
  vs normal dist 76.86 MB (saves 41.57 MB); all 463 JS files parse as ES2022.
- `npm run tv:scan` checks payload + syntax floor; warns on post-94 APIs/CSS
  (known: `:has()` cosmetic rules drop on 2023 TVs, `text-wrap` graceful,
  Babylon flow-graph chunk `structuredClone` if ever loaded).
- Deploy: serve `dist-tv` + pairing server (`apps/server`, `PUBLIC_ORIGIN`) at
  `https://tv.movenwow.com`. DNS/hosting are owner actions; shells take `--url`
  overrides for LAN testing (`--allow-http` for LAN only).

## Remote keys

`packages/game-kit/src/input/tvRemote.ts`: LG Back 461, Samsung Return 10009,
Escape → back (closes menus/panels as Escape does today; in a game with no menu,
Back opens the game menu; at root, EN/TA exit confirmation). Colour 403–406 and
media keys mapped; on Tizen the shell + app call
`tizen.tvinputdevice.registerKeyBatch` (privilege `tv.inputdevice` declared).
Backspace is never Back. Colour keys currently announce only — product action TBD.

## Shells and stores (nothing submitted)

- LG: `webos/`, `node scripts/webos-package.mjs` (real `.ipk` when `ares-package`
  is installed; otherwise structure-check zip). Developer Mode install and Seller
  Lounge checklist: `docs/webos-tv.md`. Seller Lounge is free, India OK.
- Samsung: `tizen/`, `node scripts/tizen-package.mjs` (unsigned `.wgt` structure;
  signing needs Samsung certificates bound to each TV's DUID for dev installs).
  **Public Sellers launch US-only; India needs Partner Seller status** (offline
  contract). Steps: `docs/tizen-tv.md`.
- App ids (`com.astratechno.motionplay`, `MoveNWowTV.MoveNWow`) lock at first
  store submission — decide before submitting.

## Smart download page

`movenwow.com/app`: Android UA gets the APK immediately (unchanged); LG/Samsung/
iPhone/PC get the smart page (`/app/`, `/ta/app/`) with the one correct install
path, honest "coming to the store, cannot install from browser" copy EN/TA.
Capability self-test at `/app/tv-test/` reports Chromium version vs the 94 floor,
WebGL2/renderer, WebGPU, getUserMedia presence, screen, UA — copyable report.

## Test protocol for the owner's TVs (report back each line)

For each TV (LG, Samsung, Android): model + year, then:

1. Open `movenwow.com/app/tv-test/` in the TV browser. Send the copied report.
2. Open `movenwow.com/app` — confirm the page names your TV correctly.
3. LG/Samsung: install shell via Developer Mode (docs above) pointing at the
   hosted/LAN TV build. Note install errors verbatim.
4. Remote walk: D-pad through home → game → menu; Back at every level; Back at
   root shows exit confirmation; colour/media keys (note any that do nothing);
   LG Magic Remote pointer hover/click.
5. Pair phone by QR; play one round of Motion Warriors + one other game.
   Note: pairing time, gesture delay feel, frame smoothness, audio start.
6. Break it: phone Wi-Fi off/on mid-game (reconnect?), TV sleep/wake with game
   open, unplug network (offline screen EN/TA, retry works?).
7. Leave exhibition/attract running 1 hour; note heat, freezes, screensaver.
8. Report: model/year, self-test report, fps feel per game, latency feel,
   every key that misbehaved, photos of any broken screen.

## Known limits

- Tamil strings in new TV copy are not native-speaker checked.
- QR on download page is a placeholder graphic, not scannable yet.
- `tv.movenwow.com` must be provisioned before shells work end to end.
- Store submission, Samsung partner process, and real-TV fixes are owner-paced.
