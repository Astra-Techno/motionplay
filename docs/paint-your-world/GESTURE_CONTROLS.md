# Gestures and controls

The camera sees shoulders, elbows, wrists and the nose. It does not see fingers, so nothing in the
game asks for a pinch or a fist.

## With the hands

| Do this                                        | It means                                            |
| ---------------------------------------------- | --------------------------------------------------- |
| Lift a hand to chest height or higher          | The brush touches the canvas (in "Always painting") |
| Let the hand hang                              | The brush is up                                     |
| Rest a hand on a button until its ring is full | Choose it (0.9 s, can be set to 0.4 to 2.5 s)       |
| Palms together in front of the chest           | Open the tools                                      |
| Draw a circle                                  | The mode answers: a planet, lanterns, a blossom     |

In a mode's own actions: a sweep, a resting hand, a quick throw, both hands opening wide. A short hint
tells each of them once.

## Three ways to paint (Settings → How to paint)

- **Always painting:** hands paint as long as they are up.
- **Raise to switch:** the helping hand raised above the head lifts the brush or sets it down.
- **Helping hand:** the main hand paints while the other one is lifted.

**One arm only:** no gesture needs the other hand. Holding the hand still lifts the brush and sets it
down; the tools open with the button in the corner.

## Without a camera hand

- **TV remote:** arrows and OK reach every button on every screen.
- **Touch and mouse:** draw directly on the canvas, tap the buttons.
- **Keyboard:** only in a browser on a computer. It is not mentioned in the phone and TV app.

## Why false gestures are rare

- Every gesture has to be held, fires once and then rests (`core/gestures.ts`, `Hold`).
- Levels have two thresholds, so a hand near one of them does not flicker (`latch` in
  `core/hands.ts`).
- A hand counts after 110 ms in view. A gap of up to 140 ms is bridged without painting.
- Wrists mixed up by the model for a moment are sorted out by where the hands just were.
- With low confidence nothing paints.

## Reach

Places are measured in body units (shoulders to hips is 1), from the middle of the shoulders. So a
child, a grown-up, somebody sitting and somebody far away reach the same canvas. "Find my reach"
takes about four seconds of easy circles and draws the box a little inside of them.
