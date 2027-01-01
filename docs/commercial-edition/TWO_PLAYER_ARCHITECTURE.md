# Two people at the same time

Requirement R20. **State: built and tested with made-up bodies on a computer. No game uses it, and nothing may promise it, until the tests in the last section were done on real devices.** The existing games are unchanged: people still take turns there.

The rule everywhere: **if it is not sure who is who, both stand still. Two people are never exchanged without a word.**

## What the cameras give today

Every way already carries two bodies, each with a coarse shirt colour: all 33 joints from the page's own model and the app, the 13 that games use from a phone's web page. No message had to change.

| Way | Looks for | One message with two bodies | Notes |
| --- | --- | --- | --- |
| This page's own model (web worker; webcam, or a phone's video) | 2 (`numPoses`); can be asked for 3 | stays in the computer | While one person is missing the model searches the whole picture every time, which takes about as long as following the other one |
| Android app, own camera (`PoseTracker.java`) | at most 2 (`NUM_POSES`), 1 on a slow device (`people` message) | about 3.9 kB of text (one body 2.0 kB); 0.03 ms to read on this computer | On the owner's laptop, measured in December: one body about 31 ms. A phone or TV with two: **not measured** |
| Phone's web page to another screen (`track`) | at most 2 | 228 bytes of points, about half a kilobyte as text with the colours | 13 joints and 6 points in 3D for each |
| Phone app to TV | at most 2 | about 1.1 kB, one packet (`docs/android-app.md`) | |

What follows from that:

- **Two players are possible on every way, a third person is not.** With a limit of two, somebody who walks in front takes a player's place in the reading. The lock then sees a stranger and waits; it does not follow them. Three would need a new limit in the app and both links, and the model would search the whole picture all the time while only two people are there. Left out on purpose. In the browser the test page can ask for three, to measure the cost.
- The app goes down to one person when a device falls behind (`followOne`). Two players would have to say no instead.
- The picture of one player is cut out to help the model (`roiCrop`). That works only while one player is locked, so two people are read from the whole picture: with the small model, both must stand near enough.

## The parts

All pure (`packages/motion-core/src/body/`), time comes with the readings.

| Part | What it does |
| --- | --- |
| `multiPlayerLock.ts` `MultiPlayerLock` | Who is who in every reading, for up to four places. Was there as a plain version; now it says `certainty` and `mixed` for each place, and never decides between two people who could have been exchanged |
| `twoPlayers.ts` `TwoPlayers` | Two seats, left and right. Each has an id, a calibration report, its own move recogniser (`BodyMotion`) and comfort range, and joints in its own half of the 1280x720 space (`SEAT_X`). Also the round: both raise a hand, 3-2-1, play, wait, 3-2-1 |
| `pairScore.ts` `addPoints`, `pairResult` | Together: one sum, and each has to bring a part. Against each other: a leader or a draw. Nobody ever loses points because of the other one |
| `pairMeter.ts` `PairMeter` | Counts readings, crossings, unsure moments, exchanges, for measuring |
| `game-kit/src/lab/` | The test page |
| `createBodyCamera({ onBodies, people })` | Hands every body of every reading on, before one player is chosen. Everything else about the camera stays as it is |

### Whose seat it is

- **Before the round the place decides.** Left half of the picture, left player. Who walks over takes the id along; a shirt seen in the last round gets its id again.
- **From the countdown on the person decides.** They may walk to the other side: their moves, points and half of the screen stay theirs.

### When two come near each other

Every reading, all ways to give the bodies to the people are compared. A way costs more when somebody would have to move faster than a person can push off (12 m/s²), when the shirt is another one, or the size. If the best way is not clearly better than one that gives a player another body, those players are **mixed**: no body, no moves, no points, for both.

They are known again when

1. both stand clear of each other and their **shirts** tell them apart (two readings, at least 60 ms), or
2. within a second, their **size** does (a child and a grown-up), or
3. both go to **their own side and hold a hand up** for 0.6 s. Then the place decides once more, and the screen has said so. This is the only way for two alike people.

Their path is never used after they hid each other: two people who meet may pass or turn round, and no camera can tell which.

### Somebody else, and leaving

- A third person becomes a "stranger". Who was seen in one reading together with a player can't be that player. A stranger who may be a player makes that one unsure; the other goes on being seen.
- One leaves: their side stands still at once, the other one is still followed. After about a second the whole round waits, clock and points as they are. Back in their shirt, they are known by themselves; without colours they raise a hand on their side. Then 3-2-1.
- "Find us again" (`findPlayers`) is for a jacket that came off.
- When everybody looks different in the same moment, each at their own place, it is the light: they stay who they are.

