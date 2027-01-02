/**
 * Renderer-only stage: engine (WebGPU, WebGL2 fallback; WebGL2 only on TVs
 * and in the TV build), scene, fixed camera over the logical 1280x720 play
 * space, lights, glow, post-processing and the auto-quality loop. No Vue, no
 * DOM besides the canvas.
 */
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import '@babylonjs/core/Layers/effectLayerSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { orthoExtentsFor } from './logicalToWorld';
import {
  createQualityController,
  isLowDetail,
  scalingLevelFor,
  type QualityChange,
  type QualityController,
  type QualitySettings,
  type QualityTier,
} from './quality';
import { SparePower } from './spare';
import { HIGH, looksStrong, Ultra, ULTRA, type PictureTier, type UltraMode } from './ultra';
import { optimiseScene } from './optimise';
import { resolveStageDefaults } from './tvPlatform';

const CAMERA_DISTANCE = 12;
/** Ultra was too much for this computer: the next game does not try it again and blink. */
let ultraTooMuch = false;

export type EngineKind = 'webgpu' | 'webgl2';

export interface StageOptions {
  /**
   * Skip WebGPU and use WebGL2 (e.g. `?renderer=webgl`). Always on for webOS,
   * Tizen and Android TV user agents and in the TV build, whatever is passed.
   */
  forceWebGL?: boolean;
  /** Start quality tier; default 'high', or 'lite' on a TV / in the TV build unless locked. */
  initialTier?: QualityTier;
  /** Keep `initialTier` whatever the frame rate (a graphics setting picked by hand). */
  lockTier?: boolean;
  /** Multisample anti-aliasing on the canvas; default true, off on a TV unless locked. */
  antialias?: boolean;
  /** Reserve GPU time for pose inference on shared graphics hardware. */
  shareWithTracker?: boolean;
  /** The game's own picture goes to the screen as it is: no post-processing on any tier. */
  ownPicture?: boolean;
  /**
   * The picture above the highest setting. Default 'never'. 'measured' is only tried on a computer
   * that looks strong, never in a TV's browser or in the Android app.
   */
  ultra?: UltraMode;
  /** Runs inside the Android app: a TV box, a tablet or a phone. */
  inApp?: boolean;
  /** Reduce motion: no bloom pulsing, softer glow. */
  reducedMotion?: boolean;
}

export interface Stage {
  readonly engine: AbstractEngine;
  readonly engineKind: EngineKind;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  readonly quality: QualityController;
  readonly glow: GlowLayer;
  readonly keyLight: DirectionalLight;
  readonly shadows: ShadowGenerator;
  readonly reducedMotion: boolean;
  /** Frames rendered since creation. */
  getFrames(): number;
  /** Smoothed render frames per second. */
  getFps(): number;
  getTier(): QualityTier;
  /** Tier, warm-up/loading state and the reason of the last tier change (HUD diagnostics). */
  getQualityInfo(): {
    tier: PictureTier;
    warm: boolean;
    change: QualityChange | null;
    locked: boolean;
  };
  /** True on the low and TV tiers: leave out optional extras (spray, light shafts, far props). */
  isLowDetail(): boolean;
  /**
   * True while this device has power left for live light on top of the highest setting: soft
   * shadows, mirrors, corner shading. Tried only once everything runs smoothly, and gone for good
   * when pictures or body readings suffer. "Full detail" picked by hand has it from the start.
   */
  hasSparePower(): boolean;
  /** True while the picture is above the highest setting (see `ultra.ts`): room for more sparks. */
  isUltra(): boolean;
  /**
   * Whether this game wants the glow layer (default on). The TV tier keeps it
   * off either way. Use this rather than `glow.isEnabled`, which the kit owns.
   */
  useGlow(on: boolean): void;
  /** True while assets/physics load: the quality controller ignores those frames. */
  setLoading(loading: boolean): void;
  /** A round runs: a setting that was too much for this device is not tried again meanwhile. */
  setInRound(on: boolean): void;
  /** Resolves once the scene can be drawn whole: its programs and pictures are there, or time is up. */
  whenDrawn(maxMs: number): Promise<void>;
  /** Register a mesh to cast shadows (used on the high tier only). */
  addShadowCaster(mesh: Mesh): void;
  /** Per-frame callback with the frame delta in ms; runs before rendering. */
  onFrame(callback: (dtMs: number) => void): () => void;
  /** Tracker rate feeds the quality controller (null when no tracking). */
  setTrackingHz(hz: number | null): void;
  /**
   * The body tracker on this device falls behind: draw at most this many frames a second, on the
   * lightest tier, from now on.
   */
  giveWay(maxFps: number): void;
  /** 3D view with depth. At z = 0 it still shows the same 16 x 9 units. */
  usePerspective(): void;
  resize(): void;
  dispose(): void;
}

