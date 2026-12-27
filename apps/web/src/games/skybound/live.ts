/**
 * What runs live on devices with power to spare: real shadows that get softer with distance, a pool
 * that mirrors the valley, corner shading and beams of light. Everybody else sees the painted
 * versions of the same light. Made on the first use only, so a weak device never pays for it.
 */
import '@babylonjs/core/Rendering/prePassRendererSceneComponent';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Stage } from '@mp/game-kit';
import { atmosphere, type Atmosphere } from './atmosphere';
import { toSun } from './boardwalk';

export interface Lit {
  /** Height of the pools and all that is seen in them. */
  readonly pool: number;
  mirrored(): readonly AbstractMesh[];
  /** Everything that throws a shadow on the road. */
  casters(): readonly AbstractMesh[];
  /** Told when the live light takes over from the painted one, and back. */
  switched(mirror: MirrorTexture | null): void;
}

export interface Live {
  readonly on: boolean;
  set(on: boolean): void;
  setLight(tint: Color3, day: number): void;
}

export function live(stage: Stage, lit: Lit): Live {
  const { scene, keyLight, shadows } = stage;
  let on = false;
  let mirror: MirrorTexture | null = null;
  let air: Atmosphere | null = null;
  let cast: readonly AbstractMesh[] = [];
  let light: { r: number; g: number; b: number; day: number } = { r: 1, g: 1, b: 1, day: 1 };
  const mapSize = 2048;
  const before = { size: 1024 };

  function shadowsOn() {
    // One fixed box of sunlight over the near 34 m of road, instead of one round everything.
    keyLight.position.set(toSun.x * 44, toSun.y * 44, toSun.z * 44);
    keyLight.autoUpdateExtends = false;
    keyLight.autoCalcShadowZBounds = false;
    keyLight.orthoLeft = -9;
    keyLight.orthoRight = 28;
    keyLight.orthoBottom = -16;
    keyLight.orthoTop = 6;
    keyLight.shadowMinZ = 6;
    keyLight.shadowMaxZ = 60;
    before.size = shadows.mapSize;
    shadows.mapSize = mapSize;
    // Shadows of near things are sharp, of far things soft (PCSS).
    shadows.useContactHardeningShadow = true;
    shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    shadows.contactHardeningLightSizeUVRatio = 0.018;
    shadows.bias = 0.0009;
    shadows.normalBias = 0.012;
    shadows.darkness = 0;
    const list = shadows.getShadowMap()!.renderList!;
    cast = lit.casters();
    list.push(...cast);
  }

  function shadowsOff() {
    const list = shadows.getShadowMap()!.renderList!;
    for (const m of cast) {
      const i = list.indexOf(m);
      if (i >= 0) list.splice(i, 1);
    }
    shadows.mapSize = before.size;
    shadows.useBlurExponentialShadowMap = true;
    shadows.darkness = 0.55;
    keyLight.autoUpdateExtends = true;
    keyLight.shadowMinZ = 1;
    keyLight.shadowMaxZ = 60;
  }

  return {
    get on() {
      return on;
    },
    set(want) {
      if (want === on) return;
      on = want;
      if (on) {
        shadowsOn();
        mirror = new MirrorTexture('Pool mirror', { ratio: 0.5 }, scene, false);
        mirror.mirrorPlane = new Plane(0, -1, 0, lit.pool);
        mirror.renderList = [...lit.mirrored()];
        scene.customRenderTargets.push(mirror);
        air = atmosphere(stage);
        air.sunlight(light.day * 0.5, light.r, light.g, light.b);
      } else {
        shadowsOff();
        if (mirror) {
          const at = scene.customRenderTargets.indexOf(mirror);
          if (at >= 0) scene.customRenderTargets.splice(at, 1);
          mirror.dispose();
          mirror = null;
        }
        air?.dispose();
        air = null;
      }
      lit.switched(mirror);
    },
    setLight(tint, day) {
      light = { r: tint.r, g: tint.g * 0.94, b: tint.b * 0.8, day };
      air?.sunlight(day * 0.5, light.r, light.g, light.b);
    },
  };
}
