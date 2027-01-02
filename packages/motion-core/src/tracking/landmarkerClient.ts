/**
 * TrackingBackend implementations: a module Worker (preferred) and a main-thread
 * fallback with the same interface, plus a factory that picks the first that inits.
 */
import type { HandDetection } from '../types';
import {
  TrackingInitError,
  type Delegate,
  type HandLandmarkerConfig,
  type LandmarkerHandle,
  type PoseLandmarkerConfig,
  type VisionApi,
} from './handLandmarker';
import type { LandmarkerTask, WorkerRequest, WorkerResponse } from './landmarkerProtocol';
import { createLandmarkerForTask } from './landmarkerTask';
import { CpuTrackerTrial, ParallelBackend } from './parallelBackend';
import {
  BENCHMARK_MAX_CPU_RUNS,
  BENCHMARK_SAMPLES,
  BENCHMARK_TIE_MARGIN,
  BENCHMARK_WARMUP,
  fallbackReport,
  medianMs,
  overrideReport,
  selectDelegate,
  tieMarginFor,
  type DelegateMode,
  type DelegateReport,
} from './delegateSelect';

export interface BackendFrame {
  /** Ownership passes to the backend, which closes it after detect. */
  readonly image: ImageBitmap;
  readonly timestampMs: number;
  /** Dimensions of the original (pre-resize) frame. */
  readonly sourceWidth: number;
  readonly sourceHeight: number;
}

export interface TrackingBackend<D = HandDetection> {
  readonly kind: 'worker' | 'main';
  /** Delegate that is running; null before init. */
  readonly delegate: Delegate | null;
  /** Why GPU/worker was not used, if a fallback happened. */
  readonly fallbackReason: string | null;
  /** Which delegate was chosen and why (null if not reported). */
  readonly delegateReport?: DelegateReport | null;
  /** Detects that may run at the same time (default 1). */
  readonly capacity?: number;
  init(): Promise<void>;
  detect(frame: BackendFrame): Promise<D[]>;
  close(): void;
}

export interface BackendOptions {
  /** Model to run (default 'hand'). `config` must match it. */
  task?: LandmarkerTask;
  config: HandLandmarkerConfig | PoseLandmarkerConfig;
  delegate?: Delegate;
  allowCpuFallback?: boolean;
  wasmBasePath?: string;
  modelPath?: string;
  /** `auto` (default) benchmarks GPU against CPU on real frames; `gpu`/`cpu` force one. */
  delegateMode?: DelegateMode;
  /** A decision made earlier (e.g. before a backend restart): reuse its delegate, no benchmark. */
  knownReport?: DelegateReport;
  /** Trackers running side by side in workers (default 1). See `ParallelBackend`. */
  parallelism?: number;
  /** Sample coarse torso colour from the inference bitmap. */
  torsoColor?: boolean;
  /** Told how bright the picture was, 0..1, about once a second (with `torsoColor` only). */
  onLight?: (light: number) => void;
}

const WORKER_INIT_TIMEOUT_MS = 60_000;

export class MainThreadBackend<D = HandDetection> implements TrackingBackend<D> {
  readonly kind = 'main' as const;
  delegateReport: DelegateReport | null = null;
  private handle: LandmarkerHandle<D> | null = null;
  constructor(
    private readonly options: BackendOptions,
    private readonly api?: VisionApi,
  ) {}
  get delegate(): Delegate | null {
    return this.handle?.delegate ?? null;
  }
  /** Set by the factory when a Worker was tried first and failed. */
  workerFailure: string | null = null;
  get fallbackReason(): string | null {
    const parts = [
      this.workerFailure ? `worker: ${this.workerFailure}` : null,
      this.handle?.fallbackReason ?? null,
    ].filter((x): x is string => x !== null);
    return parts.length > 0 ? parts.join('; ') : null;
  }
  async init(): Promise<void> {
    if (this.handle) return;
    this.handle = (await createLandmarkerForTask(this.options.task ?? 'hand', {
      ...this.options,
      useModuleLoader: false,
      ...(this.api ? { api: this.api } : {}),
    })) as LandmarkerHandle<D>;
  }
  detect(frame: BackendFrame): Promise<D[]> {
    try {
      if (!this.handle) throw new Error('backend not initialised');
      return Promise.resolve(
        this.handle.detect(frame.image, frame.timestampMs, {
          sourceWidth: frame.sourceWidth,
          sourceHeight: frame.sourceHeight,
        }),
      );
    } catch (err) {
      return Promise.reject(err instanceof Error ? err : new Error(String(err)));
    } finally {
      frame.image.close();
    }
  }
  close(): void {
    this.handle?.close();
    this.handle = null;
  }
}

