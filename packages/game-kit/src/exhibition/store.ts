/** The exhibition settings of this device, shared by the menu, the operator page and the games. */
import { readonly } from 'vue';
import { createStore } from '../store/local';
import {
  defaultExhibition,
  EXHIBITION_KEY,
  exhibitionSchema,
  type ExhibitionSettings,
} from './settings';

const store = createStore(EXHIBITION_KEY, exhibitionSchema, defaultExhibition);

export const exhibition = readonly(store.state) as Readonly<ExhibitionSettings>;

/** False when the change works now but could not be remembered. */
export const changeExhibition = (change: Partial<ExhibitionSettings>): boolean => store.set(change);

/** Commercial Studio Mode is on: a game belongs to whoever has a session from the desk. */
export const inStudio = (): boolean => exhibition.on && exhibition.mode === 'studio';
