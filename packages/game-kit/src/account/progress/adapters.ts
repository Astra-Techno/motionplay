/**
 * Reads and writes the records that the games keep on this device, in the games' own storage, without
 * the games knowing. Only games with real progress are here. Boards of a party or a hall, names,
 * photos, paintings and the sound of a room stay on the device and are never read.
 *
 * tests/unit/accountAdapters.test.ts holds these to the games' own code. Pure.
 */
import { fieldsOf, isFields, readJson, type Fields, type Store } from '../keys';
import type { Choice } from './document';

/** Totals, as the games know them. What a device lacks is left out. */
export interface Records {
  readonly best?: Readonly<Record<string, number>>;
  readonly set?: Readonly<Record<string, readonly string[]>>;
  readonly total?: Readonly<Record<string, number>>;
  readonly prefs?: Readonly<Record<string, Choice>>;
}
export interface Adapter {
  readonly game: string;
  /** Null: this game has nothing on this device. */
  read(store: Store): Records | null;
  /** Puts exactly these in place of what is there; what is not progress stays as it is. */
  write(store: Store, records: Records): void;
}

const whole = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
/** Without those that are 0: a record of nothing is none. */
const some = (o: Record<string, number>): Record<string, number> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0));
const pick = (from: Fields, names: readonly string[]): Record<string, number> =>
  some(Object.fromEntries(names.map((n) => [n, whole(from[n])])));

/** A game that keeps one number under one key. */
const number = (store: Store, key: string): number => whole(Number(store.getItem(key)));
function putNumber(store: Store, key: string, value: number | undefined): void {
  if (value) store.setItem(key, String(whole(value)));
  else if (store.getItem(key) !== null) store.removeItem(key);
}

const skybound: Adapter = {
  game: 'skybound',
  read(store) {
    const best = some({
      distance: number(store, 'skybound.distance.v1'),
      easy: number(store, 'skybound.easy.v1'),
    });
    const runner = store.getItem('skybound.runner');
    const prefs = runner === 'man' || runner === 'woman' ? { runner } : null;
    if (!Object.keys(best).length && !prefs) return null;
    return { best, ...(prefs ? { prefs } : {}) };
  },
  write(store, r) {
    putNumber(store, 'skybound.distance.v1', r.best?.['distance']);
    putNumber(store, 'skybound.easy.v1', r.best?.['easy']);
    const runner = r.prefs?.['runner'];
    if (runner === 'man' || runner === 'woman') store.setItem('skybound.runner', runner);
  },
};

const wallVolley: Adapter = {
  game: 'wall-volley',
  read(store) {
    const rally = number(store, 'wallvolley.rally.v1');
    return rally ? { best: { rally } } : null;
  },
  write: (store, r) => putNumber(store, 'wallvolley.rally.v1', r.best?.['rally']),
};

const RING = 'motionplay.ring-rivals';
const ROBOTS = ['tinker', 'volt', 'anvil', 'crown'] as const;
const ringRivals: Adapter = {
  game: 'ring-rivals',
  read(store) {
    const raw = readJson(store, RING);
    if (!isFields(raw)) return null;
    const best = pick(fieldsOf(raw['best']), ROBOTS);
    const list = raw['beaten'];
    const beaten = Array.isArray(list) ? ROBOTS.filter((id) => list.includes(id)) : [];
    return { best, ...(beaten.length ? { set: { beaten } } : {}) };
  },
  write(store, r) {
    const best = pick(r.best ?? {}, ROBOTS);
    const beaten = ROBOTS.filter((id) => r.set?.['beaten']?.includes(id));
    if (Object.keys(best).length || beaten.length)
      store.setItem(RING, JSON.stringify({ best, beaten }));
    else if (store.getItem(RING) !== null) store.removeItem(RING);
  },
};

const WARRIORS = 'motion-warriors.save';
/** Rank, unlocked fighters, accuracy and defence follow from these: the game works them out. */
const CAREER = ['xp', 'wins', 'losses', 'draws'] as const;
const STATS = [
  'matches',
  'punchesThrown',
  'punchesLanded',
  'attacksFaced',
  'attacksDefended',
  'perfectDodges',
] as const;
/** How a person likes to fight; the language and the loudness belong to the room. */
const WAYS = ['difficulty', 'seated', 'reducedFlash', 'reducedMotion'] as const;
const LEVELS = ['kids', 'beginner', 'normal', 'hard', 'master'];
const isWay = (name: string, v: unknown): v is Choice =>
  name === 'difficulty' ? LEVELS.includes(v as string) : typeof v === 'boolean';

const motionWarriors: Adapter = {
  game: 'motion-warriors',
  read(store) {
    const raw = readJson(store, WARRIORS);
    // The first prototype's saves are left to the game: it writes them anew at the next fight.
    if (!isFields(raw) || raw['version'] === 1) return null;
    const stats = fieldsOf(raw['stats']);
    const settings = fieldsOf(raw['settings']);
    const prefs = Object.fromEntries(
      WAYS.filter((n) => isWay(n, settings[n])).map((n) => [n, settings[n] as Choice]),
    );
    return {
      best: pick(stats, ['bestCombo']),
      total: { ...pick(fieldsOf(raw['career']), CAREER), ...pick(stats, STATS) },
      prefs,
    };
  },
  write(store, r) {
    const raw = readJson(store, WARRIORS);
    const records = [r.best, r.total, r.prefs].some((p) => Object.keys(p ?? {}).length > 0);
    if (!isFields(raw) && !records) return;
    const save: Fields = isFields(raw) ? raw : {};
    const totals = (names: readonly string[]): Record<string, number> =>
      Object.fromEntries(names.map((n) => [n, whole(r.total?.[n])]));
    const settings = fieldsOf(save['settings']);
    for (const n of WAYS) {
      const v = r.prefs?.[n];
      if (isWay(n, v)) settings[n] = v;
    }
    store.setItem(
      WARRIORS,
      JSON.stringify({
        ...save, // the venue's board stays with the device
        version: 2,
        settings,
        career: totals(CAREER),
        stats: { ...totals(STATS), bestCombo: whole(r.best?.['bestCombo']) },
      }),
    );
  },
};

export const ADAPTERS: readonly Adapter[] = [motionWarriors, skybound, wallVolley, ringRivals];
