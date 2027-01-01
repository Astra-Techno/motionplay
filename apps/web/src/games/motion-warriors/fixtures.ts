/**
 * Synthetic gesture replay fixtures (task plan 1.5).
 *
 * IMPORTANT: every sequence here is hand-built synthetic data in
 * logical 1280x720 space, NOT a recording of a real player. They prove
 * the engine's logic (distinct acceptance, hysteresis, cooldowns,
 * conflict resolution) and nothing about real-device recognition;
 * consented recordings and device tuning are phase 2 work.
 *
 * Reference body: nose (640,180), shoulders (560,260)/(720,260),
 * hips (580,460)/(700,460) — shoulder width 160px, torso 200px.
 * The player's left is screen left. y grows downward.
 */
import type { GestureKind } from './types';
import type {
  GestureEngineOptions,
  GestureFrame,
  GestureJoint,
  GestureJoints,
} from './gestures';

export type FrameOverrides = Partial<
  Omit<GestureFrame, 'joints' | 'arms'>
> & {
  readonly joints?: {
    readonly [K in keyof GestureJoints]?: Partial<GestureJoint> | null;
  };
  readonly arms?: Partial<GestureFrame['arms']>;
};

const joint = (x: number, y: number): GestureJoint => ({ x, y, visible: true });

const BASE_JOINTS: GestureJoints = {
  leftWrist: joint(520, 430),
  rightWrist: joint(760, 430),
  leftShoulder: joint(560, 260),
  rightShoulder: joint(720, 260),
  leftHip: joint(580, 460),
  rightHip: joint(700, 460),
  nose: joint(640, 180),
};

/** Build one synthetic frame; defaults are a tracked idle pose at t=0. */
export const makeFrame = (overrides: FrameOverrides = {}): GestureFrame => {
  const joints = { ...BASE_JOINTS };
  if (overrides.joints) {
    for (const key of Object.keys(overrides.joints) as (keyof GestureJoints)[]) {
      const value = overrides.joints[key];
      if (value === null) {
        joints[key] = null;
      } else if (value !== undefined) {
        joints[key] = { ...(BASE_JOINTS[key] as GestureJoint), ...value };
      }
    }
  }
  return {
    timestampMs: overrides.timestampMs ?? 0,
    joints,
    arms: {
      left: overrides.arms?.left ?? 0.45,
      right: overrides.arms?.right ?? 0.45,
    },
    lean: overrides.lean ?? 0,
    sideways: overrides.sideways ?? 0,
    drop: overrides.drop ?? 0,
    dodging: overrides.dodging ?? null,
    ducking: overrides.ducking ?? false,
    bothRaised: overrides.bothRaised ?? false,
    confidence: overrides.confidence ?? 0.95,
    tracked: overrides.tracked ?? true,
  };
};

/** Pose overrides reused across fixtures and tests. */
export const FIXTURE_POSES = {
  idle: {
    joints: { leftWrist: joint(520, 430), rightWrist: joint(760, 430) },
    arms: { left: 0.45, right: 0.45 },
  },
  guard: {
    joints: { leftWrist: joint(580, 285), rightWrist: joint(700, 285) },
    arms: { left: 0.35, right: 0.35 },
  },
  charge: {
    joints: { leftWrist: joint(580, 90), rightWrist: joint(700, 90) },
    arms: { left: 0.85, right: 0.85 },
    bothRaised: true,
  },
  punchLeftMid: {
    joints: { leftWrist: joint(605, 280), rightWrist: joint(700, 285) },
    arms: { left: 0.62, right: 0.35 },
  },
  punchLeft: {
    joints: { leftWrist: joint(640, 275), rightWrist: joint(700, 285) },
    arms: { left: 0.88, right: 0.35 },
  },
  punchRightMid: {
    joints: { leftWrist: joint(580, 285), rightWrist: joint(675, 280) },
    arms: { left: 0.35, right: 0.62 },
  },
  punchRight: {
    joints: { leftWrist: joint(580, 285), rightWrist: joint(640, 275) },
    arms: { left: 0.35, right: 0.88 },
  },
  powerMid: {
    joints: { leftWrist: joint(595, 345), rightWrist: joint(685, 345) },
    arms: { left: 0.78, right: 0.78 },
  },
  powerEnd: {
    joints: { leftWrist: joint(610, 390), rightWrist: joint(670, 390) },
    arms: { left: 0.9, right: 0.9 },
  },
  duck: {
    joints: {
      nose: joint(640, 230),
      leftShoulder: joint(560, 310),
      rightShoulder: joint(720, 310),
      leftWrist: joint(520, 480),
      rightWrist: joint(760, 480),
    },
    arms: { left: 0.45, right: 0.45 },
    drop: 0.5,
    ducking: true,
  },
  dodgeLeft: { lean: -0.45, sideways: -0.4, dodging: 'left' as const },
  dodgeRight: { lean: 0.45, sideways: 0.4, dodging: 'right' as const },
} as const satisfies Record<string, FrameOverrides>;

