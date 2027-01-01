import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COMBAT_CONFIG,
  applyGesture,
  createMatch,
  defenceScaleFor,
  markTelegraph,
  maxHealthFor,
  pauseMatch,
  powerScaleFor,
  rematch,
  resumeMatch,
  setCharge,
  setGuard,
  speedScaleFor,
  tick,
  type CombatState,
} from '../../apps/web/src/games/motion-warriors/combat';
import { fighterById } from '../../apps/web/src/games/motion-warriors/types';

const T0 = 10_000;
/** Agni (player) vs Cyber (rival) unless a test says otherwise. */
const match = (now = T0) => createMatch('agni', 'cyber', now);

/** Charge a fighter's special meter by holding charge through ticks. */
function chargeTo(state: CombatState, side: 'player' | 'rival', fromMs: number, ms: number) {
  let s = setCharge(state, side, true, fromMs);
  s = tick(s, fromMs + ms);
  return setCharge(s, side, false, fromMs + ms);
}

describe('Motion Warriors combat: match setup', () => {
  it('starts fighting with a 60s round clock and full meters', () => {
    const s = match();
    expect(s.phase).toBe('fighting');
    expect(s.round).toBe(1);
    expect(s.roundEndsAtMs).toBe(T0 + 60_000);
    expect(s.winner).toBeNull();
    expect(s.player.stamina).toBe(100);
    expect(s.player.guardMeter).toBe(100);
    expect(s.player.special).toBe(0);
    expect(s.events).toEqual([]);
  });

  it('scales health from the fighter health stat, capped at 100', () => {
    expect(maxHealthFor(fighterById('titan'))).toBe(100);
    expect(maxHealthFor(fighterById('agni'))).toBe(90);
    expect(createMatch('titan', 'agni', T0).player.health).toBe(100);
    expect(createMatch('titan', 'agni', T0).rival.health).toBe(90);
  });

  it('config defaults match the design numbers', () => {
    expect(DEFAULT_COMBAT_CONFIG.roundSeconds).toBe(60);
    expect(DEFAULT_COMBAT_CONFIG.roundsToWin).toBe(2);
    expect(DEFAULT_COMBAT_CONFIG.attacks['punch-left'].damage).toBe(6);
    expect(DEFAULT_COMBAT_CONFIG.attacks.power.damage).toBe(18);
    expect(DEFAULT_COMBAT_CONFIG.chipDamage).toBe(1);
    expect(DEFAULT_COMBAT_CONFIG.specialCostPower).toBe(50);
    expect(DEFAULT_COMBAT_CONFIG.perfectDodgeWindowMs).toBe(250);
  });

  it('accepts config overrides including nested attack fields', () => {
    const s = createMatch('agni', 'cyber', T0, {
      roundSeconds: 30,
      attacks: { power: { damage: 30 } },
    });
    expect(s.roundEndsAtMs).toBe(T0 + 30_000);
    expect(s.config.attacks.power.damage).toBe(30);
    expect(s.config.attacks.power.telegraphMs).toBe(
      DEFAULT_COMBAT_CONFIG.attacks.power.telegraphMs,
    );
  });

  it('is immutable: applying a gesture does not mutate the input', () => {
    const s = match();
    const frozen = JSON.stringify(s);
    const next = applyGesture(s, 'player', 'punch-left', T0);
    expect(next).not.toBe(s);
    expect(JSON.stringify(s)).toBe(frozen);
    expect(next.rival.health).toBeLessThan(s.rival.health);
  });
});

