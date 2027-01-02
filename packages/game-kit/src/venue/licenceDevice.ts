/**
 * The key pair of a device without the Android app: a browser keeps it in IndexedDB as a key that
 * can be used but not read out. Weaker than the app's: clearing the site's data makes a new device,
 * and whoever can change the page's code can skip every check. Good enough for a trial on a laptop.
 */
import { deviceCode } from './licenceCheck';

const DB = 'motionplay-device';
const STORE = 'keys';
const ONLY = 'device';

function asked<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('no storage'));
  });
}

/** This browser's device code; null where it has no storage or no secure page. */
export async function browserDeviceCode(): Promise<string | null> {
  try {
    const subtle = crypto.subtle;
    const opening = indexedDB.open(DB, 1);
    opening.onupgradeneeded = () => void opening.result.createObjectStore(STORE);
    const db = await asked(opening);
    try {
      const keys = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
      let pair = (await asked(keys('readonly').get(ONLY))) as CryptoKeyPair | undefined;
      if (!pair) {
        const made = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
          'sign',
          'verify',
        ]);
        // Another tab may have been quicker: the one that is there stays.
        await asked(keys('readwrite').add(made, ONLY)).catch(() => undefined);
        pair = (await asked(keys('readonly').get(ONLY))) as CryptoKeyPair;
      }
      return await deviceCode(
        new Uint8Array(await subtle.exportKey('spki', pair.publicKey)),
        subtle,
      );
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}
