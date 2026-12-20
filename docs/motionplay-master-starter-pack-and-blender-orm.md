# MotionPlay Master Starter Pack: Unit Tests & Automated Blender ORM Baking Script

**Target Repository:** `motionplay-main`  
**Covers:** `hop-kingdom`, `jungle-guardians`, and Blender PBR/ORM Asset Pipeline  
**Date:** December 18, 2026  

---

## 1. Automated Blender Python Script: Cycles AO Bake & ORM Packer (`bake_and_pack_orm.py`)

This standalone Blender Python script (`Blender 4.0+`) imports every raw 3D model from `./raw_models`, automatically unwraps lightmap UVs if missing, bakes **Cycles Ambient Occlusion (AO)**, packs a standard glTF **ORM texture** (**R** = Ambient Occlusion, **G** = Roughness, **B** = Metallic) at `1024 x 1024`, decimates high-poly meshes, and exports Draco-compressed `.glb` files ready for Babylon.js 9.

### How to Run
```bash
blender --background --python scripts/bake_and_pack_orm.py
```

### `scripts/bake_and_pack_orm.py`

```python
import bpy
import os
import numpy as np

INPUT_DIR = "./raw_models"
OUTPUT_DIR = "./apps/web/src/games/hop-kingdom/assets"
TARGET_TRIANGLES = 8000
TEX_SIZE = 1024
AO_SAMPLES = 32

os.makedirs(OUTPUT_DIR, exist_ok=True)


def ensure_uv_map(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    if len(obj.data.uv_layers) == 0:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(island_margin=0.03)
        bpy.ops.object.mode_set(mode="OBJECT")


def decimate_mesh(obj: bpy.types.Object, max_tris: int) -> None:
    if obj.type != "MESH":
        return
    tri_count = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if tri_count > max_tris:
        ratio = max(0.05, min(1.0, max_tris / float(tri_count)))
        mod = obj.modifiers.new(name="DecimateBudget", type="DECIMATE")
        mod.ratio = ratio
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)


def bake_ao_image(obj: bpy.types.Object, img_name: str) -> bpy.types.Image:
    ao_img = bpy.data.images.new(name=img_name, width=TEX_SIZE, height=TEX_SIZE)
    ao_img.colorspace_settings.name = "Non-Color"

    if not obj.data.materials:
        mat = bpy.data.materials.new(name=f"{obj.name}_Mat")
        mat.use_nodes = True
        obj.data.materials.append(mat)

    mat = obj.data.materials[0]
    mat.use_nodes = True
    nodes = mat.node_tree.nodes

    # Create temporary image texture node for Cycles bake target
    bake_node = nodes.new(type="ShaderNodeTexImage")
    bake_node.image = ao_img
    nodes.active = bake_node

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.samples = AO_SAMPLES
    bpy.context.scene.cycles.use_denoising = True

    bpy.ops.object.bake(type="AO", margin=4)
    nodes.remove(bake_node)
    return ao_img


def pack_orm_texture(
    ao_img: bpy.types.Image,
    roughness_val: float = 0.65,
    metallic_val: float = 0.05,
    orm_name: str = "Packed_ORM",
) -> bpy.types.Image:
    # Read AO pixels (RGBA float array)
    ao_pixels = np.array(ao_img.pixels[:], dtype=np.float32).reshape(
        (TEX_SIZE, TEX_SIZE, 4)
    )
    orm_pixels = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)

    # glTF 2.0 ORM standard: R = Occlusion, G = Roughness, B = Metallic
    orm_pixels[:, :, 0] = ao_pixels[:, :, 0]
    orm_pixels[:, :, 1] = roughness_val
    orm_pixels[:, :, 2] = metallic_val
    orm_pixels[:, :, 3] = 1.0

    orm_img = bpy.data.images.new(name=orm_name, width=TEX_SIZE, height=TEX_SIZE)
    orm_img.colorspace_settings.name = "Non-Color"
    orm_img.pixels[:] = orm_pixels.ravel()
    orm_img.pack()
    return orm_img


def attach_orm_to_principled(obj: bpy.types.Object, orm_img: bpy.types.Image) -> None:
    mat = obj.data.materials[0]
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    principled = next(
        (n for n in nodes if n.type == "BSDF_PRINCIPLED"), None
    )
    if principled is None:
        return

    orm_node = nodes.new(type="ShaderNodeTexImage")
    orm_node.image = orm_img

    sep_node = nodes.new(type="ShaderNodeSeparateColor")
    links.new(orm_node.outputs["Color"], sep_node.inputs["Color"])

    # Connect Green -> Roughness, Blue -> Metallic (glTF exporter auto-packs Red as AO)
    links.new(sep_node.outputs["Green"], principled.inputs["Roughness"])
    links.new(sep_node.outputs["Blue"], principled.inputs["Metallic"])


def process_all_models() -> None:
    if not os.path.isdir(INPUT_DIR):
        print(f"Input directory not found: {INPUT_DIR}")
        return

    for filename in os.listdir(INPUT_DIR):
        if not filename.lower().endswith((".glb", ".gltf", ".fbx", ".obj")):
            continue

        bpy.ops.wm.read_factory_settings(use_empty=True)
        in_path = os.path.join(INPUT_DIR, filename)
        ext = os.path.splitext(filename)[1].lower()

        if ext == ".fbx":
            bpy.ops.import_scene.fbx(filepath=in_path)
        elif ext == ".obj":
            bpy.ops.wm.obj_import(filepath=in_path)
        else:
            bpy.ops.import_scene.gltf(filepath=in_path)

        for obj in list(bpy.context.scene.objects):
            if obj.type != "MESH":
                continue
            decimate_mesh(obj, TARGET_TRIANGLES)
            ensure_uv_map(obj)
            ao_img = bake_ao_image(obj, f"{obj.name}_AO")
            orm_img = pack_orm_texture(ao_img, orm_name=f"{obj.name}_ORM")
            attach_orm_to_principled(obj, orm_img)

        out_name = os.path.splitext(filename)[0] + ".glb"
        out_path = os.path.join(OUTPUT_DIR, out_name)
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
            export_animations=True,
        )
        print(f"Baked AO + Packed ORM -> {out_path}")


if __name__ == "__main__":
    process_all_models()
```