describe('Motion Warriors combat: punches and scaling', () => {
  it('a clean punch deals power/defence-scaled damage and builds combo/special', () => {
    const s = applyGesture(match(), 'player', 'punch-left', T0);
    const expected =
      Math.round(
        6 * powerScaleFor(fighterById('agni')) * defenceScaleFor(fighterById('cyber')) * 10,
      ) / 10;
    expect(s.rival.health).toBeCloseTo(90 - expected, 5);
    expect(s.rival.action).toBe('hit');
    expect(s.player.action).toBe('punch-left');
    expect(s.player.combo).toBe(1);
    expect(s.player.bestCombo).toBe(1);
    expect(s.player.hitsLanded).toBe(1);
    expect(s.player.special).toBe(DEFAULT_COMBAT_CONFIG.specialGainHitDealt);
    expect(s.rival.special).toBe(DEFAULT_COMBAT_CONFIG.specialGainHitTaken);
    expect(s.player.stamina).toBe(100 - DEFAULT_COMBAT_CONFIG.attacks['punch-left'].staminaCost);
    expect(s.events.map((e) => e.kind)).toEqual(['attack', 'hit']);
  });

  it('Titan punches harder and recovers slower than Cyber', () => {
    const titan = applyGesture(createMatch('titan', 'agni', T0), 'player', 'punch-left', T0);
    const cyber = applyGesture(createMatch('cyber', 'agni', T0), 'player', 'punch-left', T0);
    expect(titan.rival.health).toBeLessThan(cyber.rival.health);
    expect(speedScaleFor(fighterById('titan'))).toBeGreaterThan(
      speedScaleFor(fighterById('cyber')),
    );
    expect(titan.player.actionUntilMs).toBeGreaterThan(cyber.player.actionUntilMs);
  });

  it('damageScale multiplies outgoing damage (AI difficulty)', () => {
    const normal = applyGesture(match(), 'rival', 'punch-left', T0);
    const scaled = applyGesture(match(), 'rival', 'punch-left', T0, { damageScale: 0.5 });
    expect(90 - scaled.player.health).toBeCloseTo((90 - normal.player.health) / 2, 0);
  });

  it('rejects attacks during recovery and on cooldown', () => {
    const s = applyGesture(match(), 'player', 'punch-left', T0);
    // Still recovering.
    expect(applyGesture(s, 'player', 'punch-right', T0 + 100)).toBe(s);
    // Recovered (350ms * Agni speed scale 0.87) but inside the scaled
    // 450ms cooldown (which ends around T0 + 392).
    const recovered = tick(s, T0 + 350);
    expect(recovered.player.action).toBe('idle');
    expect(applyGesture(recovered, 'player', 'punch-right', T0 + 350)).toBe(recovered);
    // Cooldown over: the next punch lands and extends the combo.
    const second = applyGesture(tick(recovered, T0 + 600), 'player', 'punch-right', T0 + 600);
    expect(second.player.combo).toBe(2);
    expect(second.player.bestCombo).toBe(2);
  });

  it('taking a clean hit resets the victim combo; combo lapses with time', () => {
    let s = applyGesture(match(), 'player', 'punch-left', T0);
    s = tick(s, T0 + 600);
    s = applyGesture(s, 'rival', 'punch-left', T0 + 600);
    expect(s.player.combo).toBe(0);
    expect(s.player.bestCombo).toBe(1);

    let t = applyGesture(match(), 'player', 'punch-left', T0);
    t = tick(t, T0 + DEFAULT_COMBAT_CONFIG.comboWindowMs + 1);
    expect(t.player.combo).toBe(0);
    expect(t.player.bestCombo).toBe(1);
  });
});

