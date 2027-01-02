/** What Six Ball keeps about players: today's scores, by number. */
import type { PlayerRecords } from '@mp/game-kit';
import { boardKey } from './board';

const records: PlayerRecords = {
  forget() {
    try {
      localStorage.removeItem(boardKey); // the game reads it again whenever it opens
    } catch {
      /* blocked storage keeps nothing anyway */
    }
  },
};
export default records;
