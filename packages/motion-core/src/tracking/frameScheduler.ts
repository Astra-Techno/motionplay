/**
 * Frame scheduler (blueprint §6.2): subscribes to a FrameProvider, runs at most
 * `backend.capacity` inferences at a time (default one) at a target rate, drops frames it cannot process, and
 * adapts rate/resolution to the measured inference cost.
 *
 * Frames are borrowed from the provider, so a frame is either processed the
 * moment it arrives (bitmap snapshot taken synchronously) or dropped: there is
 * no queue, which means the frame processed next is always the newest one.
 * Identity assignment (HandSample) is tracking/identity's job, so this emits
 * DetectionFrame, not TrackingFrame.
 */
import type {
  FrameImageSource,
  FrameProvider,
  HandDetection,
  Unsubscribe,
  VideoFrameSample,
} from '../types';
import type { TrackingConfig } from '../config';
import { isFullRoi, type RoiRect } from '../body/roiCrop';
import type { TrackingBackend } from './landmarkerClient';
import type { DelegateReport } from './delegateSelect';

export interface DetectionFrame<D = HandDetection> {
  readonly frameId: number;
  readonly sourceId: string;
  readonly timestampMs: number;
  /** When it reached this page, on the same clock as the page's own timers (else `timestampMs`). */
  readonly arrivedMs?: number;
  readonly inferenceMs: number;
  readonly detections: readonly D[];
}

export interface TrackingStats {
  readonly inferenceMs: number;
  readonly inferenceAvgMs: number;
  readonly frameAgeMs: number;
  readonly trackingHz: number;
  readonly targetHz: number;
  readonly droppedFrames: number;
  readonly completedFrames: number;
  readonly backend: 'worker' | 'main';
  readonly delegate: 'GPU' | 'CPU' | null;
  readonly inferenceWidth: number;
  readonly inferenceHeight: number;
  readonly paused: boolean;
  /** Frames received from the provider in the last second (the camera rate as seen here). */
  readonly inputHz: number;
  readonly framesReceived: number;
  /** Dimensions of the newest received frame (0 before the first). */
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  /** Drops by cause. `droppedFrames` is their sum. */
  readonly dropReasons: DropReasons;
  /** Detects abandoned because they did not settle in time. */
  readonly detectTimeouts: number;
  /** Times the backend was recreated after repeated failures. */
  readonly backendRestarts: number;
  /** Why the last restart happened (null if none). */
  readonly lastRestartReason: string | null;
  /** Frames arrive but nothing has completed for `STALL_REPORT_MS` (or ever, after the first frame). */
  readonly stalled: boolean;
  /** Hands in the newest completed detection. */
  readonly lastHandCount: number;
  /** Frames whose timestamp was replaced by the arrival time (non-increasing / off-clock). */
  readonly timestampsReplaced: number;
  /** Which delegate runs and why (benchmark medians); null if the backend does not report. */
  readonly delegateReport: DelegateReport | null;
  /** Trackers running side by side. */
  readonly trackers: number;
}

export interface DropReasons {
  /** A previous frame was still being processed. */
  readonly busy: number;
  /** Waited longer than maxFrameAgeMs between arrival and inference. */
  readonly tooOld: number;
  /** Timestamp could not be made strictly increasing. */
  readonly nonIncreasing: number;
  /** The detect did not settle within the timeout. */
  readonly timeout: number;
  /** Bitmap creation or detect threw. */
  readonly error: number;
  /** Backend being recreated. */
  readonly restarting: number;
  /** Overtaken by a newer frame in a parallel tracker. */
  readonly late: number;
}

/** No completion for this long while frames keep arriving is reported as a stall. */
export const STALL_REPORT_MS = 2000;
/** A frame timestamp this far from the arrival time (aim input treats older samples as stale) is considered to be on another clock. */
export const MAX_CLOCK_SKEW_MS = 200;

/**
 * Picks the timestamp forwarded with a frame: the provider's if it is strictly
 * increasing and on the arrival clock, otherwise the arrival time. Null if even
 * that is not strictly increasing.
 */
