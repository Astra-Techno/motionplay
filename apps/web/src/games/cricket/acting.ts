/**
 * The bowler, whom nobody plays (the batter is in `strokes.ts`). Pure: joints in
 * metres from the hips (right, up, forward), as the camera gives them for a real player.
 */
import type { BodySkeleton } from '@mp/game-kit';
import { runUpMs } from './over';

type P = readonly [x: number, y: number, z: number];
type Joints = BodySkeleton['joints'];
const smooth = (v: number) => {
  const u = Math.min(1, Math.max(0, v));
  return u * u * (3 - 2 * u);
};
const mix = (a: P, b: P, u: number): P => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
/** Key points in time, with soft joins. */
function along(keys: readonly (readonly [at: number, p: P])[], at: number): P {
  const i = keys.findIndex(([t]) => t >= at);
  if (i < 0) return keys.at(-1)![1];
  if (i === 0) return keys[0]![1];
  const [t0, a] = keys[i - 1]!,
    [t1, b] = keys[i]!;
  return mix(a, b, smooth((at - t0) / (t1 - t0)));
}

const shoulder = 0.5;
function skeleton(j: Record<string, P>, face: P): BodySkeleton {
  const joints = Object.fromEntries(
    Object.entries({ nose: [0, 0.75, 0.1] as P, ...j }).map(([k, [x, y, z]]) => [
      k,
      { x, y, z, visible: true },
    ]),
  ) as unknown as Joints;
  return { joints, face: { x: face[0], y: face[1], z: face[2] } };
}
/** An elbow half way between shoulder and hand, bent downwards and out. */
const elbow = (s: P, h: P, out: number): P => [
  (s[0] + h[0]) / 2 + out,
  (s[1] + h[1]) / 2 - 0.06,
  (s[2] + h[2]) / 2 - 0.04,
];
function leg(hip: P, swing: number, bend: number): { knee: P; ankle: P } {
  const knee: P = [hip[0], hip[1] - 0.42 * Math.cos(swing), hip[2] + 0.42 * Math.sin(swing)];
  const back = swing - bend;
  return {
    knee,
    ankle: [knee[0], knee[1] - 0.42 * Math.cos(back), knee[2] + 0.42 * Math.sin(back)],
  };
}

/** How far the bowler still is from where he lets go, `ms` after his run-up began. */
export const runUpAway = (ms: number): number => 6.5 * Math.max(0, 1 - ms / (runUpMs - 60)) ** 1.05;

/**
 * The bowler `ms` after his run-up began: a jog, the arm over, and a few steps to stop. With `woe`
 * (0..1) he holds his head: that ball went for four or six.
 */
export function bowler(ms: number, clock: number, woe = 0): BodySkeleton {
  const toGo = runUpMs - ms;
  const running = ms <= 0 ? 0 : toGo > 380 ? smooth(ms / 200) : smooth((toGo + 60) / 440);
  const after = smooth(-toGo / 500);
  const step = Math.sin(ms * 0.0135) * running;
  const breath = Math.sin(clock * 2) * 0.01 * (1 - running);
  const hips = { l: [-0.11, 0, 0] as P, r: [0.11, 0, 0] as P };
  // The last stride: the front (left) leg lands ahead, the back leg trails.
  const stride = toGo < 380 ? Math.sin(Math.min(1, (380 - toGo) / 560) * Math.PI) : 0;
  const left = leg(hips.l, 0.75 * step + 0.55 * stride, 0.35 * running + 0.1);
  const right = leg(hips.r, -0.75 * step - 0.5 * stride, 0.55 * running + 0.25 * stride + 0.1);
  const bow = 0.12 * running + 0.32 * Math.sin(after * Math.PI * 0.8);
  const ls: P = [-0.18, shoulder + breath, bow * shoulder];
  const rs: P = [0.18, shoulder + breath, bow * shoulder + 0.12 * stride];
  // The bowling arm: behind, straight up over the shoulder, let go, down across the body.
  const rest: P = [0.24, 0.02, 0.1];
  const jog: P = [0.24, 0.18, 0.18 - 0.28 * step];
  const arm = (t: number): P =>
    along(
      [
        [-420, mix(rest, jog, running)],
        [-230, [0.32, 0.02, -0.42]],
        [-110, [0.36, 0.72, -0.4]],
        [0, [0.24, 1.08, 0.12]],
        [110, [0.1, 0.62, 0.62]],
        [260, [-0.12, 0.02, 0.38]],
        [700, rest],
      ],
      t,
    );
  const sorry = smooth(woe);
  const swung = along(
    [
      [-420, mix([-0.24, 0.02, 0.1], [-0.24, 0.18, 0.18 + 0.28 * step], running)],
      [-200, [-0.2, 0.98, 0.3]],
      [0, [-0.25, 0.3, 0.35]],
      [200, [-0.3, 0.05, -0.25]],
      [700, [-0.24, 0.02, 0.1]],
    ],
    -toGo,
  );
  const lead = mix(swung, [-0.13, 0.86, 0.06], sorry);
  const hand = mix(arm(-toGo), [0.13, 0.86, 0.06], sorry);
  return skeleton(
    {
      leftShoulder: ls,
      rightShoulder: rs,
      leftElbow: elbow(ls, lead, -0.05 - 0.2 * sorry),
      rightElbow: elbow(rs, hand, (Math.abs(toGo) < 200 ? 0 : 0.05) + 0.2 * sorry),
      leftWrist: lead,
      rightWrist: hand,
      leftHip: hips.l,
      rightHip: hips.r,
      leftKnee: left.knee,
      rightKnee: right.knee,
      leftAnkle: left.ankle,
      rightAnkle: right.ankle,
    },
    [0, 0, 1],
  );
}
