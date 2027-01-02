# MoveNWow for Samsung Tizen TV

MoveNWow on Samsung is a **thin hosted shell**, mirroring the LG one: the `.wgt`
in `tizen/` contains only `config.xml`, a loader page and an icon. The loader
opens the hosted game, the TV renders it, and the phone is the camera.

> **Not yet verified on a physical Samsung TV or by Samsung.** Everything below
> is built and structure-validated on a PC only. First real-TV run is Phase 0 of
> the plan (`~/workspace/projects/movenwow-webos-tizen-plan.md`).
>
> **The India gate:** Samsung **Public Sellers can launch in the United States
> only.** Launching in India requires **Partner Seller** status — an offline
> contract with Samsung plus a Samsung Content Manager's approval. Start that
> conversation early; it is a business process, not a build step. Confirm the
> current rule first thing inside Seller Office, as store details here come from
> Samsung's public docs/guides checked Jan 2027.

## The one config point

`tizen/index.html` opens **`https://tv.movenwow.com/`** by default, appending
`?platform=tizen-tv`. `tizen/config.xml` declares the matching
`<access origin="https://tv.movenwow.com" subdomains="true"/>`. The packaging
script rewrites both together and refuses to package if they disagree:

```sh
node scripts/tizen-package.mjs                                  # production URL
node scripts/tizen-package.mjs --url https://staging.example.com/
node scripts/tizen-package.mjs --url http://192.168.1.3:9080 --allow-http   # LAN test only
node scripts/tizen-package.mjs --check                          # validate sources, package nothing
```

The loader checks the host answers before redirecting. Offline, it shows an
English/Tamil "No internet connection" screen with **Try again** / **Open anyway**
(remote Left/Right + OK), retries every 15 seconds, and retries when the TV
reports it is back online.

## Privileges: deliberately minimal

`config.xml` declares exactly one privilege:

- `http://tizen.org/privilege/tv.inputdevice` — required so the loader can call
  `tizen.tvinputdevice.registerKeyBatch()` for the colour keys
  (ColorF0Red…ColorF3Blue) and media keys (MediaPlayPause, MediaPlay, MediaPause,
  MediaStop, MediaRewind, MediaFastForward). Without registration Samsung does
  not deliver those keys. Return (**10009**), arrows and OK arrive without it.
  Registration happens in the shell so the hosted app receives the keys too.
  At the loader's root screen, Return exits the app
  (`tizen.application.getCurrentApplication().exit()`), per Samsung's Return-key
  policy; inside the hosted app, Return is handled in-app with an exit
  confirmation at the root screen.

**`mediacapture` is not declared, on purpose.** It is a public-level privilege
and would enable `getUserMedia` where a camera exists, but most Samsung TVs have
no camera, USB-webcam support is model/app-specific, and MoveNWow's camera is the
phone. Unused privileges are a known Samsung pre-test rejection cause. If a
future model with a real camera is worth supporting, add
`http://tizen.org/privilege/mediacapture` to `config.xml` **and** to the
allowlist in `scripts/tizen-package.mjs` (it rejects unlisted privileges), with
the reason recorded here.

Other `config.xml` choices: package id `MoveNWowTV`, app id
`MoveNWowTV.MoveNWow`, profile `tv`, landscape, `hwkey-event="enable"`, version
`0.2.0` (bump for every store submission). `required_version="2.3"` keeps the
shell broadly compatible; the model groups actually certified are chosen in
Seller Office (plan recommends 2023+, Tizen 7.0 / Chromium M94+).

## Icon

