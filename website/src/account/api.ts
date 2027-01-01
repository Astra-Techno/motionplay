/**
 * The website's requests for the customer's account: /api/v1/... on the same address
 * (docs/account-growth-platform/API_CONTRACTS.md). The browser sends the cookies by itself and no
 * script ever sees them. Everything from outside comes in through `Around`, so the tests can play it.
 */
import type { Lang } from '../i18n';

export type Provider = 'email' | 'google';
export interface Customer {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly lang: string;
  /** Two capital letters, or empty. */
  readonly country: string;
  /** null: never asked. */
  readonly marketing: boolean | null;
  readonly analytics: boolean | null;
  readonly createdAt: string;
  readonly lastLoginAt: string | null;
  readonly providers: readonly Provider[];
  readonly plan: { readonly code: string; readonly name: string };
  readonly badges: readonly string[];
}
export type CustomerChange = Partial<
  Pick<Customer, 'name' | 'lang' | 'country'> & { marketing: boolean; analytics: boolean }
>;
export interface Device {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly os: string;
  readonly version: string;
  readonly firstSeenAt: string;
  readonly lastSeenAt: string;
  readonly current: boolean;
  readonly signedIn: boolean;
}
export const accessNeeds = ['seated', 'lessFlash', 'lessMotion', 'bigText'] as const;
export type AccessNeed = (typeof accessNeeds)[number];
export const ageGroups = ['under8', '8to12', '13to17', 'adult'] as const;
export const difficulties = ['easy', 'normal', 'hard'] as const;
export const avatars = [
  'fox',
  'tiger',
  'elephant',
  'peacock',
  'robot',
  'rocket',
  'star',
  'kite',
  'lotus',
  'owl',
  'turtle',
  'dragon',
] as const;
export type Avatar = (typeof avatars)[number];
export interface PlayerAnswers {
  name: string;
  avatar: Avatar;
  ageGroup: (typeof ageGroups)[number] | null;
  lang: string | null;
  difficulty: (typeof difficulties)[number] | null;
  access: Record<AccessNeed, boolean>;
}
export interface Player extends Readonly<PlayerAnswers> {
  readonly id: string;
  readonly createdAt: string;
}
export interface SecurityEvent {
  readonly what: string;
  readonly words: string;
  readonly at: string;
}
/** A code that was sent by e-mail. */
export interface Challenge {
  readonly challenge: string;
  readonly email: string;
  /** In seconds from now. */
  readonly expiresIn: number;
  readonly resendIn: number;
}

/** What the server refused, or `offline` when no answer came at all. */
export class AccountError extends Error {
  readonly code: string;
  readonly status: number;
  readonly more: More;
  constructor(code: string, status = 0, more: More = {}) {
    super(code);
    this.name = 'AccountError';
    this.code = code;
    this.status = status;
    this.more = more;
  }
}
interface More {
  readonly fields?: Readonly<Record<string, string>> | undefined;
  /** In seconds. */
  readonly retryAfter?: number | undefined;
  /** How many tries are left for a code. */
  readonly left?: number | undefined;
  /** Why somebody was signed out. */
  readonly why?: string | undefined;
}

export interface Around {
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** The random number of this browser. */
  readonly install: () => string;
  readonly device: () => 'desktop-browser' | 'mobile-browser';
  readonly lang: () => Lang;
  /** Runs the work while no other tab runs its own. */
  readonly alone: <T>(work: () => Promise<T>) => Promise<T>;
  /** When one of the tabs last got new cookies. */
  readonly renewed: { readonly get: () => number; readonly set: (at: number) => void };
  readonly now: () => number;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
type Plain = Record<string, unknown>;
const plain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v);

function refusal(status: number, answer: Plain): AccountError {
  const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
  return new AccountError(typeof answer.error === 'string' ? answer.error : 'unavailable', status, {
    fields: plain(answer.fields) ? (answer.fields as Record<string, string>) : undefined,
    retryAfter: number(answer.retryAfter),
    left: number(answer.left),
    why: typeof answer.why === 'string' ? answer.why : undefined,
  });
}

