import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import contract from '../../website/contracts/access.json';
import {
  decideFeature,
  decideGame,
  isDetail,
  reason,
  say,
  type Decision,
  type Detail,
  type Facts,
  type GameFacts,
} from '../../packages/game-kit/src/account/decide';
import { checkGames, mayPlay, type GateState } from '../../packages/game-kit/src/account/gate';
import {
  builtInSettings,
  checkSettings,
  older,
} from '../../packages/game-kit/src/account/settings';

const game = (over: Partial<GameFacts> = {}): GameFacts => ({
  enabled: true,
  access: 'free',
  early: false,
  promoUntil: null,
  minVersion: null,
  devices: [],
  status: 'released',
  ...over,
});
const facts: Facts = {
  settings: builtInSettings,
  games: { cricket: game(), gold: game({ access: 'premium' }) },
  app: { version: '1.4', device: 'android-tv' },
  who: { signedIn: false, status: null, deviceRevoked: false },
  plan: { allGames: false, games: [], features: {} },
  grants: [],
  licence: { status: 'none', endsAt: null },
  now: '2027-01-10T00:00:00Z',
};
const paid = { ...builtInSettings, subscription_enabled: true, all_games_free: false };
const signedIn = { signedIn: true, status: 'active', deviceRevoked: false };

// The cases that the server's engine is held to as well.
const CASES = new URL('../../website/contracts/access-cases.json', import.meta.url);
interface Shared {
  readonly start: Facts;
  readonly cases: readonly {
    readonly what: string;
    readonly facts?: Record<string, unknown>;
    readonly game?: string;
    readonly feature?: string;
    readonly want: Omit<Decision, 'until'> & { readonly until?: string };
  }[];
}
/** Only what differs is written down: objects join, everything else takes the place of the old one. */
function over(a: unknown, b: unknown): unknown {
  const plain = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!plain(a) || !plain(b)) return b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in a ? over(a[k], v) : v;
  return out;
}

describe('the decision', () => {
  if (existsSync(CASES)) {
    const shared = JSON.parse(readFileSync(CASES, 'utf8')) as Shared;
    for (const c of shared.cases)
      it(`as the server: ${c.what}`, () => {
        const f = over(shared.start, c.facts ?? {}) as Facts;
        const got = c.feature ? decideFeature(f, c.feature) : decideGame(f, c.game!);
        expect(got).toEqual(c.want);
      });
  }

  const expectDetail = (f: Partial<Facts>, id: string, detail: Detail, until?: string) => {
    const d = decideGame({ ...facts, ...f }, id);
    expect(d.detail).toBe(detail);
    expect(d.until).toBe(until);
    expect(d.allowed).toBe(d.code === 'allowed');
  };
  it('everything is free, for guests too, as the app is installed', () => {
    expectDetail({}, 'cricket', 'free_for_all');
    expectDetail({}, 'gold', 'free_for_all');
  });
  it('asks in the right order: version, account, game, device, sign-in', () => {
    const settings = {
      ...builtInSettings,
      minimum_app_version: '2.0',
      login_required: true,
      guest_play_enabled: false,
    };
    const who = { signedIn: true, status: 'suspended', deviceRevoked: false };
    const games = { off: game({ enabled: false, devices: ['desktop-browser'] }) };
    expectDetail({ settings, who, games }, 'off', 'app_too_old');
    const later = { ...settings, minimum_app_version: '1.4.0' };
    expectDetail({ settings: later, who, games }, 'off', 'account_suspended');
    expectDetail({ settings: later, games }, 'off', 'switched_off');
    expectDetail({ settings: later, games }, 'nothing', 'unknown_game');
    expectDetail(
      { games: { a: game({ devices: ['other'] }) }, settings: later },
      'a',
      'wrong_device',
    );
    expectDetail({ settings: later }, 'cricket', 'sign_in');
    expectDetail({ settings: later, who: signedIn }, 'cricket', 'free_for_all');
    expectDetail({ games: { a: game({ minVersion: '1.10' }) } }, 'a', 'game_needs_update');
    expectDetail({ games: { a: game({ status: 'retired' }) } }, 'a', 'switched_off');
  });
  it('an early game needs early access, whatever else somebody has', () => {
    const games = { a: game({ early: true }) };
    const grant = (kind: string, revokedAt: string | null = null) => ({
      type: 'game',
      resource: 'a',
      kind,
      startsAt: '2027-01-01T00:00:00Z',
      endsAt: null,
      revokedAt,
    });
    expectDetail({ games, grants: [grant('complimentary')] }, 'a', 'early_access');
    expectDetail(
      { games, grants: [grant('early_access', '2027-01-02T00:00:00Z')] },
      'a',
      'early_access',
    );
    expectDetail({ games, grants: [grant('early_access')] }, 'a', 'free_for_all');
  });
  it('once plans exist: gifts, promotions, plan, licence, in this order', () => {
    const gift = {
      type: 'all_games',
      resource: '',
      kind: 'founding',
      startsAt: '2027-01-01T00:00:00Z',
      endsAt: '2027-02-01T00:00:00Z',
      revokedAt: null,
    };
    const f = { settings: paid, who: signedIn };
    expectDetail(f, 'cricket', 'free_game');
    expectDetail({ ...f, grants: [gift] }, 'gold', 'granted', gift.endsAt);
    const promo = { gold: game({ access: 'premium', promoUntil: '2027-01-11T00:00:00Z' }) };
    expectDetail({ ...f, games: promo }, 'gold', 'promotion', '2027-01-11T00:00:00Z');
    expectDetail({ ...f, plan: { ...facts.plan, games: ['gold'] } }, 'gold', 'in_plan');
    expectDetail({ ...f, licence: { status: 'valid', endsAt: null } }, 'gold', 'licensed');
    const over = { status: 'valid', endsAt: '2027-01-09T00:00:00Z' };
    expectDetail({ ...f, licence: over }, 'gold', 'licence_over');
    expectDetail(f, 'gold', 'needs_plan');
    expectDetail({ settings: paid }, 'gold', 'premium_sign_in');
  });
  it('not asking for a licence gives no right to earn money', () => {
    expect(decideFeature(facts, 'commercial_use').detail).toBe('not_enforced');
    const settings = { ...builtInSettings, commercial_license_required: true };
    expect(decideFeature({ ...facts, settings }, 'commercial_use')).toEqual({
      allowed: false,
      code: 'denied',
      detail: 'needs_licence',
    });
  });
  it('has a reason in both languages for everything, and never a price', () => {
    for (const detail of Object.keys(contract.details)) {
      expect(isDetail(detail)).toBe(true);
      for (const lang of ['en', 'ta'] as const) {
        const text = reason(say(detail as Detail), lang);
        expect(text.length).toBeGreaterThan(5);
        expect(text).not.toMatch(/buy|₹|\$|price/i);
      }
    }
    expect(isDetail('toString')).toBe(false);
  });
});

