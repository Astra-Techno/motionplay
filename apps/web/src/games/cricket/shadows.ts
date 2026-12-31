/**
 * Real shadows on the grass for the price of a few small drawing calls: a light version of every man
 * is drawn once more for each floodlight, pressed flat along its light. No shadow map, so it also
 * works on a TV. Several lamps give several pale shadows, as at every night match. Pieces of one
 * figure lie over each other; the stencil lets each lamp darken a point only once. Every flat
 * shadow shares its figure's geometry and one material per lamp, so the whole set adds no
 * geometry and almost no state changes; on a weak chip far men cast from fewer lamps (ground.ts).
 */
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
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

export interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** How much of the light on the ground is this lamp's: that much is missing in its shadow. */
  readonly share: number;
}
/** The masts are drawn nearer than they are, so their light falls a little steeper than it looks. */
const steep = 1.45;
const notEqual = 0x0205,
  replace = 0x1e01,
  keep = 0x1e00;

export function groundShadows(stage: Stage, lamps: readonly Lamp[], name = 'cr shadow') {
  const { scene } = stage;
  const marks = scene.getEngine().isStencilEnable;
  const looks = lamps.map((lamp, i) => {
    const dark = new StandardMaterial(`${name} ${i}`, scene);
    dark.disableLighting = true;
    dark.diffuseColor.setAll(0);
    dark.emissiveColor.set(0.02, 0.03, 0.04);
    dark.specularColor.setAll(0);
    dark.alpha = lamp.share;
    dark.disableDepthWrite = true;
    // Without a stencil only the side towards the lamp is drawn: that covers most
    // points once, and folds and crossing limbs come out a little darker.
    dark.backFaceCulling = !marks;
    // Each lamp marks the points it has darkened with a bit of its own.
    const bit = 1 << i;
    dark.stencil.enabled = marks;
    dark.stencil.func = dark.stencil.backFunc = notEqual;
    dark.stencil.funcRef = bit;
    dark.stencil.funcMask = bit;
    dark.stencil.mask = bit;
    dark.stencil.opStencilDepthPass = dark.stencil.backOpStencilDepthPass = replace;
    dark.stencil.opDepthFail = dark.stencil.backOpDepthFail = keep;
    dark.stencil.opStencilFail = dark.stencil.backOpStencilFail = keep;
    return dark;
  });
  const pairs: { from: Mesh; flat: Mesh; world: Matrix; lamp: Lamp; stands: () => Vector3 }[] = [];
  const way = new Vector3();

  return {
    /**
     * From now on `shape` throws a shadow for each of the first `most` lamps. `stands` says where on
     * the ground its owner is; `shown` when it is there at all.
     */
    cast(shape: Mesh, stands: () => Vector3, which = lamps.map((_, i) => i)): void {
      for (const i of which) {
        const flat = new Mesh(`${name} ${shape.name} ${i}`, scene);
        shape.geometry!.applyToMesh(flat);
        flat.skeleton = shape.skeleton;
        flat.numBoneInfluencers = shape.numBoneInfluencers;
        flat.material = looks[i]!;
        // Colours and pictures on the figure say nothing about its shadow.
        flat.useVertexColors = false;
        flat.isPickable = false;
        // Always active: the flat's bounds are the unpressed figure's, not the shadow's, so a
        // frustum test against them would cull shadows that are on the grass in plain sight.
        // Visibility still follows the figure each frame in draw() below.
        flat.alwaysSelectAsActiveMesh = true;
        pairs.push({ from: shape, flat, world: Matrix.Identity(), lamp: lamps[i]!, stands });
      }
    },
    /** After the figures have moved, before the picture is drawn. */
    draw(): void {
      for (const { from, flat, world, lamp, stands } of pairs) {
        const on = from.isEnabled();
        if (flat.isVisible !== on) flat.isVisible = on;
        if (!on) continue;
        const at = stands();
        way.set(at.x - lamp.x, -lamp.y * steep, at.z - lamp.z);
        from.computeWorldMatrix(true).multiplyToRef(flatten(way), world);
        flat.freezeWorldMatrix(world);
      }
    },
    dispose(): void {
      for (const { flat } of pairs) flat.dispose();
      for (const m of looks) m.dispose();
    },
  };
}
