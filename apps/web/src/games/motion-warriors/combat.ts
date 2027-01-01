/**
 * Motion Warriors combat rules. Pure: no DOM, Vue, Babylon or kit imports,
 * time is injected as monotonic milliseconds, and every function returns a
 * new state instead of mutating its input (a rejected/no-op call returns the
 * input reference unchanged, so callers can cheaply detect "nothing happened").
 *
 * Design decisions other slices should know about:
 *
 * - `createMatch` starts straight in phase `'fighting'` with
 *   `roundEndsAtMs = nowMs + roundSeconds * 1000`. The intro/countdown is a
 *   presentation concern: show it before calling `createMatch`, or pause the
 *   fresh match. This keeps "no damage during tracking loss" trivially true:
 *   while paused, `applyGesture`/`tick`/`setGuard`/`setCharge` are no-ops.
 * - Attacks resolve instantly in `applyGesture` against the defender's
 *   current action. Telegraphs are announced ahead of time with
 *   `markTelegraph` (the AI does this) so the defender can react; the
 *   telegraph timestamp also feeds perfect-dodge timing.
 * - Guard and charge are *held* states. `applyGesture(state, side, 'guard')`
 *   starts guarding and applying it again stops (toggle, so a single
 *   gesture channel can drive it); `setGuard(state, side, held, nowMs)` is
 *   the explicit form for pose-held input. Same for `'charge'`/`setCharge`.
 *   Any other accepted gesture ends the held state. While held,
 *   `actionUntilMs` is parked far in the future and refreshed by `tick`;
 *   do not derive held-action progress from it.
 * - Dodge side naming: `dodge-left` evades `punch-left` (the punch arrives
 *   from the defender's right, so moving left leaves its line), and vice
 *   versa. Either dodge evades `power`; `duck` evades punches but not
 *   `power`. Guard blocks everything for chip damage plus guard-meter
 *   drain; emptying the meter breaks the guard.
 * - A dodge/duck is *perfect* when it began within
 *   `perfectDodgeWindowMs` before the attack lands (just-in-time), or
 *   within that window after the attacker's telegraph and is still active
 *   when the attack lands. Perfect dodges grant extra special meter.
 * - `winner` holds the *round* winner while phase is `'round-end'`
 *   (`'draw'` for a drawn round) and the match winner at `'match-end'`;
 *   it is `null` while fighting. `tick` moves `round-end` on after
 *   `roundEndDelayMs`: to `'match-end'` once a side has `roundsToWin`
 *   round wins, otherwise to the next round (health/stamina/guard reset,
 *   special meter and career stats kept). A drawn round is replayed under
 *   the same round number.
 * - Timeout compares health *fraction* of each fighter's maximum, so a
 *   high-health fighter does not win ties on raw points. Exactly equal
 *   fractions are a draw.
 * - The shared `MatchState` contract has no room for the config, pause
 *   bookkeeping or telegraph state, so those ride along on the returned
 *   `CombatState` (a `MatchState` subtype). Keep passing the returned
 *   object back in; if a bare `MatchState` is handed in, defaults are
 *   reconstructed and the first `tick` simply applies no regen.
 */
import {
  fighterById,
  type CombatEvent,
  type FighterDefinition,
  type FighterId,
  type FighterState,
  type GestureKind,
  type MatchPhase,
  type MatchState,
  type Side,
} from './types';

export type AttackGesture = 'punch-left' | 'punch-right' | 'power';

export interface AttackConfig {
  /** Base damage before fighter power/defence scaling. */
  readonly damage: number;
  readonly staminaCost: number;
  /** How long the attack should be telegraphed before it lands. */
  readonly telegraphMs: number;
  /** How long the attacker is busy (action duration) after attacking. */
  readonly recoveryMs: number;
  /** Minimum gap between two attacks of this kind by the same fighter. */
  readonly cooldownMs: number;
  /** Guard meter drained when this attack is blocked. */
  readonly guardDrain: number;
}

