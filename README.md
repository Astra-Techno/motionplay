# MotionPlay

MotionPlay is a home for motion gesture games.

## Setup on a fresh copy

Needs Node 22.

```sh
npm ci
npm run setup:assets   # installs the hand and body tracking files into apps/web/public
npm run build
```

`setup:assets` copies MediaPipe's wasm from `node_modules` and downloads the two tracking models, and keeps a file only if it matches `scripts/asset-manifest.json`. Run it again any time; files that already match are left alone. `--check` only checks, and `--update` accepts new upstream files and rewrites the manifest.

`npm run build` stops with an error if any of those files is missing or wrong, so a deploy cannot go out without hand tracking.

## Play locally

Run `npm run dev` and open [MotionPlay](http://localhost:5180/) or [Skybound setup](http://localhost:5180/play/setup?game=skybound&change=1). The dev server supports keyboard, webcam and same-computer pairing tests. To use a physical phone, open the game over [LAN HTTPS](docs/phone-camera.md#run-it-with-a-physical-phone) or on your hosted HTTPS site.

## Android app

`android/` is an Android app that runs the games with native body tracking (phone or TV box). GitHub Actions builds a debug APK; see `docs/android-app.md`.

## Run it online (Railway or similar)

Set `PUBLIC_ORIGIN` to the site's public https address, for example `https://motionplay.up.railway.app`. The server then listens on all interfaces on `PORT` (set by the host), accepts the pairing connection only from that address, and limits connections by the client address the proxy reports (`X-Real-IP`). Do not set `TLS_CERT`/`TLS_KEY`; the host provides HTTPS.

- Build command: `npm run setup:assets && npm run build`
- Start command: `npm start`
- Health check: `/healthz`

Webcam play works from anywhere. A phone used as the camera tracks the player itself and sends only the moves through the server, so it works from any network. Only phones that cannot track fall back to sending video, which needs the phone and the computer on the same Wi-Fi, because the video goes directly between them and never through the server. See `docs/phone-camera.md`.
