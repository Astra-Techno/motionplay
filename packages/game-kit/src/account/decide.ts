/**
 * May somebody play a game or use a feature? The twin of the server's engine
 * (website/server/app/V1/Decide.php), for a device without internet. Both are held to the same cases
 * (website/contracts/access-cases.json). Pure: everything it needs comes in as facts.
 */
import contract from '../../../../website/contracts/access.json';
import { older, type RemoteSettings } from './settings';

export type DecisionCode =
  | 'allowed'
  | 'denied'
  | 'disabled'
  | 'update_required'
  | 'sign_in_required'
  | 'subscription_required'
  | 'licence_expired'
  | 'device_unsupported';
export type Detail = keyof typeof contract.details;

export interface Decision {
  readonly allowed: boolean;
  readonly code: DecisionCode;
  readonly detail: Detail;
  /** Until when it is allowed, when that has an end. */
  readonly until?: string;
}

/** What is known about a game: the server's list, `GET /games`. */
export interface GameFacts {
  readonly enabled: boolean;
  readonly access: string;
  readonly early: boolean;
  readonly promoUntil: string | null;
  readonly minVersion: string | null;
  readonly devices: readonly string[];
  readonly status: string;
}
export interface GrantFacts {
  /** `game`, `feature` or `all_games`. */
  readonly type: string;
  readonly resource: string;
  readonly kind: string;
  readonly startsAt: string;
  readonly endsAt: string | null;
  readonly revokedAt: string | null;
}
/** Times are written as 2027-01-01T10:00:00Z, which can be compared as texts. */
export interface Facts {
  readonly settings: RemoteSettings;
  readonly games: Readonly<Record<string, GameFacts>>;
  /** `version` null: a test build, new enough for everything. */
  readonly app: { readonly version: string | null; readonly device: string };
  readonly who: {
    readonly signedIn: boolean;
    readonly status: string | null;
    readonly deviceRevoked: boolean;
  };
  readonly plan: {
    readonly allGames: boolean;
    readonly games: readonly string[];
    readonly features: Readonly<Record<string, unknown>>;
  };
  readonly grants: readonly GrantFacts[];
  readonly licence: { readonly status: string; readonly endsAt: string | null };
  readonly now: string;
}

const COMMERCIAL = 'commercial_use';
/** Grants that open something like a plan would. `early_access` only lets somebody into an early game. */
const OPENING = ['promotional', 'complimentary', 'founding', 'purchase'];

export const isDetail = (v: unknown): v is Detail =>
  typeof v === 'string' && Object.hasOwn(contract.details, v);

export function say(detail: Detail, until: string | null = null): Decision {
  const code = contract.details[detail].code as DecisionCode;
  return { allowed: code === 'allowed', code, detail, ...(until === null ? {} : { until }) };
}
/** The reason for people. */
export const reason = (d: Decision, lang: 'en' | 'ta'): string => contract.details[d.detail][lang];

const signInNeeded = (s: RemoteSettings): boolean => s.login_required || !s.guest_play_enabled;

function shutOut(f: Facts): Decision | null {
  if (f.who.signedIn && f.who.status !== 'active') return say('account_suspended');
  return f.who.deviceRevoked ? say('device_revoked') : null;
}

/** Until when somebody was given this: false for not at all, null for without an end. */
function given(
  f: Facts,
  type: 'game' | 'feature',
  resource: string,
  kinds: readonly string[],
): string | null | false {
  let until: string | false = false;
  for (const g of f.grants) {
    const fits =
      g.type === type ? g.resource === resource : type === 'game' && g.type === 'all_games';
    if (!fits || !kinds.includes(g.kind) || g.revokedAt !== null || g.startsAt > f.now) continue;
    if (g.endsAt === null) return null;
    if (g.endsAt > f.now && (until === false || g.endsAt > until)) until = g.endsAt;
  }
  return until;
}

function licenceNow(f: Facts): string {
  const l = f.licence;
  return l.status === 'valid' && l.endsAt !== null && l.endsAt <= f.now ? 'expired' : l.status;
}

export function decideGame(f: Facts, id: string): Decision {
  const s = f.settings;
  const g = Object.hasOwn(f.games, id) ? f.games[id] : undefined;
  // 1. Is the app new enough?
  if (older(f.app.version, s.minimum_app_version)) return say('app_too_old');
  if (g && older(f.app.version, g.minVersion)) return say('game_needs_update');
  // 2. An account or a device that was shut out.
  const shut = shutOut(f);
  if (shut) return shut;
  // 3. Is the game there? No plan and no grant opens one that is switched off.
  if (!g) return say('unknown_game');
  if (!g.enabled || g.status === 'retired') return say('switched_off');
  if (g.early && given(f, 'game', id, ['early_access']) === false) return say('early_access');
  // 4. Does it run here?
  if (g.devices.length > 0 && !g.devices.includes(f.app.device)) return say('wrong_device');
  // 5. May a guest play?
  const guest = !f.who.signedIn;
  if (guest && signInNeeded(s)) return say('sign_in');
  // 6. Without subscriptions every game is free, whatever its mark says.
  if (!s.subscription_enabled || s.all_games_free) return say('free_for_all');
  // 7. Who has what.
  if (g.access === 'free') return say('free_game');
  const until = given(f, 'game', id, OPENING);
  if (until !== false) return say('granted', until);
  if (g.promoUntil !== null && g.promoUntil > f.now) return say('promotion', g.promoUntil);
  if (f.plan.allGames || f.plan.games.includes(id)) return say('in_plan');
  switch (licenceNow(f)) {
    case 'valid':
      return say('licensed', f.licence.endsAt);
    case 'expired':
      return say('licence_over');
    default:
      return say(guest ? 'premium_sign_in' : 'needs_plan');
  }
}

export function decideFeature(f: Facts, feature: string): Decision {
  const s = f.settings;
  if (older(f.app.version, s.minimum_app_version)) return say('app_too_old');
  const shut = shutOut(f);
  if (shut) return shut;
  const until = given(f, 'feature', feature, OPENING);
  if (feature === COMMERCIAL) {
    // Not asking for a licence is not giving one. A plan gives none either.
    if (!s.commercial_license_required) return say('not_enforced');
    const licence = licenceNow(f);
    if (licence === 'valid') return say('licensed', f.licence.endsAt);
    if (until !== false) return say('granted', until);
    return say(licence === 'expired' ? 'licence_over' : 'needs_licence');
  }
  const guest = !f.who.signedIn;
  if (guest && signInNeeded(s)) return say('sign_in');
  if (!s.subscription_enabled) return say('free_for_all');
  if (until !== false) return say('granted', until);
  if (Object.hasOwn(f.plan.features, feature)) return say('in_plan');
  return say(guest ? 'premium_sign_in' : 'needs_plan');
}
