/** A stage without a screen, for building a game's scene in a test. */
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { Stage } from '@mp/game-kit';

export function noCanvas(): void {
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
  globalThis.Path2D ??= class {
    ellipse() {}
  } as never;
  HTMLCanvasElement.prototype.getContext = (() => noop) as never;
}

export function fakeStage(low: boolean): Stage {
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
