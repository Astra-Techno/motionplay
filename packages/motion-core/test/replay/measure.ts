/** Plays recordings through the real body tracking (lock, pose, moves) and counts what comes out. */
import {
  createBodyTracking,
  detectionOf,
  profileOptions,
  type BodyDetection,
  type BodyEvent,
  type BodyState,
  type DetectionFrame,
  type DetectionPipeline,
  type MotionRecording,
  type TrackingProfile,
} from '../../src';
import { LEAD_MS, film, score, type Camera, type Scene } from './moves';

/** Camera, model and transport together, in every simulated reading. */
export const LATE_MS = 80;
/** Typical errors of a joint, in torsos (a torso is about 45 cm). */
export const NOISE = 0.03;
export const RATES = [7, 15, 30] as const;

export const cameraAt = (hz: number, seed: number): Camera => ({
  hz,
  noise: NOISE,
  jitterMs: hz > 20 ? 6 : 15,
  lateMs: LATE_MS,
  seed,
});

export interface Played {
  readonly events: readonly BodyEvent[];
  readonly states: readonly BodyState[];
}

export function replay(rec: MotionRecording, profile: TrackingProfile): Played {
  let send: ((f: DetectionFrame<BodyDetection>) => void) | null = null;
  const pipeline: DetectionPipeline<BodyDetection> = {
    start: () => Promise.resolve(),
    stop: () => undefined,
    subscribe(listener) {
      send = listener;
      return () => undefined;
    },
    getStats: () => ({ scheduler: null, fallbackReason: null }),
  };
  const tracking = createBodyTracking(null, {
    pipeline,
    motion: { config: profileOptions(profile).body },
  });
  const events: BodyEvent[] = [];
  const states: BodyState[] = [];
  tracking.subscribe((f) => {
    events.push(...f.events);
    states.push(f.state);
  });
  rec.readings.forEach((r, i) => {
    const d = detectionOf(rec, r);
    send!({
      frameId: i,
      sourceId: 'replay',
      timestampMs: r.t,
      arrivedMs: r.a,
      inferenceMs: 30,
      detections: d ? [d] : [],
    });
  });
  tracking.stop();
  return { events, states };
}

export interface Row {
  readonly scene: string;
  readonly hz: number;
  readonly foundPct: number | null;
  readonly wrongPerMinute: number;
  /** From the start of the movement until the game hears of it, ms (median of the runs). */
  readonly delayMs: number | null;
}

/** `from`: only moves from this one on count (somebody's first tries teach the tracking). */
export function measure(
  scene: Scene,
  profile: TrackingProfile,
  hz: number,
  seeds = 4,
  from = 0,
): Row {
  let moves = 0;
  let found = 0;
  let wrong = 0;
  const delays: number[] = [];
  const counted: Scene = { ...scene, truth: scene.truth.slice(from) };
  const since = counted.truth[0]?.from ?? LEAD_MS;
  for (let seed = 1; seed <= seeds; seed++) {
    const { events } = replay(film(scene, cameraAt(hz, seed)), profile);
    const s = score(
      counted,
      events.filter((e) => e.timestampMs >= since),
    );
    moves += s.moves;
    found += s.found;
    wrong += s.wrong;
    if (s.delayMs !== null) delays.push(s.delayMs);
  }
  delays.sort((a, b) => a - b);
  return {
    scene: scene.name,
    hz,
    foundPct: moves ? Math.round((100 * found) / moves) : null,
    wrongPerMinute: Math.round((10 * wrong) / (((scene.ms - since) * seeds) / 60_000)) / 10,
    delayMs: delays.length ? Math.round(delays[delays.length >> 1]! + LATE_MS) : null,
  };
}

/** A joint as drawn against where it truly was at the moment the screen shows it. */
export interface Drawn {
  readonly joints: number;
  readonly drawn: number;
}

/**
 * Mean distance of the two wrists from the truth, in torsos, over a fast side-to-side movement:
 * once as `joints` has them, once as `drawn` has them. Each reading stays on the screen until the
 * next one.
 */
export function drawnError(profile: TrackingProfile, hz: number, seeds = 3): Drawn {
  const pose = (t: number) =>
    t < LEAD_MS ? {} : { side: 0.45 * Math.sin(((t - LEAD_MS) / 1000) * Math.PI * 2 * 0.8) };
  const scene: Scene = { name: 'Side to side', ms: 15_000, pose, truth: [] };
  let sum = { joints: 0, drawn: 0 };
  let n = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const rec = film(scene, cameraAt(hz, seed));
    const { states } = replay(rec, profile);
    for (let i = 0; i + 1 < states.length; i++) {
      const { joints, drawn } = states[i]!;
      if (!joints || !drawn || rec.readings[i]!.t < LEAD_MS + 500) continue;
      for (let at = rec.readings[i]!.a; at < rec.readings[i + 1]!.a; at += 16) {
        const truth = pose(at).side ?? 0;
        // The hips stand at 640 and are drawn 165 px per torso; the right wrist is 0.35 beside them.
        const off = (x: number) => Math.abs((x - 640) / 165 - 0.35 - truth);
        sum = {
          joints: sum.joints + off(joints.rightWrist.x),
          drawn: sum.drawn + off(drawn.rightWrist.x),
        };
        n++;
      }
    }
  }
  return { joints: sum.joints / n, drawn: sum.drawn / n };
}

/** How much a still player's `sideways` shakes (standard deviation, torsos). */
export function restShake(profile: TrackingProfile, hz: number): number {
  const scene: Scene = { name: 'Still', ms: 12_000, pose: () => ({}), truth: [] };
  const values = replay(film(scene, cameraAt(hz, 1)), profile)
    .states.filter((s) => s.hint === 'ok')
    .map((s) => s.sideways);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
}

/** How long after a player is back in the picture their moves count again, ms. */
export function recoveryMs(gapMs: number, hz: number): number {
  const scene: Scene = { name: 'Still', ms: 12_000, pose: () => ({}), truth: [] };
  const rec = film(scene, cameraAt(hz, 2));
  const from = 5000;
  const readings = rec.readings.map((r) =>
    r.t >= from && r.t < from + gapMs ? { t: r.t, a: r.a, p: null } : r,
  );
  const { states } = replay({ ...rec, readings }, 'balanced');
  const back = readings.findIndex((r) => r.t >= from + gapMs);
  const ok = states.findIndex((s, i) => i >= back && s.hint === 'ok');
  return Math.round(readings[ok]!.t - readings[back]!.t);
}
