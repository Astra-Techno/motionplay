import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM CLI script without .d.ts
import { analyzeDiagLog, formatSummary } from '../../scripts/diag-replay.mjs';

describe('diag-replay', () => {
  it('aggregates cadence, latency, drops, stalls, and flags rapid reversals/doubles', () => {
    const lines = [
      JSON.stringify({
        role: 'desktop',
        session: 's1',
        kind: 'sample',
        t: 1000,
        data: {
          trackingHz: 28,
          inputHz: 30,
          inferenceMs: 22,
          frameAgeMs: 26,
          fps: 60,
          phoneJitterMs: 8,
          busy: 4,
          tooOld: 0,
          late: 1,
          timeout: 0,
          error: 0,
          delegate: 'GPU',
          qualityTier: 'high',
        },
      }),
      JSON.stringify({
        role: 'desktop',
        session: 's1',
        kind: 'sample',
        t: 2000,
        data: {
          trackingHz: 20,
          inputHz: 30,
          inferenceMs: 40,
          frameAgeMs: 45,
          fps: 55,
          stalled: true,
          busy: 9,
          phoneStaleFrames: 3,
          delegate: 'GPU',
          qualityTier: 'medium',
        },
      }),
      JSON.stringify({
        role: 'desktop',
        session: 's1',
        kind: 'move',
        t: 2100,
        data: { type: 'dodge', side: 'right' },
      }),
      JSON.stringify({
        role: 'desktop',
        session: 's1',
        kind: 'move',
        t: 2350,
        data: { type: 'dodge', side: 'left' },
      }),
      JSON.stringify({
        role: 'desktop',
        session: 's1',
        kind: 'move',
        t: 2500,
        data: { type: 'dodge', side: 'left' },
      }),
      'not-json-line',
    ].join('\n');

    const report = analyzeDiagLog(lines);
    expect(report.totalRecords).toBe(5);
    expect(report.malformedLines).toBe(1);
    expect(report.sessions).toBe(1);
    expect(report.stalls).toBe(1);
    expect(report.metrics.trackingHz.median).toBe(24);
    expect(report.metrics.inferenceMs.max).toBe(40);
    expect(report.drops.busy).toBe(9);
    expect(report.drops.phoneStaleFrames).toBe(3);
    expect(report.moves.counts).toEqual({ 'dodge:right': 1, 'dodge:left': 2 });
    expect(report.moves.rapidDodgeReversals).toHaveLength(1);
    expect(report.moves.rapidDoubles).toHaveLength(1);

    const text = formatSummary(report);
    expect(text).toContain('MotionPlay DIAG_LOG summary');
    expect(text).toContain('Rapid dodge reversals (<450 ms): 1');
    expect(text).toContain('Rapid repeats (<350 ms): 1');
  });
});
