/** Choosing with a hand in the air: rest on a button until its ring is full. Pure. */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  /** How far around it still counts, where that differs from the others'. */
  readonly reach?: number;
}
/**
 * The button a hand means: the one it is on, or the nearest within `reach`. The one it already
 * holds keeps it a little longer, so a trembling hand does not jump. -1 for none.
 */
export function buttonAt(
  x: number,
  y: number,
  boxes: readonly Box[],
  held: number,
  reach: number,
): number {
  let best = -1;
  let nearest = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    const far = Math.hypot(
      Math.max(b.left - x, 0, x - b.right),
      Math.max(b.top - y, 0, y - b.bottom),
    );
    const near = b.reach ?? reach;
    if (far > (i === held ? near * 2 : near)) continue;
    // Inside is best; between two neighbours the held one wins.
    const score = far - (i === held ? near * 0.8 : 0);
    if (score < nearest) {
      nearest = score;
      best = i;
    }
  }
  return best;
}

/** A hand passes over many buttons on its way: only one it stays on begins to fill. */
const SETTLE_MS = 140;
/** Off the button this long, it is forgotten. */
const FORGET_MS = 260;

export class Dwell<T> {
  /** The button under the hand, or the one it only just left. */
  target: T | null = null;
  private ms = 0;
  private away = 0;
  private quiet = 0;
  private spent = false;
  private need = 1;

  get progress(): number {
    if (this.spent) return 0;
    return Math.max(0, Math.min(1, (this.ms - SETTLE_MS) / this.need));
  }
  /** The button under the hand must be left and come back to before it fills. */
  get used(): boolean {
    return this.spent;
  }
  /** The hand or the player is lost: nothing of it goes on. */
  cancel(): void {
    this.target = null;
    this.ms = this.away = 0;
    this.spent = false;
  }
  /** Nothing can be chosen for a moment: a new screen has just come. */
  rest(ms: number): void {
    this.quiet = Math.max(this.quiet, ms);
    this.ms = 0;
  }
  /** The chosen button, once; it must be left before it can be chosen again. */
  update(over: T | null, dtMs: number, needMs: number): T | null {
    this.need = needMs;
    this.quiet = Math.max(0, this.quiet - dtMs);
    if (over === null || over !== this.target) {
      this.away += dtMs;
      if (over !== null || this.away > FORGET_MS) {
        this.target = over;
        this.ms = 0;
        this.spent = false;
        this.away = 0;
      } else this.ms = Math.max(0, this.ms - dtMs * 1.5);
      return null;
    }
    this.away = 0;
    if (this.spent || this.quiet > 0) return null;
    this.ms += dtMs;
    if (this.ms < SETTLE_MS + needMs) return null;
    this.spent = true;
    this.ms = 0;
    return this.target;
  }
}
