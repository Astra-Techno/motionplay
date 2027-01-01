/** What Brain Jump keeps about players: the counts of the class page, which know no names. */
import type { PlayerRecords } from '@mp/game-kit';
import { clearClassPage } from './class';

const records: PlayerRecords = { forget: () => clearClassPage() };
export default records;
