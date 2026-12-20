import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent';
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent';
import '@babylonjs/core/Helpers/sceneHelpers';
import daylight from './daylight.hdr?url';
export const STEP = 1 / 60;
const timing = { deterministicLockstep: true, timeStep: STEP, lockstepMaxSteps: 8 };
export async function renderer(canvas: HTMLCanvasElement) {
  if (new URLSearchParams(location.search).get('renderer') !== 'webgl') {
    try {
      const { WebGPUEngine } = await import('@babylonjs/core/Engines/webgpuEngine');
      if (await WebGPUEngine.IsSupportedAsync) {
        await import('@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender');
        const gpu = new WebGPUEngine(canvas, { ...timing, antialias: false });
        try {
          await gpu.initAsync();
          return gpu;
        } catch (error) {
          gpu.dispose();
          throw error;
        }
      }
    } catch (error) {
      console.warn('WebGPU failed to initialize', error);
      // A canvas that has acquired a GPU context cannot acquire a GL context.
      const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
      canvas.replaceWith(fresh);
      canvas = fresh;
    }
  }
  const gl = new Engine(canvas, false, { ...timing, stencil: true });
  if (gl.webGLVersion < 2) {
    gl.dispose();
    throw Error('WebGPU or WebGL2 is required');
  }
  return gl;
}
export async function light(scene: Scene) {
  const camera = new FreeCamera('orbit', new Vector3(0, 3, -11), scene);
  camera.minZ = 0.08;
  camera.maxZ = 110;
  camera.fov = 0.89;
  camera.setTarget(new Vector3(0, 1, -5));
  await new Promise<void>((resolve, reject) => {
    const env = new HDRCubeTexture(
      daylight,
      scene,
      256,
      false,
      true,
      false,
      true,
      () => resolve(),
      (msg, err) => reject(err ?? Error(msg)),
    );
    scene.environmentTexture = env;
  });
  scene.environmentIntensity = 0.62;
  scene.createDefaultSkybox(scene.environmentTexture!, true, 95, 0.015);
  const sun = new DirectionalLight('sun', new Vector3(-0.5, -0.82, 0.48).normalize(), scene);
  sun.intensity = 2.6;
  const shadow = new CascadedShadowGenerator(1536, sun);
  shadow.numCascades = 3;
  shadow.shadowMaxZ = 55;
  shadow.stabilizeCascades = true;
  shadow.lambda = 0.7;
  shadow.bias = 0.0004;
  shadow.normalBias = 0.025;
  shadow.usePercentageCloserFiltering = true;
  const ao = new SSAO2RenderingPipeline('occlusion', scene, { ssaoRatio: 0.5, blurRatio: 1 }, [
    camera,
  ]);
  ao.radius = 0.85;
  ao.totalStrength = 1.12;
  ao.samples = 12;
  ao.expensiveBlur = false;
  ao.maxZ = 55;
  const pipe = new DefaultRenderingPipeline('filmic', true, scene, [camera]);
  pipe.imageProcessingEnabled = true;
  const image = scene.imageProcessingConfiguration;
  image.toneMappingEnabled = true;
  image.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  image.exposure = 1.08;
  pipe.bloomEnabled = true;
  pipe.bloomThreshold = 1.12;
  pipe.bloomWeight = 0.16;
  pipe.bloomKernel = 40;
  pipe.fxaaEnabled = true;
  return { camera, shadow };
}
