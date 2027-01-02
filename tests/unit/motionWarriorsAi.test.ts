import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY_PROFILES,
  aiDecide,
  createAi,
  createSeededRandom,
  eased,
  observePlayerGesture,
  profileFor,
  type AiState,
} from '../../apps/web/src/games/motion-warriors/ai';
import {
  applyGesture,
  createMatch,
  markTelegraph,
  pauseMatch,
  tick,
  type CombatState,
} from '../../apps/web/src/games/motion-warriors/combat';
import type { Difficulty, GestureKind } from '../../apps/web/src/games/motion-warriors/types';

const T0 = 10_000;
const STEP = 100;

interface SimResult {
  match: CombatState;
  ai: AiState;
  gestures: { atMs: number; gesture: GestureKind; accepted: boolean; guardRaise: boolean }[];
  telegraphs: { atMs: number; gesture: GestureKind }[];
  /** Cumulative health removed from the player (survives round resets). */
  damageToPlayer: number;
}

/**
 * Run the rival AI against a passive player for `seconds` of game time,
 * driving combat exactly as the game loop would.
 */
function simulate(
  difficulty: Difficulty,
  seed: number,
  seconds: number,
  options: { playerScript?: (match: CombatState, now: number) => CombatState } = {},
): SimResult {
  let match = createMatch('agni', 'cyber', T0, { roundSeconds: 600 });
  let ai = createAi(difficulty, seed);
  const random = createSeededRandom(seed);
  const gestures: SimResult['gestures'] = [];
  const telegraphs: SimResult['telegraphs'] = [];
  let damageToPlayer = 0;
  let telegraphing: GestureKind | null = null;
  for (let now = T0; now <= T0 + seconds * 1000; now += STEP) {
    match = tick(match, now);
    if (options.playerScript) match = options.playerScript(match, now);
    const decision = aiDecide(ai, match, now, random);
    ai = decision.ai;
    if (decision.telegraph && decision.telegraphGesture) {
      if (telegraphing !== decision.telegraphGesture) {
        telegraphs.push({ atMs: now, gesture: decision.telegraphGesture });
        match = markTelegraph(match, 'rival', decision.telegraphGesture, now);
      }
      telegraphing = decision.telegraphGesture;
    } else {
      telegraphing = null;
    }
    if (decision.gesture) {
      const before = match;
      match = applyGesture(match, 'rival', decision.gesture, now, {
        damageScale: profileFor(difficulty).damageScale,
      });
      damageToPlayer += Math.max(0, before.player.health - match.player.health);
      gestures.push({
        atMs: now,
        gesture: decision.gesture,
        accepted: match !== before,
        guardRaise: decision.gesture === 'guard' && before.rival.action !== 'guard',
      });
    }
  }
  return { match, ai, gestures, telegraphs, damageToPlayer };
}

const attacksOf = (r: SimResult) =>
  r.gestures.filter(
    (g) =>
      g.accepted &&
      (g.gesture === 'punch-left' || g.gesture === 'punch-right' || g.gesture === 'power'),
  );

describe('Motion Warriors AI: profiles', () => {
  it('difficulty table is ordered kids < beginner < normal < hard < master', () => {
    const order: Difficulty[] = ['kids', 'beginner', 'normal', 'hard', 'master'];
    for (let i = 1; i < order.length; i++) {
      const easier = DIFFICULTY_PROFILES[order[i - 1]!];
      const harder = DIFFICULTY_PROFILES[order[i]!];
      expect(harder.reactionMs).toBeLessThan(easier.reactionMs);
      expect(harder.telegraphMs).toBeLessThan(easier.telegraphMs);
      expect(harder.attackIntervalMs[0]).toBeLessThan(easier.attackIntervalMs[0]);
      expect(harder.attackIntervalMs[1]).toBeLessThan(easier.attackIntervalMs[1]);
      expect(harder.aggression).toBeGreaterThan(easier.aggression);
      expect(harder.guardChance).toBeGreaterThan(easier.guardChance);
      expect(harder.dodgeChance).toBeGreaterThan(easier.dodgeChance);
      expect(harder.powerUseChance).toBeGreaterThan(easier.powerUseChance);
      expect(harder.mistakeChance).toBeLessThan(easier.mistakeChance);
      expect(harder.damageScale).toBeGreaterThan(easier.damageScale);
    }
  });

  it('seeded RNG is deterministic and in [0, 1)', () => {
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);
    const seqA = Array.from({ length: 100 }, () => a());
    const seqB = Array.from({ length: 100 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(Math.min(...seqA)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...seqA)).toBeLessThan(1);
    const c = createSeededRandom(43);
    expect(Array.from({ length: 5 }, () => c())).not.toEqual(seqA.slice(0, 5));
  });
});

