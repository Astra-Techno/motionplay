import { ref, watch, type Ref } from 'vue';
import { toDataURL } from 'qrcode';

/**
 * QR code (PNG data URL) for a pairing link; '' while there is no link or it is
 * being rendered. Used by the Pair page and by the game's "phone disconnected"
 * overlay. The link is never logged.
 */
export function useQrDataUrl(url: () => string | null | undefined, width = 320): Ref<string> {
  const dataUrl = ref('');
  watch(
    url,
    async (value) => {
      dataUrl.value = '';
      if (!value) return;
      try {
        const data = await toDataURL(value, {
          errorCorrectionLevel: 'M',
          margin: 2,
          width,
          color: { dark: '#000000', light: '#ffffff' },
        });
        if (url() === value) dataUrl.value = data;
      } catch {
        dataUrl.value = '';
      }
    },
    { immediate: true },
  );
  return dataUrl;
}
