# Six Ball Challenge (cricket)

One over of six balls, batted without a bat: a turn of about a minute. It began as a test of whether batting without a bat feels right; that test is still inside (**Swing details** after a round). Folder: `apps/web/src/games/cricket/`. Open `/play/cricket` (add `?source=keyboard` to try it without a camera: F swings).

On purpose there are no wickets, chases against another team, spoken commentary or other mode yet; the fielders only stand there.

## At an event

Made for the StartupTN demo in Chennai (owner request 2026-12-26).

- **Show:** 12 s after the last player has left, the game plays an over by itself without sound, with `JUST SWING` and the top scores on the screen. It makes room as soon as somebody ready to play has stood there for a moment.
- **Top scores today** (`board.ts`): the best five as Player 1, Player 2 and so on, kept only on that TV; no names and no pictures. It starts again after 12 hours without a round. During the round the batter reads how many runs are still needed for the top score.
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

- Stand side-on with the front shoulder to the TV, hold an imaginary bat in both hands, and swing as the white ring closes on the green one.
- The start screen gives one thing to do at a time, and shows what the camera sees right now: the player, both hands, which hand they bat with, and every practice swing it noticed.
- **Batting**: Auto reads the stance (the shoulder nearer the camera is the front one; facing the camera, the side the hands wait on). Right-handed and Left-handed fix it.
- **Ball**: slow, medium or fast (1.9, 1.5 or 1.15 s from hand to bat).
- The batter plays his own cricket (`strokes.ts`): he stands still, lifts the bat as the ball comes, and plays a stroke when the player's swing is seen. On time it is a drive, early a pull, late a cut. He does not copy the player's body: the first try on a real TV (2026-12-26) had about 7 readings a second, and a copied body then looks like dancing.
- After a swing is seen the bat needs 110 ms to come down, and the ball leaves when it is met.
- **Nothing shakes:** the camera of the scene never moves (it only slides across when the batter changes hands), the crowd stays in its seats (it only puts its arms up after a four or a six), and the batting hand, the camera sign and the hints change only when the new reading has stayed for 0.5 to 0.9 s.
- When the camera loses the player for more than a third of a second, everything waits and goes on by itself; the same ball is bowled again.

## What is on the screen

- Top left: runs, balls left, and a circle for every ball with the runs it made.
- Top right while a ball is on its way: the camera's sign, green `Motion locked`, or red with what is wrong with the hands. Bottom right: the ball's speed, worked out from its real time in the air over a 17.7 m pitch (34, 42 or 55 km/h).
- After the ball the top right shows the word, the runs, the timing bar with a marker (white is the swing, green is perfect) and the power of the hands. For a six the ball leaves in slow motion (the picture only, never the timing), the crowd roars, the umpire lifts both arms, the big screen says SIX and soft fireworks open over the stands; for a four the umpire waves an arm. Bottom right: Moti's line for a six, a four or the player's own miss, never when the camera lost them. Text only, from the owner's concept (`moti.ts`).
- After the round: runs, place today, fours, sixes, best power and the top scores. One hand up bats again.
- The font is Anek Tamil, packed in `fonts/` (English and Tamil).
- **Shirts:** `kit.ts`. The batter wears violet with a 21; the comment there says how to get the first drawing's yellow 7 back.

## Early, perfect, late, missed

| | How far off | Where it goes |
| --- | --- | --- |
| Perfect | within 110 ms | straight; 6, 4 or 2 by the speed of the hands |
| Early | up to 300 ms before | leg side, 1 or 2 |
| Late | up to 300 ms after | off side or behind, 1 or 2 |
| Missed | more, or no swing | past the bat |

The windows are wide because a phone gives 7 to 20 readings a second. The ball slows down beside the bat, so a swing that arrives a moment later still meets it, and it is hit from where it is: it never turns back.

**Delay.** Camera, Wi-Fi and TV add a delay nobody can see. The test starts with 90 ms and moves a third of the way towards each swing (kept on the device between -60 and 380 ms). A player who is always 200 ms late is on time after about three balls. This also hides a player's own habit of swinging late, so the results show both numbers.

## How a swing is read

`packages/motion-core/src/body/swing.ts`, only for games with `batting: true`. It follows the middle of both hands in the pose model's 3D points, in arm lengths. A swing is a movement forward, round to the leg side or down of at least 0.6 arm lengths at 2.6 arm lengths a second, over two or more readings. With few readings (8 a second or less) 0.5 arm lengths at 2 a second are enough, and the measured speed counts 1.35 times for the power, because the fastest moment falls between two readings. Lifting the bat goes back and up and never counts. One hand hidden behind the other is fine; hands farther apart than 0.9 arm lengths are not one bat. With `batting`, one shoulder and one hip in view are enough for the body tracking and the player lock.

Known limits: lowering both hands quickly after a cheer looks like a swing (it only matters while a ball is in the air), and a push with the arms alone needs the model to see some depth.

## Finding out what went wrong

After each ball a card says why; after six balls **Swing details** has a row for every ball: the reason, a timing bar, and a small chart of the hands' speed (green: when to hit, red: hands not seen). The QR code holds the same as text:

```
MotionPlay swing test 2|2026-12-26 12:30 UTC|right (stance)|turned 83%|slow|delay 140|extra 1|runs 14|tv 30fps|model 45ms
1 late +180/+320 p0.7 down v7.1 22/s h100 2r
3 missed handsHidden v1.2 21/s h45 0r
```

Per ball: verdict, reason, ms off after / before taking out the delay, power 0 to 1, path of the hands, best speed (a swing needs 2.6), readings a second, share of readings with the hands in view, runs. `extra` counts swings between balls. `tv` is the usual number of pictures a second on the TV; `model` is how long the phone took to read one picture. Few readings with a short `model` time mean the camera itself is slow (a dark room); with a long one, the phone is (heat, a slow chip). Nothing is sent anywhere, and there is no picture of the player in it.

| Reason | Meaning |
| --- | --- |
| `noSwing` | the hands were seen but hardly moved |
| `tooSoft` | a movement below the limits: lower `minSpeed` / `minTravel` if it was a real swing |
| `handsHidden`, `playerLost` | camera place or light |
| `handsApart` | not held as one bat |
| `fewReadings` | fewer than 10 a second, and a movement too short to be sure (or fewer than 5) |
| `tooEarly`, `tooLate` | seen, but not near the ball |

## Files

`over.ts` (balls, timing, delay), `flight.ts` (where the ball is), `explain.ts` (reasons and the text), `strokes.ts` (the batter), `board.ts` (top scores), `show.ts` (the over that plays itself), `acting.ts` (the bowler) and `steady.ts` (values that must not flicker) are pure and tested. `ground.ts` draws the play, `stadium.ts` the place around it, `people.ts` the umpire and fielders, `paint.ts` paints crowd, grass and pitch when the game loads, `shadows.ts` draws real shadows on the ground (every shape once more, pressed flat; no shadow map), `fireworks.ts` the bursts, `sculpt.ts` makes solid shapes with a colour in every point (no picture files to load), and `kit.ts` dresses the player: helmet, pads and gloves join the player's own pieces, so they cost no extra drawing calls. In all about 80 drawing calls and 125,000 triangles at the TV setting, as many as Wall Volley's calls and Skybound's triangles. The sounds in `sounds/` are our own, made by `scripts/cricket_sounds.mjs`. The two figures, the ball's trail and the other sounds are Wall Volley's, imported from its folder: keep that folder, or move them to the kit first.
