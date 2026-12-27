/**
 * What the camera's device reports, turned into one sentence for the player, and the numbers of the
 * tracking test view (off unless asked for, and remembered).
 */
import { ref, shallowRef } from 'vue';
import type { BodyFrame, BodyState } from '@mp/motion-core';
import { CameraWatch, describeProblem } from '../input/cameraHealth';
import type { DiagnosticsView } from '../input/diagnostics';
import { percentiles, type NativeLink } from '../input/nativeApp';
import { describeNumbers, trackingNumbers } from '../input/trackingNumbers';

const SHOW_KEY = 'motionplay.trackingTest.v1';
const KEEP = 60;

function readShown(): boolean {
  try {
    return localStorage.getItem(SHOW_KEY) === '1';
  } catch {
    return false;
  }
}

export const trackingTestShown = ref(readShown());
export function showTrackingTest(on: boolean): void {
  trackingTestShown.value = on;
  try {
    localStorage.setItem(SHOW_KEY, on ? '1' : '0');
  } catch {
    /* blocked storage: remembering is optional */
  }
}

/** `comparable`: the readings' capture times are on this device's clock. */
export function useTrackingTest(comparable: boolean) {
  const watch = new CameraWatch();
  /** What the player can do about a slow camera, or ''. */
  const problem = ref('');
  const lines = shallowRef<ReturnType<typeof describeNumbers>>([]);
  const late: number[] = [];
  let captureMs: number | null = null;

  return {
    problem,
    lines,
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
    update(diag: DiagnosticsView, body: BodyState, nowMs: number): void {
      const health = watch.health(nowMs);
      const found = watch.update(diag.processedHz, nowMs);
      problem.value = describeProblem(found, health?.phone === true);
      if (!trackingTestShown.value) return;
      const known = comparable && captureMs !== null && late.length > 0;
      lines.value = describeNumbers(
        trackingNumbers({
          diag,
          confidence: body.confidence ?? null,
          health,
          captureMs: known ? captureMs : null,
          arrivalMs: known ? percentiles(late).p50 : null,
          nowMs,
        }),
      );
    },
  };
}
