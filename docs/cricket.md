# Six Ball Challenge (cricket)

One over of six balls, batted with a light bat, a stick or empty hands: a turn of about a minute. It began as a test of whether batting without a bat feels right; that test is still inside (**Swing details** after a round). Folder: `apps/web/src/games/cricket/`. Open `/play/cricket` (add `?source=keyboard` to try it without a camera: F swings).

On purpose there are no wickets or spoken commentary; the fielders only stand there.

## Other ways to play

Picked on the start screen (`play.ts`).

- **Practice**: balls without an end and without a score. **Stop practice** ends it.
- **Chase**: one over against the runs of a made-up team. Level runs are not enough.
- **Cup**: three chases, each 5 runs harder. One lost match ends it.
- **Help with the bat**: more time and more power for every ball that is touched.
- **The ball follows the player**: two fours or sixes in a row make it faster, a miss slower.

## At an event

Made for the StartupTN demo in Chennai (owner request 2026-12-26).

- **Show:** 12 s after the last player has left, the game plays an over by itself without sound, with `NO CONTROLLER. JUST SWING.` and the top scores on the screen. It makes room as soon as somebody ready to play has stood there for a moment.
- **Top scores today** (`board.ts`): the best five of every ball speed, and of every speed with help, as Player 1, Player 2 and so on, kept only on that TV; no names and no pictures. It starts again after 12 hours without a round. During the round the batter reads how many runs are still needed for the top score.
- **People behind the player** (`crowd: true`, see `docs/new-game.md`): the nearest person is the player, and somebody far behind who waves does not take over.
- **A player who walks off:** the round is given up after 10 s and does not count.

Setting up at the hall:

1. Bring your own Wi-Fi router. Phone and TV must be on the same Wi-Fi, but it needs no internet. Many hall and guest networks keep devices apart, and then the phone never finds the TV.
2. Put the phone on a tripod so that it sees the marked playing place from head to feet and as little as possible beside it. The body model sees two people at a time, so two people standing in the picture can hide the player: a rope, a banner or a wall behind the player helps most.
3. Mark the playing place on the floor, about 2.5 m from the phone.
4. Light on the player, not into the phone. In a dark room the phone sent only about 7 readings a second (first TV try, 2026-12-26).
5. Phone on its charger and out of the sun, screen lock off, notifications off.
6. Install the app and play five rounds the evening before, on the same TV, phone and router.

## Playing it

- Stand side-on with the front shoulder to the TV, hold the bat, or an imaginary one, in both hands, and swing as the white ring closes on the green one.
- **A raised hand starts the test, and nothing has to come before it** (owner request 2026-12-28, "Yes, shorten cricket"; the screen used to ask for the hands, the side and a practice swing first). The start screen says `Hold one hand up high to start` as soon as the player is seen; below it stands one tip (how to stand, a bat it sees, too many people), which nobody has to follow. A swing on the start screen still makes the batter play, for whoever wants to practise.
- **The batting hand is read during the countdown** and until the bowler's first steps, as before every ball. Until then the screen says `Stand sideways, both hands together` (or `on the bat`), then what it understood: `Batting left-handed`. The raised hand itself says nothing about the stance and is left out, and because the next player perhaps raised it, the stance is read afresh (`handUp` in `swing.ts`). Somebody who faces the camera and takes the stance later than about 3 s after the countdown began may see the batter on the last player's side for the first ball; the ball counts, and he changes for the second.
- **Batting**: Auto reads the stance (the shoulder nearer the camera is the front one; facing the camera, the side the hands wait on). Right-handed and Left-handed fix it.
- **Ball**: slow, medium or fast (1.9, 1.5 or 1.15 s from hand to bat).
- The batter plays his own cricket (`strokes.ts`): he stands still, lifts the bat as the ball comes, and plays a stroke when the player's swing is seen. It is a drive, a pull or a cut by the way the player swung: with a real bat the way the bat came, with empty hands the way both hands went. He does not copy the player's body: the first try on a real TV (2026-12-26) had about 7 readings a second, and a copied body then looks like dancing.
- After a swing is seen the bat needs 110 ms to come down, and the ball leaves when it is met.
- **Nothing shakes:** the camera of the scene never moves (it only slides across when the batter changes hands), the crowd stays in its seats (it only puts its arms up after a four or a six), and the batting hand, the camera sign and the hints change only when the new reading has stayed for 0.5 to 0.9 s.
- When the camera loses the player for more than a third of a second, everything waits and goes on by itself; the same ball is bowled again.

## With a real bat or a stick

Owner request 2026-12-26 ("Bat swing should work based on it"), after a try with a child's plastic bat. Empty hands work exactly as before.