const merge = (a: FrameOverrides, b: FrameOverrides): FrameOverrides => ({
  ...a,
  ...b,
  joints: { ...a.joints, ...b.joints },
  arms: { ...a.arms, ...b.arms },
});

type Step = readonly [timestampMs: number, pose: FrameOverrides];

export interface GestureFixture {
  readonly name: string;
  readonly frames: readonly GestureFrame[];
  /** Exact event kinds expected, in order. */
  readonly expect: readonly GestureKind[];
  readonly options?: GestureEngineOptions;
}

const fixture = (
  name: string,
  steps: readonly Step[],
  expect: readonly GestureKind[],
  options?: GestureEngineOptions,
): GestureFixture => ({
  name,
  frames: steps.map(([timestampMs, pose]) =>
    makeFrame({ ...pose, timestampMs }),
  ),
  expect,
  ...(options ? { options } : {}),
});

const P = FIXTURE_POSES;

// --- Core gestures -------------------------------------------------------

export const idleFixture = fixture(
  'idle held',
  [
    [0, P.idle],
    [200, P.idle],
    [400, P.idle],
    [600, P.idle],
  ],
  [],
);

export const punchLeftFixture = fixture(
  'punch-left from brief guard',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, P.punchLeft],
    [200, P.punchLeft],
    [300, P.guard],
  ],
  ['punch-left'],
);

export const punchRightFixture = fixture(
  'punch-right from brief guard',
  [
    [0, P.guard],
    [50, P.punchRightMid],
    [100, P.punchRight],
    [200, P.punchRight],
    [300, P.guard],
  ],
  ['punch-right'],
);

/** Straight at the camera: little 2D travel, arm snaps straight. */
export const forwardPunchFixture = fixture(
  'forward punch (extension snap)',
  [
    [0, P.guard],
    [
      50,
      {
        joints: { leftWrist: joint(590, 282), rightWrist: joint(700, 285) },
        arms: { left: 0.55, right: 0.35 },
      },
    ],
    [
      100,
      {
        joints: { leftWrist: joint(600, 285), rightWrist: joint(700, 285) },
        arms: { left: 0.85, right: 0.35 },
      },
    ],
    [200, P.guard],
  ],
  ['punch-left'],
);

export const punchComboFixture = fixture(
  'punch-left then punch-right combo',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, P.punchLeft],
    [200, P.idle],
    [350, P.guard],
    [400, P.punchRightMid],
    [450, P.punchRight],
    [600, P.idle],
  ],
  ['punch-left', 'punch-right'],
);

export const heldGuardFixture = fixture(
  'held guard',
  [
    [0, P.guard],
    [100, P.guard],
    [300, P.guard],
    [500, P.guard],
    [800, P.guard],
  ],
  ['guard'],
);

export const guardRaiseFixture = fixture(
  'fast guard raise is not a punch',
  [
    [0, P.idle],
    [
      50,
      {
        joints: { leftWrist: joint(550, 360), rightWrist: joint(730, 360) },
        arms: { left: 0.4, right: 0.4 },
      },
    ],
    [100, P.guard],
    [150, P.guard],
    [250, P.guard],
    [400, P.guard],
  ],
  ['guard'],
);

