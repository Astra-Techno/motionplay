/**
 * Motion Warriors AI opponent. Pure finite-state machine: no DOM, Vue,
 * Babylon or kit imports, time is injected, and randomness is either passed
 * to `aiDecide` or drawn from the seeded generator carried in the AI state.
 * It never reads future input: it only reacts to the match state it is
 * handed and to player gestures reported through `observePlayerGesture`.
 *
 * How the game loop drives it (once per frame):
 *
 *   const decision = aiDecide(ai, match, nowMs, random);
 *   ai = decision.ai;
 *   if (decision.telegraph && decision.telegraphGesture) {
 *     match = markTelegraph(match, 'rival', decision.telegraphGesture, nowMs);
 *     // show the telegraph cue for that gesture
 *   }
 *   if (decision.gesture) {
 *     match = applyGesture(match, 'rival', decision.gesture, nowMs, {
 *       damageScale: profileFor(ai.difficulty).damageScale,
 *     });
 *   }
 *
 * Contract notes:
 * - Every AI attack is telegraphed first: `aiDecide` returns
 *   `telegraph: true` (with `telegraphGesture`) for `profile.telegraphMs`
 *   before a power attack, and for half that (min 200ms) before a punch.
 *   The attack gesture itself is only returned once the telegraph elapsed.
 * - Guard and charge are held states in combat.ts and toggle on repeat
 *   application, so the AI returns `'guard'`/`'charge'` both to raise and
 *   to release them.
 * - While `state.phase !== 'fighting'` (paused/tracking loss, round end,
 *   match end, intro) the AI decides nothing and forgets any telegraph in
 *   flight, so it can never attack during tracking loss.
 * - The AI normally plays the `'rival'` side; pass a side to `createAi`
 *   for AI-vs-AI simulations.
 */
import type { Difficulty, FighterState, GestureKind, MatchState, Side } from './types';

export interface AiProfile {
  /** Delay before reacting to a player attack/telegraph. */
  readonly reactionMs: number;
  /** Telegraph duration before a power attack (punches use half). */
  readonly telegraphMs: number;
  /** [min, max] gap between attack decisions. */
  readonly attackIntervalMs: readonly [number, number];
  /** Probability of attacking when an attack decision comes due. */
  readonly aggression: number;
  readonly guardChance: number;
  readonly dodgeChance: number;
  /** Probability of choosing power when the special meter allows it. */
  readonly powerUseChance: number;
  /** Probability a decision is a blunder (wrong defence, wasted charge…). */
  readonly mistakeChance: number;
  /** Outgoing damage multiplier handed to combat's applyGesture. */
  readonly damageScale: number;
}

export const DIFFICULTY_PROFILES: Readonly<Record<Difficulty, AiProfile>> = {
  kids: {
    reactionMs: 900,
    telegraphMs: 900,
    attackIntervalMs: [2200, 3400],
    aggression: 0.25,
    guardChance: 0.1,
    dodgeChance: 0.08,
    powerUseChance: 0.05,
    mistakeChance: 0.35,
    damageScale: 0.55,
  },
  beginner: {
    reactionMs: 700,
    telegraphMs: 750,
    attackIntervalMs: [1800, 2800],
    aggression: 0.4,
    guardChance: 0.2,
    dodgeChance: 0.15,
    powerUseChance: 0.1,
    mistakeChance: 0.25,
    damageScale: 0.75,
  },
  normal: {
    reactionMs: 500,
    telegraphMs: 600,
    attackIntervalMs: [1400, 2200],
    aggression: 0.55,
    guardChance: 0.35,
    dodgeChance: 0.3,
    powerUseChance: 0.2,
    mistakeChance: 0.15,
    damageScale: 1,
  },
  hard: {
    reactionMs: 350,
    telegraphMs: 500,
    attackIntervalMs: [1000, 1700],
    aggression: 0.7,
    guardChance: 0.5,
    dodgeChance: 0.45,
    powerUseChance: 0.35,
    mistakeChance: 0.08,
    damageScale: 1.1,
  },
  master: {
    reactionMs: 220,
    telegraphMs: 420,
    attackIntervalMs: [750, 1300],
    aggression: 0.85,
    guardChance: 0.65,
    dodgeChance: 0.6,
    powerUseChance: 0.5,
    mistakeChance: 0.03,
    damageScale: 1.2,
  },
};

export const profileFor = (difficulty: Difficulty): AiProfile => DIFFICULTY_PROFILES[difficulty];

