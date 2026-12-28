import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  bones,
  carry,
  moves,
  mul,
  parents,
  type Build,
  type Doing,
  type Quat,
  type Vec,
} from '../../apps/web/src/games/skybound/moves';

const art = 'apps/web/src/games/skybound/art/';
type Person = Build & { rest: Quat[] };
const read = <T>(name: string) => JSON.parse(readFileSync(art + name, 'utf8')) as T;
const recorded = read<Person & { run: number[][] }>('run.json');
const people = {
  man: { build: recorded as Person, glb: 'runner.glb', tall: 1.8, extra: ['pack'] },
  woman: { build: read<Person>('run-woman.json'), glb: 'runner-woman.glb', tall: 1.69, extra: [] },
};
const still: Doing = { stride: 0, speed: 0, lean: 0, air: 0, slide: 0, crash: 0, time: 0 };

/** Where every joint is, in metres, x to his left, y up from the boards and z ahead. */
const standing = (build: Build, tall: number) => {
  const pose = moves(recorded, build);
  return (doing: Partial<Doing>) => {
    const { turns, hips } = pose({ ...still, ...doing });
    const world: Quat[] = [];
    const at: Vec[] = [];
    parents.forEach((p, i) => {
      world[i] = p < 0 ? turns[i]! : mul(world[p]!, turns[i]!);
      const v = p < 0 ? hips : carry(world[p]!, build.joints[i]!);
      at[i] = p < 0 ? v : [at[p]![0] + v[0], at[p]![1] + v[1], at[p]![2] + v[2]];
    });
    const crown = carry(world[4]!, [0, (0.21 * tall) / 1.77, 0]);
    const joint = (name: (typeof bones)[number]) => at[bones.indexOf(name)]!;
    return { turns, joint, top: joint('head')[1] + crown[1], at };
  };
};

describe.each(['man', 'woman'] as const)("Skybound's runner, a %s", (who) => {
  const { build, glb: model, tall, extra } = people[who];
  const stand = standing(build, tall);
  it('has a recorded run for every bone, in sound numbers', () => {
    expect(build.rest).toHaveLength(bones.length);
    expect(build.joints).toHaveLength(bones.length);
    expect(recorded.run).toHaveLength(32);
    for (const picture of recorded.run) {
      expect(picture).toHaveLength(bones.length * 4);
      for (let i = 0; i < picture.length; i += 4)
        expect(Math.hypot(...picture.slice(i, i + 4)) / 32767).toBeCloseTo(1, 2);
    }
  });

  it('is as tall as people are and stands on his own feet', () => {
    const man = stand({});
    expect(man.top).toBeGreaterThan(tall - 0.1);
    expect(man.top).toBeLessThan(tall + 0.08);
    expect(man.joint('footL')[1]).toBeCloseTo(man.joint('footR')[1], 1);
    expect(man.joint('footL')[0]).toBeGreaterThan(man.joint('footR')[0]);
  });

  it('puts one foot before the other, arms against legs', () => {
    const early: number[] = [];
    for (let i = 0; i < 64; i++) {
      const man = stand({ speed: 12, stride: (i / 64) * 2 * Math.PI });
      const feet = man.joint('footL')[2] - man.joint('footR')[2];
      const hands = man.joint('handL')[2] - man.joint('handR')[2];
      early.push(feet * hands);
      expect(Math.min(man.joint('toeL')[1], man.joint('toeR')[1])).toBeGreaterThan(-0.01);
      expect(Math.min(man.joint('toeL')[1], man.joint('toeR')[1])).toBeLessThan(0.16);
      expect(Math.abs(feet)).toBeLessThan(1.4);
    }
    expect(early.reduce((a, b) => a + b)).toBeLessThan(0);
  });

  it('never jumps from one stance to the next', () => {
    const steps = 240;
    const check = (at: (t: number) => Partial<Doing>, most: number) => {
      let last = stand(at(0));
      for (let i = 1; i <= steps; i++) {
        const next = stand(at(i / steps));
        next.at.forEach((v, b) =>
          expect(Math.hypot(...v.map((c, k) => c - last.at[b]![k]!))).toBeLessThan(most),
        );
        last = next;
      }
    };
    check((t) => ({ speed: 12, stride: t * 4 * Math.PI }), 0.09);
    check((t) => ({ speed: 12, stride: 1 + t, slide: t }), 0.05);
    check((t) => ({ speed: 12, stride: 1 + t, air: t }), 0.05);
    check((t) => ({ speed: 12, stride: 1 + t, crash: t }), 0.06);
    check((t) => ({ speed: t * 12, stride: t }), 0.05);
    check((t) => ({ speed: 12, stride: t, lean: t * 2 - 1 }), 0.05);
  });

  it('fits under the gates in a slide, and lies down after a fall', () => {
    for (let s = 0; s < 6; s++) {
      const man = stand({ speed: 12, slide: 1, stride: s });
      expect(man.top).toBeLessThan(1.05); // the gates start at 1.08 m
      for (const at of man.at) expect(at[1]).toBeGreaterThan(0);
    }
    const fallen = stand({ speed: 0, crash: 1 });
    expect(fallen.top).toBeLessThan(0.45);
    for (const at of fallen.at) expect(at[1]).toBeGreaterThan(0);
  });

  it('is light enough for a TV and carries its own shadow shape', () => {
    const file = readFileSync(art + model);
    const glb = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as {
      nodes: { name: string; mesh?: number }[];
      meshes: { primitives: { indices: number }[] }[];
      accessors: { count: number }[];
      skins: { joints: number[] }[];
      images?: unknown;
    };
    const faces = (name: string) => {
      const node = glb.nodes.find((n) => n.name === name)!;
      return glb.accessors[glb.meshes[node.mesh!]!.primitives[0]!.indices]!.count / 3;
    };
    expect(glb.skins[0]!.joints.map((j) => glb.nodes[j]!.name)).toEqual([
      ...bones,
      ...extra, // his backpack swings by itself
    ]);
    expect(faces('Runner solid') + faces('Runner cutout')).toBeLessThan(22_500);
    expect(faces('Runner shade')).toBeLessThan(5_000);
    expect(glb.images).toBeUndefined();
  });
});
