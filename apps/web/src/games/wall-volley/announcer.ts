/** What Wall Volley's voice says and when: the kit's announcer, for this game's lines. */
import { Announcer as SharedAnnouncer, type Said as SharedSaid } from '@mp/game-kit';
import type { LineKey } from './lines';

export type { Level, SayOptions } from '@mp/game-kit';
export type Said = SharedSaid<LineKey>;
export class Announcer extends SharedAnnouncer<LineKey> {}
