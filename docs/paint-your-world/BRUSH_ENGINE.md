# Brush engine

## From hand to stroke

1. `HandsReader` turns the body into two hands on the canvas (`core/hands.ts`).
2. `HandGlide` moves the brush smoothly after the readings, whatever their rate. It never guesses
   ahead, so a slow camera gives a small delay and not a zigzag (`core/follow.ts`).
3. `StrokeSampler` sets points at even distances, with width and pace (`core/sampler.ts`).
4. `StrokeView` keeps the points of one stroke for the graphics chip; symmetry repeats it with
   turned and mirrored copies in the same draw call.

## What a brush is

One file in `brushes/` and one line in `brushes/index.ts`. It describes (`brushes/types.ts`):

- **ribbon:** a GLSL body `vec4 brush(Ribbon r)` that gives colour and cover from the place across
  and along the line, its age, pace and colour;
- **stamps:** pictures from the atlas set along the line (petals, wings, crystals), with size, spread,
  direction, growth and movement;
- **sparks:** small pieces that fly off, with speed, life and weight;
- widths, its own palette, how it goes together with the pace of the hand, and seconds until it lies
  still.

`light` brushes add up and glow, `matter` brushes cover what is below.

## Painting without a limit

A stroke is alive while it moves. When more is alive than the device can take, the oldest stroke is
pressed into one half-float picture for good. The last movements can still be taken back, because the
picture without them is kept too. So an hour of painting needs no more graphics memory than a minute.
The points of the strokes are kept as well, up to a limit, for the film and for the extra large picture.

## The deep canvas

Three sheets behind each other (near, middle, far). They move a little against each other with the
player's hands; the far one is softer, cooler and paler. "Less motion" makes them lie still. It is
offered where the device is strong enough.

## Adding a brush

1. Copy the brush nearest to it and change it. Put its id into `BrushId` in `core/types.ts`.
2. Give it an English and a Tamil name, and an instrument in `audio/notes.ts`.
3. Look at it on dark and on white, narrow and wide, with beauty mode on and off, and at the lowest
   level of detail (`rich` is 0 there).
4. `node scripts/paint_world/frames.mjs` shows what it costs, `light.mjs` whether anything flashes.
