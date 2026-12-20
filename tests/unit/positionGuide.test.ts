import { describe, expect, it } from 'vitest';
import type { BodyPlacement } from '@mp/motion-core';
import { guideView } from '../../packages/game-kit/src/body/positionGuide';
import { laneFor, laneEdge } from '../../apps/web/src/games/skybound/run';

const at = (x: number, extra: Partial<BodyPlacement> = {}): BodyPlacement => ({
  x,
  home: 0.5,
  unit: 0.2,
  roomLeft: x - 0.07,
  roomRight: 1 - x - 0.07,
  roomTop: 0.2,
  roomBottom: 0.3,
  aspect: 16 / 9,
  ...extra,
});

describe('position guide', () => {
  it('draws the lanes around the standing spot and the player as a dot', () => {
    const v = guideView(at(0.62), null, 0.19);
    expect(v.dot).toBeCloseTo(0.62);
    expect(v.lanes![0]).toBeCloseTo(0.462);
    expect(v.lanes![1]).toBeCloseTo(0.538);
    expect(v).toMatchObject({ level: 'ok', warning: '' });
  });
  it('has no lanes before the standing spot is measured', () => {
    expect(guideView(at(0.5, { home: null, unit: null }), null, 0.19).lanes).toBeNull();
  });
  it('warns before an edge and turns red once the body is cut off', () => {
    expect(guideView(at(0.9), null, 0.19)).toMatchObject({
      level: 'near',
      warning: 'Step to your left, you are at the edge of the camera',
    });
    expect(guideView(at(0.05), null, 0.19)).toMatchObject({
      level: 'out',
      warning: 'Step to your right, you are at the edge of the camera',
    });
    expect(guideView(at(0.5, { roomBottom: -0.01 }), null, 0.19)).toMatchObject({
      level: 'out',
      warning: 'Step back so the camera sees your hips',
    });
    expect(guideView(at(0.5, { roomTop: 0.01 }), null, 0.19).level).toBe('near');
  });
  it('says which way to step back in after the player left the picture', () => {
    expect(guideView(null, at(0.95), 0.19)).toMatchObject({
      level: 'out',
      dot: 0.95,
      warning: 'You left the camera view. Step to your left',
    });
    expect(guideView(null, at(0.04), 0.19).warning).toBe(
      'You left the camera view. Step to your right',
    );
    expect(guideView(null, at(0.5), 0.19).warning).toBe('Come back into the camera view');
    expect(guideView(null, null, 0.19).warning).toBe('Step into the camera view');
  });
});

describe('Skybound lane lines', () => {
  it('sit between the offsets that change lane and the ones that keep it', () => {
    expect(laneFor(laneEdge + 0.06, 0)).toBe(1);
    expect(laneFor(laneEdge - 0.06, 1)).toBe(0);
    expect(laneFor(laneEdge, 0)).toBe(0);
    expect(laneFor(laneEdge, 1)).toBe(1);
  });
});
