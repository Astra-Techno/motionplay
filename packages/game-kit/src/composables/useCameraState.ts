/** The camera a game would use, kept up to date while a menu page is open. */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { detectWebcam, loadLastSource } from '../input/cameraSource';
import { describeCamera, quickSource, type CameraFacts } from '../input/cameraState';
import { getNativeLink, isNativeApp, type PhoneLinkMessage } from '../input/nativeApp';
import { getActiveConnection } from '../transport/activeConnection';

/** The menu is drawn first. */
const WARM_AFTER_MS = 600;

export function useCameraState() {
  const inApp = isNativeApp();
  const link = shallowRef<PhoneLinkMessage | null>(null);
  const webcam = ref<boolean | null>(null);
  const phoneLive = ref(false);
  const last = loadLastSource();
  const facts = computed<CameraFacts>(() => ({
    inApp,
    link: link.value,
    webcam: webcam.value,
    phoneLive: phoneLive.value,
    last,
  }));
  const stops: (() => void)[] = [];
  let gone = false;

  async function look(): Promise<void> {
    const found = await detectWebcam();
    if (!gone) webcam.value = found;
  }

  onMounted(() => {
    if (inApp) {
      const app = getNativeLink();
      if (!app) return;
      stops.push(
        app.subscribe((m) => {
          if (m.t === 'link') link.value = m;
        }),
      );
      app.send({ t: 'linkState' }); // answers only on a device that waits for a phone
      // The camera stays closed: only the model is loaded, which takes seconds on a phone.
      const warm = setTimeout(() => app.send({ t: 'warm' }), WARM_AFTER_MS);
      stops.push(() => clearTimeout(warm));
      return;
    }
    const phone = getActiveConnection();
    if (phone) {
      phoneLive.value = phone.isLive();
      stops.push(phone.subscribeLive((live) => (phoneLive.value = live)));
    }
    void look();
    const devices = navigator.mediaDevices as MediaDevices | undefined;
    const again = (): void => void look();
    devices?.addEventListener?.('devicechange', again);
    stops.push(() => devices?.removeEventListener?.('devicechange', again));
  });
  onBeforeUnmount(() => {
    gone = true;
    for (const stop of stops.splice(0)) stop();
  });

  return {
    link,
    words: computed(() => describeCamera(facts.value)),
    quick: computed(() => quickSource(facts.value)),
    /** The app's TV: starts waiting for a phone, and asks for the code again. */
    askForPhone(): void {
      getNativeLink()?.send({ t: 'linkStart' });
    },
  };
}
