import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Stage } from '@mp/game-kit';
import url from './art/runner.glb?url';

const tau = 2 * Math.PI;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

// One stride in radians. Keys give ankle reach, height and boot pitch in metres/radians.
// During stance the boot moves linearly backwards relative to the advancing hips.
const strideKeys = [
  [0, 0.27, 0.111, 0],
  [0.63, -0.145, 0.111, 0],
  [1.07, -0.434, 0.216, 0.61],
  [1.54, -0.546, 0.386, 1.21],
  [2.4, -0.587, 0.637, 1.85],
  [3.4, -0.342, 0.743, 1.47],
  [4.31, 0.038, 0.557, 0.73],
  [5.15, 0.347, 0.365, 0.03],
  [5.66, 0.416, 0.233, -0.16],
  [tau, 0.27, 0.111, 0],
] as const;

/** Single skinned Blender mesh. Local +Z follows the route, origin at the soles. */
export async function runner(stage: Stage) {
  const { scene } = stage;
  const data = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' });
  data.addAllToScene();
  const root = new TransformNode('skybound runner', scene);
  for (const node of data.rootNodes) (node as TransformNode).parent = root;
  const fabric = new StandardMaterial('courier fabric', scene);
  fabric.specularColor.setAll(0.085);
  fabric.specularPower = 24;
  fabric.emissiveColor.setAll(0.038);
  fabric.diffuseColor.setAll(1.8);
  for (const m of data.meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    const colors = m.getVerticesData(VertexBuffer.ColorKind);
    if (!colors) throw new Error('Courier palette missing');
    for (let i = 0; i < colors.length; i++)
      if (i % 4 !== 3) colors[i] = Math.pow(colors[i]!, 1 / 2.2);
    m.setVerticesData(VertexBuffer.ColorKind, colors);
    m.hasVertexAlpha = false;
    m.material = fabric;
    m.alwaysSelectAsActiveMesh = true;
    stage.addShadowCaster(m);
  }

  // The GLB's 20 bone nodes are exported with identical bind axes.
  const joint = (name: string) => {
    const node = data.transformNodes.find((it) => it.name === name);
    if (!node) throw new Error('Missing courier bone ' + name);
    node.rotationQuaternion = null;
    return node;
  };
  const pelvis = joint('pelvis'),
    chest = joint('chest'),
    head = joint('neck'),
    tail = joint('tail');
  const silk = Array.from({ length: 6 }, (_, i) => joint('silk' + i));
  const limbs = ['L', 'R'].map((side) => ({
    thigh: joint('thigh' + side),
    shin: joint('shin' + side),
    boot: joint('boot' + side),
    arm: joint('sleeve' + side),
    fore: joint('gauntlet' + side),
  }));

  function pose(
    stride: number,
    speed: number,
    lean: number,
    air: number,
    slide: number,
    crash: number,
    time: number,
  ) {
    const fall = clamp(crash),
      tuck = clamp(slide) * (1 - fall);
    const jump = clamp(air) * (1 - tuck - fall);
    const run = smooth(speed / 5) * (1 - tuck - fall - jump);
    const idle = 1 - tuck - fall - jump - run;
    const weight = Math.sin(stride - 0.54);
    const land = smooth((fall - 0.11) / 0.81);
    const fling = Math.sin(fall * Math.PI);
    const sway = lean * (1 - tuck - fall);
    const breath = Math.sin(time * 2.7) * idle;
    const height =
      0.935 * idle +
      (0.862 + 0.078 * weight * weight) * run +
      0.905 * jump +
      0.207 * tuck +
      (0.94 - 0.752 * land) * fall;
    pelvis.position.set(0.027 * run * weight, height, -0.115 * tuck - 0.46 * land);
    pelvis.rotation.set(0, 0, 0);
    const pitch =
      0.03 * idle +
      0.225 * run +
      0.35 * jump -
      1.19 * tuck -
      1.56 * land -
      0.22 * fling +
      0.017 * breath;
    chest.rotation.set(
      pitch,
      -0.29 * run * Math.cos(stride - 0.32) + 0.24 * sway - 0.31 * tuck + 0.32 * fling,
      0.43 * sway + 0.065 * weight * run + 0.13 * tuck + 0.24 * fling,
    );
    head.rotation.set(
      -pitch * 0.52 - 0.97 * land + 0.04 * Math.cos(stride * 2) * run,
      -chest.rotation.y * 0.77 + 0.11 * sway + 0.083 * Math.sin(time * 1.22) * idle,
      -0.54 * chest.rotation.z,
    );
    tail.rotation.x =
      0.16 * Math.sin(stride * 2 - 0.3) * run - 0.52 * jump + 0.28 * tuck - 1.76 * land;

    for (let i = 0; i < limbs.length; i++) {
      const { thigh, shin, boot, arm, fore } = limbs[i]!;
      const sign = i ? -1 : 1;
      const phase = (((stride + i * Math.PI) % tau) + tau) % tau;
      let key = 1;
      while (key < strideKeys.length - 1 && phase > strideKeys[key]![0]) key++;
      const prev = strideKeys[key - 1]!,
        next = strideKeys[key]!;
      const t = (phase - prev[0]) / (next[0] - prev[0]);
      const reach = mix(prev[1], next[1], t);
      const lift = mix(prev[2], next[2], t);
      const pitchFoot = mix(prev[3], next[3], t);
      const z =
        reach * run +
        (i ? 0.34 : -0.56) * jump +
        (i ? 0.49 : 0.818) * tuck +
        (0.756 - 0.18 * fling) * fall;
      const ankle =
        lift * run +
        0.108 * idle +
        (i ? 0.448 : 0.596) * jump +
        0.141 * tuck +
        (0.141 + (0.34 + 0.15 * sign) * fling) * fall;
      // Two link inverse kinematics. The ankle remains level through foot strike and toe-off.
      const down = height - ankle;
      const cosine = (down * down + z * z - 0.42 ** 2 - 0.412 ** 2) / (2 * 0.42 * 0.412);
      const knee = Math.acos(Math.min(1, Math.max(-1, cosine)));
      const hip =
        Math.atan2(-z, down) - Math.atan2(0.412 * Math.sin(knee), 0.42 + 0.412 * Math.cos(knee));
      thigh.rotation.set(
        hip,
        0,
        sign * (0.055 + 0.18 * tuck + 0.08 * jump + 0.09 * fall) - sway * 0.105,
      );
      shin.rotation.x = knee;
      boot.rotation.x =
        pitchFoot * run + (i ? 0.03 : 1.06) * jump - 0.5 * tuck - 0.67 * fall - hip - knee;
      const pump = Math.cos(phase - 0.57);
      arm.rotation.set(
        0.1 * idle +
          0.058 * sign * breath +
          (0.08 + 0.932 * pump) * run +
          (i ? 0.79 : -0.85) * jump +
          (i ? 0.53 : -0.57) * tuck +
          (-0.37 - 1.36 * fling) * fall,
        0,
        sign *
          (0.14 + 0.08 * run + 0.71 * jump + 0.64 * tuck + 1.25 * fall + 0.42 * Math.abs(sway)),
      );
      fore.rotation.x =
        -0.25 * idle - (1.35 - 0.37 * pump) * run - 0.75 * jump - 0.47 * tuck - 0.18 * fall;
    }

    // Local wave angles integrate down the chain. Root compensates for torso pitch.
    const flowing = (1 - fall) * (1 - tuck) * (stage.reducedMotion ? 0.4 : 1);
    for (let i = 0; i < silk.length; i++) {
      const node = silk[i]!;
      const a = time * 11.3 - 0.96 * i;
      node.rotation.x =
        i === 0
          ? -pitch - 0.27 * run - 0.98 * idle + 0.08 * jump + 0.26 * tuck - 0.078 * land
          : (0.21 * Math.sin(a) + 0.06 * Math.sin(a * 1.76)) * flowing;
      node.rotation.y =
        i === 0
          ? -0.46 + 1.03 * sway + flowing * 0.19 * Math.sin(time * 4)
          : -0.077 * flowing * Math.sin(a * 0.61);
      node.rotation.z =
        i === 0 ? 0.32 + 0.29 * flowing * Math.cos(time * 5) : 0.17 * flowing * Math.cos(a);
    }
  }
  pose(0, 0, 0, 0, 0, 0, 0);
  return { root, pose };
}