export const guardReleaseReguardFixture = fixture(
  'guard, release, guard again',
  [
    [0, P.guard],
    [100, P.guard],
    [200, P.guard],
    [400, P.idle],
    [600, P.guard],
    [700, P.guard],
    [800, P.guard],
  ],
  ['guard', 'guard'],
);

export const dodgeLeftFixture = fixture(
  'dodge-left',
  [
    [0, P.idle],
    [100, merge(P.idle, P.dodgeLeft)],
    [300, merge(P.idle, P.dodgeLeft)],
    [500, P.idle],
  ],
  ['dodge-left'],
);

export const dodgeRightFixture = fixture(
  'dodge-right',
  [
    [0, P.idle],
    [100, merge(P.idle, P.dodgeRight)],
    [300, merge(P.idle, P.dodgeRight)],
    [500, P.idle],
  ],
  ['dodge-right'],
);

/** Lean alone, no kit dodging flag. */
export const dodgeByLeanFixture = fixture(
  'dodge-right by lean only',
  [
    [0, P.idle],
    [100, merge(P.idle, { lean: 0.2, sideways: 0.15 })],
    [200, merge(P.idle, { lean: 0.42, sideways: 0.3 })],
    [400, merge(P.idle, { lean: 0.42, sideways: 0.3 })],
    [600, P.idle],
  ],
  ['dodge-right'],
);

export const heldDodgeFixture = fixture(
  'held dodge does not repeat',
  [
    [0, P.idle],
    [100, merge(P.idle, P.dodgeRight)],
    [300, merge(P.idle, P.dodgeRight)],
    [500, merge(P.idle, P.dodgeRight)],
    [900, merge(P.idle, P.dodgeRight)],
  ],
  ['dodge-right'],
);

export const duckFixture = fixture(
  'duck',
  [
    [0, P.idle],
    [100, P.duck],
    [300, P.duck],
    [500, P.idle],
  ],
  ['duck'],
);

export const heldDuckFixture = fixture(
  'held duck does not repeat',
  [
    [0, P.idle],
    [100, P.duck],
    [300, P.duck],
    [500, P.duck],
    [900, P.duck],
  ],
  ['duck'],
);

export const heldPunchFixture = fixture(
  'held punch does not repeat',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, P.punchLeft],
    [300, P.punchLeft],
    [600, P.punchLeft],
    [900, P.punchLeft],
    [1000, P.guard],
  ],
  ['punch-left'],
);

export const chargeFixture = fixture(
  'charge held above head',
  [
    [0, P.guard],
    [
      50,
      {
        joints: { leftWrist: joint(580, 180), rightWrist: joint(700, 180) },
        arms: { left: 0.6, right: 0.6 },
      },
    ],
    [100, P.charge],
    [300, P.charge],
    [500, P.charge],
    [700, P.charge],
  ],
  ['charge'],
);

export const heldChargeFixture = fixture(
  'held charge does not repeat',
  [
    [0, P.charge],
    [200, P.charge],
    [400, P.charge],
    [600, P.charge],
    [900, P.charge],
  ],
  ['charge'],
);

export const chargeInterruptedFixture = fixture(
  'charge interrupted, then held',
  [
    [0, P.charge],
    [300, P.charge],
    [400, P.guard],
    [500, P.charge],
    [800, P.charge],
    [1000, P.charge],
  ],
  ['charge'],
);

export const powerFromGuardFixture = fixture(
  'power push from guard (beats punch)',
  [
    [0, P.guard],
    [50, P.powerMid],
    [100, P.powerEnd],
    [300, P.powerEnd],
    [450, P.idle],
  ],
  ['power'],
);

export const chargeThenPowerFixture = fixture(
  'charge then power push',
  [
    [0, P.charge],
    [200, P.charge],
    [400, P.charge],
    [500, P.charge],
    [
      550,
      {
        joints: { leftWrist: joint(590, 190), rightWrist: joint(690, 190) },
        arms: { left: 0.88, right: 0.88 },
      },
    ],
    [650, P.powerEnd],
    [800, P.idle],
  ],
  ['charge', 'power'],
);

// --- Near misses ---------------------------------------------------------

