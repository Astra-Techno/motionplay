import { describe, expect, it } from 'vitest';
import { Fireworks, calm, lite, seeded } from '../../apps/web/src/games/skybound/fireworks';

function run(options = calm, seconds = 20) {
  const sky = new Fireworks(seeded(7), options);
  let most = 0;
  for (let t = 0; t < seconds; t += 1 / 30) {
    sky.step(1 / 30);
    most = Math.max(most, sky.sparks.length);
  }
  return { sky, most };
}

describe('party fireworks', () => {
  it('keeps bursts in the sky and caps how many sparks there are', () => {
    const { most } = run();
    expect(most).toBeGreaterThan(20);
    expect(most).toBeLessThanOrEqual(calm.sparks * calm.most);
  });
  it('uses fewer sparks on the TV setting', () => {
    expect(run(lite).most).toBeLessThan(run(calm).most);
  });
  it('fades softly: no spark jumps to full brightness', () => {
    const sky = new Fireworks(seeded(3), calm);
    sky.burst(0.5, 0.2);
    sky.step(1 / 30);
    for (const s of sky.sparks) expect(Fireworks.glow(s)).toBeLessThan(0.5);
  });
  it('repeats the same show for the same seed', () => {
    const a = run(calm, 5).sky.sparks.map((s) => s.x.toFixed(5));
    const b = run(calm, 5).sky.sparks.map((s) => s.x.toFixed(5));
    expect(a).toEqual(b);
  });
  it('lets every spark burn out', () => {
    const sky = new Fireworks(seeded(1), { ...calm, every: 1e9 });
    sky.burst(0.5, 0.2);
    for (let t = 0; t < 5; t += 0.05) sky.step(0.05);
    expect(sky.sparks).toHaveLength(0);
  });
});
