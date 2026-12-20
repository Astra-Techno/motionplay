import { describe, expect, it } from 'vitest';
import { Run, distanceAt } from '../../apps/web/src/games/jungle-guardians/runner';
import { selectHatchling } from '../../apps/web/src/games/jungle-guardians/rules';
describe('trail collisions', () => {
  it.each([
    ['jump', 'log'],
    ['duck', 'vine'],
    ['kick', 'gem'],
    ['punch', 'gem'],
  ] as const)('%s clears %s', (move, kind) => {
    const r = new Run(() => 0.4);
    r.items = [{ at: distanceAt(0.48), kind, lane: 0, id: 999, done: false }];
    r.act(move);
    const events = r.tick(600);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ points: 25, miss: false, broken: kind === 'gem' });
  });
  it('allows lane changes instead of jumps', () => {
    const r = new Run(() => 0.4);
    r.items = [{ at: distanceAt(0.48), kind: 'log', lane: 0, id: 999, done: false }];
    r.act('left');
    expect(r.tick(800)).toEqual([]);
  });
  it('requires contact for a smash', () => {
    const r = new Run(() => 0.4);
    r.items = [{ at: distanceAt(1), kind: 'gem', lane: 0, id: 999, done: false }];
    r.act('punch');
    expect(r.tick(1050)[0]?.miss).toBe(true);
  });
  it('multiplies the tenth pickup', () => {
    const r = new Run(() => 0.4);
    r.chain = 9;
    r.act('right');
    expect(r.tick(1600)[0]?.points).toBe(30);
  });
  it('rewards fruit collection with better odds of Dino', () => {
    expect(selectHatchling(0.86, () => 0.4)).toBe('dino');
    expect(selectHatchling(0.1, () => 0.4)).toBe('tara');
  });
});