## What the simulation shows

Made-up children of one size in a made-up room, 2.4 and 2.8 m from the camera, small errors of the model, flickering light; who stands behind is not seen at all. 48 runs for each line and each rate, at 7, 15 and 30 readings a second. Speeds are the quickest moment of the walk. "Exchanged" counts runs in which a player was given the other one's body in any reading.

| Scene | Shirts | Exchanged (7 / 15 / 30) | How it went on |
| --- | --- | --- | --- |
| Cross at 0.5, 1, 2, 2.5 m/s | different | 0 / 0 / 0 | by itself, after 0.7 s at most |
| The same | same, or no colours | 0 / 0 / 0 | waits for hands (at 7 a second and 2.5 m/s, 6 of 48 runs never lost sight and went on) |
| Meet and turn round at 0.5 to 2 m/s | different | 0 / 0 / 0 | by itself, after 1.2 s at most |
| The same | same, or no colours | 0 / 0 / 0 | waits for hands |
| Meet and turn round at 3 m/s within 0.3 s, quicker than a person can | same, or no colours | **3** / 0 / 0 | the limit of 7 readings a second |
| A child and a grown-up cross | any | 0 / 0 / 0 | by itself in 0.5 s; without colours at 7 a second only in 21 of 48 |
| Both wander about freely, 12 s | different | 0 / 0 / 0 | 6 short waits, the longest 2.3 s |
| The same | same, or no colours | 0 / 0 / 0 | waits for hands after the first meeting |
| Side by side, 0.9 m apart, the model misses 1 body in 20, for 20 s | any | 0 / 0 / 0 | never waits at 15 and 30. At 7, now and then; two alike then need their hands: 9 to 12 of 48 runs |

Also tested (`packages/motion-core/test/twoPlayers.test.ts`): one behind the other for three seconds, a third person in front, in the middle, waving and in a player's own shirt colour, with two and with three bodies looked for; hands on both sides after a crossing; one leaving; a change of light; no readings at all; whose jump it was before and after they changed sides.

**What this cannot show:** how the real model behaves when two bodies overlap. It may mix one's arms with the other's legs, see one person twice, or give a hidden person a made-up body. That is the reason for the tests below.

## The test page

Settings, "Moti and players", switch "Tracking test numbers" on, then **Test for two players** (`/lab/two`). It is not there in a studio or an exhibition, not on any shelf, and says that it is not a game.

Two people pop bubbles on their own halves, with both hands and with jumps, together (30 bubbles, at least 8 each) or against each other. The small picture at the bottom shows where number 1 and number 2 really stand. **If the numbers sit on the wrong people, press "The numbers changed places".** With different shirts the page also suspects it by itself.

![Number 1 walked over to the right side of the room and still plays on the left half](images/two-players.png)

## To be measured on devices (all pending)

On the TV with the phone as camera, on a phone alone, and with a webcam. Write down what the page counts.

1. Readings a second with two people, for each of them, and the model's time. Below 10 a second no game for two should start.
2. 50 crossings in different shirts, slow and quick: exchanged must be 0; how long is "not sure"?
3. 50 crossings in the same shirts (school uniform): exchanged must be 0; do people understand "each to your own side, and raise a hand"?
4. One behind the other; holding hands; hugging; a parent lifting a child.
5. How far apart must two children, and two grown-ups, stand at 2 to 3 m so that nobody is unsure while both jump and reach? Does the picture hold both, arms out?
6. A third person walks through, in front and behind.
7. Party light, a window behind them, the evening.
8. Half an hour: heat, and whether the phone goes down to one person.
9. The Tamil words on the page, by a Tamil reader.

Only when 1 to 3 hold on the devices a game is sold for, it may use this, and only then may anything say "two at the same time".

## How a game would take it over

```ts
const two = new TwoPlayers({ session: { roundMs: 60_000 } });
const camera = createBodyCamera(source, {
  onBodies: (bodies, t, arrived) => {
    for (const move of two.note(bodies, t, arrived - t).events) hit(move.seat, move);
  },
});
// every picture on the screen
two.tick(performance.now());
const round = two.update(dtMs, startPressed);
for (const side of round.active) play(side, two.getSeat(side).state.joints);
if (round.waitFor === 'who') show('Who is who? ...');
```

Still to do for that: a `players: 2` wish in the game's info, and GamePage showing the two outlines, the waiting words and the two scores in place of its own; the operator's page; safe distance between two people in the safety words. None of it is started.
