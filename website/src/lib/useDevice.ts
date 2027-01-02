/** The device of this visitor, known only in the browser: null while the page is still drawn. */
import { onMounted, ref, type Ref } from 'vue';
import { detectDevice, type DeviceKind } from './device';

export function useDevice(): Ref<DeviceKind | null> {
  const kind = ref<DeviceKind | null>(null);
  onMounted(() => {
    const w = window as unknown as Record<string, unknown>;
    kind.value = detectDevice(navigator.userAgent, {
      screenWidth: window.screen?.width,
      maxTouchPoints: navigator.maxTouchPoints,
      platform: navigator.platform,
      hasWebOS: 'webOS' in w || 'PalmSystem' in w,
      hasTizen: 'tizen' in w || 'webapis' in w,
    });
  });
  return kind;
}
