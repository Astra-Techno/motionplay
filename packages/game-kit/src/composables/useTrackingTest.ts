/**
 * What the camera's device reports, turned into one sentence for the player, and all the numbers for
 * the diagnostics panel (off unless asked for, and remembered).
 */
import { ref, shallowRef } from 'vue';
import type { BodyFrame, BodyState, TrackingProfile } from '@mp/motion-core';
import { DiagnosticsCollector, type DiagnosticsReport } from '../diag/collector';
import { pageMemory } from '../diag/memory';
import type { CameraLinkStats } from '../input/bodyCamera';
import { CameraWatch, describeProblem, type CameraHealth } from '../input/cameraHealth';
import type { DiagnosticsView } from '../input/diagnostics';
import { percentiles, type NativeLink } from '../input/nativeApp';
import { readStored, writeStored } from '../store/storage';

const SHOW_KEY = 'motionplay.trackingTest.v1';
const KEEP = 60;

export const trackingTestShown = ref(readStored(SHOW_KEY) === 1);
export function showTrackingTest(on: boolean): void {
  trackingTestShown.value = on;
  writeStored(SHOW_KEY, on ? 1 : 0);
}

/** `comparable`: the readings' capture times are on this device's clock. */
export function useTrackingTest(comparable: boolean) {
  const watch = new CameraWatch();
  const collector = new DiagnosticsCollector();
  /** What the player can do about a slow camera, or ''. */
  const problem = ref('');
  const report = shallowRef<DiagnosticsReport | null>(null);
  const late: number[] = [];
  let captureMs: number | null = null;

  return {
    problem,
    report,
    collector,
    /** What the app last said about its camera, while that is fresh. */
    health: (nowMs: number): CameraHealth | null => watch.health(nowMs),
    listen(link: NativeLink | null): (() => void) | null {
      return (
        link?.subscribe((m, at) => {
          if (m.t === 'health') watch.note(m, at);
        }) ?? null
      );
    },
    note(frame: BodyFrame): void {
      captureMs = frame.state.timestampMs;
      late.push(frame.lateMs ?? 0);
      if (late.length > KEEP) late.shift();
    },
    /** A few times a second. */
    update(
      diag: DiagnosticsView,
      body: BodyState,
      camera: { readonly link: CameraLinkStats; readonly profile: TrackingProfile },
      nowMs: number,
    ): void {
      const health = watch.health(nowMs);
      const found = watch.update(diag.processedHz, nowMs);
      problem.value = describeProblem(found, health?.phone === true);
      const known = comparable && captureMs !== null && late.length > 0;
      const now = collector.sample(
        {
          diag,
          health,
          ...camera,
          confidence: body.confidence ?? null,
          memoryBytes: pageMemory(),
          captureMs: known ? captureMs : null,
          arrivalMs: known ? percentiles(late).p50 : null,
        },
        nowMs,
      );
      if (trackingTestShown.value) report.value = now;
    },
  };
}
