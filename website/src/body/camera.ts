/**
 * The visitor's camera on a page: the games' own tracker, started only by a press. The picture is
 * read on this device and thrown away; nothing is recorded or sent. Loaded only after the press.
 */
import {
  createBodyTracking,
  type BodyEvent,
  type BodyState,
  type BodyTracking,
} from '@mp/motion-core';
import { WebcamFrameProvider } from '@mp/game-kit/internal/input/webcamFrameProvider';

/**
 * `denied`: not allowed. `none`: no camera. `closed`: this browser gives pages no camera, as those
 * inside chat apps do. `failed`: anything else, for example another program is using it.
 */
export type CameraTrouble = 'denied' | 'none' | 'closed' | 'failed';
export class CameraError extends Error {
  constructor(
    readonly trouble: CameraTrouble,
    options?: ErrorOptions,
  ) {
    super('camera: ' + trouble, options);
    this.name = 'CameraError';
  }
}

export interface BodyWatch {
  readonly state: BodyState;
  /** Body readings a second; 0 until they come. */
  readonly rate: number;
  onMove(listener: (move: BodyEvent) => void): void;
  /** The camera picture, to show the visitor what is seen. */
  readonly video: HTMLVideoElement | null;
  stop(): void;
}

const files = (name: string) =>
  new URL(`${import.meta.env.BASE_URL}tracking/${name}`, document.baseURI).href;

/**
 * `signal` ends it at any moment, also while the camera or the model is still on its way.
 * `lost`: the camera went away by itself (unplugged, or the permission was taken back).
 */
export async function watchBody(signal: AbortSignal, lost: () => void): Promise<BodyWatch> {
  // A page without https has no camera either.
  if (!window.isSecureContext || typeof navigator.mediaDevices?.getUserMedia !== 'function')
    throw new CameraError('closed');
  const provider = new WebcamFrameProvider({ compactCapture: true });
  let tracking: BodyTracking | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  // The light beside the camera goes out at once, and the worker with the model ends.
  const stop = () => {
    signal.removeEventListener('abort', stop);
    clearInterval(timer);
    tracking?.stop();
    provider.stop();
  };
  signal.addEventListener('abort', stop);
  try {
    signal.throwIfAborted();
    await provider.start();
  } catch (cause) {
    const code = provider.getStatus().error?.code;
    stop();
    throw new CameraError(
      code === 'permission_denied' ? 'denied' : code === 'no_camera' ? 'none' : 'failed',
      { cause },
    );
  }
  try {
    tracking = createBodyTracking(provider, {
      // As in the dance and learning games: turning round or coming nearer is not leaving.
      motion: { mirror: true, dancing: true },
      backendOptions: {
        delegateMode: 'auto',
        parallelism: 1,
        wasmBasePath: files('wasm'),
        modelPath: files('models/pose_landmarker_lite.task'),
      },
    });
    const listeners: ((move: BodyEvent) => void)[] = [];
    tracking.subscribe((frame) => frame.events.forEach((e) => listeners.forEach((l) => l(e))));
    await tracking.start();
    signal.throwIfAborted();
    const t = tracking;
    timer = setInterval(() => t.tick(performance.now()), 100);
    provider.subscribeStatus(({ state }) => (state === 'ended' || state === 'error') && lost());
    if (provider.getStatus().state === 'ended') throw new Error('the camera went away');
    return {
      get state() {
        return t.getState();
      },
      get rate() {
        return t.getStats().scheduler?.trackingHz ?? 0;
      },
      onMove: (l) => void listeners.push(l),
      video: provider.getPreviewElement(),
      stop,
    };
  } catch (cause) {
    stop();
    throw new CameraError('failed', { cause });
  }
}
