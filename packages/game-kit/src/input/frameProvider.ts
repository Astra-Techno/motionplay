/**
 * Frame provider for the remote phone stream, plus the reusable video-element
 * frame loop shared with the webcam provider.
 */
import type {
  FrameImageSource,
  FrameProvider,
  FrameProviderStatus,
  Unsubscribe,
  VideoFrameSample,
} from '@mp/motion-core';
import { TrackFrameLoop, type DirectFrame } from './trackFrameLoop';

// ---------------------------------------------------------------------------
// VideoElementFrameLoop
// ---------------------------------------------------------------------------

export interface FrameTick {
  /** performance.now timeline; non-decreasing across ticks. */
  readonly timestampMs: number;
  readonly width: number;
  readonly height: number;
}

type VideoWithRvfc = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    cb: (now: number, meta: { expectedDisplayTime?: number }) => void,
  ) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export interface FrameLoopOptions {
  now?: () => number;
  /**
   * If requestVideoFrameCallback goes quiet for this long while the video is playing, fall back
   * to polling currentTime on rAF (WebRTC video that is detached/occluded can stop rvfc). 0 disables.
   */
  rvfcWatchdogMs?: number;
}

export const RVFC_WATCHDOG_MS = 1500;

/**
 * Calls `onFrame` once per new decoded frame of `video`, using
 * requestVideoFrameCallback when available, else rAF comparing currentTime.
 *
 * The timestamp is the ARRIVAL time (performance.now at the callback), made
 * strictly increasing. `expectedDisplayTime` is deliberately not used: for WebRTC
 * video it can repeat, go backwards or sit far in the future, which silently
 * stalled tracking (every later frame looked "not newer" to the scheduler).
 */
export class VideoElementFrameLoop {
  private running = false;
  private handle: number | null = null;
  private usingRvfc = false;
  private lastTime = -1;
  private lastTs = -Infinity;
  private lastEmitAt = 0;
  private watchdog: ReturnType<typeof setInterval> | null = null;
  private watchdogTime = -1;
  private rvfcDisabled = false;
  private readonly now: () => number;
  private readonly watchdogMs: number;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly onFrame: (tick: FrameTick) => void,
    options: FrameLoopOptions = {},
  ) {
    this.now = options.now ?? (() => performance.now());
    this.watchdogMs = options.rvfcWatchdogMs ?? RVFC_WATCHDOG_MS;
  }

  /** True once rvfc was abandoned for rAF polling (diagnostics). */
  get fellBackToPolling(): boolean {
    return this.rvfcDisabled;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = -1;
    this.lastEmitAt = this.now();
    this.watchdogTime = this.picture();
    this.schedule();
    if (this.watchdogMs > 0) {
      this.watchdog = setInterval(() => this.checkWatchdog(), Math.max(100, this.watchdogMs / 3));
    }
  }

  stop(): void {
    this.running = false;
    if (this.watchdog !== null) clearInterval(this.watchdog);
    this.watchdog = null;
    this.cancelHandle();
  }

  private cancelHandle(): void {
    if (this.handle === null) return;
    const v = this.video as VideoWithRvfc;
    if (this.usingRvfc) v.cancelVideoFrameCallback?.(this.handle);
    else cancelAnimationFrame(this.handle);
    this.handle = null;
  }

  private checkWatchdog(): void {
    if (!this.running || this.rvfcDisabled || !this.usingRvfc) return;
    const v = this.video;
    const t = this.picture();
    const advancing = t !== this.watchdogTime;
    this.watchdogTime = t;
    if (this.now() - this.lastEmitAt < this.watchdogMs) return;
    // rvfc is quiet although the video is playing and its clock moves: poll instead.
    if (!v.paused && v.readyState >= 2 && advancing) {
      this.rvfcDisabled = true;
      this.cancelHandle();
      this.schedule();
    }
  }

  /**
   * Changes with every new picture. The clock of a live video can run on while no picture comes (the
   * phone's camera stopped), which would pass a frozen picture off as a live one, so the count of
   * decoded pictures is asked first.
   */
  private picture(): number {
    const count = this.video.getVideoPlaybackQuality?.().totalVideoFrames ?? 0;
    return count > 0 ? count : this.video.currentTime;
  }

  private emit(): void {
    const t = this.now();
    const ts = t > this.lastTs ? t : this.lastTs + 0.001;
    this.lastTs = ts;
    this.lastEmitAt = t;
    const width = this.video.videoWidth;
    const height = this.video.videoHeight;
    if (width > 0 && height > 0) this.onFrame({ timestampMs: ts, width, height });
  }

  private schedule(): void {
    if (!this.running) return;
    const v = this.video as VideoWithRvfc;
    if (!this.rvfcDisabled && typeof v.requestVideoFrameCallback === 'function') {
      this.usingRvfc = true;
      this.handle = v.requestVideoFrameCallback(() => {
        this.handle = null;
        if (!this.running) return;
        this.emit();
        this.schedule();
      });
    } else {
      this.usingRvfc = false;
      this.handle = requestAnimationFrame(() => {
        this.handle = null;
        if (!this.running) return;
        const picture = this.picture();
        if (this.video.readyState >= 2 && picture !== this.lastTime) {
          this.lastTime = picture;
          this.emit();
        }
        this.schedule();
      });
    }
  }
}

