/** Names and pictures of what has none of its own. */
import type { TemplateId } from '../core/templates';
import type { SymmetryKind } from '../core/types';
import type { Language } from '../state';

type Name = Readonly<Record<Language, string>>;
export const symmetryNames: Readonly<Record<SymmetryKind, Name>> = {
  none: { en: 'Free', ta: 'சாதாரணம்' },
  'mirror-x': { en: 'Left and right', ta: 'இட வலம்' },
  'mirror-y': { en: 'Up and down', ta: 'மேல் கீழ்' },
  four: { en: 'Four ways', ta: 'நான்கு' },
  six: { en: 'Six ways', ta: 'ஆறு' },
  eight: { en: 'Eight ways', ta: 'எட்டு' },
  twelve: { en: 'Twelve ways', ta: 'பன்னிரண்டு' },
  mandala: { en: 'Mandala', ta: 'மண்டலம்' },
  kolam: { en: 'Kolam', ta: 'கோலம்' },
  rangoli: { en: 'Rangoli', ta: 'ரங்கோலி' },
};
export const templateNames: Readonly<Record<TemplateId, Name>> = {
  lotus: { en: 'Lotus', ta: 'தாமரை' },
  kolam: { en: 'Pulli kolam', ta: 'புள்ளிக் கோலம்' },
  rangoli: { en: 'Rangoli', ta: 'ரங்கோலி' },
  peacock: { en: 'Peacock', ta: 'மயில் இறகு' },
  snowflake: { en: 'Snowflake', ta: 'பனிப்பூ' },
};
/** One stroke of the icon; the symmetry's own turns make the rest of it. */
export const symmetryStroke: Readonly<Record<SymmetryKind, string>> = {
  none: 'M-26 14C-12-22 8 24 26-14',
  'mirror-x': 'M7-26C34-22 32-2 14 2C30 10 24 28 7 26',
  'mirror-y': 'M-27 8C-14 30-4 6 2 10C14 18 18 30 27 8',
  four: 'M4 5C10 24 28 24 25 9C22 2 12 2 5 4',
  six: 'M0 5C14 9 12 26 0 29C-7 24-5 14 2 12',
  eight: 'M0 6C9 12 8 24 0 30C-5 25-5 16 0 12',
  twelve: 'M0 9C5 15 5 25 0 31',
  mandala: 'M0 9C6 13 9 20 0 31M5 15C11 17 13 23 10 28',
  kolam: 'M0 6C15 6 28 14 21 21C14 28 6 15 6 0',
  rangoli: 'M0 5C9 10 9 21 0 30M4 24C9 23 13 25 14 29',
};
