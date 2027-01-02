/**
 * The licence of this device: what it allows now. In the Android app the answer comes from the app,
 * which checks it in Java; in a browser the page checks by itself (the weaker way). A version
 * without licence keys is `off`: nothing is asked for and nothing is limited.
 *
 * It only ever says no to something new: a paid session that runs goes on to its end, free play and
 * everything already recorded stay open. So ask when something begins, not while it runs.
 */
import '../zodConfig';
import { reactive, readonly } from 'vue';
import { z } from 'zod';
import { getNativeLink, type NativeLicenceMessage, type NativeLink } from '../input/nativeApp';
import { createStore, type LocalStore } from '../store/local';
import {
  cleanText,
  decideLicence,
  endOf,
  graceEndOf,
  isWithdrawnList,
  LicenceRefused,
  readLicence,
  readWithdrawn,
  type Feature,
  type Licence,
  type LicenceKind,
  type LicenceProblem,
  type LicenceState,
  type WithdrawnList,
} from './licenceCheck';
import { browserDeviceCode } from './licenceDevice';

export type { Feature, LicenceKind, LicenceProblem, LicenceState } from './licenceCheck';
export { FEATURES, FEATURES_OF } from './licenceCheck';

export interface LicenceView {
  readonly state: LicenceState;
  /** The code people read out; null until it is known, or where there is none. */
  readonly code: string | null;
  /** The licence this is about; null in the built-in demo and without one. */
  readonly number: string | null;
  readonly kind: LicenceKind | null;
  readonly holder: string;
  readonly stations: number;
  /** Epoch ms; null: no end. In `grace` when the grace is over, in `ended` since when. */
  readonly until: number | null;
  readonly features: readonly string[];
  readonly games: 'all' | readonly string[];
  readonly next: { readonly number: string; readonly from: number } | null;
  /** This device's clock stands before a time it has already seen. */
  readonly clockBack: boolean;
  /** Who checks: the app, or the page itself. */
  readonly checkedBy: 'app' | 'page' | null;
}

const NOTHING: LicenceView = {
  state: 'off',
  code: null,
  number: null,
  kind: null,
  holder: '',
  stations: 1,
  until: null,
  features: [],
  games: 'all',
  next: null,
  clockBack: false,
  checkedBy: null,
};

/** Still open when everything else has ended: what was recorded belongs to the studio. */
const ALWAYS: readonly string[] = ['analytics_export'];

/** Pure: does this licence allow it, for something that begins now? */
export function allows(l: LicenceView, feature: Feature): boolean {
  if (l.state === 'off' || l.number === null)
    return l.state !== 'ended' || ALWAYS.includes(feature);
  if (ALWAYS.includes(feature)) return true;
  return l.state !== 'ended' && l.features.includes(feature);
}

/**
 * For the access decision of customer accounts (its `licensed` and `licence_over`). In a version
 * without licences the answer is "not licensed": nobody was asked, and nobody was given a right.
 */
export interface CommercialFact {
  readonly licensed: boolean;
  /** ISO time. With `licensed` false: since when it is over, or null when there never was one. */
  readonly until: string | null;
  readonly games: 'all' | readonly string[];
}
export function commercialFactOf(l: LicenceView): CommercialFact {
  return {
    licensed: l.state !== 'off' && l.state !== 'ended',
    until: l.state === 'off' || l.until === null ? null : new Date(l.until).toISOString(),
    games: l.games,
  };
}

export interface LicenceDeps {
  readonly link: () => NativeLink | null;
  /** The public keys for a browser; empty: off. */
  readonly keys: string;
  readonly deviceCode: () => Promise<string | null>;
  readonly subtle: () => SubtleCrypto;
  /** Epoch ms. */
  readonly now: () => number;
  /** Where a browser keeps its licences; null: the app keeps them. */
  readonly kept: () => LocalStore<KeptLicences>;
}