---

## 2. Vitest Unit Test Suite: `tests/unit/hopKingdomRules.test.ts`

Place this file in `tests/unit/hopKingdomRules.test.ts` to verify **Hop Kingdom: Coin Quest** rules under `npm run test`:

```typescript
import { describe, expect, it } from 'vitest';
import {
  calculateSpawnPoints,
  createInitialHopState,
  createPlatformerSpawn,
  getRequiredMove,
  isFrenzyActive,
  isMoveInTimingWindow,
  RULES,
} from '../../apps/web/src/games/hop-kingdom/rules';

describe('Hop Kingdom rules', () => {
  it('initializes with 5 forgiving hearts and zero score', () => {
    const state = createInitialHopState();
    expect(state.hearts).toBe(RULES.startingHearts);
    expect(state.hearts).toBe(5);
    expect(state.score).toBe(0);
    expect(state.coins).toBe(0);
    expect(isFrenzyActive(state)).toBe(false);
  });

  it('maps each platformer entity to its expected MotionPlay body move', () => {
    expect(getRequiredMove('coin-trail')).toBe('dodge');
    expect(getRequiredMove('beetle')).toBe('jump');
    expect(getRequiredMove('swooping-owl')).toBe('duck');
    expect(getRequiredMove('mystery-cube')).toBe('punch');
    expect(getRequiredMove('acorn-shell')).toBe('kick');
  });

  it('validates generous kid-friendly camera timing windows', () => {
    const impactMs = 5000;
    expect(isMoveInTimingWindow(impactMs - RULES.earlyWindowMs, impactMs)).toBe(true);
    expect(isMoveInTimingWindow(impactMs + RULES.lateWindowMs, impactMs)).toBe(true);
    expect(isMoveInTimingWindow(impactMs - RULES.earlyWindowMs - 1, impactMs)).toBe(false);
    expect(isMoveInTimingWindow(impactMs + RULES.lateWindowMs + 1, impactMs)).toBe(false);
  });

  it('doubles points when Star-Berry Frenzy is active', () => {
    expect(calculateSpawnPoints('coin-trail', false)).toBe(10);
    expect(calculateSpawnPoints('coin-trail', true)).toBe(20);
    expect(calculateSpawnPoints('mystery-cube', false)).toBe(25);
    expect(calculateSpawnPoints('mystery-cube', true)).toBe(50);
  });

  it('spawns deterministic platformer entities from seeded RNG', () => {
    let seed = 0.25;
    const rng = () => {
      seed = (seed + 0.37) % 1;
      return seed;
    };
    const spawn = createPlatformerSpawn(1, 10_000, rng);
    expect(spawn.id).toBe(1);
    expect(spawn.spawnTimeMs).toBe(10_000);
    expect(spawn.impactTimeMs).toBeGreaterThan(10_000);
    expect([-1, 0, 1]).toContain(spawn.lane);
  });
});
```

