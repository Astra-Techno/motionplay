import { TRACK_BODY_WORLD_JOINTS } from '../../packages/shared/src/trackCodec';
import { describe, expect, it } from 'vitest';
import { SkeletonReader } from '../../packages/motion-core/src/body/skeleton';
import { BODY, type BodyDetection } from '../../packages/motion-core/src/body/types';

type P = readonly [x: number, y: number, z: number];
/** A standing player in the camera's own directions: x right in the picture, y down, z away. */
const standing: Readonly<Partial<Record<keyof typeof BODY, P>>> = {
  nose: [0, -0.68, -0.12],
  leftShoulder: [0.17, -0.5, 0],
  rightShoulder: [-0.17, -0.5, 0],
  leftElbow: [0.24, -0.25, 0],
  rightElbow: [-0.24, -0.25, 0],
  leftWrist: [0.25, 0, 0],
  rightWrist: [-0.25, 0, 0],
  leftHip: [0.1, 0, 0],
  rightHip: [-0.1, 0, 0],
  leftKnee: [0.1, 0.42, 0],
  rightKnee: [-0.1, 0.42, 0],
  leftAnkle: [0.1, 0.82, 0],
  rightAnkle: [-0.1, 0.82, 0],
};
function seen(
  change: Partial<Record<keyof typeof BODY, P>> = {},
  hidden: readonly (keyof typeof BODY)[] = [],
  tilt = 0,
): BodyDetection {
  const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  world[7] = { x: 0.08, y: -0.68, z: 0, visibility: 1 };
  world[8] = { x: -0.08, y: -0.68, z: 0, visibility: 1 };
  for (const [name, p] of Object.entries({ ...standing, ...change }))
    world[BODY[name as keyof typeof BODY]] = { x: p[0], y: p[1], z: p[2], visibility: 1 };
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  const turned = world.map((p) => ({ ...p, y: p.y * c - p.z * s, z: p.y * s + p.z * c }));
  const landmarks = world.map(() => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  for (const name of hidden) landmarks[BODY[name]] = { x: 0.5, y: 0.5, z: 0, visibility: 0.1 };
  return { landmarks, worldLandmarks: turned } as unknown as BodyDetection;
}

describe('the player in 3D', () => {
  it("gives joints in the player's own directions: right, up, forward", () => {
    const { joints, face } = new SkeletonReader().update(
      seen({ rightWrist: [-0.4, -0.9, -0.3] }),
      0,
      true,
    )!;
    // Seen from the front, the player's right hand is on the left of the picture.
    expect(joints.rightWrist.x).toBeCloseTo(0.4);
    expect(joints.rightWrist.y).toBeCloseTo(0.9);
    expect(joints.rightWrist.z).toBeCloseTo(0.3);
    expect(joints.leftShoulder.x).toBeCloseTo(-0.17);
    expect(joints.leftAnkle.y).toBeCloseTo(-0.82);
    expect(face!.z).toBeCloseTo(1);
  });

  it('needs the 3D points, and turns round for a mirrored picture', () => {
    const d = seen();
    expect(
      new SkeletonReader().update({ ...d, worldLandmarks: undefined } as BodyDetection, 0, true),
    ).toBeNull();
    expect(new SkeletonReader(false).update(d, 0, true)!.joints.leftShoulder.x).toBeCloseTo(0.17);
  });

  it('takes the angle of a low camera out, so an upright player stands straight', () => {
    const reader = new SkeletonReader();
    const s = reader.update(seen({}, [], 0.3), 0, true)!;
    expect(s.joints.leftShoulder.z).toBeCloseTo(0, 2);
    expect(s.joints.leftShoulder.y).toBeCloseTo(0.5, 2);
    // Bending forward later is really a bend.
    let bent = s;
    const lean = {
      leftShoulder: [0.17, -0.42, -0.27],
      rightShoulder: [-0.17, -0.42, -0.27],
    } as const;
    for (let t = 33; t < 1000; t += 33) bent = reader.update(seen(lean, [], 0.3), t, false)!;
    expect(bent.joints.leftShoulder.z).toBeGreaterThan(0.22);
  });

  it('manages with 3D points for the arms only, as a browser phone sends them', () => {
    const d = seen();
    const only = d.worldLandmarks!.map((p, i) =>
      TRACK_BODY_WORLD_JOINTS.includes(i) ? p : { x: 0, y: 0, z: 0, visibility: 0 },
    );
    const s = new SkeletonReader().update({ ...d, worldLandmarks: only }, 0, true)!;
    expect(s.face).toBeNull();
    expect(s.joints.rightWrist.x).toBeCloseTo(0.25);
    expect(s.joints.rightHip.x).toBeGreaterThan(s.joints.leftHip.x);
    expect(s.joints.leftKnee.visible).toBe(false);
  });

  it('marks joints outside the picture', () => {
    const { joints } = new SkeletonReader().update(seen({}, ['leftAnkle', 'rightAnkle']), 0, true)!;
    expect(joints.leftAnkle.visible).toBe(false);
    expect(joints.leftKnee.visible).toBe(true);
  });

  it('follows a quick arm within a tenth of a second and calms a still one', () => {
    const reader = new SkeletonReader();
    let s = reader.update(seen(), 0, true)!;
    const shaken: number[] = [];
    for (let i = 1; i <= 60; i++) {
      s = reader.update(
        seen({ rightWrist: [-0.25 + (i % 2 ? 0.01 : -0.01), 0, 0] }),
        i * 33,
        true,
      )!;
      if (i > 20) shaken.push(s.joints.rightWrist.x);
    }
    expect(Math.max(...shaken) - Math.min(...shaken)).toBeLessThan(0.012);
    for (let i = 61; i <= 64; i++)
      s = reader.update(seen({ rightWrist: [-0.3, -1, 0] }), i * 33, true)!;
    expect(s.joints.rightWrist.y).toBeGreaterThan(0.8);
  });
});
