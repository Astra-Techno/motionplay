/**
 * The account of this device: who is signed in, whose turn it is, what the server said last. It never
 * holds up a game: everything is asked for after the menu is there, and what the server does not
 * answer stays as it was. No DOM: the transport, the storage and the clocks come in.
 */
import type { AccountConfig } from './config';
import { isDetail, say, type Decision, type GameFacts } from './decide';
import { createErrorNotes } from './errors';
import { checkGames, mayPlay } from './gate';
import {
  KEYS,
  fieldsOf,
  isFields,
  listOf,
  newId,
  readJson,
  textOf,
  timeOf,
  utc,
  type Fields,
  type Store,
} from './keys';
import { checkNews, closeNews, nextNews, type News } from './news';
import { CLOCK_SLACK_MS, readPaper, type Paper } from './paper';
import { checkPlayer, checkPlayers, isChild, type Player } from './players';
import { ADAPTERS } from './progress/adapters';
import { GUEST, HALL, createLocker, type Locker } from './progress/locker';
import { createProgressSync } from './progress/sync';
import { createQueue } from './queue';
import type { Round, RoundListener } from './rounds';
import { builtInSettings, checkSettings, type RemoteSettings } from './settings';
import { answered, errorOf, type Answer, type ApiTransport } from './transport';
import { usageEvent, usageLimits, type UsageType } from './usage';

export type Lang = 'en' | 'ta';
export interface Customer {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly lang: Lang;
  /** Two letters, or ''. */
  readonly country: string;
  /** Null: not asked yet. */
  readonly marketing: boolean | null;
  readonly analytics: boolean | null;
  readonly providers: readonly string[];
  readonly plan: string;
  readonly badges: readonly string[];
}
export interface Device {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly os: string;
  readonly version: string;
  readonly lastSeenAt: number | null;
  readonly current: boolean;
  readonly signedIn: boolean;
}

export interface AccountState {
  /** The server has answered once, or can't be reached. */
  ready: boolean;
  online: 'unknown' | 'yes' | 'no';
  /** The server has its accounts switched off at the moment. */
  off: boolean;
  signedIn: boolean;
  /** Why the server ended the last session; '' otherwise. */
  signedOutWhy: string;
  suspended: boolean;
  customer: Customer | null;
  players: readonly Player[];
  /** The most players an account may have; 0: no limit. */
  mostPlayers: number;
  /** Null: a guest plays. */
  playerId: string | null;
  settings: RemoteSettings;
  waysIn: { email: boolean; googleWeb: boolean; googleApp: boolean };
  news: News | null;
  lang: Lang;
  /** A guest's own choice on this device; null: never asked. */
  guestUsage: boolean | null;
  /** A round was played to its end on this device: now the question about figures may come. */
  played: boolean;
  /** What each player has achieved, as `game code`. */
  achieved: Readonly<Record<string, readonly string[]>>;
  /** This device has a guest's progress, and nobody has said whose it is. */
  question: boolean;
  /** Goes up whenever a game may have opened or closed. */
  decided: number;
}

export interface AccountOptions {
  readonly transport: ApiTransport;
  readonly store: Store;
  readonly config: Pick<AccountConfig, 'offlineKeys'>;
  readonly install: string;
  readonly app: { readonly version: string | null; readonly device: string };
  /** The games of this app. */
  readonly games: readonly string[];
  readonly now: () => number;
  readonly random: () => number;
  readonly subtle: SubtleCrypto | undefined;
  /** What the device speaks. */
  readonly deviceLang: Lang;
  /** From the 3-2-1 to the end of a round nothing is asked or sent. */
  readonly busy: () => boolean;
  /** A game is on the screen, also between its rounds: whose records it has does not change. */
  readonly inGame: () => boolean;
  readonly opened: () => ReadonlySet<string>;
  /** An exhibition: nothing belongs to an account. */
  readonly hall: () => boolean;
  /** Known from the app's native part; a browser remembers it as a hint. */
  readonly signedIn?: boolean;
  /** Vue's `reactive` in the app. */
  readonly reactive?: <T extends object>(state: T) => T;
}

/** The server is asked again after this long at the earliest. */
export const FRESH_MS = 15 * 60_000;
/** And after this long when it did not answer. */
const AGAIN_MS = 60_000;
/** Why the server ended a session: still said after the app was closed, until somebody signs in again. */
const STILL_TOLD = ['suspended', 'reused', 'device'];
const ROUNDS_DAYS = 90;
const DAY = 86_400_000;

