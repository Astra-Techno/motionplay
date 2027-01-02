# MoveNWow for LG webOS TV

MoveNWow on LG is a **thin hosted shell**: the `.ipk` in `webos/` contains only a
loader page, `appinfo.json` and icons. The loader opens the hosted game, the TV
renders it, and the phone is the camera (LG gives third-party apps no camera API,
so phone pairing is the only camera path — see the plan in
`~/workspace/projects/movenwow-webos-tizen-plan.md` §2).

> **Not yet verified on a physical LG TV or by LG.** Everything below is built and
> structure-validated on a PC only. First real-TV run is Phase 0 of the plan.

## The one config point

`webos/index.html` opens **`https://tv.movenwow.com/`** by default, appending
`?platform=webos-tv` so the hosted build can recognise the shell. To point a
package somewhere else (staging, a LAN server for Developer Mode), do not edit
the source — pass the address to the packaging script, which rewrites only the
staged copy:

```sh
node scripts/webos-package.mjs                                  # production URL
node scripts/webos-package.mjs --url https://staging.example.com/
node scripts/webos-package.mjs --url http://192.168.1.3:9080 --allow-http   # LAN test only
node scripts/webos-package.mjs --check                          # validate sources, package nothing
```

The loader checks the host answers before redirecting. Offline, it shows an
English/Tamil "No internet connection" screen with **Try again** / **Open anyway**
(remote Left/Right + OK), retries by itself every 15 seconds, and retries when
the TV reports it is back online.

## Shell details (`webos/appinfo.json`)

- App id `com.astratechno.motionplay` (kept from the first developer build and
  matching the Android package). **The id is locked at first store submission** —
  if a MoveNWow-branded id is wanted, change it before submitting, not after.
- `resolution: 1920x1080` (LG web apps are 1920×1080 or 1280×720; no UHD web apps).
- `disableBackHistoryAPI: true` — the Back key (keyCode **461**) is delivered to
  the app instead of driving browser history, so the hosted game handles Back
  itself (menus first, exit at the root screen). The loader's own root screen
  attempts `webOS.platformBack()` / `window.close()` on 461.
- `requiredACG: []` — no LG internal APIs are used; the empty list is what LG
  requires from webOS TV 27.
- Version `0.2.0`. Bump it for every store submission.

## Icons

| File | Size | Where it goes |
|---|---|---|
| `webos/icon.png` | 80×80 | in the package |
| `webos/large-icon.png` | 130×130 | in the package (also the loader splash) |
| `webos/icon-400.png` | 400×400 | **Seller Lounge upload only**, not packaged |

`icon-400.png` was upscaled from `large-icon.png` (130×130) with ffmpeg lanczos,
so it is softer than true 400×400 artwork. Replace it with a render from the
original master artwork before submitting if one exists. The packaging script
validates all three sizes and refuses wrong dimensions.

## Packaging

```sh
node scripts/webos-package.mjs
```

This validates `appinfo.json` (JSON, required fields, `disableBackHistoryAPI`,
`requiredACG`, resolution), the loader's config point and 461 handling, and icon
dimensions; stages `dist/tv/webos/app/`; then:

- if LG's `ares-package` CLI is on PATH, produces the real
  `com.astratechno.motionplay_0.2.0_all.ipk` in `dist/tv/webos/`;
- otherwise writes `com.astratechno.motionplay_0.2.0_structure-check.zip` with
  the same file layout and verifies the zip structure. **That zip is not
  installable** — it exists so layout mistakes surface on the PC, not on a TV.

`scripts/webos-stage.mjs <origin>` remains as the quick LAN variant staging into
`reports/webos-stage/` for a manual `ares-package` run.

## Install on your LG TV (Developer Mode) — Mathavan's steps

One-time setup (needs an LG developer account and LG's webOS TV CLI on the PC;
installing that CLI is a system-software install, so it needs your go-ahead):

1. Create an LG developer account at <https://webostv.developer.lge.com>, then
   register as a seller at Seller Lounge (<https://seller.lgappstv.com>) — free,
   India is fine. Use the same account on the TV.
2. On the TV: open the LG Content Store, install the **Developer Mode** app, sign
   in, turn **Dev Mode Status** on, and note the TV's IP address and the
   passphrase/key shown. Keep the TV and PC on the same Wi-Fi.
3. On the PC: install the webOS TV CLI (`ares-*` tools) from LG's developer site,
   then register the TV once:
   `ares-setup-device` (name it e.g. `lg-tv`, enter the TV IP and passphrase),
   and check with `ares-device-info --device lg-tv`.
4. Build the package pointing at a server the TV can reach. For the hosted
   production address: `node scripts/webos-package.mjs`. For a PC on the same
   LAN serving the game: `node scripts/webos-package.mjs --url http://<PC-IP>:9080 --allow-http`
   (the phone-pairing QR still needs an HTTPS address the phone can reach — see
   [phone-camera.md](phone-camera.md)).
5. Install and launch:
   ```sh
   ares-install --device lg-tv dist/tv/webos/com.astratechno.motionplay_0.2.0_all.ipk
   ares-launch --device lg-tv com.astratechno.motionplay
   ```
6. Test on the TV: loader → game, arrows/OK navigation, Magic Remote pointer,
   Back (461) in menus and at the root, phone-camera QR pairing, one full game,
   Wi-Fi off/on (offline screen + auto-retry), TV sleep/wake.
7. Developer Mode sessions expire and must be extended from the Developer Mode
   app while the TV is online. It is a testing tool, **not** a way to deploy to
   venues — venues get the store build.

## Seller Lounge submission checklist (do not submit yet)

Prerequisites first: `https://tv.movenwow.com` live with the TV build, real-TV
test results recorded, privacy policy URL on movenwow.com.

- [ ] Seller Lounge account (individual vs company name shown in store — decide).
- [ ] App id final (`com.astratechno.motionplay` unless changed before first submit).
- [ ] `.ipk` built with `ares-package` from `dist/tv/webos/app` at the production URL; version bumped.
- [ ] `icon-400.png` (400×400) uploaded; ideally re-rendered from master artwork.
- [ ] Store listing: title, description EN/TA, category, age rating, support email/URL, privacy policy URL.
- [ ] Screenshots from a real TV (1920×1080), not desktop captures.
- [ ] UX scenario document: how the app is used step by step, remote keys (incl. Back 461 behaviour), phone-camera pairing flow, offline behaviour. State honestly that content is hosted and updates server-side; LG requires approval for changes to an approved app, so confirm the hosted-content update policy via Seller Lounge 1:1 Q&A before submitting.
- [ ] LG app self-checklist completed with **real test results** (5-way navigation, Magic Remote pointer, Back behaviour, focus visibility) — only claim what was actually tested on a TV.
- [ ] Supported webOS versions / model years chosen (plan recommends 2023+, Chromium 94+).
- [ ] Submit, then answer LG pretest/function/content test defect rounds. Review duration is unpublished — plan weeks.

Nothing in this repo submits to LG automatically; submission is a manual
Seller Lounge action by Mathavan.
