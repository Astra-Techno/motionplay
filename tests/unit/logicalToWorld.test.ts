import { describe, expect, it } from 'vitest';
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  logicalToWorld,
  orthoExtentsFor,
  worldToLogical,
} from '../../packages/game-kit/src/stage/logicalToWorld';

describe('logicalToWorld', () => {
  it('maps the centre to the world origin', () => {
    expect(logicalToWorld(640, 360)).toEqual({ x: 0, y: 0 });
  });

  it('maps corners with +y up', () => {
    expect(logicalToWorld(0, 0)).toEqual({ x: -WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
    expect(logicalToWorld(LOGICAL_WIDTH, LOGICAL_HEIGHT)).toEqual({
      x: WORLD_WIDTH / 2,
      y: -WORLD_HEIGHT / 2,
    });
  });

  it('is 16 x 9 world units', () => {
    expect(WORLD_WIDTH).toBe(16);
    expect(WORLD_HEIGHT).toBe(9);
  });

  it('round-trips', () => {
    for (const [x, y] of [
      [0, 0],
      [123.5, 640.25],
      [1280, 720],
    ] as const) {
      const w = logicalToWorld(x, y);
      const l = worldToLogical(w.x, w.y);
      expect(l.x).toBeCloseTo(x, 9);
      expect(l.y).toBeCloseTo(y, 9);
    }
  });
});

describe('orthoExtentsFor', () => {
  it('fits exactly at 16:9', () => {
    expect(orthoExtentsFor(1920, 1080)).toEqual({ left: -8, right: 8, top: 4.5, bottom: -4.5 });
  });

  it('widens for ultrawide canvases and keeps the play space inside', () => {
    const e = orthoExtentsFor(2560, 1080);
    expect(e.top).toBe(4.5);
    expect(e.right).toBeGreaterThan(8);
    expect(e.left).toBe(-e.right);
  });

  it('grows vertically for tall canvases', () => {
    const e = orthoExtentsFor(800, 1200);
    expect(e.right).toBe(8);
    expect(e.top).toBeGreaterThan(4.5);
  });

  it('falls back to 16:9 for a zero-size canvas', () => {
    expect(orthoExtentsFor(0, 0).right).toBe(8);
  });
});
