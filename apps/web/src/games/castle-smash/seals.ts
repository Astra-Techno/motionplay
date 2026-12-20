import { enableHavokPhysics, type Stage } from '@mp/game-kit';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { courtyard } from './courtyard';
import { gates, type Quest } from './rules';

export async function seals(stage: Stage, world: Awaited<ReturnType<typeof courtyard>>) {
  const { scene } = stage;
  const { material, rooms } = world;
  const physics = await enableHavokPhysics(scene, { x: 0, y: -13, z: 0 });
  if (physics) {
    scene.getPhysicsEngine()!.setSubTimeStep(1000 / 60);
    const floor = B.CreateBox('collision', { width: 25, height: 0.3, depth: 25 }, scene);
    floor.position.y = -0.15;
    floor.isVisible = false;
    new PhysicsAggregate(floor, PhysicsShapeType.BOX, { mass: 0 }, scene);
  }
  const brass = material('#ffb438', 0.67, 0.15),
    iron = material('#252038', 0.42);
  const masonry = ['#867c72', '#6096bb', '#725285', '#423454'];
  const brick = B.CreateBox('blocks', {}, scene);
  brick.material = material(masonry[0]!);
  brick.isVisible = false;
  const walls = rooms.map((room, i) => {
    const root = new TransformNode('seal', scene);
    root.parent = room;
    root.position.z = 6.48;
    const tone = gates[i]!.color;
    const energy = material(tone, 0, 1.95);
    const blocks = [];
    const face = brick.clone('wall ' + i);
    face.material = material(masonry[i]!);
    face.isVisible = false;
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 6; k++) {
        const b = face.createInstance('brick');
        b.parent = root;
        b.scaling.set(0.726, 0.748, 0.44);
        b.position.set((k - 2.5) * 0.744, 0.405 + j * 0.77, 0.035 * Math.sin(j * 7 + k));
        face.receiveShadows = true;
        blocks.push(b);
      }
    const seal = new TransformNode('crest', scene);
    seal.parent = root;
    seal.position.set(0, 1.66, -0.32);
    for (const [j, d] of [2.34, 2.17, 1.74, 1.57].entries()) {
      const disk = B.CreateCylinder('coin', { height: 0.11, diameter: d, tessellation: 32 }, scene);
      disk.parent = seal;
      disk.rotation.x = Math.PI / 2;
      disk.position.z = -j * 0.08;
      disk.material = j % 2 ? iron : brass;
    }
    const runes = B.CreateBox('inlay', { width: 0.084, height: 0.118, depth: 0.09 }, scene);
    runes.isVisible = false;
    runes.material = energy;
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 12;
      const line = runes.createInstance('rune');
      line.parent = seal;
      line.position.set(0.968 * Math.sin(a), 0.968 * Math.cos(a), -0.18);
      line.rotation.z = -a + (j % 3 ? 0 : Math.PI / 4);
    }
    const shard = B.CreatePolyhedron('heart', { type: 1, size: 0.65 }, scene);
    shard.parent = seal;
    shard.position.z = -0.4;
    shard.scaling.set(0.81, 1.13, 0.39);
    shard.material = energy;
    const cracks = Array.from({ length: 8 }, (_, j) => {
      const a = (j * Math.PI) / 4 + 0.1;
      const path = Array.from({ length: 6 }, (_, k) => {
        const r = 0.95 + 0.22 * k,
          angle = a + 0.068 * Math.sin(j * 5 + 4 * k);
        return new Vector3(Math.cos(angle) * r, Math.sin(angle) * r * 0.72, -0.02);
      });
      const line = B.CreateTube('fracture', { path, radius: 0.025, tessellation: 4 }, scene);
      line.material = energy;
      line.parent = seal;
      return line;
    });
    return { root, blocks, shard, cracks, face, energy };
  });
  const pieces: {
    body: PhysicsAggregate | null;
    mesh: ReturnType<typeof brick.createInstance>;
    velocity: Vector3;
  }[] = [];
  function clean() {
    for (const p of pieces) {
      p.body?.dispose();
      p.mesh.dispose();
    }
    pieces.length = 0;
  }
  let age = 0,
    flash = 0;
  const burst = B.CreatePolyhedron('cinder', { type: 1, size: 0.068 }, scene);
  burst.material = brass;
  burst.isVisible = false;
  const sparks = Array.from({ length: 52 }, () => burst.createInstance('spark'));
  let impact = 0;
  function strike(q: Quest, broken: boolean) {
    impact = q.side;
    flash = 1;
    const wall = walls[impact]!;
    if (!broken) return;
    clean();
    age = 0;
    for (const [index, b] of wall.blocks.entries()) {
      const mesh = wall.face.createInstance('falling stone');
      mesh.position.copyFrom(b.getAbsolutePosition());
      mesh.rotation.y = (q.side * Math.PI) / 2;
      mesh.scaling.copyFrom(b.scaling);
      const theta = (q.side * Math.PI) / 2;
      const v = ((index % 6) - 2.5) * 1.35,
        w = -1.6 - 2 * Math.sin(index * 9) ** 2;
      const velocity = new Vector3(
        Math.cos(theta) * v + Math.sin(theta) * w,
        1.4 + index * 0.16,
        Math.cos(theta) * w - Math.sin(theta) * v,
      );
      const body = physics
        ? new PhysicsAggregate(
            mesh,
            PhysicsShapeType.BOX,
            { mass: 1, friction: 0.66, restitution: 0.23 },
            scene,
          )
        : null;
      body?.body.setLinearVelocity(velocity);
      body?.body.setAngularVelocity(new Vector3((index % 4) - 2, 2, 3));
      pieces.push({ mesh, body, velocity });
    }
  }
  function update(q: Quest, time: number, dt: number) {
    const sec = dt / 1000;
    flash = Math.max(0, flash - sec * 2.15);
    for (const [i, w] of walls.entries()) {
      w.root.setEnabled(i >= q.unlocked);
      if (i < q.unlocked) continue;
      const amount = i === q.unlocked ? q.count / gates[i]!.pattern.length : 0;
      w.root.position.z = 6.48 + (i === impact ? Math.sin(flash * 12) * flash * 0.1 : 0);
      w.shard.rotation.y = 0.34 * Math.sin(time * 2);
      w.shard.scaling.y = 1.08 + 0.1 * Math.sin(time * 4);
      w.cracks.forEach((m, j) => m.setEnabled(j < amount * 8));
    }
    const a = (impact * Math.PI) / 2;
    sparks.forEach((m, j) => {
      m.isVisible = flash > 0;
      if (!m.isVisible) return;
      const u = 1 - flash,
        r = u * (1 + (j % 6)) * 0.67,
        x = r * Math.sin(j * 2.4),
        z = 5.65 - u * (j % 7) * 0.53;
      m.position.set(
        Math.cos(a) * x + Math.sin(a) * z,
        1.65 + r * Math.cos(j * 2.4) + u * 1.8 - u * u * 3,
        Math.cos(a) * z - Math.sin(a) * x,
      );
      m.scaling.setAll(flash * 1.42);
    });
    if (pieces.length) {
      age += sec;
      for (const p of pieces) {
        if (!p.body) {
          p.velocity.y -= 13 * sec;
          p.mesh.position.addInPlace(p.velocity.scale(sec));
          if (p.mesh.position.y < 0.36) {
            p.mesh.position.y = 0.36;
            p.velocity.y = Math.abs(p.velocity.y) * 0.26;
          }
          p.mesh.rotation.x += sec * 3;
        }
        if (age > 1.22) p.mesh.scaling.scaleInPlace(Math.exp(-sec * 6));
      }
      if (age > 1.96) clean();
    }
  }
  return {
    update,
    strike,
    reset() {
      clean();
      flash = 0;
    },
    dispose: clean,
  };
}
