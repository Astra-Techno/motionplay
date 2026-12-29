/**
 * What a TV remote stands on. The Android app's web view moves the focus itself when no screen of
 * ours takes an arrow, and it can land on something that is no control at all: the 3D picture, a
 * heading. To the remote that is the same as nothing: the next arrow must find a button again.
 */
const CONTROL = 'a[href], button, input, select, textarea';

export function nothingFocused(): boolean {
  const at = document.activeElement;
  return !at || !at.closest(CONTROL);
}

/** On the screen, so that the remote's ring would be seen. */
export const onScreen = (el: HTMLElement): boolean => el.getClientRects().length > 0;
