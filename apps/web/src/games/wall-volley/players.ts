/** What Wall Volley keeps about players: names, shirts, scores, measured limits, teams, the best rally. */
import type { PlayerRecords } from '@mp/game-kit';
import { bestKeys } from './play';
import { newBattle } from './teams';
import { commitBattle, forgetPlayers, tidyPlayers } from './turnStore';

const records: PlayerRecords = {
  forget() {
    forgetPlayers();
    commitBattle(newBattle);
    for (const key of bestKeys)
      try {
        localStorage.removeItem(key);
      } catch {
        /* blocked storage keeps nothing anyway */
      }
  },
  tidy: tidyPlayers,
};
export default records;