const keptSchema = z.object({
  licences: z.array(z.string()).catch([]),
  withdrawn: z.string().catch(''),
  demoFrom: z.number().catch(0),
  highest: z.number().catch(0),
  newest: z.number().catch(0),
});
export type KeptLicences = z.infer<typeof keptSchema>;
export const LICENCE_KEY = 'motionplay.licence.v1';
const MOST = 4;
const ANSWER_MS = 8_000;
let lastId = 0;

export interface LicenceDesk {
  readonly view: LicenceView;
  /** Whether this version knows licences at all: else there is nothing to show. */
  readonly known: boolean;
  start(): Promise<void>;
  /** Takes a licence or a list of withdrawn ones. null: taken. */
  use(text: string): Promise<LicenceProblem | null>;
  /** Every minute: time goes on. */
  tick(): void;
}

export function createLicence(deps: LicenceDeps): LicenceDesk {
  const view = reactive({ ...NOTHING }) as { -readonly [K in keyof LicenceView]: LicenceView[K] };
  const shared = reactive({ known: false });
  let link: NativeLink | null = null;

  // ------------------------------------------------------------ the app checks
  function fromApp(m: NativeLicenceMessage): void {
    shared.known = true;
    Object.assign(view, {
      ...NOTHING,
      state: m.state,
      code: m.code,
      checkedBy: 'app',
      until: m.until ?? null,
      number: m.number ?? null,
      kind: m.kind ?? null,
      holder: m.holder ?? '',
      stations: m.stations ?? 1,
      features: m.features ?? [],
      games: m.games ?? 'all',
      next: m.next ?? null,
      clockBack: m.clockBack === true,
    } satisfies LicenceView);
  }

  function useInApp(text: string): Promise<LicenceProblem | null> {
    const id = ++lastId;
    return new Promise((resolve) => {
      const done = (problem: LicenceProblem | null): void => {
        clearTimeout(timer);
        unsubscribe();
        resolve(problem);
      };
      const unsubscribe = link!.subscribe((m) => {
        if (m.t === 'licence' && m.id === id) done(m.problem ?? null);
      });
      const timer = setTimeout(() => done('busy'), ANSWER_MS);
      link!.send({ t: 'licence', do: 'use', id, text: cleanText(text) });
    });
  }

  // ------------------------------------------------------------ the page checks (LicenceStore.java)
  let kept: LocalStore<KeptLicences> | null = null;
  let held: Licence[] = [];
  let gone: WithdrawnList | null = null;
  const clock = (): number => Math.floor(deps.now() / 1000);

  function judge(): void {
    if (!kept) return;
    const c = clock();
    if (c > kept.state.highest) {
      const write = c - kept.state.highest >= 600;
      kept.state.highest = c;
      if (write) kept.save();
    }
    const v = decideLicence(held, kept.state.demoFrom, kept.state.highest);
    const ms = (s: number | null): number | null => (s === null ? null : s * 1000);
    Object.assign(view, {
      ...NOTHING,
      state: v.state,
      code: view.code,
      checkedBy: 'page',
      until: ms(v.until),
      ...(v.licence
        ? {
            number: v.licence.number,
            kind: v.licence.kind,
            holder: v.licence.holder,
            stations: v.licence.stations,
            features: v.licence.features,
            games: v.licence.games,
          }
        : {}),
      next: v.next ? { number: v.next.number, from: v.next.notBefore * 1000 } : null,
      clockBack: c + 86_400 < kept.state.highest,
    } satisfies LicenceView);
  }

  function keep(): void {
    kept!.set({ licences: held.map((l) => l.text), withdrawn: gone?.text ?? '' });
    judge();
  }

  async function startInPage(): Promise<void> {
    const code = await deps.deviceCode();
    if (code === null) return; // no storage: nothing could be kept, so nothing is asked for
    shared.known = true;
    view.code = code;
    kept = deps.kept();
    const s = kept.state;
    if (s.demoFrom === 0) kept.set({ demoFrom: clock(), highest: clock() });
    if (s.withdrawn)
      gone = await readWithdrawn(s.withdrawn, deps.keys, deps.subtle()).catch(() => null);
    for (const text of s.licences) {
      const l = await readLicence(
        text,
        deps.keys,
        code,
        gone?.numbers ?? new Set(),
        deps.subtle(),
      ).catch(() => null);
      if (l) held.push(l);
    }
    judge();
  }

  async function useInPage(text: string): Promise<LicenceProblem | null> {
    if (!kept || view.code === null) return 'off';
    try {
      if (isWithdrawnList(text)) {
        const list = await readWithdrawn(text, deps.keys, deps.subtle());
        if (gone && gone.issuedAt > list.issuedAt) return 'older';
        gone = list;
        held = held.filter((l) => !list.numbers.has(l.number));
        keep();
        return null;
      }
      const numbers = gone?.numbers ?? new Set<string>();
      const l = await readLicence(text, deps.keys, view.code, numbers, deps.subtle());
      if (held.some((h) => h.replaces === l.number)) return 'replaced';
      if (held.some((h) => h.number === l.number && h.issuedAt > l.issuedAt)) return 'older';
      // Made after everything this device has seen: its signed date is right, the clock was not.
      const fresh = l.issuedAt > kept.state.newest;
      const now = Math.max(clock(), fresh ? l.issuedAt : kept.state.highest);
      if (endOf(l) !== null && now >= graceEndOf(l)!) return 'over';
      if (fresh) kept.set({ newest: l.issuedAt, highest: now });
      held = [...held.filter((h) => h.number !== l.number && h.number !== l.replaces), l];
      held = held.slice(-MOST);
      keep();
      return null;
    } catch (e) {
      return e instanceof LicenceRefused ? e.code : 'bad_signature';
    }
  }

  return {
    view: readonly(view) as LicenceView,
    get known() {
      return shared.known;
    },
    async start() {
      link = deps.link();
      if (link) {
        link.subscribe((m) => {
          if (m.t === 'licence') fromApp(m);
        });
        link.send({ t: 'licence', do: 'look' }); // an app without licences does not answer
        return;
      }
      if (deps.keys) await startInPage();
    },
    async use(text) {
      if (link) return shared.known ? useInApp(text) : 'off';
      return useInPage(text);
    },
    tick: judge,
  };
}

