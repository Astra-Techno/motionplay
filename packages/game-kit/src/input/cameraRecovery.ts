/**
 * A camera that stops in the middle of a game (a pulled plug, another program, a driver that hangs)
 * is started again by itself: soon, then with longer pauses. Pure apart from `restart`; timers are
 * injectable.
 */
import type { WebcamTrackingErrorCode } from './webcamTracking';

/** `ended`: the browser or the app says so. `stalled`: no pictures come. `error`: it failed. */
export type CameraLoss = 'ended' | 'stalled' | 'error';

export interface CameraStatus {
  /** `lost`: no pictures; what was playing waits. */
  readonly state: 'ok' | 'lost';
  readonly reason: CameraLoss | null;
  /** What the last try said, for the message. */
  readonly code: WebcamTrackingErrorCode | null;
  /** False once it gave up trying by itself; `retry()` and a newly plugged camera still work. */
  readonly retrying: boolean;
  readonly attempts: number;
  /** How often the camera was lost since the game started. */
  readonly interruptions: number;
}

export const CAMERA_OK: CameraStatus = {
  state: 'ok',
  reason: null,
  code: null,
  retrying: false,
  attempts: 0,
  interruptions: 0,
};

/** Pauses between tries; the last one repeats. */
export const CAMERA_RETRY_MS: readonly number[] = [1000, 2000, 4000, 8000];
/** With somebody there to press "Try again", it stops trying by itself after this long. */
export const CAMERA_RETRY_BUDGET_MS = 120_000;
/** The first try after the camera ended, and after it only fell silent (it may come back alone). */
export const CAMERA_FIRST_TRY_MS = 300;
export const CAMERA_STALL_TRY_MS = 2000;

export interface CameraRecoveryOptions {
  /** Closes the camera and opens it again; resolves with the first picture. */
  readonly restart: () => Promise<void>;
  readonly codeOf: (error: unknown) => WebcamTrackingErrorCode;
  /** Nobody is there to press a button (exhibition mode): never give up. */
  readonly forever?: () => boolean;
  /** A hidden page gets no pictures, which says nothing about the camera. */
  readonly hidden?: () => boolean;
  readonly now?: () => number;
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
}

export class CameraRecovery {
  private status: CameraStatus = CAMERA_OK;
  private readonly listeners = new Set<(s: CameraStatus) => void>();
  private timer: unknown = null;
  private trying = false;
  private since = 0;
  private stopped = false;
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;

  constructor(private readonly o: CameraRecoveryOptions) {
    this.now = o.now ?? (() => performance.now());
    this.setTimer = o.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = o.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  }

  getStatus(): CameraStatus {
    return this.status;
  }

  subscribe(listener: (s: CameraStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** No pictures any more. What a try itself reports on its way does not count. */
  lost(reason: CameraLoss, code: WebcamTrackingErrorCode | null = null, firstMs?: number): void {
    if (this.stopped || this.trying) return;
    if (this.status.state === 'lost') {
      // First silent, then really ended: no need to wait for it to come back alone.
      if (reason === 'stalled' || this.status.reason === reason) return;
      this.set({ reason, code });
      if (this.status.attempts === 0) this.plan(CAMERA_FIRST_TRY_MS);
      return;
    }
    this.since = this.now();
    this.set({
      state: 'lost',
      reason,
      code,
      retrying: true,
      attempts: 0,
      interruptions: this.status.interruptions + 1,
    });
    this.plan(firstMs ?? (reason === 'stalled' ? CAMERA_STALL_TRY_MS : CAMERA_FIRST_TRY_MS));
  }

  /** Pictures come again. */
  back(): void {
    if (this.stopped || this.status.state === 'ok') return;
    this.cancel();
    this.set({ state: 'ok', reason: null, code: null, retrying: false, attempts: 0 });
  }

  /** "Try again", or a camera was plugged in: now, and with all its tries again. */
  retry(): void {
    if (this.stopped || this.status.state === 'ok') return;
    this.since = this.now();
    this.set({ retrying: true, attempts: 0 });
    if (!this.trying) this.plan(0);
  }

  /** Nothing is started after this. */
  stop(): void {
    this.stopped = true;
    this.cancel();
    this.listeners.clear();
  }

  private plan(ms: number): void {
    this.cancel();
    this.timer = this.setTimer(() => {
      this.timer = null;
      void this.attempt();
    }, ms);
  }

  private cancel(): void {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
  }

  private async attempt(): Promise<void> {
    if (this.stopped || this.trying) return;
    if (this.o.hidden?.()) {
      this.plan(1000);
      return;
    }
    this.trying = true;
    this.set({ attempts: this.status.attempts + 1 });
    let error: unknown = null;
    try {
      await this.o.restart();
    } catch (err) {
      error = err ?? new Error('unknown');
    }
    this.trying = false;
    if (this.stopped) return;
    if (error === null) {
      this.back();
      return;
    }
    const again = this.o.forever?.() === true || this.now() - this.since < CAMERA_RETRY_BUDGET_MS;
    this.set({ reason: 'error', code: this.o.codeOf(error), retrying: again });
    const i = Math.min(Math.max(0, this.status.attempts - 1), CAMERA_RETRY_MS.length - 1);
    if (again) this.plan(CAMERA_RETRY_MS[i]!);
  }

  private set(patch: Partial<CameraStatus>): void {
    this.status = { ...this.status, ...patch };
    for (const l of [...this.listeners]) l(this.status);
  }
}
