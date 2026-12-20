# Console-Quality Visuals in MotionPlay (Babylon.js 9 + WebGPU Plan)

**Target Repository:** `motionplay-main`  
**Game Folder:** `apps/web/src/games/<your-game>/` (e.g., `hop-kingdom` or `jungle-guardians`)  
**Engine Stack:** Babylon.js 9 (WebGPU with WebGL2 fallback) + MediaPipe Tasks Vision  
**Date:** December 18, 2026  

---

## 1. Executive Summary: Achieving Nintendo/Unity Polish in a Browser

Modern browser engines like **Babylon.js 9** running on **WebGPU** support the exact same core rendering features as Unity and Unreal Engine—including **PBR materials**, **ACES filmic tone mapping**, **HDR bloom**, **Image-Based Lighting (IBL)**, **soft directional shadows**, and **GPU particles**.

Because MotionPlay shares the GPU with real-time **MediaPipe pose tracking** (15–30 FPS in a web worker) and runs on living-room TVs and laptops with zero download, achieving console-grade visuals depends on **smart art direction and baked lighting** rather than raw polygon counts.

### Target Browser Performance & Visual Budgets
* **Total Scene Triangle Budget:** `80,000 – 200,000` triangles on screen (via Babylon Thin Instances).
* **Texture Resolution:** `1024 x 1024` (1K) packed PBR maps (`Albedo`, `Normal`, `ORM` — Occlusion/Roughness/Metallic) with Draco `.glb` compression.
* **Asset Folder Size:** `< 12 MB` total per game so initial page load stays under 2 seconds.
* **MotionPlay Safety Rule:** All emissive/bloom pulses must stay strictly below **`0.25 Hz`** (no rapid strobing).

---

## 2. Blender Pre-Export Pipeline: Baked Ambient Occlusion & Lighting

Desktop engines compute real-time bounce lighting dynamically; in a browser, **baking shadows and ambient occlusion in Blender** delivers identical visual depth at **zero runtime GPU cost**.

### Step-by-Step Blender Baking Workflow
1. **Unwrap Clean Lightmap UVs:**
   * Select static environment meshes (castle bridge, stone arches, mossy boulders, waterfall cliffs).
   * In *Edit Mode*, press `U` -> **Smart UV Project** (Island Margin: `0.03`).
2. **Bake Cycles Ambient Occlusion & Soft Shadows:**
   * Switch Render Engine to **Cycles** (GPU Compute, `64` samples with OpenImageDenoise enabled).
   * Create a `1024 x 1024` image texture node in the Shader Editor.
   * Under *Render Properties -> Bake*, bake **Combined** (for static props) or **Ambient Occlusion** (multiplied onto your albedo texture).
3. **Pack ORM Maps (Occlusion, Roughness, Metallic):**
   * Store Ambient Occlusion in the **Red** channel, Roughness in the **Green** channel, and Metallic in the **Blue** channel—Babylon.js's `PBRMaterial.metallicTexture` reads this standard glTF ORM layout natively in a single texture fetch.
4. **Export Draco-Compressed `.glb`:**
   * Export via *File -> Export -> glTF 2.0 (`.glb`)* with **Compression (Draco)** enabled and `+Y Up` checked.

---

## 3. Babylon.js 9 Console-Look Rendering Module (`consoleVisuals.ts`)