export interface CombatConfig {
  readonly roundSeconds: number;
  readonly roundsToWin: number;
  /** Pause on the round-result before the next round / match end. */
  readonly roundEndDelayMs: number;
  readonly attacks: Readonly<Record<AttackGesture, AttackConfig>>;
  readonly dodgeStaminaCost: number;
  readonly duckStaminaCost: number;
  readonly dodgeDurationMs: number;
  readonly duckDurationMs: number;
  readonly staminaRegenPerSecond: number;
  /** Stamina regen multiplier while guarding. */
  readonly guardStaminaRegenScale: number;
  /** Guard meter drained per second just for holding guard. */
  readonly guardHoldDrainPerSecond: number;
  readonly guardRegenPerSecond: number;
  /** Guard meter needed before guard can be raised again. */
  readonly guardMinToGuard: number;
  /** How long a guard-broken fighter is stunned (action `'hit'`). */
  readonly guardBreakStunMs: number;
  /** Damage that still gets through a successful block. */
  readonly chipDamage: number;
  readonly specialCostPower: number;
  readonly specialGainHitDealt: number;
  readonly specialGainHitTaken: number;
  readonly specialGainBlockedAttacker: number;
  readonly specialGainBlockedDefender: number;
  readonly specialGainDodged: number;
  readonly specialGainPerfectDodge: number;
  readonly specialGainChargePerSecond: number;
  /** Stamina drained per second while charging. */
  readonly chargeStaminaDrainPerSecond: number;
  readonly perfectDodgeWindowMs: number;
  /** A combo lapses this long after the last clean hit. */
  readonly comboWindowMs: number;
  /** How long a defender shows `'hit'`/`'blocked'` after an attack. */
  readonly hitStunMs: number;
  readonly blockedStunMs: number;
  /** Events are capped to the most recent this many. */
  readonly maxEvents: number;
}

export const DEFAULT_COMBAT_CONFIG: CombatConfig = {
  roundSeconds: 60,
  roundsToWin: 2,
  roundEndDelayMs: 2500,
  attacks: {
    'punch-left': {
      damage: 6,
      staminaCost: 12,
      telegraphMs: 250,
      recoveryMs: 350,
      cooldownMs: 450,
      guardDrain: 18,
    },
    'punch-right': {
      damage: 6,
      staminaCost: 12,
      telegraphMs: 250,
      recoveryMs: 350,
      cooldownMs: 450,
      guardDrain: 18,
    },
    power: {
      damage: 18,
      staminaCost: 25,
      telegraphMs: 700,
      recoveryMs: 800,
      cooldownMs: 1200,
      guardDrain: 45,
    },
  },
  dodgeStaminaCost: 10,
  duckStaminaCost: 6,
  dodgeDurationMs: 700,
  duckDurationMs: 600,
  staminaRegenPerSecond: 14,
  guardStaminaRegenScale: 0.5,
  guardHoldDrainPerSecond: 4,
  guardRegenPerSecond: 12,
  guardMinToGuard: 10,
  guardBreakStunMs: 900,
  chipDamage: 1,
  specialCostPower: 50,
  specialGainHitDealt: 8,
  specialGainHitTaken: 6,
  specialGainBlockedAttacker: 3,
  specialGainBlockedDefender: 4,
  specialGainDodged: 5,
  specialGainPerfectDodge: 15,
  specialGainChargePerSecond: 18,
  chargeStaminaDrainPerSecond: 8,
  perfectDodgeWindowMs: 250,
  comboWindowMs: 2500,
  hitStunMs: 450,
  blockedStunMs: 300,
  maxEvents: 100,
};

/** Partial config accepted by `createMatch`; nested attack fields merge too. */
export type CombatConfigOverrides = Partial<
  Omit<CombatConfig, 'attacks'> & {
    attacks: Partial<{ [K in AttackGesture]: Partial<AttackConfig> }>;
  }
>;

export function resolveCombatConfig(overrides?: CombatConfigOverrides): CombatConfig {
  if (!overrides) return DEFAULT_COMBAT_CONFIG;
  const attacks = { ...DEFAULT_COMBAT_CONFIG.attacks };
  for (const key of Object.keys(attacks) as AttackGesture[]) {
    const patch = overrides.attacks?.[key];
    if (patch) attacks[key] = { ...attacks[key], ...patch };
  }
  return { ...DEFAULT_COMBAT_CONFIG, ...overrides, attacks };
}

