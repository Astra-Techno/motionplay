import { BRAND } from '../brand';
import type { PhoneLinkMessage } from '../input/nativeApp';
import { sw, swMaybe } from './setupWords';

/** The one status line under the steps. */
export function phoneLinkStatus(link: PhoneLinkMessage | null): string {
  if (!link) return sw('Getting ready for your phone…');
  switch (link.state) {
    case 'connected':
      return sw('{n} is connected. Starting the game…', { n: link.phone ?? sw('Your phone') });
    case 'lost':
      return sw('Lost the phone. Keep {brand} open on it and both on the same Wi-Fi.', {
        brand: BRAND.name,
      });
    case 'off':
      return swMaybe(link.note ?? 'Connect the TV to your home Wi-Fi or network cable.');
    default:
      return swMaybe(link.note ?? 'Waiting for your phone…');
  }
}
