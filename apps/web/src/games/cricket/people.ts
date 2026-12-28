/**
 * The men who are not the batter or the bowler: five fielders and the umpire. Pure. They walk in with
 * the bowler, go down as he lets go, watch the ball with the whole body, run a few steps after it, and
 * take a four or a six badly; the umpire gives his sign. Each man is a little out of step with the next.
 */
import {
  add,
  carry,
  clamp,
  facing,
  mix,
  placed,
  shouldersOf,
  soft,
  solve,
  sub,
  turnTo,
  unit,
  type Build,
  type Foot,
  type Posed,
  type Reach,
  type Vec,
} from './body';
import { drawn, handsOnHips } from './acting';
import { shotAt, type Shot, type Vec as Spot } from './flight';
import { runUpMs } from './over';
import { footAt, stepsAlong, type Plant, type Way } from './steps';

/** What they have to know about the game. */
export interface PlayMoment {
  /** Ms since the bowler's run-up began (past `runUpMs` the ball is in the air); null while he waits. */
  readonly run: number | null;
  /** Ms since this ball was hit or missed; null before that. */
  readonly card: number | null;
  readonly runs: number;
  /** Seconds, for breathing. */
  readonly clock: number;
  /** The hit ball's way, while it is on it, and where it is now, in the game's units. */
  readonly shot?: Shot | null;
  readonly ball?: Spot | null;
}
export interface Placed extends Posed {
  /** Where to put him in the game, and how far to turn him (radians round y, 0 looks away from us). */
  readonly root: { readonly x: number; readonly z: number; readonly yaw: number };
}

/** Where the fielders stand between two balls. */
export const fielderSpots: readonly (readonly [x: number, z: number])[] = [
  [-17, 27],
  [15, 31],
  [28, 17],
  [-29, 13],
  [-9.5, 21],
];
/** Where the umpire stands, for a right-handed batter; the bowler runs past his other side. */
export const umpireSpot = { x: -1.75, z: 15.6 } as const;
/** What the umpire says with his arms: nothing, four runs (one arm waved), six (both arms up). */
export type Signal = 'still' | 'four' | 'six';

const ahead = (yaw: number): Vec => [Math.sin(yaw), 0, Math.cos(yaw)];
interface Root {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}
/** A place in the game as this man sees it: x to his left, z ahead, in his own metres. */
function seenFrom(r: Root, p: Spot): Vec {
  const [x, z] = [(p.x - r.x) / drawn, (p.z - r.z) / drawn];
  const [s, c] = [Math.sin(r.yaw), Math.cos(r.yaw)];
  return [z * s - x * c, p.y / drawn, x * s + z * c];
}

interface Stance {
  readonly way: Way;
  readonly feet: { readonly L: Foot; readonly R: Foot };
  /** How fast he goes, m/s, and radians through his steps. */
  readonly speed: number;
  readonly stepped: number;
  /** 0 upright .. 1 right down; and with the hands on the knees or ready in front. */
  readonly low: number;
  readonly onKnees: number;
  readonly onHips: number;
  readonly look: Vec;
  /** How far hips, and chest beyond them, turn towards what he looks at. */
  readonly follow: number;
  readonly clock: number;
  readonly own: number;
}

