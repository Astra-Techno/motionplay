import { describe, expect, it } from 'vitest';
import {
  BODY,
  GameSession,
  PlayerLock,
  bodySignature,
  createBodyTracking,
  crowdPlayerLock,
  type BodyDetection,
  type BodyFrame,
  type BodyLandmark,
  type DetectionFrame,
  type DetectionPipeline,
} from '../src';

const ASPECT = 16 / 9;

interface Person {
  /** Middle of the shoulders across the (unmirrored) picture, 0..1. */
  x: number;
  /** Torso length as a share of the picture height: bigger is nearer the camera. */
  size: number;
  handUp?: boolean;
  hideShoulders?: boolean;
  hideHips?: boolean;
}

/** A front-facing skeleton; only the joints the lock and the moves read are placed. */
function person(p: Person, t = 0, portrait = false): BodyDetection {
  const aspect = portrait ? 1 / ASPECT : ASPECT;
  const lm: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x: p.x,
    y: 0.5,
    z: 0,
    visibility: 0,
  }));
  const shoulderY = 0.4;
  const set = (i: number, dx: number, dy: number, visibility = 1): void => {
    lm[i] = { x: p.x + (dx * p.size) / aspect, y: shoulderY + dy * p.size, z: 0, visibility };
  };
  const sv = p.hideShoulders ? 0 : 1;
  const hv = p.hideHips ? 0 : 1;
  set(BODY.nose, 0, -0.5);
  set(BODY.leftShoulder, 0.35, 0, sv);
  set(BODY.rightShoulder, -0.35, 0, sv);
  set(BODY.leftElbow, 0.45, 0.5);
  set(BODY.rightElbow, -0.45, 0.5);
  set(BODY.leftWrist, 0.45, p.handUp ? -1.2 : 0.9);
  set(BODY.rightWrist, -0.45, 0.9);
  set(BODY.leftHip, 0.25, 1, hv);
  set(BODY.rightHip, -0.25, 1, hv);
  set(BODY.leftKnee, 0.25, 1.9);
  set(BODY.rightKnee, -0.25, 1.9);
  set(BODY.leftAnkle, 0.25, 2.8);
  set(BODY.rightAnkle, -0.25, 2.8);
  return {
    timestampMs: t,
    landmarks: lm,
    sourceWidth: portrait ? 720 : 1280,
    sourceHeight: portrait ? 1280 : 720,
  };
}

const STEP = 33;
const PLAYER: Person = { x: 0.5, size: 0.15 };

/** Feeds frames every 33 ms from `from` for `ms`, returning the picked x (null when none). */
function run(
  lock: PlayerLock,
  from: number,
  ms: number,
  bodies: (t: number) => Person[],
): { picks: (number | null)[]; switches: number; end: number } {
  const picks: (number | null)[] = [];
  let switches = 0;
  let t = from;
  for (; t < from + ms; t += STEP) {
    const r = lock.pick(
      bodies(t).map((b) => person(b, t)),
      t,
    );
    if (r.switched) switches++;
    const x = r.detection
      ? (r.detection.landmarks[BODY.leftShoulder]!.x +
          r.detection.landmarks[BODY.rightShoulder]!.x) /
        2
      : null;
    picks.push(x === null ? null : Math.round(x * 1000) / 1000);
  }
  return { picks, switches, end: t };
}

describe('bodySignature', () => {
  it('measures where the shoulders are and the torso length, in the same units', () => {
    const s = bodySignature(person({ x: 0.3, size: 0.2 }))!;
    expect(s.x).toBeCloseTo(0.3 * ASPECT, 6);
    expect(s.y).toBeCloseTo(0.4, 6);
    expect(s.size).toBeCloseTo(0.2, 6);
    expect(s.handUp).toBe(false);
    expect(bodySignature(person({ x: 0.3, size: 0.2, handUp: true }))!.handUp).toBe(true);
  });

  it('estimates the size from the shoulders when the hips are not seen', () => {
    const s = bodySignature(person({ x: 0.5, size: 0.2, hideHips: true }))!;
    expect(s.size).toBeCloseTo(0.2 * 0.7 * 1.4, 6);
  });

  it('has no signature without both shoulders', () => {
    expect(bodySignature(person({ x: 0.5, size: 0.2, hideShoulders: true }))).toBeNull();
  });
});

