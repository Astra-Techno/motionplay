/**
 * Real shadows on the grass for the price of a few small drawing calls: every piece of a figure is
 * drawn once more, pressed flat along the light. No shadow map, so it also works on a TV. Pieces of
 * one figure lie over each other; the stencil lets each point darken only once.
 */
import { Matrix, type Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Stage } from '@mp/game-kit';

/** Height of the flat shadows over the grass, just above the pitch and its lines. */
export const shadowHeight = 0.018;

/** Presses a point down to the ground along `light` (which must point down). */
export function flatten(light: Pick<Vector3, 'x' | 'y' | 'z'>, height = shadowHeight): Matrix {
  const [a, b] = [-light.x / light.y, -light.z / light.y];
  // Babylon multiplies rows: x' = x + a (y - height), z' = z + b (y - height), y' = height.
  return Matrix.FromValues(
    ...[1, 0, 0, 0],
    ...[a, 0, b, 0],
    ...[0, 0, 1, 0],
    ...[-a * height, height, -b * height, 1],
  );
}

const equal = 0x0202,
  increase = 0x1e02,
  keep = 0x1e00;

/** What may cast: a mesh that moves by its world matrix. */
export function groundShadows(
  stage: Stage,
  light: Vector3,
  options: { strength?: number; name?: string } = {},
) {
  const { scene } = stage;
  const press = flatten(light);
  const dark = new StandardMaterial(options.name ?? 'cr shadow', scene);
  dark.disableLighting = true;
  dark.diffuseColor.setAll(0);
  dark.emissiveColor.set(0.01, 0.05, 0.05);
  dark.specularColor.setAll(0);
  dark.alpha = options.strength ?? 0.46;
  dark.backFaceCulling = false;
  dark.disableDepthWrite = true;
  dark.stencil.enabled = true;
  dark.stencil.func = equal;
  dark.stencil.funcRef = 0;
  dark.stencil.opStencilDepthPass = increase;
  dark.stencil.opDepthFail = keep;
  dark.stencil.opStencilFail = keep;
  const pairs: { from: Mesh; flat: Mesh; world: Matrix }[] = [];

  return {
    material: dark,
    /** From now on `mesh` has a shadow. */
    cast(...meshes: Mesh[]): void {
      for (const from of meshes) {
        if (!from.geometry) continue;
        const flat = new Mesh('cr shadow ' + from.name, scene);
        from.geometry.applyToMesh(flat);
        flat.material = dark;
        // Colours and pictures on the figure say nothing about its shadow.
        flat.useVertexColors = false;
        flat.isPickable = false;
        flat.alwaysSelectAsActiveMesh = true;
        pairs.push({ from, flat, world: Matrix.Identity() });
      }
    },
    /** After the figures have moved, before the picture is drawn. */
    draw(): void {
      for (const { from, flat, world } of pairs) {
        const on = from.isVisible && from.isEnabled();
        if (flat.isVisible !== on) flat.isVisible = on;
        if (!on) continue;
        from.computeWorldMatrix(true).multiplyToRef(press, world);
        flat.freezeWorldMatrix(world);
      }
    },
    dispose(): void {
      for (const { flat } of pairs) flat.dispose();
      dark.dispose();
    },
  };
}
