/**
 * Says which readings come too late to be true any more. Every route has its own usual delay; what
 * counts is how much later than that a reading is. A route that has become slower for good is
 * accepted after a moment, because late moves are better than none. Pure; times in ms.
 */
export interface StaleGateOptions {
  /** This much later than the quickest reading of the last seconds is stale. */
  readonly extraMs: number;
  /** All readings late for this long, and at least three of them: that is how it is now. */
  readonly settleMs?: number;
  readonly windowMs?: number;
}

export class StaleGate {
  private delays: { readonly at: number; readonly delay: number }[] = [];
  private lateSince: number | null = null;
  private late = 0;
  private count = 0;

  constructor(private options: StaleGateOptions) {}

  /** Readings left out so far. */
  get rejected(): number {
    return this.count;
  }
  setExtra(extraMs: number): void {
    this.options = { ...this.options, extraMs };
  }

  /** True when a reading that took `delayMs` still says something about now. */
  fresh(delayMs: number, nowMs: number): boolean {
    const { extraMs, settleMs = 400, windowMs = 5000 } = this.options;
    this.delays = this.delays.filter((d) => nowMs - d.at <= windowMs);
    const usual = this.delays.reduce((least, d) => Math.min(least, d.delay), Infinity);
    if (usual !== Infinity && delayMs > usual + extraMs) {
      this.lateSince ??= nowMs;
      this.late++;
      if (this.late < 3 || nowMs - this.lateSince < settleMs) {
        this.count++;
        return false;
      }
      this.delays = [];
    }
    this.lateSince = null;
    this.late = 0;
    this.delays.push({ at: nowMs, delay: delayMs });
    return true;
  }

  reset(): void {
    this.delays = [];
    this.lateSince = null;
    this.late = 0;
  }
}
