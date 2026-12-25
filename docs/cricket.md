# Cricket swing test

Six balls to find out whether batting without a bat feels right, before the full cricket game is built. Folder: `apps/web/src/games/cricket/`. Open `/play/cricket` (add `?source=keyboard` to try it without a camera: F swings).

On purpose there is no stadium, fielders, wickets, leaderboard, commentary or other mode yet.

## Playing it

- Stand side-on with the front shoulder to the TV, hold an imaginary bat in both hands, and swing as the white ring closes on the ball.
- The start screen shows what the camera sees right now: the player, both hands, which hand they bat with, and every practice swing it noticed.
- **Batting**: Auto reads the stance (the shoulder nearer the camera is the front one; facing the camera, the side the hands wait on). Right-handed and Left-handed fix it.
- **Ball**: slow, medium or fast (1.9, 1.5 or 1.15 s from hand to bat).
- The character copies the player and holds a bat where their hands are. The bat's angle is only drawn, never judged.
- When the camera loses the player, everything waits and goes on by itself; the same ball is bowled again.

## Early, perfect, late, missed

| | How far off | Where it goes |
| --- | --- | --- |
| Perfect | within 110 ms | straight; 6, 4 or 2 by the speed of the hands |
| Early | up to 300 ms before | leg side, 1 or 2 |
| Late | up to 300 ms after | off side or behind, 1 or 2 |
| Missed | more, or no swing | past the bat |

The windows are wide because a phone gives about 20 readings a second. The ball slows down beside the bat, so a swing that arrives a moment later still meets it, and it is hit from where it is: it never turns back.

**Delay.** Camera, Wi-Fi and TV add a delay nobody can see. The test starts with 90 ms and moves a third of the way towards each swing (kept on the device between -60 and 380 ms). A player who is always 200 ms late is on time after about three balls. This also hides a player's own habit of swinging late, so the results show both numbers.

## How a swing is read

`packages/motion-core/src/body/swing.ts`, only for games with `batting: true`. It follows the middle of both hands in the pose model's 3D points, in arm lengths. A swing is a movement forward, round to the leg side or down of at least 0.6 arm lengths at 2.6 arm lengths a second, over two or more readings. Lifting the bat goes back and up and never counts. One hand hidden behind the other is fine; hands farther apart than 0.9 arm lengths are not one bat. With `batting`, one shoulder and one hip in view are enough for the body tracking and the player lock.

Known limits: lowering both hands quickly after a cheer looks like a swing (it only matters while a ball is in the air), and a push with the arms alone needs the model to see some depth.

## Finding out what went wrong

After each ball a card says why; after six balls every ball has a row: the reason, a timing bar, and a small chart of the hands' speed (green: when to hit, red: hands not seen). The QR code holds the same as text:

```
MotionPlay swing test 1|2026-12-25 12:30 UTC|right (stance)|turned 83%|slow|delay 140|extra 1|runs 14
1 late +180/+320 p0.7 down v7.1 22/s h100 2r
3 missed handsHidden v1.2 21/s h45 0r
```

Per ball: verdict, reason, ms off after / before taking out the delay, power 0 to 1, path of the hands, best speed (a swing needs 2.6), readings a second, share of readings with the hands in view, runs. `extra` counts swings between balls. Nothing is sent anywhere, and there is no picture of the player in it.

| Reason | Meaning |
| --- | --- |
| `noSwing` | the hands were seen but hardly moved |
| `tooSoft` | a movement below the limits: lower `minSpeed` / `minTravel` if it was a real swing |
| `handsHidden`, `playerLost` | camera place or light |
| `handsApart` | not held as one bat |
| `fewReadings` | fewer than 10 a second |
| `tooEarly`, `tooLate` | seen, but not near the ball |

## Files

`over.ts` (balls, timing, delay), `flight.ts` (where the ball is), `explain.ts` (reasons and the text) and `acting.ts` (the bowler, and the batter without a camera) are pure and tested. `ground.ts` draws. The two figures, their shirts, the ball's trail and most sounds are Wall Volley's, imported from its folder: keep that folder, or move them to the kit first.
