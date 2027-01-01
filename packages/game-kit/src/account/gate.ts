/**
 * The one answer to "may this game open?", with or without internet. Asked when a game opens and in
 * the menu, never inside a round. Pure.
 */
import {
  decideGame,
  say,
  type Decision,
  type Facts,
  type GameFacts,
  type GrantFacts,
} from './decide';
import { fieldsOf, listOf, textOf, utc } from './keys';
import type { Paper } from './paper';
import type { RemoteSettings } from './settings';

export interface GateState {
  /** The server's newest answer in this run of the app, for the same person; null: none yet. */
  readonly answers: Readonly<Record<string, Decision>> | null;
  /** The last settings and games that came; empty games: never. */
  readonly settings: RemoteSettings;
  readonly games: Readonly<Record<string, GameFacts>>;
  readonly paper: Paper | null;
  readonly signedIn: boolean;
  readonly suspended: boolean;
  readonly app: Facts['app'];
  readonly nowMs: number;
}

export function mayPlay(s: GateState, game: string): Decision {
  const now = utc(s.nowMs);
  const answer = s.answers && Object.hasOwn(s.answers, game) ? s.answers[game]! : null;
  // What was given for a while may have run out since.
  if (answer && (answer.until === undefined || answer.until > now)) return answer;
  // Nothing was ever heard of a server: the app works as it was installed.
  if (Object.keys(s.games).length === 0) return say('free_for_all');
  const held = s.signedIn && s.paper ? s.paper.games : [];
  // The document names what is allowed, not why: for an early game that is the early access.
  const grants = held.map((resource): GrantFacts => ({
    type: 'game',
    resource,
    kind: 'early_access',
    startsAt: '',
    endsAt: null,
    revokedAt: null,
  }));
  return decideGame(
    {
      settings: s.settings,
      games: s.games,
      app: s.app,
      who: {
        signedIn: s.signedIn,
        status: s.suspended ? 'suspended' : 'active',
        deviceRevoked: false,
      },
      plan: {
        allGames: false,
        games: held,
        features: Object.fromEntries((s.paper?.features ?? []).map((f) => [f, {}])),
      },
      grants,
      licence: { status: 'none', endsAt: null },
      now,
    },
    game,
  );
}

const time = (v: unknown): string | null =>
  typeof v === 'string' && Number.isFinite(Date.parse(v)) ? utc(Date.parse(v)) : null;

/** The server's list of games, by id. One that cannot be read is left out. */
export function checkGames(items: unknown): Record<string, GameFacts> {
  const out: Record<string, GameFacts> = {};
  for (const item of listOf(items)) {
    const g = fieldsOf(item);
    const id = textOf(g['id'], 40);
    if (!/^[a-z0-9-]+$/.test(id) || typeof g['enabled'] !== 'boolean') continue;
    out[id] = {
      enabled: g['enabled'],
      access: g['access'] === 'premium' ? 'premium' : 'free',
      early: g['early'] === true,
      promoUntil: time(g['promoUntil']),
      minVersion: textOf(g['minVersion'], 20) || null,
      devices: listOf(g['devices']).filter((d): d is string => typeof d === 'string'),
      status: textOf(g['status'], 20),
    };
  }
  return out;
}
