/** A plain room: floor and back wall that catch light and shadows. */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Stage } from './createStage';
import { WORLD_HEIGHT, WORLD_WIDTH } from './logicalToWorld';

export function createRoom({ scene }: Stage): void {
  const matte = (name: string, color: Color3): PBRMaterial => {
    const m = new PBRMaterial(name, scene);
    m.albedoColor = color;
    m.metallic = 0;
    m.roughness = 0.8;
    return m;
  };
  const floor = MeshBuilder.CreateBox(
    'floor',
    { width: WORLD_WIDTH * 3, height: 1, depth: 1.2 },
    scene,
  );
  floor.position.y = -WORLD_HEIGHT / 2 - 0.5;
  floor.material = matte('floor-mat', new Color3(0.1, 0.13, 0.26));
  floor.receiveShadows = true;
  const back = MeshBuilder.CreatePlane(
    'back',
    { width: WORLD_WIDTH * 3, height: WORLD_HEIGHT * 3 },
    scene,
  );
  back.position.z = 0.6;
  back.material = matte('back-mat', new Color3(0.07, 0.09, 0.2));
  back.receiveShadows = true;
}
