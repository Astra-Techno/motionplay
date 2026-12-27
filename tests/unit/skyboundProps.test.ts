import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const file = readFileSync('apps/web/src/games/skybound/art/props.glb');
const glb = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as {
  nodes: { name: string; mesh: number }[];
  meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
};
function part(name: string) {
  const node = glb.nodes.find((n) => n.name === name);
  if (!node) throw new Error('Missing ' + name);
  const body = glb.meshes[node.mesh]!.primitives[0]!;
  const { min, max } = glb.accessors[body.attributes.POSITION]!;
  return { faces: glb.accessors[body.indices]!.count / 3, min: min!, max: max! };
}

describe("Skybound's blocks (art/props.glb)", () => {
  it('keeps every block inside the space that the rules of the run give it', () => {
    // A guardian fills its own lane (2.25 m) and leaves the next one free.
    const guardian = part('guardian');
    expect(guardian.min[0]).toBeGreaterThan(-1.125);
    expect(guardian.max[0]).toBeLessThan(1.125);
    expect(guardian.max[1]).toBeGreaterThan(3);
    // A jump clears the log.
    const log = part('log');
    expect(log.max[1]).toBeLessThan(1.05);
    expect(log.max[0]! - log.min[0]!).toBeGreaterThan(6.75);
    // A slide fits under the gate: the beam hangs 3.6 m up and its lower edge is at 1.08 m.
    const beam = part('beam');
    expect(3.6 + beam.min[1]!).toBeGreaterThan(1.05);
    expect(3.6 + beam.min[1]!).toBeLessThan(1.2);
    for (const name of ['guardian', 'log', 'beam'])
      expect(Math.max(-part(name).min[2]!, part(name).max[2]!)).toBeLessThan(1);
  });

  it('is light enough for a TV that sees many of them', () => {
    expect(part('guardian').faces).toBeLessThan(4_600);
    expect(part('log').faces + part('beam').faces + 2 * part('post').faces).toBeLessThan(900);
  });

  it('has a shade on the bridge for every lane, and none beside it', () => {
    for (const lane of [-1, 0, 1]) {
      const { min, max } = part('shade guardian ' + lane);
      expect(min[0]! + lane * 2.25).toBeGreaterThan(-3.71);
      expect(max[0]! + lane * 2.25).toBeLessThan(3.71);
    }
    for (const name of ['shade log 0', 'shade gate 0']) {
      expect(part(name).min[0]).toBeGreaterThan(-3.71);
      expect(part(name).max[0]).toBeLessThan(3.71);
    }
  });
});
