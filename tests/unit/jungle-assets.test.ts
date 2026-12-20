import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

interface CastFile {
  skins: { joints: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { count: number }[];
  animations: { name: string; channels: unknown[] }[];
  materials: unknown[];
}

it.each(['ellie', 'momo', 'bamboo', 'tara', 'rio', 'dino'])(
  'ships %s as an animated skin with a single material and a bounded triangle count',
  (name) => {
    const file = readFileSync(
      new URL('../../apps/web/src/games/jungle-guardians/assets/' + name + '.glb', import.meta.url),
    );
    expect(file.toString('ascii', 0, 4)).toBe('glTF');
    expect(file.readUInt32LE(8)).toBe(file.length);
    const model: CastFile = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    expect(model.skins[0]?.joints.length).toBeGreaterThanOrEqual(7);
    expect(model.materials).toHaveLength(1);
    expect(model.meshes).toHaveLength(1);
    expect(model.meshes[0]!.primitives).toHaveLength(1);
    const part = model.meshes[0]!.primitives[0]!;
    for (const key of ['POSITION', 'COLOR_0', 'WEIGHTS_0', 'JOINTS_0']) {
      expect(part.attributes[key]).toBeDefined();
    }
    expect(model.accessors[part.indices]!.count / 3).toBeLessThan(8000);
    const actions = name === 'momo' ? ['Leap', 'Slide', 'Strike', 'Kick'] : [];
    for (const clip of ['Walk', 'Idle', 'Celebrate', 'DemoMove', ...actions]) {
      expect(model.animations.find((a) => a.name === clip)?.channels.length).toBeGreaterThan(0);
    }
  },
);
it.each(['jaguar-gate', 'sentinel', 'cascade'])(
  'ships %s as one instanced mesh with baked vertex colors',
  (name) => {
    const file = readFileSync(
      new URL('../../apps/web/src/games/jungle-guardians/assets/' + name + '.glb', import.meta.url),
    );
    const model: CastFile = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    expect(model.meshes).toHaveLength(1);
    expect(model.meshes[0]!.primitives).toHaveLength(1);
    const part = model.meshes[0]!.primitives[0]!;
    expect(part.attributes['COLOR_0']).toBeDefined();
    expect(model.accessors[part.indices]!.count / 3).toBeLessThan(8000);
  },
);
