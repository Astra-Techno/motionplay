import { describe, expect, it } from 'vitest';
import {
  calibrate,
  createGestureEngine,
  DEFAULT_CALIBRATION,
  GESTURE_THRESHOLDS,
  type GestureEngineOptions,
  type GestureEvent,
  type GestureFrame,
} from '../../apps/web/src/games/motion-warriors/gestures';
import {
  FIXTURE_POSES,
  GESTURE_FIXTURES,
  makeFrame,
  type FrameOverrides,
  type GestureFixture,
} from '../../apps/web/src/games/motion-warriors/fixtures';
import type { GestureKind } from '../../apps/web/src/games/motion-warriors/types';

const P = FIXTURE_POSES;

const at = (
  timestampMs: number,
  pose: FrameOverrides,
  extra: FrameOverrides = {},
): GestureFrame =>
  makeFrame({
    ...pose,
    ...extra,
    joints: { ...pose.joints, ...extra.joints },
    arms: { ...pose.arms, ...extra.arms },
    timestampMs,
  });

const runFrames = (
  frames: readonly GestureFrame[],
  options?: GestureEngineOptions,
): GestureEvent[] => {
  const engine = createGestureEngine(options);
  return frames.flatMap((frame) => engine.push(frame));
};

const runFixture = (fixture: GestureFixture): GestureEvent[] =>
  runFrames(fixture.frames, fixture.options);

const kinds = (events: readonly GestureEvent[]): GestureKind[] =>
  events.map((event) => event.kind);

const fixtureByName = (name: string): GestureFixture => {
  const found = GESTURE_FIXTURES.find((f) => f.name === name);
  if (!found) throw new Error(`missing fixture: ${name}`);
  return found;
};

describe('gesture fixtures (synthetic replay)', () => {
  it.each(GESTURE_FIXTURES.map((f) => [f.name, f] as const))(
    '%s yields exactly the expected events',
    (_name, fixture) => {
      expect(kinds(runFixture(fixture))).toEqual([...fixture.expect]);
    },
  );

  it('is deterministic: same frames, same events', () => {
    const fixture = fixtureByName('charge then power push');
    expect(runFixture(fixture)).toEqual(runFixture(fixture));
  });

  it('events carry the accepting frame time and confidence', () => {
    const events = runFixture(fixtureByName('punch-left from brief guard'));
    expect(events).toEqual([
      { kind: 'punch-left', atMs: 100, confidence: 0.95 },
    ]);
  });
});

describe('held poses do not repeat', () => {
  it.each([
    ['held guard', 'guard'],
    ['held charge does not repeat', 'charge'],
    ['held duck does not repeat', 'duck'],
    ['held dodge does not repeat', 'dodge-right'],
    ['held punch does not repeat', 'punch-left'],
  ] as const)('%s fires once', (name, kind) => {
    expect(kinds(runFixture(fixtureByName(name)))).toEqual([kind]);
  });

  it('guard state is immediate, guard event needs the hold confirmation', () => {
    const engine = createGestureEngine();
    expect(engine.push(at(0, P.guard))).toEqual([]);
    expect(engine.isGuarding()).toBe(true);
    expect(engine.isCharging()).toBe(false);
    expect(engine.push(at(50, P.guard))).toEqual([]);
    expect(kinds(engine.push(at(100, P.guard)))).toEqual(['guard']);
    expect(engine.push(at(300, P.guard))).toEqual([]);
    expect(engine.isGuarding()).toBe(true);
    engine.push(at(400, P.idle));
    expect(engine.isGuarding()).toBe(false);
  });

  it('charge state is immediate, charge event needs 400ms held', () => {
    const engine = createGestureEngine();
    expect(engine.push(at(0, P.charge))).toEqual([]);
    expect(engine.isCharging()).toBe(true);
    expect(engine.isGuarding()).toBe(false);
    expect(engine.push(at(200, P.charge))).toEqual([]);
    expect(engine.push(at(399, P.charge))).toEqual([]);
    expect(kinds(engine.push(at(400, P.charge)))).toEqual(['charge']);
    expect(engine.push(at(800, P.charge))).toEqual([]);
    engine.push(at(900, P.idle));
    expect(engine.isCharging()).toBe(false);
  });

  it('interrupting charge restarts the hold timer', () => {
    const engine = createGestureEngine();
    const seen: GestureKind[] = [];
    for (const frame of [
      at(0, P.charge),
      at(300, P.charge),
      at(400, P.guard),
      at(500, P.charge),
      at(800, P.charge),
    ]) {
      seen.push(...kinds(engine.push(frame)));
    }
    expect(seen).toEqual([]);
    expect(kinds(engine.push(at(900, P.charge)))).toEqual(['charge']);
  });
});