export function chooseFrameTimestamp(
  frameTs: number,
  lastTs: number,
  arrival: number,
): { ts: number; replaced: boolean } | null {
  if (
    Number.isFinite(frameTs) &&
    frameTs > lastTs &&
    Math.abs(arrival - frameTs) <= MAX_CLOCK_SKEW_MS
  ) {
    return { ts: frameTs, replaced: false };
  }
  if (arrival > lastTs) return { ts: arrival, replaced: true };
  return null;
}

export interface VisibilitySource {
  isHidden(): boolean;
  subscribe(listener: () => void): Unsubscribe;
}

export const documentVisibility: VisibilitySource = {
  isHidden: () => typeof document !== 'undefined' && document.hidden,
  subscribe(listener) {
    if (typeof document === 'undefined') return () => undefined;
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  },
};

export type TrackingSchedulerConfig = Pick<
  TrackingConfig,
  'inferenceWidth' | 'inferenceHeight' | 'inferenceHz' | 'maxFrameAgeMs'
> &
  Partial<
    Pick<TrackingConfig, 'detectTimeoutMs' | 'firstDetectTimeoutMs' | 'maxConsecutiveFailures'>
  >;

export interface FrameSchedulerOptions<D = HandDetection> {
  provider: FrameProvider;
  backend: TrackingBackend<D>;
  config: TrackingSchedulerConfig;
  /** Initial/maximum rate; default the top of config.inferenceHz (adapts down on slow machines). */
  targetHz?: number;
  /** Lowest rate adaptation may reach (default 10, below the config band on purpose). */
  minHz?: number;
  /** Close the backend in stop() (default true). */
  ownsBackend?: boolean;
  now?: () => number;
  createBitmap?: (image: FrameImageSource, width: number, height: number) => Promise<ImageBitmap>;
  /** Optional ROI crop snapshot (used when `roiProvider` returns a non-full rect). */
  cropBitmap?: (
    image: FrameImageSource,
    roi: RoiRect,
    width: number,
    height: number,
  ) => Promise<ImageBitmap>;
  /** Optional dynamic crop rect in normalized [0..1] frame space for crowd-proof focus lock. */
  roiProvider?: () => RoiRect | null;
  /** Maps detections from a cropped ROI frame back into full-frame coordinates. */
  unmapRoi?: (detection: D, roi: RoiRect) => D;
  visibility?: VisibilitySource;
  /**
   * Builds a replacement backend after `maxConsecutiveFailures` timeouts/errors in a row.
   * `attempt` counts restarts since the last successful detect (1 = first).
   */
  recreateBackend?: (attempt: number, reason: string) => Promise<TrackingBackend<D>>;
}

/** Resolution multipliers applied to the configured inference box, best first. */
export const RESOLUTION_SCALES = [1, 0.75, 0.5] as const;
const DOWN_WINDOW = 4;
const UP_WINDOW = 16;
const WARMUP_SAMPLES = 2;
const AVG_WINDOW = 30;
const DOWN_UTILISATION = 0.9;
const UP_UTILISATION = 0.6;
const HZ_UP_STEP = 2;

/** Trim on writes too, since a phone can play for hours without querying diagnostics. */
function expireRateSamples(times: number[], now: number): void {
  while (times.length && times[0]! < now - 1000) times.shift();
}

function defaultCreateBitmap(
  image: FrameImageSource,
  width: number,
  height: number,
): Promise<ImageBitmap> {
  return createImageBitmap(image, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: 'low',
  });
}

function defaultCropBitmap(
  image: FrameImageSource,
  roi: RoiRect,
  srcW: number,
  srcH: number,
  width: number,
  height: number,
): Promise<ImageBitmap> {
  const sx = Math.max(0, Math.round(roi.x * srcW));
  const sy = Math.max(0, Math.round(roi.y * srcH));
  const sw = Math.max(1, Math.min(srcW - sx, Math.round(roi.w * srcW)));
  const sh = Math.max(1, Math.min(srcH - sy, Math.round(roi.h * srcH)));
  return createImageBitmap(image, sx, sy, sw, sh, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: 'low',
  });
}

