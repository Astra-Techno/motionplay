// @vitest-environment jsdom
/** The real-looking player: his body is whole, stands on the floor and moves as the joints say. */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { BodyState } from '@mp/game-kit';
import { arena } from '../../apps/web/src/games/wall-volley/arena';
import { parsePerson } from '../../apps/web/src/games/wall-volley/person';
import { volleyPlayer } from '../../apps/web/src/games/wall-volley/player';
import { NO_POSE } from '../../apps/web/src/games/wall-volley/poses';
import { Rally, playerScale } from '../../apps/web/src/games/wall-volley/rally';
import { shirts } from '../../apps/web/src/games/wall-volley/shirts';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { fakeStage, noCanvas } from './helpers/nullStage';

const art = resolve(__dirname, '../../apps/web/src/games/wall-volley/art');
const bin = readFileSync(art + '/person.bin');
const load = () => parsePerson(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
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
  standing: {},
  'both hands up': {
    leftElbow: [-0.33, 0.72, 0.12],
    rightElbow: [0.33, 0.72, 0.12],
    leftWrist: [-0.12, 0.95, 0.16],
    rightWrist: [0.12, 0.95, 0.16],
  },
  'arms together in front': {
    leftElbow: [-0.12, 0.24, 0.3],
    rightElbow: [0.12, 0.24, 0.3],
    leftWrist: [-0.03, 0.12, 0.52],
    rightWrist: [0.03, 0.12, 0.52],
  },
  'arms out to the sides': {
    leftElbow: [-0.45, 0.5, 0],
    rightElbow: [0.45, 0.5, 0],
    leftWrist: [-0.7, 0.5, 0.02],
    rightWrist: [0.7, 0.5, 0.02],
  },
  'one knee up': { rightKnee: [0.14, -0.15, 0.34], rightAnkle: [0.14, -0.5, 0.4] },
  squatting: {
    leftKnee: [-0.24, -0.12, 0.36],
    rightKnee: [0.24, -0.12, 0.36],
    leftAnkle: [-0.2, -0.45, 0.08],
    rightAnkle: [0.2, -0.45, 0.08],
  },
};
const body = (change: Record<string, P>, state: Partial<BodyState> = {}) =>
  ({
    present: true,
    drop: 0,
    rise: 0,
    lean: 0,
    airborne: false,
    joints: null,
    skeleton: {
      joints: Object.fromEntries(
        Object.entries({ ...stand, ...change }).map(([k, [x, y, z]]) => [
          k,
          { x, y, z, visible: true },
        ]),
      ),
      face: { x: 0, y: 0, z: 1 },
    },
    ...state,
  }) as unknown as BodyState;

function character() {
  const stage = fakeStage(true);
  const p = volleyPlayer(stage, null, load());
  const show = (player: BodyState) => {
    for (let i = 0; i < 60; i++)
      p.update({
        dt: 1 / 60,
        clock: i / 60,
        x: 0,
        ball: { x: 0, y: 2, z: 6 },
        last: { shot: null, age: 9 },
        held: { set: false, bump: false, dig: false },
        player,
        coming: { shot: null, in: Infinity },
        missAge: 9,
        cheerAge: 9,
        celebrate: false,
      });
    p.root.computeWorldMatrix(true);
    for (const n of p.root.getChildTransformNodes(false)) n.computeWorldMatrix(true);
  };
  const at = (bone: string) =>
    stage.scene
      .getTransformNodeByName('wv bone ' + bone)!
      .getAbsolutePosition()
      .clone();
  return { stage, p, show, at };
}
const way = (a: Vector3, b: Vector3) => b.subtract(a).normalize();

