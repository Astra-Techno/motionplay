/**
 * Extras that belong to no game: a colour for the menus' pages and a ring around the player's
 * picture. They come with the number of achievements in all games together. No points, no luck, no
 * money, and the plain look everybody has stays free. Pure.
 */
import type { Words } from './types';

export interface KitExtra {
  readonly id: string;
  readonly kind: 'menu' | 'frame';
  readonly name: Words;
  readonly colour: string;
  /** So many achievements, whichever they are. */
  readonly from: number;
}
export const KIT_EXTRAS: readonly KitExtra[] = [
  {
    id: 'frame-leaf',
    kind: 'frame',
    name: { en: 'Leaf ring', ta: 'இலை வளையம்' },
    colour: '#7be08a',
    from: 1,
  },
  {
    id: 'menu-sea',
    kind: 'menu',
    name: { en: 'Sea colours', ta: 'கடல் வண்ணம்' },
    colour: '#0a3f52',
    from: 3,
  },
  {
    id: 'frame-sun',
    kind: 'frame',
    name: { en: 'Sun ring', ta: 'சூரிய வளையம்' },
    colour: '#ffb84d',
    from: 5,
  },
  {
    id: 'menu-dusk',
    kind: 'menu',
    name: { en: 'Evening colours', ta: 'மாலை வண்ணம்' },
    colour: '#5a1f45',
    from: 8,
  },
  {
    id: 'frame-peacock',
    kind: 'frame',
    name: { en: 'Peacock ring', ta: 'மயில் வளையம்' },
    colour: '#3fd0d8',
    from: 12,
  },
  {
    id: 'menu-forest',
    kind: 'menu',
    name: { en: 'Forest colours', ta: 'காட்டு வண்ணம்' },
    colour: '#16432a',
    from: 16,
  },
];
