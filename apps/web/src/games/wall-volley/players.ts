/** What Wall Volley keeps about players: names, shirts, scores, measured limits, teams, the best rally. */
import type { PlayerRecords } from '@mp/game-kit';
import { saveBest } from './hud';
import { newBattle } from './teams';
import { commitBattle, forgetPlayers, tidyPlayers } from './turnStore';

const records: PlayerRecords = {
  forget() {
    forgetPlayers();
    commitBattle(newBattle);
    saveBest(0);
  },
  tidy: tidyPlayers,
};
export default records;