describe('cooldowns', () => {
  it('punch cooldown is global across arms', () => {
    const events = runFrames([
      at(0, P.guard),
      at(50, P.punchLeftMid),
      at(100, P.punchLeft),
      at(150, P.idle),
      at(200, P.guard),
      at(250, P.punchRightMid),
      at(300, P.punchRight), // 200ms after the left punch: dropped
      at(400, P.idle),
    ]);
    expect(kinds(events)).toEqual(['punch-left']);
  });

  it('duck cooldown drops a repeat inside 600ms, allows it after', () => {
    const events = runFrames([
      at(0, P.idle),
      at(100, P.duck),
      at(300, P.idle),
      at(500, P.duck),
      at(700, P.idle),
      at(800, P.duck),
      at(1000, P.idle),
    ]);
    expect(kinds(events)).toEqual(['duck', 'duck']);
    expect(events.map((e) => e.atMs)).toEqual([100, 800]);
  });

  it('fixture cooldowns: punch 350ms, dodge 600ms, power 1500ms', () => {
    expect(GESTURE_THRESHOLDS.punchCooldownMs).toBe(350);
    expect(GESTURE_THRESHOLDS.dodgeCooldownMs).toBe(600);
    expect(GESTURE_THRESHOLDS.duckCooldownMs).toBe(600);
    expect(GESTURE_THRESHOLDS.powerCooldownMs).toBe(1500);
    for (const name of [
      'punch inside cooldown is dropped, later punch lands',
      'dodge inside cooldown is dropped, later dodge lands',
      'power inside cooldown is dropped, later power lands',
    ]) {
      const fixture = fixtureByName(name);
      expect(kinds(runFixture(fixture))).toEqual([...fixture.expect]);
    }
  });
});

describe('conflict resolution', () => {
  it('defence beats a simultaneous punch and the punch is not queued', () => {
    for (const name of [
      'duck beats simultaneous punch',
      'dodge beats simultaneous punch',
    ]) {
      const events = runFixture(fixtureByName(name));
      expect(events).toHaveLength(1);
      expect(events[0]!.kind).not.toContain('punch');
    }
  });

  it('power beats punch: a two-hand push is one power, no punches', () => {
    expect(
      kinds(runFixture(fixtureByName('power push from guard (beats punch)'))),
    ).toEqual(['power']);
  });

  it('charge cancels punch and guard/charge silhouettes stay distinct', () => {
    expect(
      kinds(
        runFixture(fixtureByName('fast two-hand raise to charge is not a punch')),
      ),
    ).toEqual(['charge']);
    expect(kinds(runFixture(fixtureByName('guard at face height is not charge')))).toEqual([
      'guard',
    ]);
    expect(kinds(runFixture(fixtureByName('charge above head is not guard')))).toEqual([
      'charge',
    ]);
    expect(kinds(runFixture(fixtureByName('one hand up is not charge')))).toEqual([]);
  });

  it('two simultaneous punches resolve to a single punch', () => {
    const events = runFrames([
      at(0, {
        joints: {
          leftWrist: { x: 580, y: 275, visible: true },
          rightWrist: { x: 700, y: 275, visible: true },
        },
        arms: { left: 0.8, right: 0.8 },
      }),
      at(50, {
        joints: {
          leftWrist: { x: 645, y: 275, visible: true },
          rightWrist: { x: 635, y: 275, visible: true },
        },
        arms: { left: 0.88, right: 0.88 },
      }),
    ]);
    expect(kinds(events)).toEqual(['punch-left']);
  });

  it('flailing is cooldown-limited and never produces power', () => {
    const events = runFixture(fixtureByName('flailing is cooldown-limited, never power'));
    expect(kinds(events)).toEqual(['punch-left', 'punch-right', 'punch-left']);
    expect(events.some((e) => e.kind === 'power')).toBe(false);
    // At most one punch per 350ms cooldown window over the ~1s flail.
    for (let i = 1; i < events.length; i += 1) {
      expect(events[i]!.atMs - events[i - 1]!.atMs).toBeGreaterThanOrEqual(350);
    }
  });
});