`tizen/icon.png` is **512×423** (Samsung's in-package icon size), composed from
the existing MoveNWow ribbon artwork (`android/.../launcher_ribbon.png`, 432×432)
centred on the shell's dark background. The packaging script validates the size.
Seller Office will also ask for listing images and 1920×1080 screenshots from a
real TV — verify exact listing-image sizes inside Seller Office at submission
time rather than trusting this doc.

## Packaging (unsigned)

```sh
node scripts/tizen-package.mjs
```

This validates `config.xml` well-formedness (tags, attributes, entities), the
privilege allowlist, app/package ids, `<access>` vs `HOSTED_URL` agreement,
10009/registerKey handling in the loader, and the 512×423 icon; stages
`dist/tv/tizen/app/`; and writes `dist/tv/tizen/MoveNWow_0.2.0_unsigned.wgt`
(a zip of `config.xml`, `index.html`, `icon.png`) with its structure verified.

**Unsigned means not installable.** Samsung TVs only install signed packages.
Signing needs Samsung certificates (next section) and is done with Tizen Studio
/ the `tizen` CLI — deliberately not automated here, because the author
certificate is permanent and must be backed up by Mathavan.

## Install on your Samsung TV (developer mode + DUID certificate) — Mathavan's steps

One-time setup (needs a Samsung account and Tizen Studio on the PC; installing
Tizen Studio is a system-software install, so it needs your go-ahead):

1. Create a Samsung account and register at Samsung Apps TV Seller Office
   (<https://seller.samsungapps.com/tv>) — free. **Immediately confirm the
   Public (US-only) vs Partner (India) rule** and start the partner conversation
   if India launch is the goal.
2. On the TV: open **Apps**, press **`12345`** on the remote to open Developer
   Mode, turn it **on**, enter the **PC's IP address** as the host PC, then
   restart the TV. Keep TV and PC on the same Wi-Fi.
3. Note the TV's **DUID**: TV menu → Support → About This TV (or via Tizen
   Studio's Device Manager once connected). The distributor certificate is bound
   to this DUID — a package signed for one TV will not install on another.
4. On the PC: install **Tizen Studio** (with the TV extensions / Samsung
   Certificate Manager). In Certificate Manager create:
   - an **author certificate** — permanent identity for all future updates.
     **Back it up somewhere safe (file + password); losing it means updates can
     no longer be signed as the same app.**
   - a **distributor certificate** for developer mode, entering the TV's DUID.
5. Build and sign: `node scripts/tizen-package.mjs` for the staged app in
   `dist/tv/tizen/app/`, then sign/package that directory with the `tizen` CLI
   using your certificate profile (Tizen Studio: right-click project → Build
   Signed Package, or `tizen package -t wgt -s <profile> -- dist/tv/tizen/app`).
   For a LAN test build first:
   `node scripts/tizen-package.mjs --url http://<PC-IP>:9080 --allow-http`.
6. Connect and install:
   ```sh
   sdb connect <TV-IP>
   tizen install -n MoveNWow_0.2.0.wgt -t <TV device name from `sdb devices`>
   ```
   (or use Tizen Studio's Run on the connected TV).
7. Test on the TV: loader → game, arrows/OK navigation, Return (10009) in menus
   and at the root (exit confirmation), colour/media keys, phone-camera QR
   pairing, one full game, Wi-Fi off/on (offline screen + auto-retry), TV
   sleep/wake.
8. Developer certificates expire (about a year) and the app then stops working;
   per-TV DUID signing makes this a pilot/testing tool, **not** venue deployment.

## Store submission paths (do not submit yet)

Prerequisites first: `https://tv.movenwow.com` live with the TV build, real-TV
test results recorded, privacy policy URL on movenwow.com, author certificate
created and backed up.

### Public Seller — United States only

- [ ] Seller Office account as Public Seller.
- [ ] Signed `.wgt` (author cert + Samsung distributor cert for store submission, via Certificate Manager).
- [ ] Listing: title, description EN/TA, category, age rating, support contact, privacy policy URL, icon/listing images, 1920×1080 screenshots from a real TV.
- [ ] Choose model groups to certify (plan: 2023+).
- [ ] Upload → automatic pre-test (privileges, Return-key policy, package structure are classic failure points — our single-privilege shell is designed for this) → request certification → Samsung verification testing → defect rounds. Duration unpublished; plan weeks.
- [ ] Launch is **US only** on this path. Useful as a certification rehearsal, not as the India launch.

### Partner Seller — India (and other non-US countries)

- [ ] Offline contract with Samsung HQ/subsidiary + approval by a Samsung Content Manager. Start in Phase 0, in parallel with building; timeline is Samsung's, not ours.
- [ ] Partner status also unlocks partner-level APIs and alpha testing on up to 50 TVs (useful for venue pilots before public launch).
- [ ] Then the same signed-`.wgt` pre-test + certification flow as above, with India selected as a launch country.

Nothing in this repo submits to Samsung automatically; submission is a manual
Seller Office action by Mathavan.
