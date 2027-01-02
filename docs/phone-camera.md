# Phone camera

## Playing Skybound in a shared room

Set the phone where it can see the player's shoulders and hips across all three lanes.
Stand in the middle of the camera view and raise a hand to start. During the run Skybound
keeps the controls assigned to that player. It holds the course briefly when the player is
obscured and goes on when two matching readings return. If the run pauses and the player
returns to a different spot, ask everyone else to step aside and select **Find me again**.
The player recalibrates and keeps their run.

Fresh browser pairing codes enable a coarse shirt-colour summary alongside body points.
The phone computes it from the frame used for pose detection. Only the summary travels
with the landmarks. The camera frame used to compute it stays on the phone. Update both
ends of the Android app link to use the same matching cue there.

Use this when the computer has no webcam, or you simply prefer the phone. By default the phone tracks the player itself and sends only the moves (see below). Phones that cannot track stream their camera to the computer over Wi-Fi instead (WebRTC, no cloud), and tracking runs on the computer. Video never leaves your own devices and your network.

## Tracking on the phone (default)

When the phone pairs, the computer asks it to run body tracking itself (`track_request`). The phone loads
the same MediaPipe model, tracks its own camera and sends only the landmarks: one compact message per
result (`track`, Int16 fixed-point points in base64, about 0.3 kB for one body and 0.8 kB for two hands),
at most 30 per second on average. A body message carries only the 13 joints the game reads, and 3D points
only for the arms. A result is skipped while about one message is still waiting on a slow uplink, so the
computer gets fresh moves instead of a queue of old ones. When the phone and computer share a Wi-Fi network, the moves go straight from the phone to the computer over the WebRTC connection; otherwise the MoveNWow server passes these messages between the paired phone and computer, so the
two do **not** need to share a Wi-Fi network: any HTTPS host running the server works. While the phone
tracks, it pauses its video (no video is sent at all), and the computer feeds the landmarks into the same
smoothing and move detection as local tracking, timed by the phone's capture clock.

The phone shows "Tracking your moves on this phone. No video is sent." Phones that cannot track fall back
to sending video (the old path below), which needs the same Wi-Fi:

- the model does not load, or the browser cannot read camera frames (no tracker);
- after a 2 s warm-up the phone tracks fewer than 5 results per second ("too slow"; a smart TV tracking the video itself is slower still);
- later, when it falls below that for about 10 s (a hot phone), or gives no result for 5 s. A later game asks it again after a rest.

If the direct video link fails while the phone is tracking, nothing changes: tracking keeps going over the
server. Message rate is limited on the server (35 per second, bursts of 50, extra messages dropped quietly),
only the paired phone may send them, and only to its own computer.

## Talking to Moti on the phone

With voice control on at the game, the phone's page shows "Talk to Moti". The phone understands one sentence with its browser and sends only the name of a command, never sound or words: [CAMERA_COMPANION_VOICE.md](movenwow-connect/CAMERA_COMPANION_VOICE.md). Needs HTTPS, as the camera does.

## When something drops