/** What the player asked for in every game: a calmer pace, or more time to see a blow coming. */
export interface Ease {
  readonly slower: boolean;
  readonly longerWindows: boolean;
}
/** The same rival with more time between and before its blows. What it can do stays the same. */
export function eased(p: AiProfile, { slower, longerWindows }: Ease): AiProfile {
  if (!slower && !longerWindows) return p;
  const rest = slower ? 1.35 : 1;
  const warn = (slower ? 1.15 : 1) * (longerWindows ? 1.3 : 1);
  return {
    ...p,
    reactionMs: p.reactionMs * warn,
    telegraphMs: p.telegraphMs * warn,
    attackIntervalMs: [p.attackIntervalMs[0] * rest, p.attackIntervalMs[1] * rest],
  };
}

export type AiFsmState =
  'observe' | 'telegraph' | 'attack' | 'guard' | 'dodge' | 'recover' | 'counter' | 'retreat';

export interface AiState {
  readonly difficulty: Difficulty;
  /** Left out: the rival fights as always. */
  readonly ease?: Ease;
  readonly side: Side;
  readonly fsm: AiFsmState;
  /** Internal seeded-RNG state, used when no random fn is passed in. */
  readonly rngState: number;
  readonly startedMs: number | null;
  readonly nextAttackMs: number;
  readonly telegraphUntilMs: number | null;
  readonly pendingGesture: GestureKind | null;
  /** True when the pending telegraphed attack is a counter after defence. */
  readonly pendingIsCounter: boolean;
  readonly recoverUntilMs: number;
  readonly guardUntilMs: number | null;
  readonly chargeUntilMs: number | null;
  /** Scheduled defensive reaction to an opponent attack/telegraph. */
  readonly defenceAtMs: number | null;
  readonly defenceAgainst: GestureKind | null;
  readonly lastSeenOpponentAttackMs: number | null;
  readonly lastSeenTelegraphMs: number | null;
  /** Recent opponent gestures, oldest first, capped. */
  readonly recentOpponentGestures: readonly GestureKind[];
  readonly opponentGestureCounts: Readonly<Partial<Record<GestureKind, number>>>;
  readonly attacksDecided: number;
}

export interface AiDecision {
  readonly ai: AiState;
  readonly gesture: GestureKind | null;
  /** True while an attack telegraph is being shown. */
  readonly telegraph?: boolean;
  /** Which gesture is being telegraphed (for cues / markTelegraph). */
  readonly telegraphGesture?: GestureKind;
}

/**
 * Deterministic seeded RNG (mulberry32). Same seed, same sequence, on every
 * platform: this is what makes AI simulations reproducible in tests.
 */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One mulberry32 step from a carried state value. */
function nextRandom(state: number): { value: number; state: number } {
  const a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: a };
}

export function createAi(difficulty: Difficulty, seed = 1, side: Side = 'rival'): AiState {
  return {
    difficulty,
    side,
    fsm: 'observe',
    rngState: seed >>> 0,
    startedMs: null,
    nextAttackMs: 0,
    telegraphUntilMs: null,
    pendingGesture: null,
    pendingIsCounter: false,
    recoverUntilMs: 0,
    guardUntilMs: null,
    chargeUntilMs: null,
    defenceAtMs: null,
    defenceAgainst: null,
    lastSeenOpponentAttackMs: null,
    lastSeenTelegraphMs: null,
    recentOpponentGestures: [],
    opponentGestureCounts: {},
    attacksDecided: 0,
  };
}

/**
 * Report a player gesture so hard/master can adapt to repetition. Lower
 * difficulties record it too but barely act on it.
 */
export function observePlayerGesture(ai: AiState, gesture: GestureKind): AiState {
  const recent = [...ai.recentOpponentGestures, gesture].slice(-8);
  return {
    ...ai,
    recentOpponentGestures: recent,
    opponentGestureCounts: {
      ...ai.opponentGestureCounts,
      [gesture]: (ai.opponentGestureCounts[gesture] ?? 0) + 1,
    },
  };
}

/** The gesture the opponent repeats most in recent history, if it is a habit. */
function repeatedGesture(ai: AiState): GestureKind | null {
  const counts = new Map<GestureKind, number>();
  for (const g of ai.recentOpponentGestures) counts.set(g, (counts.get(g) ?? 0) + 1);
  let best: GestureKind | null = null;
  let bestCount = 0;
  for (const [g, c] of counts) {
    if (c > bestCount) {
      best = g;
      bestCount = c;
    }
  }
  return bestCount >= 3 ? best : null;
}