describe('Motion Warriors combat: guard, chip and guard break', () => {
  it('guard blocks a punch for chip damage and drains the guard meter', () => {
    let s = setGuard(match(), 'rival', true, T0);
    expect(s.rival.action).toBe('guard');
    s = applyGesture(s, 'player', 'punch-left', T0 + 100);
    expect(s.rival.health).toBe(90 - DEFAULT_COMBAT_CONFIG.chipDamage);
    expect(s.rival.guardMeter).toBeLessThan(100);
    expect(s.rival.hitsBlocked).toBe(1);
    expect(s.rival.action).toBe('blocked');
    expect(s.player.combo).toBe(0);
    expect(s.events.at(-1)).toMatchObject({ kind: 'blocked', side: 'rival', damage: 1 });
  });

  it('guard held via applyGesture toggles off on repeat', () => {
    let s = applyGesture(match(), 'player', 'guard', T0);
    expect(s.player.action).toBe('guard');
    s = applyGesture(s, 'player', 'guard', T0 + 100);
    expect(s.player.action).toBe('idle');
  });

  it('holding guard slowly drains the meter; releasing lets it regen', () => {
    let s = setGuard(match(), 'player', true, T0);
    s = tick(s, T0 + 2000);
    expect(s.player.guardMeter).toBeLessThan(100);
    const drained = s.player.guardMeter;
    s = setGuard(s, 'player', false, T0 + 2000);
    s = tick(s, T0 + 4000);
    expect(s.player.guardMeter).toBeGreaterThan(drained);
  });

  it('emptying the guard meter breaks the guard and stuns', () => {
    // Weak guard meter via a custom config: one blocked power breaks it.
    let s = createMatch('agni', 'cyber', T0, {
      attacks: { power: { guardDrain: 200 } },
    });
    s = chargeTo(s, 'player', T0, 3000);
    expect(s.player.special).toBeGreaterThanOrEqual(50);
    s = setGuard(s, 'rival', true, T0 + 3000);
    s = applyGesture(s, 'player', 'power', T0 + 3100);
    expect(s.rival.guardMeter).toBe(0);
    expect(s.rival.action).toBe('hit');
    expect(s.rival.actionUntilMs).toBe(T0 + 3100 + DEFAULT_COMBAT_CONFIG.guardBreakStunMs);
    // Cannot re-guard with an empty meter even after the stun.
    const after = tick(s, T0 + 3100 + DEFAULT_COMBAT_CONFIG.guardBreakStunMs + 1);
    expect(setGuard(after, 'rival', true, T0 + 4100)).toBe(after);
  });

  it('repeated blocked punches eventually break the guard', () => {
    let s = match();
    let now = T0;
    for (let i = 0; i < 12 && s.rival.action !== 'hit'; i++) {
      s = setGuard(s, 'rival', true, now);
      s = applyGesture(s, 'player', 'punch-left', now);
      now += 700;
      s = tick(s, now);
    }
    expect(s.rival.guardMeter).toBe(0);
    expect(s.rival.hitsBlocked).toBeGreaterThan(3);
  });
});

describe('Motion Warriors combat: dodge, duck, perfect dodge', () => {
  it('dodge-left evades punch-left; the wrong side is hit', () => {
    let s = applyGesture(match(), 'rival', 'dodge-left', T0);
    s = applyGesture(s, 'player', 'punch-left', T0 + 400);
    expect(s.rival.health).toBe(90);
    expect(s.events.at(-1)?.kind).toBe('dodged');

    let t = applyGesture(match(), 'rival', 'dodge-right', T0);
    t = applyGesture(t, 'player', 'punch-left', T0 + 400);
    expect(t.rival.health).toBeLessThan(90);
    expect(t.events.at(-1)?.kind).toBe('hit');
  });

  it('duck evades punches but not power; either dodge evades power', () => {
    let s = chargeTo(match(), 'player', T0, 3000);
    s = applyGesture(s, 'rival', 'duck', T0 + 3000);
    s = applyGesture(s, 'player', 'power', T0 + 3400);
    expect(s.rival.health).toBeLessThan(90);

    let t = chargeTo(match(), 'player', T0, 3000);
    t = applyGesture(t, 'rival', 'dodge-right', T0 + 3000);
    t = applyGesture(t, 'player', 'power', T0 + 3400);
    expect(t.rival.health).toBe(90);

    let u = applyGesture(match(), 'rival', 'duck', T0);
    u = applyGesture(u, 'player', 'punch-right', T0 + 400);
    expect(u.rival.health).toBe(90);
  });

  it('a just-in-time dodge is perfect and grants extra special', () => {
    let s = applyGesture(match(), 'rival', 'dodge-left', T0 + 1000);
    s = applyGesture(s, 'player', 'punch-left', T0 + 1100); // 100ms after dodge start
    expect(s.events.at(-1)?.kind).toBe('perfect-dodge');
    expect(s.rival.perfectDodges).toBe(1);
    expect(s.rival.special).toBe(DEFAULT_COMBAT_CONFIG.specialGainPerfectDodge);
  });

  it('a prompt dodge after a telegraph is perfect even if the hit lands later', () => {
    let s = markTelegraph(match(), 'player', 'power', T0);
    expect(s.events.at(-1)).toMatchObject({ kind: 'telegraph', side: 'player' });
    s = chargeTo(match(), 'player', T0, 3000);
    s = markTelegraph(s, 'player', 'power', T0 + 3000);
    s = applyGesture(s, 'rival', 'dodge-left', T0 + 3150); // 150ms after telegraph
    s = applyGesture(s, 'player', 'power', T0 + 3700); // lands 550ms after dodge start
    expect(s.rival.health).toBe(90);
    expect(s.events.at(-1)?.kind).toBe('perfect-dodge');
  });

  it('an early dodge is merely a dodge', () => {
    let s = applyGesture(match(), 'rival', 'dodge-left', T0);
    s = applyGesture(s, 'player', 'punch-left', T0 + 500);
    expect(s.events.at(-1)?.kind).toBe('dodged');
    expect(s.rival.special).toBe(DEFAULT_COMBAT_CONFIG.specialGainDodged);
    expect(s.rival.perfectDodges).toBe(0);
  });

  it('dodging costs stamina and expires back to idle', () => {
    let s = applyGesture(match(), 'player', 'dodge-right', T0);
    expect(s.player.stamina).toBe(100 - DEFAULT_COMBAT_CONFIG.dodgeStaminaCost);
    s = tick(s, T0 + DEFAULT_COMBAT_CONFIG.dodgeDurationMs + 1);
    expect(s.player.action).toBe('idle');
  });
});