/** A man on his feet: standing, walking, running or bent down. */
function standUp(s: Stance, build: Build, arms?: (a: Arms) => { L: Reach; R: Reach }): Posed {
  const { way, clock, own } = s;
  const gait = soft(s.speed / 2.8);
  const walk = soft(s.speed / 1);
  const calm = 1 - walk;
  const breath = Math.sin(clock * (1.7 + own * 0.13) + own * 2);
  const sway = Math.sin(clock * (0.55 + own * 0.05) + own * 1.7) * calm * (1 - s.low);
  const eyes: Vec = [way.x, 1.6 - 0.45 * s.low, way.z];
  const to = sub(s.look, eyes);
  const aside = Math.atan2(to[0], to[2]) - way.yaw;
  const hipsTurn = s.follow * 0.6 * turnTo(aside, 1.1) * calm;
  const chestTurn = s.follow * (0.9 - 0.5 * walk) * turnTo(aside, 1.2);
  const twist = 0.13 * walk * Math.sin(s.stepped);
  const py = way.yaw + hipsTurn + twist;
  const cy = way.yaw + chestTurn - twist * 1.2;
  const bow = 0.03 + 0.1 * gait + 0.8 * s.low + 0.012 * breath * calm;
  const side = 0.03 * sway;
  const forward = ahead(cy);
  const trunk = unit([forward[0] * bow + side, 1, forward[2] * bow]);
  const hips: Vec = [
    way.x + 0.025 * sway - 0.14 * s.low * Math.sin(way.yaw),
    0.945 - 0.05 * gait - 0.235 * s.low + 0.018 * walk * Math.cos(2 * s.stepped),
    way.z - 0.14 * s.low * Math.cos(way.yaw),
  ];
  const pelvis = facing(ahead(py), mix([0, 1, 0], trunk, 0.5));
  const chest = facing(forward, trunk);
  const turned = cy + turnTo(way.yaw + aside - cy, 1.2);
  const flat = Math.hypot(to[0], to[2]);
  const head = facing(
    [Math.sin(turned) * flat, clamp(to[1] / flat, -0.9, 0.9) * flat, Math.cos(turned) * flat],
    mix([0, 1, 0], trunk, 0.3),
  );
  const knee = (f: Foot): Vec => add(add([0, 0.05, 0], ahead(f.yaw), 0.75), ahead(py), 0.25);
  const targets = {
    hips,
    pelvis,
    chest,
    head,
    feet: s.feet,
    knees: { L: knee(s.feet.L), R: knee(s.feet.R) },
  };
  const shoulders = shouldersOf(hips, pelvis, chest, build);
  const square = facing(forward);
  const swung = Math.sin(s.stepped);
  const amount = 0.13 * walk + 0.14 * gait;
  const arm = (k: 1 | -1): Reach => {
    const from = k > 0 ? shoulders.L : shoulders.R;
    // At ease, walking or running: the arm goes against the leg.
    let at: Vec = [
      0.085 * k * (1 - 0.6 * gait),
      -0.485 + 0.18 * gait - 0.07 * gait * k * swung,
      0.05 + 0.03 * gait - amount * k * swung,
    ];
    at = mix(at, handsOnHips[k > 0 ? 'L' : 'R'], s.onHips);
    let reach = add(from, carry(square, at));
    let pole = carry(square, [0.5 * k, -0.15, -0.85]);
    pole = mix(pole, carry(square, [0.9 * k, -0.1, -0.5]), s.onHips);
    if (s.low > 0) {
      const ready = add(hips, carry(facing(ahead(way.yaw)), [0.17 * k, -0.16, 0.42]));
      reach = mix(reach, ready, s.low);
      pole = mix(pole, carry(square, [0.8 * k, -0.4, -0.3]), s.low);
    }
    return { at: reach, wrist: true, pole };
  };
  let both = { L: arm(1), R: arm(-1) };
  if (arms) both = arms({ ...both, shoulders, square, hips, pelvis });
  const made = solve({ ...targets, arms: both }, build);
  if (s.onKnees <= 0) return made;
  // The hands go to where the knees really are.
  const { at } = placed(made, build);
  const rest = (k: 1 | -1): Reach => {
    const [kneeAt, hand] = k > 0 ? [at[10]!, both.L] : [at[18]!, both.R];
    const over = add(kneeAt, carry(square, [0.035 * k, 0.1, 0.0]));
    return { ...hand, at: mix(hand.at, over, s.onKnees) };
  };
  return solve({ ...targets, arms: { L: rest(1), R: rest(-1) } }, build);
}
interface Arms {
  readonly L: Reach;
  readonly R: Reach;
  readonly shoulders: { readonly L: Vec; readonly R: Vec };
  readonly square: ReturnType<typeof facing>;
  readonly hips: Vec;
  readonly pelvis: ReturnType<typeof facing>;
}

// ---- The fielders.

/** How late each one is, ms, and whether he waits with the hands on his knees. */
const late = [0, 90, 35, 130, 65] as const;
const kneeler = [true, false, true, true, false] as const;
const walkIn = 1.25;
const walkMs = 1180;
const stepMs = 395;

