# Calibration engine

Covers requirement R7. For whoever works on the games or runs the studio. Nothing here has been tried on a
real camera, phone or TV. The Tamil texts have not been checked by a Tamil reader.

## What a player notices

Nothing, when they stand ready in front of a good camera: the same 0.7 s measurement as before, and a raised
hand counts while it runs. Otherwise a figure in the corner fills part by part as the camera finds them, with
four marks (body, place, light, camera) and **one** large instruction. Moti says it once it has stood for
1.8 s, not again within 12 s, and not while anybody else speaks.

| Instruction | Tamil (unchecked) | Comes when |
|---|---|---|
| Move a little backward | கொஞ்சம் பின்னால் செல்லுங்கள் | Hips or shoulders are cut off, or the player is too near |
| Move closer | அருகே வாருங்கள் | The torso is under 8 % of the picture's height |
| Stand in the centre | நடுவில் நில்லுங்கள் | Nobody is found, or somebody stands beside the picture's middle |
| Raise your hands comfortably | கைகளை வசதியாக உயர்த்துங்கள் | While they are measured: a hand that is up starts the round |
| More light is needed | இன்னும் வெளிச்சம் தேவை | The picture is dark **and** the player is not found well |
| Camera connection is weak | கேமரா இணைப்பு பலவீனமாக உள்ளது | The camera is a phone, and it sends under 5 readings a second, none for 1.5 s, or its round trip is over 250 ms |
| Ready to play! | விளையாடத் தயார்! | Shown for 1.2 s while the game goes on; said only as the answer to an instruction |

It never speaks of metres, and never says that the room is free: one camera cannot know either.

Games with a camera preview of their own (Skybound) get the figure and the marks in it, and keep their words.
Paint Your World finds its visitors itself, so it shows none of this.

## The report

`CalibrationReport` (`packages/motion-core/src/body/calibrationReport.ts`, pure) is made of readings that come
anyway. Each item has `value`, `level` (`ok`, `warn`, `bad`) and at most one `advice`. A value nobody can measure
with this camera is `null`, and that alone is never a fault. Only a `bad` item keeps `ready` from being true, and
even then nothing in the game waits for it.

| Item | Value | From |
|---|---|---|
| `body` | Share of the 13 joints seen; a seated player's knees and feet don't count | Joints in the picture |
| `position` | Middle of the shoulders across the picture | `placement` |
| `framing` | Smallest free strip around the body; below 0 is cut off | `placement` |
| `height` | Nose to ankles as a share of the picture's height | Joints, when the feet show |
| `light` | 0..1, middle brightness of the very picture the model saw | Webcam and phone video, once a second. The app only says `dark`. A phone that tracks itself in the browser says nothing: `null` |
| `connection` | Readings a second | All cameras; round trip and uneven arrival from a phone |
| `confidence` | 0..1 over about a second | Shoulders, hips, wrists |
| `arms` | Shoulder to wrist, in torso lengths | Longest arms seen |
| `area` | The player's own steps to the nearer edge of **what the camera sees** | `placement`; a step counts as one torso length |
| `range` | How far they move to the side with ease, in torso lengths | Learned, see below |
| `posture` | Hips to knees in torso lengths | Below a half: seated |

Games read it as `game.calibration`, screens with `useCalibration()`. `CalibrationOutline` is the figure alone.

## It fits the moves to the player

`ComfortLearner` (`comfort.ts`) watches movements that come out of a calm moment and looks at the second best of
the last eight. Somebody who reaches less than usual needs less: the levels for dodge, jump and duck go down
together, never below 65 % of the usual ones and never above 100 %. Three tries are needed, and two full moves
bring it back. Running on the spot has no calm moment between the steps, so it does not count (tested).

Measured with made-up movements at 15 readings a second (see `PERFORMANCE_REPORT.md`): small jumps were found
46 % of the time before, and all of them after the first five.

**Six seconds, if somebody wants:** "Fit the moves to me" in the game's menu, on the title screen. Lean to both
sides, raise both hands, bend the knees. It only looks on; nothing has to be done right, and it is never offered
by itself. Not in exhibition mode.

**Seated.** Found while the player is measured (or chosen in Settings, **Players**). Then knees and feet are not
asked for, leaning needs 75 % and bending forward 70 % of the usual way, and `player.seated` tells the game. The
kit itself needs no jump, squat or step: a raised hand starts and goes on. Whether a *game* can be played seated
is the game's business: one that cannot should say so on its title screen.

Somebody who squats for a while in play is not taken for seated. Somebody who sits down in the middle of a round
is measured again after about 5 s, as before, and then known as seated.

## When it is used again, and when not

| Event | What happens |
|---|---|
| Next round | Nothing is measured |
| Next game, same player, same camera | Two readings that fit the old pose are enough, about 0.1 s instead of 0.7 s |
| The player was away and stands as before | The same |
| They stand nearer or farther (15 %) for 1.2 s | New numbers, taken beside the running game. No pause |
| They hold a place beside the spot for 3 s | The spot moves there, as before (not in Skybound) |
| The phone is turned | Measured again |
| The phone is moved or tilted while nobody plays | The old pose does not fit any more: measured again |
| Another player, "Change player", "Next visitor", 3 minutes with nobody there | Forgotten |
| Another camera | Measured again |

Everything is kept beside the made-up player id of `PlayerIdentity`, in the memory of the open page. It is body
sizes in torso lengths and a place in the picture. It is never stored, sent or logged with a name.

## Open

- All limits come from made-up players. The ones to check first with real people: seated (0.5 torso lengths from hip
  to knee), the light (0.10 and 0.20), and the 65 % floor with small children.
- A camera that looks steeply down makes thighs look short. Somebody who stands could then be taken for seated: choose
  **Standing** in Settings.
- The kit knows a seated player; the games' own demands (jumps in Skybound) are unchanged.
- The app on a phone that serves a TV keeps its own model settings; only the page's part of a profile counts there.
