# Skybound party mode

For playing at a party: quick rounds, names and a scoreboard for the night. Pick **Party** on
Skybound's start screen; it stays on when the app or page is opened again ("Leave party mode"
in Settings turns it off).

- **Rounds:** 60 seconds on the Easy course, slowly getting faster, with the Easy coaching
  cues. A crash stops the runner for about a second, then they run on. With a camera the
  round starts with a raised hand and a 3-2-1 countdown.
- **Starting:** the start screen shows the camera picture in a box and one big instruction
  ("Step into the box", "Step back…", "Raise a hand to start"). When more than one person is
  seen it asks everyone else to step back. During the round the camera follows only the player
  who started it (the player lock); the position strip warns before they leave the picture.
- **Names:** when a new player stands still in the box, the game asks "What's your name?" out
  loud, listens once (5 seconds, Indian English) and shows "Hi Anu!". If it hears nothing
  useful the player stays "Player N". Raising a hand starts the round at any point. The remote
  can fix the name: a recent name, "New player" (Player N, N = the coming round), "Type a name"
  or "Ask name again". In the app this uses the phone's own speech recognition (on the device
  where the phone can) and asks for the microphone the first time; in a browser the Web Speech
  API where it exists (Chrome sends the sound to Google to recognise it). Only the text is used.
- **Photos:** off until the host switches them on (Settings → "Ask players for a photo"). Then the
  game asks each new player after the name: "A photo for the board? Raise a hand for yes", with a
  line that children need their parent's yes. A raised hand is the yes, and "Smile! 3-2-1" follows;
  no hand within 7 seconds means no photo. While it asks, a raised hand does not start the round.
  Photos stay on the device (in the app's own storage, never uploaded or put in the repository).
  Board, scores and photos go by themselves 12 hours after the last round, also when the app is
  never closed.
- **Results:** score, distance, coins, stumbles, the rank tonight and the top 10, with "Play
  again" (same name) and "Next player". First place over an earlier score shows "New high
  score!". A player who walks away from the results for a few seconds makes room for the next
  one; a round paused for 12 seconds because the player left ends with its score.
- **Demo:** after 20 seconds with nobody in front of the camera (or no key pressed when
  playing with the keyboard), the runner plays by itself under "Step into the box to play".
- **Feedback:** Settings takes the link to a feedback form; the results screen then shows it
  as a QR code. With no link there is no QR code.
- **Remote:** arrows move between the buttons, OK presses. Typing a name or the link uses the
  phone's or computer's keyboard.

Everything is saved on the device only (`localStorage`, keys `skybound.party.v1` and
`skybound.party.photos.v1`): the scores, the round count, the settings and the photos of the
best 30 scores and the newest 10 rounds. Settings → "Clear tonight's scores and photos" (press
twice) starts a new night and keeps the settings.

If you switch photos on, tell guests that the game asks for one for tonight's board.

## The New Year look

From December 20 to January 7 party mode wears a New Year look (`newYear.ts`,
`fireworks.ts`, `FireworksSky.vue`):

- **Night:** the game world stays moonlit for the whole run in party mode, and soft fireworks
  open over the sky on the start, results and attract screens (none during a round). They fade
  in and out without flashing. The TV graphics setting (or a slow device) gets fewer sparks at
  half resolution, and a device that asks for reduced motion gets none.
- **Pill and clock:** "New Year party · 2027" (the coming year in December). On New Year's Eve
  a "New Year in hh:mm:ss" countdown shows on the attract screen and under the start screen;
  other evenings in the season count down to midnight from 6 PM. For two hours after midnight
  the screens say "Happy New Year 2027!" and the fireworks get busier. The time is the
  device's own clock and time zone. Outside the season the pill says "Party night" and there is
  no clock.
- **Attract loop:** the gold Skybound title, "Step into the box to play" and tonight's top 3
  in photo medallions (gold, silver, bronze), then every 12 seconds "Tonight's top 10" with a
  photo podium and rows 4 to 10, in turn.
- **Start screen:** the camera in a glowing frame with the play box, a speech bubble for the
  greeting ("Hi Anu!" and what was heard) and three steps (step into the box, say your name,
  smile for the board) that tick off as they happen.
- **Results:** "New high score!" with a crown over the player's photo medallion and a gold
  name plate, the big score, the rank, distance, coins and stumbles, the top 5 and the feedback
  QR code in the corner.

Type: Lilita One for titles, scores and big words and Baloo 2 for labels, both bundled under
the SIL Open Font License (owner OK 2026-12-23, see `THIRD_PARTY_NOTICES.md`). They stand in
for the Adobe Fonts on the design page (Cooper Black, Montserrat), which can't be bundled
into an app.