/** Bookkeeping that does not fit the shared contract; see the header note. */
export interface CombatState extends MatchState {
  readonly config: CombatConfig;
  readonly lastTickMs: number | null;
  readonly pausedAtMs: number | null;
  readonly phaseBeforePause: MatchPhase | null;
  readonly roundEndAtMs: number | null;
  readonly telegraph: {
    readonly side: Side;
    readonly gesture: GestureKind;
    readonly atMs: number;
  } | null;
  readonly lastCleanHitMs: Readonly<Record<Side, number | null>>;
}

/* ------------------------------------------------------------------ */
/* Fighter stat scaling (display stats are 1..5, totals comparable).   */
/* ------------------------------------------------------------------ */

/** Maximum health: Titan (health 5) reaches the 100 cap, others sit below. */
export const maxHealthFor = (fighter: FighterDefinition): number =>
  Math.min(100, 75 + fighter.health * 5);

/** Outgoing damage multiplier from the power stat. */
export const powerScaleFor = (fighter: FighterDefinition): number => 0.8 + fighter.power * 0.1;

/** Incoming damage multiplier from the defence stat (lower is tougher). */
export const defenceScaleFor = (fighter: FighterDefinition): number => 1 - fighter.defence * 0.03;

/** Recovery/cooldown multiplier from the speed stat (lower is faster). */
export const speedScaleFor = (fighter: FighterDefinition): number => 1.15 - fighter.speed * 0.07;

/** Guard-meter drain multiplier from defence (lower drains slower). */
export const guardDrainScaleFor = (fighter: FighterDefinition): number =>
  1.1 - fighter.defence * 0.08;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const round1 = (v: number): number => Math.round(v * 10) / 10;
const other = (side: Side): Side => (side === 'player' ? 'rival' : 'player');
const isAttack = (g: GestureKind): g is AttackGesture =>
  g === 'punch-left' || g === 'punch-right' || g === 'power';

/** Held guard/charge park their action end this far ahead; tick refreshes it. */
const HELD_ACTION_MS = 60_000;

function freshFighter(id: FighterId, nowMs: number): FighterState {
  return {
    id,
    health: maxHealthFor(fighterById(id)),
    stamina: 100,
    guardMeter: 100,
    special: 0,
    action: 'idle',
    actionUntilMs: nowMs,
    lastAttackMs: nowMs - 60_000,
    roundsWon: 0,
    hitsLanded: 0,
    hitsBlocked: 0,
    perfectDodges: 0,
    combo: 0,
    bestCombo: 0,
  };
}

/** Fill in bookkeeping for a bare MatchState; identity for a CombatState. */
function normalize(state: MatchState, nowMs: number): CombatState {
  const s = state as Partial<CombatState>;
  if (s.config && s.lastCleanHitMs) return state as CombatState;
  return {
    ...state,
    config: s.config ?? DEFAULT_COMBAT_CONFIG,
    lastTickMs: s.lastTickMs ?? nowMs,
    pausedAtMs: s.pausedAtMs ?? null,
    phaseBeforePause: s.phaseBeforePause ?? null,
    roundEndAtMs: s.roundEndAtMs ?? null,
    telegraph: s.telegraph ?? null,
    lastCleanHitMs: s.lastCleanHitMs ?? { player: null, rival: null },
  };
}

function withFighters(
  state: CombatState,
  player: FighterState,
  rival: FighterState,
  patch: Partial<CombatState> = {},
): CombatState {
  return { ...state, player, rival, ...patch };
}

function appendEvents(state: CombatState, events: readonly CombatEvent[]): readonly CombatEvent[] {
  const merged = [...state.events, ...events];
  return merged.length > state.config.maxEvents
    ? merged.slice(merged.length - state.config.maxEvents)
    : merged;
}

