/** What every account page needs: the account, its words in the right language, and the remote. */
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useRemoteRows } from '../composables/useRemoteRows';
import { exhibition } from '../exhibition/store';
import { useHere } from './main';
import { errorWords, word, type WordKey } from './words';

export function useAccountPage(needsAccount: boolean) {
  const here = useHere();
  const { account } = here;
  const { state } = account;
  const router = useRouter();
  // The page's own outermost element, marked ref="root" in its template.
  const root = useTemplateRef<HTMLElement>('root');
  const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
  const lang = computed(() => state.lang);
  const t = (key: WordKey, values?: Readonly<Record<string, string | number>>): string =>
    word(key, state.lang, values);

  /** One thing at a time, and what the server said about it in plain words. */
  const working = ref(false);
  const error = ref('');
  const trouble = computed(() => errorWords(error.value, state.lang));
  /** True when it worked. */
  async function run(work: () => Promise<string>): Promise<boolean> {
    if (working.value) return false;
    working.value = true;
    error.value = '';
    try {
      error.value = await work();
    } finally {
      working.value = false;
    }
    return error.value === '';
  }

  onMounted(() => {
    remote.focusPrimary();
    void account.look();
  });
  // Signed out from another device, or the organiser opened the hall. Also right at the start: the
  // server may have said so while this page was still being loaded.
  watch(
    () => [state.signedIn, exhibition.on] as const,
    ([signedIn, hall]) => {
      if (hall) void router.replace('/');
      else if (needsAccount && !signedIn) void router.replace('/account/sign-in');
    },
    { immediate: true },
  );
  return { ...here, state, router, root, remote, lang, t, working, error, trouble, run };
}

/** The time of day, every second, for countdowns. */
export function useSeconds() {
  const now = ref(Date.now());
  const timer = setInterval(() => (now.value = Date.now()), 1000);
  onBeforeUnmount(() => clearInterval(timer));
  return now;
}
