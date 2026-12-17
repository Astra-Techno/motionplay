import { describe, expect, it } from 'vitest';
import * as core from '@mp/motion-core';

describe('public API', () => {
  it('exports the core building blocks', () => {
    for (const name of [
      'defaultMotionConfig',
      'OneEuroFilter',
      'OneEuroFilter2D',
      'predictAhead',
      'AimFilter',
      'createAimPipeline',
      'createHandTracking',
      'GestureFSM',
      'HandIdentityTracker',
      'CalibrationFlow',
    ]) {
      expect(core).toHaveProperty(name);
    }
    expect(core.defaultMotionConfig.aim.oneEuro.minCutoffHz).toBeGreaterThan(0);
  });
});
