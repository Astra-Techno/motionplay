/** The six experiences as the site shows them; what is said about them is in content/experiences.ts. */
import brainJump from '@games/brain-jump/cover.jpg';
import cricket from '@games/cricket/cover.jpg';
import danceTwin from '@games/dance-twin/cover.jpg';
import skybound from '@games/skybound/cover.jpg';
import wallVolley from '@games/wall-volley/cover.jpg';
import { film, picture, type Picture } from './media';

export const experienceIds = [
  'skybound',
  'wall-volley',
  'cricket',
  'brain-jump',
  'dance-twin',
  'dance-studio',
] as const;
export type ExperienceId = (typeof experienceIds)[number];
export const experiencePath = (id: ExperienceId) => `/experiences/${id}/`;

const covers: Readonly<Record<ExperienceId, string>> = {
  skybound,
  'wall-volley': wallVolley,
  cricket,
  'brain-jump': brainJump,
  'dance-twin': danceTwin,
  'dance-studio': danceTwin,
};
/** Recorded in the game itself. */
export const filmOf = (id: ExperienceId): string | undefined =>
  film(id) ?? (id === 'dance-studio' ? film('dance-twin') : undefined);
export const posterOf = (id: ExperienceId): Picture => picture(id, 1600) ?? { src: covers[id] };
/** A drawn player in front of the game, for galleries; the game's own picture until there is one. */
export const played = picture('play-cricket') !== undefined;
export const coverOf = (id: ExperienceId): Picture => picture(`play-${id}`, 1600) ?? posterOf(id);