export const halfPunchFixture = fixture(
  'half punch (near miss)',
  [
    [0, P.idle],
    [
      50,
      {
        joints: { leftWrist: joint(600, 282), rightWrist: joint(760, 430) },
        arms: { left: 0.5, right: 0.45 },
      },
    ],
    [
      100,
      {
        joints: { leftWrist: joint(615, 280), rightWrist: joint(760, 430) },
        arms: { left: 0.55, right: 0.45 },
      },
    ],
    [
      200,
      {
        joints: { leftWrist: joint(615, 280), rightWrist: joint(760, 430) },
        arms: { left: 0.55, right: 0.45 },
      },
    ],
    [300, P.idle],
  ],
  [],
);

export const slowPunchFixture = fixture(
  'slow punch (near miss)',
  [
    [
      0,
      {
        joints: { leftWrist: joint(580, 285), rightWrist: joint(760, 430) },
        arms: { left: 0.35, right: 0.45 },
      },
    ],
    [
      100,
      {
        joints: { leftWrist: joint(600, 283), rightWrist: joint(760, 430) },
        arms: { left: 0.55, right: 0.45 },
      },
    ],
    [
      200,
      {
        joints: { leftWrist: joint(620, 280), rightWrist: joint(760, 430) },
        arms: { left: 0.72, right: 0.45 },
      },
    ],
    [
      300,
      {
        joints: { leftWrist: joint(640, 275), rightWrist: joint(760, 430) },
        arms: { left: 0.88, right: 0.45 },
      },
    ],
    [
      500,
      {
        joints: { leftWrist: joint(640, 275), rightWrist: joint(760, 430) },
        arms: { left: 0.88, right: 0.45 },
      },
    ],
  ],
  [],
);

export const oneHandUpFixture = fixture(
  'one hand up is not charge',
  [
    [
      0,
      {
        joints: { leftWrist: joint(580, 90), rightWrist: joint(700, 285) },
        arms: { left: 0.85, right: 0.35 },
      },
    ],
    [
      300,
      {
        joints: { leftWrist: joint(580, 90), rightWrist: joint(700, 285) },
        arms: { left: 0.85, right: 0.35 },
      },
    ],
    [
      600,
      {
        joints: { leftWrist: joint(580, 90), rightWrist: joint(700, 285) },
        arms: { left: 0.85, right: 0.35 },
      },
    ],
  ],
  [],
);

export const briefRaiseFixture = fixture(
  'both hands up briefly is not charge',
  [
    [0, P.charge],
    [100, P.charge],
    [200, P.charge],
    [
      300,
      {
        joints: { leftWrist: joint(580, 180), rightWrist: joint(700, 180) },
        arms: { left: 0.6, right: 0.6 },
      },
    ],
    [400, P.idle],
  ],
  [],
);

export const slowLeanFixture = fixture(
  'slow shallow lean is not a dodge',
  [
    [0, P.idle],
    [200, merge(P.idle, { lean: 0.08, sideways: 0.06 })],
    [400, merge(P.idle, { lean: 0.15, sideways: 0.12 })],
    [600, merge(P.idle, { lean: 0.2, sideways: 0.16 })],
    [900, merge(P.idle, { lean: 0.2, sideways: 0.16 })],
    [1100, P.idle],
  ],
  [],
);

export const shallowDuckFixture = fixture(
  'shallow drop is not a duck (standing)',
  [
    [0, P.idle],
    [200, merge(P.idle, { drop: 0.12 })],
    [400, merge(P.idle, { drop: 0.2 })],
    [700, merge(P.idle, { drop: 0.2 })],
    [900, P.idle],
  ],
  [],
);

export const slowLowerToGuardFixture = fixture(
  'slow lower from charge to guard is not power',
  [
    [0, P.charge],
    [400, P.charge],
    [500, P.charge],
    [
      600,
      {
        joints: { leftWrist: joint(580, 140), rightWrist: joint(700, 140) },
        arms: { left: 0.6, right: 0.6 },
      },
    ],
    [
      700,
      {
        joints: { leftWrist: joint(580, 190), rightWrist: joint(700, 190) },
        arms: { left: 0.6, right: 0.6 },
      },
    ],
    [
      800,
      {
        joints: { leftWrist: joint(580, 240), rightWrist: joint(700, 240) },
        arms: { left: 0.5, right: 0.5 },
      },
    ],
    [900, P.guard],
    [1100, P.guard],
  ],
  ['charge', 'guard'],
);

