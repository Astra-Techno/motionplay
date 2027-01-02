/** The lab's pages are for whoever works on the camera: never in a studio or an exhibition. */
import { exhibition } from '../exhibition/store';
import { studio } from '../venue/store';

export const labOpen = (): boolean => !exhibition.on && !studio.on;