interface Plan {
  readonly way: (t: number) => Way;
  readonly feet: { readonly L: readonly Plant[]; readonly R: readonly Plant[] };
  readonly stepMs: number;
  readonly from: number;
  readonly to: number;
}
const inPlans = new Map<number, Plan>();
const backPlans = new Map<number, Plan>();
const chases = new WeakMap<Shot, { i: number; out: Plan; home: Plan } | { i: -1 }>();

const eased = (t: number, a: number, b: number) => {
  const u = clamp((t - a) / (b - a));
  return 0.55 * u + 0.45 * soft(u);
};
const wide = (feet: { L: Plant[]; R: Plant[] }, x: number, z: number) => {
  // Before he goes down his feet come to rest apart.
  for (const [s, k] of [
    ['L', 1],
    ['R', -1],
  ] as const)
    feet[s].push({ ...feet[s].pop()!, x: x + 0.21 * k, z: z + 0.05, yaw: 0.35 * k });
  return feet;
};
function planIn(i: number): Plan {
  let p = inPlans.get(i);
  if (!p) {
    const [a, b] = [230 + late[i]!, 230 + late[i]! + walkMs];
    const way = (t: number): Way => ({ x: 0, z: walkIn * eased(t, a, b), yaw: 0 });
    const feet = stepsAlong(way, a, b, stepMs, { leftFirst: i % 2 === 0 });
    p = { way, feet: wide(feet, 0, walkIn), stepMs, from: a, to: b };
    inPlans.set(i, p);
  }
  return p;
}
/** Back to his place, slowly and backwards, his eyes on the pitch. */
function planBack(i: number): Plan {
  let p = backPlans.get(i);
  if (!p) {
    const [a, b] = [1500 + late[i]!, 2820 + late[i]!];
    const way = (t: number): Way => ({ x: 0, z: walkIn * (1 - eased(t, a, b)), yaw: 0 });
    const feet = stepsAlong(way, a, b, stepMs, { leftFirst: i % 2 === 1 });
    p = { way, feet: joinFrom(planIn(i), feet, i), stepMs, from: a, to: b };
    backPlans.set(i, p);
  }
  return p;
}
/** The new steps begin on the feet he stands on, and end on those he starts the next ball from. */
function joinFrom(now: Plan, feet: { L: Plant[]; R: Plant[] }, i: number, whole = 0) {
  for (const s of ['L', 'R'] as const) {
    const stands = now.feet[s].at(-1)!;
    feet[s][0] = { ...stands, from: -1e9, to: feet[s][0]!.to };
    const first = planIn(i).feet[s][0]!;
    const last = feet[s].pop()!;
    feet[s].push({ ...last, x: first.x, z: first.z, yaw: first.yaw + whole });
  }
  return feet;
}
const rootOf = (i: number): Root => {
  const [x, z] = fielderSpots[i]!;
  return { x, z, yaw: Math.atan2(-x, -z) };
};
/** Whoever is nearest goes after a ball that stays in the field: a few quick steps, and back. */
function chaseOf(shot: Shot): { i: number; out: Plan; home: Plan } | { i: -1 } {
  let c = chases.get(shot);
  if (c) return c;
  c = { i: -1 };
  const end = shotAt(shot, 60);
  let best = 14 * drawn;
  let who = -1;
  fielderSpots.forEach((_, i) => {
    const p = seenFrom(rootOf(i), end);
    const far = Math.hypot(p[0], p[2] - walkIn);
    if (far * drawn < best) [best, who] = [far * drawn, i];
  });
  if (who >= 0 && end.z < 45) {
    const i = who;
    const p = seenFrom(rootOf(i), end);
    const [dx, dz] = [p[0], p[2] - walkIn];
    const far = Math.hypot(dx, dz);
    const go = Math.min(2.7, Math.max(0, far - 0.5));
    const yaw = Math.atan2(dx, dz);
    const [ux, uz] = [dx / far, dz / far];
    const [a, b] = [230 + late[i]! * 0.6, 1250];
    const out = (t: number): Way => {
      const s = go * (0.3 * eased(t, a, b) + 0.7 * soft((t - a) / (b - a)));
      return { x: ux * s, z: walkIn + uz * s, yaw: yaw * soft((t - a) / 260) };
    };
    const ex = ux * go,
      ez = walkIn + uz * go;
    const [c0, c1] = [1520, 2920];
    // He turns the short way round to his place, and to the pitch at the end.
    const homeYaw = Math.atan2(-ex, -ez);
    const near = (from: number, to: number) =>
      from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
    const y1 = near(yaw, homeYaw);
    const y2 = near(y1, 0);
    const home = (t: number): Way => {
      // He is there a moment before his last step.
      const u = clamp((t - c0) / (c1 - 190 - c0));
      const k = 1 - 0.2 * u - 0.8 * soft(u);
      return {
        x: ex * k,
        z: ez * k,
        yaw: yaw + (y1 - yaw) * soft((t - c0) / 330) + (y2 - y1) * soft((t - c1 + 330) / 330),
      };
    };
    if (go > 0.7) {
      const run = 250;
      const o: Plan = {
        way: out,
        feet: stepsAlong(out, a, b, run, { duty: 0.42 }),
        stepMs: run,
        from: a,
        to: b,
      };
      for (const s of ['L', 'R'] as const)
        (o.feet[s] as Plant[])[0] = {
          ...planIn(i).feet[s].at(-1)!,
          from: -1e9,
          to: o.feet[s][0]!.to,
        };
      const steps = stepsAlong(home, c0, c1, 275, { duty: 0.48 });
      const h: Plan = {
        way: home,
        feet: joinFrom(o, steps, i, y2),
        stepMs: 275,
        from: c0,
        to: c1,
      };
      c = { i, out: o, home: h };
    }
  }
  chases.set(shot, c);
  return c;
}