// --- Guard / charge confusion -------------------------------------------

export const guardNotChargeFixture = fixture(
  'guard at face height is not charge',
  [
    [0, P.guard],
    [200, P.guard],
    [400, P.guard],
    [600, P.guard],
  ],
  ['guard'],
);

export const chargeNotGuardFixture = fixture(
  'charge above head is not guard',
  [
    [0, P.charge],
    [200, P.charge],
    [400, P.charge],
    [600, P.charge],
  ],
  ['charge'],
);

export const chargeRaiseCancelsPunchFixture = fixture(
  'fast two-hand raise to charge is not a punch',
  [
    [0, P.guard],
    [
      50,
      {
        joints: { leftWrist: joint(610, 150), rightWrist: joint(670, 150) },
        arms: { left: 0.8, right: 0.8 },
      },
    ],
    [100, P.charge],
    [300, P.charge],
    [600, P.charge],
  ],
  ['charge'],
);

// --- Conflict resolution -------------------------------------------------

const duckPunchPose: FrameOverrides = {
  joints: {
    nose: joint(640, 230),
    leftShoulder: joint(560, 310),
    rightShoulder: joint(720, 310),
    leftWrist: joint(640, 325),
    rightWrist: joint(700, 335),
  },
  arms: { left: 0.88, right: 0.35 },
  drop: 0.5,
  ducking: true,
};

export const duckBeatsPunchFixture = fixture(
  'duck beats simultaneous punch',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, duckPunchPose],
    [200, duckPunchPose],
    [300, P.guard],
    [350, P.guard],
  ],
  ['duck'],
);

export const dodgeBeatsPunchFixture = fixture(
  'dodge beats simultaneous punch',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, merge(P.punchLeft, { lean: 0.45, sideways: 0.4, dodging: 'right' })],
    [200, merge(P.punchLeft, { lean: 0.45, sideways: 0.4, dodging: 'right' })],
    [300, P.guard],
    [350, P.guard],
  ],
  ['dodge-right'],
);

// --- Flailing ------------------------------------------------------------

/**
 * Rapid alternating wrist drives with no return to a held guard.
 * Global 350ms punch cooldown caps acceptance; the one-hand-at-a-time
 * motion never reads as the two-hand power push.
 */
export const flailingFixture = fixture(
  'flailing is cooldown-limited, never power',
  [
    [0, P.guard],
    [120, P.punchLeft],
    [240, P.punchRight],
    [360, P.punchLeft],
    [480, P.punchRight],
    [600, P.punchLeft],
    [720, P.punchRight],
    [840, P.punchLeft],
    [960, P.punchRight],
    [1080, P.guard],
  ],
  ['punch-left', 'punch-right', 'punch-left'],
);

// --- Cooldowns -----------------------------------------------------------

export const punchCooldownFixture = fixture(
  'punch inside cooldown is dropped, later punch lands',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, P.punchLeft],
    [200, P.idle],
    [250, P.guard],
    [300, P.punchLeftMid],
    [350, P.punchLeft],
    [450, P.idle],
    [500, P.guard],
    [550, P.punchLeftMid],
    [600, P.punchLeft],
    [700, P.idle],
  ],
  ['punch-left', 'punch-left'],
);

export const dodgeCooldownFixture = fixture(
  'dodge inside cooldown is dropped, later dodge lands',
  [
    [0, P.idle],
    [100, merge(P.idle, P.dodgeRight)],
    [300, P.idle],
    [500, merge(P.idle, P.dodgeRight)],
    [700, P.idle],
    [800, merge(P.idle, P.dodgeRight)],
    [1000, P.idle],
  ],
  ['dodge-right', 'dodge-right'],
);

export const powerCooldownFixture = fixture(
  'power inside cooldown is dropped, later power lands',
  [
    [0, P.guard],
    [50, P.powerMid],
    [200, P.idle],
    [750, P.guard],
    [800, P.powerMid],
    [950, P.idle],
    [1550, P.guard],
    [1600, P.powerMid],
    [1800, P.idle],
  ],
  ['power', 'power'],
);

