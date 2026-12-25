/**
 * Bodies that nobody plays: the bowler, and the batter when there is no camera. Pure: joints in
 * metres from the hips (right, up, forward), as the camera gives them for a real player.
 */
import type { BodySide, BodySkeleton } from '@mp/game-kit';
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

/** Ms of the acted swing until the bat is at the ball. */
export const actedContactMs = 130;

/**
 * A right- or left-handed batter without a camera: waits side-on, lifts the bat as the ball comes
 * (`lift` 0..1), and swings `swingMs` after the key (null: no swing).
 */
export function batter(
  side: BodySide,
  clock: number,
  lift: number,
  swingMs: number | null,
): BodySkeleton {
  const m = side === 'right' ? 1 : -1;
  const low: P = [0.12, 0.02 + 0.012 * Math.sin(clock * 2.2), 0.16];
  const high: P = [0.16, 0.42, -0.3];
  const wait = mix(low, high, smooth(lift));
  const hands =
    swingMs === null
      ? wait
      : along(
          [
            [0, wait],
            [actedContactMs, [0.14, 0.02, 0.34]],
            [actedContactMs + 130, [-0.02, 0.45, 0.46]],
            [actedContactMs + 260, [-0.16, 0.66, 0.2]],
            [actedContactMs + 600, [-0.16, 0.62, 0.18]],
            [actedContactMs + 1100, low],
          ],
          swingMs,
        );
  // Side-on: the front shoulder points at the bowler, and opens with the swing.
  const open = swingMs === null ? 0 : smooth(swingMs / 260) - smooth((swingMs - 730) / 500);
  const yaw = 1.25 - 0.75 * open;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const pair = (half: number, y: number, z = 0): [P, P] => [
    [-half * c * m, y, half * s + z],
    [half * c * m, y, -half * s + z],
  ];
  const [frontS, backS] = pair(0.18, shoulder - 0.02, 0.05);
  const [frontH, backH] = pair(0.11, 0);
  const [frontK, backK] = pair(0.17, -0.4, 0.05);
  const [frontA, backA] = pair(0.2, -0.8);
  const bend = (k: P): P => [k[0] + 0.12 * m * s, k[1], k[2]];
  const hand = (up: number): P => [hands[0] * m, hands[1] + up, hands[2]];
  const top = hand(0.05),
    bottom = hand(-0.05);
  const names = side === 'right' ? (['left', 'right'] as const) : (['right', 'left'] as const);
  const [f, b] = names;
  return skeleton(
    {
      [`${f}Shoulder`]: frontS,
      [`${b}Shoulder`]: backS,
      [`${f}Hip`]: frontH,
      [`${b}Hip`]: backH,
      [`${f}Knee`]: bend(frontK),
      [`${b}Knee`]: bend(backK),
      [`${f}Ankle`]: frontA,
      [`${b}Ankle`]: backA,
      [`${f}Wrist`]: top,
      [`${b}Wrist`]: bottom,
      [`${f}Elbow`]: elbow(frontS, top, 0.1 * m),
      [`${b}Elbow`]: elbow(backS, bottom, 0.1 * m),
    },
    [0, 0, 1],
  );
}

/**
 * The real player, holding one bat: a hand hidden behind the body is where the other one is, and a
 * hidden shoulder does not stop the character from copying them.
 */
export function holding(s: BodySkeleton): BodySkeleton {
  const j = s.joints;
  const joints: { -readonly [K in keyof Joints]: Joints[K] } = { ...j };
  joints.leftShoulder = { ...j.leftShoulder, visible: true };
  joints.rightShoulder = { ...j.rightShoulder, visible: true };
  for (const [hid, other] of [
    ['left', 'right'],
    ['right', 'left'],
  ] as const) {
    const wrist = j[`${hid}Wrist`],
      seen = j[`${other}Wrist`];
    if (wrist.visible || !seen.visible) continue;
    const at = j[`${hid}Shoulder`];
    joints[`${hid}Wrist`] = { ...seen, y: seen.y - 0.05 };
    joints[`${hid}Elbow`] = {
      x: (at.x + seen.x) / 2,
      y: (at.y + seen.y) / 2 - 0.08,
      z: (at.z + seen.z) / 2,
      visible: true,
    };
  }
  return { ...s, joints };
}
