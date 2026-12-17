# Phone camera (WebRTC over the LAN)

Use this when the computer has no webcam, or you simply prefer the phone. The phone streams its camera to the computer over Wi-Fi (WebRTC, no cloud); hand tracking still runs on the computer, and video never leaves your network.

## Why HTTPS

Phone browsers only allow camera access on HTTPS pages (or `localhost`). The server therefore needs a certificate for the computer's LAN address.

## Run it

1. Find the computer's private LAN IP (for example `192.168.1.20`). Only `10.x`, `172.16-31.x` and `192.168.x` addresses are accepted.
2. Make a certificate and key for that IP (for example with `mkcert 192.168.1.20`). Keep them out of the repo (`certs/`, `*.pem` and `*.key` are git-ignored).
3. Build and start (default port 9443):

   ```sh
   npm run build
   LAN_HOST=<laptop LAN IP> TLS_CERT=<cert path> TLS_KEY=<key path> npm start
   ```

   In Windows PowerShell:

   ```powershell
   npm run build
   $env:LAN_HOST='<laptop LAN IP>'; $env:TLS_CERT='<cert path>'; $env:TLS_KEY='<key path>'; npm start
   ```

4. On the laptop open `https://<LAN IP>:9443`, press **Hand Playground**, then **Use my phone as camera**.
5. Scan the QR code with the phone camera app and open the link. If the certificate does not cover that IP (or your phone does not trust it), accept the certificate warning on the phone. Allow camera access when asked.
6. The phone shows "Connected — look at your TV" and the playground starts with the phone's video. Use the phone's **Switch camera** button for the front or rear camera; the screen is kept awake.

Other settings (environment variables, or a git-ignored `.env` in the repo root): `PORT` (default 9443), `ROOM_TTL_SECONDS` (default 300, how long an unscanned QR code lives; a new one appears by itself).

Without `TLS_CERT` and `TLS_KEY` the server runs plain HTTP on `127.0.0.1` only. That is fine for the laptop webcam and for trying the phone page on the same computer, but a real phone cannot use it.

## Dev server

`npm run dev` (port 5180) proxies `/ws` to `http://127.0.0.1:9443`. To pair in dev, run `npm start` (HTTP mode) next to it and open `http://localhost:5180`. A phone cannot use plain HTTP, so use the HTTPS setup above for real phones.

## Troubleshooting

- "Phone camera needs a secure page": the host page was opened over plain HTTP on a LAN address. Open the `https://` address instead.
- Pairing fails or the phone says it cannot reach the game: the phone and computer must be on the same Wi-Fi (not a guest network or mobile data), and the firewall must allow the port.
- The camera asks again after a screen lock: tap **Tap to resume camera** on the phone; the link stays valid.
- Phone drops mid-play: the playground keeps running and shows the QR code again; scan it or reopen the phone page.
- The phone camera only works while the camera page stays open on the phone.

Real-phone pairing has only been tested with Chromium's fake camera in automated tests.

## Diagnostics log (owner device tests)

Start the server with `DIAG_LOG=logs/diag.jsonl` (in addition to the usual LAN/TLS variables). The laptop
and the phone then send one record per second (plus state changes, errors and warnings) to
`POST /api/diag`, and the server appends them as JSON lines to that file (relative paths start at the repo
root). This needs the built app from `npm start` (`http://localhost:9443` or the HTTPS address); the dev
server on port 5180 logs nothing. Without `DIAG_LOG` the
endpoint reports `{ "enabled": false }` and the pages send nothing.

Only numbers and states are logged: tracker rates, drops, timeouts, render fps and quality tier, hand
positions in logical 1280x720 coordinates, camera size/fps and WebRTC video stats. Never video, images,
pairing tokens, SDP or ICE candidates (the client and the server both scrub them). `logs/` is git-ignored.
