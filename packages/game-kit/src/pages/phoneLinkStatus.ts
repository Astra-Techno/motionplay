import type { PhoneLinkMessage } from '../input/nativeApp';

/** The one status line under the steps. */
export function phoneLinkStatus(link: PhoneLinkMessage | null): string {
  if (!link) return 'Getting ready for your phone…';
  switch (link.state) {
    case 'connected':
      return `${link.phone ?? 'Your phone'} is connected. Starting the game…`;
    case 'lost':
      return 'Lost the phone. Keep MotionPlay open on it and both on the same Wi-Fi.';
    case 'off':
      return link.note ?? 'Connect the TV to your home Wi-Fi or network cable.';
    default:
      return link.note ?? 'Waiting for your phone…';
  }
}
