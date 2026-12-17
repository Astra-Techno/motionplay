import { describe, expect, it } from 'vitest';
import {
  ORB_EDGE_MARGIN_PX,
  ORB_FIST_SCALE,
  ORB_RADIUS,
  clampOrbToPlayArea,
} from '../../apps/web/src/playground/orbs';

describe('orb size and clamping', () => {
  it('the orb is 60% of the previous 0.5 radius', () => {
    expect(ORB_RADIUS).toBeCloseTo(0.5 * 0.6, 10);
  });

  it('leaves positions well inside the play area untouched', () => {
    expect(clampOrbToPlayArea(640, 360, 1)).toEqual({ x: 640, y: 360 });
  });

  it('keeps the whole orb (radius * scale + margin) on screen at every edge', () => {
    const r = ORB_RADIUS * 80 * 1.05 + ORB_EDGE_MARGIN_PX; // scale 1
    expect(clampOrbToPlayArea(-50, 900, 1)).toEqual({ x: r, y: 720 - r });
    expect(clampOrbToPlayArea(1400, -20, 1)).toEqual({ x: 1280 - r, y: r });
    expect(clampOrbToPlayArea(1280, 720, 1)).toEqual({ x: 1280 - r, y: 720 - r });
  });

  it('keeps a bigger fist orb further from the edge', () => {
    const open = clampOrbToPlayArea(0, 720, 1);
    const fist = clampOrbToPlayArea(0, 720, ORB_FIST_SCALE);
    expect(fist.x).toBeGreaterThan(open.x);
    expect(fist.y).toBeLessThan(open.y);
    expect(fist.y).toBeLessThan(720 - ORB_RADIUS * 80 * ORB_FIST_SCALE);
  });

  it('falls back to the centre for non-finite input', () => {
    expect(clampOrbToPlayArea(NaN, Infinity, 1)).toEqual({ x: 640, y: 360 });
  });
});
