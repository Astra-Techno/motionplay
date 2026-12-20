/**
 * Local webcam FrameProvider. Wraps the shared video-element pipeline
 * (RemoteVideoFrameProvider + VideoElementFrameLoop) around a getUserMedia
 * stream, so status/error semantics are identical to the phone provider.
 * Video only: audio is never requested.
 */
import type {
  FrameProvider,
  FrameProviderStatus,
  Unsubscribe,
  VideoFrameSample,
} from '@mp/motion-core';
import { mapCameraError } from '../transport/camera';
import { RemoteVideoFrameProvider, type RemoteFrameProviderOptions } from './frameProvider';

export interface WebcamEnv {
  mediaDevices?: Pick<MediaDevices, 'getUserMedia' | 'enumerateDevices'> | undefined;
  isSecureContext?: boolean;
}

export interface WebcamFrameProviderOptions extends RemoteFrameProviderOptions {
  /** Specific camera to open; default is the user-facing camera. */
  deviceId?: string;
  compactCapture?: boolean;
  env?: WebcamEnv;
}

function resolveDevices(env: WebcamEnv | undefined): WebcamEnv['mediaDevices'] {
  if (env && 'mediaDevices' in env) return env.mediaDevices;
  return typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
}

function isSecure(env: WebcamEnv | undefined): boolean {
  return env?.isSecureContext ?? (typeof window === 'undefined' ? true : window.isSecureContext);
}

function errName(err: unknown): string {
  return typeof err === 'object' && err !== null && 'name' in err
    ? String((err as { name: unknown }).name)
    : '';
}

export interface WebcamInfo {
  readonly deviceId: string;
  /** Empty until camera permission has been granted. */
  readonly label: string;
}

/** Lists video inputs. Labels and ids are only populated after permission was granted once. */
export async function listWebcams(env?: WebcamEnv): Promise<WebcamInfo[]> {
  try {
    const all = (await resolveDevices(env)?.enumerateDevices()) ?? [];
    return all
      .filter((d) => d.kind === 'videoinput' && d.deviceId !== '')
      .map((d) => ({ deviceId: d.deviceId, label: d.label }));
  } catch {
    return [];
  }
}

/**
 * Frame rate asked of the webcam. 60 where the camera offers it: frames are ~8 ms fresher and
 * fast punches blur half as much. `ideal` never fails: a 30 fps camera simply gives 30. The
 * tracker still runs at its own rate (`tracking.inferenceHz`) and skips the frames in between.
 */
export const WEBCAM_IDEAL_FPS = 60;

export class WebcamFrameProvider implements FrameProvider {
  readonly kind = 'webcam' as const;
  private inner: RemoteVideoFrameProvider | null = null;
  private stream: MediaStream | null = null;
  private status: FrameProviderStatus = { state: 'idle' };
  private readonly frameListeners = new Set<(f: VideoFrameSample) => void>();
  private readonly statusListeners = new Set<(s: FrameProviderStatus) => void>();
  private innerUnsubs: Unsubscribe[] = [];
  private startPromise: Promise<void> | null = null;
  /** Bumped by stop() so an in-flight getUserMedia can discard its stream. */
  private epoch = 0;
  private frameId = 0;
  private _sourceId = '';

  constructor(private readonly options: WebcamFrameProviderOptions = {}) {}

  get sourceId(): string {
    return this._sourceId;
  }

  getStatus(): FrameProviderStatus {
    return this.status;
  }

  /** How frames currently reach the tracker (diagnostics). */
  get delivery(): 'track' | 'rvfc' | 'polling' | undefined {
    return this.inner?.delivery;
  }

  getPreviewElement(): HTMLVideoElement | null {
    return this.inner?.getPreviewElement() ?? null;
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
    if (this.startPromise) return this.startPromise;
    const p = this.doStart();
    this.startPromise = p;
    // A failed start leaves the provider restartable.
    p.catch(() => {
      if (this.startPromise === p && this.status.state === 'error' && !this.inner) {
        this.startPromise = null;
      }
    });
    return p;
  }

