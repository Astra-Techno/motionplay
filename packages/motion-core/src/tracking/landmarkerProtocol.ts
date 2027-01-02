/** Typed message protocol between landmarkerClient (main) and landmarkerWorker. */
import type { HandDetection } from '../types';
import type { BodyDetection } from '../body/types';
import type {
  Delegate,
  HandLandmarkerConfig,
  PoseLandmarkerConfig,
  TrackingInitErrorCode,
} from './handLandmarker';

/** Which model a tracker runs. */
export type LandmarkerTask = 'hand' | 'body';

export type WorkerRequest =
  | {
      readonly type: 'init';
      readonly delegate: Delegate;
      readonly allowCpuFallback: boolean;
      readonly task: LandmarkerTask;
      readonly config: HandLandmarkerConfig | PoseLandmarkerConfig;
      readonly wasmBasePath?: string;
      readonly modelPath?: string;
      readonly torsoColor?: boolean;
    }
  | {
      readonly type: 'detect';
      readonly id: number;
      /** Transferred; the worker closes it after detect. */
      readonly image: ImageBitmap;
      readonly timestampMs: number;
      readonly sourceWidth: number;
      readonly sourceHeight: number;
    }
  | { readonly type: 'close' };

export type WorkerResponse =
  | { readonly type: 'ready'; readonly delegate: Delegate; readonly fallbackReason: string | null }
  | { readonly type: 'init_error'; readonly code: TrackingInitErrorCode; readonly message: string }
  | {
      readonly type: 'result';
      readonly id: number;
      readonly detections: HandDetection[] | BodyDetection[];
      /** How bright the picture was, 0..1; only now and then. */
      readonly light?: number;
    }
  | { readonly type: 'detect_error'; readonly id: number; readonly message: string };
