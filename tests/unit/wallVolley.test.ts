import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  Rally,
  allowed,
  contactPoint,
  contactZ,
  courtHalf,
  courtX,
  heights,
  launch,
  perfectShot,
  startLives,
  wallZ,
  type Effect,
  type Height,
  type Shot,
  type Vec,
} from '../../apps/web/src/games/wall-volley/rally';
import { NO_POSE, readPose, shotsOf } from '../../apps/web/src/games/wall-volley/poses';
import type { BodyState } from '@mp/motion-core';

/** An automatic player: stands where the ball arrives and shows the shot for it. */
function play(
  seed: number,
  seconds: number,
  options: {
    dt?: number;
    shot?: (h: Height) => Shot | null;
    follow?: boolean;
  } = {},
) {
  const dt = options.dt ?? 1 / 60;
  const effects: Effect[] = [];
  const r = new Rally(seededRandom(seed), (e) => effects.push(e));
  for (let t = 0; t < seconds && !r.done; t += dt) {
    if (options.follow !== false) r.steer(r.arrival.x);
    if (r.phase === 'incoming' && r.timeToContact < 0.3) {
      const shot = options.shot ? options.shot(r.height) : perfectShot[r.height];
      if (shot) r.show(shot);
    }
    r.advance(dt);
  }
  return { r, effects };
}

describe('Wall Volley party balls', () => {
  it('come now and then, never the same twice, and give extra points at the wall', () => {
    const kinds: (string | null)[] = [];
    const gained: number[] = [];
    const r = new Rally(seededRandom(5), (e) => {
      if (e === 'throw') kinds.push(r.party);
      if (e === 'coconut' || e === 'balloon' || e === 'firework') gained.push(r.partyHits);
    });
    for (let t = 0; t < 120; t += 1 / 60) {
      r.steer(r.arrival.x);
      if (r.phase === 'incoming' && r.timeToContact < 0.3) r.show(perfectShot[r.height]);
      r.advance(1 / 60);
    }
    expect(r.lives).toBe(startLives);
    expect(kinds.slice(0, 3)).toEqual([null, null, null]);
    const party = kinds.filter((k) => k !== null);
    expect(new Set(party).size).toBe(3);
    expect(party.length).toBeGreaterThan(5);
    expect(party.length).toBeLessThan(kinds.length / 3);
    party.forEach((k, i) => i && expect(k).not.toBe(party[i - 1]));
    expect(gained).toHaveLength(r.partyHits);
    expect(r.partyHits).toBeGreaterThanOrEqual(party.length - 1);
  });
  it('are left out of the practice', () => {
    const r = new Rally(seededRandom(5));
    r.hits = 10;
    r.setDrill({ height: 'mid', shot: 'bump', step: false });
    expect(r.party).toBeNull();
  });
});

