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

describe('Wall Volley scene', () => {
  it.each([false, true])(
    'builds and plays a round (low detail: %s)',
    { timeout: 60_000 },
    (low) => {
      const stage = fakeStage(low);
      const effects: Effect[] = [];
      const view = arena(stage);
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
      // Between rounds: the end pose and the preview camera.
      for (let i = 0; i < 30; i++) view.draw(r, 1 / 60, NO_POSE, null, true);
      stage.scene.dispose();
      stage.engine.dispose();
    },
  );
});
