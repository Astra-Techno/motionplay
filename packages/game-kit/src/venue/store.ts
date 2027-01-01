/** The studio's settings on this device. Reading them opens nothing else: every page may look. */
import { createStore } from '../store/local';
import { defaultStudio, STUDIO_KEY, studioSchema, type StudioSettings } from './settings';

export const studioStore = createStore<StudioSettings>(STUDIO_KEY, studioSchema, defaultStudio);
/** Read only. Changed with `desk().change`, which also writes the change into the trail. */
export const studio: Readonly<StudioSettings> = studioStore.state;
