/** A hand that rests at the edge of a list moves it on, one step at a time. Pure. */
import type { Box } from './dwell';

export type Edge = 'left' | 'right' | 'up' | 'down';

/** Of the cursor's 1280x720. */
const SIDE = 72;
const TOP = 48;
const WAIT_MS = 450;
const AGAIN_MS = 850;

/** At which edge of a list the hand rests, if the list still goes on that way. All in 1280x720. */
export function edgeOf(
  x: number,
  y: number,
  list: Box,
  more: Readonly<Record<Edge, boolean>>,
): Edge | null {
  const left = Math.max(0, list.left);
  const right = Math.min(1280, list.right);
  if (more.right && x >= right - SIDE) return 'right';
  if (more.left && x <= left + SIDE) return 'left';
  if (more.down && y >= Math.min(720, list.bottom) - TOP) return 'down';
  if (more.up && y <= Math.max(0, list.top) + TOP) return 'up';
  return null;
}

export class EdgeScroll {
  private edge: Edge | null = null;
  private wait = 0;

  /** Where it moves, or is about to: the arrow beside the cursor. */
  get at(): Edge | null {
    return this.edge;
  }
  /** `edge`: under the hand, and the list can still go that way. Answers a step, now. */
  update(edge: Edge | null, dtMs: number): Edge | null {
    if (edge !== this.edge) {
      this.edge = edge;
      this.wait = WAIT_MS;
      return null;
    }
    if (!edge || (this.wait -= dtMs) > 0) return null;
    this.wait = AGAIN_MS;
    return edge;
  }
}
