import { describe, expect, it } from 'vitest';
import {
  BODY,
  BodyMotion,
  type BodyConfig,
  mapPoseResult,
  type BodyDetection,
  type BodyEvent,
  type BodyLandmark,
  type BodyState,
} from '../src';

interface Pose {
  /** Player's own right, in torso lengths. */
  step?: number;
  lean?: number;
  up?: number;
  squat?: number;
  /** Arm extension 0.5 (guard) .. 1 (straight), and where it points. */
  left?: number;
  right?: number;
  /** How far each foot is lifted, in torso lengths. */
  footLeft?: number;
  footRight?: number;
  aim?: 'forward' | 'up' | 'side' | 'down';
  hideHips?: boolean;
}
interface Player {
  torso: number; // share of the frame height
  aspect: number;
  noise: number;
  /** Shoulder to elbow, the same again to the wrist; and the nose over the shoulders (torsos). */
  arm?: number;
  head?: number;
}
const CHILD: Player = { torso: 0.16, aspect: 16 / 9, noise: 0 };

let seed = 1;
const rnd = (): number => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647 - 0.5;
};

/** A front-facing skeleton as an unmirrored camera sees it: player's right is image left. */
function body(pose: Pose, p: Player, t: number): BodyDetection {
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
  const set = (i: number, x: number, y: number, z = 0, visibility = 1): void => {
    const n = () => rnd() * p.noise;
    pts[i] = {
      x: 0.5 - ((x + n()) * p.torso) / p.aspect,
      y: 0.5 + (y - (pose.up ?? 0) + squat + n()) * p.torso,
      z,
      visibility,
    };
    world[i] = { x: -x * 0.45 + n() * 0.45, y: y * 0.45 + n() * 0.45, z: z * 0.45, visibility };
  };
  const hipVis = pose.hideHips ? 0.1 : 1;
  const segment = p.arm ?? 0.6;
  set(BODY.nose, top, -1 - (p.head ?? 0.5));
  for (const [side, s] of [
    ['left', -1],
    ['right', 1],
  ] as const) {
    const ext = pose[side] ?? 0.5;
    const sx = top + s * 0.35;
    set(BODY[`${side}Shoulder`], sx, -1);
    // Two segments (0.6 long) bent so that the shoulder-wrist distance is both of them * ext.
    const reach = 2 * segment * ext;
    const bend = Math.sqrt(Math.max(0, segment ** 2 - (reach / 2) ** 2));
    const aim = pose.aim ?? 'forward';
    const at = (r: number, b: number): [number, number, number] =>
      aim === 'forward'
        ? [sx, -1 + b, -r]
        : aim === 'up'
          ? [sx + s * b, -1 - r, 0]
          : aim === 'side'
            ? [sx + s * r, -1 + b, 0]
            : [sx + s * b, -1 + r, 0];
    set(BODY[`${side}Elbow`], ...at(reach / 2, bend));
    set(BODY[`${side}Wrist`], ...at(reach, 0));
    set(BODY[`${side}Hip`], step + s * 0.25, 0, 0, hipVis);
    set(BODY[`${side}Knee`], step + s * 0.25, 0.9 - squat * 0.5);
    const lift = (side === 'left' ? pose.footLeft : pose.footRight) ?? 0;
    set(BODY[`${side}Ankle`], step + s * 0.25, 1.8 - squat - lift);
  }
  return {
    timestampMs: t,
    landmarks: pts,
    worldLandmarks: world,
    sourceWidth: 640 * p.aspect,
    sourceHeight: 640,
  };
}

class Session {
  readonly events: BodyEvent[] = [];
  t = 1000;
  constructor(
    readonly player: Player = CHILD,
    readonly hz = 30,
    readonly motion = new BodyMotion(),
  ) {}
  frame(pose: Pose | null): BodyState {
    this.t += 1000 / this.hz;
    const f = this.motion.update(pose && body(pose, this.player, this.t), this.t);
    this.events.push(...f.events);
    return f.state;
  }
  /** Moves from one pose to another over `ms`. */
  play(ms: number, at: (k: number) => Pose | null): BodyState {
    const n = Math.max(1, Math.round((ms * this.hz) / 1000));
    let s = this.motion.getState();
    for (let i = 1; i <= n; i++) s = this.frame(at(i / n));
    return s;
  }
  ready(): this {
    this.play(1200, () => ({}));
    expect(this.motion.getState().hint).toBe('ok');
    return this;
  }
  names(): string[] {
    return this.events.map((e) =>
      e.type === 'dodge'
        ? `dodge ${e.side}`
        : e.type === 'punch'
          ? `${e.hand} ${e.direction}`
          : e.type === 'kick'
            ? `${e.leg} kick`
            : e.type,
    );
  }
}
const hump = (k: number): number => Math.sin(k * Math.PI);