**Both apps must be this version:** the phone looks for the bat, the TV draws it. With an older app on either side everything still works, as with empty hands.

What follows the bat:

- **While the ball is awaited** the batter holds his bat as the player's: tapping on the ground, lifted, or over the shoulder. He is pulled softly after it (`follow.ts`), so a trembling reading does not make him tremble.
- **The stroke:** drive, pull or cut from the way the bat came, and the ball goes there. When the bat was not seen well enough, the way of the hands chooses.
- **A flick of the wrists** counts as a swing even if the hands hardly move, a bat that is seen resting is never a swing, and a fast bat adds power.

What does not: the blur in the middle of a full swing. The camera cannot see a bat there, so that fifth of a second is the batter's own stroke, started when the swing is seen and from where the bat was. Face, edge and exact height of the bat are not read.

How to set it up:

1. Phone on a stand. It must not move afterwards.
2. Everybody out of the picture for three seconds. The phone has to see the empty room first; without that it finds no bat, and the start screen asks for it.
3. Step in. `I see your bat` on the start screen, `Following your bat` during play.
4. Good light, and a bat in one bright colour that is not the player's shirt. A wooden bat or a thin stick is lost in a dark room: a few turns of bright tape help.

**Safety.** A light plastic or foam bat only, never a wooden one near people. Hold it with both hands, with a loop round the wrist if there is one. Two metres clear all round the player, and the TV and the audience farther away than that. At an event empty hands are the safer choice for visitors: a bat that slips flies into the crowd or the TV.

How the phone finds it (`BatFinder.java`, nothing leaves the phone but five numbers): from the hands outwards it looks for something long that was not there in the empty room, in one colour that is not the player's, and learns the colour while the bat moves. It runs only while a game with `batting: true` asks for it, and then the camera is also asked for a steady 15 to 30 pictures a second (`FpsChoice.java`), because a dark room lets it drop to 7.

Measured on drawn players in three rooms with the real pose model (six bats and sticks; no filmed people): the bat was found in 68 of 100 pictures while it was held, lifted or finished, and right within 20 degrees in 99 of 100 of those. In the fastest part it was right in about half of all pictures. The stroke was right in 21 of 30 played swings. Mostly it is missing because it is behind the player.

## What is on the screen

- Top left: runs, balls left, and a circle for every ball with the runs it made.
- Top right while a ball is on its way: the camera's sign, green `Motion locked` (or `Following your bat`), or red with what is wrong with the hands. Bottom right: the ball's speed, worked out from its real time in the air over a 17.7 m pitch (34, 42 or 55 km/h).
- After the ball the top right shows the word, the runs, the timing bar with a marker (white is the swing, green is perfect) and the power of the hands. For a six the ball leaves in slow motion (the picture only, never the timing), the crowd roars, the umpire lifts both arms, the big screen says SIX and soft fireworks open over the stands; for a four the umpire waves an arm. Bottom right: Moti's line for a six, a four or the player's own miss, never when the camera lost them. Text only, from the owner's concept (`moti.ts`).
- After the round: runs, place today, fours, sixes, best power and the top scores. One hand up bats again.
- The font is Anek Tamil, packed in `fonts/` (English and Tamil).
- **Shirts:** `kit.ts`. The batter wears violet with a 21; the comment there says how to get the first drawing's yellow 7 back.

## Early, perfect, late, missed

| | How far off | Where it goes |
| --- | --- | --- |
| Perfect | within 110 ms | the way of the swing; 6, 4 or 2 by the speed of the hands |
| Early | up to 300 ms before | the way of the swing, a little more to the leg side, 1 or 2 |
| Late | up to 300 ms after | the way of the swing, a little more to the off side, 1 or 2 |
| Missed | more, or no swing | past the bat |

The way of the swing is straight, to the leg side or to the off side: for a right-hander left is the leg side, for a left-hander right is. The player's left and right always stay left and right, also when they swing the other way round than the hand they bat with. Only when the camera saw a swing and not its way does the timing alone send the ball: early to the leg side, on time straight, late to the off side.

The windows are wide because a phone gives 7 to 20 readings a second. The ball slows down beside the bat, so a swing that arrives a moment later still meets it, and it is hit from where it is: it never turns back.

**Delay.** Camera, Wi-Fi and TV add a delay nobody can see. The test starts with 90 ms and moves a third of the way towards each swing (kept on the device between -60 and 380 ms). A player who is always 200 ms late is on time after about three balls. This also hides a player's own habit of swinging late, so the results show both numbers.

## How a swing is read

