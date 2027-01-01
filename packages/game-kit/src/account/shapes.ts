/** Small shapes that the account server and the Android app both use. */

/** What devices call themselves: the same list as website/contracts/devices.json. */
export const DEVICE_KINDS = [
  'android-phone',
  'android-tablet',
  'android-tv',
  'android-tv-box',
  'desktop-browser',
  'mobile-browser',
  'tv-browser',
  'other',
] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const APP_VERSION = /^\d{1,4}(\.\d{1,5}){1,2}$/;

/** Games that can keep pictures on this device: a party's photos, the studio's clips, paintings. */
export const KEEP_PICTURES: readonly string[] = ['skybound', 'dance-twin', 'paint-your-world'];