export function accountClient(around: Around) {
  /** One request and its answer, without any second try. */
  async function send(method: Method, path: string, body?: Plain): Promise<Plain> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Client': 'web',
      'X-Install': around.install(),
      'X-Device': around.device(),
      'X-Lang': around.lang(),
    };
    const change = method !== 'GET';
    if (change) headers['Content-Type'] = 'application/json';
    // Shared hostings often refuse these two: they go as POST, with the real one beside it.
    if (method === 'PATCH' || method === 'DELETE') headers['X-HTTP-Method-Override'] = method;
    let status: number;
    let answer: unknown;
    try {
      const response = await around.fetch(`/api/v1${path}`, {
        method: change ? 'POST' : 'GET',
        headers,
        credentials: 'same-origin',
        cache: 'no-store',
        ...(change ? { body: JSON.stringify(body ?? {}) } : {}),
      });
      status = response.status;
      answer = await response.json().catch(() => null);
    } catch {
      throw new AccountError('offline');
    }
    if (!plain(answer)) throw new AccountError('unavailable', status);
    if (answer.ok !== true) throw refusal(status, answer);
    return answer;
  }

  let renewing: Promise<void> | null = null;
  /**
   * New cookies for old ones. One at a time, in this tab and across all of them: a token is worth
   * something only once. A tab that waited finds that another one has done it, and goes on.
   */
  function renew(since: number): Promise<void> {
    renewing ??= around
      .alone(async () => {
        if (around.renewed.get() > since) return;
        await send('POST', '/auth/refresh');
        around.renewed.set(around.now());
      })
      .finally(() => (renewing = null));
    return renewing;
  }

  /** A request of somebody who is signed in: after new cookies it is tried once more, never twice. */
  async function ask(method: Method, path: string, body?: Plain): Promise<Plain> {
    const since = around.now();
    try {
      return await send(method, path, body);
    } catch (err) {
      if (!(err instanceof AccountError) || err.code !== 'sign_in') throw err;
    }
    await renew(since);
    return send(method, path, body);
  }

  /** A request of somebody who is not signed in and need not be: "sign in" is no answer to them. */
  async function unknown(method: Method, path: string, body: Plain): Promise<Plain> {
    try {
      return await send(method, path, body);
    } catch (err) {
      if (err instanceof AccountError && err.code === 'sign_in')
        throw new AccountError('unavailable', err.status);
      throw err;
    }
  }

  const customerOf = (a: Plain) => a.customer as Customer;
  const listOf = <T>(a: Plain) => (Array.isArray(a.items) ? a.items : []) as T[];
  const challengeOf = (a: Plain): Challenge => ({
    challenge: String(a.challenge ?? ''),
    email: String(a.email ?? ''),
    expiresIn: Number(a.expiresIn) || 600,
    resendIn: Number(a.resendIn) || 0,
  });
  const at = (id: string) => encodeURIComponent(id);

  return {
    /** Which ways to sign in the server offers. */
    async ways(): Promise<{ email: boolean; google: boolean }> {
      const { signIn } = await send('GET', '/config');
      return plain(signIn)
        ? { email: signIn.email !== false, google: signIn.googleWeb === true }
        : { email: true, google: false };
    },
    async askCode(email: string, link = ''): Promise<Challenge> {
      const body = { email, lang: around.lang(), ...(link ? { link } : {}) };
      return challengeOf(await send('POST', '/auth/email/request', body));
    },
    async enterCode(
      challenge: string,
      code: string,
      device: { name: string; os: string },
      campaign = '',
    ): Promise<{ customer: Customer; isNew: boolean }> {
      const a = await send('POST', '/auth/email/verify', {
        challenge,
        code,
        device,
        ...(campaign ? { campaign } : {}),
      });
      around.renewed.set(around.now());
      return { customer: customerOf(a), isNew: a.isNew === true };
    },
    /** Also when only the longer one of the two cookies is still good. */
    signOut: () => send('POST', '/auth/logout').then(() => undefined),
    signOutOthers: () => ask('POST', '/auth/logout-all', { keepThis: true }).then(() => undefined),

    account: async () => customerOf(await ask('GET', '/account')),
    change: async (c: CustomerChange) => customerOf(await ask('PATCH', '/account', { ...c })),

    devices: async () => listOf<Device>(await ask('GET', '/account/devices')),
    renameDevice: async (id: string, name: string) =>
      (await ask('PATCH', `/account/devices/${at(id)}`, { name })).device as Device,
    dropDevice: (id: string) => ask('DELETE', `/account/devices/${at(id)}`).then(() => undefined),

    async players(): Promise<{ items: Player[]; most: number }> {
      const a = await ask('GET', '/profiles');
      return { items: listOf<Player>(a), most: Number(a.most) || 0 };
    },
    /** The same `id` twice is the same player, so a lost answer never makes two of them. */
    addPlayer: async (id: string, p: PlayerAnswers) =>
      (await ask('POST', '/profiles', { id, ...p })).player as Player,
    changePlayer: async (id: string, p: PlayerAnswers) =>
      (await ask('PATCH', `/profiles/${at(id)}`, { ...p })).player as Player,
    dropPlayer: (id: string) => ask('DELETE', `/profiles/${at(id)}`).then(() => undefined),

    history: async () => listOf<SecurityEvent>(await ask('GET', '/account/history')),
    /** Everything that is kept about the customer, as the server gives it. */
    everything: async () => (await ask('GET', '/account/export')).export as Plain,

    /** A code for the deletion: to the account's address, or to this one when nobody is signed in. */
    askDeletion: async (email = '') =>
      challengeOf(
        email
          ? await unknown('POST', '/account/delete/request', { lang: around.lang(), email })
          : await ask('POST', '/account/delete/request', { lang: around.lang() }),
      ),
    /** The code itself is the proof, so this goes without being signed in as well. */
    deleteAccount: (challenge: string, code: string, signedIn: boolean) =>
      (signedIn ? ask : unknown)('DELETE', '/account', { challenge, code }).then(() => undefined),
  };
}
export type AccountClient = ReturnType<typeof accountClient>;