`packages/motion-core/src/body/swing.ts`, only for games with `batting: true`. It follows the middle of both hands in the pose model's 3D points, in arm lengths. A swing is a movement forward, to either side or down of at least 0.6 arm lengths at 2.6 arm lengths a second, over two or more readings. With few readings (8 a second or less) 0.5 arm lengths at 2 a second are enough, and the measured speed counts 1.35 times for the power, because the fastest moment falls between two readings. Lifting the bat goes back and up and never counts. One hand hidden behind the other is fine; hands farther apart than 0.9 arm lengths are not one bat. With `batting`, one shoulder and one hip in view are enough for the body tracking and the player lock.

**Every way of swinging** (owner, 2026-12-29: "left side swing only working right side & stright drive not working"). One camera sees left, right, up and down well, but only about half of the way towards it. Until that day a swing had to come forward or go to the leg side, and going to the off side was even taken off. So a pull was always seen, a straight drive in 63 of 100 and an off-side shot in 53 of 100, and somebody who faced the TV and swung to the off side was never seen. Now going up through the ball counts with the little that is seen of its way forward, and going across to the off side counts by itself, unless the hands only lift the bat (up and back). Moving back to where the last swing began is not a second swing (`comesBack()`).

The stroke of empty hands (`Swing.hands`) is a cut when the hands went 0.22 arm lengths or more to the off side, a pull when they ended 0.3 or more to the leg side, else a drive. It is followed until the ball is met, because the way is clear only late in a swing.

Measured with the game's own drawn batter in front of the real pose model, not with a real player (`packages/motion-core/test/swingWays.test.ts`), swings seen of 100:

| Readings | Leg side | Straight | Off side |
| --- | --- | --- | --- |
| 20 a second, before | 100 | 63 | 53 |
| 20 a second, now | 100 | 84 | 92 |
| 10 a second, now | 100 | 82 | 94 |
| 3 a second, now | 95 | 63 | 77 |

The side was right in 99 of 100 pulls, 94 of 100 drives and 77 of 100 cuts. A cut that finishes high over the body can still look like a drive, and a straight upward scoop by somebody who faces the camera is often missed.

Known limits: lowering both hands quickly after a cheer looks like a swing (it only matters while a ball is in the air), and a push with the arms alone needs the model to see some depth.

A real bat (`bat.ts`) is believed after three readings within 1.5 s and stays for 4 s after the last. One reading that points somewhere else has to be seen twice. A turn of 70 degrees at 300 degrees a second or more is a flick; bat speed counts for the power from 450 to 1,200 degrees a second.

