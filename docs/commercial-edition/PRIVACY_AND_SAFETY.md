# Privacy and safety

This part is about the data of the studio's desk. The camera, tracking and play are described in the other documents of this folder.

## What the desk keeps, and for how long

| What | Where | How long |
| --- | --- | --- |
| Made-up name, greeting | A table of its own, beside the record | 30 days (1, 7, 30 or 90), or until deleted |
| Visit code, only after the player's yes | The same table | A year, or until deleted |
| Sessions, rounds, scores, times | The record on this device | Until the app's data is cleared |
| Made-up names beside the best scores on the screen | The score lists on this device | 14 days, or as long as the name itself: they go together. The score stays |
| Payments, receipts, refunds, reasons | The record on this device | The same |
| Name and a hash of the PIN of each member of staff | The settings on this device | Until removed. Their name stays in the record of what they did |

Never kept by the desk: real names, phone numbers, e-mail addresses, pictures, video, card numbers. Nothing is sent over the internet.

The record can't be changed, so no name of a player is ever written into it. Names are in the separate table and can really be deleted. After that only the numbers are left. (Deleted means that the app has no copy any more. Somebody who takes the storage chip out might still find traces.)

Free text is the one place where a name could slip in: a reason, a note of a payment. These stay in the record. Staff should never write a person's name there, and the boxes say so.

## Forgetting

- By itself: names and greetings older than the chosen number of days go at every start of the app, and once a day while it stays on.
- **Delete all names now** (Settings, Privacy): every name, greeting and visit code at once.
- **Forget this player**: everything kept under one visit code. Their made-up name goes from the score lists as well, also where somebody else used the same one.
- Copies and tables that you saved are yours to delete. A copy holds no names; the sessions, payments and rounds tables can, until the names are deleted.

## Asking

- **A made-up name** is offered; a player can stay without one.
- **A visit code** is off to begin with. Once on, the desk shows the sentence to read aloud, in English and Tamil, and the code is written down only after a yes. "Came again" counts nobody else.
- **No filming, no listening.** While a studio or an exhibition is on, no game films or photographs anybody, and none listens for a spoken name: the device's own speech service may send the sound to its maker. There is no switch for it. (At home Dance Twin's recorder asks for everybody's yes, and a parent's for a child, each time; Skybound's party photo needs the player's own raised hand.)

The words for players are in `venue/safety.ts`: safe play, the line for those who watch, the camera, and the visit code, in English and Tamil. **The Tamil has not been checked by a reader.**

Whether this is enough under the Digital Personal Data Protection Act, above all for children, is a question for a lawyer. Nobody has looked at it yet.

## At home

Not the desk's, but on the same device when it is used at home too. None of this is shown, used or written while a studio or an exhibition is on.

| What | How long |
| --- | --- |
| Players: a nickname, one of our pictures, an age group chosen by hand, how they like to play | Until they are deleted on the Players page |
| Goals: numbers under a made-up id | With the player. For an account's player: when they, or the account, are deleted. A sign-out keeps them for the next sign-in |
| Names and scores of a party | 12 hours after the last round |

**Forget all players** in the settings deletes all of it at once. The names of a studio are not in it: they are deleted at the desk.

The menu's camera for hands opens only after somebody switched it on, says so as long as it is open, and is never there in a studio or an exhibition. The same goes for the test page for two players, which keeps nothing.

## Who gets where

With a PIN set, a visitor reaches the games and nothing else: every other address, a link of the app and the remote's Back key end at the desk's door or stay in the game. An exhibition without a PIN trusts whoever stands at the device with the settings, but never shows the family's pages. Test: `tests/unit/pageDoors.test.ts`.

## Playing safely

Written for the person who runs the studio. It is no medical advice, and no doctor has read it.

**The room.** 2 metres free on every side of the player, nothing to trip over, a dry floor that is not slippery, a line for those who watch. The camera phone and its cable stand where nobody steps. Nobody but the player in the camera's picture.

**Before a session.** Every session begins with the safe-play lines, large on the screen, and Moti says the most important one. Ask every new player whether something hurts or must not be done, and switch it off under the cards: no jumping, no squatting, sitting down, slower, calm effects. Small children play only with an adult beside them.

**What the switches promise.** A game is offered only if it can be played in full without what was switched off (`suits` in its `info.ts`; the list follows what each game's code does). "Calm effects" asks every game for less movement of the picture and softer light, as a device with "reduced motion" does; a game that is already open is built again for it. The switches belong to one session and are gone with it.

| Game | No jumping | No squatting | Sitting | Slower |
| --- | --- | --- | --- | --- |
| Skybound, Wall Volley, Brain Jump, Ring Rivals, Paint Your World | yes | yes | yes | yes |
| Dance Twin | yes | yes | yes | left out |
| Six Ball Challenge | yes | yes | left out | yes |
| Motion Warriors | yes | left out | yes | left out |

**While they play.**

- **Emergency stop** needs no PIN: in the game's menu and at the desk. Picture and sound are gone at once, the screen says "Please stop and stand still", a reload does not end it, and only somebody with a PIN goes on. No paid time runs.
- Play/Pause on the remote stops everything too. It goes on with "Go on" on the same screen.
- When the time is up nobody is stopped in the middle of a movement: the round ends by itself, or at a moment when nobody is in the air, low down or swinging.
- When somebody stands beside the player for some seconds, the screen and Moti ask the watchers to step back. The camera can miss people: look yourself.
- The studio's own screens do not flash. The sign for the time changes its colour slowly, and the paper at a birthday sinks slowly or hangs still.

**Not proven.** How far a player really moves, whether two metres are enough for every game, and how soon the camera sees a second person: tried with made-up players on a computer only. Watch every player.
