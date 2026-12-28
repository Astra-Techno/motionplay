/**
 * The visitor's camera on a page: the games' own tracker, started only by a press. The picture is
 * read on this device and thrown away; nothing is recorded or sent.
 */
import {
  createBodyTracking,
  type BodyEvent,
  type BodyState,
  type BodyTracking,
} from '@mp/motion-core';
import { WebcamFrameProvider } from '@mp/game-kit/internal/input/webcamFrameProvider';

export type CameraTrouble = 'denied' | 'none' | 'failed';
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

/** Whether it is worth asking: a page without https or without a camera interface has none. */
export const cameraPossible = (): boolean =>
  typeof navigator !== 'undefined' &&
  window.isSecureContext &&
  typeof navigator.mediaDevices?.getUserMedia === 'function';

const files = (name: string) =>
  new URL(`${import.meta.env.BASE_URL}tracking/${name}`, document.baseURI).href;

export async function watchBody(): Promise<BodyWatch> {
  if (!cameraPossible()) throw new CameraError('none');
  const provider = new WebcamFrameProvider({ compactCapture: true });
  let tracking: BodyTracking | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    clearInterval(timer);
    tracking?.stop();
    provider.stop();
  };
  try {
    await provider.start();
  } catch (cause) {
    const { error } = provider.getStatus();
    stop();
    throw new CameraError(
      error?.code === 'permission_denied'
        ? 'denied'
        : error?.code === 'no_camera'
          ? 'none'
          : 'failed',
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
    const t = tracking;
    timer = setInterval(() => t.tick(performance.now()), 100);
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
