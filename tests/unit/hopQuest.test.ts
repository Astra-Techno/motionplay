import { describe, it, expect } from 'vitest';
import { Quest, duration } from '../../apps/web/src/games/hop-kingdom/quest';
import { RULES } from '../../apps/web/src/games/hop-kingdom/rules';
describe('Hop Kingdom campaign', () => {
  it('steers early and collects a held coin lane only once', () => {
    const q = new Quest(() => 0.9);
    q.number = 4;
    q.tick(0);
    const t = q.target!;
    expect(t.lane).toBe(1);
    expect(q.move('dodge', 'left')).toBeNull();
    expect(q.steering).toBe(-1);
    expect(q.tick(t.impactTimeMs - 500, 'left')).toBeNull();
    expect(q.tick(t.impactTimeMs - 400, 'right')).toBeNull();
    expect(q.tick(t.impactTimeMs - 190, 'right')).toBe('hit');
    expect(q.state.coins).toBe(3);
    expect(q.tick(t.impactTimeMs, 'right')).toBeNull();
  });
  it('resolves a hit once, inside its timing window', () => {
    const q = new Quest(() => 0.51);
    q.tick(0);
    expect(q.move('punch')).toBeNull();
    q.tick(q.target!.impactTimeMs);
    expect(q.move('jump')).toBeNull();
    expect(q.move('punch')).toBe('punch');
    expect(q.tick(q.time + 134)).toBeNull();
    expect(q.state.score).toBe(0);
    expect(q.tick(q.time + 1)).toBe('hit');
    expect(q.move('punch')).toBeNull();
    expect(q.state.score).toBe(25);
  });
  it('activates a timed multiplier, enforces coin direction, and supports step alternatives', () => {
    const q = new Quest(() => 0.51);
    for (let i = 0; i < 11; i++) {
      q.tick(q.next);
      const t = q.target!;
      q.tick(t.impactTimeMs);
      if (t.kind === 'coin-trail')
        expect(q.move('dodge', t.lane === 1 ? 'left' : 'right')).toBeNull();
      const right = t.kind === 'coin-trail' ? t.lane === 1 : t.lane !== 1;
      expect(q.move('dodge', right ? 'right' : 'left')).toBe('dodge');
      expect(q.tick(q.time + 210)).toBe(i === 9 ? 'frenzy' : 'hit');
      if (i === 9) expect(q.state.frenzyRemainingMs).toBe(RULES.frenzyDurationMs);
    }
    expect(q.last).toBe('acorn-shell');
    expect(q.points).toBe(2 * RULES.pointsCubeOrShell);
    q.tick(q.time + 8100);
    expect(q.state.frenzyRemainingMs).toBe(0);
  });
  it('rejects stepping into the obstacle and does not damage a missed coin trail', () => {
    const q = new Quest(() => 0.9);
    q.tick(0);
    expect(q.target!.lane).toBe(1);
    q.tick(q.target!.impactTimeMs);
    expect(q.move('dodge', 'right')).toBeNull();
    expect(q.tick(q.time + 251)).toBe('miss');
    expect(q.state.hearts).toBe(4);
    q.number = 4;
    q.tick(q.next);
    expect(q.tick(q.target!.impactTimeMs + 251)).toBe('skip');
    expect(q.state.hearts).toBe(4);
  });
  it('honours a late jump through touchdown without a duplicate hit', () => {
    const q = new Quest(() => 0.51);
    q.number = 1;
    q.tick(0);
    q.tick(q.target!.impactTimeMs + 240);
    expect(q.move('jump')).toBe('jump');
    expect(q.move('punch')).toBeNull();
    expect(q.tick(q.time + 389)).toBeNull();
    expect(q.tick(q.time + 1)).toBe('hit');
    expect(q.tick(q.time + 1)).toBeNull();
    expect(q.state.hearts).toBe(5);
  });
  it('lets an early held dodge clear an obstacle without striking it', () => {
    const q = new Quest(() => 0.51);
    q.tick(0);
    const t = q.target!.impactTimeMs;
    q.tick(t - 600, 'left');
    expect(q.pending?.move).toBe('dodge');
    expect(q.tick(t - 390, 'left')).toBe('hit');
    expect(q.resolved).toBe('dodge');
    expect(q.lane).toBe(-1);
    expect(q.state.hearts).toBe(5);
  });
  it('finishes at the bell even after repeated misses', () => {
    const q = new Quest(() => 0.8);
    for (let t = 0; t <= duration; t += 50) q.tick(t);
    expect(q.state.hearts).toBe(0);
    expect(q.cue).toBe('RING THE BELL!');
    expect(q.target).toBeNull();
  });
});
