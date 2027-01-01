# Motion core improvements

One section per part of the work. Nothing here has been tried on real devices unless it says so.

## Pairing and recovery (browser)

Covers requirement R27 and the audit findings C5, C6, C7 (page side), C8, C9, C11, C13, C14, C15, C17, K14 and K18. For playing
in a browser. The Android TV and phone app keep their own link (see `docs/android-app.md`).

### Who may be in a room

| Secret | Who has it | What it does | Where it is kept |
|---|---|---|---|
| Room token | The QR code | Asks to join this room | Server and host page memory, the phone's page |
| `resume` | The game screen only | Takes the same room back after its socket dropped | Host page memory |
| `rejoin` | The paired phone (and its host) | Shows that this is the phone that was here; finds the room under a new token | Phone: page memory and `localStorage`. Host: page memory |

All three are 128-bit random values from the server. None is logged. This is protocol version 3: both pages
and the server have to be of the same version, so after this update open pages must be reloaded once. From
this version on a page says so itself when the server is of another version.

### What happens when something drops

| Event | Now |
|---|---|
| The game screen's socket drops | The server keeps the room for 120 s. The screen comes back with `resume`. The WebRTC link and its data channel stay, so moves keep coming and the round goes on. The phone says "The game screen is coming back" |
| The same, and there is no direct link (different networks) | The round waits, paused. The screen takes its room back and the phone is still in it: no scan |
| The phone's socket drops | It comes back with `rejoin` and is let in at once. The game shows the lost phone for that moment, as before |
| The server starts again | Rooms live in server memory, so they are gone. The screen makes a new room and hands over the `rejoin` secret of its phone; the phone keeps asking with its old token plus `rejoin`, and the server finds the new room by it. No scan, and with a direct link no gap. The screen shows a new QR code later, because the old token is dead |
| The phone's page is closed or reloaded, and the same phone scans again | Known by `rejoin` from its storage: let in at once. A browser that blocks storage, or another browser on that phone, counts as another phone |
| Another phone scans while one is connected, or dropped less than 120 s ago | The screen asks "Another phone wants to be the camera": **No, keep ours** or **Allow**. No answer in a minute means no |
| The phone pressed **Stop** | Its place is free at once |
| The game screen's page is closed or reloaded | The room is given up and the phone is told to scan again. The pairing is not kept over a reload |
| The screen stays away longer than 120 s | The room closes. The phone says so; **Retry** there finds the screen's new room by `rejoin` |

Limits: one server process (rooms are not shared between instances). With more than two minutes of a
dead server *and* no direct link, the pairing stops with an error; the game page tries again every 15 s.

Why the phone cannot simply re-use the old token after a server restart: everybody who ever scanned the
code knows that token, so somebody else could open a room under it and receive the phone's moves or
video. Only the paired phone and its own host know `rejoin`.

A half-dead socket (the device changed its network) used to be noticed after 30 to 40 s. The screen now
asks the phone for a sign of life every second. When either end hears nothing for 4 s, or the browser
reports that it is online again, it checks the server and gives the socket up after another 4 s.

### A lost camera on this device

`BodyCamera` has `getCameraStatus()`, `subscribeCameraStatus()` and `retryCamera()`. A webcam that ends
or falls silent, or an error the Android app reports after the start, becomes `lost`. The camera is opened
again after 0.3 s (2 s when it only fell silent), then after 1, 2, 4 and every 8 s, for two minutes. In
exhibition mode it never stops trying. A camera that is plugged in is tried at once. The model, the player
lock and the game stay. A running round is paused with its score. The page shows what is wrong, and **Try again**.

No camera stays on after Stop: a picture the browser hands over after a stop or a second switch is put out
at once (tested with 300 random orders of events). A switch that fails now also hands the re-opened old
camera to the game; before, the game kept a dead picture.

### Which trouble is it

`cameraTrouble()` in `input/cameraTrouble.ts` (pure) gives one of:

| Trouble | When | Stops the game |
|---|---|---|
| `phone_link` | Nothing from the phone for 1.5 s, this screen is online | yes |
| `phone_camera` | The phone answers and says that its camera is off | yes |
| `camera_stopped` | This device's own camera is `lost` | yes |
| `network` | Neither the phone nor the server can be heard | yes |
| `slow` | Fewer than 5 readings a second, or none for 2 s although the link works | no |
| `internet` | The server is away, the phone's direct link works | no |

The page looks four times a second, so a sentence shows within about two seconds. Sentences are in English
and Tamil. **The Tamil has not been checked by a reader.**

### The phone's own tracking

- Its speed is judged every 5 s. Two slow looks in a row (below 5 results a second), or one without any result,
  switch to video. A locked phone or a camera in use elsewhere is not judged.
- A phone found too slow is asked again with a later game, after a rest of 1, 2, 4 ... 10 minutes, and must then
  reach 8 results a second.
- The screen lets its own copy of the model go after the phone has tracked for 10 s, and waits 3 s before loading it
  when the phone drops.
- The choice between graphics chip and processor is measured once per visit, on the screen and on the phone.
- The app looks for two people at every camera start. No readings at all no longer counts as a slow device.

### Numbers for diagnostics

`BodyCamera.linkStats()` gives `cameraFps`, `roundTripMs`, `route`, `interruptions` and `readingAgeMs` for every camera.
`ActiveConnection.linkStats()` has more about a paired phone (`serverRoundTripMs`, `serverUp`, `quietMs`, `phoneCamera`).
The round trip runs the way the moves run: on the data channel when it is open, else through the server.

### Open

- Not tried on real phones, TVs or webcams. The tests use fakes, the real server, and Chromium's fake camera.
- A short drop of the *phone's* socket still shows as "Phone disconnected" for a moment although the direct link works.
- The crop round the player (C11) is still not used for the phone's video. `docs/motion-core.md` said that it was; the
  table there is corrected, the code is unchanged.
- In Skybound the app still goes down to one person on a very slow device (`followOne`), which makes crossings
  harder to tell apart. That is a choice between speed and certainty, and is left as it was.