const hard = (level: string | null): Fields => (level ? { difficulty: level } : {});
const yesNo = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

export function checkCustomer(raw: unknown): Customer | null {
  if (!isFields(raw) || typeof raw['email'] !== 'string') return null;
  return {
    id: textOf(raw['id'], 40),
    email: raw['email'],
    name: textOf(raw['name'], 80),
    lang: raw['lang'] === 'ta' ? 'ta' : 'en',
    country: textOf(raw['country'], 2),
    marketing: yesNo(raw['marketing']),
    analytics: yesNo(raw['analytics']),
    providers: listOf(raw['providers']).map((p) => textOf(p, 20)),
    plan: textOf(fieldsOf(raw['plan'])['name'], 60),
    badges: listOf(raw['badges']).map((b) => textOf(b, 40)),
  };
}
function checkDevice(raw: unknown): Device | null {
  const d = fieldsOf(raw);
  const id = textOf(d['id'], 40);
  if (!id) return null;
  return {
    id,
    name: textOf(d['name'], 60),
    kind: textOf(d['kind'], 20),
    os: textOf(d['os'], 40),
    version: textOf(d['version'], 20),
    lastSeenAt: timeOf(d['lastSeenAt']),
    current: d['current'] === true,
    signedIn: d['signedIn'] === true,
  };
}
function checkDecisions(raw: unknown): Record<string, Decision> | null {
  if (!isFields(raw)) return null;
  const out: Record<string, Decision> = {};
  for (const [id, v] of Object.entries(raw)) {
    const d = fieldsOf(v);
    // A newer server may have a reason that this app does not know: then only yes or no counts.
    const allowed = d['allowed'] === true;
    const detail = isDetail(d['detail']) ? d['detail'] : allowed ? 'free_for_all' : 'switched_off';
    const until = timeOf(d['until']);
    const known = say(detail, until === null ? null : utc(until));
    out[id] = known.allowed === allowed ? known : say(allowed ? 'free_for_all' : 'switched_off');
  }
  return out;
}

export type Account = ReturnType<typeof createAccount>;

