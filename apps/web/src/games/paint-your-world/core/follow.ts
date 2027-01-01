/**
 * The brush follows the hand like something with a little weight. The camera tells a new place only
 * 7 to 30 times a second and the screen draws 60: a brush that guessed ahead would run too far and
 * come back, and every such step stays in the picture. So it never guesses. It glides to the newest
 * place, a little later when the places come rarely, and turns without a corner. Pure.
 */
export interface Place {
  readonly x: number;
  readonly y: number;
}
const TAU_MS = [20, 72] as const;
/** Share of the time between two readings for each of the two glides. */
const SHARE = 0.44;

export class HandGlide {
  private first: { x: number; y: number } | null = null;
  private readonly second = { x: 0, y: 0 };
  private stamp = 0;
  private gap = 40;

  reset(): void {
    this.first = null;
  }
  /** `readAtMs` marks a new reading; `dtMs` is the time since the last frame. */
  update(at: Place | null, readAtMs: number, dtMs: number): Place | null {
    if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) {
      this.reset();
      return null;
    }
    if (readAtMs !== this.stamp) {
      const gap = readAtMs - this.stamp;
      this.stamp = readAtMs;
      if (gap > 0 && gap < 400) this.gap += (gap - this.gap) * 0.2;
    }
    const first = this.first;
    const { second } = this;
    if (!first) {
      this.first = { x: at.x, y: at.y };
      Object.assign(second, this.first);
      return { ...second };
    }
    const tau = Math.max(TAU_MS[0], Math.min(TAU_MS[1], this.gap * SHARE));
    // Small steps, so that a slow screen glides on the same line as a quick one.
    let left = Math.min(Math.max(dtMs, 0), 400);
    while (left > 0) {
      const step = Math.min(left, 8);
      left -= step;
      const k = 1 - Math.exp(-step / tau);
      first.x += (at.x - first.x) * k;
      first.y += (at.y - first.y) * k;
      second.x += (first.x - second.x) * k;
      second.y += (first.y - second.y) * k;
    }
    return { ...second };
  }
}