/** Adaptation strength: only hard/master really learn a repeated gesture. */
function adaptationBonus(ai: AiState): number {
  if (ai.difficulty === 'master') return 0.3;
  if (ai.difficulty === 'hard') return 0.2;
  return 0;
}

const other = (side: Side): Side => (side === 'player' ? 'rival' : 'player');
const isPunch = (g: GestureKind | null): g is 'punch-left' | 'punch-right' =>
  g === 'punch-left' || g === 'punch-right';

/** Correct dodge for an incoming gesture (mirrors combat.ts naming). */
function correctDodge(against: GestureKind | null, roll: number): GestureKind {
  if (isPunch(against)) return against === 'punch-left' ? 'dodge-left' : 'dodge-right';
  return roll < 0.5 ? 'dodge-left' : 'dodge-right';
}

export function aiDecide(
  ai: AiState,
  state: MatchState,
  nowMs: number,
  random?: () => number,
): AiDecision {
  const plain = profileFor(ai.difficulty);
  const profile = ai.ease ? eased(plain, ai.ease) : plain;
  const self: FighterState = state[ai.side];
  const opponent: FighterState = state[other(ai.side)];

  // Randomness: caller-supplied, or the seeded generator carried in state.
  let rngState = ai.rngState;
  const rand = (): number => {
    if (random) return random();
    const step = nextRandom(rngState);
    rngState = step.state;
    return step.value;
  };
  const finish = (patch: Partial<AiState>, decision: Omit<AiDecision, 'ai'>): AiDecision => ({
    ai: { ...ai, ...patch, rngState },
    ...decision,
  });
  const sampleInterval = (): number => {
    const [lo, hi] = profile.attackIntervalMs;
    return lo + rand() * (hi - lo);
  };

  // Never decide anything outside the fighting phase; forget telegraphs.
  if (state.phase !== 'fighting') {
    return finish(
      {
        fsm: 'observe',
        telegraphUntilMs: null,
        pendingGesture: null,
        pendingIsCounter: false,
        defenceAtMs: null,
        defenceAgainst: null,
        guardUntilMs: null,
        chargeUntilMs: null,
        startedMs: ai.startedMs,
        lastSeenOpponentAttackMs: opponent.lastAttackMs,
      },
      { gesture: null },
    );
  }

  // First call in a match: sync clocks so the first attack is not instant
  // and a pre-existing opponent attack is not reacted to.
  if (ai.startedMs === null) {
    return finish(
      {
        startedMs: nowMs,
        nextAttackMs: nowMs + profile.reactionMs + sampleInterval() * 0.5,
        lastSeenOpponentAttackMs: opponent.lastAttackMs,
        fsm: 'observe',
      },
      { gesture: null },
    );
  }

  // Notice opponent attacks and telegraphs; schedule a reaction.
  let defenceAtMs = ai.defenceAtMs;
  let defenceAgainst = ai.defenceAgainst;
  let lastSeenOpponentAttackMs = ai.lastSeenOpponentAttackMs;
  let lastSeenTelegraphMs = ai.lastSeenTelegraphMs;
  if (opponent.lastAttackMs !== lastSeenOpponentAttackMs) {
    lastSeenOpponentAttackMs = opponent.lastAttackMs;
    if (
      opponent.action === 'punch-left' ||
      opponent.action === 'punch-right' ||
      opponent.action === 'power'
    ) {
      defenceAtMs = Math.max(nowMs, opponent.lastAttackMs + profile.reactionMs);
      defenceAgainst = opponent.action;
    }
  }
  const lastEvent = state.events[state.events.length - 1];
  if (
    lastEvent?.kind === 'telegraph' &&
    lastEvent.side === other(ai.side) &&
    lastEvent.atMs !== lastSeenTelegraphMs
  ) {
    lastSeenTelegraphMs = lastEvent.atMs;
    defenceAtMs = Math.max(nowMs, lastEvent.atMs + profile.reactionMs);
    defenceAgainst = lastEvent.gesture ?? defenceAgainst;
  }
  const seen = { lastSeenOpponentAttackMs, lastSeenTelegraphMs };

  // Release held guard/charge when their time is up (toggle contract).
  if (ai.guardUntilMs !== null && nowMs >= ai.guardUntilMs && self.action === 'guard') {
    // Brief recovery so a hurt AI does not instantly re-raise guard forever.
    return finish(
      { ...seen, guardUntilMs: null, fsm: 'observe', recoverUntilMs: nowMs + 300 },
      { gesture: 'guard' },
    );
  }
  if (ai.chargeUntilMs !== null && nowMs >= ai.chargeUntilMs && self.action === 'charge') {
    // A full-enough meter turns the charge straight into a telegraphed power.
    if (self.special >= 50 && rand() < profile.powerUseChance + 0.3) {
      return finish(
        {
          ...seen,
          chargeUntilMs: null,
          fsm: 'telegraph',
          pendingGesture: 'power',
          pendingIsCounter: false,
          telegraphUntilMs: nowMs + profile.telegraphMs,
        },
        { gesture: 'charge', telegraph: true, telegraphGesture: 'power' },
      );
    }
    return finish({ ...seen, chargeUntilMs: null, fsm: 'observe' }, { gesture: 'charge' });
  }

  // Telegraph in flight: hold the cue, then strike.
  if (ai.pendingGesture !== null && ai.telegraphUntilMs !== null) {
    if (nowMs < ai.telegraphUntilMs) {
      return finish(
        { ...seen, defenceAtMs, defenceAgainst, fsm: 'telegraph' },
        { gesture: null, telegraph: true, telegraphGesture: ai.pendingGesture },
      );
    }
    const gesture = ai.pendingGesture;
    // A blunder at the last moment: the strike comes out as the wrong hand
    // (still telegraphed, still fair) or, rarely, a wasted duck.
    let thrown = gesture;
    if (rand() < profile.mistakeChance * 0.5) {
      thrown = isPunch(gesture)
        ? gesture === 'punch-left'
          ? 'punch-right'
          : 'punch-left'
        : gesture;
    }
    return finish(
      {
        ...seen,
        fsm: ai.pendingIsCounter ? 'counter' : 'attack',
        pendingGesture: null,
        pendingIsCounter: false,
        telegraphUntilMs: null,
        recoverUntilMs: nowMs + 350,
        nextAttackMs: nowMs + sampleInterval(),
        attacksDecided: ai.attacksDecided + 1,
        defenceAtMs,
        defenceAgainst,
      },
      { gesture: thrown },
    );
  }

  // Defensive reaction comes due.
  if (defenceAtMs !== null && nowMs >= defenceAtMs) {
    // Committed to our own attack/recovery: defer the reaction until free
    // (emitting now would just be rejected by combat), unless it is stale.
    const busy =
      self.actionUntilMs > nowMs &&
      self.action !== 'idle' &&
      self.action !== 'guard' &&
      self.action !== 'charge';
    if (busy && nowMs - defenceAtMs < 800) {
      return finish(
        { ...seen, defenceAtMs: self.actionUntilMs, defenceAgainst },
        { gesture: null },
      );
    }
    const against = defenceAgainst;
    const repeated = repeatedGesture(ai);
    const bonus = repeated !== null && repeated === against ? adaptationBonus(ai) : 0;
    const mistake = rand() < profile.mistakeChance;
    const dodgeRoll = rand();
    const guardRoll = rand();
    const base = { ...seen, defenceAtMs: null, defenceAgainst: null };
    if (!mistake && dodgeRoll < profile.dodgeChance + bonus) {
      return finish(
        { ...base, fsm: 'dodge', recoverUntilMs: nowMs + 250 },
        { gesture: correctDodge(against, rand()) },
      );
    }
    if (!mistake && guardRoll < profile.guardChance + bonus) {
      // Already guarding: extend the hold instead of toggling guard off.
      return finish(
        { ...base, fsm: 'guard', guardUntilMs: nowMs + 700 + rand() * 500, chargeUntilMs: null },
        { gesture: self.action === 'guard' ? null : 'guard' },
      );
    }
    if (mistake && rand() < 0.5) {
      // Blunder: duck under a power attack, or dodge the wrong way.
      const blunder: GestureKind =
        against === 'power'
          ? 'duck'
          : isPunch(against)
            ? against === 'punch-left'
              ? 'dodge-right'
              : 'dodge-left'
            : 'duck';
      return finish({ ...base, fsm: 'dodge', recoverUntilMs: nowMs + 250 }, { gesture: blunder });
    }
    // No defence this time; fall through to normal decisions below, but do
    // not keep the stale reaction scheduled.
    defenceAtMs = null;
    defenceAgainst = null;
  }

  // Recovering after an attack/defence: wait, unless a counter is on.
  if (nowMs < ai.recoverUntilMs) {
    return finish({ ...seen, defenceAtMs, defenceAgainst }, { gesture: null });
  }

  // Counter: right after a successful dodge/guard the opponent is open.
  const lastCombatEvent = [...state.events]
    .reverse()
    .find((e) => e.kind === 'dodged' || e.kind === 'perfect-dodge' || e.kind === 'blocked');
  if (
    (ai.fsm === 'dodge' || ai.fsm === 'guard') &&
    lastCombatEvent?.side === ai.side &&
    nowMs - lastCombatEvent.atMs < 900 &&
    rand() < profile.aggression
  ) {
    const gesture: GestureKind = rand() < 0.5 ? 'punch-left' : 'punch-right';
    return finish(
      {
        ...seen,
        defenceAtMs,
        defenceAgainst,
        fsm: 'telegraph',
        pendingGesture: gesture,
        pendingIsCounter: true,
        telegraphUntilMs: nowMs + Math.max(200, profile.telegraphMs * 0.5),
        guardUntilMs: null,
      },
      {
        gesture: self.action === 'guard' ? 'guard' : null,
        telegraph: true,
        telegraphGesture: gesture,
      },
    );
  }

  // Retreat/charge when hurt or exhausted instead of pressing.
  const hurt = self.health <= 30;
  const exhausted = self.stamina < 20;
  if ((hurt || exhausted) && self.action !== 'guard' && self.action !== 'charge' && rand() < 0.6) {
    if (self.special < 50 && rand() < 0.6) {
      return finish(
        { ...seen, defenceAtMs, defenceAgainst, fsm: 'retreat', chargeUntilMs: nowMs + 1200 },
        { gesture: 'charge' },
      );
    }
    return finish(
      { ...seen, defenceAtMs, defenceAgainst, fsm: 'retreat', guardUntilMs: nowMs + 900 },
      { gesture: 'guard' },
    );
  }

  // Attack decision due?
  if (nowMs >= ai.nextAttackMs) {
    if (self.stamina < 12) {
      // Too exhausted to punch: breathe instead of telegraphing a dud.
      return finish(
        { ...seen, defenceAtMs, defenceAgainst, fsm: 'recover', nextAttackMs: nowMs + 400 },
        { gesture: null },
      );
    }
    if (rand() >= profile.aggression) {
      // Hesitate: maybe charge or guard while waiting for the next opening.
      // The extra interval fraction is what makes low aggression really slow.
      const wait = 300 + rand() * 500 + sampleInterval() * 0.4;
      if (self.special < 50 && self.action !== 'charge' && rand() < 0.35) {
        return finish(
          {
            ...seen,
            defenceAtMs,
            defenceAgainst,
            fsm: 'observe',
            nextAttackMs: nowMs + wait + 900,
            chargeUntilMs: nowMs + 900,
          },
          { gesture: 'charge' },
        );
      }
      return finish(
        { ...seen, defenceAtMs, defenceAgainst, fsm: 'observe', nextAttackMs: nowMs + wait },
        { gesture: null },
      );
    }
    const usePower = self.special >= 50 && rand() < profile.powerUseChance;
    // Adaptation: punish a repeated guard by charging, a repeated dodge by
    // switching punch side; hard/master only.
    const repeated = repeatedGesture(ai);
    let gesture: GestureKind;
    if (usePower) gesture = 'power';
    else if (repeated === 'dodge-left' && adaptationBonus(ai) > 0) gesture = 'punch-right';
    else if (repeated === 'dodge-right' && adaptationBonus(ai) > 0) gesture = 'punch-left';
    else gesture = rand() < 0.5 ? 'punch-left' : 'punch-right';
    const telegraphMs =
      gesture === 'power' ? profile.telegraphMs : Math.max(200, profile.telegraphMs * 0.5);
    return finish(
      {
        ...seen,
        defenceAtMs,
        defenceAgainst,
        fsm: 'telegraph',
        pendingGesture: gesture,
        pendingIsCounter: false,
        telegraphUntilMs: nowMs + telegraphMs,
        guardUntilMs: null,
        chargeUntilMs: null,
      },
      {
        gesture: self.action === 'guard' ? 'guard' : self.action === 'charge' ? 'charge' : null,
        telegraph: true,
        telegraphGesture: gesture,
      },
    );
  }

  return finish({ ...seen, defenceAtMs, defenceAgainst, fsm: 'observe' }, { gesture: null });
}
