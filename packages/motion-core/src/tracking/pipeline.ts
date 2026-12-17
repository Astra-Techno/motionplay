/** FrameProvider -> FrameScheduler -> TrackingBackend, for any model, with backend restarts. */
import type { FrameProvider, Unsubscribe } from '../types';
import type { TrackingConfig } from '../config';
import {
  FrameScheduler,
  type DetectionFrame,
  type FrameSchedulerOptions,
  type TrackingStats,
} from './frameScheduler';
import {
  createTrackingBackend,
  type CreateBackendOptions,
  type TrackingBackend,
} from './landmarkerClient';
import type { LandmarkerTask } from './landmarkerProtocol';

export interface PipelineOptions<D> {
  /** Ready (initialised) backend to use; otherwise one is created in start(). */
  readonly backend?: TrackingBackend<D>;
  /** Options for the backend created in start() when `backend` is not given. */
  readonly backendOptions?: Omit<CreateBackendOptions, 'config' | 'task'>;
  /** Scheduler overrides (rate, clock, bitmap factory, visibility) for tests and tuning. */
  readonly scheduler?: Partial<Omit<FrameSchedulerOptions<D>, 'provider' | 'backend' | 'config'>>;
}

export interface DetectionPipeline<D> {
  /** Rejects with TrackingInitError. */
  start(): Promise<void>;
  /** Idempotent; closes the backend the scheduler owns and drops listeners. Not restartable. */
  stop(): void;
  subscribe(listener: (frame: DetectionFrame<D>) => void): Unsubscribe;
  getStats(): { readonly scheduler: TrackingStats | null; readonly fallbackReason: string | null };
}

export function createDetectionPipeline<D>(
  provider: FrameProvider,
  options: PipelineOptions<D> & { readonly config: TrackingConfig; readonly task: LandmarkerTask },
): DetectionPipeline<D> {
  const { config, task } = options;
  const backendOptions: CreateBackendOptions = {
    ...options.backendOptions,
    task,
    config: task === 'body' ? { ...config, numPoses: 1 } : config,
  };
  const listeners = new Set<(frame: DetectionFrame<D>) => void>();
  let scheduler: FrameScheduler<D> | null = null;
  let backend: TrackingBackend<D> | null = options.backend ?? null;
  let starting: Promise<void> | null = null;
  let stopped = false;

  async function begin(): Promise<void> {
    const b = backend ?? (await createTrackingBackend<D>(backendOptions));
    if (stopped) {
      if (!options.backend || (options.scheduler?.ownsBackend ?? true)) b.close();
      return;
    }
    backend = b;
    scheduler = new FrameScheduler<D>({
      recreateBackend: async (attempt) => {
        // First retry: a fresh worker. Still failing: the main-thread backend (no worker to hang).
        const next = await createTrackingBackend<D>({
          ...backendOptions,
          // Reuse the delegate decision: a restart must not re-run the benchmark.
          ...(backend?.delegateReport && !backend.delegateReport.benchmarking
            ? { knownReport: backend.delegateReport }
            : {}),
          preferWorker: attempt < 2,
        });
        backend = next;
        return next;
      },
      ...options.scheduler,
      provider,
      backend: b,
      config,
    });
    scheduler.subscribe((frame) => {
      for (const l of [...listeners]) l(frame);
    });
    scheduler.start();
  }

  return {
    start(): Promise<void> {
      if (stopped) return Promise.reject(new Error('tracking was stopped'));
      starting ??= begin();
      return starting;
    },
    stop(): void {
      if (stopped) return;
      stopped = true;
      scheduler?.stop();
      scheduler = null;
      listeners.clear();
    },
    subscribe(listener): Unsubscribe {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getStats: () => ({
      scheduler: scheduler?.getStats() ?? null,
      fallbackReason: (scheduler?.getBackend() ?? backend)?.fallbackReason ?? null,
    }),
  };
}
