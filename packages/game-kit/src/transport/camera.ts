/**
 * Phone camera capture. Video only: audio is never requested.
 */

export type CameraErrorCode = 'permission_denied' | 'no_camera' | 'insecure_context' | 'unknown';

export class CameraError extends Error {
  constructor(
    readonly code: CameraErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'CameraError';
  }
}

export interface WakeLockSentinelLike {
  release(): Promise<void>;
}
export interface CameraEnv {
  mediaDevices?: Pick<MediaDevices, 'getUserMedia' | 'enumerateDevices'> | undefined;
  wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } | undefined;
  document?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>;
  isSecureContext?: boolean;
}

/** The surface sessions use (implemented by CameraCapture and by test fakes). */
export interface CameraController {
  start(): Promise<MediaStream>;
  /**
   * Stops the old track BEFORE starting the next camera. When the next one does not open, the old
   * camera comes back on a new track. Null if there is only one camera, or it was stopped meanwhile.
   */
  switchCamera(): Promise<MediaStream | null>;
  canSwitch(): Promise<boolean>;
  getStream(): MediaStream | null;
  stop(): void;
}

export const PREFERRED_VIDEO: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' },
  // Match the tracker's largest input. Avoid capturing four times the pixels
  // only to downsample them on a phone also running the pose model.
  width: { ideal: 640 },
  height: { ideal: 360 },
  frameRate: { ideal: 30 },
};

function errName(err: unknown): string {
  return typeof err === 'object' && err !== null && 'name' in err
    ? String((err as { name: unknown }).name)
    : '';
}

export function mapCameraError(err: unknown, secure: boolean): CameraError {
  if (err instanceof CameraError) return err;
  if (!secure) {
    return new CameraError(
      'insecure_context',
      'The camera needs a secure (HTTPS) page. Open the link over HTTPS.',
    );
  }
  switch (errName(err)) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return new CameraError('permission_denied', 'Camera permission was denied.');
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return new CameraError('no_camera', 'No camera was found on this device.');
    case 'NotReadableError':
    case 'TrackStartError':
      return new CameraError('unknown', 'The camera is in use by another app.');
    default:
      return new CameraError('unknown', 'The camera could not be started.');
  }
}

export type WakeLockEnv = Pick<CameraEnv, 'wakeLock' | 'document'>;

/** What a session needs to keep the phone screen on. */
export interface WakeLockController {
  /** Idempotent. Keeps asking (again on every return to the foreground) until release(). */
  acquire(): void;
  /** Idempotent. */
  release(): void;
}

/**
 * Screen Wake Lock (optional API; failures are silent). The browser drops the
 * lock whenever the page is hidden, so it is requested again each time the
 * page becomes visible while the lock is wanted.
 */
export class ScreenWakeLock implements WakeLockController {
  private lock: WakeLockSentinelLike | null = null;
  private wanted = false;
  private requesting = false;

  constructor(private readonly env: WakeLockEnv = {}) {}

  private get api(): CameraEnv['wakeLock'] {
    return 'wakeLock' in this.env
      ? this.env.wakeLock
      : typeof navigator === 'undefined'
        ? undefined
        : (navigator as Navigator & { wakeLock?: CameraEnv['wakeLock'] }).wakeLock;
  }

  private get doc(): CameraEnv['document'] {
    return this.env.document ?? (typeof document === 'undefined' ? undefined : document);
  }

  private readonly onVisibility = (): void => {
    if (this.wanted && this.doc?.visibilityState === 'visible') void this.request();
  };

  acquire(): void {
    if (!this.api) return;
    if (!this.wanted) {
      this.wanted = true;
      this.doc?.addEventListener('visibilitychange', this.onVisibility);
    }
    void this.request();
  }

  release(): void {
    if (this.wanted) this.doc?.removeEventListener('visibilitychange', this.onVisibility);
    this.wanted = false;
    const lock = this.lock;
    this.lock = null;
    if (lock) void lock.release().catch(() => undefined);
  }

  private async request(): Promise<void> {
    const api = this.api;
    if (!api || this.lock || this.requesting) return;
    this.requesting = true;
    try {
      const lock = await api.request('screen');
      if (!this.wanted) {
        void lock.release().catch(() => undefined);
        return;
      }
      this.lock = lock;
      (lock as unknown as EventTarget).addEventListener?.('release', () => {
        if (this.lock === lock) this.lock = null;
      });
    } catch {
      /* denied, hidden page or unsupported: purely optional */
    } finally {
      this.requesting = false;
    }
  }
}