describe('Wall Volley rally', () => {
  it('launches a ball that lands exactly where it was aimed', () => {
    const a = { x: -2, y: 3, z: wallZ };
    const b = { x: 1, y: 1.25, z: contactZ };
    const v = launch(a, b, 2);
    const g = 3.6;
    expect(a.x + v.x * 2).toBeCloseTo(b.x);
    expect(a.z + v.z * 2).toBeCloseTo(b.z);
    expect(a.y + v.y * 2 - 0.5 * g * 4).toBeCloseTo(b.y);
  });

  it.each([42, 7, 2026])(
    'a player who always moves and plays the right shot never misses (seed %i)',
    (seed) => {
      const { r, effects } = play(seed, 120);
      expect(r.lives).toBe(startLives);
      expect(r.done).toBe(false);
      expect(r.hits).toBeGreaterThan(30);
      expect(r.perfects).toBe(r.hits);
      expect(r.bestRally).toBe(r.hits);
      expect(r.level).toBeGreaterThan(4);
      expect(effects).toContain('wall');
      expect(effects).toContain('combo');
      expect(r.targetsHit).toBeGreaterThan(0);
      expect(r.pops.some((p) => p.text === 'PERFECT HIT!')).toBe(true);
    },
  );

  it('plays the same at 30 and 144 frames per second', () => {
    const slow = play(42, 60, { dt: 1 / 30 }).r;
    const fast = play(42, 60, { dt: 1 / 144 }).r;
    expect(slow.lives).toBe(startLives);
    expect(fast.lives).toBe(startLives);
    expect(Math.abs(slow.hits - fast.hits)).toBeLessThanOrEqual(1);
  });

  it('ends after three missed balls when nobody plays', () => {
    const { r, effects } = play(42, 60, { shot: () => null });
    expect(r.done).toBe(true);
    expect(r.lives).toBe(0);
    expect(r.hits).toBe(0);
    expect(effects.filter((e) => e === 'miss')).toHaveLength(3);
  });

  it('only counts shots that suit the ball', () => {
    // Setting every ball: middle ones still go back, low ones are missed.
    const { r } = play(42, 120, { shot: () => 'set' });
    expect(r.hits).toBeGreaterThan(0);
    expect(r.perfects).toBeLessThan(r.hits);
    expect(r.lives).toBeLessThan(startLives);
    expect(allowed.low).not.toContain('set');
    expect(allowed.low).not.toContain('smash');
  });

  it('turns a swing into a power smash on high and middle balls', () => {
    const { r, effects } = play(9, 90, { shot: (h) => (h === 'low' ? 'dig' : 'smash') });
    expect(r.smashes).toBeGreaterThan(5);
    expect(effects).toContain('smash');
  });

  it('misses when the character stands too far from the ball', () => {
    const effects: Effect[] = [];
    const r = new Rally(seededRandom(3), (e) => effects.push(e));
    // Stand on the far side from every ball, showing the right shot.
    for (let t = 0; t < 30 && !r.done; t += 1 / 60) {
      r.steer(r.arrival.x > 0 ? -courtHalf : courtHalf);
      r.show(perfectShot[r.height]);
      r.advance(1 / 60);
    }
    expect(effects).toContain('miss');
    expect(r.hits).toBe(0);
  });

  it('meets the ball at the hands: it never turns round in the air or passes the player', () => {
    // Every way to be early or late, for every shot; hands held where a real player may hold them.
    for (const when of [0.4, 0.14, 0.05, 0, -0.1, -0.2, -0.28])
      for (const held of [null, { x: 0.3, y: 0.25, z: -0.2 }]) {
        const met: Vec[] = [];
        const r: Rally = new Rally(seededRandom(8), (e, at) => {
          if ((e === 'perfect' || e === 'hit' || e === 'smash') && at) met.push({ ...at });
        });
        let hits = 0;
        for (let t = 0; t < 40; t += 1 / 60) {
          r.lives = 3;
          r.steer(r.arrival.x);
          const shot = perfectShot[r.height];
          const c = contactPoint[shot];
          const hand = held && { x: r.x + held.x, y: c.y + held.y, z: c.z + held.z };
          r.hands = hand && { both: hand, lead: hand };
          if (r.phase === 'incoming' && r.timeToContact <= when) r.show(shot);
          r.advance(1 / 60);
          // A ball nobody has played stays in front of the character, never inside or behind.
          if (r.phase === 'incoming') expect(r.ball.z).toBeGreaterThan(0.25);
          const at = met.pop();
          if (!at) continue;
          hits++;
          const target = hand ?? { x: at.x, y: c.y, z: c.z };
          const far = Math.hypot(at.x - target.x, at.y - target.y, at.z - target.z);
          expect(far).toBeLessThan(0.3);
        }
        expect(hits).toBeGreaterThan(8);
      }
  });

  it('gives the first balls at middle height and a slow pace', () => {
    const r = new Rally(seededRandom(1));
    expect(r.height).toBe('mid');
    expect(r.arrival.y).toBe(heights.mid);
    expect(r.arrivalTime).toBeGreaterThan(2);
  });

  it('keeps targets on the wall and replaces the ones that are hit', () => {
    const { r } = play(42, 120);
    const live = r.targets.filter((t) => t.hitAge === null);
    expect(live.length).toBeGreaterThanOrEqual(2);
    for (const t of live) {
      expect(Math.abs(t.x)).toBeLessThan(4.4);
      expect(t.y).toBeGreaterThan(0.7);
      expect(t.y).toBeLessThan(5.6);
    }
  });

  it('maps the player standing aside to the court, with a small quiet zone', () => {
    expect(courtX(0)).toBe(0);
    expect(courtX(0.04)).toBe(0);
    expect(courtX(0.5)).toBeGreaterThan(1);
    expect(courtX(-5)).toBe(-courtHalf);
    expect(courtX(Number.NaN)).toBe(0);
  });
});

const J = (x: number, y: number, visible = true) => ({ x, y, visible });
/** A standing player in the 1280 x 720 picture: torso 200 px tall. */
function body(
  arms: { lw: [number, number]; rw: [number, number] },
  extra: Partial<BodyState> = {},
) {
  const joints = {
    nose: J(640, 150),
    leftShoulder: J(580, 220),
    rightShoulder: J(700, 220),
    leftElbow: J(560, 300),
    rightElbow: J(720, 300),
    leftWrist: J(...arms.lw),
    rightWrist: J(...arms.rw),
    leftHip: J(600, 420),
    rightHip: J(680, 420),
    leftKnee: J(600, 520),
    rightKnee: J(680, 520),
    leftAnkle: J(600, 620),
    rightAnkle: J(680, 620),
  };
  return {
    hint: 'ok',
    sideways: 0,
    lean: 0,
    rise: 0,
    drop: 0,
    ducking: false,
    arms: { left: 0.9, right: 0.9 },
    joints,
    ...extra,
  } as unknown as BodyState;
}

describe('Wall Volley poses', () => {
  it('reads both hands up as a set', () => {
    const p = readPose(body({ lw: [600, 80], rw: [680, 80] }));
    expect(p.set).toBe(true);
    expect(p.bump).toBe(false);
    expect(shotsOf(p)).toEqual(['set']);
  });
  it('reads forearms together in front as a bump', () => {
    const p = readPose(body({ lw: [630, 360], rw: [655, 360] }));
    expect(p.bump).toBe(true);
    expect(p.set).toBe(false);
  });
  it('does not read arms hanging apart as any shot', () => {
    const p = readPose(body({ lw: [540, 430], rw: [740, 430] }));
    expect(shotsOf(p)).toEqual([]);
  });
  it('does not read one raised hand as a set', () => {
    expect(readPose(body({ lw: [600, 80], rw: [740, 430] })).set).toBe(false);
  });
  it('reads a squat as a dig and a lean as aim', () => {
    const p = readPose(body({ lw: [540, 430], rw: [740, 430] }, { drop: 0.4, lean: -0.6 }));
    expect(p.dig).toBe(true);
    expect(p.aim).toBe(-1);
  });
  it('needs the joints for hand shots', () => {
    const p = readPose({ ...body({ lw: [600, 80], rw: [680, 80] }), joints: null });
    expect(p).toEqual({ ...NO_POSE });
  });
});
