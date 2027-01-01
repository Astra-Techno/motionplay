import { describe, expect, it } from 'vitest';
import {
  BODY,
  BodyMotion,
  PlayerLock,
  RoiTracker,
  computePlayerRoi,
  isFullRoi,
  type BodyDetection,
  type BodyEvent,
  type BodyLandmark,
  type BodyMotionOptions,
  type BodyState,
} from '../../packages/motion-core/src';
import { GameRuntime } from '../../packages/game-kit/src/game/runtime';
import { Run } from '../../apps/web/src/games/skybound/run';
import { readPose, shotsOf } from '../../apps/web/src/games/wall-volley/poses';
import { Chooser } from '../../apps/web/src/games/brain-jump/choose';
import { Fight } from '../../apps/web/src/games/ring-rivals/fight';
import { RIVALS, rivals } from '../../apps/web/src/games/ring-rivals/rivals';
import { Hop, mirrored } from '../../apps/web/src/games/dance-twin/guest';
import { batter, quiet, seeded, swings } from '../../packages/motion-core/test/fixtures/batter';

interface Pose {
  step?: number;
  lean?: number;
  up?: number;
  squat?: number;
  left?: number;
  right?: number;
  footLeft?: number;
  footRight?: number;
  aim?: 'forward' | 'up' | 'side';
}

const ASPECT = 16 / 9;
const TORSO = 0.16;

function makeFrontBody(pose: Pose, t: number, noiseAmp = 0, seedBox = { v: 1 }): BodyDetection {
  const rnd = () => {
    seedBox.v = (seedBox.v * 16807) % 2147483647;
    return seedBox.v / 2147483647 - 0.5;
  };
  const n = () => rnd() * noiseAmp;
  const pts: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.3,
    z: 0,
    visibility: 1,
  }));
  const world = pts.map((q) => ({ ...q }));
  const step = pose.step ?? 0;
  const top = step + (pose.lean ?? 0);
  const squat = pose.squat ?? 0;
  const set = (i: number, x: number, y: number, z = 0): void => {
    pts[i] = {
      x: 0.5 - ((x + n()) * TORSO) / ASPECT,
      y: 0.5 + (y - (pose.up ?? 0) + squat + n()) * TORSO,
      z,
      visibility: 1,
    };
    world[i] = { x: -(x + n()) * 0.45, y: (y + n()) * 0.45, z: (z + n()) * 0.45, visibility: 1 };
  };
  const seg = 0.6;
  set(BODY.nose, top, -1.5);
  for (const [side, s] of [
    ['left', -1],
    ['right', 1],
  ] as const) {
    const ext = pose[side] ?? 0.5;
    const sx = top + s * 0.35;
    set(BODY[`${side}Shoulder`], sx, -1);
    const reach = 2 * seg * ext;
    const bend = Math.sqrt(Math.max(0, seg ** 2 - (reach / 2) ** 2));
    const aim = pose.aim ?? 'forward';
    const at = (r: number, b: number): [number, number, number] =>
      aim === 'forward'
        ? [sx, -1 + b, -r]
        : aim === 'up'
          ? [sx + s * b, -1 - r, 0]
          : [sx + s * r, -1 + b, 0];
    set(BODY[`${side}Elbow`], ...at(reach / 2, bend));
    set(BODY[`${side}Wrist`], ...at(reach, 0));
    set(BODY[`${side}Hip`], step + s * 0.25, 0);
    set(BODY[`${side}Knee`], step + s * 0.25, 0.9 - squat * 0.5);
    const lift = (side === 'left' ? pose.footLeft : pose.footRight) ?? 0;
    set(BODY[`${side}Ankle`], step + s * 0.25, 1.8 - squat - lift);
  }
  return {
    timestampMs: t,
    landmarks: pts,
    worldLandmarks: world,
    sourceWidth: 1280,
    sourceHeight: 720,
  };
}

/** Exact game motion configs from `packages/game-kit/src/input/bodyCamera.ts`. */
const POSITION_STEERING: BodyMotionOptions = {
  mirror: true,
  config: { asideHoldMaxMs: Infinity, jumpEnter: 0.16, jumpQuickRise: 0.13, duckEnter: 0.35 },
};
const BATTING: BodyMotionOptions = {
  mirror: true,
  batting: true,
  config: { heightHoldMaxMs: Infinity },
};
const DANCING: BodyMotionOptions = {
  mirror: true,
  dancing: true,
};

