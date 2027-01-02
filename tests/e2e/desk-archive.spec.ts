import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';

/**
 * The desk's list in a real browser's database: old months are closed into packs, and everything
 * that is read from it stays the same, whatever happens meanwhile.
 */
const at = (file: string) => `/@fs${resolve(file)}`;
const BACKEND = at('packages/game-kit/src/venue/backend.ts');
const BUSY = at('tests/unit/helpers/busyStudio.ts');

interface Kit {
  indexedDbBackend(name: string): Promise<Place>;
  busyStudio(b: Place, o: { first: number; seed?: number }): Studio;
  raw(name: string): Promise<IDBDatabase>;
  days(name: string, days: number): Promise<{ place: Place; studio: Studio }>;
  all(place: Place): Promise<string>;
}
interface Place {
  read(after: number): Promise<{ items: { n: number; entry: unknown }[]; more: boolean }>;
  append(entry: unknown, after: number): Promise<number | 'behind'>;
  pack(upTo: number): Promise<number>;
  all(prefix: string): Promise<Map<string, unknown>>;
  verify(): Promise<number | null>;
  room(): Promise<{ used: number; most: number } | null>;
}
interface Studio {
  readonly desk: {
    ready: Promise<void>;
    settled(): Promise<void>;
    verify(): Promise<number | null>;
  };
  readonly clock: { now: number };
  day(n: number): Promise<void>;
}
type Win = Window & { __kit: Kit };

async function kit(page: Page): Promise<void> {
  await page.goto('/desk');
  await page.evaluate(
    async ({ BACKEND, BUSY }) => {
      const [{ indexedDbBackend }, { busyStudio }] = (await Promise.all([
        import(BACKEND),
        import(BUSY),
      ])) as [Pick<Kit, 'indexedDbBackend'>, Pick<Kit, 'busyStudio'>];
      const raw = (name: string): Promise<IDBDatabase> =>
        new Promise((done) => {
          const o = indexedDB.open(name);
          o.onsuccess = () => done(o.result);
        });
      const all = async (place: Place): Promise<string> => {
        const found: unknown[] = [];
        for (let n = 0; ;) {
          const { items, more } = await place.read(n);
          for (const i of items) {
            if (i.n !== ++n) throw new Error(`entry ${n} is missing`);
            found.push(i.entry);
          }
          if (!more) return JSON.stringify(found);
        }
      };
      const days = async (name: string, count: number) => {
        const place = await indexedDbBackend(name);
        const studio = busyStudio(place, { first: new Date(2026, 0, 1, 10).getTime() });
        for (let d = 0; d < count; d++) await studio.day(8);
        return { place, studio };
      };
      (window as unknown as Win).__kit = { indexedDbBackend, busyStudio, raw, days, all };
    },
    { BACKEND, BUSY },
  );
}

test('packs hold the same list, and it goes on behind them', async ({ page }) => {
  test.setTimeout(120_000);
  await kit(page);
  const got = await page.evaluate(async () => {
    const { days, all, raw, indexedDbBackend } = (window as unknown as Win).__kit;
    const { place, studio } = await days('a', 28);
    const before = await all(place);
    const count = (JSON.parse(before) as unknown[]).length;
    const sizes = [await place.pack(700), await place.pack(700), await place.pack(700)];
    const same = (await all(place)) === before;
    // Asked for everything: the newest entry stays loose, the next one is chained to it.
    while ((await place.pack(1e9)) > 0);
    const db = await raw('a');
    const loose = await new Promise((done) => {
      const q = db.transaction('log').objectStore('log').getAllKeys();
      q.onsuccess = () => done(q.result);
    });
    await studio.day(3);
    const later = await all(place);
    const other = await indexedDbBackend('a');
    return {
      ...{ count, sizes, same, loose, goesOn: later.startsWith(before.slice(0, -1)) },
      ...{ sameAgain: (await all(other)) === later, whole: await place.verify() },
      room: await place.room(),
    };
  });
  expect(got.count).toBeGreaterThan(800);
  expect(got.sizes).toEqual([500, 200, 0]);
  expect(got.same).toBe(true);
  expect(got.loose).toEqual([got.count]);
  expect(got.goesOn).toBe(true);
  expect(got.sameAgain).toBe(true);
  expect(got.whole).toBeNull();
  expect(got.room!.most).toBeGreaterThan(got.room!.used);
});

test('a power cut, a second window and a changed entry', async ({ page }) => {
  test.setTimeout(120_000);
  await kit(page);
  const got = await page.evaluate(async () => {
    const { days, all, raw, indexedDbBackend } = (window as unknown as Win).__kit;
    const { place } = await days('b', 28);
    const before = await all(place);

    // The database gives up in the middle of it: nothing of the pack is there.
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...a) {
      const asked = put.apply(this, a);
      if (String(a[1]).startsWith('pack.')) this.transaction.abort();
      return asked;
    };
    const cut = await place.pack(1e9).then(
      () => 'went through',
      () => 'failed',
    );
    IDBObjectStore.prototype.put = put;
    const afterCut = (await all(place)) === before && (await place.all('pack.')).size === 0;

    // Two windows at the same time, while a third one reads.
    const second = await indexedDbBackend('b');
    const [x, y, read] = await Promise.all([place.pack(1e9), second.pack(1e9), all(second)]);
    const afterBoth = (await all(place)) === before && read === before;

    // Somebody changes an entry from outside: it is never put away, and it is found.
    const db = await raw('b');
    await new Promise((done) => {
      const log = db.transaction('log', 'readwrite').objectStore('log');
      const row = log.get(640);
      row.onsuccess = () => {
        const changed = row.result as { at: number };
        changed.at++;
        log.put(changed).onsuccess = done;
      };
    });
    const refused = await place.pack(1e9);
    // And one inside a pack.
    return {
      ...{ cut, afterCut, packed: [x, y].sort(), afterBoth, refused },
      wrong: await place.verify(),
    };
  });
  expect(got).toEqual({
    ...{ cut: 'failed', afterCut: true, packed: [0, 500], afterBoth: true, refused: 0 },
    wrong: 640,
  });
});
