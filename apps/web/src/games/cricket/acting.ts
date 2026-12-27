/**
 * The bowler, whom nobody plays (the batter is in `strokes.ts`): his run-up from a recorded run, the
 * jump, the straight arm over, and what he makes of the shot. Pure.
 */
import type { BodySide } from '@mp/game-kit';
import {
  about,
  add,
  carry,
  clamp,
  facing,
  mirror,
  mix as mixed,
  placed,
  shouldersOf,
  soft,
  solve,
  turnTo,
  sub,
  unit,
  type Build,
  type Foot,
  type Posed,
  type Vec as Vec3,
} from './body';
import { releaseAt, type Vec } from './flight';
import { runUpMs } from './over';
import { footAt, stepsAlong, track, type Plant, type Way } from './steps';

/** What the bowler has to know about the game. */
export interface BowlerMoment {
  /** Ms since his run-up began (past `runUpMs` the ball is in the air); null at his mark. */
  readonly run: number | null;
  /** Ms since this ball was hit or missed; null before that. */
  readonly card: number | null;
  /** Runs made off this ball. */
  readonly runs: number;
  /** Seconds, for his breathing. */
  readonly clock: number;
  /** Where the ball is, in the game's own units, for his eyes. */
  readonly ball?: Vec | null;
}
export interface BowlerFigure extends Posed {
  /** Where to put him in the game (his y is 0, turned half round to face the batter), and the
   * middle of the ball in his bowling hand. His hips carry him along his run-up. */
  readonly root: { readonly x: number; readonly z: number; readonly yaw: number };
  readonly hand: Vec;
}

/** The people are drawn this much larger than life. */
export const drawn = 1.45;
const mark = -4.3;
/** Where he stands when the ball is gone. */
const stop: Way = { x: 0.3, z: 0.98, yaw: 0.1 };
/** So long after the ball is decided he turns to go back to his mark, and gets there. */
const goesBack = { calm: 1100, sorry: 1320, there: 2920 } as const;

const L: readonly Plant[] = [
  { from: -1e9, to: 380, x: 0.1, z: mark + 0.06, yaw: 0.1 },
  { from: 560, to: 715, x: 0.05, z: -3.12, yaw: 0.02 },
  { from: 1045, to: 1200, x: 0.03, z: -1.55, yaw: -0.05 },
  { from: 1590, to: 1850, x: 0.03, z: 0.46, yaw: -0.12 },
  { from: 2190, to: 1e9, x: stop.x + 0.12, z: stop.z + 0.12, yaw: 0.2 },
];
const R: readonly Plant[] = [
  { from: -1e9, to: 215, x: -0.12, z: mark + 0.02, yaw: -0.15 },
  { from: 360, to: 490, x: -0.06, z: -3.8, yaw: 0 },
  { from: 800, to: 960, x: -0.04, z: -2.38, yaw: -0.02 },
  // The back foot lands across, side-on to the batter.
  { from: 1430, to: 1660, x: -0.02, z: -0.72, yaw: -1.15 },
  { from: 1940, to: 2290, x: 0.2, z: 0.86, yaw: 0.25 },
  { from: 2500, to: 1e9, x: stop.x - 0.13, z: stop.z + 0.02, yaw: -0.1 },
];

