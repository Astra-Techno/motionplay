/**
 * Where the account server is (config/accounts.json). An empty address means: no accounts, and the
 * app is as it was before there were any. Loaded at the start of the app, so it stays this small.
 */
import raw from '../../../../config/accounts.json';

export interface AccountConfig {
  /** Without a slash at its end; '' when accounts are off. */
  readonly api: string;
  /** Public keys that the offline documents are signed with, by their `kid`. */
  readonly offlineKeys: Readonly<Record<string, JsonWebKey>>;
}

const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/;

/** Anything but a secure address (or this very computer, for tests) counts as none. */
export function checkApi(value: unknown): string {
  if (typeof value !== 'string' || !(value.startsWith('https://') || LOCAL.test(value))) return '';
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash) return '';
    return url.href.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/** `instead`: another address, given to a test build. */
export function readConfig(value: unknown, instead?: unknown): AccountConfig {
  const o = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const keys: Record<string, JsonWebKey> = {};
  if (typeof o['offlineKeys'] === 'object' && o['offlineKeys'] !== null)
    for (const [kid, key] of Object.entries(o['offlineKeys']))
      if (typeof key === 'object' && key !== null) keys[kid] = key as JsonWebKey;
  return { api: checkApi(instead || o['api']), offlineKeys: keys };
}

/** Browser tests of the development server put their own here before the page starts. */
type TestWindow = { __mpAccounts?: { api?: string; offlineKeys?: Record<string, JsonWebKey> } };

export const accountConfig: AccountConfig = readConfig(
  import.meta.env.DEV ? ((globalThis as TestWindow).__mpAccounts ?? raw) : raw,
  import.meta.env.VITE_ACCOUNTS_API,
);
