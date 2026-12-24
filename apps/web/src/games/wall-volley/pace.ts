/**
 * Ball speed that follows the player. Every ball sent back makes the next ones a little faster,
 * a missed one makes them clearly slower, so each child plays near the edge of what they can do:
 * mostly hits, a miss now and then. It works on top of the levels. Pure.
 */
export const slowest = 0.7;
export const fastest = 1.3;
/** A new player starts a little below the designed speed: the first balls should be easy. */
export const firstPace = 0.9;

const clampPace = (v: number) => Math.max(slowest, Math.min(fastest, v));

export class Pace {
  private value: number;
  private missesInRow = 0;

  constructor(start: number = firstPace) {
    this.value = Number.isFinite(start) ? clampPace(start) : firstPace;
  }

  /** Times the designed speed; 1 is as designed. */
  get tempo(): number {
    return this.value;
  }

  hit(perfect: boolean): void {
    this.missesInRow = 0;
    this.value = clampPace(this.value + (perfect ? 0.016 : 0.01));
  }

  miss(): void {
    // The second miss in a row says more than the first.
    this.missesInRow++;
    this.value = clampPace(this.value - (this.missesInRow > 1 ? 0.14 : 0.08));
  }

  /** What to begin the player's next round with: a touch easier than where this one ended. */
  get next(): number {
    return clampPace(this.value - 0.04);
  }
}
