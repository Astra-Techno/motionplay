/**
 * The event of this device: its words and colours, and its files (logo, background, song), which
 * live in a small database of the browser. Nothing is ever sent anywhere.
 */
import { reactive } from 'vue';
import { exhibition } from '@mp/game-kit';
import { setEventColours } from '../core/palettes';
import {
  defaultEvent,
  dropEvent,
  fitInto,
  loadCounts,
  loadEvent,
  noCounts,
  pictureKind,
  readEvent,
  saveCounts,
  saveEvent,
  type EventConfig,
  type EventCounts,
  type Store,
} from './eventConfig';

export type FileName = 'logo' | 'background' | 'song';
export type FileProblem = '' | 'type' | 'big' | 'broken' | 'storage';

const store = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};

export const event = reactive({
  ...(loadEvent(store()) as { -readonly [K in keyof EventConfig]: EventConfig[K] }),
  /** The logo as an address for `<img>`, and how it must be shown. */
  logo: null as { url: string; shape: number; plate: boolean } | null,
  background: null as string | null,
  song: '',
  problem: { logo: '', background: '', song: '' } as Record<FileName, FileProblem>,
  counts: loadCounts(store()) as EventCounts,
  /** Grows with every change of words, colours or pictures. */
  revision: 0,
});
/** A hall or an event: sessions run by themselves, and nobody sees what others made. */
export const inShow = (): boolean => exhibition.on || event.on;

const config = (): EventConfig => readEvent({ ...event });
const colours = (): void => {
  if (event.colours) setEventColours([...event.colours, '#fff4dc']);
};
colours();

/** False when the change works now but could not be remembered. */
export function changeEvent(change: Partial<EventConfig>): boolean {
  Object.assign(event, readEvent({ ...event, ...change }));
  event.revision++;
  colours();
  return saveEvent(config(), store());
}
export function count(add: Partial<EventCounts>): void {
  const c = event.counts;
  event.counts = {
    sessions: c.sessions + (add.sessions ?? 0),
    pictures: c.pictures + (add.pictures ?? 0),
    seconds: c.seconds + Math.round(add.seconds ?? 0),
  };
  saveCounts(event.counts, store());
}

// ---- Files
const [BASE, TABLE] = ['paint-your-world-event', 'files'];
interface Kept {
  readonly blob: Blob;
  readonly name: string;
  readonly shape: number;
  readonly plate: boolean;
}
async function table<T>(
  mode: IDBTransactionMode,
  work: (t: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((done, fail) => {
    const request = indexedDB.open(BASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error ?? new Error('open'));
    request.onblocked = () => fail(new Error('blocked'));
  });
  try {
    return await new Promise<T>((done, fail) => {
      const tx = db.transaction(TABLE, mode);
      const request = work(tx.objectStore(TABLE));
      tx.oncomplete = () => done(request.result);
      tx.onabort = tx.onerror = () => fail(tx.error ?? new Error('transaction'));
    });
  } finally {
    db.close();
  }
}

const LIMITS = { logo: 900, background: 1920 } as const;
const MOST_PICTURE = 25 * 1024 * 1024;
const MOST_SONG = 40 * 1024 * 1024;

const toBlob = (c: HTMLCanvasElement, mime: string): Promise<Blob | null> =>
  new Promise((done) => c.toBlob(done, mime, 0.9));
/** Dark letters without a ground can't be read at night. */
function needsPlate(g: CanvasRenderingContext2D): boolean {
  const { data } = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
  let [sum, all] = [0, 0];
  for (let i = 0; i < data.length; i += 4 * 7) {
    const a = data[i + 3]! / 255;
    sum += a * (0.3 * data[i]! + 0.59 * data[i + 1]! + 0.11 * data[i + 2]!);
    all += a;
  }
  return all > 0 && sum / all < 96;
}
/** Painted once more at a sensible size: whatever else the file carried is gone. */
async function readPicture(file: File, what: 'logo' | 'background'): Promise<Kept | FileProblem> {
  if (file.size > MOST_PICTURE) return 'big';
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const kind = pictureKind(head);
  if (!kind) return 'type';
  const url = URL.createObjectURL(new Blob([file], { type: `image/${kind}` }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const size = fitInto(image.naturalWidth, image.naturalHeight, LIMITS[what]);
    [canvas.width, canvas.height] = size;
    const g = canvas.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(image, 0, 0, ...size);
    const blob = await toBlob(canvas, what === 'logo' ? 'image/png' : 'image/jpeg');
    const plate = what === 'logo' && needsPlate(g);
    canvas.width = canvas.height = 0;
    return blob ? { blob, name: '', shape: size[0] / size[1], plate } : 'broken';
  } catch {
    return 'broken';
  } finally {
    URL.revokeObjectURL(url);
  }
}

function show(what: FileName, kept: Kept | null): void {
  if (what === 'song') event.song = kept?.name ?? '';
  else {
    const old = what === 'logo' ? event.logo?.url : event.background;
    const url = kept && URL.createObjectURL(kept.blob);
    if (what === 'logo')
      event.logo = kept && url ? { url, shape: kept.shape, plate: kept.plate } : null;
    else event.background = url;
    // Whoever still shows the old one gets the time to let go of it.
    if (old) setTimeout(() => URL.revokeObjectURL(old), 4000);
  }
  event.revision++;
}

export async function useFile(what: FileName, file: File): Promise<void> {
  event.problem[what] = '';
  let kept: Kept | FileProblem;
  if (what === 'song') {
    if (file.size > MOST_SONG) kept = 'big';
    else if (!/^(audio|video)\//.test(file.type)) kept = 'type';
    else kept = { blob: file, name: file.name.slice(0, 80), shape: 1, plate: false };
  } else kept = await readPicture(file, what);
  if (typeof kept === 'string') {
    event.problem[what] = kept;
    return;
  }
  const made = kept;
  show(what, made);
  try {
    await table('readwrite', (t) => t.put(made, what));
  } catch {
    event.problem[what] = 'storage'; // it works until the page is closed
  }
}
export async function dropFile(what: FileName): Promise<void> {
  event.problem[what] = '';
  show(what, null);
  try {
    await table('readwrite', (t) => t.delete(what));
  } catch {
    /* nothing was kept then */
  }
}
/** The organiser's song as a file, for the studio's own player. */
export async function eventSong(): Promise<File | null> {
  if (!event.song) return null;
  try {
    const kept = (await table('readonly', (t) => t.get('song'))) as Kept | undefined;
    return kept ? new File([kept.blob], kept.name, { type: kept.blob.type }) : null;
  } catch {
    return null;
  }
}

/** The pictures come from the database; once is enough for a page. */
let opened: Promise<void> | null = null;
export const openEvent = (): Promise<void> =>
  (opened ??= (async () => {
    for (const what of ['logo', 'background', 'song'] as const) {
      try {
        const kept = (await table('readonly', (t) => t.get(what))) as Kept | undefined;
        if (kept) show(what, kept);
      } catch {
        return; // storage blocked
      }
    }
  })());

/** Everything about the event goes, also its numbers. */
export async function removeEvent(): Promise<void> {
  Object.assign(event, defaultEvent, { counts: noCounts });
  dropEvent(store());
  setEventColours(['ffc24a', 'ff5c8a', 'fff1c9']);
  for (const what of ['logo', 'background', 'song'] as const) await dropFile(what);
  try {
    indexedDB.deleteDatabase(BASE);
  } catch {
    /* storage blocked */
  }
}
