/** What became of a picture the player wanted to have. */
import { reactive, watch } from 'vue';
import { gallery } from '../gallery/gallery';
import { act, view, type PictureOptions } from '../state';

export const saver = reactive({
  picture: 'idle' as 'idle' | 'busy' | 'done' | 'failed',
  kept: 'idle' as 'idle' | 'busy' | 'done' | 'failed',
  signed: true,
  large: false,
});
const KEEP_MS = 20_000;
let waiting: ReturnType<typeof setTimeout> | undefined;

export function savePicture(format: 'png' | 'jpeg'): void {
  if (view.saving) return;
  view.saved = '';
  saver.picture = 'busy';
  const options: PictureOptions = { signed: saver.signed, large: saver.large };
  act.savePicture(format, options);
}
export function keepPicture(): void {
  if (saver.kept === 'busy' || saver.kept === 'done') return;
  saver.kept = 'busy';
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    if (saver.kept === 'busy') saver.kept = 'failed';
  }, KEEP_MS);
  act.keep();
}
/** The picture changed: what was said about the one before does not count any more. */
export function forget(): void {
  saver.picture = saver.kept = 'idle';
}
/** Begins with the screens and ends with them. */
export function followSaver(): void {
  watch(
    () => view.saving,
    (busy) => {
      if (!busy && saver.picture === 'busy') saver.picture = view.saved ? 'done' : 'failed';
    },
  );
  watch(
    () => [gallery.items.length, gallery.problem] as const,
    ([n, problem], [before]) => {
      if (saver.kept !== 'busy') return;
      if (n > before) {
        saver.kept = 'done';
        view.unsaved = false;
      } else if (problem) saver.kept = 'failed';
    },
  );
  watch(
    () => view.unsaved,
    (on) => {
      if (on) forget();
    },
  );
}