/** True while the fighter is committed to an action that cannot be interrupted. */
function isBusy(f: FighterState, nowMs: number): boolean {
  if (f.actionUntilMs <= nowMs) return false;
  return (
    f.action === 'punch-left' ||
    f.action === 'punch-right' ||
    f.action === 'power' ||
    f.action === 'hit' ||
    f.action === 'blocked' ||
    f.action === 'dodge-left' ||
    f.action === 'dodge-right' ||
    f.action === 'duck' ||
    f.action === 'victory' ||
    f.action === 'defeat'
  );
}

/* ------------------------------------------------------------------ */
/* Match lifecycle                                                     */
/* ------------------------------------------------------------------ */

export function createMatch(
  playerId: FighterId,
  rivalId: FighterId,
  nowMs: number,
  config?: CombatConfigOverrides,
): CombatState {
  const cfg = resolveCombatConfig(config);
  return {
    phase: 'fighting',
    round: 1,
    roundEndsAtMs: nowMs + cfg.roundSeconds * 1000,
    player: freshFighter(playerId, nowMs),
    rival: freshFighter(rivalId, nowMs),
    winner: null,
    events: [],
    config: cfg,
    lastTickMs: nowMs,
    pausedAtMs: null,
    phaseBeforePause: null,
    roundEndAtMs: null,
    telegraph: null,
    lastCleanHitMs: { player: null, rival: null },
  };
}

/** Fresh match with the same fighters and config. */
export function rematch(state: MatchState, nowMs: number): CombatState {
  const s = normalize(state, nowMs);
  return createMatch(state.player.id, state.rival.id, nowMs, s.config);
}

/**
 * Pause (e.g. tracking lost). No time is lost: `resumeMatch` shifts every
 * deadline by the paused duration. Pausing a finished match is a no-op.
 */
export function pauseMatch(state: MatchState, nowMs: number): CombatState {
  const s = normalize(state, nowMs);
  if (s.phase === 'paused' || s.phase === 'match-end') return s;
  return { ...s, phase: 'paused', phaseBeforePause: s.phase, pausedAtMs: nowMs };
}

export function resumeMatch(state: MatchState, nowMs: number): CombatState {
  const s = normalize(state, nowMs);
  if (s.phase !== 'paused') return s;
  const shift = s.pausedAtMs === null ? 0 : Math.max(0, nowMs - s.pausedAtMs);
  const shiftFighter = (f: FighterState): FighterState =>
    shift === 0
      ? f
      : {
          ...f,
          actionUntilMs: f.actionUntilMs + shift,
          lastAttackMs: f.lastAttackMs + shift,
        };
  return {
    ...s,
    phase: s.phaseBeforePause ?? 'fighting',
    phaseBeforePause: null,
    pausedAtMs: null,
    roundEndsAtMs: s.roundEndsAtMs + shift,
    roundEndAtMs: s.roundEndAtMs === null ? null : s.roundEndAtMs + shift,
    lastTickMs: s.lastTickMs === null ? nowMs : s.lastTickMs + shift,
    telegraph: s.telegraph ? { ...s.telegraph, atMs: s.telegraph.atMs + shift } : null,
    lastCleanHitMs: {
      player: s.lastCleanHitMs.player === null ? null : s.lastCleanHitMs.player + shift,
      rival: s.lastCleanHitMs.rival === null ? null : s.lastCleanHitMs.rival + shift,
    },
    player: shiftFighter(s.player),
    rival: shiftFighter(s.rival),
  };
}

/**
 * Announce an incoming attack so presentation can cue it and perfect-dodge
 * timing can be measured from the telegraph. Only meaningful while fighting.
 */
export function markTelegraph(
  state: MatchState,
  side: Side,
  gesture: GestureKind,
  nowMs: number,
): CombatState {
  const s = normalize(state, nowMs);
  if (s.phase !== 'fighting') return s;
  return {
    ...s,
    telegraph: { side, gesture, atMs: nowMs },
    events: appendEvents(s, [{ atMs: nowMs, kind: 'telegraph', side, gesture }]),
  };
}

/* ------------------------------------------------------------------ */
/* Held states: guard and charge                                       */
/* ------------------------------------------------------------------ */

