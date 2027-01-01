/** A list that a part of the page loads when it is shown, with a way to try again. */
import { onMounted, ref, type Ref } from 'vue';
import { useTask } from './session';

export function useLoad<T>(load: () => Promise<T>) {
  const { busy, problem, run } = useTask();
  const got = ref(null) as Ref<T | null>;
  async function again() {
    const now = await run(load);
    if (now !== undefined) got.value = now;
  }
  onMounted(again);
  return { got, loading: busy, failed: problem, again };
}