describe('remote settings', () => {
  it('takes good ones, and nothing that is wrong or contradicts itself', () => {
    expect(checkSettings({ maintenance_mode: true, something_new: 5 })).toEqual({
      ...builtInSettings,
      maintenance_mode: true,
    });
    for (const bad of [
      null,
      [],
      {},
      { something_new: 5 },
      { all_games_free: 'yes' },
      { minimum_app_version: '1' },
      { login_required: true }, // while guests may play
      { payment_enabled: true },
      { subscription_enabled: true }, // locked in this release
    ])
      expect(checkSettings(bad)).toBeNull();
    expect(checkSettings({ login_required: true, guest_play_enabled: false })).toMatchObject({
      login_required: true,
    });
  });
  it('compares versions as numbers', () => {
    expect(older('1.9', '1.10')).toBe(true);
    expect(older('1.4', '1.4.0')).toBe(false);
    expect(older('2.0', '1.99')).toBe(false);
    expect(older(null, '9.0')).toBe(false); // a test build
    expect(older('1.0', null)).toBe(false);
  });
});

describe('the gate', () => {
  const state: GateState = {
    answers: null,
    settings: builtInSettings,
    games: {},
    paper: null,
    signedIn: false,
    suspended: false,
    app: { version: '1.4', device: 'android-tv' },
    nowMs: Date.parse('2027-01-10T00:00:00Z'),
  };
  const games = checkGames([
    {
      id: 'cricket',
      enabled: true,
      access: 'free',
      devices: [],
      minVersion: '',
      status: 'released',
    },
    { id: 'early', enabled: true, early: true, devices: [] },
    { id: 'off', enabled: false },
    { id: '../x', enabled: true },
    { id: 'strange' },
    null,
  ]);
  const paper = { sub: 'x', ver: '1', games: ['cricket', 'early'], features: [], iat: 1, exp: 2 };

  it('opens everything while no server was ever heard', () => {
    expect(mayPlay(state, 'cricket').allowed).toBe(true);
    expect(mayPlay({ ...state, signedIn: true }, 'anything').allowed).toBe(true);
  });
  it('goes by the server’s newest answer first', () => {
    const answers = { cricket: say('switched_off') };
    expect(mayPlay({ ...state, games, answers }, 'cricket').allowed).toBe(false);
  });
  it('without internet: the last settings, games and the signed document', () => {
    expect(Object.keys(games)).toEqual(['cricket', 'early', 'off']);
    expect(mayPlay({ ...state, games }, 'off').detail).toBe('switched_off');
    expect(mayPlay({ ...state, games }, 'early').detail).toBe('early_access');
    expect(mayPlay({ ...state, games, paper, signedIn: true }, 'early').allowed).toBe(true);
    expect(mayPlay({ ...state, games, paper }, 'early').allowed).toBe(false); // nobody is signed in
    expect(mayPlay({ ...state, games, suspended: true, signedIn: true }, 'cricket').detail).toBe(
      'account_suspended',
    );
  });
  it('an answer that was good for a while only is looked at again afterwards', () => {
    const answers = { off: say('promotion', '2027-01-09T00:00:00Z') };
    expect(mayPlay({ ...state, games, answers }, 'off').allowed).toBe(false);
  });
});