const TICK_MS = 60_000;
let shared: LicenceDesk | null = null;

function desk(): LicenceDesk {
  if (shared) return shared;
  const made = createLicence({
    link: getNativeLink,
    keys: (import.meta.env.VITE_LICENCE_KEYS as string | undefined) ?? '',
    deviceCode: browserDeviceCode,
    subtle: () => crypto.subtle,
    now: Date.now,
    kept: () =>
      createStore(LICENCE_KEY, keptSchema, {
        licences: [],
        withdrawn: '',
        demoFrom: 0,
        highest: 0,
        newest: 0,
      }),
  });
  shared = made;
  void made.start();
  setInterval(() => made.tick(), TICK_MS);
  return made;
}

/** Reactive: the state of this device's licence. Until the app has answered it is `off`. */
export const licence = (): LicenceView => desk().view;
/** False in a version that knows no licences: then no screen speaks of them. */
export const licenceKnown = (): boolean => desk().known;
/** May something new that needs this feature begin? */
export const can = (feature: Feature): boolean => allows(desk().view, feature);
/** May a new paid session with this game begin? Free play never asks. */
export function mayStartPaid(game?: string): boolean {
  const l = desk().view;
  const games = l.games;
  return allows(l, 'studio_sessions') && (!game || games === 'all' || games.includes(game));
}
export const commercialFact = (): CommercialFact => commercialFactOf(desk().view);
/** null when it was taken, else why not (licenceWords.ts has the words). */
export const enterLicence = (text: string): Promise<LicenceProblem | null> => desk().use(text);