export class WorkerBackend<D = HandDetection> implements TrackingBackend<D> {
  readonly kind = 'worker' as const;
  delegateReport: DelegateReport | null = null;
  private worker: Worker | null = null;
  private _delegate: Delegate | null = null;
  private _fallbackReason: string | null = null;
  private nextId = 1;
  private readonly pending = new Map<
    number,
    { resolve: (d: D[]) => void; reject: (e: Error) => void }
  >();

  constructor(
    private readonly options: BackendOptions,
    private readonly workerFactory: () => Worker = () =>
      new Worker(new URL('./landmarkerWorker.ts', import.meta.url), { type: 'module' }),
  ) {}

  get delegate(): Delegate | null {
    return this._delegate;
  }
  get fallbackReason(): string | null {
    return this._fallbackReason;
  }

  init(): Promise<void> {
    if (this.worker) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      let worker: Worker;
      try {
        worker = this.workerFactory();
      } catch (err) {
        reject(new TrackingInitError('worker_failed', String(err), { cause: err }));
        return;
      }
      this.worker = worker;
      let settled = false;
      const timer = setTimeout(
        () => fail(new TrackingInitError('worker_failed', 'Worker init timed out')),
        WORKER_INIT_TIMEOUT_MS,
      );
      const fail = (e: Error): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.close();
        reject(e);
      };
      worker.onerror = (ev: ErrorEvent): void => {
        const e = new TrackingInitError('worker_failed', ev.message || 'Worker error');
        if (!settled) fail(e);
        else this.failPending(e);
      };
      worker.onmessageerror = (): void => {
        fail(new TrackingInitError('worker_failed', 'Worker message error'));
      };
      worker.onmessage = (ev: MessageEvent<WorkerResponse>): void => {
        const msg = ev.data;
        switch (msg.type) {
          case 'ready':
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            this._delegate = msg.delegate;
            this._fallbackReason = msg.fallbackReason;
            resolve();
            break;
          case 'init_error':
            fail(new TrackingInitError(msg.code, msg.message));
            break;
          case 'result': {
            const p = this.pending.get(msg.id);
            this.pending.delete(msg.id);
            if (msg.light !== undefined) this.options.onLight?.(msg.light);
            p?.resolve(msg.detections as D[]);
            break;
          }
          case 'detect_error': {
            const p = this.pending.get(msg.id);
            this.pending.delete(msg.id);
            p?.reject(new Error(msg.message));
            break;
          }
        }
      };
      const init: WorkerRequest = {
        type: 'init',
        task: this.options.task ?? 'hand',
        delegate: this.options.delegate ?? 'GPU',
        allowCpuFallback: this.options.allowCpuFallback ?? true,
        config: this.options.config,
        ...(this.options.wasmBasePath ? { wasmBasePath: this.options.wasmBasePath } : {}),
        ...(this.options.modelPath ? { modelPath: this.options.modelPath } : {}),
        ...(this.options.torsoColor ? { torsoColor: true } : {}),
      };
      worker.postMessage(init);
    });
  }

  detect(frame: BackendFrame): Promise<D[]> {
    const worker = this.worker;
    if (!worker || !this._delegate) {
      frame.image.close();
      return Promise.reject(new Error('backend not initialised'));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const req: WorkerRequest = {
        type: 'detect',
        id,
        image: frame.image,
        timestampMs: frame.timestampMs,
        sourceWidth: frame.sourceWidth,
        sourceHeight: frame.sourceHeight,
      };
      worker.postMessage(req, [frame.image]);
    });
  }

  close(): void {
    const w = this.worker;
    this.worker = null;
    this._delegate = null;
    this.failPending(new Error('backend closed'));
    if (!w) return;
    try {
      w.postMessage({ type: 'close' } satisfies WorkerRequest);
    } catch {
      /* worker already gone */
    }
    w.terminate();
  }

  private failPending(err: Error): void {
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
  }
}

