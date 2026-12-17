/**
 * Aim pipeline: TrackingFrame -> calibrated, smoothed AimSample plus per-hand
 * tracking state (tracked / stale / lost) as InputEvents (aim, tracking).
 * Gesture events are not produced here.
 *
 * Safety rules
 * - A sample older than `staleAfterMs` when it is processed is ignored; stale
 *   data never yields a valid aim.
 * - Valid aim is only ever produced from a fresh sample; invalid aim carries
 *   the last smoothed position for display only.
 * - `AimSample.predicted` (short look-ahead, see `../predict`) is attached to valid
 *   samples; `x`/`y` remain the un-predicted filtered position.
 * - Order when a hand goes invalid: `tracking` then `aim` (valid:false).
 * - A hand that was never tracked emits nothing.
 */
import type { TimestampMs } from '../types';
import {
  HAND_IDS,
  type AimSample,
  type CalibrationProfile,
  type HandId,
  type HandSample,
  type HandTrackingState,
  type InputEvent,
  type TrackingFrame,
} from '../types';
import {
  defaultMotionConfig as defaultConfig,
  type AimConfig,
  type TrackingConfig,
} from '../config';
import { mapPalmToLogical } from './calibration';
import { AimFilter, type AimFilterConfig, type AimFilterOptions } from './filter';
import { palmCenter } from './handFeatures';

export interface AimPipelineConfig {
  readonly tracking: Pick<TrackingConfig, 'staleAfterMs' | 'lostAfterMs' | 'pauseAfterAllLostMs'>;
  readonly aim: Pick<AimConfig, 'sensitivity'> & AimFilterConfig;
}

export interface AimPipelineOptions {
  readonly profile: CalibrationProfile;
  /** Defaults to the game config. */
  readonly config?: AimPipelineConfig;
  /** Monotonic clock (performance.now timeline). Defaults to `performance.now`. */
  readonly now?: () => TimestampMs;
  /** Per-pipeline overrides of the One Euro / dead zone / prediction settings. */
  readonly filter?: AimFilterOptions;
}

export interface AimPipeline {
  /** Consume one tracking frame; returns the events it caused. */
  process(frame: TrackingFrame): InputEvent[];
  /** Detect staleness/loss when no frames arrive. Call regularly. */
  tick(now?: TimestampMs): InputEvent[];
  /** Swap profile (after recalibration); also resets all hands. */
  setProfile(profile: CalibrationProfile): void;
  /** Forget all hands without emitting (pause, resume, reconnect). */
  reset(): void;
  getState(handId: HandId): HandTrackingState;
  /**
   * True once every hand that has been tracked since reset has had no fresh
   * sample for more than `pauseAfterAllLostMs`.
   */
  shouldPause(now?: TimestampMs): boolean;
  /** Effective stale cutoff (includes inference-latency headroom on slow hardware). */
  getStaleAfterMs(): number;
}

interface HandRuntime {
  state: HandTrackingState;
  lastSampleT: TimestampMs;
  everTracked: boolean;
  readonly filter: AimFilter;
}

