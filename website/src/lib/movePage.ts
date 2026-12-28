/** Turns leaning and raised hands into "next", "open" and "back", once for each move. Pure. */
export type Wish = 'next' | 'previous' | 'open' | 'back';
export interface Seen {
  /** Somebody is seen and measured. */
  readonly here: boolean;
  /** Body lengths to the side: a step or a lean, whichever is more. */
  readonly aside: number;
  readonly hands: 0 | 1 | 2;
}
const [enter, exit] = [0.38, 0.2];
/** Leaning on goes on to the one after (s). */
const again = 1.1;
/** A hand stays up this long; two hands need the same (s). */
export const holdFor = 0.8;

export class MovePage {
  /** 0 to 1 of the raised hand. */
  hold = 0;
  side: -1 | 0 | 1 = 0;
  private leant = 0;
  private held = 0;
  private hands: 0 | 1 | 2 = 0;
  /** Hands must come down before they count again. */
  private armed = false;

  advance(dt: number, seen: Seen): Wish | null {
    if (!seen.here) {
      this.held = this.hold = this.leant = 0;
      this.side = 0;
      return null;
    }
    let wish: Wish | null = null;
    if (seen.hands === 0) {
      this.armed = true;
      this.held = 0;
      this.hands = 0;
    } else if (this.armed) {
      // The second hand comes up a moment after the first: the hold begins again.
      if (seen.hands !== this.hands) this.held = 0;
      this.hands = seen.hands;
      this.held += dt;
      if (this.held >= holdFor) {
        wish = this.hands === 2 ? 'back' : 'open';
        this.armed = false;
        this.held = 0;
      }
    }
    this.hold = Math.min(1, this.held / holdFor);

    const was = this.side;
    if (seen.aside > enter) this.side = 1;
    else if (seen.aside < -enter) this.side = -1;
    else if (Math.abs(seen.aside) < exit) this.side = 0;
    // An arm going up pulls the body along: that is not a lean.
    if (seen.hands > 0) this.leant = 0;
    else if (this.side !== was || this.side === 0) {
      this.leant = 0;
      if (this.side !== 0) wish = this.side > 0 ? 'next' : 'previous';
    } else {
      this.leant += dt;
      if (this.leant >= again) {
        this.leant = 0;
        wish = this.side > 0 ? 'next' : 'previous';
      }
    }
    return wish;
  }
}
