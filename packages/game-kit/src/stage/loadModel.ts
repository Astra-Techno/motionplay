/** Loads a `.glb` model that does not move its own parts, as one mesh. */
// Only what our own models use: the whole loader brings half a megabyte of splats, graphs and sounds.
// A model with another glTF extension needs its line here (tests/unit/optimise.test.ts says so).
import '@babylonjs/loaders/glTF/2.0/glTFLoader';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization';
import '@babylonjs/core/Meshes/instancedMesh';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Scene } from '@babylonjs/core/scene';

/** The packs mark paint as half metal, which looks black without a surrounding to reflect. */
export function makeMatte(container: AssetContainer, roughness = 0.65): void {
  for (const m of container.materials) {
    if (!(m instanceof PBRMaterial)) continue;
    m.metallic = 0;
    m.metallicTexture = null;
    m.roughness = roughness;
  }
}

/**
 * The mesh is hidden: show it with `createInstance(name)` (many copies, cheap) or `clone(name)`.
 * Pass the URL from `import url from './assets/tree.glb?url'`.
 */
export async function loadModel(scene: Scene, url: string): Promise<Mesh> {
  const container = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' });
  makeMatte(container);
  container.addAllToScene();
  const parts = container.meshes.filter(
    // Exported bone shapes are not part of the model.
    (m): m is Mesh =>
      m instanceof Mesh && m.getTotalVertices() > 0 && !m.name.includes('Icosphere'),
  );
  for (const p of parts) p.computeWorldMatrix(true);
  const model = Mesh.MergeMeshes(parts, false, true, undefined, false, true);
  if (!model) throw new Error(`no shapes in ${url}`);
  for (const root of container.rootNodes) root.dispose(false, false);
  model.name = url;
  model.isVisible = false;
  return model;
}