export function setGuard(state: MatchState, side: Side, held: boolean, nowMs: number): CombatState {
  const s = normalize(state, nowMs);
  if (s.phase !== 'fighting') return s;
  const f = s[side];
  if (held) {
    if (f.action === 'guard' || isBusy(f, nowMs)) return s;
    if (f.guardMeter < s.config.guardMinToGuard) return s;
    const next: FighterState = { ...f, action: 'guard', actionUntilMs: nowMs + HELD_ACTION_MS };
    return side === 'player' ? withFighters(s, next, s.rival) : withFighters(s, s.player, next);
  }
  if (f.action !== 'guard') return s;
  const next: FighterState = { ...f, action: 'idle', actionUntilMs: nowMs };
  return side === 'player' ? withFighters(s, next, s.rival) : withFighters(s, s.player, next);
}

export function setCharge(
  state: MatchState,
  side: Side,
  held: boolean,
  nowMs: number,
): CombatState {
  const s = normalize(state, nowMs);
  if (s.phase !== 'fighting') return s;
  const f = s[side];
  if (held) {
    if (f.action === 'charge' || isBusy(f, nowMs)) return s;
    const next: FighterState = { ...f, action: 'charge', actionUntilMs: nowMs + HELD_ACTION_MS };
    return side === 'player' ? withFighters(s, next, s.rival) : withFighters(s, s.player, next);
  }
  if (f.action !== 'charge') return s;
  const next: FighterState = { ...f, action: 'idle', actionUntilMs: nowMs };
  return side === 'player' ? withFighters(s, next, s.rival) : withFighters(s, s.player, next);
}

/* ------------------------------------------------------------------ */
/* Gesture application                                                 */
/* ------------------------------------------------------------------ */

export interface ApplyGestureOptions {
  /** Extra outgoing-damage multiplier, e.g. AI difficulty damageScale. */
  readonly damageScale?: number;
}

function dodgeEvades(action: FighterState['action'], attack: AttackGesture): boolean {
  if (attack === 'power') return action === 'dodge-left' || action === 'dodge-right';
  // dodge-left leaves the line of punch-left; duck goes under any punch.
  return action === 'duck' || action === attack.replace('punch', 'dodge');
}

function isPerfectDodge(
  s: CombatState,
  attackerSide: Side,
  defender: FighterState,
  nowMs: number,
): boolean {
  const duration = defender.action === 'duck' ? s.config.duckDurationMs : s.config.dodgeDurationMs;
  const dodgeStartMs = defender.actionUntilMs - duration;
  const window = s.config.perfectDodgeWindowMs;
  // Just-in-time: the dodge began shortly before the attack landed.
  if (nowMs - dodgeStartMs <= window) return true;
  // Or it was a prompt reaction to the telegraph and is still active.
  const t = s.telegraph;
  return (
    t !== null &&
    t.side === attackerSide &&
    dodgeStartMs >= t.atMs &&
    dodgeStartMs - t.atMs <= window
  );
}

function endRound(
  s: CombatState,
  winner: Side | 'draw',
  nowMs: number,
  events: readonly CombatEvent[],
): CombatState {
  const player: FighterState = {
    ...s.player,
    combo: 0,
    action: winner === 'player' ? 'victory' : winner === 'rival' ? 'defeat' : 'idle',
    actionUntilMs: nowMs + s.config.roundEndDelayMs,
    roundsWon: s.player.roundsWon + (winner === 'player' ? 1 : 0),
  };
  const rival: FighterState = {
    ...s.rival,
    combo: 0,
    action: winner === 'rival' ? 'victory' : winner === 'player' ? 'defeat' : 'idle',
    actionUntilMs: nowMs + s.config.roundEndDelayMs,
    roundsWon: s.rival.roundsWon + (winner === 'rival' ? 1 : 0),
  };
  return withFighters(s, player, rival, {
    phase: 'round-end',
    winner,
    roundEndAtMs: nowMs + s.config.roundEndDelayMs,
    telegraph: null,
    events: appendEvents(s, [
      ...events,
      { atMs: nowMs, kind: 'round-end', side: winner === 'draw' ? 'player' : winner },
    ]),
  });
}

