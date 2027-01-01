/** Builds the game's page again from nothing, without leaving the app or losing the phone. */
import { ref } from 'vue';

/** Part of the page's key (see `app.ts`): a new number is a new page. */
export const buildNumber = ref(0);
let failures = 0;

/** A page that came up whole. */
export const builtWell = (): void => void (failures = 0);

/**
 * Tries the same game again. The second time in a row the whole app is loaded anew: then it was
 * more than one bad moment.
 */
export function buildAgain(reload: () => void = () => location.reload()): void {
  failures++;
  if (failures > 1) reload();
  else buildNumber.value++;
}
