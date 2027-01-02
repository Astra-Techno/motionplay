/**
 * Joins the account part to this page: one account for the whole app, made when door.ts has found
 * out that there are accounts, and never for a hall that has nothing to keep apart.
 */
import { reactive, watch } from 'vue';
import { exhibition } from '../exhibition/store';
import { getNativeLink, isNativeApp, type AccountMessage } from '../input/nativeApp';
import { resolveGraphics } from '../stage/graphics';
import { createAccount, type Account, type Lang } from './account';
import { accountConfig } from './config';
import { browserKind, browserName } from './device';
import { accountsShown, appSaid, lookForAccounts } from './door';
import { codeOf } from './errors';
import { gameOnScreen, listenToGames, openedGames, roundRuns } from './hooks';
import { KEYS, newId, safeStore, utc, type Fields } from './keys';
import { ADAPTERS } from './progress/adapters';
import { HALL, createLocker } from './progress/locker';
import { takeRemote } from '../store/remote';
import { countUses } from '../store/uses';
import { followRounds } from './rounds';
import { UUID } from './shapes';
import {
  nativeTransport,
  oneAtATime,
  webTransport,
  type ApiTransport,
  type NativeTransport,
} from './transport';
import { createVisits } from './visits';
import { createBox, type Box } from '../feedback/box';
import { createPrompt, type Prompt } from '../feedback/prompt';
import { noteError } from '../feedback/lately';
import contract from '../../../../website/contracts/games.json';

/** After a round the screen belongs to its result first. */
const REST_MS = 4000;
const EVERY_MS = 60_000;
/** How often the length of a visit is written down. */
const LOOK_MS = 30_000;

const store = safeStore(() => localStorage);
const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
const said = browserName(agent);

/** The browser's own number for this installation, made when it is first needed. */
function webInstall(): string {
  const known = store.getItem(KEYS.install);
  if (known && UUID.test(known)) return known;
  const made = newId();
  store.setItem(KEYS.install, made);
  return made;
}

export interface Here {
  readonly account: Account;
  readonly transport: ApiTransport;
  /** Android's own Google window; null in a browser. */
  readonly native: NativeTransport | null;
  readonly install: string;
  /** What goes along with a sign-in, so that people know this device in their list. */
  readonly device: { readonly name: string; readonly os: string };
  /** Worked with a remote: a number pad on the screen, and Android's keyboard for an address. */
  readonly tv: boolean;
  readonly box: Box;
  readonly prompt: Prompt;
}

let here: Here | null = null;

/** The account part of this page. Ask for it only after `openAccount`. */
export function useHere(): Here {
  if (!here) throw new Error('openAccount() first');
  return here;
}

function make(): Here {
  const inApp = isNativeApp();
  const app = appSaid.value;
  const link = inApp ? getNativeLink() : null;
  const tv = app
    ? app.device.kind.startsWith('android-tv')
    : resolveGraphics('auto', agent).tvDetected;
  const kind = app
    ? app.device.kind
    : browserKind({ userAgent: agent, touchPoints: navigator.maxTouchPoints ?? 0, tv });
  const install = app?.install || webInstall();
  const native = link ? nativeTransport(link, () => account.state.lang) : null;
  const transport =
    native ??
    webTransport({
      api: accountConfig.api,
      fetch: (...a) => fetch(...a),
      store,
      install: () => install,
      device: kind,
      lang: () => account.state.lang,
      now: () => Date.now(),
      alone: oneAtATime(store, navigator.locks, () => Date.now()),
      onSignedOut: (why) => account.signedOut(why),
    });
  const account: Account = createAccount({
    transport,
    store,
    config: accountConfig,
    install,
    app: { version: app?.version || null, device: kind },
    games: contract.ids,
    now: () => Date.now(),
    random: Math.random,
    subtle: globalThis.crypto?.subtle,
    deviceLang: (navigator.language.startsWith('ta') ? 'ta' : 'en') satisfies Lang,
    busy: roundRuns,
    inGame: gameOnScreen,
    opened: openedGames,
    hall: () => exhibition.on,
    ...(app ? { signedIn: app.signedIn } : {}),
    reactive: (state) => reactive(state) as unknown as typeof state,
  });
  link?.subscribe((m) => {
    if (m.t === 'account') fromApp(m, account);
  });
  const device = app ? { name: app.device.name, os: app.device.os } : said;
  const now = (): number => Date.now();
  const box = createBox({
    store,
    key: KEYS.feedback,
    transport,
    now,
    random: Math.random,
    who: () => (account.state.signedIn ? (account.state.customer?.id ?? null) : null),
  });
  const prompt = createPrompt(store, KEYS.prompt, now);
  return { account, transport, native, install, device, tv, box, prompt };
}
function fromApp(m: AccountMessage, account: Account): void {
  if ('state' in m && m.state === 'signedOut') account.signedOut(m.why);
}