  /** Retry playback after the browser blocked autoplay (call from a click). */
  async resumePlayback(): Promise<void> {
    await this.inner?.resumePlayback();
  }

  stop(): void {
    this.epoch++;
    this.startPromise = null;
    for (const u of this.innerUnsubs.splice(0)) u();
    this.inner?.stop();
    this.inner = null;
    this.releaseStream();
    if (this.status.state !== 'idle') this.setStatus({ state: 'idle' });
  }

  private async doStart(): Promise<void> {
    const epoch = this.epoch;
    this.setStatus({ state: 'starting' });
    const secure = isSecure(this.options.env);
    const devices = resolveDevices(this.options.env);
    if (!secure) return this.failStart(mapCameraError(null, false));
    if (!devices?.getUserMedia) {
      return this.failStart({
        code: 'no_camera',
        message: 'This browser cannot access a camera.',
      });
    }
    let stream: MediaStream;
    try {
      try {
        stream = await devices.getUserMedia({ audio: false, video: this.constraints() });
      } catch (err) {
        if (errName(err) !== 'OverconstrainedError') throw err;
        stream = await devices.getUserMedia({ audio: false, video: true });
      }
    } catch (err) {
      if (epoch !== this.epoch) throw new Error('stopped', { cause: err });
      return this.failStart(mapCameraError(err, secure));
    }
    if (epoch !== this.epoch) {
      for (const t of stream.getTracks()) t.stop();
      throw new Error('stopped');
    }
    this.stream = stream;
    const deviceId = stream.getVideoTracks()[0]?.getSettings?.().deviceId;
    this._sourceId = `webcam:${deviceId || this.options.deviceId || 'default'}`;
    const sourceId = this._sourceId;

    const inner = new RemoteVideoFrameProvider(stream, {
      ...(this.options.createVideo ? { createVideo: this.options.createVideo } : {}),
      ...(this.options.now ? { now: this.options.now } : {}),
      sourceIdFor: () => sourceId,
      noVideoMessage: 'No video arrived from the webcam.',
    });
    this.inner = inner;
    this.innerUnsubs.push(
      inner.subscribe((f) => {
        const sample: VideoFrameSample = { ...f, frameId: ++this.frameId, sourceId };
        for (const l of [...this.frameListeners]) l(sample);
      }),
      inner.subscribeStatus((s) => {
        if (s.state === 'idle') return; // our own stop() reports idle
        this.setStatus(s);
      }),
    );
    // Failures (no video, autoplay blocked) stay in status so resumePlayback()/stop() can recover.
    await inner.start();
  }

  private constraints(): MediaTrackConstraints {
    const base: MediaTrackConstraints = {
      width: { ideal: this.options.compactCapture ? 640 : 1280 },
      height: { ideal: this.options.compactCapture ? 360 : 720 },
      frameRate: { ideal: WEBCAM_IDEAL_FPS },
    };
    return this.options.deviceId
      ? { ...base, deviceId: { exact: this.options.deviceId } }
      : { ...base, facingMode: { ideal: 'user' } };
  }

  private failStart(error: {
    code: 'permission_denied' | 'no_camera' | 'insecure_context' | 'unknown';
    message: string;
  }): never {
    this.setStatus({ state: 'error', error: { code: error.code, message: error.message } });
    throw new Error(error.message);
  }

  private releaseStream(): void {
    if (!this.stream) return;
    for (const t of this.stream.getTracks()) t.stop();
    this.stream = null;
  }

  private setStatus(status: FrameProviderStatus): void {
    const prev = this.status;
    if (prev.state === status.state && prev.error?.message === status.error?.message) return;
    this.status = status;
    for (const l of [...this.statusListeners]) l(status);
  }
}
