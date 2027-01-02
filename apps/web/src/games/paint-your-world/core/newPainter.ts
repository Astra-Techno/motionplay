/** Somebody else stands in front of the camera: nothing of the last painter's hands goes on. Pure. */
import type { BodySide } from '@mp/game-kit';
import type { HandGlide } from './follow';
import type { CircleFinder, PenControl } from './gestures';
import { sides, type HandsReader } from './hands';

export interface PainterHands {
  readonly reader: HandsReader;
  readonly pens: PenControl;
  readonly glides: Readonly<Record<BodySide, HandGlide>>;
  readonly circles: Readonly<Record<BodySide, CircleFinder>>;
}

/** The caller ends the lines that are open. */
export function forgetHands({ reader, pens, glides, circles }: PainterHands): void {
  reader.reset();
  // A brush that the last one held down with a gesture is up again.
  pens.reset();
  for (const side of sides) {
    glides[side].reset();
    circles[side].reset();
  }
}
