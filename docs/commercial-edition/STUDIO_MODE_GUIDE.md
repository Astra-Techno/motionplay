# Studio mode: a guide for whoever runs the studio

For somebody on their first day. What the players see, what you do, and what to do when something goes wrong. How money, PINs and the day's numbers work at the desk is in `OPERATOR_DASHBOARD_GUIDE.md`.

**Not yet tried by real people.** All of this was tested with made-up players on a computer, not on a TV with a real camera. The Tamil words have been read by no Tamil reader yet.

## In one minute

1. Nobody plays without a session. The empty screen shows the games and says "Ask at the desk to play".
2. You start a session at the desk: how long, an alias if they like, paid or not.
3. The screen welcomes them, they choose a game and raise one hand.
4. Their time runs **only while they really play**. Menus, results, loading, a lost camera or a player out of the picture cost them nothing.
5. When the time is up the running round goes on to its end. Then the screen thanks them, and the next one can come.

## Before you open

- Free the floor: 2 metres on every side of the player. No table, cable, rug or wet spot. A line on the floor behind which watchers stand.
- Light from the front or above, no window behind the player.
- Switch on the TV, then the camera phone. The TV and the phone have the **same** app, the commercial one. Open a game once and stand on the spot yourself: wait for "Ready to play!", raise a hand, play half a minute.
- Listen whether the sound fits the room, and look at the clock of the device: "today" and "this week" go by it.

## What the strip at the bottom says

| Where | What it means |
| --- | --- |
| Left | The studio's name, and the alias of the player |
| Middle | What they should do now, the last round, or who is next |
| Right | The time left. Whole minutes at first, in yellow from two minutes on, on a yellow field in the last minute. "Your time stands still" when the round waits for them |

## A session from beginning to end

**Welcome.** Nine seconds with their alias, a greeting if you wrote one ("Happy birthday, Anu!"), how long they have and the rules for safe play. "Go on" skips it.

**Which game?** One card is bright and walks on by itself. A raised hand takes the bright card. With the remote: arrows and OK. If the studio offers one game only, this screen is left out.

**Make it easier**, under the cards: no jumping, no squatting, sitting down, slower, calm effects. Ask every new player, and ask again for small children, older people and anybody who is pregnant, has a bad knee, back or heart, or has been ill. A game that can't do without what you switched off disappears from the choice. The switches stay for this session and are gone with the next one.

**Playing.** At two minutes, and in the last round, Moti says so.

**Another game.** After a result the choice opens by itself when nobody raises a hand, or press "Choose another game". You can also change it from the desk. The time and the player stay.

**Another player in the same session** (two children share ten minutes): "Change player" at the desk. The camera looks for somebody new, and the time goes on where it was.

**The end.** Thank you, their best moments, and a line that they can ask you for more time. It stands for 40 seconds.

- **More time**: give it at the desk. It works in the last round, on the thank-you screen, and for half an hour after it, as long as nobody else has begun. They go on at once. What they played over the end is a present and is not taken from the new time.
- A game without an end of its own is ended by itself a minute and a half after the time, and never in the middle of a jump or a swing.

## When something goes wrong

| What happens | What you do |
| --- | --- |
| **Somebody is hurt, feels ill, or a child runs in** | **Emergency stop**: at the desk, or in the game's menu. Picture and sound stop at once. Only somebody with a PIN can go on |
| You need a moment | "Pause everything" in the menu, or Play/Pause on the remote. "Go on" ends it; a pause made at the desk ends at the desk. The time stands still |
| "Step into view" although they stand there | Light, distance (the whole body in the picture), people beside them. "Find me again" in the menu |
| The camera has stopped | The screen says which cable or phone. The round waits and keeps its score. It tries again by itself |
| The screen hangs or a game does not come | "Reset the station" at the desk. The session and its time stay |
| Power cut | Switch everything on again. The app comes back to the same session by itself. At most the last two seconds of time are lost |
| Watchers come too near | Moti and the strip ask them to step back. Ask them yourself too: the camera follows two people at most |

## Best scores

- Each game has a list for every way of playing and every level, for today and for this week (from Monday). Only aliases, never a name you were not given.
- Practice, a round that was broken off, free demonstrations and painting are on no list. Rounds made easier have a list of their own.
- "Saved players" (Settings, **Players**) empties them together with everything of the family that plays at home; at the desk, Settings, **Privacy**, **Delete all names now** takes only the names away.

## How much Moti talks

Much, normal, little, or only what must be. It counts for the lines every game says through the shared voice. Warnings, the last two minutes, the last round and the thank-you are always said. Nothing has been recorded: the device's own voice speaks, and where it has none the words are only shown.

## Settings that belong to this part

On the Exhibition page, once studio mode is on. The first two stand at the desk too:

| Setting | What it does | At first |
| --- | --- | --- |
| Free play | Anybody may try a game while nobody has a session, as in an exhibition, for the minutes set there | off |
| Prices on the big screen | Beside the names of the packages | off |
| Next game after | How long an empty game is shown. In a studio at least 66 seconds, one whole turn of the slides | 45 s |

How much Moti talks stands at the desk and in the app's Settings, on the page **Moti**. Everything else, such as the games offered, packages, queue, score lists and "Challenge of the day on the screen", is set at the desk, Settings.

## The app's own settings

Settings has three pages. With a PIN set, visitors never get there.

| Page | What is on it |
| --- | --- |
| **General** | Camera and phone, picture, sound, language, exhibition and studio desk, licence (only in an app that knows licences), app version and update |
| **Moti** | His voice, how much he talks, his words on the screen, goals and challenges |
| **Players** | Camera tracking, standing or seated, **Choose with a hand**, test numbers, saved players |

**What belongs to home and is off here.** Players with a name and an age, their goals, and the cursor for hands on the menu are made for a family. While a studio or an exhibition is on, they are neither shown nor used, and nothing of a visitor is counted for them. Between rounds of a game a visitor may choose with a hand, as with the remote; crossed arms pause nothing, because a visitor could stop the clock with it.

## For developers

- `venue/studioPlay.ts` is one paid session as the players see it: welcome, choose, play, done. Pure, with tests for pauses, a power cut, an extension and an emergency (`tests/unit/studioPlay.test.ts`).
- `venue/useStudio.ts` connects it to the desk, the clock, Moti and the boards; `venue/StudioLayer.vue` draws it. `pages/GamePage.vue` asks `show.studio`.
- Paid time has a clock of its own (`studioClock()` in `venue/playClock.ts`). What is told to the desk never counts play over the end.
- A new game says what it can do without in `suits` (`info.ts`). Without it, it is left out as soon as a switch is on.
- Recordings for Moti's studio lines go to `packages/game-kit/assets/voice/studio/<en|ta>/<key>.mp3`. There are none yet.
