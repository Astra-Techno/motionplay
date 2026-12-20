import { describe, expect, it } from 'vitest';
import {
  calculateSpawnPoints,
  createInitialHopState,
  createPlatformerSpawn,
  getRequiredMove,
  isFrenzyActive,
  isMoveInTimingWindow,
  RULES,
} from '../../apps/web/src/games/hop-kingdom/rules';

describe('Hop Kingdom rules', () => {
  it('initializes with 5 forgiving hearts and zero score', () => {
    const state = createInitialHopState();
    expect(state.hearts).toBe(RULES.startingHearts);
    expect(state.hearts).toBe(5);
    expect(state.score).toBe(0);
    expect(state.coins).toBe(0);
    expect(isFrenzyActive(state)).toBe(false);
  });

  it('maps each platformer entity to its expected MotionPlay body move', () => {
    expect(getRequiredMove('coin-trail')).toBe('dodge');
    expect(getRequiredMove('beetle')).toBe('jump');
    expect(getRequiredMove('swooping-owl')).toBe('duck');
    expect(getRequiredMove('mystery-cube')).toBe('punch');
    expect(getRequiredMove('acorn-shell')).toBe('kick');
  });

  it('validates generous kid-friendly camera timing windows', () => {
    const impactMs = 5000;
    expect(isMoveInTimingWindow(impactMs - RULES.earlyWindowMs, impactMs)).toBe(true);
    expect(isMoveInTimingWindow(impactMs + RULES.lateWindowMs, impactMs)).toBe(true);
    expect(isMoveInTimingWindow(impactMs - RULES.earlyWindowMs - 1, impactMs)).toBe(false);
    expect(isMoveInTimingWindow(impactMs + RULES.lateWindowMs + 1, impactMs)).toBe(false);
  });

  it('doubles points when Star-Berry Frenzy is active', () => {
    expect(calculateSpawnPoints('coin-trail', false)).toBe(10);
    expect(calculateSpawnPoints('coin-trail', true)).toBe(20);
    expect(calculateSpawnPoints('mystery-cube', false)).toBe(25);
    expect(calculateSpawnPoints('mystery-cube', true)).toBe(50);
  });

  it('spawns deterministic platformer entities from seeded RNG', () => {
    let seed = 0.25;
    const rng = () => {
      seed = (seed + 0.37) % 1;
      return seed;
    };
    const spawn = createPlatformerSpawn(1, 10_000, rng);
    expect(spawn.id).toBe(1);
    expect(spawn.spawnTimeMs).toBe(10_000);
    expect(spawn.impactTimeMs).toBeGreaterThan(10_000);
    expect([-1, 0, 1]).toContain(spawn.lane);
  });
});
