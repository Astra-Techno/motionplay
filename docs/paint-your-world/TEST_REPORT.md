# Test report

December 29, 2026, on a cloud computer (Intel Xeon, 4 cores, no graphics card, Chromium). Hands are
simulated in all tests. **No test on a real phone, tablet, TV or with a real player has been done.**

## Automatic tests

| What | Result |
| --- | --- |
| Lint and types | clean |
| Unit tests, whole repository | 1,743 of 1,743 pass, 12 files for this game |
| Browser tests of this game, 1280 × 720 | 11 of 11 pass |
| Browser tests of the other games and the menu | 105 of 105 pass (two needed a second run: one test had been disturbed by a file change, and the menu on a small phone was half a pixel too low because of the new shelf, now corrected) |
| Website: this page in English and Tamil, five widths | pass; all 117 website tests pass, 5 are skipped as before |
| Test app (Android) | built by GitHub, not opened on a phone |

**January 1, 2027, after joining main (26c4842):** 1,784 of 1,784 unit tests pass, and the 52 browser
tests of this game, the menu, exhibition mode and the phone sizes. Two pairing tests fail on main itself
since that commit, and so here too: the web server's security rules block very short sounds.

## What the browser tests do

- Painting with a mouse: strokes, undo, redo, another brush and colour, eraser, clear and back.
- Symmetry, the reveal, a saved picture, the gallery, a painting that paints itself again.
- The deep canvas: near and far, undone and cleared as one, the screen turned, saved.
- A film of the painting, without any camera picture in it.
- With hands alone: start, both hands paint, palms open the tools, a brush is chosen, undo.
- A TV remote reaches the canvas, the tools and the settings.
- Tamil and the settings are still there after a new start.
- The tour, taught and left.
- An event set up, sessions that end by themselves, a lifted hand that begins, a left picture that
  waits and goes, the organiser's "Next visitor".

## Tracking that is not perfect (`tests/unit/paintWorldTracking.test.ts`)

30, 15 and 7 readings a second; trembling; a hand lost for a moment and for good; wrists mixed up and
wrists that really cross; low confidence; nobody there; broken numbers; coming back after a break; wide,
child-size and seated reach; one arm. All pass.

## Long play, memory, flashing

In `PERFORMANCE_REPORT.md`: 29 minutes of play faster than real time without an error or growth, ten
times in and out, twelve cases of flashing.

## Looked at by eye

Every screen at 1280 × 720 in English and 780 × 360 in Tamil, all modes, all brushes, all places and
occasions, the films, and the website page at 1440 and 390 wide. Found and corrected on the second
round:

- the menu's own pattern lay under the title of the first screen
- clearing cut the picture away in one step; it fades now
- Living Art went dark for a moment when the level of detail changed
- a hint stayed over the open tools
- cut-off Tamil labels on small phones
- Moti's last line stayed English after changing to Tamil

## Accessibility

| | Checked |
| --- | --- |
| One arm only, left or right | gestures by unit tests; not with a person |
| Seated, small reach | unit tests; not with a person |
| Less motion, taken from the device's setting | looked at in Free Paint; Living Art only in tests |
| Flashing | measured, see above |
| Remote and keyboard focus | browser tests |
| Contrast of text | by eye only, not measured |
| Screen reader | names on the buttons; not tried with one |
