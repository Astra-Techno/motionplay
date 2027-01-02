# With hands

The hands were there before ([GESTURE_NAVIGATION.md of the Commercial Edition](../commercial-edition/GESTURE_NAVIGATION.md)): a cursor that follows the hand, holding still to choose with a ring that fills, a second hold for what ends a round, crossed arms for a pause, a raised hand to begin, and the remote that always wins.

New:

- Crossed arms go through the same list of commands as everything else. With voice control on, Moti listens right after the pause, so "go on" or "home" can be said without a button.
- The menu of a round can change how hard it is, and has "Talk to Moti".
- The team can switch the hands off for everybody (`gesture_navigation_enabled`). Crossed arms for a pause stay.

**The way without a remote,** as far as a computer can show it: start, pause, go on, home with a question and another game, by voice (`connect.spec.ts`) and by hand (`hands.spec.ts`), each with a pretended recogniser or body. With a real person in front of a TV: not tried.

Not built: sliders for the cursor's speed and the holding time, a choice of hand, a mode for players who sit.