export interface CreateBackendOptions extends BackendOptions {
  /** Test a second CPU worker only if one worker is too slow for motion control. */
  adaptiveCpu?: boolean;
  /** Try a Worker first (default true). */
  preferWorker?: boolean;
  workerFactory?: () => Worker;
  api?: VisionApi;
}

/** Worker first; if it cannot initialise, falls back to the main thread (reason recorded). */
async function createSingleBackend<D = HandDetection>(
  options: CreateBackendOptions,
): Promise<TrackingBackend<D>> {
  let workerFailure: string | null = null;
  if ((options.preferWorker ?? true) && typeof Worker !== 'undefined') {
    const w = new WorkerBackend<D>(options, options.workerFactory);
    try {
      await w.init();
      return w;
    } catch (err) {
      workerFailure = err instanceof Error ? err.message : String(err);
    }
  }
  const main = new MainThreadBackend<D>(options, options.api);
  main.workerFailure = workerFailure;
  await main.init();
  return main;
}

type ReportedBackend<D> = TrackingBackend<D> & { delegateReport: DelegateReport | null };

/** The backend for the requested delegate policy, plus extra parallel trackers if asked for. */
export async function createTrackingBackend<D = HandDetection>(
  options: CreateBackendOptions,
): Promise<TrackingBackend<D>> {
  const primary = await createDelegateBackend<D>(options);
  const parallelism = options.parallelism ?? 1;
  if (parallelism <= 1 || primary.kind !== 'worker') return primary;
  return new ParallelBackend<D>(
    primary,
    async () => {
      const extra = new WorkerBackend<D>(
        { ...options, delegate: 'CPU', allowCpuFallback: false },
        options.workerFactory,
      );
      await extra.init();
      return extra;
    },
    parallelism,
    options.adaptiveCpu ? new CpuTrackerTrial() : undefined,
  );
}

/**
 * Creates the tracking backend for the requested delegate policy. `auto` starts on GPU, and once
 * enough real frames have been seen, measures the CPU delegate too and keeps the faster one
 * (see `BenchmarkBackend`). Frames keep flowing throughout.
 */
async function createDelegateBackend<D = HandDetection>(
  options: CreateBackendOptions,
): Promise<TrackingBackend<D>> {
  const known = options.knownReport;
  const mode: DelegateMode = known
    ? known.delegate === 'CPU'
      ? 'cpu'
      : 'gpu'
    : (options.delegateMode ?? 'auto');
  const first = await createSingleBackend<D>({
    ...options,
    delegate: mode === 'cpu' ? 'CPU' : 'GPU',
    allowCpuFallback: mode !== 'cpu',
  });
  const b = first as ReportedBackend<D>;
  if (known) {
    b.delegateReport = { ...known, delegate: first.delegate ?? known.delegate };
    return first;
  }
  if (mode === 'cpu') {
    b.delegateReport = overrideReport('CPU');
    return first;
  }
  if (first.delegate === 'CPU') {
    // GPU could not be created: CPU is the only option (nothing to compare).
    b.delegateReport = fallbackReport('CPU', first.fallbackReason);
    return first;
  }
  if (mode === 'gpu') {
    b.delegateReport = overrideReport('GPU');
    return first;
  }
  return new BenchmarkBackend<D>(
    first,
    () =>
      createSingleBackend<D>({
        ...options,
        delegate: 'CPU',
        allowCpuFallback: false,
        preferWorker: first.kind === 'worker',
      }),
    undefined,
    // A possible second phone worker mustn't bias the choice toward a slower CPU.
    tieMarginFor(first.kind === 'worker' && !options.adaptiveCpu ? (options.parallelism ?? 1) : 1),
  );
}

type BenchmarkPhase = 'gpu' | 'cpu_pending' | 'cpu' | 'done';

/**
 * Runs the first detections on GPU, then (after the CPU landmarker finished loading in the
 * background, so no output gap) the same number on CPU, and keeps the faster backend; the other
 * is closed. A delegate that fails to create or to detect is dropped (reason `fallback`).
 */
