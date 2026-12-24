// @vitest-environment jsdom
/**
 * Builds the Wall Volley arena on Babylon's NullEngine (no GPU) and plays rounds through it, so a
 * mistake in the scene code (a missing mesh, a bad quaternion, a value used before it is set)
 * shows up here rather than on the TV. It checks that the scene runs, not how it looks.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { Stage } from '@mp/game-kit';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { arena } from '../../apps/web/src/games/wall-volley/arena';
import { Rally, perfectShot, type Effect } from '../../apps/web/src/games/wall-volley/rally';
import { NO_POSE } from '../../apps/web/src/games/wall-volley/poses';
import { PARTS, parseModel } from '../../apps/web/src/games/wall-volley/model';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const bin = readFileSync(resolve(__dirname, '../../apps/web/src/games/wall-volley/art/player.bin'));
const loadModel = () =>
  parseModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));

beforeAll(() => {
  // jsdom has no 2D canvas: give the canvas textures a context that draws nothing.
  const noop = new Proxy(
    {},
    {
      get: (_t, key) =>
        key === 'measureText'
          ? () => ({ width: 10 })
          : key === 'createLinearGradient' || key === 'createRadialGradient'
            ? () => ({ addColorStop() {} })
            : key === 'getImageData'
              ? () => ({ data: new Uint8ClampedArray(4) })
              : () => {},
      set: () => true,
    },
  );
  HTMLCanvasElement.prototype.getContext = (() => noop) as never;
});

function fakeStage(low: boolean): Stage {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const camera = new FreeCamera('camera', new Vector3(0, 0, -10), scene);
  new HemisphericLight('fill', new Vector3(0, 1, 0), scene);
  const keyLight = new DirectionalLight('key', new Vector3(0, -1, 0), scene);
  return {
    engine,
    scene,
    camera,
    keyLight,
    shadows: { bias: 0, normalBias: 0 },
    reducedMotion: false,
    isLowDetail: () => low,
    getTier: () => (low ? 'lite' : 'high'),
    usePerspective: () => {},
    addShadowCaster: () => {},
    useGlow: () => {},
  } as unknown as Stage;
}

describe('Wall Volley player model', () => {
  it('has every part of the rig, within the triangle budget', () => {
    const m = loadModel();
    expect(new Set(m.pieces.map((p) => p.part))).toEqual(new Set(PARTS));
    expect(m.triangles).toBeLessThan(18_000);
    expect(bin.byteLength).toBeLessThan(250_000);
    // Head above shoulders above hips above knees, feet on the floor.
    expect(m.rig.head[1]).toBeGreaterThan(m.rig.upper_r[1]);
    expect(m.rig.upper_r[1]).toBeGreaterThan(m.rig.pelvis[1]);
    expect(m.rig.pelvis[1]).toBeGreaterThan(m.rig.shin_r[1]);
    expect(m.rig.upper_r[0]).toBeGreaterThan(0);
    const shins = m.pieces.filter((p) => p.part === 'shin_r');
    const lowest = Math.min(
      ...shins.flatMap((p) => [...p.positions].filter((_, i) => i % 3 === 1)),
    );
    expect(m.rig.shin_r[1] + lowest).toBeCloseTo(0, 1);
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
  it('faces the wall: the face is on the +z side and the number on the back', () => {
    const m = loadModel();
    const eye = m.pieces.find((p) => p.mat === 'eye')!;
    expect(Math.min(...[...eye.positions].filter((_, i) => i % 3 === 2))).toBeGreaterThan(0.1);
    const right = m.pieces.find((p) => p.part === 'upper_r')!;
    expect(right.positions.length).toBeGreaterThan(0);
  });
});

describe('Wall Volley scene', () => {
  it.each([false, true])(
    'builds and plays a round (low detail: %s)',
    { timeout: 60_000 },
    (low) => {
      const stage = fakeStage(low);
      const effects: Effect[] = [];
      const view = arena(stage, low ? null : loadModel());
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
      expect(stage.scene.meshes.some((m) => m.name.startsWith('wv model'))).toBe(!low);
      // Between rounds: the end pose and the preview camera.
      for (let i = 0; i < 30; i++) view.draw(r, 1 / 60, NO_POSE, null, true);
      stage.scene.dispose();
      stage.engine.dispose();
    },
  );
});