describe('Motion Warriors combat: stamina', () => {
  it('insufficient stamina means no attack', () => {
    let s = createMatch('agni', 'cyber', T0, {
      attacks: { 'punch-left': { staminaCost: 60 } },
    });
    s = applyGesture(s, 'player', 'punch-left', T0);
    expect(s.player.stamina).toBe(40);
    const tired = tick(s, T0 + 500);
    expect(applyGesture(tired, 'player', 'punch-left', T0 + 500)).toBe(tired);
  });

  it('stamina regenerates over time, slower while guarding', () => {
    let s = applyGesture(match(), 'player', 'punch-left', T0);
    const spent = s.player.stamina;
    s = tick(s, T0 + 1000);
    expect(s.player.stamina).toBeGreaterThan(spent);

    const costly = () =>
      createMatch('agni', 'cyber', T0, { attacks: { 'punch-left': { staminaCost: 50 } } });
    let g = applyGesture(costly(), 'player', 'punch-left', T0);
    g = tick(g, T0 + 400);
    g = setGuard(g, 'player', true, T0 + 400);
    const before = g.player.stamina;
    g = tick(g, T0 + 1400);
    const guardRegen = g.player.stamina - before;

    let u = applyGesture(costly(), 'player', 'punch-left', T0);
    u = tick(u, T0 + 400);
    const uBefore = u.player.stamina;
    u = tick(u, T0 + 1400);
    expect(guardRegen).toBeLessThan(u.player.stamina - uBefore);
  });

  it('stamina and meters stay clamped to 0..100', () => {
    let s = applyGesture(match(), 'player', 'punch-left', T0);
    s = tick(s, T0 + 30_000);
    expect(s.player.stamina).toBe(100);
    expect(s.player.guardMeter).toBe(100);
  });
});

describe('Motion Warriors combat: charge and power', () => {
  it('charging builds special over time and drains stamina', () => {
    let s = setCharge(match(), 'player', true, T0);
    s = tick(s, T0 + 2000);
    expect(s.player.special).toBeCloseTo(DEFAULT_COMBAT_CONFIG.specialGainChargePerSecond * 2, 5);
    expect(s.player.stamina).toBeLessThan(100);
    expect(s.player.action).toBe('charge');
  });

  it('charge stops at a full meter', () => {
    let s = setCharge(match(), 'player', true, T0);
    for (let t = T0 + 1000; t <= T0 + 8000; t += 1000) s = tick(s, t);
    expect(s.player.special).toBe(100);
    expect(s.player.action).toBe('idle');
  });

  it('power needs 50 special and consumes it', () => {
    const s = match();
    expect(applyGesture(s, 'player', 'power', T0)).toBe(s);

    let charged = chargeTo(match(), 'player', T0, 3000);
    const before = charged.player.special;
    expect(before).toBeGreaterThanOrEqual(50);
    charged = applyGesture(charged, 'player', 'power', T0 + 3000);
    expect(charged.player.special).toBeCloseTo(before - 50, 5);
    expect(charged.player.action).toBe('power');
    expect(charged.events.map((e) => e.kind)).toContain('power');
    // 18 base damage scaled: a big chunk of Cyber's 90 health.
    expect(charged.rival.health).toBeLessThan(90 - 15);
  });

  it('being hit while charging interrupts the charge', () => {
    let s = setCharge(match(), 'player', true, T0);
    s = applyGesture(s, 'rival', 'punch-left', T0 + 100);
    expect(s.player.action).toBe('hit');
    expect(s.player.health).toBeLessThan(90);
  });
});

