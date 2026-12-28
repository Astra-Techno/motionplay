// @vitest-environment jsdom
/** Wall Volley's hall as hall_pack.py made it: whole, light enough for a TV, and out of the way. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Ray } from '@babylonjs/core/Culling/ray';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { arena } from '../../apps/web/src/games/wall-volley/arena';
import { readHall } from '../../apps/web/src/games/wall-volley/hallShapes';
import { NO_POSE } from '../../apps/web/src/games/wall-volley/poses';
import { Rally, courtHalf, wallZ } from '../../apps/web/src/games/wall-volley/rally';
import { stands } from '../../apps/web/src/games/wall-volley/stands';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { fakeStage, noCanvas } from './helpers/nullStage';

const dir = resolve(__dirname, '../../apps/web/src/games/wall-volley/art/hall');
const file = readFileSync(resolve(dir, 'hall.bin'));
const shapes = readHall(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
beforeAll(noCanvas);

function look(stage: ReturnType<typeof fakeStage>) {
  const map = () => new Texture(null, stage.scene);
  return { shapes, walls: map(), wood: map(), paint: map(), light: map(), shine: map() };
}

describe('Wall Volley hall', () => {
  it('is small enough for the app and for a TV', () => {
    const bytes = readdirSync(dir).reduce((sum, f) => sum + statSync(resolve(dir, f)).size, 0);
    expect(bytes).toBeLessThan(1_500_000);
    expect(shapes['hall']!.indices.length / 3).toBeLessThan(12_000);
    for (const [name, p] of Object.entries(shapes)) {
      expect(p!.uvs.length / 2, name).toBe(p!.positions.length / 3);
      expect(p!.colors.length / 4, name).toBe(p!.positions.length / 3);
      expect(Math.max(...p!.indices), name).toBeLessThan(p!.positions.length / 3);
    }
  });
  it('leaves the court free and has the stands where the crowd sits', () => {
    const { positions: p } = shapes['hall']!;
    const steps = new Set<number>();
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
      if (z < wallZ - 0.7 && y < 8) expect(Math.abs(x)).toBeGreaterThan(courtHalf + 2);
      for (let row = 0; row < stands.rows; row++)
        if (Math.abs(y - stands.y(row)) < 1e-3 && Math.abs(Math.abs(x) - stands.x(row)) < 0.5)
          steps.add(row);
    }
    expect(steps.size).toBe(stands.rows);
  });
  it('shows its faces to the court, and nothing hides the rebound wall', () => {
    const { positions, indices } = shapes['hall']!;
    const normals: number[] = [];
    VertexData.ComputeNormals([...positions], [...indices], normals);
    // The first shapes seen straight ahead from the camera must face it.
    const stage = fakeStage(true);
    const view = arena(stage, { hall: look(stage) });
    const r = new Rally(seededRandom(11));
    for (let i = 0; i < 60; i++) view.draw(r, 1 / 60, NO_POSE, null);
    stage.scene.render();
    const eye = stage.camera.position;
    for (let x = -4.4; x <= 4.4; x += 0.8)
      for (let y = 2.6; y <= 5.6; y += 0.6) {
        const ray = new Ray(eye, new Vector3(x, y, wallZ).subtract(eye).normalize(), 40);
        const hit = stage.scene.pickWithRay(
          ray,
          (m) => m.isEnabled() && m.isVisible && !/^wv (ball|trail)/.test(m.name),
        );
        expect(hit?.pickedPoint?.z ?? 0, `${hit?.pickedMesh?.name} at ${x}, ${y}`).toBeGreaterThan(
          wallZ - 0.6,
        );
      }
    const wall = normals.filter(
      (_, i) => i % 3 === 2 && Math.abs(positions[i]! - (wallZ + 0.01)) < 1e-3,
    );
    expect(wall.length).toBeGreaterThanOrEqual(4);
    expect(wall.filter((z) => z < -0.9).length).toBeGreaterThanOrEqual(4);
    // The dance darkens the hall and the light strips follow the crowd without an error.
    for (let i = 0; i < 60; i++)
      view.draw(r, 1 / 60, NO_POSE, null, false, { x: 0, beat: i / 30, energy: 1 });
    stage.scene.dispose();
    stage.engine.dispose();
  });
});
