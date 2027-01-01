/** What Ring Rivals keeps: the best score against every robot, and who was beaten. */
import type { PlayerRecords } from '@mp/game-kit';
import { hud } from './hud';
import { noRecords, saveRecords } from './store';

const records: PlayerRecords = {
  forget() {
    hud.records = noRecords;
    saveRecords(noRecords);
  },
};
export default records;
