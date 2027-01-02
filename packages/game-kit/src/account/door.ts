/**
 * The only piece of the account part that the app always has: are there accounts here? Everything
 * else is loaded when the answer is yes, and never in exhibition mode: a hall has no account.
 */
import { computed, shallowRef } from 'vue';
import { exhibition } from '../exhibition/store';
import { getNativeLink, isNativeApp, type AccountReady } from '../input/nativeApp';
import { accountConfig } from './config';
import { KEYS } from './keys';

/**
 * The app always answers, also that it has no accounts. A weak TV box that has just started may need
 * some seconds for it; giving up too early would hide the sign-in and the family's players.
 */
const ANSWER_MS = 10_000;

const there = shallowRef(false);
/** What the Android app said about itself. */
export const appSaid = shallowRef<AccountReady | null>(null);
/** The chip, the strip and the account pages show. */
export const accountsShown = computed(() => there.value && !exhibition.on);

let asked: Promise<void> | null = null;
function askApp(): Promise<void> {
  const link = getNativeLink();
  if (!link) return Promise.resolve();
  return new Promise((done) => {
    link.subscribe((m) => {
      if (m.t !== 'account' || !('state' in m) || m.state !== 'ready') return;
      appSaid.value = m;
      there.value = m.on;
      done();
    });
    setTimeout(done, ANSWER_MS);
    link.send({ t: 'account', do: 'hello' });
  });
}

/** In a browser the config says it; in the app its native part does, which also keeps the tokens. */
export async function lookForAccounts(): Promise<boolean> {
  if (exhibition.on) return false;
  if (!isNativeApp()) there.value = accountConfig.api !== '';
  else await (asked ??= askApp());
  return accountsShown.value;
}

function kept(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}
const accountsPossible = (): boolean =>
  isNativeApp() ? there.value || kept(KEYS.hints) : accountConfig.api !== '';

/**
 * Before the camera is chosen for a game: one that rests says so here, and not only after somebody has
 * fetched a phone and scanned a code.
 */
export function beforeCamera(game: string): true | Promise<true | string> {
  if (exhibition.on || !accountsPossible()) return true;
  return import('./main')
    .then((m) => m.closedAddress(game))
    .then((address) => address ?? true)
    .catch(() => true); // the game itself is asked again, and says what went wrong
}

/**
 * Before a game opens. Without accounts the answer is there at once and nothing is loaded. In a hall
 * the visitors' records are kept apart from the family's, if this device has any.
 */
export function beforeGame(game: string, address: string): true | Promise<boolean | string> {
  if (!accountsPossible() || (exhibition.on && !kept(KEYS.records))) return true;
  return import('./main')
    .then((m) => m.enterGame(game, address))
    .catch((err: unknown) => {
      console.warn('[account] the game opens without it', err);
      return true;
    });
}
