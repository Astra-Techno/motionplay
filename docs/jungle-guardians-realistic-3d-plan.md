# Jungle Guardians: Realistic 3D Asset & PBR Visual Upgrade Plan

**Target Repository:** `motionplay-main`  
**Game Folder:** `apps/web/src/games/jungle-guardians/`  
**Target AI Coding Agent:** GPT-6.3 Astra / Codex CLI  
**Date:** December 18, 2026  

---

## 1. Objective & Visual Direction

Upgrade **Jungle Guardians: The Lost Kingdom** from simple stylized shapes into a **photorealistic, cinematic 3D jungle experience** in Babylon.js 9 while strictly obeying MotionPlay's browser performance budgets, **CC0 (public domain)** licensing rules, and living-room TV readability for kids.

### Key Design Balance
* **Photorealistic Environment & Animals:** Use photoscanned foliage, mossy boulders, PBR materials, soft directional sunbeams, and rigged realistic 3D animals.
* **High-Contrast Gameplay Clarity:** Keep crisp, glowing color-coded target rings (**Yellow** = step/jump, **Blue** = duck, **Orange** = punch/kick) so kids aged 4–10 can read every move from 2–3 meters away against detailed jungle textures.

---

## 2. Exact CC0 Realistic 3D Asset Sourcing List

Every third-party asset must be **CC0 (Public Domain)** and documented in `THIRD_PARTY_NOTICES.md`.