export function fielderAt(i: number, o: PlayMoment, build: Build): Placed {
  const root = rootOf(i);
  const lag = late[i]!;
  const run = o.run ?? 0;
  const card = o.card;
  let plan = planIn(i);
  let t = run;
  let chasing = false;
  if (card !== null) {
    const chase = o.shot && o.runs < 4 ? chaseOf(o.shot) : null;
    if (chase && chase.i === i && 'out' in chase) {
      plan = card < chase.home.from - 240 ? chase.out : chase.home;
      chasing = true;
    } else plan = planBack(i);
    t = card;
  }
  const way = plan.way(t);
  const was = plan.way(t - 25);
  const speed = Math.hypot(way.x - was.x, way.z - was.z) / 0.025;
  const feet = { L: footAt(plan.feet.L, t), R: footAt(plan.feet.R, t) };
  // The left foot goes first on even steps: arms swing against it.
  const firstLeft = plan.feet.L[0]!.to < plan.feet.R[0]!.to;
  const stepped =
    ((clamp(t, plan.from, plan.to) - plan.from) / plan.stepMs) * Math.PI +
    (firstLeft ? Math.PI : 0);

  // Down as the bowler lets go, up again as soon as the ball is hit or past.
  const ready = soft((run - runUpMs + 330 - lag) / 300);
  const up = card === null ? 0 : soft((card - 60 - lag) / 300);
  const low = ready * (1 - up) * (kneeler[i] ? 0.8 : 0.72);
  let onHips = 0;
  // Some wait with their hands on their hips.
  if (i === 1 || i === 3)
    onHips =
      card === null
        ? 1 - soft((run - 40 - lag) / 350)
        : soft((card - (chasing ? 2700 : 2500)) / (chasing ? 280 : 350));
  let look: Vec = seenFrom(root, { x: 0, y: 1.6, z: 0 });
  let follow = 0;
  if (o.ball && run >= runUpMs) {
    const there = seenFrom(root, { ...o.ball, y: Math.min(o.ball.y, 26) });
    const k =
      card === null
        ? 0
        : soft((card - 40 - lag) / 280) *
          (1 - (chasing ? soft((card - 1390) / 260) : soft((card - 2300 - lag) / 500)));
    look = mix(look, there, k);
    follow = k;
  }
  if (card !== null && o.runs >= 4) {
    // That one is gone: hands on the hips, and the head drops.
    const sad = soft((card - 850 - lag * 2) / 400) * (1 - soft((card - 2450) / 400));
    onHips = Math.max(onHips, i % 2 === 0 ? sad : 0.0 * sad);
    const down = soft((card - 1350 - lag * 2) / 450) * (1 - soft((card - 2300) / 400));
    look = mix(look, add([way.x, 0, way.z], ahead(way.yaw), 1.3), down * (i === 2 ? 0.4 : 0.85));
    follow *= 1 - down;
  }
  // The one who went after the ball bends to it.
  const picks = chasing ? soft((t - 1120) / 170) * (1 - soft((t - 1470) / 220)) : 0;
  const posed = standUp(
    {
      way,
      feet,
      speed,
      stepped,
      low: Math.max(low, 0.62 * picks),
      onKnees: kneeler[i] ? soft(low / 0.6) * (1 - picks) : 0,
      onHips,
      look,
      follow,
      clock: o.clock,
      own: i,
    },
    build,
  );
  return { ...posed, root };
}

