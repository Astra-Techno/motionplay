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
import type { DelegateReport } from './delegateSelect';
import type { BackendFrame, TrackingBackend } from './landmarkerClient';

interface Lane<D> {
  readonly backend: TrackingBackend<D>;
  busy: number;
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
    return 1 + this.extras.length;
  }

  init(): Promise<void> {
    return Promise.resolve();
  }

  async detect(frame: BackendFrame): Promise<D[]> {
    this.maybeSpawn();
    const lane = [this.primary, ...this.extras].reduce((a, b) => (b.busy < a.busy ? b : a));
    lane.busy++;
    try {
      return await lane.backend.detect(frame);
    } catch (err) {
      this.dropExtra(lane);
      throw err;
    } finally {
      lane.busy--;
    }
  }

  /** Extras would distort the GPU/CPU benchmark, so they wait until it has decided. */
  private maybeSpawn(): void {
    if (this.spawned || this.closed || this.delegateReport?.benchmarking) return;
    if (this.delegate !== 'CPU') return;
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