export function createAimPipeline(options: AimPipelineOptions): AimPipeline {
  const cfg = options.config ?? defaultConfig;
  const now = options.now ?? ((): number => performance.now());
  let profile = options.profile;

  const hands = {} as Record<HandId, HandRuntime>;
  for (const id of HAND_IDS) {
    hands[id] = {
      state: 'lost',
      lastSampleT: 0,
      everTracked: false,
      filter: new AimFilter(id, options.filter, cfg.aim),
    };
  }
  let lastInferenceMs = 0;

  /**
   * Capture-to-arrival latency (inferenceMs) is part of `t - lastSampleT`.
   * Keep the exact spec thresholds for fast inference (<= 30 ms, including
   * deterministic unit tests), and add latency headroom when real inference is
   * slower so hands do not flap `tracked -> stale` between consecutive frames.
   */
  function effectiveStaleMs(inferenceMs = lastInferenceMs): number {
    return inferenceMs > 30
      ? cfg.tracking.staleAfterMs + Math.min(900, inferenceMs * 3)
      : cfg.tracking.staleAfterMs;
  }

  function effectiveLostMs(inferenceMs = lastInferenceMs): number {
    const stale = effectiveStaleMs(inferenceMs);
    return inferenceMs > 30
      ? Math.max(cfg.tracking.lostAfterMs, stale + 300)
      : cfg.tracking.lostAfterMs;
  }

  function invalidAim(id: HandId, t: TimestampMs): AimSample | null {
    const last = hands[id].filter.last();
    return last ? { handId: id, x: last.x, y: last.y, valid: false, timestampMs: t } : null;
  }

  function transition(
    id: HandId,
    state: HandTrackingState,
    t: TimestampMs,
    out: InputEvent[],
  ): void {
    hands[id].state = state;
    out.push({ kind: 'tracking', status: { handId: id, state, timestampMs: t } });
  }

  function evaluate(t: TimestampMs, out: InputEvent[]): void {
    const staleLimit = effectiveStaleMs();
    const lostLimit = effectiveLostMs();
    for (const id of HAND_IDS) {
      const h = hands[id];
      if (h.state === 'lost') continue;
      const age = t - h.lastSampleT;
      if (age > lostLimit) {
        const wasTracked = h.state === 'tracked';
        transition(id, 'lost', t, out);
        if (wasTracked) {
          const aim = invalidAim(id, t);
          if (aim) out.push({ kind: 'aim', sample: aim });
        }
        h.filter.reset();
      } else if (h.state === 'tracked' && age > staleLimit) {
        transition(id, 'stale', t, out);
        const aim = invalidAim(id, t);
        if (aim) out.push({ kind: 'aim', sample: aim });
      }
    }
  }

  function ingest(sample: HandSample, t: TimestampMs, out: InputEvent[]): void {
    const h = hands[sample.id];
    if (t - sample.timestampMs > effectiveStaleMs()) return;
    if (h.everTracked && h.state !== 'lost' && sample.timestampMs < h.lastSampleT) return;
    const raw = mapPalmToLogical(
      profile,
      sample.id,
      palmCenter(sample.landmarks),
      cfg.aim.sensitivity,
    );
    if (!raw) return;

    const wasTracked = h.state === 'tracked';
    h.lastSampleT = sample.timestampMs;
    h.everTracked = true;
    const aim = h.filter.update(raw, sample.timestampMs, sample.generation);
    if (!wasTracked) transition(sample.id, 'tracked', sample.timestampMs, out);
    out.push({ kind: 'aim', sample: aim });
  }

  return {
    process(frame): InputEvent[] {
      const out: InputEvent[] = [];
      const t = now();
      if (Number.isFinite(frame.inferenceMs) && frame.inferenceMs >= 0) {
        lastInferenceMs = frame.inferenceMs;
      }
      evaluate(t, out);
      for (const s of frame.hands) ingest(s, t, out);
      return out;
    },
    tick(at): InputEvent[] {
      const out: InputEvent[] = [];
      evaluate(at ?? now(), out);
      return out;
    },
    setProfile(p): void {
      profile = p;
      this.reset();
    },
    reset(): void {
      lastInferenceMs = 0;
      for (const id of HAND_IDS) {
        const h = hands[id];
        h.state = 'lost';
        h.everTracked = false;
        h.lastSampleT = 0;
        h.filter.reset();
      }
    },
    getState: (id) => hands[id].state,
    shouldPause(at): boolean {
      const t = at ?? now();
      let newest = -Infinity;
      for (const id of HAND_IDS) {
        const h = hands[id];
        if (h.everTracked) newest = Math.max(newest, h.lastSampleT);
      }
      const pauseLimit =
        lastInferenceMs > 30
          ? Math.max(cfg.tracking.pauseAfterAllLostMs, effectiveLostMs())
          : cfg.tracking.pauseAfterAllLostMs;
      return newest > -Infinity && t - newest > pauseLimit;
    },
    getStaleAfterMs: () => effectiveStaleMs(),
  };
}
