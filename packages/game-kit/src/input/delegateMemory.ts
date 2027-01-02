/**
 * Whether the graphics chip or the processor runs the tracking model faster is measured with real
 * frames in the first seconds of tracking. The answer holds for this device, so it is measured once
 * per page visit: the next game, or a camera that is started again, begins with the better one.
 */
import type { DelegateReport, TrackingStats } from '@mp/motion-core';

const known = new Map<string, DelegateReport>();

/** `what`: everything the answer depends on, like the model and the number of trackers. */
export function knownDelegate(what: string): { knownReport: DelegateReport } | undefined {
  const report = known.get(what);
  return report && { knownReport: report };
}

/** Keeps a finished measurement. A fallback says only what went wrong once, so it is not kept. */
export function rememberDelegate(
  what: string,
  stats: Pick<TrackingStats, 'delegateReport'> | null | undefined,
): void {
  const report = stats?.delegateReport;
  if (report && !report.benchmarking && report.reason === 'benchmark') known.set(what, report);
}

/** Tests only. */
export function forgetDelegates(): void {
  known.clear();
}