/** Six digits out of whatever was typed or pasted ("123 456", "Your code: 123456"). Pure. */
export function digitsOf(text: string): string {
  const six = /(?<!\d)\d{3}[\s-]?\d{3}(?!\d)/.exec(text);
  return (six?.[0] ?? text).replace(/\D/g, '').slice(0, 6);
}
/** Enough to catch a slip; whether the address exists, only the code shows. Pure. */
export const mailFits = (email: string): boolean =>
  email.length <= 160 && /^[^\s@,;<>()"]+@[^\s@,;<>()".]+(\.[^\s@,;<>()".]+)+$/.test(email.trim());
/** "1:05". Pure. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The address of our own server that leads to Google and back to this page. Pure. */
export const googleLink = (back: string, install: string, lang: Lang, campaign = ''): string =>
  `/api/v1/auth/google/web?${new URLSearchParams({
    return: back,
    install,
    lang,
    ...(campaign ? { campaign } : {}),
  })}`;

export type Back =
  | { readonly how: 'ok' | 'refused' | 'cancelled' | 'closed' | 'suspended' }
  /** Google cannot speak for this address: a code has to prove it first. */
  | { readonly how: 'prove_email'; readonly email: string; readonly link: string };
/** What stands after the # when Google sent somebody back. Pure. */
export function backFrom(hash: string): Back | null {
  const said = new URLSearchParams(hash.replace(/^#/, ''));
  const how = said.get('signin');
  if (how === 'prove_email') {
    const [email, link] = [said.get('email') ?? '', said.get('link') ?? ''];
    return mailFits(email) && link ? { how, email, link } : { how: 'refused' };
  }
  const known = ['ok', 'refused', 'cancelled', 'closed', 'suspended'] as const;
  const one = known.find((k) => k === how);
  if (one) return { how: one };
  return how ? { how: 'refused' } : null;
}

/** What this browser calls itself on the list of devices, and no more than that. Pure. */
export function browserOf(agent: string, touch = 0) {
  const first = (list: readonly (readonly [RegExp, string])[]) =>
    list.find(([is]) => is.test(agent))?.[1] ?? '';
  // An iPad says that it is a Mac.
  const tablet = /iPad/.test(agent) || (/Macintosh/.test(agent) && touch > 1);
  const os = tablet
    ? 'iPadOS'
    : first([
        [/iPhone/, 'iOS'],
        [/Android/, 'Android'],
        [/Windows/, 'Windows'],
        [/CrOS/, 'ChromeOS'],
        [/Macintosh/, 'macOS'],
        [/Linux/, 'Linux'],
      ]);
  const browser = first([
    [/Edg/, 'Edge'],
    [/OPR\//, 'Opera'],
    [/SamsungBrowser/, 'Samsung Internet'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ]);
  const kind: 'desktop-browser' | 'mobile-browser' =
    tablet || /Mobi|iPhone|Android/.test(agent) ? 'mobile-browser' : 'desktop-browser';
  return { kind, device: { name: [browser, os].filter(Boolean).join(', '), os } };
}