// --- Seated / low-impact -------------------------------------------------

const seatedDuckSteps: readonly Step[] = [
  [0, P.idle],
  [
    100,
    merge(P.idle, {
      joints: {
        nose: joint(640, 205),
        leftShoulder: joint(560, 285),
        rightShoulder: joint(720, 285),
        leftWrist: joint(520, 450),
        rightWrist: joint(760, 450),
      },
      drop: 0.22,
    }),
  ],
  [
    400,
    merge(P.idle, {
      joints: {
        nose: joint(640, 205),
        leftShoulder: joint(560, 285),
        rightShoulder: joint(720, 285),
        leftWrist: joint(520, 450),
        rightWrist: joint(760, 450),
      },
      drop: 0.22,
    }),
  ],
  [600, P.idle],
];

export const seatedDuckFixture = fixture(
  'seated small head drop is a duck',
  seatedDuckSteps,
  ['duck'],
  { seated: true },
);

export const seatedDuckStandingFixture = fixture(
  'same small drop standing is not a duck',
  seatedDuckSteps,
  [],
);

const seatedDodgeSteps: readonly Step[] = [
  [0, P.idle],
  [100, merge(P.idle, { lean: 0.24, sideways: 0.2 })],
  [400, merge(P.idle, { lean: 0.24, sideways: 0.2 })],
  [600, P.idle],
];

export const seatedDodgeFixture = fixture(
  'seated small lean is a dodge',
  seatedDodgeSteps,
  ['dodge-right'],
  { seated: true },
);

export const seatedDodgeStandingFixture = fixture(
  'same small lean standing is not a dodge',
  seatedDodgeSteps,
  [],
);

// --- Tracking loss -------------------------------------------------------

export const trackingLossFixture = fixture(
  'tracking loss mid-punch emits nothing, held pose does not retrigger',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, merge(P.punchLeft, { tracked: false, confidence: 0 })],
    [200, merge(P.punchLeft, { tracked: false, confidence: 0 })],
    [300, P.punchLeft],
    [400, P.punchLeft],
    [500, P.guard],
    [550, P.guard],
  ],
  [],
);

export const lowConfidenceFixture = fixture(
  'low confidence mid-punch emits nothing',
  [
    [0, P.guard],
    [50, P.punchLeftMid],
    [100, merge(P.punchLeft, { confidence: 0.1 })],
    [200, merge(P.punchLeft, { confidence: 0.1 })],
    [300, P.punchLeft],
    [400, P.guard],
    [450, P.guard],
  ],
  [],
);

/** Every fixture, for table-driven replay tests. */
export const GESTURE_FIXTURES: readonly GestureFixture[] = [
  idleFixture,
  punchLeftFixture,
  punchRightFixture,
  forwardPunchFixture,
  punchComboFixture,
  heldGuardFixture,
  guardRaiseFixture,
  guardReleaseReguardFixture,
  dodgeLeftFixture,
  dodgeRightFixture,
  dodgeByLeanFixture,
  heldDodgeFixture,
  duckFixture,
  heldDuckFixture,
  heldPunchFixture,
  chargeFixture,
  heldChargeFixture,
  chargeInterruptedFixture,
  powerFromGuardFixture,
  chargeThenPowerFixture,
  halfPunchFixture,
  slowPunchFixture,
  oneHandUpFixture,
  briefRaiseFixture,
  slowLeanFixture,
  shallowDuckFixture,
  slowLowerToGuardFixture,
  guardNotChargeFixture,
  chargeNotGuardFixture,
  chargeRaiseCancelsPunchFixture,
  duckBeatsPunchFixture,
  dodgeBeatsPunchFixture,
  flailingFixture,
  punchCooldownFixture,
  dodgeCooldownFixture,
  powerCooldownFixture,
  seatedDuckFixture,
  seatedDuckStandingFixture,
  seatedDodgeFixture,
  seatedDodgeStandingFixture,
  trackingLossFixture,
  lowConfidenceFixture,
];