// prettier-ignore
/** ms | hips x y z | pelvis yaw, chest yaw | trunk to his left, ahead */
const trunkKeys: readonly (readonly number[])[] = [
  [0,    0.00, 0.945, mark,   0.00, 0.00,  0.00, 0.03],
  [150,  0.00, 0.925, -4.22,  0.05, 0.02,  0.00, 0.14],
  [380,  0.00, 0.900, -3.75,  0.12,-0.14,  0.00, 0.18],
  [510,  0.00, 0.935, -3.40,  0.00, 0.00,  0.00, 0.16],
  [635,  0.00, 0.900, -3.06, -0.12, 0.16,  0.00, 0.15],
  [760,  0.00, 0.940, -2.70,  0.00, 0.00,  0.00, 0.13],
  [885,  0.00, 0.905, -2.32,  0.10,-0.14,  0.00, 0.10],
  [1005, 0.00, 0.940, -1.94,  0.00, 0.00,  0.00, 0.08],
  [1120, 0.00, 0.900, -1.58, -0.12, 0.05,  0.00, 0.05],
  [1210, 0.00, 0.960, -1.28, -0.35,-0.30,  0.00, 0.00],
  [1320, 0.01, 1.040, -0.96, -0.85,-0.95,  0.00,-0.06],
  [1430, 0.01, 0.950, -0.68, -1.10,-1.35,  0.02,-0.13],
  [1510, 0.02, 0.865, -0.48, -0.95,-1.40,  0.06,-0.14],
  [1590, 0.02, 0.860, -0.24, -0.55,-1.05,  0.16,-0.06],
  [1650, 0.03, 0.880, -0.06, -0.15,-0.45,  0.26, 0.04],
  [1700, 0.03, 0.890,  0.05,  0.10, 0.12,  0.30, 0.16],
  [1760, 0.04, 0.890,  0.18,  0.30, 0.62,  0.26, 0.42],
  [1850, 0.06, 0.870,  0.35,  0.42, 1.00,  0.16, 0.72],
  [1960, 0.11, 0.850,  0.53,  0.40, 0.95,  0.08, 0.72],
  [2120, 0.19, 0.880,  0.74,  0.25, 0.55,  0.02, 0.42],
  [2300, 0.26, 0.920,  0.90,  0.12, 0.20,  0.00, 0.20],
  [2550, 0.30, 0.940,  0.97,  0.10, 0.10,  0.00, 0.08],
  [2800, stop.x, 0.945, stop.z, 0.10, 0.10, 0.00, 0.03],
];
// prettier-ignore
/** The bowling hand: ms | angle round the shoulder (0 down, minus back and over) | how far out to his
 * right | how long the arm is: 1 and more straight */
const armKeys: readonly (readonly number[])[] = [
  [1330, 0.75, -0.06, 0.62],
  [1430, 0.40, -0.02, 0.84],
  [1490,-0.10,  0.03, 0.97],
  [1550,-0.85,  0.10, 1.10],
  [1600,-1.60,  0.13, 1.18],
  [1650,-2.45,  0.10, 1.20],
  [1700,-3.30, -0.02, 1.20],
  [1750,-4.25, -0.16, 1.18],
  [1810,-5.20, -0.34, 1.04],
  [1900,-6.00, -0.44, 0.94],
  [2050,-6.25, -0.36, 0.88],
];
// prettier-ignore
/** Hands from their shoulders while he runs and stops: ms | left x y z | right x y z */
const handKeys: readonly (readonly number[])[] = [
  [0,   -0.10,-0.27, 0.22,  0.10,-0.27, 0.24],
  [170, -0.03,-0.32, 0.18, -0.02,-0.32, 0.16],
  [290,  0.00,-0.20, 0.32, -0.06,-0.34,-0.22],
  [545,  0.05,-0.36,-0.23,  0.02,-0.18, 0.33],
  [800, -0.01,-0.17, 0.34, -0.06,-0.35,-0.25],
  [1045, 0.04,-0.34,-0.16,  0.05,-0.14, 0.33],
  [1210,-0.10,-0.02, 0.32,  0.10,-0.08, 0.30],
  [1330, 0.02, 0.26, 0.34,  0.10,-0.12, 0.28],
  [1430, 0.06, 0.45, 0.22,  0.10,-0.20, 0.25],
  [1510, 0.05, 0.43, 0.24,  0.0, -0.3,  0.1 ],
  [1590, 0.05, 0.15, 0.44,  0.0, -0.3,  0.1 ],
  [1650, 0.03,-0.22, 0.32,  0.0, -0.3,  0.1 ],
  [1710, 0.02,-0.34, 0.06,  0.0, -0.3,  0.1 ],
  [1800, 0.12,-0.34,-0.26,  0.0, -0.3,  0.1 ],
  [1950, 0.24,-0.26,-0.30,  0.08,-0.42, 0.12],
  [2150, 0.14,-0.42,-0.05,  0.06,-0.44, 0.12],
  [2400, 0.09,-0.47, 0.08, -0.07,-0.45, 0.12],
  [2700, 0.09,-0.48, 0.05, -0.09,-0.48, 0.05],
];

