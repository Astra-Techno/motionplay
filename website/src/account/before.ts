/** Whether somebody signed in on this browser before. Small, because the header of every page has it. */
import { ref } from 'vue';

const place = 'site.account';
/** False while the page is built and until `remembered()` has looked: the finished page knows nobody. */
export const signedInBefore = ref(false);

/** Only to name a link rightly: whether somebody really is signed in, the server says. */
export function remembered(): void {
  try {
    signedInBefore.value = localStorage.getItem(place) === 'in';
  } catch {
    /* No storage: the link then says "Sign in", and the page shows the account all the same. */
  }
}
export function remember(on: boolean): void {
  signedInBefore.value = on;
  try {
    if (on) localStorage.setItem(place, 'in');
    else localStorage.removeItem(place);
  } catch {
    /* As above. */
  }
}
/** Calls back when another tab signed in or out. */
export function onOtherTab(work: () => void): () => void {
  const heard = (e: StorageEvent) => {
    if (e.key === place) work();
  };
  addEventListener('storage', heard);
  return () => removeEventListener('storage', heard);
}
