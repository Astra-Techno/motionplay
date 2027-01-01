/**
 * The ball's trail: one soft ribbon that always turns its flat side to the camera, longer and
 * brighter the faster the ball flies. One small mesh and one draw call, so it stays on for the TV
 * graphics setting too.
 */
import type { Scene } from '@babylonjs/core/scene';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Pool } from '@mp/game-kit';

/** Points kept by default: 0.75 s at 60 frames a second. */
const defaultPoints = 45;

interface Past {
  x: number;
  y: number;
  z: number;
  age: number;
}

/** `soft`: a picture that fades the ribbon towards its two edges; without it the edges are sharp. */
export function ballTrail(
  scene: Scene,
  camera: FreeCamera,
  name = 'wv trail',
  soft: Texture | null = null,
  points = defaultPoints,
) {
  const mesh = new Mesh(name, scene);
  const positions = new Float32Array(points * 2 * 3);
  const colors = new Float32Array(points * 2 * 4);
  const indices: number[] = [];
  for (let i = 0; i < points - 1; i++) {
    const k = i * 2;
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  if (soft)
    data.uvs = Float32Array.from({ length: points * 4 }, (_, i) =>
      i % 4 === 2 ? 1 : i % 2 ? 0.5 : 0,
    );
  data.applyToMesh(mesh, true);
  mesh.hasVertexAlpha = true;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  const mat = new StandardMaterial(name, scene);
  mat.disableLighting = true;
  mat.diffuseColor.setAll(1);
  mat.emissiveColor.setAll(1);
  mat.specularColor.setAll(0);
  mat.backFaceCulling = false;
  if (soft) mat.opacityTexture = soft;
  mesh.material = mat;

  let past: Past[] = [];
  // One point is taken and one given back every frame: pooled, so a rally
  // allocates nothing here after the first flight.
  const pool = new Pool<Past>(() => ({ x: 0, y: 0, z: 0, age: 0 }));
  const along = new Vector3();
  const view = new Vector3();
  const side = new Vector3(1, 0, 0);
  const wanted = new Vector3();

  return {
    mesh,
    clear() {
      for (const p of past) pool.release(p);
      past = [];
      mesh.isVisible = false;
    },
    /** `life` is how many seconds of flight show; `width` in metres at the ball. */
    draw(
      dt: number,
      at: { x: number; y: number; z: number },
      look: { color: Color3; life: number; width: number; strength: number },
    ) {
      if (dt > 0) {
        for (const p of past) p.age += dt;
        const head = pool.acquire();
        head.x = at.x;
        head.y = at.y;
        head.z = at.z;
        head.age = 0;
        past.unshift(head);
        while (past.length > points || (past.length && past.at(-1)!.age > look.life))
          pool.release(past.pop()!);
      }
      mesh.isVisible = past.length > 2;
      if (!mesh.isVisible) return;
      const n = past.length;
      for (let i = 0; i < points; i++) {
        // Unused points pile up on the last one: no area, nothing drawn.
        const p = past[Math.min(i, n - 1)]!;
        const newer = past[Math.max(0, Math.min(i, n - 1) - 1)]!;
        const older = past[Math.min(n - 1, i + 1)]!;
        // Always fades out by its last point, also while the flight is only beginning.
        const t = Math.min(1, Math.max(p.age / look.life, i / (n - 1)));
        along.set(newer.x - older.x, newer.y - older.y, newer.z - older.z);
        view.set(camera.position.x - p.x, camera.position.y - p.y, camera.position.z - p.z);
        Vector3.CrossToRef(along, view, wanted);
        const length = wanted.length();
        // Flying straight at the camera there is no side to speak of: keep the last one.
        if (length > 1e-3) {
          wanted.scaleInPlace(1 / length);
          if (Vector3.Dot(wanted, side) < 0) wanted.scaleInPlace(-1);
          side.copyFrom(wanted);
        }
        // Narrow where it leaves the ball, so its flat start never shows beside it.
        const neck = 0.5 + 0.5 * Math.min(1, i / 5);
        const half = i < n ? look.width * 0.5 * neck * (1 - t) ** 0.45 : 0;
        const k = i * 6;
        positions[k] = p.x + side.x * half;
        positions[k + 1] = p.y + side.y * half;
        positions[k + 2] = p.z + side.z * half;
        positions[k + 3] = p.x - side.x * half;
        positions[k + 4] = p.y - side.y * half;
        positions[k + 5] = p.z - side.z * half;
        // White-hot at the ball, the shot's colour behind it.
        const hot = Math.max(0, 1 - t * 3) * 0.45;
        const alpha = look.strength * (1 - t) ** 1.15;
        for (let s = 0; s < 2; s++) {
          const c = (i * 2 + s) * 4;
          colors[c] = look.color.r + (1 - look.color.r) * hot;
          colors[c + 1] = look.color.g + (1 - look.color.g) * hot;
          colors[c + 2] = look.color.b + (1 - look.color.b) * hot;
          colors[c + 3] = alpha;
        }
      }
      mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
      mesh.updateVerticesData(VertexBuffer.ColorKind, colors);
    },
  };
}
