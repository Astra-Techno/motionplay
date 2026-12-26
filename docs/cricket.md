# Cricket swing test

Six balls to find out whether batting without a bat feels right, before the full cricket game is built. Folder: `apps/web/src/games/cricket/`. Open `/play/cricket` (add `?source=keyboard` to try it without a camera: F swings).

It has the look of the cricket game to come (night stadium, score, timing bar, ball speed, Moti's lines). On purpose there are no wickets, targets, leaderboard, spoken commentary or other mode yet; the fielders only stand there.

## Playing it

- Stand side-on with the front shoulder to the TV, hold an imaginary bat in both hands, and swing as the white ring closes on the green one.
- The start screen shows what the camera sees right now: the player, both hands, which hand they bat with, and every practice swing it noticed.
- **Batting**: Auto reads the stance (the shoulder nearer the camera is the front one; facing the camera, the side the hands wait on). Right-handed and Left-handed fix it.
- **Ball**: slow, medium or fast (1.9, 1.5 or 1.15 s from hand to bat).
- The batter plays his own cricket (`strokes.ts`): he stands still, lifts the bat as the ball comes, and plays a stroke when the player's swing is seen. On time it is a drive, early a pull, late a cut. He does not copy the player's body: the first try on a real TV (2026-12-26) had about 7 readings a second, and a copied body then looks like dancing.
- After a swing is seen the bat needs 110 ms to come down, and the ball leaves when it is met.
- **Nothing shakes:** the camera of the scene never moves (it only slides across when the batter changes hands), the crowd stays in its seats, and the batting hand, the camera sign and the hints change only when the new reading has stayed for 0.5 to 0.9 s.
- When the camera loses the player for more than a third of a second, everything waits and goes on by itself; the same ball is bowled again.

## What is on the screen

- Top left: runs, balls left, and a circle for every ball with the runs it made.
- Top right while a ball is on its way: the camera's sign, green `Motion locked`, or red with what is wrong with the hands. Bottom right: the ball's speed, worked out from its real time in the air over a 17.7 m pitch (34, 42 or 55 km/h).
- After the ball the top right shows the word, the runs, the timing bar with a marker (white is the swing, green is perfect) and the power of the hands. Bottom right: Moti's line for a six, a four or the player's own miss, never when the camera lost them. Text only, from the owner's concept (`moti.ts`).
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

After each ball a card says why; after six balls every ball has a row: the reason, a timing bar, and a small chart of the hands' speed (green: when to hit, red: hands not seen). The QR code holds the same as text:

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

`over.ts` (balls, timing, delay), `flight.ts` (where the ball is), `explain.ts` (reasons and the text), `strokes.ts` (the batter), `acting.ts` (the bowler) and `steady.ts` (values that must not flicker) are pure and tested. `ground.ts` draws the play, `stadium.ts` the place around it, `sculpt.ts` makes solid shapes with a colour in every point (no pictures to load), and `kit.ts` dresses the player: helmet, pads and gloves join the player's own pieces, so they cost no extra drawing calls. In all about 50 drawing calls and 100,000 triangles at the TV setting. The two figures, the ball's trail and most sounds are Wall Volley's, imported from its folder: keep that folder, or move them to the kit first.
