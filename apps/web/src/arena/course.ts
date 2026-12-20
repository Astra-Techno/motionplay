import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { Scene } from '@babylonjs/core/scene';
import type { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';

function panels(scene: Scene) {
  const n = 256,
    normal = new Uint8Array(n * n * 4),
    tint = new Uint8Array(n * n * 4),
    orm = new Uint8Array(n * n * 4);
  let seed = 812;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      seed = (seed * 16807) % 2147483647;
      const grain = seed / 2147483647 - 0.5,
        i = 4 * (x + n * y);
      const edge = (a: number) => (a < 3 ? 1 - a / 3 : a > 252 ? (252 - a) / 3 : 0);
      const groove = Math.max(Math.abs(edge(x)), Math.abs(edge(y)));
      const tone = 248 - 117 * groove + grain * 12;
      tint.set([tone, tone, tone, 255], i);
      normal.set([128 + edge(x) * 82 + grain * 14, 128 + edge(y) * 82 - grain * 14, 255, 255], i);
      orm.set([255 - 110 * groove, 170 + 55 * groove + grain * 48, 255, 255], i);
    }
  function map(data: Uint8Array) {
    const texture = RawTexture.CreateRGBATexture(data, n, n, scene);
    texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 4;
    return texture;
  }
  return [map(normal), map(orm), map(tint)] as const;
}
export function course(scene: Scene, shadow: CascadedShadowGenerator) {
  const [normal, orm, tint] = panels(scene);
  function finish(hex: string, metal: number, rough: number, textured = false) {
    const m = new PBRMaterial(hex, scene);
    m.albedoColor = Color3.FromHexString(hex).toLinearSpace();
    m.metallic = metal;
    m.roughness = rough;
    if (textured) {
      m.albedoTexture = tint;
      m.bumpTexture = normal;
      m.metallicTexture = orm;
      m.useRoughnessFromMetallicTextureAlpha = false;
      m.useRoughnessFromMetallicTextureGreen = true;
      m.useMetallnessFromMetallicTextureBlue = true;
      m.useAmbientOcclusionFromMetallicTextureRed = true;
    }
    return m;
  }
  const stone = finish('#b5bfc5', 0.12, 0.95, true),
    navy = finish('#253e56', 0.32, 0.65, true),
    white = finish('#edf3f6', 0.12, 0.34),
    gold = finish('#ff8615', 0.26, 0.34),
    rubber = finish('#142435', 0.37, 0.41);
  const strip = finish('#97ebe5', 0.1, 0.25);
  strip.emissiveColor = new Color3(0.12, 1.8, 1.65);
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: PBRMaterial,
    solid = true,
  ) {
    const b = B.CreateBox('module', { width: w, height: h, depth: d }, scene);
    b.material = m;
    b.position.set(x, y, z);
    b.receiveShadows = true;
    b.isPickable = solid;
    if (solid) {
      const uv = b.getVerticesData('uv')!,
        ns = b.getVerticesData('normal')!;
      for (let i = 0; i < uv.length / 2; i++) {
        uv[2 * i] = uv[2 * i]! * Math.max(1, Math.round((ns[i * 3] ? d : w) / 2));
        uv[2 * i + 1] = uv[2 * i + 1]! * Math.max(1, Math.round((ns[i * 3 + 1] ? d : h) / 2));
      }
      b.setVerticesData('uv', uv);
      shadow.addShadowCaster(b);
      new PhysicsAggregate(b, PhysicsShapeType.BOX, { mass: 0, friction: 0.65 }, scene);
    }
    return b;
  }
  box(0, -0.3, 0, 32, 0.6, 36, stone);
  for (const side of [-1, 1]) {
    box(15.8 * side, 0.64, 0, 0.4, 1.28, 36, navy);
    box(0, 0.64, 17.8 * side, 32, 1.28, 0.4, navy);
    box(side * 2, 0.006, 0, 0.07, 0.012, 33, white, false);
    for (let j = -8; j <= 8; j++) box(side * 2.18, 0.008, j * 2, 0.28, 0.016, 0.055, gold, false);
    // Portal and pillars for orbit clearance and contrasting shadow distances.
    for (const z of [3, 13]) {
      box(3.6 * side, 2.6, z, 1.1, 5.2, 1.5, navy);
      box(3.6 * side, 1.32, z - 0.76, 1.08, 0.32, 0.04, gold, false);
      box(3.6 * side, 3.25, z - 0.76, 0.08, 2.6, 0.04, strip, false);
    }
    for (let i = 0; i < 5; i++) {
      const z = -8 + 4 * i;
      box(side * 11, 1 + i * 0.33, z, 2, 2 + i * 0.66, 2, white);
      box(side * 11, 2.02 + i * 0.66, z, 2, 0.04, 2, gold, false);
    }
  }
  for (const z of [3, 13]) {
    box(0, 5.4, z, 8.3, 0.55, 1.5, white);
    box(0, 5.12, z, 5.6, 0.06, 0.44, strip, false);
  }
  for (let i = 0; i < 8; i++)
    box(-6, (i + 1) * 0.115, -4 + i * 0.8, 3.3, (i + 1) * 0.23, 0.8, navy);
  box(-6, 0.92, 5, 3.3, 1.84, 5.6, stone);
  for (const [i, h] of [0.45, 0.8, 1.12].entries()) {
    box(0, h / 2, 6 + i * 3, 3.4, h, 1.25, navy);
    box(0, h - 0.08, 5.36 + i * 3, 3.4, 0.12, 0.04, gold, false);
  }
  for (let i = 0; i < 5; i++) {
    const z = -5 + i * 3.5;
    box(6, 0.3, z, 2, 0.6, 2, navy);
    const orb = B.CreateSphere('roughness ' + i, { diameter: 1.55, segments: 32 }, scene);
    orb.position.set(6, 1.38, z);
    orb.material = finish('#d8e1eb', 1, 0.06 + 0.22 * i);
    orb.receiveShadows = true;
    shadow.addShadowCaster(orb);
    new PhysicsAggregate(orb, PhysicsShapeType.SPHERE, { mass: 0 }, scene);
  }
  // A pushable mass for inspecting contacts independently of the capsule.
  const crate = box(-3, 2, -3, 1, 1, 1, gold, false);
  crate.isPickable = true;
  shadow.addShadowCaster(crate);
  new PhysicsAggregate(
    crate,
    PhysicsShapeType.BOX,
    { mass: 4, friction: 0.52, restitution: 0.18 },
    scene,
  );
  // A replaceable visual rig, independent of the controller capsule.
  const hero = new TransformNode('pilot', scene);
  function part(
    parent: TransformNode,
    m: PBRMaterial,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const b = B.CreateSphere(
      'suit',
      { diameterX: w, diameterY: h, diameterZ: d, segments: 16 },
      scene,
    );
    b.parent = parent;
    b.position.set(x, y, z);
    b.material = m;
    b.isPickable = false;
    b.receiveShadows = true;
    shadow.addShadowCaster(b);
    return b;
  }
  part(hero, white, 0, 0.18, 0, 0.59, 0.76, 0.41);
  part(hero, gold, 0, 0.61, 0, 0.51, 0.51, 0.5);
  part(hero, rubber, 0, 0.62, 0.09, 0.52, 0.3, 0.43);
  part(hero, rubber, 0, 0.19, -0.19, 0.37, 0.48, 0.13);
  part(hero, strip, 0, 0.24, -0.257, 0.22, 0.055, 0.03);
  const limbs = [-1, 1].map((s) => {
    const arm = new TransformNode('arm', scene),
      leg = new TransformNode('leg', scene);
    arm.parent = leg.parent = hero;
    arm.position.set(s * 0.32, 0.39, 0);
    leg.position.set(s * 0.15, -0.09, 0);
    part(arm, rubber, 0, -0.27, 0, 0.175, 0.67, 0.19);
    part(arm, gold, 0, -0.08, 0, 0.23, 0.32, 0.26);
    part(leg, rubber, 0, -0.35, 0, 0.23, 0.79, 0.25);
    part(leg, white, 0, -0.55, 0, 0.25, 0.34, 0.28);
    part(leg, rubber, 0, -0.72, 0.064, 0.26, 0.18, 0.41);
    return { arm, leg, s };
  });
  return { hero, limbs };
}