function applyAttack(
  s: CombatState,
  side: Side,
  gesture: AttackGesture,
  nowMs: number,
  damageScale: number,
): CombatState {
  const cfg = s.config;
  const atk = cfg.attacks[gesture];
  const attacker = s[side];
  const defenderSide = other(side);
  const defender = s[defenderSide];
  const attackerDef = fighterById(attacker.id);
  const defenderDef = fighterById(defender.id);

  if (isBusy(attacker, nowMs)) return s;
  const cooldownMs = atk.cooldownMs * speedScaleFor(attackerDef);
  if (nowMs - attacker.lastAttackMs < cooldownMs) return s;
  if (attacker.stamina < atk.staminaCost) return s;
  if (gesture === 'power' && attacker.special < cfg.specialCostPower) return s;

  const recoveryMs = atk.recoveryMs * speedScaleFor(attackerDef);
  let nextAttacker: FighterState = {
    ...attacker,
    stamina: clamp(attacker.stamina - atk.staminaCost, 0, 100),
    special:
      gesture === 'power'
        ? clamp(attacker.special - cfg.specialCostPower, 0, 100)
        : attacker.special,
    action: gesture,
    actionUntilMs: nowMs + recoveryMs,
    lastAttackMs: nowMs,
  };
  let nextDefender: FighterState;
  const events: CombatEvent[] = [
    { atMs: nowMs, kind: gesture === 'power' ? 'power' : 'attack', side, gesture },
  ];
  let lastCleanHitMs = s.lastCleanHitMs;

  const defenderActive = defender.actionUntilMs > nowMs;
  if (defenderActive && dodgeEvades(defender.action, gesture)) {
    const perfect = isPerfectDodge(s, side, defender, nowMs);
    nextDefender = {
      ...defender,
      special: clamp(
        defender.special + (perfect ? cfg.specialGainPerfectDodge : cfg.specialGainDodged),
        0,
        100,
      ),
      perfectDodges: defender.perfectDodges + (perfect ? 1 : 0),
    };
    nextAttacker = { ...nextAttacker, combo: 0 };
    events.push({
      atMs: nowMs,
      kind: perfect ? 'perfect-dodge' : 'dodged',
      side: defenderSide,
      gesture,
      damage: 0,
    });
  } else if (defenderActive && defender.action === 'guard') {
    const drain = atk.guardDrain * guardDrainScaleFor(defenderDef);
    const guardMeter = clamp(defender.guardMeter - drain, 0, 100);
    const broken = guardMeter <= 0;
    const damage = round1(cfg.chipDamage * damageScale);
    nextDefender = {
      ...defender,
      health: clamp(defender.health - damage, 0, maxHealthFor(defenderDef)),
      guardMeter,
      special: clamp(defender.special + cfg.specialGainBlockedDefender, 0, 100),
      hitsBlocked: defender.hitsBlocked + 1,
      action: broken ? 'hit' : 'blocked',
      actionUntilMs: nowMs + (broken ? cfg.guardBreakStunMs : cfg.blockedStunMs),
    };
    nextAttacker = {
      ...nextAttacker,
      combo: 0,
      special: clamp(nextAttacker.special + cfg.specialGainBlockedAttacker, 0, 100),
    };
    events.push({
      atMs: nowMs,
      kind: 'blocked',
      side: defenderSide,
      gesture,
      damage,
    });
  } else {
    const damage = round1(
      atk.damage * powerScaleFor(attackerDef) * defenceScaleFor(defenderDef) * damageScale,
    );
    const combo = attacker.combo + 1;
    nextAttacker = {
      ...nextAttacker,
      combo,
      bestCombo: Math.max(attacker.bestCombo, combo),
      hitsLanded: attacker.hitsLanded + 1,
      special: clamp(
        nextAttacker.special + (gesture === 'power' ? 0 : cfg.specialGainHitDealt),
        0,
        100,
      ),
    };
    nextDefender = {
      ...defender,
      health: clamp(defender.health - damage, 0, maxHealthFor(defenderDef)),
      special: clamp(defender.special + cfg.specialGainHitTaken, 0, 100),
      combo: 0,
      action: 'hit',
      actionUntilMs: nowMs + cfg.hitStunMs,
    };
    lastCleanHitMs = { ...lastCleanHitMs, [side]: nowMs };
    events.push({ atMs: nowMs, kind: 'hit', side, gesture, damage });
  }

  const player = side === 'player' ? nextAttacker : nextDefender;
  const rival = side === 'player' ? nextDefender : nextAttacker;
  const resolved = withFighters(s, player, rival, {
    telegraph: s.telegraph?.side === side ? null : s.telegraph,
    lastCleanHitMs,
    events: appendEvents(s, events),
  });

  if (nextDefender.health <= 0) {
    // endRound appends its own event; drop the duplicates already appended.
    const base: CombatState = { ...resolved, events: s.events };
    return endRound(base, side, nowMs, events);
  }
  return resolved;
}