describe('BodyMotion', () => {
  it('calibrates with brief periodic webcam dropouts and mild sway', () => {
    const s = new Session(CHILD, 15);
    for (let i = 0; i < 24; i++) {
      s.frame(i % 6 === 4 ? null : { step: i % 2 ? 0.075 : -0.075 });
    }
    expect(s.motion.getState().hint).toBe('ok');
    expect(s.events).toEqual([]);
  });

  it('requires fresh measurements after a gap without frames', () => {
    const s = new Session();
    s.play(700, () => ({}));
    s.t += 1100;
    expect(s.frame({}).readyProgress).toBe(0);
    expect(s.motion.getState().hint).toBe('stand_still');
  });

  it('asks the player to stand still, then is ready', () => {
    const s = new Session();
    expect(s.play(500, () => ({})).hint).toBe('stand_still');
    expect(s.play(800, () => ({})).hint).toBe('ok');
    expect(s.events).toEqual([]);
  });

  it('does not measure while the player walks about', () => {
    const s = new Session();
    expect(s.play(3000, (k) => ({ step: 4 * k })).hint).toBe('stand_still');
  });

  for (const [name, player] of Object.entries({
    'small child far away': { torso: 0.1, aspect: 16 / 9, noise: 0.03 },
    'adult close by': { torso: 0.35, aspect: 16 / 9, noise: 0.03 },
    'upright phone': { torso: 0.16, aspect: 9 / 16, noise: 0.03 },
  })) {
    for (const hz of [15, 30]) {
      it(`finds every move once: ${name}, ${hz} results/s`, () => {
        const s = new Session(player, hz).ready();
        const rest = () => s.play(500, () => ({}));
        s.play(600, (k) => ({ step: 0.8 * hump(k) }));
        rest();
        s.play(600, (k) => ({ lean: -0.7 * hump(k) }));
        rest();
        s.play(500, (k) => ({ up: 0.5 * hump(k) }));
        rest();
        s.play(900, (k) => ({ squat: 0.8 * hump(k) }));
        rest();
        s.play(400, (k) => ({ left: 0.5 + 0.48 * hump(k), aim: 'forward' }));
        rest();
        s.play(400, (k) => ({ right: 0.5 + 0.48 * hump(k), aim: 'up' }));
        rest();
        expect(s.names()).toEqual([
          'dodge right',
          'dodge left',
          'jump',
          'duck',
          'left forward',
          'right up',
        ]);
        expect(s.events.map((e) => e.sequence)).toEqual([1, 2, 3, 4, 5, 6]);
      });
    }
  }

  it('ignores standing with noisy landmarks for a minute', () => {
    const s = new Session({ ...CHILD, noise: 0.08 }).ready();
    s.play(60_000, () => ({}));
    expect(s.events).toEqual([]);
  });

  it('ignores a slow tiptoe, a slow arm stretch and arms dropping to the sides', () => {
    const s = new Session().ready();
    s.play(2000, (k) => ({ up: 0.25 * k }));
    s.play(1000, (k) => ({ up: 0.25 * (1 - k) }));
    s.play(2500, (k) => ({ left: 0.5 + 0.48 * k }));
    s.play(500, () => ({}));
    s.play(200, (k) => ({ left: 0.5 + 0.48 * k, right: 0.5 + 0.48 * k, aim: 'down' }));
    expect(s.names()).toEqual([]);
  });

  it('sees a hand held above the head, but not a guard, arms out or a forward punch', () => {
    const s = new Session({ ...CHILD, noise: 0.03 }).ready();
    expect(s.play(300, () => ({})).raised).toBeNull();
    expect(s.play(300, () => ({ left: 1, right: 1, aim: 'side' })).raised).toBeNull();
    expect(s.play(300, () => ({ right: 1 })).raised).toBeNull();
    expect(s.play(300, () => ({ right: 1, aim: 'up' })).raised).toBe('right');
    expect(s.play(300, () => ({ left: 1, aim: 'up' })).raised).toBe('left');
    expect(s.play(300, () => ({ left: 1, aim: 'up' })).bothRaised).toBe(false);
    expect(s.play(300, () => ({ left: 1, right: 1, aim: 'up' })).bothRaised).toBe(true);
    expect(s.play(300, () => ({ right: 1, aim: 'up' }))).toMatchObject({
      raised: 'right',
      bothRaised: false,
    });
    expect(s.play(600, () => null).raised).toBeNull();
  });

  it('sees a hand go up while the pose is still measured, and measures on', () => {
    const s = new Session();
    expect(s.play(200, () => ({}))).toMatchObject({ hint: 'stand_still', raising: null });
    const up = s.play(300, () => ({ right: 1, aim: 'up' }));
    expect(up).toMatchObject({ hint: 'stand_still', raised: null, raising: 'right' });
    expect(s.play(500, () => ({ right: 1, aim: 'up' }))).toMatchObject({
      hint: 'ok',
      raised: 'right',
    });
    expect(s.play(300, () => ({})).raised).toBeNull();
  });

  it('gives a small child the same room for a raised hand as a grown-up', () => {
    /** The widest angle from straight up at which a straight arm still counts, in degrees. */
    const widest = (player: Player): number => {
      const s = new Session(player).ready();
      s.play(500, () => ({}));
      let best = 0;
      for (let angle = 0; angle <= 90; angle += 1) {
        const a = (angle * Math.PI) / 180;
        s.play(200, () => ({}));
        let raised: BodyState['raised'] = null;
        for (let i = 0; i < 6; i++) {
          s.t += 33;
          const d = body({}, player, s.t);
          const from = d.landmarks[BODY.rightShoulder]!;
          const at = (r: number) => ({
            ...from,
            x: from.x - (Math.sin(a) * r * player.torso) / player.aspect,
            y: from.y - Math.cos(a) * r * player.torso,
          });
          const arm = player.arm ?? 0.6;
          const landmarks = d.landmarks.map((p, j) =>
            j === BODY.rightElbow ? at(arm) : j === BODY.rightWrist ? at(2 * arm) : p,
          );
          raised = s.motion.update({ ...d, landmarks }, s.t).state.raised;
        }
        if (raised) best = angle;
      }
      return best;
    };
    const grownUp = widest({ torso: 0.2, aspect: 16 / 9, noise: 0 });
    // Short arms and a large head (made-up proportions of a small child).
    const child = widest({ torso: 0.13, aspect: 16 / 9, noise: 0, arm: 0.525, head: 0.6 });
    expect(grownUp).toBeGreaterThanOrEqual(46);
    expect(grownUp).toBeLessThanOrEqual(49);
    expect(child).toBeGreaterThanOrEqual(38); // 30 before the levels followed the player
  });

  it('still sees a raised hand that is above the top of the picture', () => {
    const s = new Session().ready();
    const d = body({ left: 1, aim: 'up' }, CHILD, s.t + 33);
    const landmarks = d.landmarks.map((p, i) =>
      i === BODY.leftWrist ? { ...p, visibility: 0.1 } : p,
    );
    expect(s.motion.update({ ...d, landmarks }, s.t + 33).state.raised).toBe('left');
  });

  it('does not take raising the fists or lifting the arms sideways for punches', () => {
    const s = new Session({ ...CHILD, noise: 0.02 }).ready();
    const move = (elbow: number, wrist: number): void => {
      for (let i = 0; i <= 12; i++) {
        s.t += 33;
        const k = i / 12;
        const d = body({}, s.player, s.t);
        const landmarks = d.landmarks.map((p, j) => {
          const by = j === BODY.rightElbow ? elbow : j === BODY.rightWrist ? wrist : 0;
          return by ? { ...p, y: p.y + (1 - k) * by * s.player.torso } : p;
        });
        s.events.push(...s.motion.update({ ...d, landmarks }, s.t).events);
      }
      s.play(300, () => ({}));
    };
    move(0.1, 0.9);
    move(0.5, 1);
    expect(s.names()).toEqual([]);
  });

  it('keeps a held dodge as one move and reports the way back', () => {
    const s = new Session().ready();
    s.play(200, (k) => ({ step: 0.8 * k }));
    expect(s.play(2000, () => ({ step: 0.8 })).dodging).toBe('right');
    expect(s.play(200, (k) => ({ step: 0.8 * (1 - k) })).dodging).toBeNull();
    expect(s.names()).toEqual(['dodge right']);
  });

  it('takes the new place as the standing spot when the player steps aside and stays', () => {
    const s = new Session({ ...CHILD, noise: 0.03 }).ready();
    s.play(200, (k) => ({ step: 0.8 * k }));
    expect(s.play(3500, () => ({ step: 0.8 })).dodging).toBeNull();
    s.play(600, (k) => ({ step: 0.8 + 0.8 * hump(k) }));
    s.play(500, () => ({ step: 0.8 }));
    s.play(600, (k) => ({ step: 0.8 - 0.8 * hump(k) }));
    expect(s.names()).toEqual(['dodge right', 'dodge right', 'dodge left']);
  });

  it('keeps the standing spot while the player only leans', () => {
    const s = new Session().ready();
    s.play(200, (k) => ({ lean: 0.7 * k }));
    expect(s.play(5000, () => ({ lean: 0.7 })).dodging).toBe('right');
    s.play(200, (k) => ({ lean: 0.7 * (1 - k) }));
    expect(s.names()).toEqual(['dodge right']);
  });

  for (const hand of ['left', 'right'] as const) {
    for (const joint of ['Elbow', 'Wrist'] as const) {
      it(`counts a ${hand} punch when the ${joint.toLowerCase()} is hidden for a moment`, () => {
        const s = new Session(CHILD, 15).ready();
        for (const [ext, visibility] of [
          [0.5, 1],
          [0.75, 0.1],
          [0.98, 1],
          [0.5, 1],
        ] as const) {
          s.t += 1000 / s.hz;
          const d = body({ [hand]: ext }, CHILD, s.t);
          const landmarks = d.landmarks.map((p, i) =>
            i === BODY[`${hand}${joint}`] ? { ...p, visibility } : p,
          );
          s.events.push(...s.motion.update({ ...d, landmarks }, s.t).events);
        }
        expect(s.names()).toEqual([`${hand} forward`]);
      });
    }
  }

  for (const hz of [15, 30]) {
    it(`counts small punches, ${hz} results/s`, () => {
      const s = new Session({ ...CHILD, noise: 0.03 }, hz).ready();
      for (const hand of ['left', 'right'] as const) {
        s.play(400, (k) => ({ [hand]: 0.5 + 0.35 * hump(k) }));
        s.play(300, () => ({}));
      }
      expect(s.names()).toEqual(['left forward', 'right forward']);
    });

    it(`counts short punches that stop halfway, also in a row, ${hz} results/s`, () => {
      const s = new Session({ ...CHILD, noise: 0.03 }, hz).ready();
      for (let i = 0; i < 4; i++) s.play(400, (k) => ({ right: 0.5 + 0.25 * hump(k) }));
      s.play(300, () => ({}));
      s.play(400, (k) => ({ left: 0.5 + 0.25 * hump(k) }));
      s.play(300, () => ({}));
      expect(s.names()).toEqual([...Array<string>(4).fill('right forward'), 'left forward']);
    });

    it(`counts short straight punches when the model hardly sees depth, ${hz} results/s`, () => {
      const s = new Session({ ...CHILD, noise: 0.02 }, hz).ready();
      const flat = (pose: Pose): void => {
        s.t += 1000 / hz;
        const d = body(pose, s.player, s.t);
        const worldLandmarks = d.worldLandmarks!.map((p) => ({ ...p, z: p.z * 0.2 }));
        s.events.push(...s.motion.update({ ...d, worldLandmarks }, s.t).events);
      };
      const n = Math.round(hz * 0.4);
      for (const hand of ['right', 'left', 'right', 'left'] as const) {
        for (let i = 1; i <= n; i++) flat({ [hand]: 0.5 + 0.35 * hump(i / n) });
        for (let i = 0; i < n; i++) flat({});
      }
      expect(s.names()).toEqual(['right forward', 'left forward', 'right forward', 'left forward']);
    });

    it(`counts a lifted knee as a kick, even with the feet out of view, ${hz} results/s`, () => {
      const s = new Session({ ...CHILD, noise: 0.03 }, hz).ready();
      for (const visibility of [1, 0.1]) {
        s.play(300, () => ({}));
        for (let k = 0; k <= 1; k += 1000 / hz / 500) {
          s.t += 1000 / hz;
          const d = body({}, s.player, s.t);
          const landmarks = d.landmarks.map((p, i) =>
            i === BODY.rightKnee
              ? { ...p, y: p.y - 0.5 * hump(k) * s.player.torso }
              : i === BODY.leftAnkle || i === BODY.rightAnkle
                ? { ...p, visibility }
                : p,
          );
          s.events.push(...s.motion.update({ ...d, landmarks }, s.t).events);
        }
      }
      expect(s.names()).toEqual(['right kick', 'right kick']);
    });

    it(`counts each kick once, ${hz} results/s`, () => {
      const s = new Session({ ...CHILD, noise: 0.03 }, hz).ready();
      s.play(500, (k) => ({ footLeft: 0.7 * hump(k) }));
      s.play(300, () => ({}));
      s.play(500, (k) => ({ footRight: 0.7 * hump(k) }));
      expect(s.names()).toEqual(['left kick', 'right kick']);
    });
  }

  it('counts kicks once for a player standing with one leg in front', () => {
    const s = new Session({ ...CHILD, noise: 0.03 });
    s.play(1200, () => ({ footRight: 0.4 }));
    for (let i = 0; i < 2; i++) {
      s.play(600, (k) => ({ footRight: 0.4, footLeft: 1.1 * hump(k) }));
      s.play(300, () => ({ footRight: 0.4 }));
    }
    expect(s.names()).toEqual(['left kick', 'left kick']);
    s.play(3500, () => ({})); // new stance
    s.events.length = 0;
    s.play(500, (k) => ({ footRight: 0.7 * hump(k) }));
    expect(s.names()).toEqual(['right kick']);
  });

  it('does not take steps, a slow leg lift or a jump for kicks', () => {
    const s = new Session({ ...CHILD, noise: 0.03 }).ready();
    for (let i = 0; i < 6; i++) {
      s.play(400, (k) => ({ [i % 2 ? 'footLeft' : 'footRight']: 0.2 * hump(k) }));
    }
    s.play(2500, (k) => ({ footLeft: 0.7 * k }));
    s.play(500, () => ({}));
    s.play(500, (k) => ({ up: 0.5 * hump(k), footLeft: 0.5 * hump(k) }));
    expect(s.names()).toEqual(['jump']);
  });

  it('reports no leg values while neither feet nor knees are in view', () => {
    const s = new Session().ready();
    expect(s.frame({}).legs).toEqual({ left: 0, right: 0 });
    const d = body({ footLeft: 0.7 }, CHILD, s.t + 33);
    const landmarks = d.landmarks.map((p, i) =>
      i === BODY.rightAnkle || i === BODY.rightKnee ? { ...p, visibility: 0.1 } : p,
    );
    const f = s.motion.update({ ...d, landmarks }, s.t + 33);
    expect(f.state.legs).toEqual({ left: null, right: null });
    expect(f.events).toEqual([]);
  });

  it('counts fast alternating punches', () => {
    const s = new Session().ready();
    for (let i = 0; i < 6; i++) {
      const hand = i % 2 ? 'left' : 'right';
      s.play(333, (k) => ({ [hand]: 0.5 + 0.48 * hump(k) }));
    }
    expect(s.events).toHaveLength(6);
  });

  it('says step back when the hips are out of view', () => {
    const s = new Session();
    expect(s.play(500, () => ({ hideHips: true })).hint).toBe('step_back');
    expect(new Session({ ...CHILD, torso: 0.5 }).play(500, () => ({})).hint).toBe('step_back');
    expect(new Session({ ...CHILD, torso: 0.05 }).play(500, () => ({})).hint).toBe('come_closer');
  });

  it('rides out a few missed frames, then ends moves and forgets the player', () => {
    const s = new Session().ready();
    s.play(200, (k) => ({ step: 0.8 * k }));
    expect(s.play(200, () => null).dodging).toBe('right');
    expect(s.play(400, () => null)).toMatchObject({ dodging: null, hint: 'no_body' });
    expect(s.frame({}).hint).toBe('ok'); // back quickly: no new measurement
    s.play(3500, () => null);
    expect(s.frame({}).hint).toBe('stand_still');
  });

  it('recalibrates after a silent camera gap even when tick already reported no body', () => {
    const s = new Session().ready();
    s.motion.tick(s.t + 500);
    s.t += 3500;
    expect(s.frame({ step: 0.8 }).hint).toBe('stand_still');
    expect(s.names()).toEqual([]);
  });

  it('ignores a minority of off-centre samples during child calibration', () => {
    const s = new Session();
    s.play(1200, (k) => ({ step: k > 0.2 && k < 0.45 ? 0.15 : 0 }));
    const state = s.frame({});
    expect(state.hint).toBe('ok');
    expect(state.sideways).toBeCloseTo(0, 4);
  });

  it('ends moves when results stop arriving', () => {
    const s = new Session().ready();
    s.play(200, (k) => ({ step: 0.8 * k }));
    expect(s.motion.tick(s.t + 100).dodging).toBe('right');
    expect(s.motion.tick(s.t + 500).hint).toBe('no_body');
  });

  it('measures again when the player has moved closer and looks permanently ducked', () => {
    const s = new Session().ready();
    s.play(5200, () => ({ squat: 0.6 }));
    expect(s.play(1500, () => ({ squat: 0.6 }))).toMatchObject({ hint: 'ok', ducking: false });
  });

  it('measures again when the phone is turned', () => {
    const s = new Session().ready();
    const turned = body({}, { ...CHILD, aspect: 9 / 16 }, s.t + 33);
    expect(s.motion.update(turned, s.t + 33).state.hint).toBe('stand_still');
  });

  it('draws the same size of figure whatever the distance, with right on the right', () => {
    const width = (torso: number): number => {
      const j = new Session({ ...CHILD, torso }).ready().motion.getState().joints!;
      return j.rightShoulder.x - j.leftShoulder.x;
    };
    expect(width(0.1)).toBeGreaterThan(50);
    expect(width(0.1)).toBeCloseTo(width(0.35), 0);
  });
});

