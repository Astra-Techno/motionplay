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
                                          │ landmarks only, local-first:
                                          │  same Wi-Fi → WebRTC data channel direct
                                          │  else → wss server relay (fallback)
                                   Phone browser (camera + MediaPipe on phone)
```

- LG camera access is partner-only; Samsung camera hardware is rare. Phone-as-camera
  is the product on both. Video never leaves the phone; only moves travel.
- TV internet is required to load the hosted build and to signal pairing
  (room, QR, WebRTC offer/answer). Landmarks then travel **local-first**:
  same Wi-Fi means a data-only WebRTC peer (LAN host candidates, no
  STUN/TURN, no video m-line ever) carries them phone→TV directly; if that
  path is unavailable (different networks, AP/client isolation, guest Wi-Fi,
  TV WebRTC limits) the server relay carries them and local is retried in
  the background every 15 s, upgrading automatically. The setup screen and
  phone page show the mode in EN/TA ("Same Wi-Fi · direct link" with
  measured round-trip ms, or "Internet link"). Offline exhibition is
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

## Same-WiFi local pairing (local-first)

How it works: pairing still starts through the server (128-bit room token in
the QR fragment, 300 s unpaired TTL, token is the authorization). Once the
phone joins, the TV offers a **data-only** WebRTC peer — no video
transceiver, so no video can ever flow — with LAN host candidates only (no
ICE servers). The phone recognises the data-only offer (no `m=video`) and
answers without attaching its camera. Landmark `track` messages then go
direct when the channel is open and under 1 kB queued, else through the
relay, same sequence numbers either way; stale/duplicate seq is dropped by
the pipeline. A 2 s ping/pong on the data channel measures round-trip and
jitter for diagnostics (`pairing_link` diag log + setup screen). No open
local endpoint exists: the only listener is the authenticated signaling
room, and direct messages pass the same paired/task/state validation as
relayed ones.

Platform allowances (honest matrix; real TVs not yet verified):

| Platform | Local direct path | Limits |
|---|---|---|
| LG webOS 23+ shell/browser | Data-only WebRTC in Chromium 94+; no camera privilege needed (phone tracks) | LG camera/WebRTC-video is partner-only — irrelevant here, no video. AP isolation on venue Wi-Fi can still block peer traffic → relay |
| Samsung Tizen 7+ shell/browser | Same data-only WebRTC; `tv.inputdevice` privilege only | Same AP-isolation caveat; shell loader is hosted, so first load needs internet |
| Android TV (native app) | Existing native pairing unchanged | — |
| Phone browsers (Chrome/Safari) | Answer data-only offer; camera stays on phone, secure context required for camera | iOS Safari WebRTC data channels supported; background tab suspends page → reconnect flow |

Mixed content: the TV page and phone page are both HTTPS (tv.movenwow.com),
so no mixed-content block; the direct peer is not an HTTP request. A plain
HTTP LAN test page cannot give the phone camera access — use the HTTPS
origin in the QR.

### Same-WiFi test protocol (owner's TVs)

For each TV (LG, Samsung, Android), phone + TV on the **same** Wi-Fi first:

1. Open the shell / tv.movenwow.com, choose phone pairing, scan QR.
2. Note the mode line: expect "Same Wi-Fi · direct link · N ms". Report N
   after 30 s of play, plus model/year and Wi-Fi band (2.4/5 GHz).
3. Play Motion Warriors one round; note gesture delay feel vs before.
4. Switch phone to mobile data (Wi-Fi off): mode should flip to
   "Internet link" and play continue. Wi-Fi back on: within ~15 s it should
   upgrade back to direct without rescanning.
5. Repeat with phone on guest Wi-Fi if available (expect Internet link).
6. Report: mode seen, ms number, any flip that did not recover, photos of
   the setup screen showing the mode line.