export class CameraCapture implements CameraController {
  private stream: MediaStream | null = null;
  private readonly wakeLock: ScreenWakeLock;
  /**
   * Bumped by every start, switch and stop. A camera that the browser hands over after that
   * belongs to nobody any more and goes off at once.
   */
  private epoch = 0;

  constructor(private readonly env: CameraEnv = {}) {
    this.wakeLock = new ScreenWakeLock(env);
  }

  private get secure(): boolean {
    return (
      this.env.isSecureContext ?? (typeof window === 'undefined' ? true : window.isSecureContext)
    );
  }
  private get devices(): CameraEnv['mediaDevices'] {
    return 'mediaDevices' in this.env
      ? this.env.mediaDevices
      : typeof navigator === 'undefined'
        ? undefined
        : navigator.mediaDevices;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  async start(): Promise<MediaStream> {
    const epoch = ++this.epoch;
    this.releaseStream();
    if (!this.secure) throw mapCameraError(null, false);
    const devices = this.devices;
    if (!devices?.getUserMedia) {
      throw new CameraError('no_camera', 'This browser cannot access a camera.');
    }
    let stream: MediaStream;
    try {
      try {
        stream = await devices.getUserMedia({ audio: false, video: PREFERRED_VIDEO });
      } catch (err) {
        if (errName(err) !== 'OverconstrainedError') throw err;
        if (epoch !== this.epoch) throw new CameraError('unknown', 'Camera was stopped.');
        stream = await devices.getUserMedia({ audio: false, video: true });
      }
    } catch (err) {
      throw mapCameraError(err, this.secure);
    }
    if (!this.take(stream, epoch)) throw new CameraError('unknown', 'Camera was stopped.');
    this.wakeLock.acquire();
    return stream;
  }

  async canSwitch(): Promise<boolean> {
    return (await this.videoInputs()).length > 1;
  }

  async switchCamera(): Promise<MediaStream | null> {
    const before = this.epoch;
    const inputs = await this.videoInputs();
    if (before !== this.epoch || inputs.length < 2 || !this.stream) return null;
    const currentId = this.stream.getVideoTracks()[0]?.getSettings().deviceId;
    const idx = inputs.findIndex((d) => d.deviceId === currentId);
    const next = inputs[(idx + 1) % inputs.length];
    if (!next) return null;
    const epoch = ++this.epoch;
    // Release the old camera first: many phones cannot open two cameras at once.
    this.releaseStream();
    const devices = this.devices;
    if (!devices) throw mapCameraError(null, this.secure);
    const attempt = (deviceId: string): Promise<MediaStream> =>
      devices.getUserMedia({
        audio: false,
        video: { ...PREFERRED_VIDEO, facingMode: undefined, deviceId: { exact: deviceId } },
      });
    try {
      return this.take(await attempt(next.deviceId), epoch) ? this.stream : null;
    } catch (err) {
      if (epoch !== this.epoch) return null;
      try {
        // The old camera again, on a new track.
        if (currentId) return this.take(await attempt(currentId), epoch) ? this.stream : null;
      } catch {
        /* report the original error */
      }
      if (epoch !== this.epoch) return null;
      throw mapCameraError(err, this.secure);
    }
  }

  /** Keeps a camera that just opened, unless it was stopped or replaced meanwhile. */
  private take(stream: MediaStream, epoch: number): boolean {
    if (epoch !== this.epoch) {
      for (const t of stream.getTracks()) t.stop();
      return false;
    }
    this.stream = stream;
    return true;
  }

  stop(): void {
    this.epoch++;
    this.releaseStream();
    this.wakeLock.release();
  }

  private releaseStream(): void {
    if (!this.stream) return;
    for (const t of this.stream.getTracks()) t.stop();
    this.stream = null;
  }

  private async videoInputs(): Promise<MediaDeviceInfo[]> {
    try {
      const all = (await this.devices?.enumerateDevices()) ?? [];
      return all.filter((d) => d.kind === 'videoinput' && d.deviceId !== '');
    } catch {
      return [];
    }
  }
}
