/** Numbers about the player for the diagnostics log (only when the server runs with DIAG_LOG). */
import type { BodyState } from '@mp/motion-core';
import { diagLog, isRemoteLogOn, livePeers, rtcVideoStats } from './remoteLog';

/** Largest (and smallest arm) values since the last record: what the move thresholds get tuned from. */
const NO_PEAKS = {
  left: 0,
  right: 0,
  rise: 0,
  drop: 0,
  armLeft: 0,
  armRight: 0,
  armLeftMin: 1,
  armRightMin: 1,
  legLeft: 0,
  legRight: 0,
};

export const feetVisible = (s: BodyState): boolean =>
  !!s.joints && s.joints.leftAnkle.visible && s.joints.rightAnkle.visible;

export function createBodyLog() {
  let peaks = NO_PEAKS;
  let lastLogAt = 0;
  return {
    note(s: BodyState): void {
      peaks = {
        left: Math.max(peaks.left, -s.sideways),
        right: Math.max(peaks.right, s.sideways),
        rise: Math.max(peaks.rise, s.rise),
        drop: Math.max(peaks.drop, s.drop),
        armLeft: Math.max(peaks.armLeft, s.arms.left ?? 0),
        armRight: Math.max(peaks.armRight, s.arms.right ?? 0),
        armLeftMin: Math.min(peaks.armLeftMin, s.arms.left ?? 1),
        armRightMin: Math.min(peaks.armRightMin, s.arms.right ?? 1),
        legLeft: Math.max(peaks.legLeft, s.legs.left ?? 0),
        legRight: Math.max(peaks.legRight, s.legs.right ?? 0),
      };
    },
    /** At most one record per second. */
    write(s: BodyState, tracker: () => Record<string, unknown>): void {
      const now = performance.now();
      if (!isRemoteLogOn() || now - lastLogAt < 1000) return;
      lastLogAt = now;
      diagLog('body_tracker', tracker());
      diagLog('body', {
        feetSeen: s.joints ? feetVisible(s) : null,
        handsSeen: s.joints ? s.joints.leftWrist.visible && s.joints.rightWrist.visible : null,
        hint: s.hint,
        sideways: s.sideways,
        rise: s.rise,
        drop: s.drop,
        peak: peaks,
      });
      peaks = NO_PEAKS;
      for (const pc of livePeers) void rtcVideoStats(pc).then((r) => diagLog('rtc_in', r));
    },
  };
}
