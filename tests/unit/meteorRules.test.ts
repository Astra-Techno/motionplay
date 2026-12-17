import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  MeteorRules,
  RULES,
  type Lane,
  type Meteor,
  type MeteorEvent,
  type PlayerPose,
} from '../../apps/web/src/games/meteor-dodge/rules';

const STAND: PlayerPose = { lane: 0, airborne: false, ducking: false };

/** A player who reacts when a meteor is `at` ms away and holds the pose for `hold` ms. */
function bot(at: number, hold: number): (m: Meteor | undefined) => PlayerPose {
  return (m) => {
    if (!m || m.arrivesIn > at || m.arrivesIn < at - hold) return STAND;
    const free = ([-1, 1, 0] as Lane[]).find((l) => !m.lanes.includes(l)) ?? 0;
    return {
      lane: m.kind === 'rock' ? free : 0,
      airborne: m.kind === 'low',
      ducking: m.kind === 'high',
    };
  };
}

function round(seed: number, pose: (m: Meteor | undefined) => PlayerPose, punch = false) {
  const rules = new MeteorRules(seededRandom(seed));
  const events: MeteorEvent[] = [];
  let smashed = 0;
  for (let t = 0; t < RULES.roundSeconds * 1000 && rules.shields > 0; t += 16) {
    const next = rules.meteors.find((m) => m.state === 'coming');
    events.push(...rules.update(16, pose(next)));
    if (punch && rules.attack()) smashed++;
  }
  const count = (type: MeteorEvent['type']) => events.filter((e) => e.type === type).length;
  return { rules, events, smashed, count };
}

describe('Meteor Dodge rules', () => {
  it('can always be played without a hit, also with short jumps and late reactions', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const player of [bot(300, 600), bot(500, 350), bot(30, 400)]) {
        const r = round(seed, (m) => player(m), true);
        expect(r.count('hit')).toBe(0);
        expect(r.count('avoided')).toBeGreaterThan(20);
        expect(r.smashed).toBeGreaterThan(2);
        expect(r.count('missed')).toBe(0);
      }
    }
  });

  it('ends for a player who does nothing, but not too fast', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const r = round(seed, () => STAND);
      expect(r.rules.shields).toBe(0);
      expect(r.count('hit')).toBe(RULES.shields);
      expect(r.count('launch')).toBeGreaterThanOrEqual(6);
    }
  });

  it('shows every kind once first, warns once each, and never three of a kind in a row', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = round(seed, bot(300, 600));
      const kinds = r.events.filter((e) => e.type === 'launch').map((e) => e.meteor.kind);
      expect(kinds.slice(0, 4)).toEqual(['rock', 'low', 'high', 'crystal']);
      for (let i = 2; i < kinds.length; i++) {
        expect(new Set(kinds.slice(i - 2, i + 1)).size).toBeGreaterThan(1);
      }
      const warned = r.events.filter((e) => e.type === 'warn').map((e) => e.meteor.id);
      expect(new Set(warned).size).toBe(warned.length);
    }
  });

  it('needs the right move: ducking does not help against a low one', () => {
    const r = round(1, (m) => ({ ...STAND, ducking: m?.kind === 'low' }));
    expect(r.events.some((e) => e.type === 'hit' && e.meteor.kind === 'low')).toBe(true);
  });

  it('smashes crystals only in reach, and starts fresh after a reset', () => {
    const rules = new MeteorRules(seededRandom(2));
    const play = bot(300, 600);
    while (!rules.meteors.some((m) => m.kind === 'crystal')) {
      rules.update(16, play(rules.meteors.find((m) => m.state === 'coming')));
    }
    expect(rules.attack()).toBeNull(); // still far away
    const crystal = rules.meteors.find((m) => m.kind === 'crystal')!;
    while (crystal.arrivesIn > RULES.smashFromMs) rules.update(16, STAND);
    expect(rules.attack()).toBe(crystal);
    expect(rules.attack()).toBeNull();
    rules.shields = 1;
    rules.reset();
    expect([rules.shields, rules.meteors.length]).toEqual([RULES.shields, 0]);
  });
});
