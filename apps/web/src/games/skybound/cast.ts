/**
 * The runner's shadow on the road, for every device: his own shape as the sun sees it, drawn small
 * once a picture and laid on the boards. Costs far less than a shadow map for the whole scene, which
 * takes over where there is power to spare (live.ts).
 */
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Stage } from '@mp/game-kit';
import { toSun } from './boardwalk';

const half = 1.35;
const middle = 0.72;
const ground = 0.03;
/** Only the little camera sees the shadow's shape. */
const hidden = 0x10000000;

export function castShadow(stage: Stage) {
  const { scene } = stage;
  const sun = new Vector3(toSun.x, toSun.y, toSun.z).normalize();
  const eye = new FreeCamera('Sun on the runner', new Vector3(), scene, false);
  eye.mode = Camera.ORTHOGRAPHIC_CAMERA;
  eye.orthoLeft = eye.orthoBottom = -half;
  eye.orthoRight = eye.orthoTop = half;
  eye.minZ = 0.1;
  eye.maxZ = 12;
  eye.layerMask = hidden;
  eye.setTarget(sun.scale(-1));
  const flat = new StandardMaterial('Runner shape', scene);
  flat.disableLighting = true;
  flat.emissiveColor.setAll(1);
  flat.fogEnabled = false;
  flat.backFaceCulling = false;
  const size = stage.isLowDetail() ? 128 : 256;
  const map = new RenderTargetTexture('Runner shade', size, scene, { generateMipMaps: false });
  map.activeCamera = eye;
  map.renderList = [];
  map.clearColor = new Color4(0, 0, 0, 1);
  map.wrapU = map.wrapV = 0;
  map.getAlphaFromRGB = true;

  // The square the camera sees, slid along the light down to the boards.
  const right = Vector3.Cross(Vector3.Up(), sun.scale(-1)).normalize();
  const up = Vector3.Cross(sun.scale(-1), right).normalize();
  const positions: number[] = [];
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const c = right.scale(u * half).add(up.scale(v * half));
    c.y += middle;
    const g = c.subtract(sun.scale(c.y / sun.y));
    positions.push(g.x, 0, g.z);
  }
  const patch = new Mesh('Runner shadow', scene);
  const data = new VertexData();
  data.positions = positions;
  data.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  data.indices = [0, 1, 2, 0, 2, 3];
  data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  data.applyToMesh(patch);
  patch.isPickable = false;
  const shade = new StandardMaterial('Runner shadow', scene);
  shade.disableLighting = true;
  shade.emissiveColor.set(0.035, 0.045, 0.085);
  shade.specularColor.setAll(0);
  shade.opacityTexture = map;
  shade.backFaceCulling = false;
  shade.disableDepthWrite = true;
  // No shadow in the air beside the bridge.
  shade.clipPlane = new Plane(1, 0, 0, -3.7);
  shade.clipPlane2 = new Plane(-1, 0, 0, -3.7);
  patch.material = shade;
  let on = false;
  const show = (want: boolean) => {
    if (want === on) return;
    on = want;
    patch.setEnabled(on);
    const list = scene.customRenderTargets;
    if (on) list.push(map);
    else list.splice(list.indexOf(map), 1);
  };
  patch.setEnabled(false);
  return {
    /** Whose shadow it is. */
    of(shape: Mesh) {
      shape.material = flat;
      shape.layerMask = hidden;
      shape.setEnabled(true);
      map.renderList = [shape];
    },
    /** `strength` 0 hides it: over a gap, or where live shadows have taken over. */
    update(at: Vector3, strength: number) {
      show(strength > 0.01);
      if (!on) return;
      shade.alpha = strength;
      eye.position.copyFrom(sun).scaleInPlace(6).addInPlace(at);
      eye.position.y += middle;
      const slide = (at.y - ground) / sun.y;
      patch.position.set(at.x - sun.x * slide, ground, at.z - sun.z * slide);
    },
  };
}
