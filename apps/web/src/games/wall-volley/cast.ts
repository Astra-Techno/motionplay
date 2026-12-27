/**
 * The player's shadow on the court, for every device: his own shape as the hall's lamps see it, drawn
 * small once a picture and laid on the floor twice, once sharper and once wide and faint, as many
 * lamps throw it. Under his feet lies a soft dark spot that goes when he jumps. As Skybound's
 * runner has it, but for lamps overhead.
 */
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Stage } from '@mp/game-kit';
import { playerScale } from './rally';

const half = 1.2 * playerScale;
const middle = 1.0 * playerScale;
/** Over the painted court (0.006) and its lines (0.017). */
const ground = 0.019;
const hidden = 0x10000000;
/** Most of the light comes from the lamps over the wall, so the shadow falls towards the camera. */
const toLamp = new Vector3(0.16, 1, 0.5).normalize();

function soft(stage: Stage) {
  const t = new DynamicTexture('wv contact', { width: 64, height: 64 }, stage.scene, true);
  t.hasAlpha = true;
  const ctx = t.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.35, 'rgba(0,0,0,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  t.update();
  return t;
}

export function castShadow(stage: Stage, shape: Mesh) {
  const { scene } = stage;
  const eye = new FreeCamera('wv lamp on the player', new Vector3(), scene, false);
  eye.mode = Camera.ORTHOGRAPHIC_CAMERA;
  eye.orthoLeft = eye.orthoBottom = -half;
  eye.orthoRight = eye.orthoTop = half;
  eye.minZ = 0.1;
  eye.maxZ = 14;
  eye.layerMask = hidden;
  eye.setTarget(toLamp.scale(-1));
  const flat = new StandardMaterial('wv player shape', scene);
  flat.disableLighting = true;
  flat.emissiveColor.setAll(1);
  flat.fogEnabled = false;
  flat.backFaceCulling = false;
  shape.material = flat;
  shape.layerMask = hidden;
  shape.setEnabled(true);
  const size = stage.isLowDetail() ? 128 : 256;
  const map = new RenderTargetTexture('wv player shade', size, scene, { generateMipMaps: true });
  map.activeCamera = eye;
  map.renderList = [shape];
  map.clearColor = new Color4(0, 0, 0, 1);
  map.wrapU = map.wrapV = 0;
  map.getAlphaFromRGB = true;
  scene.customRenderTargets.push(map);

  const right = Vector3.Cross(Vector3.Up(), toLamp.scale(-1)).normalize();
  const up = Vector3.Cross(toLamp.scale(-1), right).normalize();
  const shadow = new Mesh('wv player shadow', scene);
  shadow.isPickable = false;
  const dark = (name: string) => {
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true;
    m.diffuseColor.setAll(0);
    m.emissiveColor.set(0.012, 0.016, 0.045);
    m.specularColor.setAll(0);
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    return m;
  };
  const layers = [
    { grow: 1, slide: 1, alpha: 0.4, y: 0 },
    { grow: 1.22, slide: 0.5, alpha: 0.2, y: 0.0015 },
  ].map(({ grow, slide, alpha, y }, i) => {
    const positions: number[] = [];
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const c = right.scale(a * half).add(up.scale(b * half));
      c.y += middle;
      const k = c.y / toLamp.y;
      // The faint one lies closer to him, as from a lamp more overhead.
      positions.push(
        (c.x - toLamp.x * k) * grow,
        0,
        (c.z - toLamp.z * k * slide - c.z * (1 - slide)) * grow,
      );
    }
    const patch = new Mesh('wv player shadow ' + i, scene);
    const v = new VertexData();
    v.positions = positions;
    v.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    v.indices = [0, 1, 2, 0, 2, 3];
    v.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    v.applyToMesh(patch);
    patch.isPickable = false;
    patch.parent = shadow;
    patch.position.y = ground + y;
    const m = dark('wv player shadow ' + i);
    m.opacityTexture = map;
    patch.material = m;
    return { m, alpha };
  });
  const contact = new Mesh('wv player contact', scene);
  {
    const v = new VertexData();
    v.positions = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
    v.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    v.indices = [0, 1, 2, 0, 2, 3];
    v.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    v.applyToMesh(contact);
  }
  contact.isPickable = false;
  contact.parent = shadow;
  contact.position.y = ground + 0.003;
  const spot = dark('wv player contact');
  spot.diffuseTexture = null;
  spot.opacityTexture = soft(stage);
  contact.material = spot;
  return {
    mesh: shadow,
    /** `x`, `z`: where he stands. `lift`: how high his feet are, metres in the court. */
    update(x: number, z: number, lift: number, width: number) {
      eye.position.copyFrom(toLamp).scaleInPlace(7);
      eye.position.x += x;
      eye.position.y += middle + lift;
      eye.position.z += z;
      // Higher up, the shadow slides away from under him and fades.
      const slide = lift / toLamp.y;
      shadow.position.set(x - toLamp.x * slide, 0, z - toLamp.z * slide);
      const k = 1 / (1 + lift * 1.6);
      for (const { m, alpha } of layers) m.alpha = alpha * k;
      spot.alpha = 0.62 * Math.max(0, 1 - lift * 3.2);
      contact.scaling.set(0.34 * playerScale + width, 1, 0.3 * playerScale);
    },
  };
}
