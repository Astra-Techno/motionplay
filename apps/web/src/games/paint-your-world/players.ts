/**
 * What Paint Your World keeps about a player: the reach of their arms, their hand, their chair. The
 * pictures in the gallery show no people, and they go with the gallery's own button.
 */
import type { PlayerRecords } from '@mp/game-kit';
import { forgetPainter } from './state';

const records: PlayerRecords = { forget: () => forgetPainter() };
export default records;
