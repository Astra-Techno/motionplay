import type { BodyState, Game } from '@mp/game-kit';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const clamp = (n: number, limit = 1) => Math.max(-limit, Math.min(limit, n));
export function makeAvatar({ scene }: Game) {
  const mats = new Map<string, StandardMaterial>();
  function group(parent: TransformNode | null, x = 0, y = 0, z = 0) {
    const n = new TransformNode('pivot', scene);
    n.parent = parent;
    n.position.set(x, y, z);
    return n;
  }
  function bean(
    parent: TransformNode,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    let mat = mats.get(c);
    if (!mat) {
      mat = new StandardMaterial(c, scene);
      mat.diffuseColor = Color3.FromHexString('#' + c).scale(0.69);
      mat.specularColor = Color3.Gray().scale(0.13);
      mat.emissiveColor = mat.diffuseColor.scale(0.13);
      mats.set(c, mat);
    }
    const m = MeshBuilder.CreateSphere('bean', { segments: 10 }, scene);
    m.material = mat;
    m.parent = parent;
    m.position.set(x, y, z);
    m.scaling.set(w, h, d);
    m.rotation.z = angle;
    m.isPickable = false;
    return m;
  }
  const ink = '25203f',
    cream = 'fff4dc',
    pink = 'ff819b',
    gold = 'ffbe37';
  const root = group(null),
    head = group(root, 0, 1.24, -0.2);
  const shadow = bean(group(null), '334472', 0, -3.05, 1, 3.3, 0.36, 0.15);
  const eyes = [-1, 1].map((s) => {
    const eye = group(head, s * 0.48, 0.07, -0.91);
    bean(eye, '180f30', 0, 0, 0, 0.32, 0.42, 0.18);
    bean(eye, 'ffffff', -0.05, 0.08, -0.09, 0.105, 0.12, 0.045);
    bean(head, pink, s * 0.83, -0.21, -0.78, 0.34, 0.16, 0.1);
    bean(head, cream, s * 0.15, -0.26, -0.98, 0.46, 0.37, 0.21);
    bean(head, ink, s * 0.105, -0.4, -1.079, 0.2, 0.05, 0.045, s * 0.33);
    return eye;
  });
  bean(head, ink, 0, -0.19, -1.105, 0.24, 0.15, 0.12);
  const arms = [-1, 1].map((s) => group(root, s * 0.68, 0.05, -0.23));
  const legs = [-1, 1].map((s) => group(root, s * 0.46, -0.94, 0));
  const forms = [ink, 'e0afff', '19bea4'].map((fur, i) => {
    const panda = i === 0,
      dragon = i === 2;
    const face = group(head),
      body = group(root);
    const parts = [face, body];
    bean(face, panda ? cream : fur, 0, 0, 0, 2.67, 2.12, 1.89);
    bean(body, fur, 0, -0.34, 0, 1.95, 2.1, 1.48);
    bean(body, cream, 0, -0.56, -0.41, 1.56, 1.48, 0.83);
    bean(body, 'ec4466', 0, 0.37, -0.28, 2.01, 0.43, 1.58);
    bean(body, gold, 0, 0.26, -1.07, 0.32, 0.34, 0.13);
    const wings = [-1, 1].map((s, k) => {
      const arm = group(arms[k]!),
        foot = group(legs[k]!);
      parts.push(arm, foot);
      bean(arm, fur, 0, -0.5, 0, 0.55, 1.4, 0.59);
      bean(arm, fur, 0, -1.11, -0.1, 0.69, 0.69, 0.66);
      bean(arm, pink, 0, -1.16, -0.41, 0.32, 0.27, 0.08);
      for (let j = -1; j <= 1; j++)
        bean(arm, cream, j * 0.14, -0.96 + 0.05 * Math.abs(j), -0.4, 0.1, 0.11, 0.08);
      bean(foot, fur, 0, -0.41, 0, 0.76, 1.15, 0.84);
      bean(foot, fur, 0, -0.81, -0.23, 0.91, 0.57, 1.02);
      if (panda) bean(face, ink, s * 0.5, 0.03, -0.8, 0.72, 0.93, 0.32, -s * 0.42);
      const y = panda ? 0.84 : dragon ? 0.74 : 1.22;
      bean(face, fur, s * 0.85, y, 0.16, 0.82, panda ? 0.85 : dragon ? 0.6 : 1.55, 0.51, -s * 0.32);
      bean(
        face,
        dragon ? gold : pink,
        s * 0.85,
        y,
        -0.06,
        0.46,
        panda ? 0.46 : dragon ? 0.32 : 1.15,
        0.16,
        -s * 0.32,
      );
      const wing = group(body, s * 0.73, 0.13, 0.63);
      if (dragon) {
        bean(face, gold, s * 0.53, 1.04, 0.1, 0.33, 0.9, 0.4, -s * 0.36);
        for (let n = 0; n < 3; n++)
          bean(
            wing,
            n === 1 ? 'ff894a' : gold,
            s * (0.77 - 0.13 * n),
            0.42 - 0.42 * n,
            0,
            1.92 - 0.3 * n,
            0.54,
            0.24,
            s * (0.7 - n * 0.42),
          );
      }
      return wing;
    });
    return { parts, wings };
  });
  function change(i: number) {
    forms.forEach(({ parts }, k) => parts.forEach((n) => n.setEnabled(k === i)));
  }
  change(0);
  function pose(p: BodyState, t: number, magic: number, pawMs: number) {
    const j = p.hint === 'ok' ? p.joints : null;
    const crouch = clamp(Math.max(0, p.drop) * 1.5),
      lift = clamp(Math.max(0, p.rise) * 2);
    const bob = Math.sin(t * 3.5) * 0.045;
    root.position.set(clamp(p.sideways) * 2.35, -1.02 + lift * 1.55 - crouch * 0.44 + bob, 0);
    root.scaling.setAll(1 + magic * 0.08);
    root.scaling.y *= 1 - crouch * 0.23;
    shadow.position.x = root.position.x;
    shadow.scaling.x = 3.3 - lift;
    head.rotation.z = clamp(-p.lean, 0.32) + 0.05 * Math.sin(t * 2);
    if (j?.nose.visible && j.leftShoulder.visible && j.rightShoulder.visible) {
      const l = j.leftShoulder,
        r = j.rightShoulder;
      head.rotation.y = clamp((l.x + r.x - 2 * j.nose.x) / Math.max(40, Math.abs(r.x - l.x)), 0.45);
      head.rotation.z = clamp(Math.atan2(l.y - r.y, Math.max(20, r.x - l.x)), 0.35);
    } else head.rotation.y = 0;
    eyes.forEach((e) => (e.scaling.y = t % 3.7 < 0.11 ? 0.12 : 1));
    (['left', 'right'] as const).forEach((side, k) => {
      const sign = k ? 1 : -1,
        w = j?.[`${side}Wrist`],
        s = j?.[`${side}Shoulder`];
      let angle = 0.62 + 0.09 * Math.sin(t * 3);
      if (w?.visible && s?.visible) angle = Math.atan2(Math.max(0, sign * (w.x - s.x)), w.y - s.y);
      else if (pawMs > 0 || p.raised === side) angle = 2.65;
      arms[k]!.rotation.z = sign * Math.min(2.8, Math.max(0.19, angle));
      legs[k]!.rotation.x = clamp((p.legs[side] ?? 0) * 2 + lift * 0.4, 1.4);
      forms[2]!.wings[k]!.rotation.z = sign * Math.sin(t * 5) * 0.26;
    });
  }
  return { pose, change };
}
