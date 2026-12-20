import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Stage } from '@mp/game-kit';
import type { courtyard } from './courtyard';
import type { Quest, Strike } from './rules';
import knight from './assets/Knight.glb?url';
import phoenix from '../jungle-guardians/assets/rio.glb?url';
import cub from '../jungle-guardians/assets/tara.glb?url';
import dragon from '../jungle-guardians/assets/dino.glb?url';

export async function actors(stage: Stage, world: Awaited<ReturnType<typeof courtyard>>) {
  const { scene, camera } = stage;
  const [hero, ...friends] = await Promise.all(
    [knight, phoenix, cub, dragon].map(async (url, i) => {
      const model = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' });
      model.addAllToScene();
      const root = new TransformNode('actor', scene);
      for (const r of model.rootNodes) r.parent = root;
      for (const m of model.meshes) {
        if (!i && /Sword|Shield/.test(m.name)) m.setEnabled(false);
        else if (m instanceof Mesh && m.getTotalVertices()) stage.addShadowCaster(m);
      }
      for (const g of model.animationGroups) g.stop();
      const clips = new Map(model.animationGroups.map((g) => [g.name, g]));
      return { root, clips, model };
    }),
  );
  if (!hero) throw Error('No hero');
  const avatar = hero.root;
  let action = '',
    actionMs = 0,
    punch = 0,
    angle = 0,
    shake = 0;
  function play(name: string, rate = 1, repeat = true) {
    if (action === name && repeat) return;
    hero!.clips.get(action)?.stop();
    action = name;
    const group = hero!.clips.get(name)!;
    group.start(repeat, rate);
    if (!repeat)
      actionMs = Math.max(
        220,
        ((group.to - group.from) * 1000) /
          (group.targetedAnimations[0]!.animation.framePerSecond * rate) -
          10,
      );
  }
  function attack(kind: Strike, broken: boolean) {
    play(
      kind === 'punch'
        ? 'Unarmed_Melee_Attack_Punch_' + (punch++ % 2 ? 'A' : 'B')
        : 'Unarmed_Melee_Attack_Kick',
      kind === 'punch' ? 2.1 : 1.68,
      false,
    );
    shake = broken ? 1 : 0.42;
  }
  const glows = hero.model.transformNodes
    .filter((n) => /^hand\.[lr]$/.test(n.name))
    .map((n) => {
      const ball = B.CreateSphere('gauntlet', { diameter: 0.34, segments: 12 }, scene);
      ball.parent = n;
      ball.material = world.material('#ff791c', 0.31, 0.94);
      return ball;
    });
  const wings = [-1, 1].map((s) => {
    const wing = B.CreatePolyhedron('wing', { type: 1, size: 0.65 }, scene);
    wing.parent = friends[2]!.root;
    wing.material = world.material('#ffd742', 0.24, 0.44);
    wing.position.set(0.7 * s, 1.18, -0.14);
    wing.scaling.set(0.93, 0.48, 0.14);
    return wing;
  });
  for (const f of friends) {
    f.root.setEnabled(false);
    f.root.scaling.setAll(0.59);
  }
  const target = new Vector3();
  const shade = B.CreateDisc('contact', { radius: 0.67, tessellation: 32 }, scene);
  shade.rotation.x = Math.PI / 2;
  shade.scaling.y = 0.56;
  shade.material = world.material('#140f21');
  shade.material.alpha = 0.45;
  function update(q: Quest, time: number, dt: number, playing: boolean) {
    const sec = dt / 1000;
    shake = Math.max(0, shake - sec * 2.65);
    actionMs = Math.max(0, actionMs - dt);
    const goal = (q.facing * Math.PI) / 2;
    angle += (goal - angle) * (1 - Math.exp(-sec * 10));
    const turning = Math.abs(goal - angle) > 0.06;
    const end = q.victory && q.hold < 3400;
    const start = !playing && !q.victory;
    if (!actionMs)
      play(
        start ? 'Idle' : end ? 'Cheer' : turning ? 'Running_A' : q.hold ? 'Cheer' : 'Unarmed_Idle',
      );
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    const radius = start ? 3.53 : end ? 3.65 : 4.38 - Math.min(1, Math.abs(goal - angle)) * 1.65;
    const side = start ? -1.54 : end ? -0.86 : -1.54;
    avatar.position.set(sin * radius + cos * side, 0.045, cos * radius - sin * side);
    shade.position.copyFrom(avatar.position);
    shade.position.y = 0.056;
    avatar.rotation.y =
      angle +
      (start
        ? Math.PI + 0.3
        : end
          ? Math.PI - 0.24
          : turning
            ? Math.sign(goal - angle) * 1.28
            : 0.68);
    avatar.scaling.setAll(start ? 1.47 : 1.18);
    for (const orb of glows) orb.setEnabled(q.unlocked > 0);
    friends.forEach((f, i) => {
      const visible = q.unlocked > i + 1 && (end || q.side === i + 1);
      if (visible !== f.root.isEnabled()) {
        f.root.setEnabled(visible);
        const cheer = f.clips.get('Celebrate')!;
        if (visible) cheer.start(true, 1.1);
        else cheer.stop();
      }
      if (!visible) return;
      const dx = end ? [-2.26, 0.59, 1.88][i]! : 0.34;
      const z = end ? 3.97 : 6.22;
      f.root.position.set(
        cos * dx + sin * z,
        0.44 + 0.19 * Math.sin(time * 4 + i),
        cos * z - sin * dx,
      );
      f.root.rotation.y = angle + Math.PI + 0.25 * Math.sin(time * 2);
    });
    wings.forEach(
      (wing, i) => (wing.rotation.z = (i ? 1 : -1) * (0.52 + 0.35 * Math.sin(time * 7))),
    );
    const knock = stage.reducedMotion ? 0 : shake;
    const zoom = start ? -1.67 : end ? -1.6 : -1.95;
    camera.position.set(
      sin * zoom + cos * 0.63,
      2.48 + knock * 0.09 * Math.sin(62 * time),
      cos * zoom - sin * 0.63,
    );
    target.set(
      sin * 6 + knock * 0.08 * Math.cos(49 * time),
      start ? 1.74 : end ? 1.87 : 2.12,
      cos * 6,
    );
    camera.fov =
      Math.max(0.84, Math.min(1.48, 1.36 / stage.engine.getAspectRatio(camera))) - knock * 0.051;
    camera.setTarget(target);
  }
  return {
    attack,
    update,
    reset() {
      actionMs = angle = shake = punch = 0;
      play('Idle');
    },
  };
}
