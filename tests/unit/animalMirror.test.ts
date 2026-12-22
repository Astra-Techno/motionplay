import { describe, expect, it } from 'vitest';
import { MirrorRound, pawsUp, roundMs } from '../../apps/web/src/games/animal-mirror/rules';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import type { BodyState } from '@mp/game-kit';

function pose(timestampMs: number, up: boolean): BodyState {
  const shoulder = { x: 100, y: 300, visible: true };
  const wrist = { ...shoulder, y: up ? 150 : 350 };
  return {
    ...NO_BODY,
    timestampMs,
    hint: 'ok',
    joints: {
      leftShoulder: shoulder,
      rightShoulder: shoulder,
      leftWrist: wrist,
      rightWrist: wrist,
    } as BodyState['joints'],
  };
}

describe('Animal Mirror', () => {
  it('transforms every 30 seconds and stays on dragon through the final tick', () => {
    const r = new MirrorRound(false);
    expect(roundMs).toBe(90000);
    for (const i of [0, 1, 2]) {
      expect(r.animal).toBe(i);
      const boundary = roundMs - (i + 1) * 30000;
      r.tick(boundary + 1, NO_BODY);
      expect(r.animal).toBe(i);
      r.tick(boundary, NO_BODY);
    }
    expect(r.animal).toBe(2);
    expect(r.progress).toBe(1);
  });
  it('keeps all 18 prompts in sync with the session during 250 ms render stalls', () => {
    const runtime = new GameRuntime({ roundSeconds: roundMs / 1000 }, { instantKeyboard: true });
    const r = new MirrorRound(false);
    const seen = new Set<number>();
    runtime.onFrame((_, p) => {
      r.tick(runtime.getView().remainingMs, p);
      seen.add(r.slot);
    });
    runtime.requestStart();
    const player = { ...NO_BODY, hint: 'ok' as const };
    runtime.tick(player, 0);
    for (let i = 0; i < 6000; i++) {
      if (runtime.tick(player, i % 100 === 0 ? 250 : 16).phase === 'finished') break;
    }
    expect(runtime.getView().remainingMs).toBe(0);
    expect(seen.size).toBe(18);
    expect(r.progress).toBeGreaterThan(0.95);
  });
  it('awards one hit per prompt and a bonus on the third consecutive hit', () => {
    const r = new MirrorRound(true);
    const dodge = (side: 'left' | 'right') =>
      r.move({ type: 'dodge', side, sequence: 1, timestampMs: 0 });
    expect(dodge('right')).toBe(0);
    expect(dodge('left')).toBe(1);
    expect(dodge('left')).toBe(0);
    r.tick(85000, NO_BODY);
    expect(dodge('right')).toBe(1);
    r.tick(80000, pose(0, false));
    expect(r.tick(79950, pose(50, true))).toBe(0);
    expect(r.tick(79811, pose(189, true))).toBe(0);
    expect(r.tick(79810, pose(190, true))).toBe(3);
    expect(r.tick(79720, pose(280, true))).toBe(0);
    r.tick(75000, NO_BODY);
    r.tick(70000, NO_BODY);
    expect(r.streak).toBe(0);
  });
  it('keeps camera instructions through a dropout and reserves F for the keyboard', () => {
    const camera = new MirrorRound(true);
    const keyboard = new MirrorRound(false);
    const punch = {
      type: 'punch',
      hand: 'left',
      direction: 'forward',
      sequence: 1,
      timestampMs: 150,
    } as const;
    camera.tick(80000, NO_BODY);
    expect(camera.prompt).toBe('Both paws up!');
    expect(camera.move(punch)).toBe(0);
    camera.tick(79900, pose(100, false));
    expect(camera.prompt).toBe('Both paws up!');
    keyboard.tick(80000, NO_BODY);
    expect(keyboard.prompt).toBe('Press F');
    expect(keyboard.move(punch)).toBe(1);
  });
  it('does not count a held camera frame or bridge a gap in samples', () => {
    const r = new MirrorRound(true);
    r.tick(80000, pose(0, false));
    const held = pose(50, true);
    for (let ms = 50; ms <= 400; ms += 10) expect(r.tick(80000 - ms, held)).toBe(0);
    expect(r.tick(79550, pose(450, true))).toBe(0);
    expect(r.tick(79480, pose(520, true))).toBe(0);
    expect(r.tick(79410, pose(590, true))).toBe(1);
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
