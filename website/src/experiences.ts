/**
 * The games as the site shows them, with the studio of Dance Twin beside its game: everything that has a page under
 * /experiences/. What they are stands in catalogue.ts, what is said about them in content/.
 */
import { games, modes, type CatalogueId } from './catalogue';
import { film, picture, type Picture } from './media';

/** In the order of the catalogue; a mode follows its game. */
export const experienceIds = [
  'skybound',
  'cricket',
  'wall-volley',
  'ring-rivals',
  'motion-warriors',
  'brain-jump',
  'dance-twin',
  'dance-studio',
  'paint-your-world',
] as const;
export type ExperienceId = (typeof experienceIds)[number];
/** Paint Your World has a page built for it alone (pages/PaintPage.vue); the others share one. */
export type PlayedId = Exclude<ExperienceId, 'paint-your-world'>;
export const playedIds = experienceIds.filter((id): id is PlayedId => id !== 'paint-your-world');
export const experiencePath = (id: ExperienceId) => `/experiences/${id}/`;
/** The game itself, also for a mode of it. */
export const gameIdOf = (id: ExperienceId): CatalogueId =>
  modes.find((m) => m.id === id)?.of ?? (id as CatalogueId);

const filmName = (id: ExperienceId): string => [...games, ...modes].find((g) => g.id === id)!.film;
/** Recorded in the game itself. */
export const filmOf = (id: ExperienceId): string | undefined => film(filmName(id));
/** Whether there is a picture from the game. Without one a page leaves its place out. */
export const shown = (id: ExperienceId): boolean => picture(filmName(id)) !== undefined;
/** Those that can be looked at: for the demonstrations that live from films. */
export const shownIds: readonly ExperienceId[] = experienceIds.filter(shown);
/** A plain dark field. The covers in the app's menu are drawn, and would promise what is not in the game. */
const blank: Picture = {
  src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 9'%3E%3Cpath fill='%23202c45' d='M0 0h16v9H0z'/%3E%3C/svg%3E",
};
export const posterOf = (id: ExperienceId): Picture =>
  picture(filmName(id), id === 'paint-your-world' ? 1280 : 1600) ?? blank;
/** A drawn player in front of the game, for galleries; the game's own picture until there is one. */
export const played = picture('play-cricket') !== undefined;
export const coverOf = (id: ExperienceId): Picture => picture(`play-${id}`, 1600) ?? posterOf(id);