function applyDefence(
  s: CombatState,
  side: Side,
  gesture: GestureKind,
  nowMs: number,
): CombatState {
  const cfg = s.config;
  const f = s[side];
  if (isBusy(f, nowMs)) return s;
  const isDodge = gesture === 'dodge-left' || gesture === 'dodge-right';
  const cost = isDodge ? cfg.dodgeStaminaCost : cfg.duckStaminaCost;
  if (f.stamina < cost) return s;
  const duration = isDodge ? cfg.dodgeDurationMs : cfg.duckDurationMs;
  const next: FighterState = {
    ...f,
    stamina: clamp(f.stamina - cost, 0, 100),
    action: gesture as FighterState['action'],
    actionUntilMs: nowMs + duration,
  };
  return side === 'player' ? withFighters(s, next, s.rival) : withFighters(s, s.player, next);
}

/**
 * Apply one recognised gesture. Rejected gestures (wrong phase, paused,
 * busy recovering, on cooldown, not enough stamina/special) return the
 * input state unchanged.
 */
export function applyGesture(
  state: MatchState,
  side: Side,
  gesture: GestureKind,
  nowMs: number,
  options: ApplyGestureOptions = {},
): CombatState {
  const s = normalize(state, nowMs);
  if (s.phase !== 'fighting') return s;
  if (gesture === 'guard') {
    return s[side].action === 'guard'
      ? setGuard(s, side, false, nowMs)
      : setGuard(s, side, true, nowMs);
  }
  if (gesture === 'charge') {
    return s[side].action === 'charge'
      ? setCharge(s, side, false, nowMs)
      : setCharge(s, side, true, nowMs);
  }
  if (isAttack(gesture)) return applyAttack(s, side, gesture, nowMs, options.damageScale ?? 1);
  return applyDefence(s, side, gesture, nowMs);
}

/* ------------------------------------------------------------------ */
/* Tick: regen, expiry, timers, round flow                             */
/* ------------------------------------------------------------------ */

function tickFighter(
  s: CombatState,
  f: FighterState,
  nowMs: number,
  dtSeconds: number,
): FighterState {
  const cfg = s.config;
  const def = fighterById(f.id);
  let { stamina, guardMeter, special, action, actionUntilMs } = f;

  if (action === 'charge') {
    special = clamp(special + cfg.specialGainChargePerSecond * dtSeconds, 0, 100);
    stamina = clamp(stamina - cfg.chargeStaminaDrainPerSecond * dtSeconds, 0, 100);
    if (stamina <= 0 || special >= 100) {
      action = 'idle';
      actionUntilMs = nowMs;
    } else {
      actionUntilMs = nowMs + HELD_ACTION_MS;
    }
  } else {
    const regenScale = action === 'guard' ? cfg.guardStaminaRegenScale : 1;
    stamina = clamp(
      stamina + cfg.staminaRegenPerSecond * (0.8 + def.speed * 0.05) * regenScale * dtSeconds,
      0,
      100,
    );
  }

  if (action === 'guard') {
    guardMeter = clamp(guardMeter - cfg.guardHoldDrainPerSecond * dtSeconds, 0, 100);
    if (guardMeter <= 0) {
      action = 'hit';
      actionUntilMs = nowMs + cfg.guardBreakStunMs;
    } else {
      actionUntilMs = nowMs + HELD_ACTION_MS;
    }
  } else if (action !== 'hit') {
    // No guard regen while stunned from a break/hit; it resumes after.
    guardMeter = clamp(
      guardMeter + cfg.guardRegenPerSecond * (0.8 + def.defence * 0.05) * dtSeconds,
      0,
      100,
    );
  }

  if (action !== 'guard' && action !== 'charge' && actionUntilMs <= nowMs) {
    action = 'idle';
    actionUntilMs = nowMs;
  }

  return { ...f, stamina, guardMeter, special, action, actionUntilMs };
}

