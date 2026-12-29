/* eslint-disable @typescript-eslint/no-unused-vars -- to be filled in */
/** The pictures kept on this device, and only there. */
import { reactive } from 'vue';
import type { PaintMode } from '../core/types';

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
export const gallery = reactive({
  /** False until it was read once. */
  ready: false,
  items: [] as GalleryItem[],
  bytes: 0,
  /** What this studio may use of the device, bytes. */
  limit: 200 * 1024 * 1024,
  /** Why nothing can be kept here, for the player; '' when all is well. */
  problem: '' as '' | 'blocked' | 'full',
});

export async function openGallery(): Promise<void> {
  gallery.ready = true;
}
/** The whole picture, as an address for `<img>`. The caller lets go of it with URL.revokeObjectURL. */
export async function pictureOf(_id: string): Promise<string | null> {
  return null;
}
export async function renameItem(_id: string, _title: string): Promise<void> {}
export async function removeItem(_id: string): Promise<void> {}