// ---------------------------------------------------------------------------
// RemoteVideoFrameProvider
// ---------------------------------------------------------------------------

export const STALL_MS = 1000;
/** The video element feeds the tracker again after this long without a directly read frame. */
export const DIRECT_QUIET_MS = 500;
const START_TIMEOUT_MS = 10_000;

/** Source identity of the paired phone camera (see `FrameProvider.sourceId`). */
export const PHONE_SOURCE_ID = 'webrtc:phone';

export const AUTOPLAY_BLOCKED_MESSAGE = 'Click to start video';

export interface RemoteFrameProviderOptions {
  createVideo?: () => HTMLVideoElement;
  now?: () => number;
  /** Overrides the sourceId (default: the stable `webrtc:phone`). */
  sourceIdFor?: (deviceId: string | undefined) => string;
  /** Error message when no frame arrives within the start timeout. */
  noVideoMessage?: string;
}

export class RemoteVideoFrameProvider implements FrameProvider {
  readonly kind = 'webrtc' as const;
  private video: HTMLVideoElement | null = null;
  private loop: VideoElementFrameLoop | null = null;
  private status: FrameProviderStatus = { state: 'idle' };
  private readonly frameListeners = new Set<(f: VideoFrameSample) => void>();
  private readonly statusListeners = new Set<(s: FrameProviderStatus) => void>();
  private frameId = 0;
  private lastFrameAt = 0;
  private stallTimer: ReturnType<typeof setInterval> | null = null;
  private startTimer: ReturnType<typeof setTimeout> | null = null;
  private firstFrame: { resolve: () => void; reject: (e: Error) => void } | null = null;
  private cleanup: (() => void)[] = [];
  private readonly now: () => number;
  private _sourceId = PHONE_SOURCE_ID;
  private offTrack: (() => void) | null = null;
  private direct: TrackFrameLoop | null = null;
  private lastDirectAt = -Infinity;
  private lastSampleTs = -Infinity;

  constructor(
    private stream: MediaStream | null,
    private readonly options: RemoteFrameProviderOptions = {},
  ) {
    this.now = options.now ?? (() => performance.now());
  }

  get sourceId(): string {
    return this._sourceId;
  }

  getStatus(): FrameProviderStatus {
    return this.status;
  }

  getPreviewElement(): HTMLVideoElement | null {
    return this.video;
  }

  /** How frames currently reach the tracker (diagnostics). */
  get delivery(): 'track' | 'rvfc' | 'polling' {
    if (this.now() - this.lastDirectAt < DIRECT_QUIET_MS) return 'track';
    return this.pollingFallback ? 'polling' : 'rvfc';
  }

  /** True once frame delivery fell back from requestVideoFrameCallback to polling. */
  get pollingFallback(): boolean {
    return this.loop?.fellBackToPolling ?? false;
  }

