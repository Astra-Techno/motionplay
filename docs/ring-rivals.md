# Ring Rivals

A one-to-one boxing game against a robot. Folder: `apps/web/src/games/ring-rivals/`. Open `/play/ring-rivals` (add `?source=keyboard` to try it without a camera: arrows duck, dodge and jump, F punches, K kicks).

## How it plays

1. A glove glows and a ring closes on it. The words say what to do: duck under a hook, step aside for a straight, jump over a sweep (only the champion sweeps).
2. The robot swings. An answer counts from 750 ms before the blow lands, because a camera sees it late.
3. A miss leaves it open: punches and kicks now count in full, hooks and uppercuts a little more than straights, which one camera reads less well. On its guard only a share comes through.
4. Getting out of the way, and every third clean hit, fill one of five steps of the power punch. When it is full, the next punch into an opening is one.
5. Three rounds of 45 s with 6 s in between. Whoever runs out of energy first has lost; at the last bell the one with more energy wins. A beaten robot switches itself off and sits down. Nobody bleeds and nobody hits a person.

The robots and their numbers are in `rivals.ts`: Tinker (slow), Volt (quick, sometimes two hooks), Anvil (heavy), Crown (everything). All four can be chosen from the start.

## Files

- `fight.ts`: the rules. Pure: time and chance come from outside.
- `pose.ts`: how a robot stands, swings and falls: where hands and feet are, arms and legs bend to get there. Pure. `robot.ts` draws it.
- `boxer.ts`: the player, Wall Volley's person in the red shirt with gloves. With a camera the arms copy the player; a punch that was seen is shown as a full one, so that it lands.
- `ring.ts`: hall, ring, light, sparks, and what happens on every event of the fight. The camera never shakes and never follows a dodge.
- `game.ts`, `hud.ts`, `RingHUD.vue`, `store.ts`: round flow, screens, the best scores (on this device only).

## Pictures and models

Made in code with Blender, nothing downloaded but MakeHuman's CC0 people in the crowd:

```bash
pip install bpy==5.3.1 pillow
export MAKEHUMAN=path/to/ara3d-data/package HDRI=folder RING_FONT=AnekTamil-ExpandedExtraBold.ttf RING_CROWD=folder
for i in 0 1 2 3; do python scripts/ring_rivals/crowd.py $i; done   # the spectators, into RING_CROWD
for r in tinker volt anvil crown you; do python scripts/ring_rivals/robots.py $r; done
for p in hall floor shine; do python scripts/ring_rivals/place.py $p; done
python scripts/ring_rivals/sounds.py
```

A robot is about 12,800 triangles in the file and one picture of 1024 x 1024 (512 on a TV); its colour, wear and corner shade are baked in. The hall is one wide picture on the inside of a ball, the light on the canvas is painted in, so a TV draws two flat pictures, ropes, one person and one robot.

## Test app

The branch builds with `./gradlew -PringRivals`: an app called **Ring Rivals (test)** with the id `com.astratechno.motionplay.ringrivals.debug` and its own icon, beside MotionPlay. It opens with this game and holds the others too. Its download is `motionplay-ring-rivals.apk` on the `android-ring-rivals` release page. On a TV its QR code opens the phone's usual MotionPlay as the camera. Close the other MotionPlay on the TV first.

## Checked, and not checked

Checked on a computer with made-up players whose poses go through the real body tracking, at 30, 14 and 6 readings a second (`tests/unit/allGamesMotion.test.ts`), and in Chrome on phone and TV sizes. Not yet tried with a real camera, a real player, a phone or a TV.

Later: a duel with a friend's saved moves, and two players at once (the tracker sees two people, games use one).
