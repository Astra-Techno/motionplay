// @vitest-environment jsdom
/** The character on the TV copies the real player: its limbs point where theirs do. */
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { BodyState } from '@mp/game-kit';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseModel } from '../../apps/web/src/games/wall-volley/model';
import { volleyPlayer } from '../../apps/web/src/games/wall-volley/player';
import { fakeStage, noCanvas } from './helpers/nullStage';

const bin = readFileSync(resolve(__dirname, '../../apps/web/src/games/wall-volley/art/player.bin'));
beforeAll(noCanvas);

type P = readonly [x: number, y: number, z: number];
const stand: Record<string, P> = {
  leftShoulder: [-0.17, 0.5, 0],
  rightShoulder: [0.17, 0.5, 0],
  leftElbow: [-0.2, 0.22, 0],
  rightElbow: [0.2, 0.22, 0],
  leftWrist: [-0.22, -0.03, 0.05],
  rightWrist: [0.22, -0.03, 0.05],
  leftHip: [-0.1, 0, 0],
  rightHip: [0.1, 0, 0],
  leftKnee: [-0.11, -0.42, 0.02],
  rightKnee: [0.11, -0.42, 0.02],
  leftAnkle: [-0.12, -0.82, 0],
  rightAnkle: [0.12, -0.82, 0],
};
const poses: Record<string, Record<string, P>> = {
  'one hand up': { rightElbow: [0.42, 0.55, 0.02], rightWrist: [0.4, 0.82, 0.05] },
  'both hands up': {
    leftElbow: [-0.33, 0.72, 0.12],
    rightElbow: [0.33, 0.72, 0.12],
    leftWrist: [-0.12, 0.95, 0.16],
    rightWrist: [0.12, 0.95, 0.16],
  },
  'leaning to the right': {
    leftShoulder: [0.05, 0.5, 0],
    rightShoulder: [0.36, 0.38, 0],
    leftElbow: [-0.05, 0.74, 0],
    rightElbow: [0.5, 0.15, 0],
    leftWrist: [0.12, 0.95, 0],
    rightWrist: [0.45, -0.08, 0.05],
  },
  'one knee up': { rightKnee: [0.14, -0.15, 0.34], rightAnkle: [0.14, -0.5, 0.4] },
  squatting: {
    leftKnee: [-0.24, -0.12, 0.36],
    rightKnee: [0.24, -0.12, 0.36],
    leftAnkle: [-0.2, -0.45, 0.08],
    rightAnkle: [0.2, -0.45, 0.08],
    leftShoulder: [-0.17, 0.45, 0.18],
    rightShoulder: [0.17, 0.45, 0.18],
  },
};
function body(change: Record<string, P>, state: Partial<BodyState> = {}, hidden: string[] = []) {
  const joints = Object.fromEntries(
    Object.entries({ ...stand, ...change }).map(([k, [x, y, z]]) => [
      k,
      { x, y, z, visible: !hidden.includes(k) },
    ]),
  );
  return {
    present: true,
    drop: 0,
    rise: 0,
    lean: 0,
    airborne: false,
    joints: null,
    skeleton: { joints, face: { x: 0, y: 0, z: 1 } },
    ...state,
  } as unknown as BodyState;
}
function character() {
  const stage = fakeStage(true);
  const p = volleyPlayer(
    stage,
    parseModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)),
  );
  const show = (player: BodyState | null, seconds = 1) => {
    for (let i = 0; i < seconds * 60; i++)
      p.update({
        dt: 1 / 60,
        clock: i / 60,
        x: 0,
        ball: { x: 0, y: 2, z: 5 },
        last: { shot: null, age: 9 },
        held: { set: false, bump: false, dig: false },
        player,
        coming: { shot: null, in: Infinity },
        missAge: Infinity,
        cheerAge: Infinity,
        celebrate: false,
      });
    p.root.computeWorldMatrix(true);
    for (const n of p.root.getChildTransformNodes(false)) n.computeWorldMatrix(true);
  };
  const at = (name: string) => stage.scene.getTransformNodeByName(name)!.getAbsolutePosition();
  return { p, show, at };
}
const direction = (a: Vector3, b: Vector3) => b.subtract(a).normalize();
const wanted = (pose: Record<string, P>, a: string, b: string) => {
  const p = { ...stand, ...pose };
  return Vector3.FromArray([0, 1, 2].map((i) => p[b]![i]! - p[a]![i]!)).normalize();
};

describe('the character copies the player', () => {
  it.each(Object.entries(poses))('%s', (name, pose) => {
    const { show, at } = character();
    show(body(pose));
    for (const side of ['left', 'right']) {
      const upper = direction(at(side + ' shoulder'), at(side + ' elbow'));
      expect(
        Vector3.Dot(upper, wanted(pose, side + 'Shoulder', side + 'Elbow')),
        side + ' arm',
      ).toBeGreaterThan(0.95);
      const thigh = direction(at(side + ' hip'), at(side + ' knee'));
      expect(
        Vector3.Dot(thigh, wanted(pose, side + 'Hip', side + 'Knee')),
        side + ' leg',
      ).toBeGreaterThan(0.93);
    }
    // At least one foot stands on the floor, none under it.
    const feet = [at('left ankle').y, at('right ankle').y];
    expect(Math.min(...feet)).toBeGreaterThan(0.05);
    expect(Math.min(...feet)).toBeLessThan(0.25);
    if (name === 'one knee up') expect(feet[1]! - feet[0]!).toBeGreaterThan(0.2);
  });

  it('goes down with a squat also when the legs are out of the picture, and jumps', () => {
    const { p, show, at } = character();
    show(body({}));
    const high = at('head').y;
    const legs = ['leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'];
    show(body({}, { drop: 0.5 }, legs));
    expect(at('head').y).toBeLessThan(high - 0.25);
    show(body({}, { airborne: true, rise: 0.4 } as Partial<BodyState>));
    expect(at('left ankle').y).toBeGreaterThan(0.25);
    expect(p.hands()).not.toBeNull();
  });

  it('knows where the hands are, and the one that swings', () => {
    const { p, show } = character();
    show(body(poses['one hand up']!));
    const h = p.hands()!;
    expect(h.lead.y).toBeGreaterThan(h.both.y + 0.3);
    expect(h.lead.x).toBeGreaterThan(0.2);
    show(null);
    expect(p.hands()).toBeNull();
  });
});
