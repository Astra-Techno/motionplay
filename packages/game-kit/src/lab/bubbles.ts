/**
 * Bubbles to pop on both halves of the play space, so that two people move while the camera is
 * tested. Pure; randomness and time come from outside. Every other bubble needs a jump.
 */
import { SEATS, SEAT_X, type BodySide } from '@mp/motion-core';

export interface Bubble {
  readonly id: number;
  readonly side: BodySide;
  readonly kind: 'hand' | 'jump';
  readonly x: number;
  readonly y: number;
  readonly r: number;
}
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Around a player whose hips are drawn at `hipY` with 130 pixels to a torso length. */
const HIP_Y = 410;
const HAND_R = 46;
const JUMP_R = 60;
const HAND = 24;
/** A new one comes this long after the last was popped. */
const againMs = 450;
const everyJump = 3;

export class BubbleField {
  private ids = 0;
  private readonly next: Record<BodySide, number> = { left: 0, right: 0 };
  private readonly made: Record<BodySide, number> = { left: 0, right: 0 };
  private list: Bubble[] = [];

  constructor(private readonly random: () => number) {}

  get bubbles(): readonly Bubble[] {
    return this.list;
  }

  clear(): void {
    this.list = [];
    for (const side of SEATS) this.next[side] = this.made[side] = 0;
  }

  /**
   * One picture. Only sides in `active` go on; what belongs to the others stays as it is, and
   * nobody's hand reaches over to the other half. Returns what was popped.
   */
  update(
    dtMs: number,
    active: readonly BodySide[],
    hands: Readonly<Record<BodySide, readonly Spot[]>>,
    jumped: readonly BodySide[],
  ): Bubble[] {
    const popped: Bubble[] = [];
    for (const side of active) {
      const b = this.list.find((o) => o.side === side);
      if (!b) {
        this.next[side] -= dtMs;
        if (this.next[side] <= 0) this.list.push(this.make(side));
        continue;
      }
      const hit =
        b.kind === 'jump'
          ? jumped.includes(side)
          : hands[side].some((h) => Math.hypot(h.x - b.x, h.y - b.y) <= b.r + HAND);
      if (!hit) continue;
      popped.push(b);
      this.next[side] = againMs;
      this.list = this.list.filter((o) => o !== b);
    }
    return popped;
  }

  private make(side: BodySide): Bubble {
    const n = ++this.made[side];
    const middle = SEAT_X[side];
    if (n % everyJump === 0)
      return { id: ++this.ids, side, kind: 'jump', x: middle, y: 70, r: JUMP_R };
    // To the side and above the shoulders, within an arm's length, now left and now right.
    const way = n % 2 ? 1 : -1;
    const angle = this.random() * 1.1 - 0.15;
    const reach = 150 + this.random() * 30;
    return {
      id: ++this.ids,
      side,
      kind: 'hand',
      x: middle + way * (40 + Math.cos(angle) * reach),
      y: HIP_Y - 130 - Math.sin(angle) * reach,
      r: HAND_R,
    };
  }
}
