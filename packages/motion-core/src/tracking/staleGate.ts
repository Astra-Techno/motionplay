/**
 * Says which readings come too late to be true any more. Every route has its own usual delay, steady
 * or not; what counts is how much later than that a reading is. A route that has become slower for good is
 * accepted after a moment, because late moves are better than none. Pure; times in ms.
 */
export interface StaleGateOptions {
  /** This much later than the quickest reading of the last seconds is stale. */
  readonly extraMs: number;
  /** All readings late for this long, and at least three of them: that is how it is now. */
  readonly settleMs?: number;
}

/** So many readings say what is usual; before that none is left out. */
const KEEP = 30;
const LEAST = 10;
/** On an uneven route four readings out of five are usual, whatever the quickest one was. */
const USUAL_SHARE = 0.8;
const MARGIN_MS = 50;

export class StaleGate {
  /** All of the last readings, the late ones too. */
  private delays: number[] = [];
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
    const { extraMs, settleMs = 400 } = this.options;
    const sorted = [...this.delays].sort((a, b) => a - b);
    this.delays.push(delayMs);
    if (this.delays.length > KEEP) this.delays.shift();
    if (sorted.length >= LEAST) {
      const usual = sorted[Math.floor(USUAL_SHARE * (sorted.length - 1))]!;
      if (delayMs > Math.max(sorted[0]! + extraMs, usual + MARGIN_MS)) {
        this.lateSince ??= nowMs;
        this.late++;
        if (this.late < 3 || nowMs - this.lateSince < settleMs) {
          this.count++;
          return false;
        }
        this.delays = [delayMs];
      }
    }
    this.lateSince = null;
    this.late = 0;
    return true;
  }

  reset(): void {
    this.delays = [];
    this.lateSince = null;
    this.late = 0;
  }
}
