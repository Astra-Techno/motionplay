/** Where kept pictures lie: the browser's own database on this device. */
import type { BackgroundId, PaintMode } from '../core/types';

/** What the gallery shows without opening a picture. */
export interface KeptCard {
  readonly id: string;
  title: string;
  readonly at: number;
  readonly mode: PaintMode;
  readonly background: BackgroundId;
  readonly thumb: string;
  readonly bytes: number;
  readonly canReplay: boolean;
  /** The strokes are all of it: no garden or planets of a mode, nothing cut off. */
  readonly whole: boolean;
  /** How the studio was set up, by name. */
  readonly settings: Readonly<Record<string, string | number | boolean | null>>;
}
export interface KeptFiles {
  readonly picture: Blob;
  readonly strokes: ArrayBuffer | null;
}
export interface Cabinet {
  cards(): Promise<KeptCard[]>;
  files(id: string): Promise<KeptFiles | null>;
  put(card: KeptCard, files: KeptFiles): Promise<void>;
  putCard(card: KeptCard): Promise<void>;
  remove(id: string): Promise<void>;
}

const NAME = 'paint-your-world';
const CARDS = 'cards';
const FILES = 'files';

const result = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error ?? new Error('request'));
  });
const finished = (tx: IDBTransaction): Promise<void> =>
  new Promise((done, fail) => {
    tx.oncomplete = () => done();
    // A full device shows only here, after every request has said yes.
    tx.onabort = tx.onerror = () => fail(tx.error ?? new Error('transaction'));
  });

function openBase(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    // Reading `indexedDB` alone throws where storage is forbidden.
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      for (const name of [CARDS, FILES])
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
    };
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error ?? new Error('open'));
    request.onblocked = () => fail(new Error('blocked'));
  });
}

export function createCabinet(): Cabinet {
  let base: Promise<IDBDatabase> | null = null;
  const open = async (): Promise<IDBDatabase> => {
    try {
      base ??= openBase();
      const db = await base;
      db.onversionchange = db.onclose = () => {
        db.close();
        base = null;
      };
      return db;
    } catch (err) {
      base = null; // the next time may go better
      throw err;
    }
  };
  const write = async (names: string[], work: (tx: IDBTransaction) => void): Promise<void> => {
    const tx = (await open()).transaction(names, 'readwrite');
    const end = finished(tx);
    work(tx);
    await end;
  };
  return {
    async cards() {
      const tx = (await open()).transaction(CARDS);
      return (await result(tx.objectStore(CARDS).getAll())) as KeptCard[];
    },
    async files(id) {
      const tx = (await open()).transaction(FILES);
      return ((await result(tx.objectStore(FILES).get(id))) as KeptFiles | undefined) ?? null;
    },
    put: (card, files) =>
      write([CARDS, FILES], (tx) => {
        tx.objectStore(CARDS).put(card, card.id);
        tx.objectStore(FILES).put(files, card.id);
      }),
    putCard: (card) => write([CARDS], (tx) => void tx.objectStore(CARDS).put(card, card.id)),
    remove: (id) =>
      write([CARDS, FILES], (tx) => {
        tx.objectStore(CARDS).delete(id);
        tx.objectStore(FILES).delete(id);
      }),
  };
}
