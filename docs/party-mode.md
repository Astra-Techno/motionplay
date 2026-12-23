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
- **Photos:** after the name, "Smile! 3-2-1" and a small head-and-shoulders photo goes next to
  the name on the board and the results ("Retake photo" on the remote). The start screen says
  so. Photos stay on the device (in the app's own storage, never uploaded or put in the
  gallery); Settings turns them off, and clearing the scoreboard clears them. A new night starts
  by itself 12 hours after the last round, which clears the board and the photos too.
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

Tell guests that the game takes their photo for tonight's board.
