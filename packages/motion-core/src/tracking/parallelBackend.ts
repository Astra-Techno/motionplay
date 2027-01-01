/**
 * Runs several hand landmarkers side by side so more frames per second get tracked. One detect
 * takes ~45 ms on the owner's laptop, so one tracker handles every second frame of a 30 fps camera;
 * two trackers taking turns handle all of them. This raises the rate, not the delay per frame.
 *
 * Only used on the CPU delegate. Measured 2026-12-15 on that laptop, two hands, 30 fps camera:
 * one CPU tracker 15/s, two 30/s, three 30/s; GPU alone 14/s, GPU + CPU 23/s with many results
 * arriving late. Extras load in the background after the primary has settled on its delegate, and
 * one that fails is dropped, leaving the primary running alone.
 */
import type { HandDetection } from '../types';
import type { Delegate } from './handLandmarker';
import { medianMs, type DelegateReport } from './delegateSelect';
import type { BackendFrame, TrackingBackend } from './landmarkerClient';

interface Lane<D> {
  readonly backend: TrackingBackend<D>;
  busy: number;
}

/**
 * Compare one and two workers on this phone, after delegate selection. A second
 * worker helps only if it delivers newer results more often without slowing each
 * inference significantly. Ignore startup, idle scenes and gaps between tests.
 */
export class CpuTrackerTrial {
  private readonly durations: number[] = [];
  private first = 0;
  private last = -Infinity;
  private latestCapture = -Infinity;
  private delivered = 0;
  private baseline: { median: number; interval: number } | null = null;
  private warmup = 2;
  private retired = false;
  private slowWindows = 0;

  get shouldStart(): boolean {
    return this.baseline !== null && !this.retired;
  }

  get stopped(): boolean {
    return this.retired;
  }

  observe(
    capture: number,
    done: number,
    duration: number,
    parallel: boolean,
    visible: boolean,
  ): void {
    if (this.retired || (!!this.baseline && !parallel)) return;
    if (!visible || done - this.last > 500) {
      this.durations.length = 0;
      this.slowWindows = 0;
    }
    this.last = done;
    if (!visible) return;
    if (this.warmup > 0) {
      this.warmup--;
      return;
    }
    if (!this.durations.length) {
      this.first = done;
      this.delivered = 0;
    }
    // The scheduler discards any result overtaken by a newer one.
    if (capture > this.latestCapture) {
      this.latestCapture = capture;
      this.delivered++;
    }
    this.durations.push(duration);
    if (this.durations.length < 12) return;
    const median = medianMs(this.durations)!;
    const interval = (done - this.first) / Math.max(1, this.delivered - 1);
    this.durations.length = 0;
    if (!this.baseline) {
      if (median >= 55 && interval >= 60) {
        this.baseline = { median, interval };
        this.warmup = 3;
      }
      return;
    }
    // Require a 15% shorter interval and at most 20% longer inference. Keep
    // checking while playing so thermal throttling can retire the extra worker.
    const slow = median > this.baseline.median * 1.2 || interval > this.baseline.interval * 0.85;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    this.retired = median > this.baseline.median * 1.5 || this.slowWindows >= 2;
  }
}

export class ParallelBackend<D = HandDetection> implements TrackingBackend<D> {
  private readonly primary: Lane<D>;
  private readonly extras: Lane<D>[] = [];
  private spawned = false;
  private closed = false;

  constructor(
    primary: TrackingBackend<D>,
    private readonly createExtra: () => Promise<TrackingBackend<D>>,
    /** Total trackers wanted, primary included. */
    private readonly parallelism: number,
    private readonly trial?: CpuTrackerTrial,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.primary = { backend: primary, busy: 0 };
  }

  get kind(): 'worker' | 'main' {
    return this.primary.backend.kind;
  }
  get delegate(): Delegate | null {
    return this.primary.backend.delegate;
  }
  get fallbackReason(): string | null {
    return this.primary.backend.fallbackReason;
  }
  get delegateReport(): DelegateReport | null {
    return this.primary.backend.delegateReport ?? null;
  }
  /** Detects that can run at the same time right now. */
  get capacity(): number {
    if (this.trial?.stopped) return 1;
    return 1 + this.extras.length;
  }

  init(): Promise<void> {
    return Promise.resolve();
  }

  async detect(frame: BackendFrame): Promise<D[]> {
    this.maybeSpawn();
    const parallel = this.capacity > 1;
    const lane = parallel
      ? [this.primary, ...this.extras].reduce((a, b) => (b.busy < a.busy ? b : a))
      : this.primary;
    const sample =
      this.trial &&
      !this.trial.stopped &&
      this.delegate === 'CPU' &&
      !this.delegateReport?.benchmarking;
    const start = sample ? this.now() : 0;
    lane.busy++;
    try {
      const result = await lane.backend.detect(frame);
      if (sample) {
        const end = this.now();
        this.trial?.observe(frame.timestampMs, end, end - start, parallel, result.length > 0);
      }
      return result;
    } catch (err) {
      this.dropExtra(lane);
      throw err;
    } finally {
      lane.busy--;
      if (this.trial?.stopped && this.extras.length) {
        // Let an in-flight frame finish before freeing that worker.
        for (const extra of [...this.extras]) if (!extra.busy) this.dropExtra(extra);
      }
    }
  }

  /** Extras would distort the GPU/CPU benchmark, so they wait until it has decided. */
  private maybeSpawn(): void {
    if (this.spawned || this.closed || this.delegateReport?.benchmarking) return;
    if (
      this.delegate !== 'CPU' ||
      this.kind !== 'worker' ||
      (this.trial && !this.trial.shouldStart)
    )
      return;
    this.spawned = true;
    for (let i = 1; i < this.parallelism; i++) {
      this.createExtra().then(
        (backend) => {
          if (this.closed) backend.close();
          else this.extras.push({ backend, busy: 0 });
        },
        () => undefined, // the primary keeps working on its own
      );
    }
  }

  private dropExtra(lane: Lane<D>): void {
    const i = this.extras.indexOf(lane);
    if (i < 0) return;
    this.extras.splice(i, 1);
    lane.backend.close();
  }

  close(): void {
    this.closed = true;
    this.primary.backend.close();
    for (const l of this.extras.splice(0)) l.backend.close();
  }
}