/** Sends and asks when nobody plays: never at once, never in a hidden page. */
function keepUp({ account, box, prompt }: Here): void {
  let onRoundEnd = (): void => undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = (ms: number): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.hidden || roundRuns() || exhibition.on) return;
      const idle = window.requestIdleCallback ?? ((work: () => void) => setTimeout(work, 50));
      idle(() => void account.look().then(() => Promise.all([account.send(), box.flush()])));
    }, ms);
  };
  const follow = followRounds(
    {
      ...account.listener,
      ended(round) {
        account.listener.ended(round);
        onRoundEnd();
        if (round.result === 'completed' && !exhibition.on) prompt.played(round.game);
        soon(REST_MS);
      },
    },
    () => performance.now(),
    () => Date.now(),
  );
  listenToGames({
    ...follow,
    left(...a) {
      follow.left(...a);
      soon(1000);
    },
  });
  countUses((type, data) => account.noteUse(type, data));
  const visits = createVisits({
    store,
    key: KEYS.visit,
    now: () => Date.now(),
    may: account.mayCount,
    ended: ({ at, ...visit }) => account.noteUse('app_session', visit, at),
  });
  visits.begin();
  visits.used();
  for (const event of ['pointerdown', 'keydown'])
    window.addEventListener(event, () => visits.used(), { capture: true, passive: true });
  setInterval(() => {
    if (roundRuns()) visits.used();
    visits.look(document.hidden);
  }, LOOK_MS);
  document.addEventListener('visibilitychange', () => visits.look(!document.hidden));
  window.addEventListener('pagehide', () => visits.closing());
  onRoundEnd = () => visits.round();

  // Whatever nobody caught: only which kind it was. Messages of other sites come without an error.
  const broke = (reason: unknown): void => {
    const code = reason ? codeOf(reason) : null;
    if (code) noteError(code);
    if (code) account.listener.error(gameOnScreen() ? 'game' : 'page', code);
  };
  window.addEventListener('error', (e) => broke(e.error));
  window.addEventListener('unhandledrejection', (e) => broke(e.reason));
  // Nothing of it is lost when the page goes: it is in the storage, and goes out the next time.
  setInterval(() => soon(0), EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) soon(500);
  });
  window.addEventListener('online', () => {
    void account
      .look(account.state.online === 'no')
      .then(() => Promise.all([account.send(), box.flush()]));
  });
}

/** Null where there are no accounts, and in an exhibition. */
export async function openAccount(): Promise<Here | null> {
  if (!(await lookForAccounts())) return null;
  if (!here) {
    here = make();
    keepUp(here);
    // The organiser switched the exhibition on or off: the records change hands.
    watch(
      () => exhibition.on,
      () => here?.account.settle(),
      { flush: 'sync' },
    );
    watch(
      () => [here?.account.state.settings, accountsShown.value, here?.account.state.off] as const,
      ([settings, shown, off]) => settings && takeRemote(settings, shown && !off),
      { immediate: true },
    );
    void here.account.look().then(() => here?.account.noteOpened());
  }
  await here.account.begun;
  return accountsShown.value ? here : null;
}

/** In a hall nothing is asked. But the family's records make room for the visitors' ones. */
function makeRoom(address: string): boolean {
  if (here) here.account.settle();
  const changed = here
    ? here.account.mustReload()
    : createLocker({
        store,
        adapters: ADAPTERS,
        stamp: () => utc(Date.now()),
        newName: newId,
        opened: openedGames,
      }).switchTo(HALL) && openedGames().size > 0;
  if (changed) location.assign(address);
  return !changed;
}

const closedAt = (account: Account, game: string): string | null =>
  account.mayPlay(game).allowed ? null : `/account/closed/${game}`;

/** Where somebody learns why this game does not open; null: it does. */
export async function closedAddress(game: string): Promise<string | null> {
  const one = await openAccount();
  return one && closedAt(one.account, game);
}

/** See door.ts. An address sends the player there instead; false: this page is being loaded again. */
export async function enterGame(game: string, address: string): Promise<boolean | string> {
  if (exhibition.on) return makeRoom(address);
  const one = await openAccount();
  if (!one) return true;
  const { account } = one;
  const closed = closedAt(account, game);
  if (closed) return closed;
  if (account.mustReload()) {
    location.assign(address);
    return false;
  }
  return true;
}

/** The fields that go along with a sign-in. */
export const withDevice = (fields: Fields): Fields => ({ ...fields, device: useHere().device });
