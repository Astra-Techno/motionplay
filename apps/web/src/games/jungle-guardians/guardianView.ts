import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Visuals } from './consoleVisuals';
import { bend, heightAt, type Run } from './runner';
import ellie from './assets/ellie.glb?url';
import momo from './assets/momo.glb?url';
import rio from './assets/rio.glb?url';
import dino from './assets/dino.glb?url';
import tara from './assets/tara.glb?url';
import bamboo from './assets/bamboo.glb?url';

export async function cast(v: Visuals) {
  const { scene, stage, shadow } = v;
  const animals = await Promise.all(
    Object.entries({ ellie, momo, rio, dino, tara, bamboo }).map(async ([id, url]) => {
      const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' });
      asset.addAllToScene();
      const pivot = new TransformNode(id + '-pivot', scene);
      for (const root of asset.rootNodes) root.parent = pivot;
      const baby = id !== 'momo' && id !== 'ellie';
      const hero = id === 'momo';
      const scale = hero ? 0.87 : baby ? 0.6 : 0.93;
      const contact = shadow(0, 0, hero ? 1.42 : 1.9);

      for (const group of asset.animationGroups) {
        group.stop();
        group.start(true, group.name === 'Idle' ? 0.62 : group.name === 'Walk' ? 3.25 : 1.3);
        group.weight = group.name === 'Idle' ? 1 : 0;
      }
      let active = true,
        slide = 0;
      return (run: Run, playing: boolean, paused: boolean, t: number, dt: number, hit: number) => {
        const end = run.finale;
        const visible = hero || (baby ? run.hatch === id : !playing || end || run.ms < 1450);
        pivot.setEnabled(visible);
        contact.setEnabled(visible);
        if (active !== (visible && !paused)) {
          active = visible && !paused;
          for (const group of asset.animationGroups)
            if (active) group.play(true);
            else group.pause();
        }
        if (!active) return;
        const running = playing && !end;
        const attack = hero && running ? Math.sin((Math.PI * run.striking) / 530) : 0;
        const jumping = hero && running && run.airborne > 0;
        const duck = hero && running && run.sliding > 0;
        slide += ((duck ? 1 : 0) - slide) * (1 - Math.exp(-dt / 42));
        const clip =
          end || (!hero && hit > 0)
            ? 'Celebrate'
            : duck
              ? 'Slide'
              : jumping
                ? 'Leap'
                : attack
                  ? run.kicking
                    ? 'Kick'
                    : 'Strike'
                  : running
                    ? 'Walk'
                    : 'Idle';
        for (const group of asset.animationGroups)
          group.weight += ((group.name === clip ? 1 : 0) - group.weight) * (1 - Math.exp(-dt / 72));
        const d = run.distance;
        const drift = hero
          ? running
            ? run.x
            : 0
          : baby
            ? 2.4
            : running
              ? -2.7 - Math.min(1.4, run.ms * 0.002)
              : -2.7;
        const z = hero
          ? attack * 0.67
          : !running
            ? 0.64
            : run.ms < 1450
              ? 2.8 - run.ms * 0.004
              : -1.28;
        const x = bend(d + z) + drift;
        const y = heightAt(d + z);
        const bob = stage.reducedMotion
          ? 0
          : end
            ? 0.43 * Math.abs(Math.sin(t * 6))
            : running
              ? 0.108 * Math.abs(Math.sin(t * 10))
              : 0;
        const jump = hero ? run.jump : 0;
        pivot.position.set(x, y + jump + bob * (1 - slide) + slide * 0.56, z - slide * 0.93);
        const lean = hero ? (run.lane * 2.45 - run.x) * 0.14 : 0;
        pivot.rotation.y =
          running && hero
            ? Math.atan((bend(d + 4) - bend(d)) / 4) + lean + attack * (run.kicking ? 1.1 : 1.07)
            : Math.PI + (baby ? 0.36 : -0.25);
        pivot.rotation.z = running && hero ? -lean + run.stumble * 0.0012 : 0;
        pivot.rotation.x = slide * 1.54 + (jump ? 0.16 : 0);
        pivot.scaling.setAll(scale);
        contact.position.set(x, y + 0.036, z);
        contact.scaling.set(1.56 - jump * 0.28, 0.036, 1.07 - jump * 0.17);
      };
    }),
  );
  return (...args: Parameters<(typeof animals)[number]>) =>
    animals.forEach((update) => update(...args));
}