describe('PlayerLock with an audience', () => {
  const FAR = { x: 0.25, size: 0.07 };

  it('ignores somebody far behind who waves, and still lets the next player in line take over', () => {
    const lock = new PlayerLock(crowdPlayerLock);
    lock.pick([person(PLAYER)], 0);
    const waving = run(lock, 33, 3000, () => [PLAYER, { ...FAR, handUp: true }]);
    expect(waving.switches).toBe(0);
    const next = run(lock, waving.end, 1500, () => [PLAYER, { x: 0.8, size: 0.14, handUp: true }]);
    expect(next.switches).toBe(1);
    expect(next.picks.at(-1)).toBe(0.8);
    // Without the option the waving hand wins, as Skybound and Wall Volley have it.
    const plain = new PlayerLock();
    plain.pick([person(PLAYER)], 0);
    expect(run(plain, 33, 3000, () => [PLAYER, { ...FAR, handUp: true }]).switches).toBe(1);
  });

  it('changes to whoever steps up in front, even while somebody behind waves', () => {
    const lock = new PlayerLock(crowdPlayerLock);
    lock.pick([person(FAR)], 0);
    const r = run(lock, 33, 2000, () => [{ ...FAR, handUp: true }, PLAYER]);
    expect(r.switches).toBe(1);
    expect(r.picks.at(-1)).toBe(0.5);
    // Walking past close to the camera is too short to count.
    const past = run(lock, r.end, 500, () => [PLAYER, { x: 0.8, size: 0.3 }]);
    expect(past.switches).toBe(0);
  });

  it('never changes the player during a round', () => {
    const lock = new PlayerLock(crowdPlayerLock);
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    const r = run(lock, 33, 4000, () => [PLAYER, { x: 0.8, size: 0.3, handUp: true }]);
    expect(r.switches).toBe(0);
    expect(new Set(r.picks)).toEqual(new Set([0.5]));
  });
});