export class BenchmarkBackend<D = HandDetection> implements TrackingBackend<D> {
  private active: TrackingBackend<D>;
  private gpu: TrackingBackend<D> | null;
  private cpu: TrackingBackend<D> | null = null;
  private phase: BenchmarkPhase = 'gpu';
  private gpuSeen = 0;
  private cpuSeen = 0;
  /**
   * GPU times by number of hands found. An empty picture skips the landmark model, so timing it says
   * nothing about play (owner test 4: 30 ms empty, ~78 ms with hands). Only frames with hands count,
   * and CPU is compared on the same number of hands.
   */
  private readonly gpuByHands = new Map<number, number[]>();
  private hands = 0;
  private gpuTimes: number[] = [];
  private readonly cpuTimes: number[] = [];
  private decided: DelegateReport | null = null;
  private detail: string | null = null;
  private closed = false;

  constructor(
    gpu: TrackingBackend<D>,
    private readonly createCpu: () => Promise<TrackingBackend<D>>,
    private readonly now: () => number = () => performance.now(),
    private readonly tieMargin: number = BENCHMARK_TIE_MARGIN,
  ) {
    this.gpu = gpu;
    this.active = gpu;
  }

  get kind(): 'worker' | 'main' {
    return this.active.kind;
  }
  get delegate(): Delegate | null {
    return this.active.delegate;
  }
  get fallbackReason(): string | null {
    return this.active.fallbackReason;
  }
  get delegateReport(): DelegateReport {
    if (this.decided) return this.decided;
    return {
      delegate: this.active.delegate ?? 'GPU',
      reason: null,
      gpuMedianMs: medianMs(this.gpuTimes),
      cpuMedianMs: medianMs(this.cpuTimes),
      benchmarking: true,
      detail: this.detail,
    };
  }

  init(): Promise<void> {
    return Promise.resolve();
  }

  async detect(frame: BackendFrame): Promise<D[]> {
    const backend = this.active;
    const t0 = this.now();
    let out: D[];
    try {
      out = await backend.detect(frame);
    } catch (err) {
      if (backend === this.cpu && this.phase === 'cpu')
        this.finish(`cpu detect failed: ${errText(err)}`);
      throw err;
    }
    this.record(backend, this.now() - t0, out.length);
    return out;
  }

  private record(backend: TrackingBackend<D>, ms: number, hands: number): void {
    if (backend === this.gpu && this.phase === 'gpu') {
      if (++this.gpuSeen <= BENCHMARK_WARMUP || hands === 0) return;
      const times = this.gpuByHands.get(hands) ?? [];
      times.push(ms);
      this.gpuByHands.set(hands, times);
      this.gpuTimes = times;
      this.hands = hands;
      if (this.gpuTimes.length >= BENCHMARK_SAMPLES) {
        this.phase = 'cpu_pending';
        this.createCpu().then(
          (cpu) => {
            if (this.closed || this.phase !== 'cpu_pending') {
              cpu.close();
              return;
            }
            this.cpu = cpu;
            this.active = cpu;
            this.phase = 'cpu';
          },
          (err: unknown) => this.finish(`cpu unavailable: ${errText(err)}`),
        );
      }
    } else if (backend === this.cpu && this.phase === 'cpu') {
      if (++this.cpuSeen > BENCHMARK_WARMUP && hands === this.hands) this.cpuTimes.push(ms);
      if (this.cpuTimes.length >= BENCHMARK_SAMPLES) this.finish(null);
      else if (this.cpuSeen >= BENCHMARK_MAX_CPU_RUNS) this.finish('not enough comparable frames');
    }
  }

  private finish(detail: string | null): void {
    if (this.phase === 'done' || this.closed) return;
    this.phase = 'done';
    if (detail) this.detail = detail;
    const report =
      selectDelegate({
        gpu: this.gpuTimes,
        cpu: detail ? null : this.cpuTimes,
        detail: this.detail,
        tieMargin: this.tieMargin,
      }) ?? fallbackReport('GPU', this.detail);
    this.decided = report;
    const keepCpu = report.delegate === 'CPU' && this.cpu !== null;
    const drop = keepCpu ? this.gpu : this.cpu;
    this.active = keepCpu ? (this.cpu as TrackingBackend<D>) : (this.gpu as TrackingBackend<D>);
    if (keepCpu) this.gpu = null;
    else this.cpu = null;
    drop?.close();
  }

  close(): void {
    this.closed = true;
    this.gpu?.close();
    this.cpu?.close();
    this.gpu = null;
    this.cpu = null;
  }
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