describe('Motion Warriors combat: rounds, timeout, best of three', () => {
  /** KO the rival with a custom huge-damage punch. */
  function koRival(state: CombatState, now: number): CombatState {
    return applyGesture(state, 'player', 'punch-left', now);
  }
  const deadly = () =>
    createMatch('agni', 'cyber', T0, { attacks: { 'punch-left': { damage: 200 } } });

  it('health reaching zero ends the round with victory/defeat actions', () => {
    const s = koRival(deadly(), T0);
    expect(s.phase).toBe('round-end');
    expect(s.winner).toBe('player');
    expect(s.player.roundsWon).toBe(1);
    expect(s.player.action).toBe('victory');
    expect(s.rival.action).toBe('defeat');
    expect(s.rival.health).toBe(0);
    expect(s.events.at(-1)?.kind).toBe('round-end');
    // No gestures land during round-end.
    expect(applyGesture(s, 'rival', 'punch-left', T0 + 100)).toBe(s);
  });

  it('tick after the round-end pause starts the next round, keeping roundsWon and special', () => {
    let s = chargeTo(deadly(), 'rival', T0, 2000);
    const rivalSpecial = s.rival.special;
    s = koRival(s, T0 + 2000);
    const early = tick(s, T0 + 2000 + 1000);
    expect(early.phase).toBe('round-end');
    s = tick(s, T0 + 2000 + DEFAULT_COMBAT_CONFIG.roundEndDelayMs);
    expect(s.phase).toBe('fighting');
    expect(s.round).toBe(2);
    expect(s.winner).toBeNull();
    expect(s.player.health).toBe(90);
    expect(s.rival.health).toBe(90);
    expect(s.player.stamina).toBe(100);
    expect(s.player.roundsWon).toBe(1);
    // Kept across rounds, plus the special gained from taking the KO hit.
    expect(s.rival.special).toBe(rivalSpecial + DEFAULT_COMBAT_CONFIG.specialGainHitTaken);
    expect(s.roundEndsAtMs).toBe(T0 + 2000 + DEFAULT_COMBAT_CONFIG.roundEndDelayMs + 60_000);
  });

  it('two round wins end the match', () => {
    let s = koRival(deadly(), T0);
    s = tick(s, T0 + DEFAULT_COMBAT_CONFIG.roundEndDelayMs);
    s = koRival(s, T0 + DEFAULT_COMBAT_CONFIG.roundEndDelayMs + 100);
    expect(s.phase).toBe('round-end');
    expect(s.player.roundsWon).toBe(2);
    s = tick(s, T0 + DEFAULT_COMBAT_CONFIG.roundEndDelayMs * 2 + 100);
    expect(s.phase).toBe('match-end');
    expect(s.winner).toBe('player');
    expect(s.events.at(-1)?.kind).toBe('match-end');
    expect(tick(s, T0 + 999_999)).toBe(s);
    expect(applyGesture(s, 'player', 'punch-left', T0 + 999_999)).toBe(s);
  });

  it('timeout: higher health fraction wins the round', () => {
    let s = applyGesture(match(), 'player', 'punch-left', T0);
    s = tick(s, T0 + 60_000);
    expect(s.phase).toBe('round-end');
    expect(s.winner).toBe('player');
    expect(s.player.roundsWon).toBe(1);
  });

  it('timeout with equal health fractions is a draw and replays the round', () => {
    // Titan 100/100 vs Agni 90/90: equal fractions despite different totals.
    let s = createMatch('titan', 'agni', T0);
    s = tick(s, T0 + 60_000);
    expect(s.phase).toBe('round-end');
    expect(s.winner).toBe('draw');
    expect(s.player.roundsWon).toBe(0);
    expect(s.rival.roundsWon).toBe(0);
    s = tick(s, T0 + 60_000 + DEFAULT_COMBAT_CONFIG.roundEndDelayMs);
    expect(s.phase).toBe('fighting');
    expect(s.round).toBe(1); // replayed, not advanced
    expect(s.winner).toBeNull();
  });

  it('a split match goes to a deciding third round', () => {
    const cfg = { attacks: { 'punch-left': { damage: 200 } } };
    let s = createMatch('agni', 'cyber', T0, cfg);
    s = applyGesture(s, 'player', 'punch-left', T0);
    s = tick(s, T0 + 2500);
    s = applyGesture(s, 'rival', 'punch-left', T0 + 2600);
    expect(s.rival.roundsWon).toBe(1);
    s = tick(s, T0 + 5100);
    expect(s.phase).toBe('fighting');
    expect(s.round).toBe(3);
    s = applyGesture(s, 'rival', 'punch-left', T0 + 5200);
    s = tick(s, T0 + 7700);
    expect(s.phase).toBe('match-end');
    expect(s.winner).toBe('rival');
  });
});