describe("Wall Volley's real-looking player", () => {
  it('is small enough for a TV and complete', () => {
    const d = load();
    const triangles = d.parts
      .filter((p) => p.name !== 'shade')
      .reduce((n, p) => n + p.indices.length / 3, 0);
    expect(triangles).toBeLessThan(23_000);
    expect(d.parts.map((p) => p.name)).toEqual(['body', 'hair', 'jersey', 'shade']);
    const pictures = ['person.webp', 'person-shirt.webp', 'person.bin'];
    const bytes = pictures.reduce((n, f) => n + readFileSync(art + '/' + f).byteLength, 0);
    expect(bytes).toBeLessThan(1_300_000);
    for (const p of d.parts) {
      expect(p.bones.every((b) => b < d.bones.length)).toBe(true);
      expect(p.indices.every((i) => i < p.positions.length / 3)).toBe(true);
      for (let i = 0; i < p.weights.length; i += 4)
        expect(
          p.weights[i]! + p.weights[i + 1]! + p.weights[i + 2]! + p.weights[i + 3]!,
        ).toBeCloseTo(1);
    }
    expect(d.tall).toBeGreaterThan(1.7);
    expect(d.tall).toBeLessThan(1.85);
  });

  it('faces outwards the way Babylon draws front faces', () => {
    for (const p of load().parts) {
      if (p.name === 'shade') continue;
      const computed: number[] = [];
      VertexData.ComputeNormals([...p.positions], [...p.indices], computed);
      let agree = 0;
      for (let i = 0; i < p.normals.length; i += 3)
        if (
          computed[i]! * p.normals[i]! +
            computed[i + 1]! * p.normals[i + 1]! +
            computed[i + 2]! * p.normals[i + 2]! >
          0
        )
          agree++;
      expect(agree / (p.normals.length / 3), p.name).toBeGreaterThan(0.95);
    }
  });

  it.each(Object.entries(poses))(
    '%s: limbs, feet and palms are where they belong',
    (name, pose) => {
      const { p, show, at } = character();
      show(body(pose));
      const want = { ...stand, ...pose };
      const wanted = (a: string, b: string) =>
        way(Vector3.FromArray([...want[a]!]), Vector3.FromArray([...want[b]!]));
      for (const [side, s] of [
        ['left', 'L'],
        ['right', 'R'],
      ] as const) {
        const upper = way(at('biceps' + s), at('fore' + s));
        const fore = way(at('fore' + s), at('hand' + s));
        expect(
          Vector3.Dot(upper, wanted(side + 'Shoulder', side + 'Elbow')),
          side + ' upper arm',
        ).toBeGreaterThan(0.94);
        expect(
          Vector3.Dot(fore, wanted(side + 'Elbow', side + 'Wrist')),
          side + ' forearm',
        ).toBeGreaterThan(0.94);
        const thigh = way(at('thigh' + s), at('shin' + s));
        expect(
          Vector3.Dot(thigh, wanted(side + 'Hip', side + 'Knee')),
          side + ' leg',
        ).toBeGreaterThan(0.93);
        // The knuckles are what the ball is told about.
        const h = p.hands()![side];
        expect(Vector3.Distance(new Vector3(h.x, h.y, h.z), at('grip' + s))).toBeLessThan(0.01);
      }
      const d = load();
      const soles = ['footL', 'footR'].map((b) => at(b).y / playerScale - d.ankle);
      expect(Math.min(...soles)).toBeGreaterThan(-0.03);
      expect(Math.min(...soles)).toBeLessThan(0.08);
      if (name === 'one knee up') expect(soles[1]! - soles[0]!).toBeGreaterThan(0.2);
      expect(at('head').y).toBeGreaterThan(at('armL').y);
      if (name === 'both hands up') expect(p.hands()!.both.y).toBeGreaterThan(at('head').y);
    },
  );

  it('jumps when the player jumps', () => {
    const { show, at } = character();
    show(body({}));
    const floor = at('footL').y;
    show(body({}, { airborne: true, rise: 0.4 }));
    expect(at('footL').y).toBeGreaterThan(floor + 0.15);
  });

  it.each([false, true])(
    'plays a round, feet on the floor (low detail: %s)',
    { timeout: 60_000 },
    (low) => {
      const stage = fakeStage(low);
      const view = arena(stage, { person: load() });
      const r = new Rally(seededRandom(5), (e, at) => view.signal(e, at));
      const foot = ['footL', 'footR'].map((b) =>
        stage.scene.getTransformNodeByName('wv bone ' + b)!,
      );
      const ankle = load().ankle * playerScale;
      let highest = 0;
      for (let i = 0; i < 60 * 40; i++) {
        r.steer(r.arrival.x);
        if (r.phase === 'incoming' && r.timeToContact < 0.3)
          r.show(
            r.height === 'low' ? 'dig' : r.height === 'mid' ? 'bump' : i % 2 ? 'set' : 'smash',
          );
        r.advance(1 / 60);
        if (i % 400 === 0) view.wear({ shirt: (i / 400) % shirts.length, number: 1 + i / 400 });
        view.draw(r, 1 / 60, NO_POSE, null);
        if (i % 3) continue;
        stage.scene.render();
        const y = foot.map((n) => n.getAbsolutePosition().y - ankle);
        expect(Math.min(...y)).toBeGreaterThan(-0.06);
        highest = Math.max(highest, Math.min(...y));
      }
      // He springs up for sets and spikes, and no turn goes wrong on the way.
      expect(highest).toBeGreaterThan(0.1);
      expect(highest).toBeLessThan(0.9);
      for (const n of stage.scene.transformNodes) {
        const q = n.rotationQuaternion;
        if (q) expect([q.x, q.y, q.z, q.w].every(Number.isFinite), n.name).toBe(true);
      }
      stage.scene.dispose();
      stage.engine.dispose();
    },
  );
});