describe('Motion Warriors AI: determinism', () => {
  it('same seed and same inputs produce the same decisions', () => {
    const first = simulate('normal', 7, 60);
    const second = simulate('normal', 7, 60);
    expect(second.gestures).toEqual(first.gestures);
    expect(second.telegraphs).toEqual(first.telegraphs);
    expect(second.match.player.health).toBe(first.match.player.health);
  });

  it('different seeds produce different fights', () => {
    const a = simulate('normal', 7, 60);
    const b = simulate('normal', 99, 60);
    expect(b.gestures).not.toEqual(a.gestures);
  });

  it('works with the internal seeded RNG when no random fn is passed', () => {
    const run = () => {
      let match = createMatch('agni', 'cyber', T0, { roundSeconds: 600 });
      let ai = createAi('hard', 1234);
      const out: (GestureKind | null)[] = [];
      for (let now = T0; now <= T0 + 30_000; now += STEP) {
        match = tick(match, now);
        const d = aiDecide(ai, match, now);
        ai = d.ai;
        out.push(d.gesture);
        if (d.gesture) match = applyGesture(match, 'rival', d.gesture, now);
      }
      return out;
    };
    expect(run()).toEqual(run());
    expect(run().some((g) => g === 'punch-left' || g === 'punch-right')).toBe(true);
  });
});

describe('Motion Warriors AI: telegraphs and phase safety', () => {
  it('every attack is preceded by a telegraph of the profile duration', () => {
    for (const difficulty of ['kids', 'normal', 'master'] as Difficulty[]) {
      const r = simulate(difficulty, 5, 90);
      const profile = profileFor(difficulty);
      expect(attacksOf(r).length).toBeGreaterThan(3);
      for (const attack of attacksOf(r)) {
        const prior = [...r.telegraphs].reverse().find((t) => t.atMs <= attack.atMs);
        expect(prior, `${difficulty} attack at ${attack.atMs} had no telegraph`).toBeDefined();
        const minimum =
          attack.gesture === 'power'
            ? profile.telegraphMs
            : Math.max(200, profile.telegraphMs * 0.5);
        // One simulation step of slack for frame quantisation.
        expect(attack.atMs - prior!.atMs).toBeGreaterThanOrEqual(minimum - STEP);
      }
    }
  });

  it('power attacks specifically telegraph for the full profile duration', () => {
    // Master with a charged meter uses power often; run several seeds.
    let sawPower = false;
    for (let seed = 1; seed <= 6 && !sawPower; seed++) {
      const r = simulate('master', seed, 120);
      for (const attack of attacksOf(r).filter((g) => g.gesture === 'power')) {
        sawPower = true;
        const prior = [...r.telegraphs]
          .reverse()
          .find((t) => t.gesture === 'power' && t.atMs <= attack.atMs);
        expect(prior).toBeDefined();
        expect(attack.atMs - prior!.atMs).toBeGreaterThanOrEqual(
          profileFor('master').telegraphMs - STEP,
        );
      }
    }
    expect(sawPower).toBe(true);
  });

  it('never decides a gesture while paused, in round-end or match-end', () => {
    let match = createMatch('agni', 'cyber', T0);
    let ai = createAi('master', 3);
    const random = createSeededRandom(3);
    // Warm up into the fight.
    for (let now = T0; now <= T0 + 3000; now += STEP) {
      match = tick(match, now);
      const d = aiDecide(ai, match, now, random);
      ai = d.ai;
      if (d.gesture) match = applyGesture(match, 'rival', d.gesture, now);
    }
    const paused = pauseMatch(match, T0 + 3000);
    for (let now = T0 + 3100; now <= T0 + 20_000; now += STEP) {
      const d = aiDecide(ai, paused, now, random);
      ai = d.ai;
      expect(d.gesture).toBeNull();
      expect(d.telegraph ?? false).toBe(false);
    }
    // Round-end / match-end states.
    const deadly = applyGesture(
      createMatch('agni', 'cyber', T0, { attacks: { 'punch-left': { damage: 200 } } }),
      'player',
      'punch-left',
      T0,
    );
    expect(deadly.phase).toBe('round-end');
    expect(aiDecide(ai, deadly, T0 + 100, random).gesture).toBeNull();
    const ended = { ...deadly, phase: 'match-end' as const };
    expect(aiDecide(ai, ended, T0 + 100, random).gesture).toBeNull();
    const intro = { ...match, phase: 'intro' as const };
    expect(aiDecide(ai, intro, T0 + 100, random).gesture).toBeNull();
  });

  it('does not attack instantly on the first frame', () => {
    const match = createMatch('agni', 'cyber', T0);
    const d = aiDecide(createAi('master', 1), match, T0, createSeededRandom(1));
    expect(d.gesture).toBeNull();
    expect(d.ai.nextAttackMs).toBeGreaterThan(T0);
  });
});

