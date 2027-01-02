/** What a guest can pick for their twin: hair, skin and outfit. Pure data. */
export interface Swatch {
  readonly name: string;
  readonly hex: string;
}
export const hairStyles = [
  { id: 'waves', name: 'Long' },
  { id: 'short', name: 'Short' },
  { id: 'buns', name: 'Buns' },
] as const;
export type HairStyle = (typeof hairStyles)[number]['id'];

export const hairColours: readonly Swatch[] = [
  { name: 'Black', hex: '#29211f' },
  { name: 'Brown', hex: '#4b2a20' },
  { name: 'Chestnut', hex: '#93492a' },
  { name: 'Honey', hex: '#d9994a' },
  { name: 'Silver', hex: '#b9bccb' },
  { name: 'Pink', hex: '#f0699f' },
  { name: 'Blue', hex: '#3f7be0' },
];
export const skinColours: readonly Swatch[] = [
  { name: 'Deep', hex: '#7a4a33' },
  { name: 'Brown', hex: '#a5663f' },
  { name: 'Tan', hex: '#c98a5e' },
  { name: 'Warm', hex: '#e6ae85' },
  { name: 'Light', hex: '#f6cdb0' },
];

export interface Outfit extends Swatch {
  /** Ribbed hem, collar and cuffs. */
  readonly trim: string;
  readonly joggers: string;
  readonly shoes: string;
  readonly phones: string;
  /** An extra that comes with this achievement (goals.ts); the others are there from the start. */
  readonly after?: string;
}
/** Named after the jumper, the colour one matches to the guest's own clothes. */
export const outfits: readonly Outfit[] = [
  {
    name: 'Coral',
    hex: '#ff6b57',
    trim: '#e84e45',
    joggers: '#33406e',
    shoes: '#fff6ec',
    phones: '#25c7c0',
  },
  {
    name: 'Yellow',
    hex: '#ffc531',
    trim: '#f0a51c',
    joggers: '#3d4c86',
    shoes: '#ffffff',
    phones: '#ff5f7e',
  },
  {
    name: 'Green',
    hex: '#3cbf72',
    trim: '#279a59',
    joggers: '#e9ddc8',
    shoes: '#ffffff',
    phones: '#ffb52e',
  },
  {
    name: 'Blue',
    hex: '#3f8cff',
    trim: '#2769dd',
    joggers: '#d8def0',
    shoes: '#ffffff',
    phones: '#ffc93c',
  },
  {
    name: 'Purple',
    hex: '#8a5cf0',
    trim: '#6c3fd4',
    joggers: '#2f3358',
    shoes: '#fff3fb',
    phones: '#ff8a3d',
  },
  {
    name: 'Pink',
    hex: '#ff7fb5',
    trim: '#ee5b9b',
    joggers: '#f2e8f2',
    shoes: '#ffffff',
    phones: '#7a5cf5',
  },
  {
    name: 'Red',
    hex: '#e2323f',
    trim: '#b91f31',
    joggers: '#2b2f45',
    shoes: '#ffffff',
    phones: '#ffd23f',
  },
  {
    name: 'White',
    hex: '#f3f1ec',
    trim: '#d9d6d3',
    joggers: '#6d7fae',
    shoes: '#ffffff',
    phones: '#ff6b57',
  },
  {
    name: 'Black',
    hex: '#3b3f52',
    trim: '#282b3a',
    joggers: '#8890a8',
    shoes: '#f4f5fa',
    phones: '#2ee0a5',
  },
  {
    name: 'Mint',
    hex: '#8fe3c6',
    trim: '#5cc4a2',
    joggers: '#3c5b6e',
    shoes: '#ffffff',
    phones: '#ff9f6b',
    after: 'join-in',
  },
  {
    name: 'Lotus',
    hex: '#f48fb8',
    trim: '#ffd9e6',
    joggers: '#4a7a5c',
    shoes: '#fff6ec',
    phones: '#f7d774',
    after: 'every-dance',
  },
];

export interface Look {
  readonly style: HairStyle;
  /** Places in the lists above. */
  readonly hair: number;
  readonly skin: number;
  readonly outfit: number;
}
export const usualLook: Look = { style: 'waves', hair: 1, skin: 2, outfit: 0 };

const place = (v: unknown, list: readonly unknown[], usual: number): number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < list.length ? (v as number) : usual;

/** A stored or typed look that makes sense; anything unknown becomes the usual one. */
export function checkLook(raw: Partial<Record<keyof Look, unknown>> | null | undefined): Look {
  return {
    style: hairStyles.find((s) => s.id === raw?.style)?.id ?? usualLook.style,
    hair: place(raw?.hair, hairColours, usualLook.hair),
    skin: place(raw?.skin, skinColours, usualLook.skin),
    outfit: place(raw?.outfit, outfits, usualLook.outfit),
  };
}
