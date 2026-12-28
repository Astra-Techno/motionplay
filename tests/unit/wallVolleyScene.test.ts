// @vitest-environment jsdom
/**
 * Builds the Wall Volley arena on Babylon's NullEngine (no GPU) and plays rounds through it, so a
 * mistake in the scene code (a missing mesh, a bad quaternion, a value used before it is set)
 * shows up here rather than on the TV. It checks that the scene runs, not how it looks.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { arena } from '../../apps/web/src/games/wall-volley/arena';
import { Rally, perfectShot, wallZ, type Effect } from '../../apps/web/src/games/wall-volley/rally';
import { NO_POSE } from '../../apps/web/src/games/wall-volley/poses';
import { PARTS, parseModel } from '../../apps/web/src/games/wall-volley/model';
import { parsePerson } from '../../apps/web/src/games/wall-volley/person';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Ray } from '@babylonjs/core/Culling/ray';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fakeStage, noCanvas } from './helpers/nullStage';

const bin = readFileSync(resolve(__dirname, '../../apps/web/src/games/wall-volley/art/player.bin'));
const loadModel = () =>
  parseModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const personBin = readFileSync(
  resolve(__dirname, '../../apps/web/src/games/wall-volley/art/person.bin'),
);
const loadPerson = () =>
  parsePerson(
    personBin.buffer.slice(personBin.byteOffset, personBin.byteOffset + personBin.byteLength),
  );

beforeAll(noCanvas);

describe("The sculpted player (now cricket's)", () => {
  it('has every part of the rig, within the triangle budget', () => {
    const m = loadModel();
    expect(new Set(m.pieces.map((p) => p.part))).toEqual(new Set(PARTS));
    expect(m.triangles).toBeLessThan(28_000);
    expect(bin.byteLength).toBeLessThan(360_000);
    // One mesh per joint (plus the eyes and the number): few draw calls matter most on a TV.
    expect(m.pieces.length).toBeLessThanOrEqual(PARTS.length + 2);
    // Head above shoulders above hips above knees, feet on the floor.
    expect(m.rig.head[1]).toBeGreaterThan(m.rig.upper_r[1]);
    expect(m.rig.upper_r[1]).toBeGreaterThan(m.rig.pelvis[1]);
    expect(m.rig.pelvis[1]).toBeGreaterThan(m.rig.shin_r[1]);
    expect(m.rig.upper_r[0]).toBeGreaterThan(0);
    const shoes = m.pieces.filter((p) => p.part === 'foot_r');
    const lowest = Math.min(
      ...shoes.flatMap((p) => [...p.positions].filter((_, i) => i % 3 === 1)),
    );
    expect(m.rig.foot_r[1] + lowest).toBeCloseTo(0, 1);
  });
  it('faces outwards the way Babylon draws front faces', () => {
    const m = loadModel();
    for (const piece of m.pieces) {
      const computed: number[] = [];
      VertexData.ComputeNormals([...piece.positions], [...piece.indices], computed);
      let agree = 0;
      for (let i = 0; i < piece.normals.length; i += 3)
        if (
          computed[i]! * piece.normals[i]! +
            computed[i + 1]! * piece.normals[i + 1]! +
            computed[i + 2]! * piece.normals[i + 2]! >
          0
        )
          agree++;
      expect(agree / (piece.normals.length / 3), piece.part + ' ' + piece.mat).toBeGreaterThan(0.9);
    }
  });
  it('faces the wall: the face is on the +z side and the numbers on back and chest', () => {
    const m = loadModel();
    const eye = m.pieces.find((p) => p.mat === 'gloss')!;
    const depths = (p: typeof eye) => [...p.positions].filter((_, i) => i % 3 === 2);
    expect(Math.min(...depths(eye))).toBeGreaterThan(0.09);
    const number = m.pieces.find((p) => p.mat === 'number')!;
    expect(number.part).toBe('torso');
    expect(Math.min(...depths(number))).toBeLessThan(-0.05);
    expect(Math.max(...depths(number))).toBeGreaterThan(0.05);
    for (const piece of m.pieces) {
      expect(piece.colors.length / 4).toBe(piece.positions.length / 3);
      expect(piece.colors.every((c) => c >= 0 && c <= 1)).toBe(true);
    }
  });
});

describe('Wall Volley scene', () => {
  it.each([false, true])('nothing hides the wall during play (low detail: %s)', (low) => {
    const stage = fakeStage(low);
    const view = arena(stage);
    const r = new Rally(seededRandom(11));
    for (let i = 0; i < 120; i++) view.draw(r, 1 / 60, NO_POSE, null);
    stage.scene.render();
    const eye = stage.camera.position;
    let looks = 0;
    // Every part of the wall above the player's head, from where the camera stands.
    for (let x = -4.4; x <= 4.4; x += 0.55)
      for (let y = 2.6; y <= 5.6; y += 0.5) {
        const to = new Vector3(x, y, wallZ);
        const ray = new Ray(eye, to.subtract(eye).normalize(), 40);
        const hit = stage.scene.pickWithRay(
          ray,
          (m) => m.isEnabled() && m.isVisible && !/^wv (ball|trail)/.test(m.name),
        );
        expect(hit?.pickedPoint?.z ?? 0, `${hit?.pickedMesh?.name} at ${x}, ${y}`).toBeGreaterThan(
          wallZ - 0.6,
        );
        looks++;
      }
    expect(looks).toBeGreaterThan(80);
    stage.scene.dispose();
    stage.engine.dispose();
  });
  it.each([false, true])(
    'builds and plays a round (low detail: %s)',
    { timeout: 60_000 },
    (low) => {
      const stage = fakeStage(low);
      const effects: Effect[] = [];
      const view = arena(stage, { person: low ? null : loadPerson() });
      const r = new Rally(seededRandom(11), (e, at) => {
        effects.push(e);
        view.signal(e, at);
      });
      view.draw(r, 0, NO_POSE, null, true);
      for (let i = 0; i < 60 * 40; i++) {
        r.steer(r.arrival.x);
        if (r.phase === 'incoming' && r.timeToContact < 0.3)
          r.show(i % 300 < 150 ? 'smash' : perfectShot[r.height]);
        if (r.phase === 'incoming' && r.height === 'low') r.show('dig');
        r.advance(1 / 60);
        view.draw(r, 1 / 60, NO_POSE, null);
        stage.scene.render();
      }
      expect(effects).toContain('wall');
      expect(effects).toContain('smash');
      const ball = stage.scene.getMeshByName('wv ball')!;
      expect(Number.isFinite(ball.position.y)).toBe(true);
      const player = stage.scene.getTransformNodeByName('wv player')!;
      expect(Number.isFinite(player.position.x)).toBe(true);
      // Every joint stays a real rotation (no NaN from the pose maths).
      for (const n of stage.scene.transformNodes) {
        const q = n.rotationQuaternion;
        if (q) expect([q.x, q.y, q.z, q.w].every(Number.isFinite), n.name).toBe(true);
      }
      expect(stage.scene.meshes.some((m) => m.name === 'wv person jersey')).toBe(!low);
      // Between rounds: the end pose and the preview camera.
      for (let i = 0; i < 30; i++) view.draw(r, 1 / 60, NO_POSE, null, true);
      stage.scene.dispose();
      stage.engine.dispose();
    },
  );
});
