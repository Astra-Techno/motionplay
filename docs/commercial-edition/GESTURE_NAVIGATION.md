# Choosing with a hand in the air

Requirement R10 (part 10 of the owner's plan). A hand in front of the player moves a cursor over the screen. A ring fills while it rests on a button, and then the button is pressed. Nobody needs it: the remote, keys, a finger and the mouse work on every screen as before, and they always win.

Built and tested on a computer with made-up bodies. **Not tried with a real camera, a real TV or a real player.** What has to be tried is at the end.

## Which sign does what, and where

| Sign | Where | What it does |
| --- | --- | --- |
| One hand in front of the chest | Before, between and after rounds; the menu of a game; the menu, the camera choice and the settings once "Use my hands here" is on | Moves the cursor |
| Hand rests on a button (1 s) | The same | Presses it |
| Hand rests (1.5 s), goes away, rests again (1.5 s) | On what ends a running round: Home, Start again, another game. "Change player" asks with its own text | Presses it. After the first hold the screen says "Hold again: Home" |
| Hand rests at the edge of a list | Lists that go on beyond the screen | Moves the list one step, again every 0.85 s. At the end of the list its last buttons can be pressed |
| One hand above the head (1 s) | Title and end screens, as before | Starts a round. It never points |
| Forearms crossed in an X in front of the chest, held still (1.5 s) | While a round runs | Pauses, and opens the menu with large buttons |
| Anything else | While a round runs, and during 3-2-1 | Nothing. No button can be pressed by a hand then |

The large menu has Go on, Home, Start again, Sound, Find me again, Change player and four other games. The button in the corner opens it between rounds.

### Why crossed arms

Every game was read for what it takes as a move:

| Game | Its arm moves | Crossed arms |
| --- | --- | --- |
| Wall Volley | both hands above the head, forearms together and low, a smash | pause |
| Motion Warriors | punches, both hands at the face (guard), both above the head (charge) | pause |
| Ring Rivals | punches | pause |
| Brain Jump | a raised hand, or both | pause |
| Skybound | none | pause |
| Six Ball Challenge | both hands on a bat, in front of the chest for a long time | switched off |
| Dance Twin | everything | switched off |
| Paint Your World | hand-controlled screens of its own | the kit's hands stay out of it altogether |

In a studio and in an exhibition the sign is off in every game: a visitor could stop the clock with it and keep the place. Staff pause at the desk or with the remote.

Folded arms do not count: both forearms must point up, they must cross each other, and the player must face the screen. A left and right mixed up by the camera do not count either. A game switches the sign off with `pauseSign: false` in its `info.ts`.

## What prevents a press by mistake

- While a round runs, or counts down, nothing can be pressed. The phase is asked again in the moment of the press.
- A hand that hangs, rests on a hip, lies in the lap or belongs to folded arms gives no cursor: the forearm must point up. A hand at the face, and hands held together, show a pale cursor that chooses nothing.
- A screen that has just come selects nothing for 0.9 s (1.5 s after a round). Then the hand must have moved, or have been lifted after the screen came. So what appears under a resting hand is not pressed.
- After a press the same holds again, for 0.7 s. The pressed button must be left before it counts again.
- A hand on its way over buttons fills no ring: it has to settle for 0.14 s first, and a full ring takes a second. A tremble does not lose the button, because a button that is held keeps the hand a little longer than a new one catches it.
- If the hand or the player is lost for more than 0.16 s, or another player is followed, what had begun is forgotten.
- A key, a tap, the wheel or the mouse hides the cursor for 4 s.

## What a hand can never press

Text boxes, number pads and lists to open; the desk, licence, account, update and exhibition pages, and every link that leads there; links out of the app and downloads; "Forget all players", "Clear scores", "Reset progress" and the class page's clean-up; connecting another phone; the organiser's buttons in a hall (pause everything, emergency stop, next visitor, next game, Home). In a studio or an exhibition the menu and the settings have no cursor at all, and in the game only what visitors see and may press. While the organiser has stopped an exhibition, hands rest.

For a page: `data-hands="off"` on a button or around a part leaves it out, `data-hands="confirm"` asks twice, `data-hands-name` gives the name for "Hold again". Nothing is needed for ordinary buttons. A list that hides its overflow and is moved by the page needs `data-hands-scroll`.

## The camera on the menu

- In a game its camera is used, nothing else is opened.
- On the menu `HandsSwitch.vue` ("Use my hands here") opens it, and says what it does: off, starting, on, resting, did not start. On the other pages a small line says that the camera is open.
- In a browser it is off on every visit, and it can be switched on only after a game was played with that camera in this visit. So there is never a question for the camera, or its light, out of nowhere. If that camera was a phone that is gone, the computer's own one is not opened instead.
- In the Android app it is off until somebody switches it on. The choice is then remembered, and the camera opens with the menu.
- It closes when a game or another page opens, when the page is hidden, after 3 minutes with nobody there, and after 10 minutes without a pointing hand. Only the switch wakes it then.
- Pictures stay on the device, as everywhere.

"Choose with a hand" on the settings page "Moti and players" switches all of it off, in games too.

## Fitting it to the player

- The box in the air that is the screen: 1.2 torso lengths wide and about 0.65 high, to the hand's own side, its top just under the nose. It shrinks for short arms (from the calibration, else from the shoulder width), and is smaller and lower for somebody who sits. Nobody has to stretch or to reach over their head.
- Left or right: the choice in the play style, else the hand that is up first. It changes only when that hand has been down for about half a second. With a chosen hand the other one still works when it is the only one up, after 0.7 s.
- "Slower" and "longer windows" in the play style give 1.45 times as long to choose.
- Calm at rest and quick on the way: the One Euro filter of motion-core.
- On a game's screens between rounds the main button and the corner button are at least 96 pixels of a 1280 x 720 screen, and so are the buttons of the large menu. Smaller choices of a game's own title screen keep their look; their place reaches up to about 25 pixels further than they are drawn.
- Sounds: a tick when a ring begins, a chime when something is pressed, silent when the sound is off. `calmEffects` and the system's "reduce motion" take the movements out of the cursor.
- English and Tamil. **No Tamil reader has checked the new lines** (`hands/words.ts`).

## How it is built

`packages/game-kit/src/hands/`. Pure, with injected time: `pointer.ts` (body to cursor), `dwell.ts` (resting on a button, shared with Paint Your World), `chooser.ts` (arming, holding twice), `pauseSign.ts`, `edgeScroll.ts`, `place.ts` (where hands may work; all of it is in this one file). On the page: `HandsLayer.vue`, once at the app's root, reads the buttons of whatever page is open seven times a second and presses them with a normal click; `pageTargets.ts` decides which; `menuCamera.ts`; `live.ts`, where `GamePage.vue` lends its tracked body.

Tests: `tests/unit/handsPointer.test.ts`, `handsChooser.test.ts` (replayed hands: trembling, passing, hanging, scratching, folded, dropped, another person), `handsLayer.test.ts`, `tests/e2e/hands.spec.ts`. In development `?e2e=1` gives `window.__mpHands`, like `window.__mpBody` in a game.

## Known limits

- One hand held still in front of the chest for another reason (a phone, a cup) looks like a pointing hand. It presses only if it moved there after the screen came and a button lies at that place.
- Two people: the cursor follows the one player the camera follows. Somebody who steps in front between rounds can become that player, as before.
- Small choices of a title screen that stand close together (Wall Volley's rows) are about 45 to 60 pixels high. A hand can hit them, but the remote is quicker.
- With very few readings a second (a phone below about 7) the cursor jumps.
- Hands do not work on the page of an organiser, so somebody who locks a studio needs the remote.

## To try on a real TV: all pending

- [ ] Standing at 2, 3 and 4 m: reach all four corners without stretching, left and right hand
- [ ] On a sofa with the elbows resting, and on a chair
- [ ] A child of about five, and a tall adult
- [ ] Ten buttons in a row without a wrong press; five minutes of talking in front of a title screen without any press
- [ ] Crossed arms: noticed within two seconds, in each game that has it; a whole round of each game without a pause by mistake, above all Motion Warriors and Wall Volley
- [ ] In the app with the TV's phone camera: the cursor's delay, and whether one second is right
- [ ] The camera's light goes out after three minutes, and when a game opens the same camera at once
- [ ] The tick and the chime: heard, and not annoying
- [ ] A Tamil reader checks the new lines
