import { computed, ref } from 'vue';
import { getActiveConnection } from '../transport/activeConnection';

/** Follows the paired phone: is it there, does video arrive, and the link to pair again if not. */
export function usePhoneLink(isPhone: boolean) {
  const live = ref(true);
  /** Frame state of the phone video ('live' only while frames really arrive). */
  const video = ref('');
  const reconnectUrl = ref<string | null>(null);
  const down = computed(() => isPhone && !live.value);
  const unsubs: (() => void)[] = [];

  function watch(): void {
    const conn = isPhone && unsubs.length === 0 ? getActiveConnection() : null;
    if (!conn) return;
    live.value = conn.isLive();
    const provider = conn.getProvider();
    if (provider) {
      video.value = provider.getStatus().state;
      unsubs.push(provider.subscribeStatus((st) => (video.value = st.state)));
    }
    const applyPairing = (snap: ReturnType<typeof conn.pairing.getSnapshot>): void => {
      reconnectUrl.value =
        snap.state === 'waiting_for_phone' || snap.state === 'phone_left' ? snap.cameraUrl : null;
    };
    applyPairing(conn.pairing.getSnapshot());
    unsubs.push(
      conn.pairing.subscribe(applyPairing),
      // Same provider across a reconnect: tracking resumes by itself when frames return.
      conn.subscribeLive((v) => (live.value = v)),
    );
  }

  return {
    live,
    video,
    down,
    reconnectUrl,
    watch,
    stop: (): void => unsubs.splice(0).forEach((u) => u()),
  };
}
