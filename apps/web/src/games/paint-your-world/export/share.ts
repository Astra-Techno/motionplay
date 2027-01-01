/**
 * Not switched on: a place for sharing by QR code later. Today a picture stays on this device, and
 * nothing here claims anything else.
 *
 * A code on the screen can only hold an address. For another phone to open it, something must answer
 * at that address, which this app does not have:
 *  - a small server that takes the file only after the player said yes, gives it an address nobody
 *    can guess, keeps it for a short time (a day, say) and then deletes it, with limits on size and
 *    number; or
 *  - the app itself answering on the home or hall network (like the phone link does), which works
 *    only for phones in the same Wi-Fi and while the app is open.
 * Both need the owner's word, a privacy text and a way to delete a picture at once.
 */
export interface SharedPicture {
  /** What the QR code shows. */
  readonly url: string;
  /** ms since 1970: afterwards the address answers nothing. */
  readonly until: number;
  /** Takes it back now. */
  remove(): Promise<void>;
}
export interface ShareTarget {
  /** In the player's words: where the picture goes, and for how long. Shown before anything is sent. */
  readonly promise: { readonly en: string; readonly ta: string };
  send(
    file: { readonly blob: Blob; readonly name: string },
    onProgress?: (share: number) => void,
  ): Promise<SharedPicture>;
}
/** None: no button is shown and nothing is ever sent. */
export const shareTarget: ShareTarget | null = null;
