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
- **Names:** "Next player" shows who plays. Pick a recent name, "New player" (Player N, N =
  the coming round) or "Type a name".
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

Everything is saved on the device only (`localStorage`, key `skybound.party.v1`): the scores,
the round count and the feedback link. Settings → "Clear the scoreboard" (press twice) starts
a new night and keeps the link.