/** Smooth start and stop, like a real limb. */
const smooth = (k: number): number => {
  const u = Math.min(1, Math.max(0, k));
  return u * u * u * (10 - 15 * u + 6 * u * u);
};

/** Milliseconds from the start of the movement to its first event, and how many events came. */
function timing(
  config: Partial<BodyConfig>,
  hz: number,
  ms: number,
  at: (k: number) => Pose,
): { ms: number | null; names: string[] } {
  const s = new Session(CHILD, hz, new BodyMotion({ config })).ready();
  const start = s.t;
  s.play(ms, at);
  s.play(800, () => ({}));
  const first = s.events[0];
  return { ms: first ? first.timestampMs - start : null, names: s.names() };
}

describe('BodyMotion early triggers', () => {
  const moves: Array<[string, string, number, (k: number) => Pose]> = [
    ['dodge right', 'a quick step', 300, (k) => ({ step: 0.8 * smooth(k) })],
    ['jump', 'a quick hop', 400, (k) => ({ up: 0.5 * hump(k) })],
    ['duck', 'a quick squat', 350, (k) => ({ squat: 0.7 * smooth(k) })],
    ['right forward', 'a short punch', 240, (k) => ({ right: 0.5 + 0.28 * hump(k) })],
    ['right kick', 'a quick kick', 400, (k) => ({ footRight: 0.8 * hump(k) })],
  ];
  for (const hz of [15, 30]) {
    for (const [name, what, ms, at] of moves) {
      it(`counts ${what} sooner than its full level, and once, ${hz} results/s`, () => {
        const early = timing({}, hz, ms, at);
        const late = timing({ earlyTriggers: false }, hz, ms, at);
        expect(early.names).toEqual([name]);
        expect(late.names).toEqual([name]);
        expect(early.ms).not.toBeNull();
        expect(early.ms!).toBeLessThanOrEqual(late.ms!);
      });
    }
  }

  it('is sooner overall at 30 results/s', () => {
    let saved = 0;
    for (const [, , ms, at] of moves) {
      saved += timing({ earlyTriggers: false }, 30, ms, at).ms! - timing({}, 30, ms, at).ms!;
    }
    expect(saved).toBeGreaterThanOrEqual(5 * 20); // about 20 ms or more per move on average
  });

  it('does not fire early on slow moves that stop short of the full level', () => {
    const s = new Session().ready();
    s.play(2000, (k) => ({ step: 0.32 * k }));
    s.play(2000, () => ({ step: 0.32 }));
    s.play(2000, (k) => ({ step: 0.32 * (1 - k) }));
    s.play(1500, (k) => ({ squat: 0.38 * k }));
    s.play(1500, (k) => ({ squat: 0.38 * (1 - k) }));
    s.play(1500, (k) => ({ right: 0.5 + 0.25 * k }));
    s.play(1500, (k) => ({ footRight: 0.3 * k }));
    expect(s.names()).toEqual([]);
  });

  it('does not take the landing after a jump for a duck', () => {
    const s = new Session().ready();
    s.play(400, (k) => ({ up: 0.5 * hump(k) }));
    s.play(200, (k) => ({ squat: 0.4 * smooth(k) }));
    s.play(300, (k) => ({ squat: 0.4 * (1 - smooth(k)) }));
    s.play(500, () => ({}));
    expect(s.names()).toEqual(['jump']);
  });

  it('ignores standing with noisy landmarks for a minute', () => {
    const s = new Session({ ...CHILD, noise: 0.08 }).ready();
    s.play(60_000, () => ({}));
    expect(s.events).toEqual([]);
  });
});

