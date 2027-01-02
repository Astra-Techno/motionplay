/**
 * Pure builder for the diagnostics HUD: flattens tracker, camera, mapping and quality
 * state into plain values (also mirrored into the dev-only `__mp` hook).
 */
import type { DelegateReport } from '@mp/motion-core';
import type { HandsSnapshot } from './handInput';
import type { QualityChange } from '../stage/quality';
import type { PictureTier } from '../stage/ultra';

export interface DiagnosticsInput {
  readonly snap: HandsSnapshot;
  readonly engine: string;
  readonly fps: number;
  readonly quality: {
    tier: PictureTier;
    warm: boolean;
    change: QualityChange | null;
    /** The tier comes from the graphics setting and never changes. */
    locked?: boolean;
  };
  /** True while tracking runs from a real camera (false in mock mode / before start). */
  readonly camera: boolean;
}

export interface DiagnosticsView {
  readonly engine: string;
  readonly fps: number;
  readonly tier: PictureTier;
  readonly tierReason: string;
  /** Camera frames/s received by the tracker. */
  readonly cameraHz: number;
  readonly videoWidth: number;
  readonly videoHeight: number;
  readonly orientation: 'portrait' | 'landscape' | '-';
  /** Frames processed (inference completed) per second. */
  readonly processedHz: number;
  readonly inferenceMs: number;
  readonly backend: string;
  readonly phoneJitterMs?: number;
  readonly phoneStaleFrames?: number;
  /** Inside the Android app: camera capture to the game, median and 95th percentile ms. */
  readonly appDelayMs?: { readonly p50: number; readonly p95: number };
  readonly delegate: string;
  /** `benchmark` | `override` | `fallback`, or `benchmarking` while measuring; `-` if unknown. */
  readonly delegateReason: string;
  /** Median inference ms per delegate (null: not measured). */
  readonly delegateGpuMs: number | null;
  readonly delegateCpuMs: number | null;
  /** One line for the HUD, e.g. `CPU by benchmark (gpu 64 / cpu 31 ms)`. */
  readonly delegateChoice: string;
  readonly fallbackReason: string;
  readonly dropped: number;
  readonly dropReasons: string;
  readonly detectTimeouts: number;
  readonly restarts: number;
  readonly stalled: boolean;
  readonly paused: boolean;
  /** Hands currently tracked (0..2). */
  readonly hands: number;
  readonly mapping: string;
  readonly delivery: string;
  /** Hand trackers running side by side. */
  readonly trackers: number;
}

export function describeTierReason(quality: DiagnosticsInput['quality']): string {
  if (quality.locked) return 'fixed by the graphics setting';
  if (!quality.warm) return 'warming up';
  const c = quality.change;
  return c ? `${c.from} -> ${c.to}: ${c.reason}` : 'no change';
}

export function describeDelegateChoice(r: DelegateReport | null | undefined): string {
  if (!r) return '-';
  const ms = (v: number | null): string => (v === null ? '-' : String(Math.round(v)));
  const reason = r.reason ?? 'benchmarking';
  const times =
    r.gpuMedianMs !== null || r.cpuMedianMs !== null
      ? ` (gpu ${ms(r.gpuMedianMs)} / cpu ${ms(r.cpuMedianMs)} ms)`
      : '';
  return `${r.delegate} by ${reason}${times}${r.detail ? ` [${r.detail}]` : ''}`;
}

export function buildDiagnostics(input: DiagnosticsInput): DiagnosticsView {
  const { snap, quality } = input;
  const d = snap.stats.diag;
  const s = d?.scheduler;
  const app = snap.stats.native;
  const w = app?.width ?? snap.stats.phoneFrame?.width ?? s?.sourceWidth ?? 0;
  const h = app?.height ?? snap.stats.phoneFrame?.height ?? s?.sourceHeight ?? 0;
  const r = s?.dropReasons;
  const dropReasons = r
    ? `busy ${r.busy} / old ${r.tooOld} / ts ${r.nonIncreasing} / timeout ${r.timeout} / error ${r.error} / late ${r.late}`
    : '-';
  const m = d?.mapping;
  return {
    engine: input.engine,
    fps: Math.round(input.fps),
    tier: quality.tier,
    tierReason: describeTierReason(quality),
    cameraHz: s?.inputHz ?? 0,
    videoWidth: w,
    videoHeight: h,
    orientation: w > 0 && h > 0 ? (h > w ? 'portrait' : 'landscape') : '-',
    processedHz: Math.round(snap.stats.trackingHz),
    inferenceMs: Math.round(snap.stats.inferenceMs),
    backend: snap.stats.backend ?? '-',
    ...(snap.stats.phoneJitterMs !== undefined
      ? {
          phoneJitterMs: Math.round(snap.stats.phoneJitterMs),
          phoneStaleFrames: snap.stats.phoneStaleFrames ?? 0,
        }
      : {}),
    ...(app
      ? { appDelayMs: { p50: Math.round(app.delayP50Ms), p95: Math.round(app.delayP95Ms) } }
      : {}),
    delegate: app?.delegate ?? s?.delegate ?? '-',
    delegateReason: s?.delegateReport ? (s.delegateReport.reason ?? 'benchmarking') : '-',
    delegateGpuMs: s?.delegateReport?.gpuMedianMs ?? null,
    delegateCpuMs: s?.delegateReport?.cpuMedianMs ?? null,
    delegateChoice: app ? `app ${app.delegate ?? '?'}` : describeDelegateChoice(s?.delegateReport),
    fallbackReason: d?.fallbackReason ?? '-',
    dropped: s?.droppedFrames ?? 0,
    dropReasons,
    detectTimeouts: s?.detectTimeouts ?? 0,
    restarts: s?.backendRestarts ?? 0,
    stalled: s?.stalled ?? false,
    paused: s?.paused ?? false,
    hands: Number(snap.left.present) + Number(snap.right.present),
    mapping: m
      ? `${m.sourceKind} ${m.orientation} ${m.aspect.toFixed(2)} ${m.mirror ? 'mirrored' : 'unmirrored'} ${m.reach ? 'reach' : 'default'}`
      : '-',
    trackers: s?.trackers ?? 0,
    delivery: d ? (d.delivery ?? (d.pollingFallback ? 'polling' : 'rvfc')) : '-',
  };
}

/** Tracker rate to feed the quality controller: null when unknown, zero or stalled (not a render problem). */
export function trackerRateForQuality(snap: HandsSnapshot, camera: boolean): number | null {
  if (!camera) return null;
  const s = snap.stats.diag?.scheduler;
  if (!s || s.stalled || s.paused) return null;
  return snap.stats.trackingHz > 0 ? snap.stats.trackingHz : null;
}