describe('PlayerLock', () => {
  it('follows the only person and reports the first one as new', () => {
    const lock = new PlayerLock();
    const first = lock.pick([person(PLAYER)], 0);
    expect(first.detection).not.toBeNull();
    expect(first.switched).toBe(true);
    const next = lock.pick([person(PLAYER, 33)], 33);
    expect(next.switched).toBe(false);
    expect(lock.getView()).toMatchObject({ locked: false, following: true, people: 1 });
  });

  it('starts with the nearest (largest) person when several are seen', () => {
    const lock = new PlayerLock();
    const r = lock.pick([person({ x: 0.2, size: 0.1 }), person({ x: 0.7, size: 0.18 })], 0);
    expect(r.detection!.landmarks[BODY.nose]!.x).toBeCloseTo(0.7, 6);
  });

  it('keeps the player while a nearer person walks across the picture, in any order', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    // A bigger (nearer) passer-by walks from the left edge to the right edge in 1.5 s.
    const { picks, switches } = run(lock, 33, 1500, (t) => {
      const passer = { x: 0.05 + (0.9 * t) / 1500, size: 0.3 };
      return t % 66 ? [passer, PLAYER] : [PLAYER, passer];
    });
    expect(switches).toBe(0);
    expect(new Set(picks)).toEqual(new Set([0.5]));
  });

  it('keeps a moving player through a same-size crossing despite detection order changes', () => {
    const lock = new PlayerLock();
    lock.pick([person({ ...PLAYER, x: 0.44 })], 0);
    lock.lock();
    for (let i = 1; i <= 6; i++) {
      const player = person({ ...PLAYER, x: 0.44 + i * 0.03 }, i * STEP);
      const other = person({ ...PLAYER, x: 0.59 - i * 0.03 }, i * STEP);
      const picked = lock.pick(i % 2 ? [other, player] : [player, other], i * STEP);
      expect(picked.detection).toBe(player);
      expect(picked.switched).toBe(false);
    }
  });

  it('keeps a player dodging toward a bystander at a phone rate (5 frames a second)', () => {
    // Owner report 2026-12-22: with a phone tracking ~5/s, a sideways dodge lands the player
    // nearer a bystander's spot than their own last one.
    const lock = new PlayerLock();
    const at = (x: number, t: number) => person({ x, size: 0.15 }, t, true);
    lock.pick([at(0.5, 0)], 0);
    lock.lock();
    [0.5, 0.3, 0.3, 0.5, 0.7, 0.5, 0.3, 0.5].forEach((x, i) => {
      const t = (i + 1) * 200;
      const player = at(x, t);
      const bystander = person({ x: 0.2, size: 0.13 }, t, true);
      const picked = lock.pick(i % 2 ? [bystander, player] : [player, bystander], t);
      expect(picked.detection).toBe(player);
    });
  });

  it.each([143, 167, 200])(
    'follows the same person as two paths cross between portrait frames %i ms apart',
    (step) => {
      const lock = new PlayerLock();
      lock.pick([person({ ...PLAYER, x: 0.26 }, 0, true)], 0);
      lock.lock();
      for (let i = 1; i <= 6; i++) {
        const t = i * step;
        const player = person({ ...PLAYER, x: 0.26 + i * 0.08 }, t, true);
        const passer = person({ x: 0.83 - i * 0.08, size: 0.155 }, t, true);
        const picked = lock.pick(i % 2 ? [player, passer] : [passer, player], t);
        expect(picked.detection === player, `wrong player on frame ${i}`).toBe(true);
        expect(picked.switched).toBe(false);
      }
    },
  );

  it('does not adopt a visible bystander even if the player is hidden for over a second', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER, 0, true)], 0);
    lock.lock();
    const at = (t: number) => person({ ...PLAYER, x: 0.71, handUp: true }, t, true);
    lock.pick([at(167), person(PLAYER, 167, true)], 167);
    for (let i = 2; i <= 10; i++) {
      const t = i * 167;
      expect(lock.pick([at(t)], t).detection === null).toBe(true);
      expect(lock.getView()).toMatchObject({ locked: true, following: false, people: 1 });
    }
    const player = person({ ...PLAYER, x: 0.47 }, 1850, true);
    expect(lock.pick([at(1850), player], 1850).detection).toBe(player);
  });

  it('remembers a bystander at the edge as they approach the missing player’s spot', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER, 0, true)], 0);
    lock.lock();
    for (const [i, x] of [0.03, 0.04, 0.07, 0.16, 0.25, 0.34, 0.43].entries()) {
      const t = (i + 1) * 167;
      const other = person({ ...PLAYER, x }, t, true);
      const bodies = i === 0 ? [person(PLAYER, t, true), other] : [other];
      expect(lock.pick(bodies, t).detection === other, `passer on frame ${i}`).toBe(false);
    }
  });

  it.each([true, false])(
    'keeps a player reversing a quick dodge beside a same-size bystander (still visible: %s)',
    (stillVisible) => {
      const lock = new PlayerLock();
      lock.pick([person(PLAYER, 0, true)], 0);
      lock.lock();
      for (const [i, x] of [0.5, 0.3, 0.5].entries()) {
        const t = (i + 1) * 167;
        const player = person({ ...PLAYER, x }, t, true);
        const other = person({ ...PLAYER, x: 0.2 }, t, true);
        const bodies = i < 2 || stillVisible ? [other, player] : [player];
        expect(lock.pick(bodies, t).detection === player, `wrong player on frame ${i}`).toBe(true);
      }
    },
  );

  it('holds a tie when a moving bystander lands on the player’s spot during a dodge', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER, 0, true)], 0);
    lock.lock();
    for (let i = 1; i <= 5; i++) {
      const t = i * 167;
      const player = person({ ...PLAYER, x: i === 4 ? 0.7 : 0.5 }, t, true);
      const passer = person({ ...PLAYER, x: 0.5 + (4 - i) * 0.15, handUp: i === 4 }, t, true);
      const pick = lock.pick([passer, player], t);
      if (i === 4) expect(pick.detection).toBeNull();
      else expect(pick.detection).toBe(player);
    }
  });

  it.each([33, 67, 125])(
    'returns to the player after a passer carried the lock off, %i ms apart',
    (step) => {
      // Owner report 2026-12-23 (tablet app): while two people overlap the model can report only
      // one body, which leaves with the passer; the player is seen again at their own spot.
      const lock = new PlayerLock();
      lock.pick([person(PLAYER)], 0);
      lock.lock();
      let last: BodyDetection | null = null;
      for (let t = step; t < 3000; t += step) {
        const x = 0.5 + Math.max(0, t - 500) * 0.00025;
        const player = person(PLAYER, t);
        const passer = person({ ...PLAYER, x }, t);
        const bodies =
          t < 500 ? [player] : x < 0.62 ? [passer] : x < 0.95 ? [passer, player] : [player];
        const picked = lock.pick(bodies, t);
        expect(picked.switched).toBe(false);
        last = picked.detection;
        if (t > 2000) expect(last === player, `player at ${t} ms`).toBe(true);
      }
      expect(last).not.toBeNull();
    },
  );

  it('stays with a player who walked away from their spot when someone else steps into it', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    for (let t = STEP; t < 16_000; t += STEP) {
      const x = 0.5 + 0.25 * Math.min(1, t / 3000);
      const player = person({ ...PLAYER, x }, t);
      const other = person(PLAYER, t);
      expect(lock.pick(t > 12_000 ? [other, player] : [player], t).detection).toBe(player);
    }
  });

  it('waits for motion evidence at an ambiguous first crossing instead of steering with the passer-by', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    const xs = [
      [0.53, 0.5],
      [0.56, 0.49],
      [0.59, 0.46],
    ] as const;
    for (const [i, [x, otherX]] of xs.entries()) {
      const t = STEP * (i + 1);
      const player = person({ ...PLAYER, x }, t);
      const other = person({ ...PLAYER, x: otherX }, t);
      const pick = lock.pick(i % 2 ? [other, player] : [player, other], t);
      expect(pick.detection).not.toBe(other);
      expect(pick.switched).toBe(false);
      if (i === xs.length - 1) expect(pick.detection).toBe(player);
    }
  });

  it('does not follow a same-size passer-by away from a stationary player', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    for (let i = 1; i <= 12; i++) {
      const player = person(PLAYER, i * STEP);
      const other = person({ ...PLAYER, x: 0.38 + 0.02 * i }, i * STEP);
      const picked = lock.pick([other, player], i * STEP);
      expect(picked.detection).not.toBe(other);
      if (i === 12) expect(picked.detection).toBe(player);
    }
  });

  it('follows a single player immediately through rapid reversals and a dropped frame', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    for (const [t, x] of [
      [33, 0.56],
      [66, 0.5],
      [99, 0.44],
      [260, 0.55],
    ] as const) {
      const player = person({ ...PLAYER, x }, t);
      expect(lock.pick([player], t).detection).toBe(player);
    }
  });

  it('reacquires after a rotated camera scales the torso without picking a larger bystander', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    const other = person({ x: 0.85, size: 0.22 }, STEP, true);
    const rotated = person({ ...PLAYER, size: PLAYER.size / ASPECT }, STEP, true);
    expect(lock.pick([other, rotated], STEP).detection).toBe(rotated);
    expect(lock.pick([rotated], STEP * 2).detection).toBe(rotated);
    const back = person(PLAYER, STEP * 3);
    expect(lock.pick([back], STEP * 3).detection).toBe(back);
  });

  it('waits for a stable match after rotation and ignores a passing shoulder or competing bodies', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER)], 0);
    lock.lock();
    lock.tick(4000, 400);
    const player = { ...PLAYER, x: 0.67 };
    const other = { ...PLAYER, x: 0.33 };
    const send = (t: number, ...people: Person[]) =>
      lock.pick(
        people.map((p) => person(p, t, true)),
        t,
      );
    expect(send(4033, other).detection).toBeNull();
    // Equally plausible candidates, then one bystander too far from the old position.
    for (let t = 4100; t < 4500; t += STEP) expect(send(t, player, other).detection).toBeNull();
    for (let t = 4500; t < 5000; t += STEP)
      expect(send(t, { ...PLAYER, x: 0.85, handUp: true }).detection).toBeNull();
    // A much larger person at the expected spot must not confirm the shifted view.
    for (let t = 5000; t < 5500; t += STEP)
      expect(send(t, { ...player, size: 0.22 }).detection).toBeNull();
    // Two isolated frames separated by silence cannot confirm a new position.
    expect(send(5500, player).detection).toBeNull();
    expect(send(7000, player).detection).toBeNull();
    // At the expected spot, and still there a moment later: after this long one reading is not enough.
    const centred = [7033, 7120, 7210].map((t) => person(PLAYER, t, true));
    expect(centred.map((d) => lock.pick([d], d.timestampMs).detection)).toEqual([
      null,
      null,
      centred[2],
    ]);
  });

  it('confirms a shifted player after turning from portrait to landscape without requiring a stall', () => {
    const lock = new PlayerLock();
    lock.pick([person(PLAYER, 0, true)], 0);
    lock.lock();
    for (let i = 1; i <= 8; i++) {
      const t = i * STEP;
      const player = person({ ...PLAYER, x: 0.56 }, t);
      const pick = lock.pick([player], t);
      if (i === 1) expect(pick.detection).toBeNull();
      if (i === 8) expect(pick.detection).toBe(player);
      expect(pick.switched).toBe(false);
    }
  });

  it('waits while the locked player is hidden, instead of taking someone else', () => {
    const lock = new PlayerLock();
    run(lock, 0, 300, () => [PLAYER]);
    lock.lock();
    // Hidden behind someone of the same size standing to the side for 2 s.
    const hidden = run(lock, 300, 2000, () => [{ x: 0.8, size: 0.15 }]);
    expect(hidden.picks.every((x) => x === null)).toBe(true);
    expect(hidden.switches).toBe(0);
    expect(lock.getView()).toMatchObject({ locked: true, following: false, people: 1 });
    // Back at their spot, a little to the side: taken back after a moment, not measured again.
    const back = run(lock, hidden.end, 300, () => [
      { x: 0.53, size: 0.15 },
      { x: 0.8, size: 0.15 },
    ]);
    expect(back.picks.slice(0, 5).every((x) => x === null || x === 0.53)).toBe(true);
    expect(back.picks.slice(5).every((x) => x === 0.53)).toBe(true);
    expect(back.switches).toBe(0);
  });

  it('does not take a nearer person who stands right in front of the locked player', () => {
    const lock = new PlayerLock();
    run(lock, 0, 300, () => [PLAYER]);
    lock.lock();
    const blocked = run(lock, 300, 1000, () => [{ x: 0.5, size: 0.32 }]);
    expect(blocked.picks.every((x) => x === null)).toBe(true);
  });

  it('follows the locked player stepping between lanes and jumping', () => {
    const lock = new PlayerLock();
    run(lock, 0, 300, () => [PLAYER]);
    lock.lock();
    // Steps 1.2 torso lengths to one side within 150 ms, back, then a squat that shortens the torso.
    const side = 0.5 + (1.2 * 0.15) / ASPECT;
    const path = (t: number): Person => {
      const k = t < 450 ? (t - 300) / 150 : t < 900 ? 1 : 1 - (t - 900) / 150;
      return { x: 0.5 + (side - 0.5) * Math.min(1, Math.max(0, k)), size: t > 1200 ? 0.11 : 0.15 };
    };
    const r = run(lock, 300, 1500, (t) => [path(t), { x: 0.1, size: 0.15 }]);
    expect(r.picks.every((x) => x !== null && x > 0.4)).toBe(true);
    expect(r.switches).toBe(0);
  });

  it('lets someone else take over once unlocked and the player has gone', () => {
    const lock = new PlayerLock();
    run(lock, 0, 300, () => [PLAYER]);
    lock.lock();
    const away = run(lock, 300, 1500, () => [{ x: 0.15, size: 0.12 }]);
    expect(away.picks.every((x) => x === null)).toBe(true);
    lock.unlock();
    const next = run(lock, away.end, 300, () => [{ x: 0.15, size: 0.12 }]);
    expect(next.switches).toBe(1);
    expect(next.picks.at(-1)).toBe(0.15);
  });

  it('unlocked, waits a moment before taking someone else when the player drops out', () => {
    const lock = new PlayerLock({ switchAfterMs: 500 });
    run(lock, 0, 300, () => [PLAYER]);
    const r = run(lock, 300, 800, () => [{ x: 0.15, size: 0.15 }]);
    const firstPick = r.picks.findIndex((x) => x !== null);
    expect(firstPick * STEP).toBeGreaterThan(450);
    expect(r.switches).toBe(1);
  });

  it('unlocked, gives the game to another person who holds a hand up', () => {
    const lock = new PlayerLock({ raiseSwitchMs: 500 });
    run(lock, 0, 300, () => [PLAYER]);
    const other = { x: 0.15, size: 0.12, handUp: true };
    const r = run(lock, 300, 700, () => [PLAYER, other]);
    const at = r.picks.findIndex((x) => x === 0.15);
    expect(at).toBeGreaterThan(0);
    expect(at * STEP).toBeGreaterThanOrEqual(450);
    expect(r.switches).toBe(1);
  });

  it('ignores a raised hand from someone else during a round', () => {
    const lock = new PlayerLock({ raiseSwitchMs: 500 });
    run(lock, 0, 300, () => [PLAYER]);
    lock.lock();
    const r = run(lock, 300, 2000, () => [PLAYER, { x: 0.15, size: 0.12, handUp: true }]);
    expect(r.switches).toBe(0);
    expect(new Set(r.picks)).toEqual(new Set([0.5]));
  });

  it('keeps the player who raises their own hand, even if someone else does too', () => {
    const lock = new PlayerLock({ raiseSwitchMs: 300 });
    run(lock, 0, 300, () => [PLAYER]);
    const r = run(lock, 300, 1500, () => [
      { ...PLAYER, handUp: true },
      { x: 0.15, size: 0.12, handUp: true },
    ]);
    expect(r.switches).toBe(0);
  });

  it('forgets the player on reset', () => {
    const lock = new PlayerLock();
    run(lock, 0, 300, () => [PLAYER]);
    lock.lock();
    lock.reset();
    expect(lock.getView().locked).toBe(false);
    expect(lock.pick([person({ x: 0.15, size: 0.15 }, 400)], 400).switched).toBe(true);
  });
});