describe('mapPoseResult', () => {
  it('skips incomplete and non-finite bodies', () => {
    const good = body({}, CHILD, 0).landmarks;
    const bad = good.map((p, i) => (i === 3 ? { ...p, x: NaN } : p));
    const r = mapPoseResult({ landmarks: [good, bad, good.slice(0, 5)] }, 7, {
      sourceWidth: 640,
      sourceHeight: 360,
    });
    expect(r.detections).toHaveLength(1);
    expect(r.malformed).toBe(2);
    expect(r.detections[0]!.timestampMs).toBe(7);
  });
});

describe('BodyMotion placement', () => {
  it('reports where the player stands in the picture, mirrored, from the first frame', () => {
    const s = new Session();
    const first = s.frame({});
    expect(first.hint).toBe('stand_still');
    expect(first.placement?.x).toBeCloseTo(0.5, 5);
    expect(first.placement?.home).toBeNull();
    s.ready();
    const unit = CHILD.torso / CHILD.aspect;
    const still = s.motion.getState().placement!;
    expect(still.home).toBeCloseTo(0.5, 3);
    expect(still.unit).toBeCloseTo(unit, 3);
    expect(still.aspect).toBeCloseTo(CHILD.aspect, 5);
    // The player's right is the right of the (mirrored) picture.
    const right = s.play(300, () => ({ step: 1 })).placement!;
    expect(right.x).toBeCloseTo(0.5 + unit, 3);
    expect(right.roomRight).toBeCloseTo(0.5 - unit - 0.35 * unit, 3);
    expect(right.roomLeft).toBeGreaterThan(right.roomRight);
    expect(right.roomTop).toBeCloseTo(0.5 - 1.5 * CHILD.torso, 3);
    expect(right.roomBottom).toBeCloseTo(0.5, 3);
  });
  it('reads below zero once the body is cut off at a side or the bottom', () => {
    const s = new Session().ready();
    const edge = s.play(400, () => ({ step: 5.8 })).placement!;
    expect(edge.roomRight).toBeLessThan(0);
    const hips = s.play(400, () => ({ hideHips: true })).placement!;
    expect(hips.roomBottom).toBeLessThan(0);
  });
  it('keeps the last placement through a short dropout and clears it once the player is gone', () => {
    const s = new Session().ready();
    s.frame({ step: 1 });
    expect(s.frame(null).placement).not.toBeNull();
    expect(s.play(800, () => null).placement).toBeNull();
  });
});