  subscribe(listener: (frame: VideoFrameSample) => void): Unsubscribe {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  subscribeStatus(listener: (status: FrameProviderStatus) => void): Unsubscribe {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  start(): Promise<void> {
    if (this.video) return Promise.resolve();
    const video = this.options.createVideo
      ? this.options.createVideo()
      : document.createElement('video');
    this.video = video;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.srcObject = this.stream;
    this.setStatus({ state: 'starting' });

    // Stable across sessions: the deviceId of a remote WebRTC track is a per-connection random id,
    // so it cannot identify "the same phone" and would orphan every saved calibration.
    this._sourceId = this.options.sourceIdFor
      ? this.options.sourceIdFor(this.stream?.getVideoTracks()[0]?.getSettings?.().deviceId)
      : PHONE_SOURCE_ID;
    this.watchTrack();

    // Browsers pause a media element when it is removed from the document (a page that showed
    // the preview unmounting). The consumers still need frames, so start it again.
    const onPause = (): void => {
      if (this.video === video && this.stream) void this.play();
    };
    video.addEventListener?.('pause', onPause);
    this.cleanup.push(() => video.removeEventListener?.('pause', onPause));

    this.loop = new VideoElementFrameLoop(video, (tick) => this.onTick(tick), { now: this.now });
    this.loop.start();
    this.stallTimer = setInterval(() => {
      if (this.status.state === 'live' && this.now() - this.lastFrameAt > STALL_MS) {
        this.setStatus({ state: 'stalled' });
      }
      // A paused element (removed from the page, power saving) delivers no frames: keep it playing.
      const v = this.video;
      if (v && this.stream && v.paused && !v.ended && this.now() - this.lastFrameAt > STALL_MS) {
        void this.play();
      }
    }, 250);

    const ready = new Promise<void>((resolve, reject) => {
      this.firstFrame = { resolve, reject };
    });
    this.armStartTimer();
    void this.play();
    return ready;
  }

  /**
   * Swaps the remote stream on the SAME provider (and video element) after the
   * phone reconnected, so everything subscribed keeps receiving frames. Null
   * while the phone is away: frames stop and the status becomes 'stalled'.
   */
  setStream(stream: MediaStream | null): void {
    if (stream === this.stream) return;
    this.stream = stream;
    const video = this.video;
    if (!video) return; // not started (or stopped): start() picks the stream up
    this.watchTrack();
    this.clearStartTimer();
    video.srcObject = stream;
    if (!stream) {
      if (this.status.state === 'live' || this.status.state === 'starting') {
        this.setStatus({ state: 'stalled' });
      }
      return;
    }
    if (this.status.state !== 'live') this.setStatus({ state: 'starting' });
    this.lastFrameAt = this.now();
    this.armStartTimer();
    void this.play();
  }

  private watchTrack(): void {
    this.offTrack?.();
    this.offTrack = null;
    this.direct?.stop();
    this.direct = null;
    const track = this.stream?.getVideoTracks()[0];
    if (!track) return;
    const direct = new TrackFrameLoop(track, (f) => this.onDirectFrame(f));
    if (direct.start()) this.direct = direct;
    const onEnded = (): void => {
      // A picture that was still on its way would count as a camera that is back.
      this.direct?.stop();
      if (this.status.state !== 'error') this.setStatus({ state: 'ended' });
    };
    track.addEventListener('ended', onEnded);
    this.offTrack = () => track.removeEventListener('ended', onEnded);
  }

  private armStartTimer(): void {
    this.clearStartTimer();
    this.startTimer = setTimeout(() => {
      this.fail(
        'connection_failed',
        this.options.noVideoMessage ?? 'No video arrived from the phone.',
      );
    }, START_TIMEOUT_MS);
  }

  /** Retry playback after the browser blocked autoplay (call from a click). */
  async resumePlayback(): Promise<void> {
    if (!this.video) return;
    if (this.status.state === 'error') this.setStatus({ state: 'starting' });
    await this.play();
  }

  stop(): void {
    this.loop?.stop();
    this.loop = null;
    if (this.stallTimer !== null) clearInterval(this.stallTimer);
    this.stallTimer = null;
    this.clearStartTimer();
    for (const c of this.cleanup.splice(0)) c();
    this.offTrack?.();
    this.offTrack = null;
    this.direct?.stop();
    this.direct = null;
    const pending = this.firstFrame;
    this.firstFrame = null;
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video.remove();
      this.video = null;
    }
    pending?.reject(new Error('stopped'));
    if (this.status.state !== 'idle') this.setStatus({ state: 'idle' });
  }

  private async play(): Promise<void> {
    const video = this.video;
    if (!video) return;
    try {
      await video.play();
    } catch (err) {
      if (this.video !== video) return;
      const name = (err as { name?: string } | null)?.name;
      if (name === 'NotAllowedError') this.fail('unknown', AUTOPLAY_BLOCKED_MESSAGE);
      else if (name !== 'AbortError') this.fail('unknown', 'Video could not be played.');
    }
  }

  private onTick(tick: FrameTick): void {
    const video = this.video;
    if (!video || this.now() - this.lastDirectAt < DIRECT_QUIET_MS) return;
    this.deliver(video, tick.timestampMs, tick.width, tick.height);
  }

  private onDirectFrame(frame: DirectFrame): void {
    const video = this.video;
    if (!video || frame.width <= 0 || frame.height <= 0) return;
    // The element knows the upright size; if the raw frame is turned against it, let it deliver.
    const known = video.videoWidth > 0 && video.videoHeight > 0;
    if (known && video.videoWidth > video.videoHeight !== frame.width > frame.height) return;
    this.lastDirectAt = this.now();
    this.deliver(frame.image, this.lastDirectAt, frame.width, frame.height);
  }

  private deliver(image: FrameImageSource, at: number, width: number, height: number): void {
    // A last picture that was on its way, or the one that stands still: the camera is gone.
    if (this.status.state === 'ended') return;
    const timestampMs = at > this.lastSampleTs ? at : this.lastSampleTs + 0.001;
    this.lastSampleTs = timestampMs;
    this.lastFrameAt = this.now();
    this.clearStartTimer();
    if (this.status.state !== 'live') this.setStatus({ state: 'live' });
    const pending = this.firstFrame;
    this.firstFrame = null;
    pending?.resolve();
    const sample: VideoFrameSample = {
      frameId: ++this.frameId,
      timestampMs,
      sourceWidth: width,
      sourceHeight: height,
      sourceId: this._sourceId,
      image,
    };
    for (const l of [...this.frameListeners]) l(sample);
  }

  private fail(code: 'unknown' | 'connection_failed', message: string, reject = true): void {
    this.clearStartTimer();
    this.setStatus({ state: 'error', error: { code, message } });
    if (reject) {
      const pending = this.firstFrame;
      this.firstFrame = null;
      pending?.reject(new Error(message));
    }
  }

  private clearStartTimer(): void {
    if (this.startTimer !== null) clearTimeout(this.startTimer);
    this.startTimer = null;
  }

  private setStatus(status: FrameProviderStatus): void {
    this.status = status;
    for (const l of [...this.statusListeners]) l(status);
  }
}
