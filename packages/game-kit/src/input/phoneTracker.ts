/**
 * Runs the tracking model on the phone itself, on the phone's own camera stream, so the
 * phone can send landmark numbers instead of video. Video never leaves the phone here.
 *
 * Thin glue over the same motion-core pipeline the computer uses (MediaPipe in a worker,
 * GPU when the phone has a usable one). The phone session decides when to start, stop
 * and fall back to video; this module only tracks.
 */
import {
  createDetectionPipeline,
  defaultMotionConfig,
  type BodyDetection,
  type DetectionPipeline,
  type HandDetection,
  type Unsubscribe,
} from '@mp/motion-core';
import type { TrackDetections, TrackTask } from '../../../shared/src/index';
import { RemoteVideoFrameProvider } from './frameProvider';

/** One tracking result, ready to encode. Times are the phone's performance.now. */
export interface PhoneTrackResult {
  readonly timestampMs: number;
  readonly inferenceMs: number;
  readonly width: number;
  readonly height: number;
  readonly detections: TrackDetections;
}

export interface PhoneTracker {
  /** Loads the model and starts tracking `stream`. Rejects if the model cannot run here. */
  start(task: TrackTask, stream: MediaStream): Promise<void>;
  /** The camera was switched or restarted: track the new stream. */
  setStream(stream: MediaStream): void;
  /** Idempotent. Releases the model; the camera stays (it belongs to the session). */
  stop(): void;
  subscribe(listener: (result: PhoneTrackResult) => void): Unsubscribe;
}

export type PhoneTrackerFactory = () => PhoneTracker;

/** The browser tracker. One model run at a time: a phone has few cores to spare. */
export function createPhoneTracker(): PhoneTracker {
  const listeners = new Set<(r: PhoneTrackResult) => void>();
  let provider: RemoteVideoFrameProvider | null = null;
  let pipeline: DetectionPipeline<BodyDetection> | DetectionPipeline<HandDetection> | null = null;
  let stopped = false;

  function sourceSize(): { width: number; height: number } {
    const v = provider?.getPreviewElement();
    return { width: v?.videoWidth ?? 0, height: v?.videoHeight ?? 0 };
  }

  function emit(result: PhoneTrackResult): void {
    for (const l of [...listeners]) l(result);
  }

  return {
    async start(task, stream): Promise<void> {
      if (stopped || pipeline) throw new Error('This tracker was already started.');
      provider = new RemoteVideoFrameProvider(stream);
      const backendOptions = { delegateMode: 'auto', parallelism: 1 } as const;
      const config = defaultMotionConfig.tracking;
      if (task === 'body') {
        const p = createDetectionPipeline<BodyDetection>(provider, {
          config,
          task: 'body',
          backendOptions,
        });
        pipeline = p;
        p.subscribe((frame) => {
          const first = frame.detections[0];
          const size = first
            ? { width: first.sourceWidth, height: first.sourceHeight }
            : sourceSize();
          emit({
            timestampMs: frame.timestampMs,
            inferenceMs: frame.inferenceMs,
            ...size,
            detections: { task: 'body', detections: frame.detections },
          });
        });
      } else {
        const p = createDetectionPipeline<HandDetection>(provider, {
          config,
          task: 'hand',
          backendOptions,
        });
        pipeline = p;
        p.subscribe((frame) => {
          const first = frame.detections[0];
          const size = first
            ? { width: first.sourceWidth, height: first.sourceHeight }
            : sourceSize();
          emit({
            timestampMs: frame.timestampMs,
            inferenceMs: frame.inferenceMs,
            ...size,
            detections: { task: 'hand', detections: frame.detections },
          });
        });
      }
      await provider.start();
      if (stopped) return;
      await pipeline.start();
    },
    setStream(stream): void {
      provider?.setStream(stream);
    },
    stop(): void {
      if (stopped) return;
      stopped = true;
      pipeline?.stop();
      pipeline = null;
      provider?.stop();
      provider = null;
      listeners.clear();
    },
    subscribe(listener): Unsubscribe {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