---

## 3. Vitest Unit Test Suite: `tests/unit/jungleGuardiansRules.test.ts`

Place this file in `tests/unit/jungleGuardiansRules.test.ts` to verify **Jungle Guardians: The Lost Kingdom** rules under `npm run test`:

```typescript
import { describe, expect, it } from 'vitest';
import {
  buildRoundTimeline,
  calculateCuePoints,
  createInitialState,
  getStopForIndex,
  isCueInTimingWindow,
  isMoveAccepted,
  pickBranchFromChoice,
  RULES,
} from '../../apps/web/src/games/jungle-guardians/rules';

describe('Jungle Guardians rules', () => {
  it('builds a 28-prompt timeline across the 90-second round', () => {
    let s = 0.13;
    const rng = () => {
      s = (s + 0.29) % 1;
      return s;
    };
    const timeline = buildRoundTimeline(rng);
    expect(timeline.length).toBe(RULES.totalPrompts);
    expect(timeline.length).toBe(28);
    expect(timeline[0]?.demoStartMs).toBeLessThan(timeline[0]?.promptTimeMs ?? 0);
  });

  it('progresses through all jungle story stops', () => {
    expect(getStopForIndex(0)).toBe('enchanted-forest');
    expect(getStopForIndex(8)).toBe('elephant-rescue');
    expect(getStopForIndex(14)).toBe('river-adventure');
    expect(getStopForIndex(20)).toBe('crystal-cave');
    expect(getStopForIndex(25)).toBe('guardian-battle');
  });

  it('accepts stepping (dodge) as an accessible alternative to jumping', () => {
    const jumpCue = {
      index: 1,
      stop: 'river-adventure' as const,
      companion: 'ellie' as const,
      primaryMove: 'jump' as const,
      allowStepAlternative: true,
      demoStartMs: 2900,
      promptTimeMs: 4000,
      isGoldenShower: false,
      isForkChoice: false,
    };
    expect(isMoveAccepted('jump', jumpCue)).toBe(true);
    expect(isMoveAccepted('dodge', jumpCue)).toBe(true);
    expect(isMoveAccepted('duck', jumpCue)).toBe(false);
  });

  it('widens timing window via Kid-Assist after 2 consecutive misses', () => {
    const promptMs = 10_000;
    const slightlyLateMs = promptMs + RULES.baseLateWindowMs + 100;
    expect(isCueInTimingWindow(slightlyLateMs, promptMs, 0)).toBe(false);
    expect(isCueInTimingWindow(slightlyLateMs, promptMs, 2)).toBe(true);
  });

  it('resolves branching secret paths and Golden Fruit Shower multipliers', () => {
    expect(pickBranchFromChoice('left')).toBe('crystal-cave');
    expect(pickBranchFromChoice('right')).toBe('splash-lagoon');

    const initial = createInitialState();
    expect(initial.activeBranch).toBe('canopy-trail');

    const goldenCue = {
      index: 10,
      stop: 'elephant-rescue' as const,
      companion: 'momo' as const,
      primaryMove: 'punch' as const,
      allowStepAlternative: false,
      demoStartMs: 32_900,
      promptTimeMs: 34_000,
      isGoldenShower: true,
      isForkChoice: false,
    };
    expect(calculateCuePoints(goldenCue, 1)).toBe(RULES.pointsStrike * 2);
  });
});
```

---

## 4. Master End-to-End Verification Checklist

Run these commands from the root of `motionplay-main` once you add the game files, optimized `.glb` assets, and unit tests:

```bash
# 1. Bake Cycles AO and pack ORM textures for all raw 3D models
blender --background --python scripts/bake_and_pack_orm.py

# 2. Run all MotionPlay repository quality gates
npm run lint
npm run typecheck
npm run test
npm run build

# 3. Verify test hook is absent from production bundle
grep -rl __mp apps/web/dist

# 4. Launch MotionPlay locally with motion diagnostics enabled
DIAG_LOG=logs/diag.jsonl npm start
```
