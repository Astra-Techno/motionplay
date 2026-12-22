/**
 * Maps capture times from another device (the paired phone's `performance.now`) onto this
 * page's clock, for tracking results that arrive over the network.
 *
 * The two clocks have an unknown offset, and network delay varies from message to message.
 * The smallest `arrival - remote` seen recently belongs to the message that travelled
 * fastest, so `remote + that minimum` is the earliest moment the frame could have been
 * known here. Every frame keeps its real spacing (a 33 ms step on the phone stays 33 ms
 * here) whatever the network did, so speeds, jumps and the figure's glide are measured as
 * the player moved, not as the packets arrived.
 *
 * Pure: injected times only.
 */

export interface RemoteClockOptions {
  /** How long a fast message keeps defining the offset (adapts to drift and route changes). */
  readonly windowMs?: number;
}

export const REMOTE_CLOCK_WINDOW_MS = 5000;

interface Offset {
  readonly arrival: number;
  readonly offset: number;
}

export class RemoteClock {
  private readonly windowMs: number;
  private offsets: Offset[] = [];
  private lastRemote = -Infinity;
  private lastMapped = -Infinity;
  /** Recent `arrival - mapped`: how much later than the fastest message frames arrive. */
  private lags: number[] = [];

  constructor(options: RemoteClockOptions = {}) {
    this.windowMs = options.windowMs ?? REMOTE_CLOCK_WINDOW_MS;
  }

  /**
   * Compare with the last live stream before advancing the window. A queued packet
   * arriving after a long silence must not get to declare itself the fastest one.
   * The caller can reset the clock once it confirms a new steady route.
   */
  mapIfFresh(remoteMs: number, arrivalMs: number, maxExtraMs: number): number | null {
    const best = this.offsets[0];
    if (best) {
      const extraMs = arrivalMs - remoteMs - best.offset;
      if (extraMs > maxExtraMs) {
        this.recordLag(extraMs);
        return null;
      }
    }
    return this.map(remoteMs, arrivalMs);
  }

  /**
   * Local timestamp for a frame captured at `remoteMs` (other clock) that arrived at
   * `arrivalMs` (this clock). Strictly increasing and never later than the arrival.
   */
  map(remoteMs: number, arrivalMs: number): number {
    // The other page restarted (its clock began again): forget what we learned.
    if (remoteMs <= this.lastRemote) this.offsets = [];
    this.lastRemote = remoteMs;
    const offset = arrivalMs - remoteMs;
    // Keep a rising sequence of offsets: an older, larger one can never be the minimum again.
    while (this.offsets.length > 0 && this.offsets[this.offsets.length - 1]!.offset >= offset) {
      this.offsets.pop();
    }
    this.offsets.push({ arrival: arrivalMs, offset });
    while (this.offsets.length > 1 && arrivalMs - this.offsets[0]!.arrival > this.windowMs) {
      this.offsets.shift();
    }
    const best = this.offsets[0]!.offset;
    let mapped = Math.min(arrivalMs, remoteMs + best);
    if (mapped <= this.lastMapped) mapped = this.lastMapped + 0.01;
    this.lastMapped = mapped;
    this.recordLag(arrivalMs - mapped);
    return mapped;
  }

  private recordLag(ms: number): void {
    this.lags.push(Math.max(0, ms));
    if (this.lags.length > 30) this.lags.shift();
  }

  /** Average extra delay over the fastest recent message (network jitter), in ms. */
  getJitterMs(): number {
    if (this.lags.length === 0) return 0;
    return this.lags.reduce((a, b) => a + b, 0) / this.lags.length;
  }

  reset(): void {
    this.offsets = [];
    this.lags = [];
    this.lastRemote = -Infinity;
    // lastMapped stays: results handed out later must still be newer than earlier ones.
  }
}
