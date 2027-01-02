/** What Motion Warriors keeps: wins, numbers and the venue's scores. No names and no pictures. */
import type { PlayerRecords } from '@mp/game-kit';
import { loadSave, resetSave, storeSave } from './persistence';

const records: PlayerRecords = {
  forget() {
    // How the device is set up (volumes, calm pictures) is not about a player.
    storeSave({ ...resetSave(), settings: loadSave().settings });
  },
};
export default records;
