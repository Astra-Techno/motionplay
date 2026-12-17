/**
 * Delegate auto-selection (pure). The MediaPipe GPU delegate is not always the fastest: on some
 * machines (Linux, software GL inside a Worker) the CPU/XNNPACK delegate wins. The tracking backend
 * benchmarks both on real frames and feeds the inference times to `selectDelegate`.
 */
import type { Delegate } from './handLandmarker';

/** `benchmark`: both measured; `override`: forced by the caller; `fallback`: one delegate failed. */
export type DelegateReason = 'benchmark' | 'override' | 'fallback';

/** Requested delegate policy. `auto` benchmarks. */
export type DelegateMode = 'auto' | 'gpu' | 'cpu';

export interface DelegateReport {
  /** Delegate in use now (final once `benchmarking` is false). */
  readonly delegate: Delegate;
  /** Null while the benchmark has not decided yet. */
  readonly reason: DelegateReason | null;
  readonly gpuMedianMs: number | null;
  readonly cpuMedianMs: number | null;
  readonly benchmarking: boolean;
  /** Why a delegate was skipped (creation error), if any. */
  readonly detail: string | null;
}

/** Detections measured per delegate (after warm-up). */
export const BENCHMARK_SAMPLES = 10;
/**
 * CPU detections allowed while waiting for frames comparable with the GPU ones (same number of
 * hands in view); after this GPU is kept and the comparison is abandoned.
 */
export const BENCHMARK_MAX_CPU_RUNS = 120;
/** Detections ignored at the start of each delegate's run (shader/graph warm-up). */
export const BENCHMARK_WARMUP = 2;
/** GPU is kept unless CPU is faster by more than this share. */
export const BENCHMARK_TIE_MARGIN = 0.1;

/**
 * Tie margin when `parallelism` CPU trackers can take turns: CPU then wins unless one GPU tracker
 * is more than `parallelism` times as fast (GPU cannot be doubled up without hurting rendering).
 */
export function tieMarginFor(parallelism: number): number {
  return parallelism > 1 ? 1 - parallelism : BENCHMARK_TIE_MARGIN;
}

export function medianMs(values: readonly number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 1
    ? (v[mid] as number)
    : ((v[mid - 1] as number) + (v[mid] as number)) / 2;
}

export interface SelectInput {
  /** Inference times with the GPU delegate; null/empty if it failed or could not be measured. */
  readonly gpu: readonly number[] | null;
  readonly cpu: readonly number[] | null;
  readonly tieMargin?: number;
  readonly detail?: string | null;
}

/** Final choice from measured samples. Returns null if neither delegate produced samples. */
export function selectDelegate(input: SelectInput): DelegateReport | null {
  const gpuMedianMs = input.gpu ? medianMs(input.gpu) : null;
  const cpuMedianMs = input.cpu ? medianMs(input.cpu) : null;
  const detail = input.detail ?? null;
  const base = { gpuMedianMs, cpuMedianMs, benchmarking: false, detail };
  if (gpuMedianMs === null && cpuMedianMs === null) return null;
  if (gpuMedianMs === null) return { ...base, delegate: 'CPU', reason: 'fallback' };
  if (cpuMedianMs === null) return { ...base, delegate: 'GPU', reason: 'fallback' };
  const margin = input.tieMargin ?? BENCHMARK_TIE_MARGIN;
  const delegate: Delegate = cpuMedianMs < gpuMedianMs * (1 - margin) ? 'CPU' : 'GPU';
  return { ...base, delegate, reason: 'benchmark' };
}

/** Report for a delegate forced by the caller (`?delegate=`). */
export function overrideReport(delegate: Delegate, detail: string | null = null): DelegateReport {
  return {
    delegate,
    reason: 'override',
    gpuMedianMs: null,
    cpuMedianMs: null,
    benchmarking: false,
    detail,
  };
}

/** Report when the delegate was not chosen by measurement (creation fell back, or one was forced). */
export function fallbackReport(delegate: Delegate, detail: string | null): DelegateReport {
  return {
    delegate,
    reason: 'fallback',
    gpuMedianMs: null,
    cpuMedianMs: null,
    benchmarking: false,
    detail,
  };
}

/** Parses `gpu` / `cpu` (any case); anything else means auto. */
export function parseDelegateMode(value: unknown): DelegateMode {
  const v = typeof value === 'string' ? value.toLowerCase() : '';
  return v === 'gpu' || v === 'cpu' ? v : 'auto';
}