function nextRound(s: CombatState, nowMs: number): CombatState {
  const reset = (f: FighterState): FighterState => ({
    ...freshFighter(f.id, nowMs),
    special: f.special,
    roundsWon: f.roundsWon,
    hitsLanded: f.hitsLanded,
    hitsBlocked: f.hitsBlocked,
    perfectDodges: f.perfectDodges,
    bestCombo: f.bestCombo,
  });
  const drawn = s.winner === 'draw';
  return withFighters(s, reset(s.player), reset(s.rival), {
    phase: 'fighting',
    round: drawn ? s.round : s.round + 1,
    roundEndsAtMs: nowMs + s.config.roundSeconds * 1000,
    winner: null,
    roundEndAtMs: null,
    telegraph: null,
    lastCleanHitMs: { player: null, rival: null },
  });
}

/**
 * Advance time. Call every frame while fighting; also drives the
 * round-end pause into the next round or match end. While paused (or in
 * intro/match-end) this is a no-op, so no damage or timer loss can occur
 * during tracking loss. A single tick never cascades through more than
 * one round transition, however far `nowMs` jumps.
 */
export function tick(state: MatchState, nowMs: number): CombatState {
  const s = normalize(state, nowMs);
  if (s.phase === 'paused' || s.phase === 'intro' || s.phase === 'match-end') return s;

  if (s.phase === 'round-end') {
    if (s.roundEndAtMs === null || nowMs < s.roundEndAtMs) {
      return { ...s, lastTickMs: nowMs };
    }
    const matchWinner: Side | null =
      s.player.roundsWon >= s.config.roundsToWin
        ? 'player'
        : s.rival.roundsWon >= s.config.roundsToWin
          ? 'rival'
          : null;
    if (matchWinner === null) return { ...nextRound(s, nowMs), lastTickMs: nowMs };
    const player: FighterState = {
      ...s.player,
      action: matchWinner === 'player' ? 'victory' : 'defeat',
      actionUntilMs: nowMs + HELD_ACTION_MS,
    };
    const rival: FighterState = {
      ...s.rival,
      action: matchWinner === 'rival' ? 'victory' : 'defeat',
      actionUntilMs: nowMs + HELD_ACTION_MS,
    };
    return withFighters(s, player, rival, {
      phase: 'match-end',
      winner: matchWinner,
      roundEndAtMs: null,
      lastTickMs: nowMs,
      events: appendEvents(s, [{ atMs: nowMs, kind: 'match-end', side: matchWinner }]),
    });
  }

  // fighting
  const dtSeconds = s.lastTickMs === null ? 0 : Math.max(0, (nowMs - s.lastTickMs) / 1000);
  let player = tickFighter(s, s.player, nowMs, dtSeconds);
  let rival = tickFighter(s, s.rival, nowMs, dtSeconds);

  // Combo lapse.
  const lapse = (f: FighterState, side: Side): FighterState => {
    const last = s.lastCleanHitMs[side];
    return f.combo > 0 && last !== null && nowMs - last > s.config.comboWindowMs
      ? { ...f, combo: 0 }
      : f;
  };
  player = lapse(player, 'player');
  rival = lapse(rival, 'rival');

  const advanced: CombatState = { ...s, player, rival, lastTickMs: nowMs };

  if (nowMs >= s.roundEndsAtMs) {
    const playerFraction = player.health / maxHealthFor(fighterById(player.id));
    const rivalFraction = rival.health / maxHealthFor(fighterById(rival.id));
    const winner: Side | 'draw' =
      Math.abs(playerFraction - rivalFraction) < 1e-9
        ? 'draw'
        : playerFraction > rivalFraction
          ? 'player'
          : 'rival';
    return endRound(advanced, winner, nowMs, []);
  }
  return advanced;
}
