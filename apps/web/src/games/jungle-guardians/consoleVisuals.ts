import type { Stage } from '@mp/game-kit';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

export function setupConsoleVisuals(stage: Stage) {
  const { scene, keyLight } = stage;
  stage.glow.isEnabled = false;
  const image = scene.imageProcessingConfiguration;
  image.toneMappingEnabled = true;
  image.toneMappingType = 1;
  image.exposure = 1.05;
  image.contrast = 1.12;
  image.vignetteEnabled = true;
  image.vignetteWeight = 1.4;
  image.vignetteStretch = 0.5;
  keyLight.diffuse = new Color3(1, 0.89, 0.68);
  keyLight.intensity = 1.65;
  scene.fogMode = 2;
  scene.fogColor = new Color3(0.58, 0.78, 0.58);
  scene.fogDensity = 0.018;
  const paints = new Map<string, StandardMaterial>();
  function paint(hex: string) {
    let m = paints.get(hex);
    if (!m) {
      m = new StandardMaterial(hex, scene);
      const color = Color3.FromHexString(hex);
      m.diffuseColor = color;
      m.specularColor = Color3.White().scale(0.14);
      m.emissiveColor = color.scale(0.17);
      const rim = new FresnelParameters();
      rim.leftColor = new Color3(0.34, 0.26, 0.12);
      rim.rightColor = Color3.Black();
      rim.power = 2.8;
      m.emissiveFresnelParameters = rim;
      paints.set(hex, m);
    }
    return m;
  }
  function stone(hex: string, roughness = 0.82) {
    const m = new PBRMaterial(hex, scene);
    m.albedoColor = Color3.FromHexString(hex);
    m.metallic = 0;
    m.roughness = roughness;
    return m;
  }
  function oval(
    parent: TransformNode | null,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const mesh = B.CreateSphere(color, { segments: 10, diameter: 1 }, scene);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.scaling.set(w, h, d);
    mesh.material = paint(color);
    return mesh;
  }
  function shadow(x: number, y: number, w: number) {
    const mesh = oval(null, '#132f29', x, y, 1.4, w, 0.35, 0.06);
    paint('#132f29').alpha = 0.55;
    return mesh;
  }
  return { scene, stage, oval, paint, stone, shadow };
}
export type Visuals = ReturnType<typeof setupConsoleVisuals>;
