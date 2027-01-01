/** Who is signed in on this website, for the account page and the deletion page. */
import { reactive, readonly, ref } from 'vue';
import { langOf } from '../i18n';
import { settings } from '../settings';
import { accountClient, AccountError, browserOf, type Customer } from './api';
import { remember } from './before';

/** Random, made by this browser for itself. Only here once somebody opens the account page. */
const install = { place: 'site.install', now: '' };
function installId(): string {
  if (install.now) return install.now;
  try {
    const kept = localStorage.getItem(install.place);
    install.now = kept && /^[0-9a-f-]{36}$/.test(kept) ? kept : crypto.randomUUID();
    localStorage.setItem(install.place, install.now);
  } catch {
    install.now ||= crypto.randomUUID();
  }
  return install.now;
}

/** In the storage, where every tab sees it; without storage for this tab alone. */
let renewedAt = 0;
const renewed = {
  get: () => {
    try {
      return Math.max(renewedAt, Number(localStorage.getItem('site.account.renewed')) || 0);
    } catch {
      return renewedAt;
    }
  },
  set: (at: number) => {
    renewedAt = at;
    try {
      localStorage.setItem('site.account.renewed', String(at));
    } catch {
      /* No storage. */
    }
  },
};
/** A browser without locks is an old one: there each tab only waits for itself. */
async function alone<T>(work: () => Promise<T>): Promise<T> {
  if (!('locks' in navigator)) return work();
  return (await navigator.locks.request('site.account.renew', work)) as T;
}
const mine = () => browserOf(navigator.userAgent, navigator.maxTouchPoints);

export const client = accountClient({
  fetch: (url, init) => fetch(url, init),
  install: installId,
  device: () => mine().kind,
  lang: () => langOf(location.pathname),
  alone,
  renewed,
  now: () => Date.now(),
});
export const installNumber = installId;
export const thisDevice = () => mine().device;

interface State {
  /** `away`: the server did not answer, so nobody knows. */
  where: 'asking' | 'out' | 'in' | 'away';
  customer: Customer | null;
  /** Why they are out, when that is worth saying. */
  why: string;
  /** Whether the account was opened a moment ago. */
  isNew: boolean;
  google: boolean;
  email: boolean;
}
const state = reactive<State>({
  where: 'asking',
  customer: null,
  why: '',
  isNew: false,
  google: false,
  email: true,
});
export const account = readonly(state) as Readonly<State>;

export function entered(customer: Customer, isNew = false): void {
  Object.assign(state, { where: 'in', customer, why: '', isNew });
  remember(true);
}
export function left(why = ''): void {
  Object.assign(state, { where: 'out', customer: null, why, isNew: false });
  remember(false);
}
export function changed(customer: Customer): void {
  state.customer = customer;
}

/** What a refusal means for the whole page. True when it ended the visit to the account. */
function meant(err: unknown): boolean {
  if (!(err instanceof AccountError)) return false;
  if (err.code === 'accounts_off') settings.accounts.on = false;
  else if (err.code === 'signed_out') left(err.more.why);
  else if (err.code === 'sign_in') left();
  else if (err.code === 'suspended' && state.where !== 'out') left('suspended');
  else return false;
  return true;
}

/** Asks the server who is signed in, and how one can sign in. */
export async function look(): Promise<void> {
  // Whoever comes back to the page sees at once what was there.
  if (state.where !== 'in') state.where = 'asking';
  const ways = client.ways().then(
    (w) => Object.assign(state, w),
    () => undefined,
  );
  try {
    const customer = await client.account();
    await ways;
    entered(customer, state.isNew);
  } catch (err) {
    await ways;
    if (!meant(err)) state.where = 'away';
  }
}

/** One thing at a time: whether it runs, and what came in its way. */
export function useTask() {
  const busy = ref(false);
  const problem = ref<AccountError | null>(null);
  async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
    if (busy.value) return undefined;
    busy.value = true;
    problem.value = null;
    try {
      return await work();
    } catch (err) {
      if (!meant(err))
        problem.value = err instanceof AccountError ? err : new AccountError('unavailable');
      if (!(err instanceof AccountError)) console.warn('[account]', err);
      return undefined;
    } finally {
      busy.value = false;
    }
  }
  return { busy, problem, run };
}