describe('Motion Warriors combat: pause safety and rematch', () => {
  it('while paused, gestures and ticks do nothing (no damage in tracking loss)', () => {
    let s = applyGesture(match(), 'player', 'punch-left', T0);
    s = pauseMatch(s, T0 + 1000);
    expect(s.phase).toBe('paused');
    expect(applyGesture(s, 'rival', 'punch-left', T0 + 5000)).toBe(s);
    expect(tick(s, T0 + 5000)).toBe(s);
    expect(setGuard(s, 'player', true, T0 + 5000)).toBe(s);
    expect(markTelegraph(s, 'rival', 'power', T0 + 5000)).toBe(s);
  });

  it('resume shifts the round clock so no time is lost', () => {
    let s = match();
    s = pauseMatch(s, T0 + 10_000);
    s = resumeMatch(s, T0 + 40_000); // 30s paused
    expect(s.phase).toBe('fighting');
    expect(s.roundEndsAtMs).toBe(T0 + 90_000);
    // 50s of fighting remain: still fighting at +80s, timeout at +90s.
    expect(tick(s, T0 + 80_000).phase).toBe('fighting');
    expect(tick(s, T0 + 90_000).phase).toBe('round-end');
  });

  it('pause during round-end resumes into round-end', () => {
    let s = createMatch('agni', 'cyber', T0, {
      attacks: { 'punch-left': { damage: 200 } },
    });
    s = applyGesture(s, 'player', 'punch-left', T0);
    s = pauseMatch(s, T0 + 1000);
    s = resumeMatch(s, T0 + 11_000);
    expect(s.phase).toBe('round-end');
    expect(tick(s, T0 + 11_000 + 1000).phase).toBe('round-end');
    expect(tick(s, T0 + 11_000 + 1500).phase).toBe('fighting');
  });

  it('pausing a finished match and resuming a live one are no-ops', () => {
    const s = match();
    expect(resumeMatch(s, T0)).toBe(s);
    const paused = pauseMatch(s, T0);
    expect(pauseMatch(paused, T0 + 1)).toBe(paused);
  });

  it('rematch is a fresh match with the same fighters and config', () => {
    let s = createMatch('titan', 'cyber', T0, { roundSeconds: 45 });
    s = applyGesture(s, 'player', 'punch-left', T0);
    const again = rematch(s, T0 + 5000);
    expect(again.phase).toBe('fighting');
    expect(again.round).toBe(1);
    expect(again.player.id).toBe('titan');
    expect(again.rival.id).toBe('cyber');
    expect(again.player.health).toBe(100);
    expect(again.rival.health).toBe(90);
    expect(again.player.roundsWon).toBe(0);
    expect(again.events).toEqual([]);
    expect(again.roundEndsAtMs).toBe(T0 + 5000 + 45_000);
  });
});

describe('Motion Warriors combat: events', () => {
  it('caps the event log at maxEvents, keeping the most recent', () => {
    let s = createMatch('agni', 'cyber', T0, { maxEvents: 10, roundSeconds: 600 });
    let now = T0;
    for (let i = 0; i < 20; i++) {
      s = applyGesture(s, i % 2 === 0 ? 'player' : 'rival', 'punch-left', now);
      now += 700;
      s = tick(s, now);
    }
    expect(s.events.length).toBe(10);
    expect(s.events.at(-1)!.atMs).toBeGreaterThan(s.events[0]!.atMs);
  });
});