/** Hands to the hips, or to the head, from the shoulders. */
export const handsOnHips = { L: [0.1, -0.4, 0.0], R: [-0.1, -0.4, 0.0] } as const;
const backSteps = new Map<number, ReturnType<typeof stepsAlong>>();

function wayBack(t: number, from: number): Way {
  const u = clamp((t - from) / (goesBack.there - from));
  // He is there a moment before his last step.
  const v = clamp((t - from) / (goesBack.there - 170 - from));
  const go = 0.25 * v + 0.75 * soft(v);
  const turned = Math.PI * soft(u / 0.26) + Math.PI * soft((u - 0.76) / 0.24);
  return {
    x: stop.x * (1 - go) + 0.32 * Math.sin(Math.PI * u) ** 0.8,
    z: stop.z + (mark - stop.z) * go,
    yaw: 0.1 * (1 - u) + turned,
  };
}

function bowlerHere(o: BowlerMoment, build: Build): Posed & { ball: Vec3 } {
  const run = o.run ?? 0;
  const sorry = o.card !== null && o.runs >= 4;
  const leaves = sorry ? goesBack.sorry : goesBack.calm;
  // Already a moment before, while the first heel comes up.
  const going = o.card !== null && o.card > leaves - 230;
  const breath = Math.sin(o.clock * 1.9);
  const waits = 1 - soft(run / 260);
  let [hx, hy, hz, py, cy, lx, lz] = track(trunkKeys, run) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  let feet: { L: Foot; R: Foot } = { L: footAt(L, run), R: footAt(R, run) };
  let gait = 0;
  let stepped = 0;
  if (going) {
    const w = wayBack(o.card!, leaves);
    const before = wayBack(o.card! - 20, leaves);
    const speed = Math.hypot(w.x - before.x, w.z - before.z) / 0.02;
    let s = backSteps.get(leaves);
    if (!s) {
      s = stepsAlong((t) => wayBack(t, leaves), leaves, goesBack.there, 235, { duty: 0.42 });
      // He begins on the feet he stopped on, and ends on those he starts from.
      s.L[0] = { ...L.at(-1)!, from: -1e9, to: s.L[0]!.to };
      s.R[0] = { ...R.at(-1)!, from: -1e9, to: s.R[0]!.to };
      const whole = 2 * Math.PI;
      s.L.push({ ...s.L.pop()!, x: L[0]!.x, z: L[0]!.z, yaw: L[0]!.yaw + whole });
      s.R.push({ ...s.R.pop()!, x: R[0]!.x, z: R[0]!.z, yaw: R[0]!.yaw + whole });
      backSteps.set(leaves, s);
    }
    feet = { L: footAt(s.L, o.card!), R: footAt(s.R, o.card!) };
    gait = soft(speed / 2.6);
    stepped = ((o.card! - leaves) / 235) * Math.PI;
    [hx, hz, py, cy] = [w.x, w.z, w.yaw, w.yaw];
    hy = 0.945 - 0.045 * gait + 0.02 * gait * Math.cos(stepped * 2);
    const lean = 0.03 + 0.12 * gait;
    [lx, lz] = [Math.sin(w.yaw) * lean, Math.cos(w.yaw) * lean];
    const twist = 0.14 * gait * Math.sin(stepped);
    py += twist;
    cy -= twist * 1.3;
  }
  const calm = going ? 1 - gait : Math.max(waits, soft((run - 2300) / 400));
  hx += 0.012 * calm * Math.sin(o.clock * 0.7);
  lz += 0.012 * calm * breath;
  const hips: Vec3 = [hx, hy, hz];
  const ahead = (yaw: number): Vec3 => [Math.sin(yaw), 0, Math.cos(yaw)];
  const trunk = unit([lx, 1, lz]);
  const pelvis = facing(ahead(py), mixed([0, 1, 0], trunk, 0.4));
  const chest = facing(ahead(cy), trunk);

  // His eyes: on the batter, then on the ball; on his way back where he goes.
  const eyesAt = add(add(hips, [0, 0.12, 0]), trunk, 0.6);
  let look: Vec3 = [0.1, 1.25, 8.8];
  if (o.ball && run > runUpMs + 60) {
    const there: Vec3 = [
      (o.ball.x - spot(build).x) / drawn,
      o.ball.y / drawn,
      (spot(build).z - o.ball.z) / drawn,
    ];
    look = mixed(look, there, soft((run - runUpMs - 60) / 300));
  }
  let gaze = unit(sub(look, eyesAt));
  if (going) {
    const u = soft((o.card! - leaves) / 350) * (1 - soft((o.card! - goesBack.there + 500) / 400));
    gaze = unit(mixed(gaze, add(ahead(py), [0, -0.12, 0]), u));
  }
  // The head turns only as far from the chest as a neck allows.
  const straight = ahead(cy);
  const yaw = cy + turnTo(Math.atan2(gaze[0], gaze[2]) - cy, 1.35);
  const flat = Math.hypot(gaze[0], gaze[2]);
  const head = facing(
    [Math.sin(yaw) * flat, gaze[1], Math.cos(yaw) * flat],
    mixed([0, 1, 0], trunk, 0.4),
  );

  const shoulders = shouldersOf(hips, pelvis, chest, build);
  const square = facing(straight, [0, 1, 0]);
  const from = (s: 'L' | 'R', v: Vec3, frame = square) => add(shoulders[s], carry(frame, v));
  const hands = track(handKeys, run);
  let left: Vec3 = [hands[0]!, hands[1]!, hands[2]!];
  let right: Vec3 = [hands[3]!, hands[4]!, hands[5]!];
  // The run's arms swing along the way he goes, the front arm of the delivery along the pitch.
  const pitchWays = soft((run - 1150) / 150) * (1 - soft((run - 1900) / 200));
  const frame = facing(ahead(cy * (1 - pitchWays)));
  if (going) {
    const s = Math.sin(stepped);
    const rest: Vec3 = [0.09, -0.48, 0.05];
    left = mixed(rest, [0.02, -0.3 + 0.08 * -s, 0.06 - 0.26 * s], gait);
    right = mixed([-rest[0], rest[1], rest[2]], [-0.02, -0.3 + 0.08 * s, 0.06 + 0.26 * s], gait);
    // At his mark he takes the ball in both hands again.
    const again = soft((o.card! - goesBack.there + 420) / 400);
    left = mixed(left, [-0.1, -0.27, 0.22], again);
    right = mixed(right, [0.1, -0.27, 0.24], again);
  }
  // Rubbing the ball while he waits.
  const rub = 0.025 * waits * (going ? 0 : 1) * Math.sin(o.clock * 9);
  right = add(right, [0, rub, 0]);
  let [atL, atR] = [from('L', left, frame), from('R', right, frame)];
  let poleL = carry(frame, [0.5, -0.2, -0.85]);
  let poleR = carry(frame, [-0.5, -0.2, -0.85]);
  // The bowling arm: once round the shoulder, straight.
  const bowls = soft((run - 1330) / 90) * (1 - soft((run - 1900) / 200));
  if (bowls > 0 && !going) {
    const [angle, out, long] = track(armKeys, run) as [number, number, number];
    const r = 0.516 * long;
    const deep = Math.sqrt(Math.max(0, 1 - out * out));
    const round: Vec3 = [-out * r, -Math.cos(angle) * deep * r, Math.sin(angle) * deep * r];
    atR = mixed(atR, add(shoulders.R, round), bowls);
    // The inside of the elbow looks the way the arm goes.
    const away: Vec3 = [-0.4, Math.sin(angle) * -0.9, -Math.cos(angle) * 0.9];
    poleR = mixed(poleR, away, bowls);
  }
  poleL = mixed(poleL, [0.7, -0.6, -0.2], pitchWays);
  // Hands to the head when it went for four or six; else on his hips while he looks after it.
  if (o.card !== null) {
    const woe =
      soft((o.card - 350) / 350) * (1 - soft((o.card - leaves + 120) / 300)) * (sorry ? 1 : 0);
    const cross = !sorry
      ? soft((o.card - 150) / 350) * (1 - soft((o.card - leaves + 150) / 300))
      : 0;
    const crown = add(eyesAt, [0, 0.055, 0]);
    // On the way up and down the hands pass in front of the shoulders.
    const arc = Math.sin(Math.PI * woe);
    const over = (k: 1 | -1) => add(crown, carry(square, [0.155 * k, 0, -0.01]));
    const before = (k: 1 | -1) => carry(square, [0.16 * k * arc, 0, 0.3 * arc]);
    atL = add(mixed(atL, over(1), woe), before(1));
    atR = add(mixed(atR, over(-1), woe), before(-1));
    poleL = mixed(poleL, carry(square, [0.9, 0.05, 0.35]), woe);
    poleR = mixed(poleR, carry(square, [-0.9, 0.05, 0.35]), woe);
    const hip = (s: 1 | -1) => add(hips, carry(pelvis, [0.165 * s, 0.11, 0.0]));
    atL = mixed(atL, hip(1), cross);
    atR = mixed(atR, hip(-1), cross);
    poleL = mixed(poleL, carry(square, [0.9, -0.1, -0.5]), cross);
    poleR = mixed(poleR, carry(square, [-0.9, -0.1, -0.5]), cross);
  }
  const knee = (f: Foot): Vec3 => add(add([0, 0.05, 0], ahead(f.yaw), 0.6), ahead(py), 0.4);
  const posed = solve(
    {
      hips,
      pelvis,
      chest,
      head,
      feet,
      knees: { L: knee(feet.L), R: knee(feet.R) },
      arms: {
        L: { at: atL, wrist: true, pole: poleL },
        R: { at: atR, wrist: true, pole: poleR },
      },
    },
    build,
  );
  // The wrist: cocked back on the way up, snapped through as he lets go.
  const cocked =
    0.75 * soft((run - 1560) / 90) * (1 - soft((run - 1672) / 50)) -
    0.7 * soft((run - 1690) / 50) * (1 - soft((run - 1850) / 250));
  posed.turns[16] = about([1, 0, 0], cocked);
  const at = placed(posed, build);
  return { ...posed, ball: add(at.at[16]!, carry(at.world[16]!, [0.012, -0.115, 0.035])) };
}