describe('seated / low-impact thresholds', () => {
  it('small drop and lean count seated, not standing', () => {
    expect(kinds(runFixture(fixtureByName('seated small head drop is a duck')))).toEqual([
      'duck',
    ]);
    expect(
      kinds(runFixture(fixtureByName('same small drop standing is not a duck'))),
    ).toEqual([]);
    expect(kinds(runFixture(fixtureByName('seated small lean is a dodge')))).toEqual([
      'dodge-right',
    ]);
    expect(
      kinds(runFixture(fixtureByName('same small lean standing is not a dodge'))),
    ).toEqual([]);
  });

  it('adjustable reach: a shorter punch counts with reachScale raised', () => {
    const frames = [
      at(0, {
        joints: {
          leftWrist: { x: 580, y: 285, visible: true },
          rightWrist: { x: 760, y: 430, visible: true },
        },
        arms: { left: 0.35, right: 0.45 },
      }),
      at(50, {
        joints: {
          leftWrist: { x: 600, y: 282, visible: true },
          rightWrist: { x: 760, y: 430, visible: true },
        },
        arms: { left: 0.5, right: 0.45 },
      }),
      at(100, {
        joints: {
          leftWrist: { x: 635, y: 278, visible: true },
          rightWrist: { x: 760, y: 430, visible: true },
        },
        arms: { left: 0.65, right: 0.45 },
      }),
    ];
    expect(kinds(runFrames(frames))).toEqual([]);
    expect(kinds(runFrames(frames, { reachScale: 1.6 }))).toEqual(['punch-left']);
  });
});