async function createEngine(
  canvas: HTMLCanvasElement,
  forceWebGL: boolean,
  antialias: boolean,
): Promise<{ engine: AbstractEngine; kind: EngineKind }> {
  if (!forceWebGL) {
    try {
      const { WebGPUEngine } = await import('@babylonjs/core/Engines/webgpuEngine');
      if (await WebGPUEngine.IsSupportedAsync) {
        // The stencil as in WebGL2 below: cricket's shadows darken a point only once with it.
        const gpu = new WebGPUEngine(canvas, { antialias, stencil: true });
        await gpu.initAsync();
        return { engine: gpu, kind: 'webgpu' };
      }
    } catch (err) {
      console.warn('[stage] WebGPU unavailable, falling back to WebGL2:', err);
    }
  }
  return {
    engine: new Engine(canvas, antialias, {
      preserveDrawingBuffer: false,
      stencil: true,
      // A TV gets the picture memory back at once, not when it next cleans up.
      loseContextOnDispose: true,
    }),
    kind: 'webgl2',
  };
}

export async function createStage(
  canvas: HTMLCanvasElement,
  opts: StageOptions = {},
): Promise<Stage> {
  // A TV never attempts WebGPU and defaults to the lite tier, even if the
  // caller forgot to ask (see tvPlatform.ts).
  const defaults = resolveStageDefaults(
    opts,
    typeof navigator === 'undefined' ? '' : navigator.userAgent,
  );
  const { engine, kind } = await createEngine(canvas, defaults.forceWebGL, defaults.antialias);
  const reducedMotion = opts.reducedMotion ?? false;
  // Babylon offers the canvas to the keyboard. On a TV the web view then puts the remote's focus on
  // the whole picture, and it is gone from the buttons.
  engine.canvasTabIndex = -1;
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.04, 0.05, 0.12, 1);
  scene.ambientColor = new Color3(0.2, 0.2, 0.3);

  // Fixed orthographic camera looking along +z at the play space (world origin = centre).
  const camera = new FreeCamera('stage-camera', new Vector3(0, 0, -CAMERA_DISTANCE), scene);
  camera.setTarget(Vector3.Zero());
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.minZ = 0.1;
  camera.maxZ = 40;

  const fill = new HemisphericLight('fill', new Vector3(0, 1, -0.6), scene);
  fill.intensity = 0.7;
  fill.groundColor = new Color3(0.1, 0.1, 0.2);
  const keyLight = new DirectionalLight('key', new Vector3(-0.4, -0.8, 0.6), scene);
  keyLight.position = new Vector3(6, 10, -8);
  keyLight.intensity = 1.1;
  keyLight.shadowMinZ = 1;
  keyLight.shadowMaxZ = 40;
  const shadows = new ShadowGenerator(HIGH.shadowMap, keyLight);
  shadows.useBlurExponentialShadowMap = true;
  shadows.blurKernel = 16;
  shadows.darkness = 0.55;

  const glow = new GlowLayer('glow', scene, { blurKernelSize: 24 });
  glow.intensity = reducedMotion ? 0.5 : 0.8;
  /** The game's wish; the tier can still keep the layer off. */
  let glowWanted = true;

  // Made only on tiers with post-processing. The TV tier renders straight to the
  // screen: no half-float target and no full-screen passes. Disposing the
  // pipeline hands image processing (tone mapping, contrast) back to the materials.
  let pipeline: DefaultRenderingPipeline | null = null;
  function makePipeline(): DefaultRenderingPipeline {
    const p = new DefaultRenderingPipeline('pipeline', true, scene, [camera]);
    p.bloomThreshold = 0.75;
    p.bloomWeight = reducedMotion ? 0.25 : 0.4;
    p.bloomKernel = 48;
    p.bloomScale = 0.5;
    return p;
  }

  if (opts.shareWithTracker) engine.maxFPS = 60;
  const quality = createQualityController({
    initial: defaults.initialTier,
    locked: opts.lockTier ?? false,
  });
  const spare = new SparePower((opts.lockTier ?? false) && defaults.initialTier === 'high');
  const ultra = new Ultra(ultraHere());
  function ultraHere(): UltraMode {
    const wanted = opts.ultra ?? 'never';
    if (wanted !== 'measured') return wanted;
    const asked = engine as { getInfo?: () => { readonly renderer?: string } };
    const chip = asked.getInfo?.().renderer ?? '';
    const { hardwareConcurrency: cores, deviceMemory } = navigator as { deviceMemory?: number } & {
      hardwareConcurrency: number;
    };
    const small = opts.inApp === true || /android|iphone|ipad/i.test(navigator.userAgent);
    const computer = { engine: kind, chip, memory: deviceMemory ?? null, cores: cores || 0, small };
    return !ultraTooMuch && looksStrong(computer) ? 'measured' : 'never';
  }
  let trackingHz: number | null = null;
  const frameCallbacks = new Set<(dtMs: number) => void>();
  let frames = 0;
  let fps = 60;
  let disposed = false;
  /**
   * A new size empties the canvas. Done after a picture was drawn, the screen shows the empty one:
   * a blink. So a change waits for the next picture and is drawn over at once.
   */
  let changed: 'quality' | 'size' | null = null;

  function baseScaling(): number {
    const size = canvas.clientWidth * canvas.clientHeight;
    const own = window.devicePixelRatio || 1;
    if (ultra.on) {
      const most = opts.shareWithTracker ? ULTRA.maxPixels.tracking : ULTRA.maxPixels.free;
      return Math.max(1 / Math.min(own, 3), Math.sqrt(size / most));
    }
    const native = 1 / Math.min(own, 2);
    return opts.shareWithTracker
      ? Math.max(native, Math.sqrt(size / HIGH.maxPixels.tracking))
      : native;
  }

  function applyQuality(s: QualitySettings): void {
    engine.setHardwareScalingLevel(
      scalingLevelFor(s, baseScaling(), canvas.clientWidth, canvas.clientHeight),
    );
    if (s.post && !pipeline && !opts.ownPicture) pipeline = makePipeline();
    if (!s.post && pipeline) {
      pipeline.dispose();
      pipeline = null;
    }
    // Tier changed: frustum strategy follows the tier.
    optimiseScene(scene, quality.getTier());
    if (pipeline) {
      pipeline.bloomEnabled =
        (!opts.shareWithTracker || spare.on) && s.bloom && engine.getRenderWidth() > 640;
      pipeline.fxaaEnabled = s.fxaa;
      pipeline.samples = ultra.on ? ULTRA.samples : HIGH.samples;
    }
    const map = ultra.on ? ULTRA.shadowMap : HIGH.shadowMap;
    if (shadows.mapSize !== map) shadows.mapSize = map;
    glow.isEnabled = glowWanted && s.glow;
    shadows.getShadowMap()!.refreshRate = s.shadows ? 1 : 0;
    keyLight.shadowEnabled = s.shadows;
  }

  function resize(): void {
    engine.resize();
    const e = orthoExtentsFor(canvas.clientWidth, canvas.clientHeight);
    camera.orthoLeft = e.left;
    camera.orthoRight = e.right;
    camera.orthoTop = e.top;
    camera.orthoBottom = e.bottom;
    camera.fov = 2 * Math.atan(e.top / CAMERA_DISTANCE);
    applyQuality(quality.getSettings());
  }

  const onWindowResize = (): void => {
    changed = 'size';
  };
  window.addEventListener('resize', onWindowResize);
  resize();

  scene.onBeforeRenderObservable.add(() => {
    const dt = engine.getDeltaTime();
    for (const cb of [...frameCallbacks]) cb(dt);
  });
  scene.onAfterRenderObservable.add(() => {
    frames++;
    const dt = engine.getDeltaTime();
    if (dt > 0) fps += (1000 / dt - fps) * 0.05;
    const settled = spare.on && !spare.settling && quality.getTier() === 'high';
    if (quality.isWarm() && ultra.push(dt, settled, trackingHz)) {
      if (ultra.gaveUp) ultraTooMuch = true;
      // The slow pictures were Ultra's doing, not the setting's.
      quality.setLoading(true);
      quality.setLoading(false);
      changed ??= 'quality';
    }
    if (ultra.on && quality.isWarm()) return; // it looks oftener than the others, and goes before they drop anything
    const had = spare.on;
    if (quality.isWarm() && spare.push(dt, quality.getTier(), trackingHz)) {
      // The slow pictures were the extras' doing, not the setting's.
      if (had) {
        quality.setLoading(true);
        quality.setLoading(false);
      }
      changed ??= 'quality';
    }
    if (!spare.settling && quality.pushFrame(dt)) changed ??= 'quality';
  });
  engine.runRenderLoop(() => {
    if (disposed) return;
    // Never inside scene.render(): WebGPU would lose the picture it is drawing into.
    const what = changed;
    changed = null;
    if (what === 'size') resize();
    else if (what) applyQuality(quality.getSettings());
    // Games build meshes after the stage exists: a slow sweep keeps frustum
    // culling cheap without per-frame cost.
    if (frames % 180 === 0) optimiseScene(scene, quality.getTier());
    scene.render();
  });

  return {
    engine,
    engineKind: kind,
    scene,
    camera,
    quality,
    glow,
    keyLight,
    shadows,
    reducedMotion,
    getFrames: () => frames,
    getFps: () => fps,
    getTier: () => quality.getTier(),
    getQualityInfo: () => ({
      tier: ultra.on ? 'ultra' : quality.getTier(),
      warm: quality.isWarm(),
      change: quality.getLastChange(),
      locked: quality.isLocked(),
    }),
    isLowDetail: () => isLowDetail(quality.getTier()),
    hasSparePower: () => spare.on,
    isUltra: () => ultra.on,
    useGlow(on): void {
      glowWanted = on;
      glow.isEnabled = on && quality.getSettings().glow;
    },
    setLoading: (loading) => quality.setLoading(loading),
    setInRound: (on) => quality.setInRound(on),
    whenDrawn: (maxMs) =>
      new Promise((resolve) => {
        const until = performance.now() + maxMs;
        const look = scene.onAfterRenderObservable.add(() => {
          if (performance.now() < until && !scene.isReady()) return;
          scene.onAfterRenderObservable.remove(look);
          resolve();
        });
      }),
    addShadowCaster(mesh): void {
      shadows.addShadowCaster(mesh);
    },
    onFrame(callback): () => void {
      frameCallbacks.add(callback);
      return () => frameCallbacks.delete(callback);
    },
    setTrackingHz: (hz) => {
      trackingHz = hz;
      quality.setTrackingHz(hz);
    },
    giveWay(maxFps): void {
      if (engine.maxFPS !== maxFps) engine.maxFPS = maxFps;
      spare.stop();
      if (ultra.on) changed ??= 'quality';
      ultra.stop();
      if (quality.settle()) changed ??= 'quality';
    },
    usePerspective(): void {
      camera.mode = Camera.PERSPECTIVE_CAMERA;
      camera.maxZ = 200;
    },
    resize,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('resize', onWindowResize);
      frameCallbacks.clear();
      engine.stopRenderLoop();
      pipeline?.dispose();
      scene.dispose();
      engine.dispose();
    },
  };
}