const spots = new WeakMap<Build, { x: number; z: number }>();
/** Where he has to be put so that the ball leaves his hand where the game lets it go. */
function spot(build: Build): { x: number; z: number } {
  let s = spots.get(build);
  if (!s) {
    spots.set(build, (s = { x: 0, z: 0 }));
    const { ball } = bowlerHere({ run: runUpMs, card: null, runs: 0, clock: 0 }, build);
    s.x = releaseAt.x - ball[0] * drawn;
    s.z = releaseAt.z + ball[2] * drawn;
  }
  return s;
}

/** The bowler: a right-armer to a right-handed batter, and his mirror image to a left-handed one. */
export function bowlerAt(o: BowlerMoment, side: BodySide, build: Build): BowlerFigure {
  const m = side === 'right' ? 1 : -1;
  const s = spot(build);
  const seen = o.ball && m < 0 ? { ...o.ball, x: -o.ball.x } : o.ball;
  const { ball, ...own } = bowlerHere({ ...o, ball: seen ?? null }, build);
  return {
    ...(m > 0 ? own : mirror(own)),
    root: { x: s.x * m, z: s.z, yaw: Math.PI },
    hand: { x: (s.x + ball[0] * drawn) * m, y: ball[1] * drawn, z: s.z - ball[2] * drawn },
  };
}
