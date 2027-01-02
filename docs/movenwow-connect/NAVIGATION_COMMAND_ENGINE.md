# One list of commands

`packages/game-kit/src/commands/`. Whoever asks, with a button, a key, the remote, a hand, a word or the phone, asks for the same 27 commands.

`dispatchCommand(command, context, source)` answers: `done`, `confirm`, `not_now`, `not_here`, `repeated` or `failed`.

- **Who does it.** A page registers what it can do while it is open. The newest page comes first, the app's own answers last. So "start" works only where there is something to start, and "go on" only in a pause.
- **Asking first.** Twelve commands would end a round that runs (`ends` in `ids.ts`), a painting that is not finished included. Who is only heard is asked; a press on a button is not asked a second time. Hands have their own second hold.
- **Twice.** The same heard command within 1.2 seconds counts once. Louder and quieter count each time.
- **What is not in the list** cannot be asked by voice or hand: buying, paying, deleting, signing in or out, anything of the team or of a studio's operator. A test holds the list to that.

Keys and buttons of the game page still call the page directly where they always did; both end in the same functions. Crossed arms, voice and phone go through the engine.

The menu in a round: go on, start again, how hard, change player, help, home, end, talk to Moti.

Tests: `tests/unit/connectVoice.test.ts`.
