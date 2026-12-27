/** The exhibition settings of this device, shared by the menu, the operator page and the games. */
import { reactive, readonly } from 'vue';
import { loadExhibition, saveExhibition, type ExhibitionSettings } from './settings';

const state = reactive<ExhibitionSettings>({ ...loadExhibition() });

export const exhibition = readonly(state) as Readonly<ExhibitionSettings>;

/** False when the change works now but could not be remembered. */
export function changeExhibition(change: Partial<ExhibitionSettings>): boolean {
  Object.assign(state, change);
  return saveExhibition({ ...state });
}
