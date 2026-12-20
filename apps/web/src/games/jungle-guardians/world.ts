import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { stretch, canopyLight, leafPattern } from './terrain';
import { loadModel } from '@mp/game-kit';
import cascade from './assets/cascade.glb?url';
import shrine from './assets/jaguar-gate.glb?url';
import { bend, heightAt, type Run } from './runner';
import type { Visuals } from './consoleVisuals';

export async function world(v: Visuals) {
  const { stage, scene, stone, oval, paint } = v;
  stage.usePerspective();
  scene.fogDensity = 0.02;
  scene.clearColor = new Color4(0.55, 0.86, 0.95, 1);
  const mask = canopyLight(scene),
    leaf = leafPattern(scene);
  const chunks = Array.from({ length: 8 }, (_, i) => stretch(scene, i * 12, mask, leaf));
  const [gate, cliff] = await Promise.all([loadModel(scene, shrine), loadModel(scene, cascade)]);
  gate.material = paint('#fff7d9');
  const jade = paint('#fff7d9');
  jade.emissiveFresnelParameters.isEnabled = false;
  jade.emissiveColor.set(0.83, 0.86, 0.77);
  jade.useEmissiveAsIllumination = false;
  jade.linkEmissiveWithDiffuse = true;
  const arches = Array.from({ length: 4 }, () => gate.createInstance('jaguar'));
  const water = stone('#16c6c1', 0.23);
  const wave = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < 128 * 128; i++) {
    const u = ((i % 128) * Math.PI) / 64,
      w = (Math.floor(i / 128) * Math.PI) / 64;
    const a = 7 * w + 2 * Math.sin(3 * u + w) + Math.sin(13 * u);
    wave.set([128 + 36 * Math.sin(a), 128 + 76 * Math.cos(a + 8 * w), 230, 255], 4 * i);
  }
  const texture = RawTexture.CreateRGBATexture(wave, 128, 128, scene);
  texture.uScale = 7;
  texture.vScale = 6;
  water.bumpTexture = texture;
  const pool = B.CreateGround('river', { width: 110, height: 140 }, scene);
  pool.material = water;
  const mist = oval(null, '#fff4ac', 0, 0, 0, 0.06, 0.06, 0.06);
  paint('#fff4ac').emissiveColor.set(1, 0.84, 0.38);
  const pollen = Array.from({ length: 48 }, (_, i) => (i ? mist.createInstance('firefly') : mist));
  cliff.material = jade;
  const foam = oval(null, '#daffff', 0, 0, 0, 0.083, 1.15, 0.08);
  foam.isVisible = false;
  const cascades = Array.from({ length: 8 }, (_, i) => {
    const fall = cliff.createInstance('waterfall');
    fall.rotation.y = Math.PI + (i % 2 ? 1.13 : -1.13);
    const drops = Array.from({ length: 6 }, (_, j) => {
      const drop = foam.createInstance('spray');
      drop.parent = fall;
      drop.position.set((j - 2.5) * 0.48, 0, 0.62);
      return drop;
    });
    return { fall, drops };
  });
  const wings = Array.from({ length: 8 }, (_, i) => {
    const wing = oval(null, i % 2 ? '#ff8b23' : '#13d9ff', 0, 0, 0, 0.29, 0.035, 0.31);
    return [wing, wing.createInstance('wing')];
  });
  const morning = new Color3(0.68, 0.9, 0.81),
    night = new Color3(0.23, 0.12, 0.45),
    blue = new Color3(0.46, 0.84, 0.94);
  let cave = 0,
    lagoon = 0,
    follow = 0;
  // Feathered shafts share one alpha mask. Depth testing clips them at the canopy.
  const pixels = new Uint8Array(128 * 128 * 4);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 128; i++) {
      const t = j / 127,
        u = i / 127;
      const falloff = Math.exp(-((u - 0.5) ** 2) * 23) * Math.sin(t * Math.PI) ** 1.4;
      const gaps =
        0.62 + 0.22 * Math.sin(u * 32) + 0.11 * Math.sin(u * 79) + 0.05 * Math.sin(u * 130);
      pixels.set([255, 255, 255, Math.round(255 * falloff * gaps)], 4 * (128 * j + i));
    }
  const sun = paint('#ffda82');
  sun.disableLighting = true;
  sun.emissiveFresnelParameters.isEnabled = false;
  sun.emissiveColor.set(1, 0.79, 0.36);
  sun.opacityTexture = RawTexture.CreateRGBATexture(pixels, 128, 128, scene);
  sun.opacityTexture.hasAlpha = true;
  sun.alphaMode = 1;
  const shaft = B.CreatePlane('sunbreak', { width: 7.6, height: 15 }, scene);
  shaft.material = sun;
  const rays = [shaft, shaft.createInstance('sunbreak'), shaft.createInstance('sunbreak')];
  const target = new Vector3();
  return (run: Run, time: number, dt: number, playing: boolean) => {
    const d = run.distance,
      y = heightAt(d),
      x = bend(d);
    const k = 1 - Math.exp(-dt / 420);
    cave += ((run.path === 'crystal-cave' ? 1 : 0) - cave) * k;
    lagoon += ((run.path === 'splash-lagoon' ? 1 : 0) - lagoon) * k;
    const fog = scene.fogColor;
    Color3.LerpToRef(morning, night, cave, fog);
    Color3.LerpToRef(fog, blue, lagoon, fog);
    scene.clearColor.set(fog.r, fog.g, fog.b, 1);
    stage.keyLight.diffuse.set(1 - 0.28 * cave, 0.9 - 0.34 * cave, 0.73 + 0.27 * cave);
    const low = stage.getTier() === 'low' || stage.engine.getRenderWidth() <= 640;
    sun.alpha = 0.34 * (1 - cave);
    rays.forEach((ray, i) => {
      const z = ((i * 16 - (d % 48) + 48) % 48) - 6;
      ray.isVisible = !low && cave < 0.96 && z > 0;
      ray.scaling.x = Math.min(1, Math.max(0.001, z / 5));
      ray.position.set(bend(d + z) - 1.8, 5.15, z);
      ray.rotation.z = 0.64;
    });
    arches.forEach((arch, i) => {
      const z = ((i * 24 + 15 - (d % 96) + 96 + 9) % 96) - 9;
      arch.isVisible = z < (low ? 35 : 53);
      arch.position.set(bend(d + z), heightAt(d + z) - 0.15, z);
      arch.rotation.y = Math.PI + Math.atan((bend(d + z + 3) - bend(d + z)) / 3);
    });
    chunks.forEach((chunk, i) => {
      const start = i * 12;
      const wrap = 96 * Math.ceil((d - 24 - start) / 96);
      const ahead = start + wrap - d;
      const active = ahead < (low ? 43 : 57);
      for (const mesh of Object.values(chunk)) mesh.position.z = wrap - d;
      chunk.base.setEnabled(active);
      chunk.plants.setEnabled(active && ahead < (low ? 24 : 42));
      chunk.shore.setEnabled(active);
      chunk.forest.setEnabled(active && lagoon < 0.95);
      chunk.plants.position.x = 0.055 * Math.sin(time * 1.5 + i);
      chunk.plants.scaling.y = 1 - lagoon * 0.73;
      chunk.gems.setEnabled(active && cave > 0.01);
      chunk.gems.scaling.y = Math.max(0.001, cave);
    });
    pool.position.set(x, y - 1.2 + lagoon * 0.47, 24);
    texture.uOffset = time * 0.06;
    texture.vOffset = -d / 22;
    cascades.forEach(({ fall, drops }, i) => {
      const z = ((i * 12 - (d % 96) + 96) % 96) - 6;
      fall.setEnabled(z < 42 && lagoon > 0.15);
      fall.position.set(bend(d + z) + (i % 2 ? 1 : -1) * (10.4 - lagoon * 3.7), y - 0.86, z);
      drops.forEach((drop, j) => {
        drop.position.y = 5.7 - ((time * (4 + j * 0.38) + i + j * 1.67) % 5.2);
      });
    });
    wings.forEach((pair, i) => {
      const z = ((i * 5 - (d % 40) + 40) % 40) - 5;
      const a = 1.18 * Math.sin(time * 21 + i);
      const offset = (i % 2 ? 1 : -1) * (3.4 + Math.sin(i + time));
      pair.forEach((wing, j) => {
        wing.isVisible = !low;
        const side = j ? 1 : -1;
        wing.position.set(
          bend(d + z) + offset + side * 0.125 * Math.cos(a),
          1.9 + 0.47 * Math.sin(time * 3 + i),
          z,
        );
        wing.rotation.z = side * a;
      });
    });
    pollen.forEach((m, i) => {
      m.isVisible = !low || i % 2 === 0;
      const z = ((i * 3.67 - (d % 32) + 32) % 32) - 3;
      m.position.set(
        bend(d + z) + 5 * Math.sin(i * 9 + time * 0.18),
        1.8 + 1.48 * Math.sin(time + i * 7),
        z,
      );
      m.scaling.setAll(0.055 + 0.023 * Math.sin(i + time));
    });
    follow += ((stage.reducedMotion ? 0 : run.x * 0.32) - follow) * (1 - Math.exp(-dt / 180));
    const cam = stage.camera;
    const end = Math.min(1, Math.max(0, (run.ms - 87000) / 1150));
    const ratio = stage.engine.getAspectRatio(cam);
    cam.fov = Math.max(0.88, Math.min(1.45, 1.25 / ratio)) - 0.09 * end;
    cam.position.set(
      x + follow - (bend(d + 5) - x) * 0.84,
      y + 4.05 - end * 1.64,
      -7.6 - end * 0.85,
    );
    target.set(bend(d + 6) + follow * 0.35, y + (playing ? 0.54 : 1.06) + end * 0.52, 6 - end * 5);
    cam.setTarget(target);
  };
}
