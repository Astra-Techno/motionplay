/**
 * Exhibition mode: a hall, a queue, and nobody at the remote. What the organiser set, kept on this
 * device. Pure: the storage is passed in.
 */
import '../zodConfig';
import { z } from 'zod';
import { defaultStore, readStored, repaired, writeStored, type Store } from '../store/storage';

export const EXHIBITION_KEY = 'motionplay.exhibition.v1';
/** A logo is kept as a small picture inside the settings. */
export const MAX_LOGO_CHARS = 400_000;

export const exhibitionSchema = z.object({
  on: z.boolean().catch(false),
  eventName: z.string().max(60).catch(''),
  logo: z
    .string()
    .max(MAX_LOGO_CHARS)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .nullable()
    .catch(null),
  /** The games shown, in turn; ids this app does not know are left out when it starts. */
  games: z.array(z.string().max(40)).max(20).catch([]),
  /** One game waits this long for a player before the next one is shown; 0 never changes it. */
  demoSeconds: z.number().min(0).max(600).catch(45),
  /** A group plays this long, then the next one is asked in; 0 has no end. A round is never cut. */
  sessionMinutes: z.number().min(0).max(30).catch(3),
  /** Nobody in the picture for this long gives the game to the next visitor. */
  resetSeconds: z.number().min(5).max(120).catch(12),
  /** A light bat or a stick in a full hall can hit somebody. */
  allowBat: z.boolean().catch(false),
  showBest: z.boolean().catch(true),
  /**
   * `studio`: Commercial Studio Mode. The same show, but a game belongs to whoever has a session
   * from the desk (see `venue/`).
   */
  mode: z.enum(['exhibition', 'studio']).catch('exhibition'),
  /** In a studio: anybody may try a game while nobody has a session, for `sessionMinutes`. */
  freePlay: z.boolean().catch(false),
  /** In a studio: the prices stand on the big screen beside the names of the packages. */
  showPrices: z.boolean().catch(false),
});

export type ExhibitionSettings = z.infer<typeof exhibitionSchema>;

export const defaultExhibition: ExhibitionSettings = Object.freeze({
  on: false,
  eventName: '',
  logo: null,
  games: [],
  demoSeconds: 45,
  sessionMinutes: 3,
  resetSeconds: 12,
  allowBat: false,
  showBest: true,
  mode: 'exhibition',
  freePlay: false,
  showPrices: false,
});

export { defaultStore, type Store };

export const loadExhibition = (store: Store | null = defaultStore()): ExhibitionSettings =>
  repaired(exhibitionSchema, readStored(EXHIBITION_KEY, store) ?? {}, defaultExhibition);

/** False when it could not be kept (for example a logo too big for the storage). */
export const saveExhibition = (
  settings: ExhibitionSettings,
  store: Store | null = defaultStore(),
): boolean => writeStored(EXHIBITION_KEY, settings, store);

/** The games in turn: the chosen ones this app has, or all of them. */
export function rotationOf(
  settings: Pick<ExhibitionSettings, 'games'>,
  all: readonly string[],
): readonly string[] {
  const chosen = settings.games.filter((id) => all.includes(id));
  return chosen.length ? chosen : all;
}

export function nextGame(rotation: readonly string[], current: string): string {
  const at = rotation.indexOf(current);
  return rotation[(at + 1) % rotation.length] ?? current;
}
