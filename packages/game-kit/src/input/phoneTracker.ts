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
  profileOptions,
  type BodyDetection,
  type DetectionPipeline,
  type HandDetection,
  type TrackingStats,
  type TrackingProfile,
  type Unsubscribe,
} from '@mp/motion-core';
import type { TrackDetections, TrackTask } from '../../../shared/src/index';
import { knownDelegate, rememberDelegate } from './delegateMemory';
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
  start(task: TrackTask, stream: MediaStream, profile?: TrackingProfile): Promise<void>;
  /** The camera was switched or restarted: track the new stream. */
  setStream(stream: MediaStream): void;
  getStats?(): TrackingStats | null;
  /** Idempotent. Releases the model; the camera stays (it belongs to the session). */
  stop(): void;
  subscribe(listener: (result: PhoneTrackResult) => void): Unsubscribe;
}

export type PhoneTrackerFactory = () => PhoneTracker;

/** Explicit allowlist. Exclude poses, frames and free-form backend error messages. */
export function phoneTrackerDiagnostics(s: TrackingStats) {
  const report = s.delegateReport;
  const measured = s.completedFrames > 0;
  return {
    backend: s.backend,
    delegate: s.delegate,
    delegateReason: report?.reason ?? null,
    benchmarking: report?.benchmarking ?? false,
    gpuMedianMs: report?.gpuMedianMs ?? null,
    cpuMedianMs: report?.cpuMedianMs ?? null,
    trackers: s.trackers,
    inputHz: s.inputHz,
    trackingHz: s.trackingHz,
    targetHz: s.targetHz,
    sourceWidth: s.sourceWidth,
    sourceHeight: s.sourceHeight,
    inferenceWidth: measured ? s.inferenceWidth : null,
    inferenceHeight: measured ? s.inferenceHeight : null,
    inferenceMs: measured ? s.inferenceMs : null,
    inferenceAvgMs: measured ? s.inferenceAvgMs : null,
    // Arrival at the phone scheduler through the latest completion. Excludes transport and TV.
    frameAgeMs: measured ? s.frameAgeMs : null,
    people: measured ? s.lastHandCount : null,
    completedFrames: s.completedFrames,
    droppedFrames: s.droppedFrames,
    busy: s.dropReasons.busy,
    tooOld: s.dropReasons.tooOld,
    late: s.dropReasons.late,
    error: s.dropReasons.error,
    timeout: s.dropReasons.timeout,
    nonIncreasing: s.dropReasons.nonIncreasing,
    restarting: s.dropReasons.restarting,
    backendRestarts: s.backendRestarts,
    stalled: s.stalled,
    paused: s.paused,
  };
}

/** Only test concurrent inference on larger CPUs. Always keep both body candidates. */
export function phoneBackendOptions(task: TrackTask, cores: number) {
  const adaptiveCpu = task === 'body' && cores >= 6;
  return { delegateMode: 'auto', parallelism: adaptiveCpu ? 2 : 1, adaptiveCpu } as const;
}

/** The browser tracker. */
export function createPhoneTracker(torsoColor = false): PhoneTracker {
  const listeners = new Set<(r: PhoneTrackResult) => void>();
  let provider: RemoteVideoFrameProvider | null = null;
  let pipeline: DetectionPipeline<BodyDetection> | DetectionPipeline<HandDetection> | null = null;
  let stopped = false;
  let model = '';

  function sourceSize(): { width: number; height: number } {
    const v = provider?.getPreviewElement();
    return { width: v?.videoWidth ?? 0, height: v?.videoHeight ?? 0 };
  }

  function emit(result: PhoneTrackResult): void {
    for (const l of [...listeners]) l(result);
  }

  return {
    async start(task, stream, profile = 'balanced'): Promise<void> {
      if (stopped || pipeline) throw new Error('This tracker was already started.');
      provider = new RemoteVideoFrameProvider(stream);
      model = `phone ${task}`;
      const backendOptions = {
        ...phoneBackendOptions(task, navigator.hardwareConcurrency),
        ...knownDelegate(model),
      };
      const { tracking: config, targetHz } = profileOptions(profile);
      const scheduler = { targetHz };
      if (task === 'body') {
        const p = createDetectionPipeline<BodyDetection>(provider, {
          config,
          task: 'body',
          scheduler,
          backendOptions: { ...backendOptions, torsoColor },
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
            detections: {
              task: 'body',
              detections: frame.detections.map((body) => {
                const a = body.appearance;
                if (!a) return body;
                const values = [...a.hueBins, ...a.chroma, a.neutralShare, a.neutralLuma];
                return { ...body, ap: values.map((v) => Math.round(v * 255)) };
              }),
            },
          });
        });
      } else {
        const p = createDetectionPipeline<HandDetection>(provider, {
          config,
          task: 'hand',
          scheduler,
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
    getStats: () => pipeline?.getStats().scheduler ?? null,
    stop(): void {
      if (stopped) return;
      stopped = true;
      rememberDelegate(model, pipeline?.getStats().scheduler);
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
