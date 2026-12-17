import { describe, expect, it } from 'vitest';
import { defaultMotionConfig as config } from '../src/config';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../src/types';
import {
  calibrationProfileSchema,
  createDefaultCalibrationProfile,
  mapPalmToLogical,
  profileMatchesSource,
} from '../src/tracking/calibration';

const W = LOGICAL_WIDTH;
const H = LOGICAL_HEIGHT;

describe('default calibration (no forced calibration)', () => {
  it('config.calibration.defaultBounds are sane normalized ranges', () => {
    const { left, right } = config.calibration.defaultBounds;
    for (const b of [left, right]) {
      for (const v of [b.minX, b.maxX, b.minY, b.maxY]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      expect(b.maxX - b.minX).toBeGreaterThanOrEqual(config.calibration.minRangeX);
      expect(b.maxY - b.minY).toBeGreaterThanOrEqual(config.calibration.minRangeY);
    }
    // Mirrored space: the right hand's reach sits to the right of the left hand's.
    expect(right.minX).toBeGreaterThan(left.minX);
    expect(right.maxX).toBeGreaterThan(left.maxX);
    // Symmetric about the centre of the picture.
    expect(left.minX + right.maxX).toBeCloseTo(1);
    expect(left.maxX + right.minX).toBeCloseTo(1);
  });

  it('builds a valid profile for the actual source, with both hands and the default mirror', () => {
    const p = createDefaultCalibrationProfile('webrtc:phone', 16 / 9, 'webrtc');
    expect(calibrationProfileSchema.safeParse(p).success).toBe(true);
    expect(p.sourceId).toBe('webrtc:phone');
    expect(p.mirror).toBe(true);
    expect(profileMatchesSource(p, 'webrtc:phone', 16 / 9)).toBe(true);
    expect(p.hands.left?.bounds).toEqual(config.calibration.defaultBounds.left);
    expect(p.hands.right?.bounds).toEqual(config.calibration.defaultBounds.right);
    expect(p.hands.left?.affine).toBeUndefined();
  });

  it('maps each hand across the whole arena without inversion', () => {
    const p = createDefaultCalibrationProfile('webcam:x', 4 / 3, 'webcam');
    const { right, left } = config.calibration.defaultBounds;
    // Palms are UNMIRRORED source coordinates: mirrored x = 1 - x.
    const at = (hand: 'left' | 'right', mx: number, my: number) =>
      mapPalmToLogical(p, hand, { x: 1 - mx, y: my }, 1)!;
    const near = at('right', right.minX, right.minY);
    expect(near.x).toBeCloseTo(0);
    expect(near.y).toBeCloseTo(0);
    const far = at('right', right.maxX, right.maxY);
    expect(far.x).toBeCloseTo(W);
    expect(far.y).toBeCloseTo(H);
    const mid = at('left', (left.minX + left.maxX) / 2, (left.minY + left.maxY) / 2);
    expect(mid.x).toBeCloseTo(W / 2);
    expect(mid.y).toBeCloseTo(H / 2);
    // Player's hand moving to the player's right (smaller source x) moves the reticle right.
    expect(at('right', 0.7, 0.4).x).toBeGreaterThan(at('right', 0.5, 0.4).x);
    // Outside the default reach clamps to the arena edge.
    expect(at('left', 0.99, 0.99)).toEqual({ x: W, y: H });
  });
});