| Asset Category | Recommended CC0 Source | Exact Models / Files to Grab | Target Format & Resolution |
| :--- | :--- | :--- | :--- |
| **Foliage, Ferns & Tropical Plants** | [Poly Haven Plants](https://polyhaven.com/models/nature/plants) | `fern_02`, `shrub_01`, `shrub_04`, `anthurium_botany_01`, `calathea_orbifolia` | `.glb` (**1K** or **2K** textures) |
| **Mossy Rocks & Jungle Ground** | [Poly Haven Models](https://polyhaven.com/models) & [Textures](https://polyhaven.com/textures) | `rock_moss_set_01`, `rock_moss_set_02`, `dry_river_pebbles`, `forest_ground_06` | `.glb` (**1K** textures) |
| **Jungle Canopy Lighting (HDRI)** | [Poly Haven HDRIs](https://polyhaven.com/hdris/nature) | `forest_slope` or `jungle_river` (convert to Babylon `.env` or use as IBL) | `1K` `.hdr` / `.env` |
| **Realistic Rigged Jungle Animals** | [Sketchfab CC0](https://sketchfab.com/tags/jungle-animal) (filter: **Downloadable + CC0**) | Rigged Elephant (**Ellie**), Monkey (**Momo**), Parrot (**Rio**), Tiger Cub (**Tara**), Dinosaur (**Dino**) | `.glb` with embedded animations (`Idle`, `Jump`, `Celebrate`) |
| **Custom Hero Props** | [Meshy](https://www.meshy.ai) / [Tripo Studio](https://studio.tripo3d.ai) (original generated) | **Stone Guardian Statue**, **Spotted Mystery Egg**, **Glowing Cave Crystals**, **Golden Mango** | `.glb` (**1K** PBR textures, `< 10k` triangles) |

---

## 3. Blender Batch-Optimization Pipeline

Photoscanned models often exceed browser triangle and texture budgets. Run this automated Blender Python script (`optimize_jungle_assets.py`) to decimate meshes, resize textures to `1024 x 1024`, and export Draco-compressed `.glb` files into `apps/web/src/games/jungle-guardians/assets/`.

### `optimize_jungle_assets.py` (Run via `blender --background --python optimize_jungle_assets.py`)

```python
import bpy
import os

INPUT_DIR = "./raw_models"
OUTPUT_DIR = "./apps/web/src/games/jungle-guardians/assets"
TARGET_TRIANGLES = 8000
MAX_TEXTURE_SIZE = 1024

os.makedirs(OUTPUT_DIR, exist_ok=True)

for filename in os.listdir(INPUT_DIR):
    if not filename.lower().endswith((".glb", ".gltf", ".fbx")):
        continue

    bpy.ops.wm.read_factory_settings(use_empty=True)
    filepath = os.path.join(INPUT_DIR, filename)

    if filename.lower().endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=filepath)
    else:
        bpy.ops.import_scene.gltf(filepath=filepath)

    # 1. Decimate high-poly meshes while preserving rigged armatures
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            tri_count = sum(len(p.vertices) - 2 for p in obj.data.polygons)
            if tri_count > TARGET_TRIANGLES:
                ratio = TARGET_TRIANGLES / float(tri_count)
                mod = obj.modifiers.new(name="DecimateBudget", type="DECIMATE")
                mod.ratio = max(0.05, min(1.0, ratio))
                bpy.context.view_layer.objects.active = obj
                bpy.ops.object.modifier_apply(modifier=mod.name)

    # 2. Downscale packed textures to 1K (1024x1024) for fast web loading
    for img in bpy.data.images:
        if img.size[0] > MAX_TEXTURE_SIZE or img.size[1] > MAX_TEXTURE_SIZE:
            img.scale(MAX_TEXTURE_SIZE, MAX_TEXTURE_SIZE)

    # 3. Export optimized, Draco-compressed .glb
    out_name = os.path.splitext(filename)[0] + ".glb"
    out_path = os.path.join(OUTPUT_DIR, out_name)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_animations=True,
    )
    print(f"Exported optimized asset: {out_path}")
```

---

## 4. Babylon.js 9 Photorealism & Performance Techniques

To achieve a realistic look at 60 FPS across laptops and living-room TVs:

1. **Thin Instances for Dense Foliage:**
   * Load each fern, shrub, and mossy rock `.glb` **once**, then spawn 40–80 variations across the `16 x 9` clearing using `mesh.thinInstanceAdd(...)` with randomized Y-rotations and slight scale offsets.
2. **PBR Lighting, Sunbeams & Canopy Fog:**
   * Configure `PBRMaterial` on terrain, stone ruins, and water surfaces.
   * Add warm directional sunlight (`DirectionalLight`) with soft shadows (`ShadowGenerator`) plus subtle exponential green-gold jungle fog (`Scene.FOGMODE_EXP2`) for atmospheric depth.
3. **Animated Waterfall & River Shader:**
   * Scroll normal maps along UV coordinates for flowing river water and emit soft Babylon.js GPU mist particles at the base of the waterfall.
4. **Skeletal Animation Blending (`AnimationGroup`):**
   * Blend smoothly between `Idle`, `DemoMove`, and `Celebrate` animation groups on Ellie and Momo using `weight` interpolation so realistic animals move naturally without snapping.
5. **Respect MotionPlay Quality Tiers:**
   * Hook into `@mp/game-kit`'s automatic quality tiers so shadow map resolution and particle counts scale down cleanly on low-end GPUs or headless CI browsers (`640x360`).

---

## 5. Master Prompt for GPT-6.3 Astra

Once your optimized `.glb` files are placed in `apps/web/src/games/jungle-guardians/assets/`, run this prompt in **GPT-6.3 Astra** (with **Persistent Mode `∞`** enabled):

> "Read `CLAUDE.md`, `THIRD_PARTY_NOTICES.md`, and inspect `apps/web/src/games/jungle-guardians/`. Upgrade `world.ts` and `guardianView.ts` to render a **photorealistic 3D jungle environment** in Babylon.js 9 using the realistic CC0 `.glb` assets in `apps/web/src/games/jungle-guardians/assets/`:
>
> 1. **Photorealistic PBR Stage (`world.ts`):**
>    * Configure `PBRMaterial` lighting, warm directional sunlight with soft shadows, and subtle exponential jungle fog.
>    * Scatter the CC0 ferns, tropical shrubs, and mossy rocks around the `16 x 9` clearing using **Babylon.js Thin Instances** for high density at 60 FPS.
>    * Build an animated background waterfall with scrolling water textures, mist particles, and the mossy **Stone Guardian statue** that progressively illuminates as `guardianAwakeRatio` climbs.
> 2. **Rigged 3D Animals & TV Readability (`guardianView.ts`):**
>    * Load the rigged `.glb` models for **Ellie** and **Momo**, blending their embedded `AnimationGroup` clips (`Idle`, move demonstrations at `demoStartMs`, and victory celebrations on hits).
>    * Overlay crisp, high-contrast color-coded target rings (**Yellow** = step/jump, **Blue** = duck, **Orange** = punch/kick) so cues remain effortlessly readable from 2–3 meters away on a TV.
>    * Scale particle density and shadow resolution according to `@mp/game-kit` quality tiers.
> 3. **Strict Compliance & Verification:**
>    * Import **only** from `@mp/game-kit` and `@babylonjs/core`.
>    * Keep all glow/light pulsing strictly below `0.25 Hz`, never prompt for a raised hand in-game, and ensure full `?source=keyboard` playability.
>    * Document all new CC0 assets in `THIRD_PARTY_NOTICES.md`.
>    * Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` until every gate passes cleanly."

---

## 6. Verification & Local Playtest Commands

```bash
# 1. Verify all MotionPlay quality gates pass with the new 3D assets
npm run lint
npm run typecheck
npm run test
npm run build

# 2. Launch locally to inspect PBR lighting, frame rate, and camera tracking
DIAG_LOG=logs/diag.jsonl npm start
# Open http://localhost:9443 in your browser
```