const hump = (k: number) => Math.sin(k * Math.PI);

function drivePipeline(
  motionOpts: BodyMotionOptions,
  steps: Array<{ ms: number; at: (k: number) => Pose }>,
  hz = 30,
  noiseAmp = 0.025,
) {
  const motion = new BodyMotion(motionOpts);
  const lock = new PlayerLock({
    ...(motionOpts.batting || motionOpts.dancing ? { sideOn: true } : {}),
  });
  const seed = { v: 42 };
  const events: BodyEvent[] = [];
  const states: BodyState[] = [];
  let t = 1000;
  const dt = 1000 / hz;

  const push = (pose: Pose) => {
    t += dt;
    const raw = makeFrontBody(pose, t, noiseAmp, seed);
    const pick = lock.pick([raw], t);
    if (pick.switched) motion.reset();
    const out = motion.update(pick.detection, t);
    events.push(...out.events);
    states.push(out.state);
  };

  // Calibrate stand still
  for (let i = 0; i < Math.ceil((1300 * hz) / 1000); i++) push({});
  lock.lock();
  events.length = 0;
  states.length = 0;

  for (const seg of steps) {
    const n = Math.max(1, Math.round((seg.ms * hz) / 1000));
    for (let i = 1; i <= n; i++) push(seg.at(i / n));
  }
  return { events, states, motion, lock };
}