describe('createBodyTracking with several people', () => {
  function fakePipeline(): {
    pipeline: DetectionPipeline<BodyDetection>;
    send: (detections: BodyDetection[], t: number) => void;
  } {
    const listeners = new Set<(f: DetectionFrame<BodyDetection>) => void>();
    return {
      pipeline: {
        start: () => Promise.resolve(),
        stop: () => listeners.clear(),
        subscribe(l) {
          listeners.add(l);
          return () => listeners.delete(l);
        },
        getStats: () => ({ scheduler: null, fallbackReason: null }),
      },
      send(detections, t) {
        const frame = {
          timestampMs: t,
          inferenceMs: 5,
          detections,
        } as unknown as DetectionFrame<BodyDetection>;
        for (const l of [...listeners]) l(frame);
      },
    };
  }

  it('recalibrates during a locked round after rotation without a phantom move or pause', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, { pipeline: fake.pipeline });
    const game = new GameSession({ countdownMs: 0 });
    const moves: BodyFrame['events'][number][] = [];
    tracking.subscribe((frame) => moves.push(...frame.events));
    let t = 0;
    for (; t < 1500; t += STEP) fake.send([person(PLAYER, t)], t);
    expect(game.update(tracking.getState(), STEP, true).phase).toBe('playing');
    tracking.lockPlayer();
    for (const portrait of [true, false]) {
      for (const end = t + 2000; t < end; t += STEP) {
        fake.send([person(PLAYER, t, portrait)], t);
        expect(game.update(tracking.getState(), STEP).phase).toBe('playing');
      }
      expect(tracking.getState().hint).toBe('ok');
      expect(tracking.getState().placement?.aspect).toBeCloseTo(portrait ? 1 / ASPECT : ASPECT);
      expect(tracking.getPlayerLock()).toMatchObject({ locked: true, following: true, people: 1 });
    }
    expect(moves).toEqual([]);
  });

  it('resumes the same round after a camera stall and a shifted portrait view', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, { pipeline: fake.pipeline });
    const game = new GameSession({ countdownMs: 0 });
    const moves: BodyFrame['events'][number][] = [];
    tracking.subscribe((frame) => moves.push(...frame.events));
    let t = 0;
    for (; t < 1500; t += STEP) fake.send([person(PLAYER, t)], t);
    const started = game.update(tracking.getState(), STEP, true);
    expect(started.phase).toBe('playing');
    tracking.lockPlayer();
    for (const end = t + 4000; t < end; t += STEP) game.update(tracking.tick(t), STEP);
    expect(game.getView().phase).toBe('paused');
    const shifted = { ...PLAYER, x: 0.67 };
    for (const end = t + 2000; t < end; t += STEP) {
      fake.send([person(shifted, t, true)], t);
      game.update(tracking.getState(), STEP);
    }
    expect(tracking.getPlayerLock()).toMatchObject({ locked: true, following: true, people: 1 });
    const state = tracking.getState();
    expect(state.hint).toBe('ok');
    expect(state.placement?.home).toBeCloseTo(1 - shifted.x);
    expect(state.sideways).toBeCloseTo(0);
    expect(moves).toEqual([]);
    expect(game.getView().phase).toBe('paused');
    expect(game.update(state, STEP, true)).toMatchObject({
      phase: 'playing',
      round: started.round,
    });
  });

  it('expires stale diagnostics at the configured dropout time and keeps the lock', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, {
      pipeline: fake.pipeline,
      motion: { config: { lostMs: 200 } },
    });
    fake.send([person(PLAYER)], 0);
    tracking.lockPlayer();
    tracking.tick(199);
    expect(tracking.getPlayerLock().following).toBe(true);
    tracking.tick(201);
    expect(tracking.getPlayerLock()).toMatchObject({ locked: true, following: false, people: 0 });
    fake.send([person({ ...PLAYER, x: 0.9 })], 220);
    expect(tracking.getPlayerLock()).toMatchObject({ locked: true, following: false, people: 1 });
    fake.send([person(PLAYER)], 250);
    expect(tracking.getPlayerLock().following).toBe(true);
  });

  it('moves and places only the player while a passer-by is first in the results', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, { pipeline: fake.pipeline });
    const frames: BodyFrame[] = [];
    tracking.subscribe((f) => frames.push(f));
    let t = 0;
    for (; t < 1500; t += STEP) fake.send([person(PLAYER, t)], t); // measured standing still
    expect(tracking.getState().hint).toBe('ok');
    tracking.lockPlayer();
    frames.length = 0;
    for (const end = t + 1500; t < end; t += STEP) {
      const passer = { x: 0.05 + (0.9 * (t % 1500)) / 1500, size: 0.3 };
      fake.send([person(passer, t), person(PLAYER, t)], t);
    }
    expect(frames.every((f) => f.state.hint === 'ok')).toBe(true);
    expect(frames.flatMap((f) => f.events)).toEqual([]);
    // Mirrored: the player at 0.5 stays in the middle.
    expect(frames.every((f) => Math.abs((f.state.placement?.x ?? 0) - 0.5) < 1e-6)).toBe(true);
    expect(tracking.getPlayerLock()).toMatchObject({ locked: true, following: true, people: 2 });
  });

  it.each([-1, 1])(
    'ignores the only visible passer during a brief occlusion from direction %i at 6 Hz',
    (side) => {
      const fake = fakePipeline();
      const tracking = createBodyTracking(null, { pipeline: fake.pipeline });
      const game = new GameSession({ countdownMs: 0 });
      const events: BodyFrame['events'][number][] = [];
      tracking.subscribe((f) => events.push(...f.events));
      let t = 0;
      const step = 167;
      for (; t < 1500; t += step) fake.send([person(PLAYER, t, true)], t);
      expect(game.update(tracking.getState(), step, true).phase).toBe('playing');
      tracking.lockPlayer();
      // The passer is the same size and raises a hand while hiding the player.
      for (const offset of [-0.35, -0.21, -0.07, 0.07, 0.21, 0.35]) {
        const hidden = Math.abs(offset) < 0.1;
        const other = person({ ...PLAYER, x: 0.5 + side * offset, handUp: hidden }, t, true);
        const player = person(PLAYER, t, true);
        fake.send(hidden ? [other] : offset < 0 ? [other, player] : [player, other], t);
        expect(tracking.getPlayerLock().following).toBe(!hidden);
        const state = tracking.getState();
        expect(state.raised).toBeNull();
        expect(state.sideways).toBeCloseTo(0);
        expect(game.update(state, step).phase).toBe('playing');
        t += step;
      }
      expect(events).toEqual([]);
      fake.send([person({ ...PLAYER, x: 0.69 }, t, true)], t);
      expect(events.map((e) => e.type)).toEqual(['dodge']);
    },
  );

  it('names the player in every frame, and says so to somebody beside the middle', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, {
      pipeline: fake.pipeline,
      playerLock: { protectPlayer: true, newId: () => 'p4' },
    });
    const frames: BodyFrame[] = [];
    tracking.subscribe((f) => frames.push(f));
    fake.send([person({ ...PLAYER, x: 0.1 })], 0);
    expect(frames.at(-1)).toMatchObject({ playerId: null, state: { hint: 'move_to_middle' } });
    expect(tracking.getState().hint).toBe('move_to_middle');
    expect(tracking.tick(50).hint).toBe('move_to_middle');
    fake.send([], 100);
    expect(tracking.getState().hint).toBe('no_body');
    let t = 200;
    for (; t < 1700; t += STEP) fake.send([person(PLAYER, t)], t);
    expect(frames.at(-1)).toMatchObject({
      playerId: 'p4',
      certainty: 'sure',
      state: { hint: 'ok' },
    });
    tracking.lockPlayer();
    for (const end = t + 600; t < end; t += STEP) fake.send([person({ ...PLAYER, x: 0.9 }, t)], t);
    expect(frames.at(-1)).toMatchObject({ playerId: 'p4', certainty: 'unsure' });
  });

  it('measures the player again at the place where they raised a hand, without a false move', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, { pipeline: fake.pipeline });
    const events: BodyFrame['events'][number][] = [];
    tracking.subscribe((f) => events.push(...f.events));
    let t = 0;
    for (; t < 1500; t += STEP) fake.send([person(PLAYER, t)], t);
    tracking.lockPlayer();
    t += 2000;
    const elsewhere = { ...PLAYER, x: 0.8 };
    for (const end = t + 2000; t < end; t += STEP) fake.send([person(elsewhere, t)], t);
    expect(tracking.getPlayerLock()).toMatchObject({ following: false, wait: true });
    for (const end = t + 2000; t < end; t += STEP)
      fake.send([person({ ...elsewhere, handUp: true }, t)], t);
    expect(tracking.getPlayerLock()).toMatchObject({ certainty: 'sure', playerId: 'p1' });
    expect(tracking.getState()).toMatchObject({ hint: 'ok', raised: 'left' });
    expect(tracking.getState().sideways).toBeCloseTo(0);
    expect(events).toEqual([]);
  });

  it('hands the player over and forgets them only when told', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, { pipeline: fake.pipeline });
    for (let t = 0; t < 1500; t += STEP) fake.send([person(PLAYER, t)], t);
    tracking.recentre();
    expect(tracking.getPlayerLock()).toMatchObject({ following: false, playerId: 'p1' });
    fake.send([person(PLAYER, 1600)], 1600);
    expect(tracking.getPlayerLock()).toMatchObject({ following: true, playerId: 'p1' });
    expect(tracking.exportPlayer()).toMatchObject({ id: 'p1' });
    tracking.changePlayer();
    expect(tracking.exportPlayer()).toBeNull();
    fake.send([person(PLAYER, 1700)], 1700);
    expect(tracking.getPlayerLock().playerId).toBe('p2');
  });

  it('measures a new player from scratch when someone else takes over', () => {
    const fake = fakePipeline();
    const tracking = createBodyTracking(null, { pipeline: fake.pipeline });
    let t = 0;
    for (; t < 1500; t += STEP) fake.send([person(PLAYER, t)], t);
    expect(tracking.getState().hint).toBe('ok');
    // The player leaves; a child on the far left steps in and is measured, not read as a dodge.
    const events: BodyFrame['events'][number][] = [];
    tracking.subscribe((f) => events.push(...f.events));
    const child = { x: 0.15, size: 0.12 };
    fake.send([person(child, t)], t);
    for (t += 600; t < 4000; t += STEP) fake.send([person(child, t)], t);
    expect(events).toEqual([]);
    expect(tracking.getState().hint).toBe('ok');
    expect(tracking.getState().placement?.x).toBeCloseTo(0.85, 6);
  });
});
