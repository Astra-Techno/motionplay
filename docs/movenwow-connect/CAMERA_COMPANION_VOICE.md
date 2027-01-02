# The phone as microphone

The phone that is the camera (its web page, `/camera`) shows "Talk to Moti" when voice control is on at the game. It is nearer to the player than the TV.

- The phone understands the sentence itself, with its browser's recognition, and sends only the name of a command: `{"type":"command","seq":4,"command":"PAUSE_GAME"}`. There is no field for words, and the server refuses a message with one more.
- One press, one sentence of at most seven seconds. A coral dot shows that it listens. Leaving the page closes it.
- What would end a round is asked on the big screen. Yes and No can be said or pressed on the phone; the TV's own microphone stays closed meanwhile.

**Who can command.** Only the phone that somebody let into this room: the server passes `command` on from the room's phone to the room's game and from nobody else. The game takes it only while it offers voice, only names it knows, each `seq` once and in order, and the same command once in 1.2 seconds. The limits on messages for each connection count for it too. Nothing that buys, deletes or signs out exists.

Tests: `signaling.test.ts`, `transport-session.test.ts`, `connectVoice.test.ts`, and `pairing.spec.ts` with a game and a phone in two browsers.

**Not built:** the same in the Android app when it is the camera of a TV. That way has its own protocol in Java (`LinkProtocol`); it needs a message there on both sides and real devices to try it. **Not measured:** what listening costs a phone that tracks at the same time.
