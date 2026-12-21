import { describe, expect, it } from 'vitest';
import { MirrorRound, pawsUp } from '../../apps/web/src/games/animal-mirror/rules';
import type { BodyState } from '@mp/game-kit';

describe('Animal Mirror', () => {
  it('transforms every 30 seconds and stays on dragon through the final tick', () => {
    const r = new MirrorRound();
    for (const i of [0, 1, 2]) {
      expect(r.animal).toBe(i);
      r.tick(29999, false);
      expect(r.animal).toBe(i);
      r.tick(1, false);
    }
    expect(r.animal).toBe(2);
  });
  it('awards one hit per prompt and a bonus on the third consecutive hit', () => {
    const r = new MirrorRound();
    const dodge = (side: 'left' | 'right') =>
      r.move({ type: 'dodge', side, sequence: 1, timestampMs: 0 });
    expect(dodge('right')).toBe(0);
    expect(dodge('left')).toBe(1);
    expect(dodge('left')).toBe(0);
    r.tick(5000, false);
    expect(dodge('right')).toBe(1);
    r.tick(5000, false);
    expect(r.tick(100, true)).toBe(0);
    expect(r.tick(40, true)).toBe(3);
    expect(r.tick(90, true)).toBe(0);
    r.tick(5000, false);
    r.tick(5000, false);
    expect(r.streak).toBe(0);
  });
  it('requires two visible wrists above their own shoulders', () => {
    const shoulder = { x: 100, y: 300, visible: true };
    const wrist = { ...shoulder, y: 150 };
    const pose = {
      hint: 'ok',
      joints: {
        leftShoulder: shoulder,
        rightShoulder: shoulder,
        leftWrist: wrist,
        rightWrist: { ...wrist },
      },
    };
    const test = () => pawsUp(pose as unknown as BodyState);
    expect(test()).toBe(true);
    pose.joints.rightWrist.visible = false;
    expect(test()).toBe(false);
    pose.joints.rightWrist = { ...wrist, y: 301 };
    expect(test()).toBe(false);
  });
});
