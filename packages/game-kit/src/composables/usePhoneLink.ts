import { computed, ref } from 'vue';
import { getActiveConnection, type LinkStats } from '../transport/activeConnection';

/** A pairing that gave up is tried again this often: a TV in a hall has nobody to press a button. */
const TRY_AGAIN_MS = 15_000;

/** Follows the paired phone: is it there, does video arrive, and the link to pair again if not. */
export function usePhoneLink(isPhone: boolean) {
  const live = ref(true);
  /** Frame state of the phone video ('live' only while frames really arrive). */
  const video = ref('');
  const reconnectUrl = ref<string | null>(null);
  const down = computed(() => isPhone && !live.value);
  /** The server is away and being looked for. */
  const serverDown = ref(false);
  /** Another phone wants to be the camera. */
  const joinAsk = ref(false);
  const unsubs: (() => void)[] = [];
  let again: ReturnType<typeof setTimeout> | null = null;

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
      serverDown.value = snap.serverDown;
      joinAsk.value = snap.joinAsk;
      if (snap.state === 'failed')
        again ??= setTimeout(() => {
          again = null;
          conn.pairing.retry();
        }, TRY_AGAIN_MS);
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
    serverDown,
    joinAsk,
    allowPhone: (): void => getActiveConnection()?.pairing.allowPhone(),
    refusePhone: (): void => getActiveConnection()?.pairing.refusePhone(),
    stats: (): LinkStats | null => (isPhone ? (getActiveConnection()?.linkStats() ?? null) : null),
    watch,
    stop: (): void => {
      if (again !== null) clearTimeout(again);
      again = null;
      unsubs.splice(0).forEach((u) => u());
    },
  };
}