describe('Motion Warriors AI: difficulty in simulation', () => {
  it('kids attacks far less often and deals far less damage than master', () => {
    const totals = (difficulty: Difficulty) => {
      let attacks = 0;
      let damage = 0;
      for (let seed = 1; seed <= 5; seed++) {
        const r = simulate(difficulty, seed, 60);
        attacks += attacksOf(r).length;
        damage += r.damageToPlayer;
      }
      return { attacks, damage };
    };
    const kids = totals('kids');
    const master = totals('master');
    expect(kids.attacks).toBeGreaterThan(0);
    expect(master.attacks).toBeGreaterThan(kids.attacks * 2);
    expect(master.damage).toBeGreaterThan(kids.damage * 2);
  });

  it('master defends against a punching player far more than kids', () => {
    const defences = (difficulty: Difficulty) => {
      let count = 0;
      for (let seed = 1; seed <= 5; seed++) {
        let lastPunch = 0;
        const r = simulate(difficulty, seed, 60, {
          playerScript: (match, now) => {
            if (now - lastPunch >= 1500 && match.phase === 'fighting') {
              lastPunch = now;
              return applyGesture(match, 'player', 'punch-left', now, { damageScale: 0.1 });
            }
            return match;
          },
        });
        count += r.gestures.filter(
          (g) =>
            g.accepted && (g.guardRaise || g.gesture.startsWith('dodge') || g.gesture === 'duck'),
        ).length;
      }
      return count;
    };
    expect(defences('master')).toBeGreaterThan(defences('kids'));
  });
});

describe('Motion Warriors AI: adaptation', () => {
  it('observePlayerGesture records recent gestures and counts', () => {
    let ai = createAi('master', 1);
    for (let i = 0; i < 4; i++) ai = observePlayerGesture(ai, 'punch-left');
    expect(ai.opponentGestureCounts['punch-left']).toBe(4);
    expect(ai.recentOpponentGestures).toEqual([
      'punch-left',
      'punch-left',
      'punch-left',
      'punch-left',
    ]);
  });

  it('master adapts to a repeated punch: defends the correct side more often', () => {
    const correctDefences = (adapted: boolean) => {
      let correct = 0;
      let trials = 0;
      for (let seed = 1; seed <= 40; seed++) {
        let match = createMatch('agni', 'cyber', T0, { roundSeconds: 600 });
        let ai = createAi('master', seed);
        if (adapted) {
          for (let i = 0; i < 5; i++) ai = observePlayerGesture(ai, 'punch-left');
        }
        const random = createSeededRandom(seed * 31);
        // Player telegraphs and throws punch-left; watch the AI reaction.
        match = markTelegraph(match, 'player', 'punch-left', T0);
        let reacted: GestureKind | null = null;
        for (let now = T0; now <= T0 + 2000 && reacted === null; now += STEP) {
          match = tick(match, now);
          const d = aiDecide(ai, match, now, random);
          ai = d.ai;
          if (d.gesture && d.gesture !== 'charge') reacted = d.gesture;
          if (d.gesture) match = applyGesture(match, 'rival', d.gesture, now);
        }
        trials++;
        if (reacted === 'dodge-left' || reacted === 'guard' || reacted === 'duck') correct++;
      }
      return correct / trials;
    };
    expect(correctDefences(true)).toBeGreaterThan(correctDefences(false));
  });
});

