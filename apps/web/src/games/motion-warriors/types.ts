/**
 * Motion Warriors shared contract. Every module in this folder builds on
 * these types; changing them means changing every slice, so keep them
 * stable. Pure data only: no DOM, Vue, Babylon or kit imports here.
 */

export type FighterId = 'agni' | 'cyber' | 'titan';
export type ArenaId = 'temple' | 'cyber-city';
export type Difficulty = 'kids' | 'beginner' | 'normal' | 'hard' | 'master';
export type Language = 'en' | 'ta';
export type Side = 'player' | 'rival';

/** The six core gestures from the concept document, plus guard as a held state. */
export type GestureKind =
  | 'punch-left'
  | 'punch-right'
  | 'guard'
  | 'dodge-left'
  | 'dodge-right'
  | 'duck'
  | 'charge'
  | 'power';

export interface FighterDefinition {
  readonly id: FighterId;
  readonly nameEn: string;
  readonly nameTa: string;
  readonly titleEn: string;
  readonly titleTa: string;
  readonly element: 'fire' | 'plasma' | 'earth';
  /** 1..5 display stats; total power is comparable across fighters. */
  readonly power: number;
  readonly speed: number;
  readonly health: number;
  readonly defence: number;
  /** Palette used by the procedural fighter builder. */
  readonly colours: {
    readonly skin: string;
    readonly primary: string;
    readonly secondary: string;
    readonly accent: string;
    readonly glow: string;
  };
}

export const FIGHTERS: readonly FighterDefinition[] = [
  {
    id: 'agni',
    nameEn: 'Agni',
    nameTa: 'அக்னி',
    titleEn: 'The Madurai Boxer',
    titleTa: 'மதுரை குத்துச்சண்டை வீரர்',
    element: 'fire',
    power: 4,
    speed: 4,
    health: 3,
    defence: 3,
    colours: {
      skin: '#8a5a3b',
      primary: '#c1272d',
      secondary: '#f4e3c1',
      accent: '#ff8c1a',
      glow: '#ff6a00',
    },
  },
  {
    id: 'cyber',
    nameEn: 'Cyber',
    nameTa: 'சைபர்',
    titleEn: 'The Plasma Machine',
    titleTa: 'பிளாஸ்மா இயந்திரம்',
    element: 'plasma',
    power: 4,
    speed: 5,
    health: 3,
    defence: 2,
    colours: {
      skin: '#9fb4c7',
      primary: '#1d3557',
      secondary: '#457b9d',
      accent: '#00e5ff',
      glow: '#00e5ff',
    },
  },
  {
    id: 'titan',
    nameEn: 'Titan',
    nameTa: 'டைட்டன்',
    titleEn: 'The Earth Guardian',
    titleTa: 'பூமி காவலன்',
    element: 'earth',
    power: 5,
    speed: 2,
    health: 5,
    defence: 5,
    colours: {
      skin: '#6b705c',
      primary: '#3f4a3c',
      secondary: '#a7c957',
      accent: '#dda15e',
      glow: '#a7c957',
    },
  },
];

export const fighterById = (id: FighterId): FighterDefinition =>
  FIGHTERS.find((f) => f.id === id) ?? FIGHTERS[0]!;

export interface ArenaDefinition {
  readonly id: ArenaId;
  readonly nameEn: string;
  readonly nameTa: string;
}

export const ARENAS: readonly ArenaDefinition[] = [
  { id: 'temple', nameEn: 'Ancient Temple', nameTa: 'பழமையான கோவில்' },
  { id: 'cyber-city', nameEn: 'Cyber City', nameTa: 'சைபர் நகரம்' },
];

export const DIFFICULTIES: readonly Difficulty[] = [
  'kids',
  'beginner',
  'normal',
  'hard',
  'master',
];

/** What a fighter is doing right now; drives animation and hit resolution. */
export type FighterAction =
  | 'idle'
  | 'punch-left'
  | 'punch-right'
  | 'guard'
  | 'dodge-left'
  | 'dodge-right'
  | 'duck'
  | 'charge'
  | 'power'
  | 'hit'
  | 'blocked'
  | 'victory'
  | 'defeat';

export interface FighterState {
  readonly id: FighterId;
  readonly health: number; // 0..100
  readonly stamina: number; // 0..100
  readonly guardMeter: number; // 0..100
  readonly special: number; // 0..100
  readonly action: FighterAction;
  /** ms timestamp when the current action ends. */
  readonly actionUntilMs: number;
  /** ms timestamp of the last accepted attack (cooldowns). */
  readonly lastAttackMs: number;
  readonly roundsWon: number;
  readonly hitsLanded: number;
  readonly hitsBlocked: number;
  readonly perfectDodges: number;
  readonly combo: number;
  readonly bestCombo: number;
}

export type MatchPhase =
  | 'intro'
  | 'fighting'
  | 'round-end'
  | 'match-end'
  | 'paused';

export interface CombatEvent {
  readonly atMs: number;
  readonly kind:
    | 'attack'
    | 'hit'
    | 'blocked'
    | 'dodged'
    | 'perfect-dodge'
    | 'power'
    | 'round-end'
    | 'match-end'
    | 'telegraph';
  readonly side: Side;
  readonly gesture?: GestureKind;
  readonly damage?: number;
}

export interface MatchState {
  readonly phase: MatchPhase;
  readonly round: number; // 1-based
  readonly roundEndsAtMs: number;
  readonly player: FighterState;
  readonly rival: FighterState;
  readonly winner: Side | 'draw' | null;
  readonly events: readonly CombatEvent[];
}
