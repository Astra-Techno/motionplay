/** What Skybound keeps about players: the party's names, scores and photos, and the longest runs. */
import type { PlayerRecords } from '@mp/game-kit';
import { clearNight, endOldNight } from './partyStore';
import { bestKeys } from './bests';
import { forgetProgress } from './progress';

const records: PlayerRecords = {
  forget() {
    clearNight();
    forgetProgress();
    for (const key of bestKeys)
      try {
        localStorage.removeItem(key);
      } catch {
        /* blocked storage keeps nothing anyway */
      }
  },
  tidy: endOldNight,
};
export default records;