export function createAccount(o: AccountOptions) {
  const { store, transport } = o;

  // ---- What this device remembers.
  const hints = fieldsOf(readJson(store, KEYS.hints));
  const hintedWhy = textOf(hints['why'], 20);
  const kept = fieldsOf(readJson(store, KEYS.server));
  let games: Record<string, GameFacts> = checkGames(kept['games']);
  let document = kept['document'];
  /** The latest time known here, and how far this device's clock is from the server's. */
  let latest = Number(kept['latest']) || 0;
  let skew = Number(kept['skew']) || 0;
  let paper: Paper | null = null;
  let answers: Record<string, Decision> | null = null;
  let news: readonly News[] = [];
  let lookedAt = -Infinity;
  let looking: Promise<void> | null = null;
  /** What the account said about usage figures, for a start without internet. */
  let agreed = hints['agreed'] === true;
  /** A "no" to figures that the server has not heard yet. Here it holds at once. */
  let saidNo = hints['saidNo'] === true;

  const initial: AccountState = {
    ready: false,
    online: 'unknown',
    off: false,
    signedIn: o.signedIn ?? hints['signedIn'] === true,
    signedOutWhy: o.signedIn !== true && STILL_TOLD.includes(hintedWhy) ? hintedWhy : '',
    suspended: kept['suspended'] === true,
    customer: null,
    players: checkPlayers(readJson(store, KEYS.players)),
    mostPlayers: 0,
    playerId: null,
    settings: checkSettings(kept['settings']) ?? builtInSettings,
    waysIn: { email: true, googleWeb: false, googleApp: false },
    news: null,
    lang: hints['lang'] === 'ta' || hints['lang'] === 'en' ? hints['lang'] : o.deviceLang,
    guestUsage: yesNo(hints['usage']),
    played: hints['played'] === true,
    achieved: {},
    question: false,
    decided: 0,
  };
  const state = o.reactive ? o.reactive(initial) : initial;
  if (!state.signedIn) state.players = [];
  const remembered = hints['player'];
  if (state.players.some((p) => p.id === remembered)) state.playerId = remembered as string;

  const saveHints = (): void =>
    store.setItem(
      KEYS.hints,
      JSON.stringify({
        signedIn: state.signedIn,
        lang: state.lang,
        player: state.playerId,
        usage: state.guestUsage,
        agreed,
        ...(saidNo ? { saidNo } : {}),
        ...(state.played ? { played: true } : {}),
        ...(STILL_TOLD.includes(state.signedOutWhy) ? { why: state.signedOutWhy } : {}),
      }),
    );
  function saveServer(): void {
    const list = Object.entries(games).map(([id, g]) => ({ id, ...g }));
    store.setItem(
      KEYS.server,
      JSON.stringify({
        settings: state.settings,
        games: list,
        document,
        latest,
        skew,
        suspended: state.suspended,
      }),
    );
  }
  function savePlayers(): void {
    if (state.players.length) store.setItem(KEYS.players, JSON.stringify(state.players));
    else store.removeItem(KEYS.players);
  }
  const serverNow = (): number => o.now() + skew;

  // ---- Progress.
  const locker: Locker = createLocker({
    store,
    adapters: ADAPTERS,
    stamp: () => utc(serverNow()),
    newName: () => newId().slice(-12),
    opened: o.opened,
  });
  const sync = createProgressSync(transport, locker, (game) => o.games.includes(game));
  const ownerNow = (): string => (o.hall() ? HALL : (state.playerId ?? GUEST));
  /**
   * A game that already runs in this page has the records of before in its memory: the page has to be
   * loaded again before the next one opens.
   */
  let stale = false;
  const touched = (changed = true): void => {
    if (changed && o.opened().size > 0) stale = true;
  };
  /** The games' records follow whoever plays. */
  function settle(): void {
    if (o.inGame()) return; // when it is closed
    if (o.hall() && locker.owner() === null) return; // nothing here belongs to anybody
    touched(locker.switchTo(ownerNow()));
  }
  settle();
  locker.bring();
  function showAchieved(): void {
    state.achieved = Object.fromEntries(
      state.players.map((p) => [p.id, locker.marks(p.id).map((m) => `${m.game} ${m.code}`)]),
    );
  }
  showAchieved();

  // ---- Things that wait for a good moment.
  const rounds = createQueue({
    store,
    key: KEYS.rounds,
    when: 'endedAt',
    now: o.now,
    random: o.random,
    batch: 50,
    bytes: 36_000,
    most: 300,
    oldestMs: ROUNDS_DAYS * DAY,
    send: (items) => ask('POST', '/game-sessions', { items }),
  });
  const figures = createQueue({
    store,
    key: KEYS.usage,
    when: 'at',
    now: o.now,
    random: o.random,
    batch: usageLimits.batch,
    bytes: usageLimits.bytes - 1000,
    most: usageLimits.queue,
    oldestMs: usageLimits.oldestDays * DAY,
    send: (items) => ask('POST', '/analytics/batch', { consent: true, items }),
  });

  const player = (): Player | null => state.players.find((p) => p.id === state.playerId) ?? null;
  /** A clear yes, of the account or, for a guest, of this device. */
  const mayCount = (): boolean =>
    !o.hall() &&
    state.settings.analytics_enabled &&
    (state.signedIn ? agreed : state.guestUsage === true);
  function note(type: UsageType, game?: string, data: Fields = {}, at = o.now()): void {
    if (!mayCount()) return;
    const event = usageEvent(
      { id: newId(), type, at: utc(at + skew), ...(game ? { game } : {}), data },
      isChild(player()),
    );
    if (event) figures.add(event);
  }
  const errors = createErrorNotes((where, code) => note('app_error', undefined, { where, code }));

  // ---- The server.
  function decidedAnew(): void {
    state.decided++;
  }
  function heard(a: Answer): void {
    state.online = answered(a) || a.problem === 'off' ? 'yes' : 'no';
    if (state.online === 'yes') state.off = !answered(a);
  }
  async function ask(...a: Parameters<ApiTransport['request']>): Promise<Answer> {
    const answer = await transport.request(...a);
    heard(answer);
    return answer;
  }
  async function checkDocument(): Promise<void> {
    const r = await readPaper(document, {
      keys: o.config.offlineKeys,
      install: o.install,
      nowMs: serverNow(),
      latestMs: latest,
      subtle: o.subtle,
    });
    paper = 'problem' in r ? null : r;
    if (serverNow() > latest) latest = serverNow();
    decidedAnew();
  }
  /** Before the first game opens, the document of the last time has been looked at. */
  const begun = document ? checkDocument() : Promise.resolve();

  function takeCustomer(raw: unknown): void {
    const heardOf = checkCustomer(raw);
    if (!heardOf) return;
    if (heardOf.analytics === false) saidNo = false;
    const customer = saidNo ? { ...heardOf, analytics: false } : heardOf;
    state.customer = customer;
    state.suspended = false;
    state.signedOutWhy = '';
    if (state.lang !== customer.lang) state.lang = customer.lang;
    if (!state.signedIn) state.signedIn = true;
    agreed = customer.analytics === true;
    saveHints();
    if (!agreed) figures.clear();
  }
  /** Nobody is signed in any more; `players`: what the players did here is forgotten too. */
  function leave(why: string, players: 'keep' | 'forget' | 'stays'): void {
    state.signedIn = false;
    state.signedOutWhy = why;
    state.customer = null;
    state.players = [];
    state.playerId = null;
    state.question = false;
    agreed = saidNo = false;
    answers = null;
    document = null;
    paper = null;
    lookedAt = -Infinity;
    rounds.clear();
    figures.clear();
    if (players === 'stays') {
      locker.stayHere();
      touched();
    } else settle();
    if (players === 'forget') locker.keepOnly([]);
    savePlayers();
    saveHints();
    saveServer();
    decidedAnew();
  }

  async function loadPlayers(): Promise<void> {
    const a = await ask('GET', '/profiles');
    if (!answered(a) || !a.ok) return;
    takePlayers(checkPlayers(a.body['items']));
    state.mostPlayers = Number(a.body['most']) || 0;
  }
  function takePlayers(list: readonly Player[]): void {
    state.players = list;
    if (state.playerId !== null && !list.some((p) => p.id === state.playerId)) {
      state.playerId = null; // taken off the list on another device
      saveHints();
      settle();
    }
    locker.keepOnly(list.map((p) => p.id));
    savePlayers();
    showAchieved();
    state.question = list.length > 0 && !o.hall() && locker.hasQuestion();
  }

  async function lookNow(): Promise<void> {
    lookedAt = o.now();
    const config = await ask('GET', '/config');
    if (!answered(config) || !config.ok) {
      state.ready = true;
      return; // what was known stays
    }
    const time = timeOf(config.body['serverTime']);
    if (time !== null) {
      const off = time - o.now();
      skew = Math.abs(off) > CLOCK_SLACK_MS ? off : 0;
      latest = Math.max(time, serverNow());
    }
    const settings = checkSettings(config.body['settings']);
    if (settings) state.settings = settings;
    const ways = fieldsOf(config.body['signIn']);
    state.waysIn = {
      email: ways['email'] === true,
      googleWeb: ways['googleWeb'] === true,
      googleApp: ways['googleApp'] === true,
    };
    // First, because it renews the session: the open addresses would take us for a guest.
    if (state.signedIn) {
      const a = await ask('GET', '/account');
      if (answered(a) && a.ok) takeCustomer(a.body['customer']);
      else if (errorOf(a) === 'suspended') state.suspended = true;
      if (saidNo && state.customer) await tellNo();
      if (state.signedIn && !state.suspended) await loadPlayers();
    }
    const wasSignedIn = state.signedIn;
    const [list, has, said] = await Promise.all([
      ask('GET', '/games'),
      ask('GET', '/entitlements'),
      ask('GET', '/announcements'),
    ]);
    if (answered(list) && list.ok) {
      const found = checkGames(list.body['items']);
      if (Object.keys(found).length) games = found;
    }
    if (answered(has) && has.ok && wasSignedIn === state.signedIn) {
      answers = checkDecisions(has.body['games']);
      document = state.signedIn ? has.body['document'] : null;
      await checkDocument();
    }
    if (answered(said) && said.ok) news = checkNews(said.body['items']);
    state.news = nextNews(news, store, serverNow());
    state.ready = true;
    saveServer();
    decidedAnew();
    const p = state.playerId;
    if (p) {
      await sync.pull(p);
      await send();
      showAchieved();
    }
  }
  /** Asks the server for what may have changed, at most every quarter of an hour and never in a round. */
  function look(force = false): Promise<void> {
    if (o.hall() || o.busy() || o.inGame()) return Promise.resolve();
    const rest = state.online === 'no' ? AGAIN_MS : FRESH_MS;
    if (!force && o.now() - lookedAt < rest) return Promise.resolve();
    return (looking ??= lookNow().finally(() => (looking = null)));
  }

  /** Takes in and sends what there is, if nobody plays. */
  async function send(): Promise<void> {
    if (o.busy() || o.hall()) return;
    if (!locker.collect()) return; // another tab has changed the player
    const quiet = (): boolean => !o.busy() && !o.hall() && state.online !== 'no';
    if (state.signedIn) {
      // Everybody's: somebody may have played without internet before the one who plays now.
      for (const p of state.players) if (quiet()) await sync.push(p.id);
      await rounds.flush(quiet);
    }
    if (mayCount()) await figures.flush(quiet);
  }

  const listener: RoundListener = {
    started(game, controls, level, nth) {
      errors.fresh();
      if (!o.hall())
        note('game_started', game, { input: controls, ...hard(level), nth: Math.min(1000, nth) });
    },
    ended(r: Round) {
      if (o.hall()) return;
      if (r.result === 'completed') {
        locker.noteScore(r.game, r.score);
        if (!state.played) {
          state.played = true;
          saveHints();
        }
      }
      locker.collect();
      showAchieved();
      if (state.signedIn && r.seconds > 0)
        rounds.add({
          id: newId(),
          game: r.game,
          ...(state.playerId ? { profile: state.playerId } : {}),
          startedAt: utc(r.startedAt + skew),
          endedAt: utc(r.endedAt + skew),
          seconds: r.seconds,
          score: r.score,
          result: r.result,
          ...hard(r.level),
        });
      note(r.result === 'completed' ? 'game_completed' : 'game_left', r.game, {
        seconds: r.seconds,
        paused: r.paused,
        pauses: r.pauses,
        ...hard(r.level),
        ...(r.exit ? { exit: r.exit } : {}),
      });
      if (r.lost) note('tracking_lost', r.game, { times: Math.min(1000, r.lost) });
      const s = r.smoothness;
      if (s)
        note('performance', r.game, {
          fps: Math.round(s.fps),
          readings: Math.round(s.processedHz),
          modelMs: Math.round(s.inferenceMs),
          tier: s.tier,
        });
    },
    loaded: (game, ms) => note('game_loaded', game, { ms: Math.round(ms) }),
    camera(game, controls, ms, failed) {
      if (failed === null) note('camera_ok', game, { input: controls, ms: Math.round(ms) });
      else note('camera_failed', game, { input: controls, why: failed });
    },
    error(where, code) {
      if (mayCount()) errors.add(where, code);
    },
  };

  const changed = async (a: Promise<Answer>): Promise<string> => {
    const answer = await a;
    if (answered(answer) && answer.ok && answer.body['customer'])
      takeCustomer(answer.body['customer']);
    return errorOf(answer);
  };
  const tellNo = (): Promise<string> => changed(ask('PATCH', '/account', { analytics: false }));
  function change(fields: Fields): Promise<string> {
    if ('analytics' in fields) {
      saidNo = fields['analytics'] === false;
      if (saidNo) {
        // What waits here goes before anybody is asked, also without internet.
        agreed = false;
        figures.clear();
        if (state.customer) state.customer = { ...state.customer, analytics: false };
      }
      saveHints();
    }
    return changed(ask('PATCH', '/account', fields));
  }
  function setGuestUsage(yes: boolean): void {
    state.guestUsage = yes;
    saveHints();
    if (!yes) figures.clear();
  }

  return {
    state,
    begun,
    listener,
    player,
    look,
    send,
    settle,
    /** May this game open, as far as this device knows? At once, also without internet. */
    mayPlay: (game: string): Decision =>
      o.hall() || state.off
        ? say('free_for_all')
        : mayPlay(
            {
              answers,
              settings: state.settings,
              games,
              paper,
              signedIn: state.signedIn,
              suspended: state.suspended,
              app: o.app,
              nowMs: serverNow(),
            },
            game,
          ),
    /** Everybody has to sign in first. */
    mustSignIn: (): boolean =>
      !state.signedIn &&
      !state.off &&
      (state.settings.login_required || !state.settings.guest_play_enabled),
    noteOpened: () => note('app_opened'),
    /** Other facts that belong to no game, such as a visit or a spoken command. */
    noteUse: (type: UsageType, data: Fields, at?: number) => note(type, undefined, data, at),
    mayCount,
    childPlays: (): boolean => isChild(player()),
    /** The session answer of a sign-in. */
    async enter(body: Fields): Promise<{ isNew: boolean }> {
      answers = null;
      takeCustomer(body['customer']);
      saveHints();
      await loadPlayers();
      // One that began before belongs to a guest: what it brings is not what counts now.
      void (looking ?? Promise.resolve()).then(() => look(true));
      return { isNew: body['isNew'] === true };
    },
    /** The server, or the app's native part, says that the session is over. */
    signedOut(why: string): void {
      if (state.signedIn) leave(why, 'keep');
    },
    setLang(lang: Lang): void {
      state.lang = lang;
      saveHints();
      if (state.signedIn && state.customer?.lang !== lang)
        void changed(ask('PATCH', '/account', { lang }));
    },
    change,
    setGuestUsage,
    /**
     * May the menu ask about usage figures now? Once: a guest on this device, and the account on all of
     * its devices, but not where the guest has just said no. Never a child, and only when a yes
     * would count.
     */
    mayAskUsage: (): boolean =>
      state.played &&
      state.ready &&
      !o.hall() &&
      !state.off &&
      !state.suspended &&
      state.settings.analytics_enabled &&
      !isChild(player()) &&
      (state.signedIn
        ? state.customer?.analytics === null && state.guestUsage !== false
        : state.guestUsage === null),
    answerUsage(yes: boolean): Promise<string> {
      if (state.signedIn) return change({ analytics: yes });
      setGuestUsage(yes);
      return Promise.resolve('');
    },
    /** Before a game opens: does this page have somebody else's records in its memory? */
    mustReload(): boolean {
      settle();
      return stale;
    },
    choosePlayer(id: string | null): void {
      if (id !== null && !state.players.some((p) => p.id === id)) return;
      if (state.playerId === id) return;
      locker.collect();
      const before = state.playerId;
      state.playerId = id;
      saveHints();
      settle();
      if (before) void sync.push(before);
      if (id) void sync.pull(id);
    },
    /** What the guest did on this device: to one of the players, or (null) it stays the guest's. */
    answerQuestion(id: string | null): void {
      locker.answer(id);
      touched(id !== null);
      state.question = false;
      showAchieved();
      if (id) void sync.push(id);
    },
    async savePlayer(
      id: string | null,
      fields: Fields,
    ): Promise<{ readonly error: string; readonly id: string | null }> {
      // The same new player, sent twice because the answer got lost, is still one.
      const a = id
        ? await ask('PATCH', `/profiles/${id}`, fields)
        : await ask('POST', '/profiles', fields);
      const saved = answered(a) && a.ok ? checkPlayer(a.body['player']) : null;
      if (saved) {
        const list = state.players.some((p) => p.id === saved.id)
          ? state.players.map((p) => (p.id === saved.id ? saved : p))
          : [...state.players, saved];
        takePlayers(list);
      }
      return { error: saved ? '' : errorOf(a) || 'unavailable', id: saved?.id ?? null };
    },
    async removePlayer(id: string): Promise<string> {
      const error = errorOf(await ask('DELETE', `/profiles/${id}`));
      if (error && error !== 'not_found') return error;
      takePlayers(state.players.filter((p) => p.id !== id));
      return '';
    },
    async devices(): Promise<readonly Device[] | null> {
      const a = await ask('GET', '/account/devices');
      if (!answered(a) || !a.ok) return null;
      return listOf(a.body['items'])
        .map(checkDevice)
        .filter((d): d is Device => d !== null);
    },
    renameDevice: async (id: string, name: string) =>
      errorOf(await ask('PATCH', `/account/devices/${id}`, { name })),
    dropDevice: async (id: string) => errorOf(await ask('DELETE', `/account/devices/${id}`)),
    /** '' when it is done. Without the server nobody is signed out: its cookies are not ours to take. */
    async signOut(everywhere: boolean): Promise<string> {
      await send();
      if (saidNo) await tellNo();
      const a = await ask('POST', everywhere ? '/auth/logout-all' : '/auth/logout', {});
      const error = errorOf(a);
      if (error && error !== 'sign_in') return error;
      leave('', 'forget');
      return '';
    },
    requestDelete: (): Promise<Answer> => ask('POST', '/account/delete/request', {}),
    async deleteAccount(challenge: string, code: string): Promise<Answer> {
      const a = await ask('DELETE', '/account', { challenge, code });
      if (answered(a) && a.ok) leave('deleted', 'stays');
      return a;
    },
    closeNews(id: string): void {
      closeNews(id, store);
      state.news = nextNews(news, store, serverNow());
    },
    ask,
  };
}
