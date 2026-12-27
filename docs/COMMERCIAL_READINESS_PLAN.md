# Commercial readiness plan

For the StartupTN presentation on 8 January 2027. What was planned, in which order, what was decided on the way, and what comes after. What is done and what is not stands in [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md).

## Order

| Step | What | Why in this place |
| --- | --- | --- |
| P0.1 | Baseline, failing tests, checks on GitHub for every push | Nothing else can be trusted before |
| P0.2 | Tracking: real camera rate, dim rooms, heat, reconnecting, children's arms, test numbers | A game that misses a move is over for a visitor |
| P0.3 | Home screen, settings, TV remote everywhere | The first thing a visitor sees |
| P0.4 | Exhibition mode | Lets the stand run with nobody at the remote |
| P0.5 | Release candidate app with its own download | Tried on real devices while the rest is built |
| P1.1 | One voice for Moti in all games | Recordings can then come in at any time |
| P1.2 | Brain Jump: more topics, three ages, sitting, a page for grown-ups | |
| P1.3 | Dance Twin studio | Newest and least proven, so it comes last and changes no round |
| P2 | Selfie avatar, facial expressions, sharing by QR | **Not built.** Only after the studio has run on real devices |

No new games before the presentation. The five games keep their rules, times and scores.

## Decisions

- **Its own download.** The release candidate is `motionplay-startuptn.apk` on the `android-startuptn` release page. It has the same app id and key as the main app, so it installs over it and back. `android-latest`, `android-preview` and the learning app (`android-learning`) are not touched by this branch.
- **Not merged by itself.** The owner merges; until then the main app stays what it is.
- **No new packages.** Recording, finding a beat, the voice queue and the exhibition are own code on what the browser and Android already have.
- **Exhibition safety.** A real bat is off by default, a running round is never cut, and the studio is hidden, so visitors are not filmed.
- **Numbers, not people.** Exhibition mode keeps counts, minutes and best scores for 14 days on the device. No names, no pictures, nothing sent.
- **Moti does not pretend.** Without a recording the device's voice speaks, and without a voice the words are shown. No made-up recordings.
- **Automatic tests draw little pictures.** The test computers have no graphics card (1 to 7 pictures a second at full size), so browser tests run in a small window with the TV graphics. Speed is therefore not tested there; that needs real devices.

## Before 8 January

1. Go through [`DEVICE_TESTING_CHECKLIST.md`](DEVICE_TESTING_CHECKLIST.md) on the devices that will stand in the hall. Nothing on it has been ticked yet.
2. Have the Tamil read by a native speaker and the lessons by a teacher ([`MOTI_VOICE_ASSET_MANIFEST.md`](MOTI_VOICE_ASSET_MANIFEST.md)).
3. Record Moti, most needed first: Wall Volley's calls, Brain Jump's own lines, then the questions.
4. A rehearsal of an hour in exhibition mode, with strangers walking past.
5. Freeze: after the rehearsal only faults are fixed.

## After the presentation

- A release build signed with an own key, and a store listing. Today's APK is a debug build with the usual test key.
- An update check inside the app.
- Selfie avatar and sharing, once consent, storage and deletion are thought through for children.
- A school dashboard, if schools ask for one.
