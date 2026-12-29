/**
 * The pictures kept on this device, and only there. Nothing is ever thrown away to make room: when
 * the gallery is full it says so, and the player decides what goes. In exhibition mode the gallery
 * is off: no visitor sees what another one made.
 */
import { reactive } from 'vue';
import { exhibition } from '@mp/game-kit';
import type { PaintMode } from '../core/types';
import { createCabinet, type Cabinet, type KeptCard, type KeptFiles } from './cabinet';

export interface GalleryItem {
  readonly id: string;
  title: string;
  readonly at: number;
  readonly mode: PaintMode;
  /** A small picture, as an address for `<img>`. */
  readonly thumb: string;
  readonly bytes: number;
  /** The strokes are kept too, so it can paint itself again. */
  readonly canReplay: boolean;
}
export const MOST_ITEMS = 100;
export const MOST_BYTES = 200 * 1024 * 1024;
export const gallery = reactive({
  /** False until it was read once. */
  ready: false,
  /** Exhibition mode: nothing is shown and nothing is kept. */
  off: false,
  /** Newest first. */
  items: [] as GalleryItem[],
  bytes: 0,
  /** What this studio may use of the device, bytes. */
  limit: MOST_BYTES,
  /** How many pictures at most. */
  most: MOST_ITEMS,
  /** Why nothing can be kept here, for the player; '' when all is well. */
  problem: '' as '' | 'blocked' | 'full',
});

let cabinet: Cabinet = createCabinet();
let cards = new Map<string, KeptCard>();
/** For the tests: another place to keep things, and an empty gallery. */
export function useCabinet(other: Cabinet): void {
  cabinet = other;
  cards = new Map();
  Object.assign(gallery, { ready: false, items: [], bytes: 0, limit: MOST_BYTES, problem: '' });
}

const itemOf = ({ id, title, at, mode, thumb, bytes, canReplay }: KeptCard): GalleryItem => ({
  id,
  title,
  at,
  mode,
  thumb,
  bytes,
  canReplay,
});
function show(): void {
  gallery.items = [...cards.values()].sort((a, b) => b.at - a.at).map(itemOf);
  gallery.bytes = gallery.items.reduce((n, i) => n + i.bytes, 0);
  const roomy = gallery.items.length < MOST_ITEMS && gallery.bytes < gallery.limit * 0.98;
  if (gallery.problem === 'full' && roomy) gallery.problem = '';
}
/** Half of what the device has left is not ours to take. */
async function measure(): Promise<void> {
  try {
    const { quota, usage } = (await navigator.storage?.estimate?.()) ?? {};
    if (quota === undefined || usage === undefined) return;
    gallery.limit = Math.min(MOST_BYTES, Math.round(gallery.bytes + (quota - usage) / 2));
  } catch {
    /* It does not tell: the database will. */
  }
}
const isFull = (err: unknown): boolean =>
  err instanceof Error && /quota/i.test(`${err.name} ${err.message}`);

export async function openGallery(): Promise<void> {
  gallery.off = exhibition.on;
  if (gallery.off) {
    cards.clear();
    gallery.problem = '';
    show();
    gallery.ready = true;
    return;
  }
  try {
    const found = await cabinet.cards();
    cards = new Map(found.map((c) => [c.id, c]));
    if (gallery.problem === 'blocked') gallery.problem = '';
    show();
    await measure();
  } catch (err) {
    console.warn('[paint] gallery not opened', err);
    cards.clear();
    show();
    gallery.problem = 'blocked';
  }
  gallery.ready = true;
}

/** What is known about a kept picture; null while the gallery is off. */
export const cardOf = (id: string): KeptCard | null =>
  exhibition.on ? null : (cards.get(id) ?? null);
export async function filesOf(id: string): Promise<KeptFiles | null> {
  if (!cardOf(id)) return null;
  try {
    return await cabinet.files(id);
  } catch {
    return null;
  }
}

export type NewPicture = Omit<KeptCard, 'id' | 'bytes' | 'canReplay'> & KeptFiles;
export async function keepPicture(
  picture: NewPicture,
): Promise<{ readonly id: string } | 'off' | 'blocked' | 'full'> {
  if (exhibition.on) return 'off';
  if (!gallery.ready || gallery.problem === 'blocked') await openGallery();
  if (gallery.problem === 'blocked') return 'blocked';
  const { picture: blob, strokes, ...about } = picture;
  const bytes = blob.size + (strokes?.byteLength ?? 0) + about.thumb.length;
  await measure();
  if (cards.size >= MOST_ITEMS || gallery.bytes + bytes > gallery.limit) {
    gallery.problem = 'full';
    return 'full';
  }
  const id = `${about.at.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const card: KeptCard = { ...about, id, bytes, canReplay: strokes !== null };
  try {
    await cabinet.put(card, { picture: blob, strokes });
  } catch (err) {
    console.warn('[paint] picture not kept', err);
    gallery.problem = isFull(err) ? 'full' : 'blocked';
    return gallery.problem;
  }
  cards.set(id, card);
  gallery.problem = '';
  show();
  return { id };
}

/** The whole picture, as an address for `<img>`. The caller lets go of it with URL.revokeObjectURL. */
export async function pictureOf(id: string): Promise<string | null> {
  const files = await filesOf(id);
  return files ? URL.createObjectURL(files.picture) : null;
}

export const cleanTitle = (title: string): string =>
  title
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ') // eslint-disable-line no-control-regex
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
export async function renameItem(id: string, title: string): Promise<void> {
  const card = cardOf(id);
  const name = cleanTitle(title);
  if (!card || !name || name === card.title) return;
  const renamed = { ...card, title: name };
  try {
    await cabinet.putCard(renamed);
    cards.set(id, renamed);
    show();
  } catch (err) {
    console.warn('[paint] not renamed', err);
    if (isFull(err)) gallery.problem = 'full';
  }
}
export async function removeItem(id: string): Promise<void> {
  if (!cardOf(id)) return;
  try {
    await cabinet.remove(id);
    cards.delete(id);
    show();
  } catch (err) {
    console.warn('[paint] not removed', err);
  }
}