Drop this reusable module into `apps/web/src/games/<your-game>/consoleVisuals.ts`. It imports **only** from `@babylonjs/core` (fully compliant with MotionPlay's lint rules) and configures:
* **ACES Filmic Tone Mapping & Contrast** (vibrant Nintendo-like colors without blown-out highlights).
* **Selective HDR Bloom** (makes gold coins, mystery cubes, crystals, and waterfalls glow softly).
* **FXAA Anti-Aliasing** (eliminates jagged edges on 1080p/4K living-room TVs).
* **Rim-Light Material Enhancer** (adds a crisp edge highlight to characters and collectibles so they pop from 3 meters away).

### `apps/web/src/games/<your-game>/consoleVisuals.ts`

```typescript
import {
  Camera,
  Color3,
  DefaultRenderingPipeline,
  FresnelParameters,
  PBRMaterial,
  Scene,
} from '@babylonjs/core';

export interface ConsoleVisualHandles {
  pipeline: DefaultRenderingPipeline;
  applyHeroRimLight(material: PBRMaterial, rimColor?: Color3): void;
  dispose(): void;
}

export function setupConsoleVisuals(
  scene: Scene,
  camera: Camera,
  options?: { highQuality?: boolean },
): ConsoleVisualHandles {
  const highQuality = options?.highQuality ?? true;

  // 1. DefaultRenderingPipeline (ACES Tone Mapping + Bloom + FXAA)
  const pipeline = new DefaultRenderingPipeline(
    'consolePostPipeline',
    true, // HDR rendering enabled
    scene,
    [camera],
  );

  // ACES filmic tone mapping gives rich, saturated colors like modern console titles
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = 1; // ACES
  pipeline.imageProcessing.contrast = 1.12;
  pipeline.imageProcessing.exposure = 1.05;

  // Subtle HDR Bloom for gold coins, mystery cubes, and glowing crystals
  pipeline.bloomEnabled = highQuality;
  pipeline.bloomThreshold = 0.78;
  pipeline.bloomWeight = 0.35;
  pipeline.bloomKernel = 48;
  pipeline.bloomScale = 0.5;

  // Smooth edges on living-room TVs
  pipeline.fxaaEnabled = true;

  // Subtle vignette to draw kids' eyes toward the center play stage
  pipeline.imageProcessing.vignetteEnabled = true;
  pipeline.imageProcessing.vignetteWeight = 1.4;
  pipeline.imageProcessing.vignetteStretch = 0.5;

  return {
    pipeline,

    /**
     * Adds a crisp Nintendo-style Fresnel rim glow so characters and collectibles
     * stand out clearly against detailed 3D jungle or castle backgrounds.
     */
    applyHeroRimLight(
      material: PBRMaterial,
      rimColor: Color3 = new Color3(1.0, 0.92, 0.65),
    ) {
      material.emissiveColor = rimColor.scale(0.22);
      material.emissiveFresnelParameters = new FresnelParameters();
      material.emissiveFresnelParameters.bias = 0.15;
      material.emissiveFresnelParameters.power = 2.8;
      material.emissiveFresnelParameters.leftColor = rimColor;
      material.emissiveFresnelParameters.rightColor = Color3.Black();
    },

    dispose() {
      pipeline.dispose();
    },
  };
}
```

---

## 4. Integrating `consoleVisuals.ts` into Your Game

In your game's `world.ts` or `game.ts` setup function:

```typescript
import { setupConsoleVisuals } from './consoleVisuals';

// Inside setup(game):
const activeCamera = game.scene.activeCamera;
const visuals = activeCamera
  ? setupConsoleVisuals(game.scene, activeCamera, { highQuality: true })
  : null;

// Apply rim-lighting to collectible items (e.g., coins, mystery cubes, golden mangoes)
// visuals?.applyHeroRimLight(coinMaterial, new Color3(1.0, 0.88, 0.25));

// Inside dispose():
// visuals?.dispose();
```

### Automatic Quality Scaling (Headless CI & Low-End Devices)
MotionPlay runs Playwright browser tests in headless Chromium at `640 x 360` where software WebGL rendering is slower. Disable expensive bloom when viewport width is small or on low-end GPUs:

```typescript
const isLowEndOrHeadless = game.scene.getEngine().getRenderWidth() <= 640;
const visuals = activeCamera
  ? setupConsoleVisuals(game.scene, activeCamera, {
      highQuality: !isLowEndOrHeadless,
    })
  : null;
```

---

## 5. Five Art-Direction Tricks for Maximum Visual Impact

1. **Color Separation Between Foreground & Background:**
   * Keep background foliage and stone ruins slightly desaturated and bathed in atmospheric exponential fog (`Scene.FOGMODE_EXP2`), while interactive objects (gold coins, mystery cubes, beetles, mangoes) use high-saturation PBR colors + Fresnel rim light.
2. **Squash-and-Stretch Juice on Every Action:**
   * Console platformers feel alive because objects deform on impact. Briefly scale meshes (`1.25x` wide, `0.75x` tall for `120 ms`) when a cube is punched, a beetle is stomped, or the frog lands from a jump.
3. **Contact Shadows Under Moving Objects:**
   * Place a soft dark circular shadow decal directly beneath floating mystery cubes, coins, and jumping critters so kids can immediately judge depth and lane alignment on a 2D TV screen.
4. **GPU Particle Bursts (`ParticleSystem`):**
   * Pair every hit with short-lived (`400–600 ms`) directional particle bursts—gold sparkles for coins, green leaves for jungle trees, and water droplets for fountains.
5. **Slow, Safe Light Breathing (`< 0.25 Hz`):**
   * Keep any emissive or bloom modulation on a slow `0.15 Hz` (`6.6-second`) sine wave so environments feel magical while staying 100% compliant with MotionPlay's photosensitivity rule.

---

## 6. Copy-Paste Prompt for GPT-6.3 Astra

Paste this prompt into **GPT-6.3 Astra** to wire `consoleVisuals.ts`, contact shadows, and squash-and-stretch animations into your MotionPlay game:

> "Read `CLAUDE.md` and inspect `apps/web/src/games/[insert-game-id]/`. Upgrade the 3D rendering to console-grade quality while obeying all MotionPlay performance and safety rules:
>
> 1. **Post-Processing & Rim Lighting (`consoleVisuals.ts`):**
>    * Add `setupConsoleVisuals` using Babylon.js `DefaultRenderingPipeline` with **ACES filmic tone mapping**, subtle **HDR bloom**, **FXAA anti-aliasing**, and **Fresnel rim-lighting** on characters and interactive targets.
>    * Automatically disable bloom when render width is `<= 640px` so headless Playwright E2E tests stay fast.
> 2. **Depth Cues & Animation Juice:**
>    * Add soft ground contact shadows beneath floating objects and critters so lane depth is unmistakable on a living-room TV.
>    * Add snappy squash-and-stretch scale animations and short GPU particle bursts on every successful move (`punch`, `kick`, `jump`, `duck`, `dodge`).
> 3. **Strict Repo Compliance & Verification:**
>    * Import **only** from `@mp/game-kit` and `@babylonjs/core`.
>    * Keep all emissive/light pulsing strictly below `0.25 Hz`.
>    * Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` until all gates pass."
