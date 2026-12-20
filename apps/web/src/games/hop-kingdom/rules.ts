export type Lane = -1 | 0 | 1;

export type PlatformerEntityKind =
  | 'coin-trail' // dodge left/right into lane
  | 'beetle' // jump to stomp
  | 'swooping-owl' // duck under
  | 'mystery-cube' // punch
  | 'acorn-shell'; // kick

export type PlatformerMove = 'dodge' | 'jump' | 'duck' | 'punch' | 'kick';

export interface PlatformerSpawn {
  readonly id: number;
  readonly kind: PlatformerEntityKind;
  readonly requiredMove: PlatformerMove;
  readonly lane: Lane;
  readonly spawnTimeMs: number;
  readonly impactTimeMs: number;
  readonly grantsStarBerry: boolean;
}

export interface HopKingdomState {
  score: number;
  coins: number;
  hearts: number;
  streak: number;
  frenzyRemainingMs: number;
}

export const RULES = Object.freeze({
  roundSeconds: 90,
  startingHearts: 5,
  earlyWindowMs: 650,
  lateWindowMs: 250,
  spawnIntervalStartMs: 2600,
  spawnIntervalEndMs: 1650,
  travelTimeStartMs: 2700,
  travelTimeEndMs: 1950,
  pointsCoin: 10,
  pointsStompOrDuck: 15,
  pointsCubeOrShell: 25,
  frenzyEveryHits: 10,
  frenzyDurationMs: 8000,
  frenzyMultiplier: 2,
} as const);

export function createInitialHopState(): HopKingdomState {
  return {
    score: 0,
    coins: 0,
    hearts: RULES.startingHearts,
    streak: 0,
    frenzyRemainingMs: 0,
  };
}

export function getRequiredMove(kind: PlatformerEntityKind): PlatformerMove {
  switch (kind) {
    case 'coin-trail':
      return 'dodge';
    case 'beetle':
      return 'jump';
    case 'swooping-owl':
      return 'duck';
    case 'mystery-cube':
      return 'punch';
    case 'acorn-shell':
      return 'kick';
  }
}

export function isMoveInTimingWindow(moveTimeMs: number, impactTimeMs: number): boolean {
  const delta = moveTimeMs - impactTimeMs;
  return delta >= -RULES.earlyWindowMs && delta <= RULES.lateWindowMs;
}

export function isFrenzyActive(state: HopKingdomState): boolean {
  return state.frenzyRemainingMs > 0;
}

export function calculateSpawnPoints(kind: PlatformerEntityKind, frenzyActive: boolean): number {
  let base: number = RULES.pointsCoin;
  if (kind === 'beetle' || kind === 'swooping-owl') {
    base = RULES.pointsStompOrDuck;
  } else if (kind === 'mystery-cube' || kind === 'acorn-shell') {
    base = RULES.pointsCubeOrShell;
  }
  return frenzyActive ? base * RULES.frenzyMultiplier : base;
}

export function createPlatformerSpawn(
  id: number,
  elapsedMs: number,
  rng: () => number,
): PlatformerSpawn {
  const kinds: readonly PlatformerEntityKind[] = [
    'coin-trail',
    'beetle',
    'swooping-owl',
    'mystery-cube',
    'acorn-shell',
  ];
  const lanes: readonly Lane[] = [-1, 0, 1];

  const kind = kinds[Math.floor(rng() * kinds.length)] ?? 'coin-trail';
  const lane: Lane = kind === 'swooping-owl' ? 0 : (lanes[Math.floor(rng() * lanes.length)] ?? 0);

  const progress = Math.max(0, Math.min(1, elapsedMs / (RULES.roundSeconds * 1000)));
  const travelTimeMs = Math.round(
    RULES.travelTimeStartMs + (RULES.travelTimeEndMs - RULES.travelTimeStartMs) * progress,
  );

  return {
    id,
    kind,
    requiredMove: getRequiredMove(kind),
    lane,
    spawnTimeMs: elapsedMs,
    impactTimeMs: elapsedMs + travelTimeMs,
    grantsStarBerry: kind === 'mystery-cube' && rng() < 0.35,
  };
}