export class FrameScheduler<D = HandDetection> {
  private readonly provider: FrameProvider;
  private backend: TrackingBackend<D>;
  private readonly cfg: TrackingSchedulerConfig;
  private readonly now: () => number;
  private readonly createBitmap: NonNullable<FrameSchedulerOptions['createBitmap']>;
  private readonly customCreateBitmap: boolean;
  private readonly cropBitmap: FrameSchedulerOptions<D>['cropBitmap'];
  private readonly roiProvider: FrameSchedulerOptions<D>['roiProvider'];
  private readonly unmapRoi: FrameSchedulerOptions<D>['unmapRoi'];
  private readonly visibility: VisibilitySource;
  private readonly ownsBackend: boolean;
  private readonly recreateBackend: FrameSchedulerOptions<D>['recreateBackend'];
  private readonly detectTimeoutMs: number;
  private readonly firstDetectTimeoutMs: number;
  private readonly maxFailures: number;
  private readonly maxHz: number;
  private readonly minHz: number;

  private hz: number;
  private scaleIdx = 0;
  private started = false;
  private stopped = false;
  private paused = false;
  /** Runs allowed to settle, with their timeout guards (a timed-out run is removed). */
  private readonly runs = new Map<number, ReturnType<typeof setTimeout>>();
  private runCounter = 0;
  private lastTs = -Infinity;
  private framesReceived = 0;
  private readonly arrivals: number[] = [];
  private adaptedDelegate: TrackingBackend['delegate'] = null;
  private adaptedCapacity = 1;
  /** Newest timestamp handed to the backend / delivered to listeners (both only move forward). */
  private lastDetectTs = -Infinity;
  private lastDeliveredTs = -Infinity;
  private srcW = 0;
  private srcH = 0;
  private reasons = {
    busy: 0,
    tooOld: 0,
    nonIncreasing: 0,
    timeout: 0,
    error: 0,
    restarting: 0,
    late: 0,
  };
  private timeouts = 0;
  private consecutiveFailures = 0;
  private restartAttempt = 0;
  private restarts = 0;
  private restarting = false;
  private lastRestartReason: string | null = null;
  private lastHands = 0;
  private replacedTs = 0;
  private firstArrivalAt = -Infinity;
  private lastCompletionAt = -Infinity;
  private lastArrival = -Infinity;
  private srcInterval = 33;
  private nextDue = -Infinity;
  private dropped = 0;
  private completed = 0;
  private samples = 0;
  private recent: number[] = [];
  private statWindow: number[] = [];
  private sinceChange = 0;
  private lastInferenceMs = 0;
  private lastAgeMs = 0;
  private lastWidth: number;
  private lastHeight: number;
  private readonly completions: number[] = [];
  private unsubs: Unsubscribe[] = [];
  private readonly listeners = new Set<(f: DetectionFrame<D>) => void>();

  constructor(opts: FrameSchedulerOptions<D>) {
    this.provider = opts.provider;
    this.backend = opts.backend;
    this.cfg = opts.config;
    this.now = opts.now ?? (() => performance.now());
    this.customCreateBitmap = opts.createBitmap !== undefined;
    this.createBitmap = opts.createBitmap ?? defaultCreateBitmap;
    this.cropBitmap = opts.cropBitmap;
    this.roiProvider = opts.roiProvider;
    this.unmapRoi = opts.unmapRoi;
    this.visibility = opts.visibility ?? documentVisibility;
    this.ownsBackend = opts.ownsBackend ?? true;
    this.recreateBackend = opts.recreateBackend;
    this.detectTimeoutMs = opts.config.detectTimeoutMs ?? 1500;
    this.firstDetectTimeoutMs = Math.max(
      this.detectTimeoutMs,
      opts.config.firstDetectTimeoutMs ?? 8000,
    );
    this.maxFailures = Math.max(1, opts.config.maxConsecutiveFailures ?? 3);
    const { min, max } = opts.config.inferenceHz;
    this.maxHz = Math.min(max, Math.max(min, opts.targetHz ?? max));
    this.minHz = Math.min(opts.minHz ?? 10, this.maxHz);
    this.hz = this.maxHz;
    this.lastWidth = opts.config.inferenceWidth;
    this.lastHeight = opts.config.inferenceHeight;
  }