describe('tracking loss safety', () => {
  it('emits nothing while lost, clears held states, recovers cleanly', () => {
    const engine = createGestureEngine();
    expect(engine.isTracked()).toBe(false);
    engine.push(at(0, P.guard));
    expect(engine.isTracked()).toBe(true);
    expect(engine.isGuarding()).toBe(true);
    engine.push(at(50, P.punchLeftMid));
    expect(
      engine.push(at(100, P.punchLeft, { tracked: false, confidence: 0 })),
    ).toEqual([]);
    expect(engine.isTracked()).toBe(false);
    expect(engine.isGuarding()).toBe(false);
    expect(engine.isCharging()).toBe(false);
    // Reacquired still extended: baseline frame, no retrigger.
    expect(engine.push(at(200, P.punchLeft))).toEqual([]);
    expect(engine.isTracked()).toBe(true);
    expect(engine.push(at(300, P.punchLeft))).toEqual([]);
    // Back through neutral, a fresh punch works again.
    engine.push(at(400, P.idle));
    engine.push(at(500, P.guard));
    engine.push(at(550, P.punchLeftMid));
    expect(kinds(engine.push(at(600, P.punchLeft)))).toEqual(['punch-left']);
  });

  it('low confidence counts as tracking loss', () => {
    const engine = createGestureEngine();
    engine.push(at(0, P.guard));
    engine.push(at(50, P.punchLeftMid));
    expect(engine.push(at(100, P.punchLeft, { confidence: 0.1 }))).toEqual([]);
    expect(engine.isTracked()).toBe(false);
    expect(
      kinds(runFixture(fixtureByName('low confidence mid-punch emits nothing'))),
    ).toEqual([]);
  });

  it('null joints are safe; body-unit defence still reads', () => {
    const noJoints: FrameOverrides = {
      joints: {
        leftWrist: null,
        rightWrist: null,
        leftShoulder: null,
        rightShoulder: null,
        leftHip: null,
        rightHip: null,
        nose: null,
      },
      arms: { left: null, right: null },
    };
    const engine = createGestureEngine();
    expect(engine.push(at(0, noJoints))).toEqual([]);
    expect(engine.isTracked()).toBe(true);
    expect(engine.isGuarding()).toBe(false);
    expect(kinds(engine.push(at(100, noJoints, { drop: 0.5 })))).toEqual(['duck']);
  });

  it('out-of-order frames are ignored', () => {
    const engine = createGestureEngine();
    engine.push(at(100, P.guard));
    expect(engine.push(at(50, P.charge))).toEqual([]);
    expect(engine.isCharging()).toBe(false);
    expect(kinds(engine.push(at(200, P.guard)))).toEqual(['guard']);
  });

  it('reset clears state and cooldowns', () => {
    const engine = createGestureEngine();
    engine.push(at(0, P.guard));
    expect(kinds(engine.push(at(100, P.guard)))).toEqual(['guard']);
    engine.reset();
    expect(engine.isGuarding()).toBe(false);
    expect(engine.isTracked()).toBe(false);
    engine.push(at(200, P.guard));
    expect(kinds(engine.push(at(300, P.guard)))).toEqual(['guard']);
  });
});

describe('calibration', () => {
  it('defaults when there is nothing to measure', () => {
    expect(calibrate([])).toEqual(DEFAULT_CALIBRATION);
    expect(
      calibrate([at(0, P.guard, { tracked: false, confidence: 0 })]),
    ).toEqual(DEFAULT_CALIBRATION);
    expect(createGestureEngine().calibration).toEqual(DEFAULT_CALIBRATION);
  });

  it('measures shoulder width, torso and guard wrist height', () => {
    const calibration = calibrate([
      at(0, P.guard),
      at(100, P.guard),
      at(200, P.guard),
    ]);
    expect(calibration.shoulderWidth).toBeCloseTo(160);
    expect(calibration.torsoLength).toBeCloseTo(200);
    expect(calibration.guardWristY).toBeCloseTo(285);
    expect(calibration.reachScale).toBe(1);
    expect(calibration.seated).toBe(false);
  });

  it('arms-at-sides calibration derives guard height from shoulders', () => {
    const calibration = calibrate([at(0, P.idle), at(100, P.idle)]);
    expect(calibration.guardWristY).toBeCloseTo(280);
  });

  it('medians ignore a single noisy frame', () => {
    const noisy = at(100, P.guard, {
      joints: {
        leftShoulder: { x: 400, y: 260, visible: true },
        rightShoulder: { x: 880, y: 260, visible: true },
      },
    });
    const calibration = calibrate([at(0, P.guard), noisy, at(200, P.guard)]);
    expect(calibration.shoulderWidth).toBeCloseTo(160);
  });

  it('seated and reach options are carried and clamped', () => {
    const calibration = calibrate([at(0, P.guard)], {
      seated: true,
      reachScale: 10,
    });
    expect(calibration.seated).toBe(true);
    expect(calibration.reachScale).toBe(2);
    const engine = createGestureEngine({ calibration, reachScale: 0.1 });
    expect(engine.calibration.seated).toBe(true);
    expect(engine.calibration.reachScale).toBe(0.6);
    expect(createGestureEngine({ seated: true }).calibration.seated).toBe(true);
  });
});