describe('all 5 existing games with hardened motion-core', () => {
  it('Skybound: lane steering, jump, slide, overshoot snap-back, and landing crouch', () => {
    const run = new Run(
      () => 0.5,
      () => undefined,
      true,
      false,
      true,
    );
    const runtime = new GameRuntime({ roundSeconds: 60 }, { instantKeyboard: true });
    runtime.tick({ ...runtime.player, hint: 'ok' }, 16);

    const { events, states } = drivePipeline(POSITION_STEERING, [
      { ms: 250, at: (k) => ({ step: 0.7 * k }) }, // right lane
      { ms: 250, at: (k) => ({ step: 0.7 - 1.0 * k }) }, // snap back with overshoot
      { ms: 300, at: (k) => ({ step: -0.3 * (1 - k) }) }, // center
      { ms: 380, at: (k) => ({ up: 0.45 * hump(k) }) }, // jump
      { ms: 180, at: (k) => ({ squat: 0.5 * k }) }, // hard landing crouch (must NOT duck!)
      { ms: 260, at: (k) => ({ squat: 0.5 * (1 - k) }) },
      { ms: 400, at: () => ({}) },
      { ms: 250, at: (k) => ({ squat: 0.6 * k }) }, // deliberate slide
      { ms: 300, at: () => ({ squat: 0.6 }) },
      { ms: 250, at: (k) => ({ squat: 0.6 * (1 - k) }) },
    ]);

    for (const s of states) {
      if (s.hint === 'ok') run.steer(s.sideways);
    }
    const types = events.map((e) => (e.type === 'dodge' ? `dodge:${e.side}` : e.type));
    // Must see exactly 1 right dodge (no opposite overshoot dodge), 1 jump, 1 duck (no landing false duck).
    expect(types).toEqual(['dodge:right', 'jump', 'duck']);
    // After settling back to center, Skybound runner returns to lane 0.
    expect(run.lane).toBe(0);
  });

  it('Wall Volley: set, bump, dig, smash, and no false kick during dig', () => {
    const { events, states } = drivePipeline(POSITION_STEERING, [
      // Set: fast symmetric raise of both hands high (must NOT trigger left/right upward smashes)
      { ms: 180, at: (k) => ({ left: 0.5 + 0.45 * k, right: 0.5 + 0.45 * k, aim: 'up' }) },
      { ms: 350, at: () => ({ left: 0.95, right: 0.95, aim: 'up' }) },
      { ms: 350, at: () => ({}) },
      // Dig: deep squat
      { ms: 450, at: (k) => ({ squat: 0.6 * hump(k) }) },
      { ms: 350, at: () => ({}) },
      // Smash: fast right forward punch
      { ms: 320, at: (k) => ({ right: 0.5 + 0.45 * hump(k), aim: 'forward' }) },
      { ms: 350, at: () => ({}) },
    ]);

    const seenSet = states.some((s) => shotsOf(readPose(s)).includes('set'));
    const seenDig = states.some((s) => shotsOf(readPose(s)).includes('dig'));
    const punches = events.filter((e) => e.type === 'punch');
    const kicks = events.filter((e) => e.type === 'kick');

    expect(seenSet).toBe(true);
    expect(seenDig).toBe(true);
    expect(punches.length).toBe(1);
    expect(kicks).toEqual([]);
  });

  it('Six Ball Challenge (cricket): side-on swing detection works cleanly with no false moves', () => {
    const motion = new BodyMotion(BATTING);
    const lock = new PlayerLock({ sideOn: true });
    let t = 1000;
    const dt = 33;
    let swingCount = 0;

    const b = { side: 'right' as const, turned: 1, hands: 1, size: 0.2, noise: 0.01 };
    const rnd = seeded(7);
    // Stand still in batting stance (right-handed).
    for (let i = 0; i < 45; i++) {
      t += dt;
      const d = batter(quiet['stand']!, 0, t, b, rnd);
      const pick = lock.pick([d], t);
      if (pick.switched) motion.reset();
      motion.update(pick.detection, t);
    }
    lock.lock();
    // Play a full drive stroke (meets the ball ~1000 ms into its path).
    for (let ms = 0; ms <= 1500; ms += dt) {
      t += dt;
      const d = batter(swings['drive']!, ms, t, b, rnd);
      const pick = lock.pick([d], t);
      const out = motion.update(pick.detection, t);
      swingCount += out.events.filter((e) => e.type === 'swing').length;
    }
    expect(swingCount).toBe(1);
  });

  /** Boxes a whole fight through the real tracking: sees the glow late, and a camera that lags. */
  function box(
    id: (typeof RIVALS)[number],
    hz: number,
    lagMs: number,
    seed: number,
    still = false,
  ) {
    const motion = new BodyMotion({ mirror: true });
    const rnd = seeded(seed);
    const blows: string[] = [];
    const fight: Fight = new Fight(rivals[id], rnd, (e) => {
      if (e.type === 'avoided' || e.type === 'hurt') blows.push(e.type);
    });
    const box = { v: seed + 1 };
    let t = 1000;
    let next = 0;
    let state = motion.getState();
    const late: { at: number; pose: Pose; t: number }[] = [];
    for (let i = 0; i < 90; i++)
      state = motion.update(makeFrontBody({}, (t += 33), 0.02, box), t).state;
    expect(state.hint).toBe('ok');
    fight.begin();
    const began = t;
    while (fight.phase !== 'over' && t < began + 300_000) {
      t += 16;
      if (t >= next) {
        next = t + 1000 / hz;
        const { phase, age, attack, span } = fight;
        let pose: Pose = {};
        // They go down or aside a little before the blow, and hold it until it has passed.
        const toBlow = phase === 'windup' ? span - age : phase === 'strike' ? -age : Infinity;
        if (!still && attack && toBlow < 250) {
          const k = Math.min(1, (250 - toBlow) / 280);
          if (attack.answer === 'duck') pose = { squat: 0.75 * k };
          else if (attack.answer === 'dodge')
            pose = { step: (attack.side === 'left' ? -0.7 : 0.7) * k };
          else pose = { up: 0.4 * hump(Math.min(1, (250 - toBlow) / 520)) };
        } else if (!still && phase === 'open') {
          // One fist, then the other, a punch every half second.
          const beat = age % 1000;
          const out = hump(Math.min(1, (beat % 500) / 320));
          pose = { aim: 'side', [beat < 500 ? 'left' : 'right']: 0.5 + 0.48 * out };
        }
        late.push({ at: t + lagMs, pose, t });
      }
      while (late[0] && late[0].at <= t) {
        const { pose, t: seen } = late.shift()!;
        const out = motion.update(makeFrontBody(pose, seen, 0.02, box), seen);
        state = out.state;
        for (const e of out.events) {
          if (e.type === 'punch')
            fight.punch(e.direction === 'forward' ? 'straight' : e.direction, e.hand);
          if (e.type === 'kick') fight.punch('kick', e.leg);
          if (e.type === 'duck' || e.type === 'dodge' || e.type === 'jump') fight.answer(e.type);
        }
      }
      if (state.ducking) fight.answer('duck');
      if (state.dodging) fight.answer('dodge');
      if (state.airborne) fight.answer('jump');
      fight.advance(16);
    }
    return { fight, away: blows.filter((b) => b === 'avoided').length / Math.max(1, blows.length) };
  }

  it('Ring Rivals: ducks, steps aside and hooks count, also on a slow and late camera', () => {
    for (const [hz, lag] of [
      [30, 90],
      [14, 180],
      [6, 280],
    ] as const)
      for (const id of RIVALS) {
        const runs = [1, 2, 3].map((seed) => box(id, hz, lag, seed));
        const away = runs.reduce((n, r) => n + r.away, 0) / runs.length;
        const name = `${id}, ${hz} readings a second`;
        expect(away, name).toBeGreaterThan(0.8);
        for (const { fight } of runs) {
          expect(fight.result?.won, name).toBe(true);
          expect(fight.result!.landed, name).toBeGreaterThan(5);
        }
      }
  });

  it('Ring Rivals: somebody who only stands there hits nothing and gets out of nothing', () => {
    const { fight, away } = box('volt', 30, 90, 5, true);
    expect(away).toBe(0);
    expect(fight.result).toMatchObject({ won: false, landed: 0, score: 0 });
  });

  it('Dance Twin: mirrors 3D skeleton, detects hops, and stays stable through fast turns', () => {
    const { states, events } = drivePipeline(DANCING, [
      { ms: 350, at: (k) => ({ up: 0.4 * hump(k) }) },
      { ms: 400, at: (k) => ({ left: 0.9, right: 0.9, aim: 'side', lean: 0.25 * hump(k) }) },
      { ms: 300, at: () => ({}) },
    ]);
    const hop = new Hop();
    let maxHop = 0;
    let mirroredFrames = 0;
    for (const s of states) {
      if (s.skeleton) {
        const m = mirrored(s.skeleton);
        if (Number.isFinite(m.joints.leftWrist.x)) mirroredFrames++;
      }
      maxHop = Math.max(maxHop, hop.advance(1 / 30, s.rise));
    }
    expect(mirroredFrames).toBeGreaterThan(10);
    expect(maxHop).toBeGreaterThan(0.05);
    expect(events.filter((e) => e.type === 'jump')).toHaveLength(1);
  });

  it('Brain Jump: step to board and raise hand chooses once, no accidental double answer', () => {
    const chooser = new Chooser();
    const { states } = drivePipeline(DANCING, [
      // Step right and hold steady with hand raised for 1 s
      { ms: 250, at: (k) => ({ step: 0.7 * k }) },
      { ms: 500, at: () => ({ step: 0.7 }) },
      { ms: 1000, at: () => ({ step: 0.7, right: 1, aim: 'up' }) },
      // Keep hand raised for another second (must NOT answer twice)
      { ms: 1000, at: () => ({ step: 0.7, right: 1, aim: 'up' }) },
    ]);
    let answers = 0;
    for (const s of states) {
      const choice = chooser.advance(1 / 30, {
        timestampMs: s.timestampMs,
        sideways: s.sideways,
        raised: s.raised,
        airborne: s.airborne,
        seen: s.hint !== 'no_body',
      });
      if (choice.answered) answers++;
    }
    expect(chooser.lane).toBe(1);
    expect(answers).toBe(1);
  });

  it('RoiTracker stays tight on slow frames when fed arrival clock (not capture clock)', () => {
    const tracker = new RoiTracker({ expandAfterMs: 250, fullAfterMs: 900 });
    tracker.setActive(true);
    const p = makeFrontBody({}, 1000);
    // Capture was at 1000, arrived at 1350 (350 ms inference delay).
    const roi = tracker.update(p, 1350);
    expect(isFullRoi(roi)).toBe(false);
    // Querying on arrival clock right after completion keeps the tight ROI instead of widening!
    expect(tracker.getRoi(1360)).toEqual(roi);
    expect(computePlayerRoi(p)).not.toBeNull();
  });
});