describe('Motion Warriors AI: AI vs AI', () => {
  it('a full seeded AI-vs-AI match completes with a winner', () => {
    let match = createMatch('agni', 'titan', T0);
    let playerAi = createAi('normal', 11, 'player');
    let rivalAi = createAi('normal', 22, 'rival');
    const playerRandom = createSeededRandom(11);
    const rivalRandom = createSeededRandom(22);
    let now = T0;
    // Cap at 10 minutes of game time: best-of-three 60s rounds must finish.
    while (match.phase !== 'match-end' && now <= T0 + 600_000) {
      match = tick(match, now);
      for (const side of ['player', 'rival'] as const) {
        const ai = side === 'player' ? playerAi : rivalAi;
        const d = aiDecide(ai, match, now, side === 'player' ? playerRandom : rivalRandom);
        if (side === 'player') playerAi = d.ai;
        else rivalAi = d.ai;
        if (d.telegraph && d.telegraphGesture) {
          match = markTelegraph(match, side, d.telegraphGesture, now);
        }
        if (d.gesture) {
          match = applyGesture(match, side, d.gesture, now, {
            damageScale: profileFor('normal').damageScale,
          });
        }
      }
      now += STEP;
    }
    expect(match.phase).toBe('match-end');
    expect(match.winner === 'player' || match.winner === 'rival').toBe(true);
    const winnerRounds = match.winner === 'player' ? match.player.roundsWon : match.rival.roundsWon;
    expect(winnerRounds).toBe(2);
    expect(playerAi.attacksDecided + rivalAi.attacksDecided).toBeGreaterThan(10);
  });

  it('kids vs kids also completes (no stalls at the slowest difficulty)', () => {
    let match = createMatch('cyber', 'agni', T0);
    let a = createAi('kids', 5, 'player');
    let b = createAi('kids', 6, 'rival');
    const ra = createSeededRandom(5);
    const rb = createSeededRandom(6);
    let now = T0;
    while (match.phase !== 'match-end' && now <= T0 + 900_000) {
      match = tick(match, now);
      const da = aiDecide(a, match, now, ra);
      a = da.ai;
      if (da.gesture) match = applyGesture(match, 'player', da.gesture, now);
      const db = aiDecide(b, match, now, rb);
      b = db.ai;
      if (db.gesture) match = applyGesture(match, 'rival', db.gesture, now);
      now += STEP;
    }
    expect(match.phase).toBe('match-end');
  });
});

describe('a rival for somebody who asked for it easier', () => {
  const plain = profileFor('normal');
  it('warns longer and rests longer, and is otherwise the same', () => {
    expect(eased(plain, { slower: false, longerWindows: false })).toBe(plain);
    const calm = eased(plain, { slower: true, longerWindows: true });
    expect(calm.telegraphMs).toBeGreaterThan(plain.telegraphMs * 1.4);
    expect(calm.attackIntervalMs[0]).toBeGreaterThan(plain.attackIntervalMs[0] * 1.3);
    expect({ ...calm, telegraphMs: 0, reactionMs: 0, attackIntervalMs: 0 }).toEqual({
      ...plain,
      telegraphMs: 0,
      reactionMs: 0,
      attackIntervalMs: 0,
    });
  });
  it('strikes less often in the same time', () => {
    const blows = (ease?: { slower: boolean; longerWindows: boolean }): number => {
      let ai: AiState = { ...createAi('normal', 7), ...(ease ? { ease } : {}) };
      let match = createMatch('agni', 'cyber', T0, { roundSeconds: 600 });
      let n = 0;
      for (let now = T0; now < T0 + 40_000; now += STEP) {
        match = tick(match, now);
        const d = aiDecide(ai, match, now);
        ai = d.ai;
        if (d.gesture && /punch|power/.test(d.gesture)) n++;
      }
      return n;
    };
    expect(blows({ slower: true, longerWindows: true })).toBeLessThan(blows());
  });
});