**A phone that plays alone** draws the game and reads the camera on one chip, so its readings can be 0.2 to 0.6 s apart and as late again. Until 2026-12-27 a swing was looked for within 0.42 s, so from that distance on no swing was ever seen and the bat never moved (the owner's phone: "Bat doesn't move"). Now:

- The window grows with the camera (`windowMs()`), and a long step counts as no longer than a swing, so waiting before it does not make it look slow.
- From 180 ms between two readings on, the end of a swing counts too: hands that are suddenly high over the front shoulder (`finish()`).
- The game measures how late the camera is (`pace.ts`). The ball takes up to 0.7 s longer beside the bat, and up to 170 ms of timing is forgiven, because nobody can know it better.
- A device that falls behind looks for one person instead of two (`{"t":"people","max":1}`): while the second is missing the model searches the whole picture every time, which doubled its time on the build computer (25 instead of 12 ms).

- The batsman (owner, 2026-12-27, on the phone: "Now swing working but not using batter move it's doing some other action"): he used to lower his bat 0.4 s after the ball, stand still, and then poke at a ball that was already behind him. Now the ball hangs in front of him and his bat stays up until the swing is seen; then he plays a whole stroke, 0.22 s from the top to the ball instead of 0.11 s, because such a phone also draws few pictures a second.
- With readings more than 0.19 s apart, or with holes of 0.3 s between them, he does not copy a real bat (`PaceMeter.slow`): what they say about it is long over. He plays the stroke that fits the timing, and stray hand movements while the bowler runs in are not drawn.
- The marker on the timing bar and the "ms too late" have the forgiven part taken off, so they agree with the word.

Readings up to 0.16 s apart and 0.33 s old change nothing of this: the TV with a phone as its camera plays as before.

Swings seen by the reader, of the same drawn players as above (real pose model): 35 of 36 at 210 ms between readings (30 before), 58 of 60 at 350 (42), 69 of 72 at 420 (14), 80 of 84 at 490 (0).

## Finding out what went wrong

After each ball a card says why; after six balls **Swing details** has a row for every ball: the reason, a timing bar, and a small chart of the hands' speed (green: when to hit, red: hands not seen). The QR code holds the same as text:

```
MotionPlay swing test 3|2026-12-26 12:30 UTC|right (stance)|turned 83%|slow|delay 140|extra 1|runs 14|tv 30fps|model 45ms|bat 71%
1 late +180/+320 p0.7 down/drive v7.1 22/s h100 2r
3 missed handsHidden v1.2 21/s h45 0r
```

Per ball: verdict, reason, ms off after / before taking out the delay, power 0 to 1, path of the hands, best speed (a swing needs 2.6), readings a second, share of readings with the hands in view, runs. `extra` counts swings between balls. `tv` is the usual number of pictures a second on the TV; `model` is how long the phone took to read one picture. `bat` is the share of readings with a real bat in them (missing when the phone's app does not look for one), and the word after the hands' path is the stroke the bat played. Few readings with a short `model` time mean the camera itself is slow (a dark room); with a long one, the phone is (heat, a slow chip). Nothing is sent anywhere, and there is no picture of the player in it.

| Reason | Meaning |
| --- | --- |
| `noSwing` | the hands were seen but hardly moved |
| `tooSoft` | a movement below the limits: lower `minSpeed` / `minTravel` if it was a real swing |
| `handsHidden`, `playerLost` | camera place or light |
| `handsApart` | not held as one bat |
| `fewReadings` | fewer than 10 a second, and a movement too short to be sure (or fewer than 5) |
| `tooEarly`, `tooLate` | seen, but not near the ball |

## Files

`over.ts` (balls, timing, delay), `flight.ts` (where the ball is), `explain.ts` (reasons and the text), `strokes.ts` (the batter's poses), `body.ts` (from a pose to the bones: the arms and legs reach for the bat and the ground), `steps.ts` (feet that stay where they are put), `follow.ts` (his bat follows the player's), `board.ts` (top scores), `show.ts` (the over that plays itself), `acting.ts` (the bowler), `people.ts` (umpire and fielders) and `steady.ts` (values that must not flicker) are pure and tested. `ground.ts` draws the play, `figures.ts` loads the people, `stadium.ts` and `backdrop.ts` draw the place around it, `shadows.ts` draws real shadows on the ground (every shape once more, pressed flat for each floodlight; no shadow map), `fireworks.ts` the bursts, `paint.ts` the big screen, and `sculpt.ts` makes small shapes in code. The sounds in `sounds/` are our own, made by `scripts/cricket_sounds.mjs`; the ball's trail and the other sounds are Wall Volley's, imported from its folder: keep that folder, or move them to the kit first.

## The real look

Owner request 2026-12-28, after Skybound's: a real-looking batter, bowler, fielders, grass and stadium. Rules, timing, scoring and how a swing is read did not change.

- **The stadium and the ground** are one picture each, traced ray by ray in Blender from the place where the game's camera stands (`scripts/cricket/stadium/`), and laid on simple shapes. That works because this camera never travels: nothing in the picture is computed while playing, so the TV shows the same light as a strong computer. The crowd is drawn twice sitting and twice cheering; every person changes over at a moment of their own (`backdrop.ts`).
- **The people** are MakeHuman's free bodies, dressed for cricket by `scripts/cricket/people/`: one batter, one bowler, one umpire, and one fielder shown five times. Shirts are hung on them as cloth. Nobody is meant to be a real person, and the kits are nobody's. The people stand 1.45 times as large as in life, as before, so that they can be seen from the sofa.
- **The movement** is worked out for every picture: poses of real strokes, both hands on the handle, feet that do not slide. Only the bowler's run-up is a recording (one stride, the same as Skybound's runner).
- **What it costs** at the TV setting (1280 x 720, drawn by a processor alone, both versions side by side): 64 ms a picture, 56 before. 58 drawing calls (81 before) and 115,000 triangles (124,000 before). The web app is 3.5 MB larger when packed.
- Not seen on a real TV or phone yet.

To make the files again (needs `pip install bpy==5.3.1 pillow scipy fonttools brotli` and MakeHuman's data from `npm pack ara3d-data@1.4.0`, which is not in this repository):

```
MAKEHUMAN=path/to/package python3 scripts/cricket/people/build.py            # about 5 minutes
MAKEHUMAN=path/to/package python3 scripts/cricket/stadium/scene.py out 2560 40   # about half an hour
python3 scripts/cricket/stadium/picture.py out
```

If the camera of `ground.ts` moves for good, the stadium has to be drawn again (`layout.py` holds the camera's place). Move it a little (a phone held upright, left-handers) and nobody sees it; the pictures reach 54 degrees to each side.