  subscribe(listener: (frame: DetectionFrame<D>) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  start(): void {
    if (this.started || this.stopped) return;
    this.started = true;
    this.paused = this.visibility.isHidden();
    this.unsubs.push(
      this.provider.subscribe((f) => this.onFrame(f)),
      this.visibility.subscribe(() => this.onVisibility()),
    );
  }

  /** Idempotent. Releases the subscription, the backend (if owned) and listeners. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.clearRuns();
    for (const u of this.unsubs.splice(0)) u();
    this.listeners.clear();
    if (this.ownsBackend) this.backend.close();
  }

  /** The backend currently in use (changes after a restart). */
  getBackend(): TrackingBackend<D> {
    return this.backend;
  }

  getStats(): TrackingStats {
    const t = this.now();
    expireRateSamples(this.completions, t);
    expireRateSamples(this.arrivals, t);
    const sinceProgress = t - Math.max(this.lastCompletionAt, this.firstArrivalAt);
    const stalled = this.arrivals.length > 0 && sinceProgress > STALL_REPORT_MS;
    const r = this.reasons;
    const avg =
      this.statWindow.length > 0
        ? this.statWindow.reduce((a, b) => a + b, 0) / this.statWindow.length
        : 0;
    return {
      inferenceMs: this.lastInferenceMs,
      inferenceAvgMs: avg,
      frameAgeMs: this.lastAgeMs,
      trackingHz: this.completions.length,
      targetHz: this.hz,
      droppedFrames: this.dropped,
      inputHz: this.arrivals.length,
      framesReceived: this.framesReceived,
      sourceWidth: this.srcW,
      sourceHeight: this.srcH,
      dropReasons: { ...r },
      detectTimeouts: this.timeouts,
      backendRestarts: this.restarts,
      lastRestartReason: this.lastRestartReason,
      stalled,
      lastHandCount: this.lastHands,
      timestampsReplaced: this.replacedTs,
      delegateReport: this.backend.delegateReport ?? null,
      trackers: this.capacity(),
      completedFrames: this.completed,
      backend: this.backend.kind,
      delegate: this.backend.delegate,
      inferenceWidth: this.lastWidth,
      inferenceHeight: this.lastHeight,
      paused: this.paused,
    };
  }

  private onVisibility(): void {
    const hidden = this.visibility.isHidden();
    if (hidden === this.paused) return;
    this.paused = hidden;
    if (!hidden) {
      // Resume without a burst: schedule from the next frame.
      this.nextDue = -Infinity;
      this.lastArrival = -Infinity;
    }
  }

  private inferenceSize(srcW: number, srcH: number): { w: number; h: number } {
    const k = RESOLUTION_SCALES[this.scaleIdx] ?? 1;
    // The inference box follows the source orientation: an upright phone (720x1280) fits a
    // 360x640 box, not a sliver of the landscape 640x360 one (hands would be a third as big).
    const long = Math.max(this.cfg.inferenceWidth, this.cfg.inferenceHeight);
    const short = Math.min(this.cfg.inferenceWidth, this.cfg.inferenceHeight);
    const portrait = srcH > srcW;
    const boxW = portrait ? short : long;
    const boxH = portrait ? long : short;
    const fit = Math.min(1, (boxW * k) / srcW, (boxH * k) / srcH);
    return { w: Math.max(1, Math.round(srcW * fit)), h: Math.max(1, Math.round(srcH * fit)) };
  }

  private drop(reason: keyof DropReasons): void {
    this.dropped++;
    this.reasons[reason]++;
  }

  private capacity(): number {
    return Math.max(1, this.backend.capacity ?? 1);
  }

  /** Gives up on everything in progress; whatever it produces later is ignored. */
  private clearRuns(): void {
    for (const timer of this.runs.values()) clearTimeout(timer);
    this.runs.clear();
  }

  private onFrame(frame: VideoFrameSample): void {
    if (this.stopped) return;
    // Never trust the paused flag blindly: a missed visibilitychange must not stall tracking.
    if (this.paused !== this.visibility.isHidden()) this.onVisibility();
    if (this.paused) return;
    const now = this.now();
    this.framesReceived++;
    expireRateSamples(this.arrivals, now);
    this.arrivals.push(now);
    if (this.firstArrivalAt === -Infinity) this.firstArrivalAt = now;
    this.srcW = frame.sourceWidth;
    this.srcH = frame.sourceHeight;
    if (this.lastArrival > -Infinity) {
      const d = now - this.lastArrival;
      if (d > 0 && d < 250) this.srcInterval = 0.8 * this.srcInterval + 0.2 * d;
    }
    this.lastArrival = now;

    if (this.restarting) {
      this.reasons.restarting++;
      return;
    }
    if (this.runs.size >= this.capacity()) {
      this.drop('busy');
      return;
    }
    const period = 1000 / this.hz;
    if (now < this.nextDue - this.srcInterval * 0.5) return; // rate decimation, not a drop
    const chosen = chooseFrameTimestamp(frame.timestampMs, this.lastTs, now);
    if (!chosen) {
      this.drop('nonIncreasing');
      return;
    }
    if (chosen.replaced) this.replacedTs++;

    this.nextDue = now - this.nextDue > period ? now + period : this.nextDue + period;
    this.lastTs = chosen.ts;
    const runId = ++this.runCounter;
    const timeoutMs = this.completed === 0 ? this.firstDetectTimeoutMs : this.detectTimeoutMs;
    this.runs.set(
      runId,
      setTimeout(() => this.onTimeout(runId), timeoutMs),
    );
    const rawRoi = this.roiProvider?.() ?? null;
    const canCrop =
      rawRoi !== null &&
      !isFullRoi(rawRoi) &&
      (this.cropBitmap !== undefined || !this.customCreateBitmap);
    const roi = canCrop ? rawRoi : null;
    // Preserve the crop's real pixel aspect ratio so the pose model never sees a stretched body.
    const cropW = roi ? Math.max(1, Math.round(roi.w * frame.sourceWidth)) : frame.sourceWidth;
    const cropH = roi ? Math.max(1, Math.round(roi.h * frame.sourceHeight)) : frame.sourceHeight;
    const { w, h } = this.inferenceSize(cropW, cropH);
    // The image is borrowed: the bitmap snapshot must be requested synchronously.
    let bitmap: Promise<ImageBitmap>;
    try {
      bitmap = roi
        ? this.cropBitmap
          ? this.cropBitmap(frame.image, roi, w, h)
          : defaultCropBitmap(frame.image, roi, frame.sourceWidth, frame.sourceHeight, w, h)
        : this.createBitmap(frame.image, w, h);
    } catch (err) {
      bitmap = Promise.reject(err instanceof Error ? err : new Error(String(err)));
    }
    void this.process(runId, frame, chosen.ts, now, bitmap, w, h, roi);
  }

  /** The run did not settle in time: give up on it so the next frame can be processed. */
  private onTimeout(runId: number): void {
    // Anything the run produces later is ignored (and its bitmap closed).
    if (!this.runs.delete(runId) || this.stopped) return;
    this.timeouts++;
    this.drop('timeout');
    this.noteFailure(`detect timed out (${this.timeouts} total)`);
  }

  private noteFailure(reason: string): void {
    this.consecutiveFailures++;
    if (this.consecutiveFailures < this.maxFailures) return;
    this.consecutiveFailures = 0;
    void this.restartBackend(reason);
  }

  private async restartBackend(reason: string): Promise<void> {
    const recreate = this.recreateBackend;
    if (!recreate || this.restarting || this.stopped) return;
    this.restarting = true;
    this.restartAttempt++;
    this.restarts++;
    this.lastRestartReason = reason;
    try {
      const next = await recreate(this.restartAttempt, reason);
      if (this.stopped) {
        next.close();
        return;
      }
      const old = this.backend;
      this.backend = next;
      this.clearRuns();
      this.samples = 0;
      this.changed();
      if (this.ownsBackend) old.close();
    } catch (err) {
      this.lastRestartReason = `${reason}; restart failed: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      this.restarting = false;
    }
  }

  private async process(
    runId: number,
    frame: VideoFrameSample,
    ts: number,
    arrival: number,
    bitmapPromise: Promise<ImageBitmap>,
    w: number,
    h: number,
    roi: RoiRect | null,
  ): Promise<void> {
    const current = (): boolean => this.runs.has(runId) && !this.stopped;
    try {
      let image: ImageBitmap;
      try {
        image = await bitmapPromise;
      } catch {
        if (current()) {
          this.drop('error');
          this.noteFailure('bitmap creation failed');
        }
        return;
      }
      if (!current()) {
        image.close();
        return;
      }
      if (this.now() - arrival > this.cfg.maxFrameAgeMs) {
        image.close();
        this.drop('tooOld');
        return;
      }
      // A tracker needs increasing timestamps, and parallel snapshots can finish out of order.
      if (ts <= this.lastDetectTs) {
        image.close();
        this.drop('late');
        return;
      }
      this.lastDetectTs = ts;
      const t0 = this.now();
      let detections: D[];
      try {
        detections = await this.backend.detect({
          image,
          timestampMs: ts,
          sourceWidth: frame.sourceWidth,
          sourceHeight: frame.sourceHeight,
        });
      } catch {
        if (current()) {
          this.drop('error');
          this.noteFailure('detect failed');
        }
        return;
      }
      if (!current()) return; // timed out or stopped meanwhile: the result is stale
      const done = this.now();
      const inferenceMs = done - t0;
      this.consecutiveFailures = 0;
      this.restartAttempt = 0;
      if (ts <= this.lastDeliveredTs) {
        this.drop('late'); // a newer frame is already on screen: never step back
        return;
      }
      this.lastDeliveredTs = ts;
      this.lastCompletionAt = done;
      this.lastInferenceMs = inferenceMs;
      this.lastAgeMs = done - arrival;
      this.lastWidth = w;
      this.lastHeight = h;
      this.lastHands = detections.length;
      this.completed++;
      expireRateSamples(this.completions, done);
      this.completions.push(done);
      this.statWindow.push(inferenceMs);
      if (this.statWindow.length > AVG_WINDOW) this.statWindow.shift();
      this.adapt(inferenceMs);
      const mapped =
        roi && this.unmapRoi ? detections.map((d) => this.unmapRoi!(d, roi)) : detections;
      const out: DetectionFrame<D> = {
        frameId: frame.frameId,
        sourceId: frame.sourceId,
        timestampMs: ts,
        arrivedMs: done,
        inferenceMs,
        detections: mapped,
      };
      for (const l of [...this.listeners]) l(out);
    } finally {
      clearTimeout(this.runs.get(runId));
      this.runs.delete(runId);
    }
  }

  private adapt(inferenceMs: number): void {
    const delegate = this.backend.delegate;
    const capacity = this.capacity();
    if (delegate !== this.adaptedDelegate || capacity !== this.adaptedCapacity) {
      // The rate learned on one setup says nothing about the other: start again from the top.
      if (this.adaptedDelegate !== null) {
        this.hz = this.maxHz;
        this.scaleIdx = 0;
        this.samples = 0;
        this.changed();
      }
      this.adaptedDelegate = delegate;
      this.adaptedCapacity = capacity;
    }
    if (++this.samples <= WARMUP_SAMPLES) return; // model warm-up is not representative
    this.recent.push(inferenceMs / capacity); // trackers taking turns share the load
    if (this.recent.length > AVG_WINDOW) this.recent.shift();
    this.sinceChange++;
    const avgOver = (n: number): number => {
      const s = this.recent.slice(-n);
      return s.reduce((a, b) => a + b, 0) / s.length;
    };

    if (this.sinceChange >= DOWN_WINDOW) {
      const avg = avgOver(DOWN_WINDOW);
      if (avg > DOWN_UTILISATION * (1000 / this.hz)) {
        if (this.hz > this.minHz) {
          this.hz = Math.max(this.minHz, Math.min(this.hz - 1, Math.floor(1000 / (avg * 1.15))));
          this.changed();
        } else if (this.scaleIdx < RESOLUTION_SCALES.length - 1) {
          this.scaleIdx++;
          this.changed();
        }
        return;
      }
    }
    if (this.sinceChange >= UP_WINDOW) {
      const avg = avgOver(UP_WINDOW);
      if (this.scaleIdx > 0) {
        const ratio =
          (RESOLUTION_SCALES[this.scaleIdx - 1] ?? 1) / (RESOLUTION_SCALES[this.scaleIdx] ?? 1);
        if (avg * ratio * ratio < UP_UTILISATION * (1000 / this.hz)) {
          this.scaleIdx--;
          this.changed();
        }
      } else if (this.hz < this.maxHz) {
        const next = Math.min(this.maxHz, this.hz + HZ_UP_STEP);
        if (avg < UP_UTILISATION * (1000 / next)) {
          this.hz = next;
          this.changed();
        }
      }
    }
  }

  private changed(): void {
    this.sinceChange = 0;
    this.recent = [];
  }
}