// ---- The umpire.

const umpireFeet: { readonly L: Foot; readonly R: Foot } = {
  L: { x: 0.12, z: 0.05, yaw: 0.2 },
  R: { x: -0.12, z: 0.04, yaw: -0.2 },
};
/** His sign, ms after the ball was decided: it comes a moment later and lasts. */
const signFrom = 650,
  signTo = 2650;

export function umpireNow(o: PlayMoment, side: 'left' | 'right', build: Build): Placed {
  const m = side === 'right' ? 1 : -1;
  const root: Root = { x: umpireSpot.x * m, z: umpireSpot.z, yaw: Math.PI };
  const run = o.run ?? 0;
  const { card } = o;
  const watching = soft((run - 1250) / 400) * (card === null ? 1 : 1 - soft((card - 150) / 400));
  const sign: Signal = card === null || o.runs < 4 ? 'still' : o.runs === 6 ? 'six' : 'four';
  const age = (card ?? 0) - signFrom;
  const show = sign === 'still' ? 0 : soft(age / 420) * (1 - soft(((card ?? 0) - signTo) / 330));
  let look = seenFrom(root, { x: 0, y: 1.5, z: 0 });
  let follow = 0;
  if (o.ball && card !== null) {
    follow = soft((card - 60) / 300) * (1 - soft((card - signFrom + 150) / 300));
    look = mix(look, seenFrom(root, { ...o.ball, y: Math.min(o.ball.y, 26) }), follow);
  }
  const posed = standUp(
    {
      way: { x: 0, z: 0, yaw: 0 },
      feet: umpireFeet,
      speed: 0,
      stepped: 0,
      low: 0.24 * watching,
      onKnees: 0,
      onHips: 0,
      look,
      follow: follow * 0.7,
      clock: o.clock,
      own: 5,
    },
    build,
    ({ shoulders, square, hips, pelvis }) => {
      // Hands behind the back until he has something to say.
      const behind = (k: 1 | -1): Reach => ({
        at: add(hips, carry(pelvis, [0.045 * k, 0.03 + 0.03 * k, -0.2])),
        wrist: true,
        pole: carry(square, [0.8 * k, -0.2, -0.6]),
      });
      const one = (k: 1 | -1): Reach => {
        const rest = behind(k);
        if (show <= 0) return rest;
        const from = k > 0 ? shoulders.L : shoulders.R;
        if (sign === 'six') {
          // Out past the sides and straight up.
          const a = 0.35 + 2.66 * show;
          const long = 0.4 + 0.2 * show;
          const up = add(
            from,
            carry(square, [Math.sin(a) * k * long, -Math.cos(a) * long, 0.1 * Math.sin(a)]),
          );
          const free = soft(show / 0.25);
          return {
            at: mix(rest.at, up, free),
            wrist: true,
            pole: mix(rest.pole, carry(square, [0.9 * k, -0.2, -0.25]), free),
          };
        }
        if (k > 0) return rest;
        // The right arm goes to and fro in front of the chest, three times.
        const a = Math.sin((age / 330) * Math.PI * 0.75 - 0.6);
        const wave = add(from, carry(square, [0.1 + 0.27 * a, -0.05, 0.4 - 0.05 * a * a]));
        const by = add(from, carry(square, [-0.28, -0.3, 0.1]));
        const free = soft(show / 0.5);
        return {
          at: mix(mix(rest.at, by, free), wave, soft((show - 0.35) / 0.65)),
          wrist: true,
          pole: mix(rest.pole, carry(square, [-0.8, -0.6, 0.15]), free),
        };
      };
      return { L: one(1), R: one(-1) };
    },
  );
  return { ...posed, root };
}
