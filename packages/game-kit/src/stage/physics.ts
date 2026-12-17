/**
 * Lazy Havok physics (v2). Nothing here is imported until a game asks for
 * physics, so the ~1.5 MB wasm is only fetched on demand.
 */
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';

export interface PhysicsHandle {
  readonly plugin: HavokPlugin;
}

/**
 * Loads Havok and enables physics on the scene. Resolves null (and logs a
 * warning) if the wasm cannot be loaded, so callers can carry on without it.
 */
export async function enableHavokPhysics(
  scene: Scene,
  gravity: { x: number; y: number; z: number } = { x: 0, y: -9.81, z: 0 },
): Promise<PhysicsHandle | null> {
  try {
    const [{ default: HavokPhysics }, { default: wasmUrl }] = await Promise.all([
      import('@babylonjs/havok'),
      import('@babylonjs/havok/lib/esm/HavokPhysics.wasm?url'),
    ]);
    await import('@babylonjs/core/Physics/joinedPhysicsEngineComponent');
    await import('@babylonjs/core/Physics/v2/physicsEngineComponent');
    const { HavokPlugin: Plugin } = await import('@babylonjs/core/Physics/v2/Plugins/havokPlugin');
    const instance = await HavokPhysics({ locateFile: () => wasmUrl });
    const plugin = new Plugin(true, instance);
    scene.enablePhysics(new Vector3(gravity.x, gravity.y, gravity.z), plugin);
    if (!scene.getPhysicsEngine()) throw new Error('physics engine was not created');
    return { plugin };
  } catch (err) {
    console.warn('[stage] Havok physics unavailable, continuing without it:', err);
    return null;
  }
}