Nobody has to scan again when the game screen's or the phone's connection blinks, or when the server starts
again. The phone is known by a secret of its own. Another phone that scans the code while one is connected,
or within two minutes after it dropped, gets in only when somebody at the screen chooses **Allow**. Details:
[commercial-edition/MOTION_CORE_IMPROVEMENTS.md](commercial-edition/MOTION_CORE_IMPROVEMENTS.md#pairing-and-recovery-browser).

Not yet verified on real phones: tracking speed on phones, delay across networks, and whether the phone's
camera orientation matches the video path in every case.

## Why HTTPS

Phone browsers only allow camera access on HTTPS pages (or `localhost`). The server therefore needs a certificate for the computer's LAN address.

## Run it with a physical phone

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
   $env:LAN_HOST='<laptop LAN IP>'
   $env:TLS_CERT='<cert path>'
   $env:TLS_KEY='<key path>'
   npm start
   ```

4. On the laptop open `https://<LAN IP>:9443`, pick a game, then choose **Use my phone as camera**. To go straight to Skybound setup, open `https://<LAN IP>:9443/play/setup?game=skybound&change=1`.
5. Scan the QR code with the phone and open the link. Both devices must trust the certificate for that IP. If either shows a certificate warning, fix the address or certificate before granting camera access.
6. When the phone connects, the laptop opens the game. Keep the phone page open. Use **Switch camera** on the phone to change between front and rear cameras.

Other settings (environment variables, or a git-ignored `.env` in the repo root): `PORT` (default 9443), `ROOM_TTL_SECONDS` (default 300, how long an unscanned QR code lives; a new one appears by itself).

**TV that cannot trust the certificate** (a built-in TV browser that rejects the secure pairing connection even after you click through the warning): add `TV_HTTP_PORT=9080` and open `http://<LAN IP>:9080` on the TV. The TV only displays; the QR code still sends the phone to `https://<LAN IP>:9443` for the camera. The TV asks the server for that address up to three times. If it gets no answer, it shows an error with **Try again** instead of a code for the plain-HTTP page, where the phone camera could not open. This works only with `LAN_HOST`, `TLS_CERT` and `TLS_KEY` set. Pairing messages to the TV are not encrypted on your Wi-Fi (never video). The TV uses WebGL2 there, because WebGPU needs HTTPS. Windows Firewall may have to allow the port.

**Smooth play on a TV:** on the TV's home page, set **Graphics** to **TV (smooth)** with the remote (up from **Play**, then left or right and OK). It turns off the glow and post-processing passes and renders at most 1280x720, which the TV scales up. **Auto** picks this by itself when the TV browser names itself as a TV; TV Bro and some others don't, so set it by hand there. **Full detail** keeps every effect and can stutter on a TV. The setting is remembered on that TV.

Without `TLS_CERT` and `TLS_KEY` the server runs plain HTTP on `127.0.0.1` only. That is fine for the laptop webcam and for trying the phone page on the same computer, but a real phone cannot use it.

## Test on one computer

Run `npm run dev` once. Open [Skybound setup](http://localhost:5180/play/setup?game=skybound&change=1) and choose **Use my phone as camera**, **Test pairing on this computer**, then **Open the test camera in a new tab**. The second tab acts as the phone. For normal laptop play, select the computer camera or keyboard directly.

Vite starts its own signaling server on a private loopback port and forwards `/ws` and `/api/pairing-origin` to it. No second command or service on 9443 is needed. The test link uses `localhost`, which points to the device that opens it. A physical phone needs the HTTPS setup above or a hosted MoveNWow HTTPS site. Open the game on that site before scanning so both devices use the same server.

## Troubleshooting

- Setup keeps trying to reach the pairing server for up to a minute, so a hosted server that was asleep has time to start. After eight seconds it says it is still connecting. If the minute passes, it offers **Try again**. Make sure the server is running. On a hosted site, check that the proxy forwards WebSocket upgrades on `/ws` to the same MoveNWow server as the page.
- If port 5180 is already in use by MoveNWow, open the existing page and refresh it. Starting a second Vite process on that port will fail.
- "Phone camera needs a secure page": the host page was opened over plain HTTP on a LAN address. Open the `https://` address instead.
- Pairing fails or the phone says it cannot reach the game (video fallback only): the phone and computer must be on the same Wi-Fi (not a guest network or mobile data), and the firewall must allow the port.
- The camera asks again after a screen lock: tap **Tap to resume camera** on the phone; the link stays valid.
- Phone drops mid-play: the round waits with its score and shows the QR code again. The phone comes back by itself while its page is open; otherwise scan again with the same phone.
- "Another phone wants to be the camera": somebody else scanned the code. **Allow** changes the camera to that phone, **No, keep ours** sends it away.
- The phone says "Ask at the game screen": choose **Allow** there.
- "The camera has stopped": plug the webcam in again. The game finds it by itself; **Try again** looks at once.
- After an update of the server, an open page can say that versions differ: reload it.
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

### Checking Skybound response on a TV

Use the same phone position, light and HDMI input for both runs. Compare the TV's normal
picture setting with Game Mode if available. Calibrate each player standing comfortably
with shoulders and hips visible. Try ten lane changes, jumps and ducks each, then stand
still for 30 seconds. Record missed, extra and idle actions separately. After a camera
pause longer than three seconds, stand still again for calibration.

When playing Skybound with a phone, open **Game controls → Show tracking**, or press **D**.
If the phone is running the pose model, the panel shows its frame size, orientation and
the route taken by most recent updates. **Direct** means landmarks arrived over WebRTC.
**Server relay** means they arrived through the signaling server. **Waiting for poses**
means the game hasn't accepted a result in the last second. If the phone uses the video
fallback, the panel shows the receiving device's local tracker instead.

- **Updates/s** counts accepted results in the last second. **Inference** is the phone's
  processing time for the latest accepted result.
- **Jitter** (`phoneJitterMs`) averages extra delay relative to the fastest recent path.
  **Stale poses skipped** (`phoneStaleFrames`) counts late results discarded since the
  game started tracking. A jump in this counter during a network interruption is expected.
- Neither number measures motion-to-display latency. For an independent check, record
  the player and TV together locally at a known frame rate. Count frames from movement
  onset to the first visible response.

The game ignores body results more than 120 ms behind the fastest recent path. It can
adjust to a slower path after at least three results over 250 ms on the same route, if
capture and delivery advance at similar rates. Silence and rapidly draining queues do
not count as stable delivery. A fresh result can pass immediately.

After rotating the phone, stay in view with shoulders and hips visible. If the new framing
shifts you slightly, the game waits for a consistent match before recalibrating. If the
round has paused, wait for the hand prompt and raise a hand to resume. Avoid **Start again**
unless you want to reset the run.
