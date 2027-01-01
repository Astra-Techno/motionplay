# Performance

Measured on December 29, 2026 on one cloud computer: 4 processor cores (Intel Xeon), 16 GB of memory,
**no graphics card** (Chromium draws in software there). What our own code costs, what is asked of the
graphics chip and what stays in memory is true on any device. How many pictures a second a real phone
or TV shows is **not known yet** (`PHYSICAL_TEST_CHECKLIST.md`).

## One picture, both hands painting, 1920 × 1080

`node scripts/paint_world/frames.mjs`, 420 pictures. "Our code" is JavaScript time, middle and the
slowest of twenty. At 30 pictures a second one picture has 33 ms, at 60 it has 16.7 ms.

| Mode | Level | Our code, mean / 95% | Draw calls | Whole-picture dots | Pictures on the chip |
| --- | --- | --- | --- | --- | --- |
| Free Paint | TV (0) | 1.1 / 3.6 ms | 12 | 2.9 M | 36 MB |
| Free Paint | strong (2) | 1.2 / 1.5 ms | 21 | 6.9 M | 81 MB |
| Living Art | TV (0) | 2.0 / 5.0 ms | 24 | 6.1 M | 94 MB |
| Living Art | strong (2) | 2.3 / 7.5 ms | 23 | 11.8 M | 189 MB |
| Galaxy Creator | TV (0) | 0.9 / 2.0 ms | 14 | 2.0 M | 81 MB |
| Galaxy Creator | strong (2) | 0.7 / 1.8 ms | 15 | 5.8 M | 182 MB |
| Magic Symmetry | TV (0) | 0.7 / 2.4 ms | 11 | 2.9 M | 36 MB |
| Magic Symmetry | strong (2) | 1.3 / 3.1 ms | 17 | 6.9 M | 81 MB |
| Celebration Art | TV (0) | 1.1 / 1.7 ms | 14 | 4.8 M | 52 MB |
| Celebration Art | strong (2) | 1.3 / 2.3 ms | 31 | 12.3 M | 117 MB |

Other tests ran on the same computer at the same time, so single slow pictures (up to 275 ms) are in
the raw numbers; most of them are the first use of a program. Living Art asks the most of a TV and is
the mode to look at first there.

In software, without a graphics card, a picture takes 0.2 to 0.7 s at the TV level. That is why the
films were recorded with a clock of their own.

## Half an hour of painting

`node scripts/paint_world/soak.mjs 30`: 29 minutes of play at the highest level, faster than real time:
all modes, all brushes, symmetries, places, menus, undo, clear, lost hands.

| After | Memory of the page | Page nodes | Listeners | Textures | Pictures on the chip |
| --- | --- | --- | --- | --- | --- |
| 5 min | 20.0 MB | 391 | 104 | 17 | 38 MB |
| 10 min | 20.6 MB | 403 | 103 | 17 | 38 MB |
| 15 min | 20.0 MB | 407 | 107 | 17 | 38 MB |
| 20 min | 20.2 MB | 391 | 100 | 17 | 38 MB |
| 24 min | 20.3 MB | 403 | 102 | 17 | 38 MB |
| 29 min | 20.5 MB | 404 | 105 | 17 | 38 MB |

No errors, and nothing grows. This is not 30 minutes on a real device: heat and a TV's own memory
limits can only be seen there.

## In and out, ten times

`node scripts/paint_world/visits.mjs 10`: into Living Art and back to the menu. Afterwards all graphics
objects are gone each time, page nodes stay at 260 and listeners at 59. The page's memory goes from
14.9 MB after the first visit to 17.8 MB after the tenth, about 0.3 MB a visit; what that is was not found out.

## Flashing

`node scripts/paint_world/light.mjs`: brightness of 144 places of the screen, picture by picture, 3.3 s
a case. A flash is a rise and a fall of a tenth of full brightness. The usual limit is three a second
over a quarter of the view.

| Case | Most flashes a second in one place | Part of the screen above three |
| --- | --- | --- |
| Electric, fire, confetti | 0.5 | 0% |
| Starburst (hands apart) | 1.0 | 0% |
| Clear (fades out in 0.36 s) | 1.0 | 0% |
| Living Art | 1.5 | 0% |
| Changes of the level of detail, all modes | 0.5 to 1.5 | 0% |

## What was made faster or steadier

- Finished strokes become part of one picture, so 100 strokes cost what one costs.
- The soft light is made from a quarter-size picture, and only when something moved; on a TV in every
  other picture.
- Living Art's land and trees are painted once and only swayed.
- When the level changes, Living Art is painted again without going dark.
