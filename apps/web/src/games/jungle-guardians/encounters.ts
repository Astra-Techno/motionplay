import { loadModel } from '@mp/game-kit';
import idol from './assets/sentinel.glb?url';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { bend, heightAt, GAP, type Contact, type Run, type Obstacle } from './runner';
import type { Visuals } from './consoleVisuals';

export async function encounters(v: Visuals) {
  const { scene, oval, paint, shadow } = v;
  const sentinel = await loadModel(scene, idol);
  sentinel.material = paint('#fff7d9');
  const fruit = oval(null, '#ffb00d', 0, 0, 0, 0.62, 0.78, 0.61);
  const leaf = oval(null, '#4ab927', 0, 0, 0, 0.46, 0.16, 0.22);
  const glint = oval(null, '#fffec7', 0, 0, 0, 0.13, 0.2, 0.09);
  const halo = B.CreateTorus('sun', { diameter: 1.06, thickness: 0.068, tessellation: 32 }, scene);
  halo.material = paint('#ffdb33');
  const source = [fruit, leaf, glint, halo];
  for (const mesh of source) mesh.isVisible = false;
  paint('#ffb00d').emissiveColor.set(0.63, 0.22, 0.002);
  paint('#ffdb33').emissiveColor.set(0.86, 0.59, 0.01);
  const pickups = Array.from({ length: 36 }, () =>
    source.map((m) => m.createInstance('collectible')),
  );
  function obstacle(kind: Obstacle) {
    const root = new TransformNode(kind, scene);
    function box(x: number, y: number, z: number, w: number, h: number, d: number, col: string) {
      const b = B.CreateBox(kind, { width: w, height: h, depth: d }, scene);
      b.material = paint(col);
      b.parent = root;
      b.position.set(x, y, z);
      return b;
    }
    function crystal(x: number, y: number, c: string, h: number) {
      const gem = B.CreatePolyhedron('gem', { type: 1, size: 0.52 }, scene);
      gem.parent = root;
      gem.position.set(x, y, 0);
      gem.material = paint(c);
      gem.scaling.set(0.64, h, 0.64);
      return gem;
    }
    if (kind === 'log') {
      const log = B.CreateCylinder(
        'trunk',
        { diameter: 1.04, height: 2.18, tessellation: 14 },
        scene,
      );
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.51;
      log.parent = root;
      log.material = paint('#a04218');
      for (const sign of [-1, 1]) {
        const band = B.CreateTorus('binding', { diameter: 1.045, thickness: 0.14 }, scene);
        band.parent = root;
        band.position.set(sign * 0.79, 0.51, 0);
        band.rotation.z = Math.PI / 2;
        band.material = paint('#ffdb33');
        box(sign * 0.18, 0.67, -0.55, 0.55, 0.13, 0.09, '#fffbbc').rotation.z = -sign * 0.63;
      }
    } else if (kind === 'vine') {
      for (const s of [-1, 1]) {
        box(s * 1.08, 1.69, 0, 0.18, 3.48, 0.34, '#613f1a');
        oval(root, '#44a63b', s, 0.0, 0, 0.62, 0.49, 0.77);
      }
      box(0, 2.41, 0, 2.46, 2.04, 0.44, '#126892');
      for (let i = 0; i < 9; i++)
        oval(
          root,
          i % 2 ? '#1d9880' : '#81be30',
          i * 0.28 - 1,
          3.25,
          -0.14,
          0.51,
          1.21,
          0.61,
        ).rotation.z = Math.sin(i) * 0.4;
      box(0, 1.49, -0.27, 2.44, 0.14, 0.11, '#69edff');
      for (const s of [-1, 1])
        box(s * 0.21, 1.97, -0.29, 0.62, 0.14, 0.08, '#ffffff').rotation.z = s * 0.63;
    } else if (kind === 'gem') {
      for (let j = -1; j <= 1; j++)
        crystal(j * 0.53, j ? 0.79 : 1.13, j ? '#fa3647' : '#ff8c1a', j ? 1.11 : 1.64).rotation.z =
          -j * 0.39;
      for (const s of [-1, 1])
        box(0, 1.14, -0.62, 0.92, 0.14, 0.09, '#fff0a3').rotation.z = s * 0.84;
    } else if (kind === 'gate') {
      for (const s of [-1, 1]) {
        const c = s < 0 ? '#ad61ff' : '#1fe5ff';
        const ring = B.CreateTorus(
          'portal',
          { diameter: 3.34, thickness: 0.22, tessellation: 44 },
          scene,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(s * GAP, 1.48, 0);
        ring.material = paint(c);
        ring.parent = root;
        for (const u of [-1, 1]) crystal(s * GAP + u * 1.63, 0.83, c, 1.37);
      }
      box(0, 1.76, 0, 1.04, 3.62, 1.6, '#325048');
      box(0, 3.4, 0, 1.43, 0.43, 1.84, '#cca548');
    } else {
      const mask = sentinel.createInstance('carving');
      mask.parent = root;
      mask.rotation.y = Math.PI;
    }
    const shade = shadow(0, 0, 2.1);
    shade.parent = root;
    shade.position.set(0, 0.03, 0);
    shade.scaling.set(2.33, 0.03, 1.9);
    return root;
  }
  const props = new Map<Obstacle, TransformNode[]>();
  const burst = B.CreatePolyhedron('burst', { type: 1, size: 0.106 }, scene);
  burst.material = paint('#ffdb33');
  const sparks = Array.from({ length: 26 }, (_, i) => (i ? burst.createInstance('fleck') : burst));
  let life = 0,
    bx = 0,
    by = 0;
  function react(event: Contact, run: Run) {
    life = 1;
    bx = bend(run.distance) + run.x;
    by = heightAt(run.distance) + 1.1;
    burst.material = paint(event.miss ? '#c99b60' : event.broken ? '#ff6b2a' : '#ffdb33');
  }
  function render(run: Run, t: number, dt: number) {
    const counts = new Map<Obstacle, number>();
    let n = 0;
    for (const item of run.items) {
      const dz = item.at - run.distance;
      if (dz > 44) break;
      if (dz < -3 || (item.done && !['gate', 'vine', 'log', 'boulder'].includes(item.kind)))
        continue;
      const x = bend(item.at) + item.lane * GAP,
        y = heightAt(item.at);
      if (item.kind === 'fruit' || item.kind === 'gold' || item.kind === 'relic') {
        const pack = pickups[n++];
        if (!pack) continue;
        const h =
          y +
          (item.kind === 'gold' ? Math.max(0, dz - 7) * 0.19 : 0) +
          1 +
          0.14 * Math.sin(t * 3 + item.id);
        const scale = item.kind === 'fruit' ? 1 : 1.28;
        pack.forEach((m, i) => {
          m.isVisible = i !== 3 || item.kind !== 'fruit';
          m.position.set(
            x + [0, 0.21, -0.125, 0][i]! * scale,
            h + [0, 0.4, 0.137, 0][i]! * scale,
            dz + (i === 2 ? -0.24 : 0),
          );
          m.scaling.copyFrom(source[i]!.scaling).scaleInPlace(scale);
          m.rotation.z = i === 1 ? 0.62 : i === 3 ? 0 : -0.19;
          if (i === 3) m.rotation.x = Math.PI / 2;
        });
      } else {
        const list = props.get(item.kind) ?? [];
        const i = counts.get(item.kind) ?? 0;
        const obj = list[i] ?? obstacle(item.kind);
        if (!list[i]) list.push(obj);
        props.set(item.kind, list);
        counts.set(item.kind, i + 1);
        obj.setEnabled(true);
        obj.position.set(x, y, dz);
        obj.rotation.y = Math.atan((bend(item.at + 2) - bend(item.at)) / 2);
      }
    }
    for (let j = n; j < pickups.length; j++) pickups[j]!.forEach((m) => (m.isVisible = false));
    for (const [kind, list] of props)
      for (let j = counts.get(kind) ?? 0; j < list.length; j++) list[j]!.setEnabled(false);
    life = Math.max(0, life - dt / 460);
    sparks.forEach((m, i) => {
      m.isVisible = life > 0;
      const a = i * 2.4,
        r = (1 - life) * (1 + (i % 4)) * 0.64;
      m.position.set(bx + r * Math.sin(a), by + r * Math.cos(a) + 1 - life, -r * 0.68);
      m.scaling.setAll(life);
    });
  }
  return { react, render };
}
