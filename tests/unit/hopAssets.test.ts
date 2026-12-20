import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const libraries = {
  world:
    'arch arrow causeway cloud crown-coin grove jade-pipe lantern pin star star-berry star-cube turret victory-bell wind-arch',
  cast: 'acorn armL armR beetle foreL foreR head jacket owl shinL shinR thighL thighR wingL wingR',
};
for (const [name, parts] of Object.entries(libraries)) {
  it('ships the full Hop Kingdom ' + name + ' mesh library', () => {
    const bytes = readFileSync('apps/web/src/games/hop-kingdom/art/' + name + '.glb');
    expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
    expect(bytes.readUInt32LE(8)).toBe(bytes.length);
    const data = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) as {
      meshes: { name: string; primitives: { attributes: Record<string, number> }[] }[];
      accessors: { min: number[]; max: number[]; count: number }[];
    };
    expect(data.meshes.map((m) => m.name).sort()).toEqual(parts.split(' ').sort());
    for (const mesh of data.meshes) {
      expect(mesh.primitives.length).toBeGreaterThan(0);
      for (const { attributes } of mesh.primitives) {
        const pos = data.accessors[attributes.POSITION!]!;
        expect(pos.count).toBeGreaterThan(2);
        expect([...pos.min, ...pos.max].every(Number.isFinite)).toBe(true);
        for (const key of ['NORMAL', 'COLOR_0'])
          expect(data.accessors[attributes[key]!]!.count).toBe(pos.count);
      }
    }
  });
}
