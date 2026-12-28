/** The five games as the website shows them. What is said about them is in the words files. */
import type { ActName } from './body/acts';
import brainJump from '@games/brain-jump/cover.jpg';
import brainJumpSmall from '@games/brain-jump/cover-small.jpg';
import cricket from '@games/cricket/cover.jpg';
import cricketSmall from '@games/cricket/cover-small.jpg';
import danceTwin from '@games/dance-twin/cover.jpg';
import danceTwinSmall from '@games/dance-twin/cover-small.jpg';
import skybound from '@games/skybound/cover.jpg';
import skyboundSmall from '@games/skybound/cover-small.jpg';
import wallVolley from '@games/wall-volley/cover.jpg';
import wallVolleySmall from '@games/wall-volley/cover-small.jpg';
import brainJumpClip from '../media/brain-jump.mp4';
import cricketClip from '../media/cricket.mp4';
import danceTwinClip from '../media/dance-twin.mp4';
import skyboundClip from '../media/skybound.mp4';
import wallVolleyClip from '../media/wall-volley.mp4';

export const gameIds = ['skybound', 'cricket', 'wall-volley', 'dance-twin', 'brain-jump'] as const;
export type GameId = (typeof gameIds)[number];

export interface GameLook {
  readonly id: GameId;
  /** The body's part in it. */
  readonly act: ActName;
  /** Filmed in the game itself (tools/capture.mjs). */
  readonly clip: string;
  readonly cover: string;
  readonly coverSmall: string;
  /** Moves shown on the game's page, in the order of the words. */
  readonly moves: readonly ActName[];
  /** Minutes one turn takes, with the change to the next player. */
  readonly turn: number;
  /** Youngest age it suits, and how well it fits each group (0 to 3). */
  readonly fits: {
    readonly little: number;
    readonly kids: number;
    readonly teens: number;
    readonly adults: number;
  };
}

export const games: Readonly<Record<GameId, GameLook>> = {
  skybound: {
    id: 'skybound',
    act: 'run',
    clip: skyboundClip,
    cover: skybound,
    coverSmall: skyboundSmall,
    moves: ['lean', 'jump', 'run'],
    turn: 2,
    fits: { little: 1, kids: 3, teens: 3, adults: 2 },
  },
  cricket: {
    id: 'cricket',
    act: 'bat',
    clip: cricketClip,
    cover: cricket,
    coverSmall: cricketSmall,
    moves: ['bat', 'raise'],
    turn: 2.5,
    fits: { little: 0, kids: 2, teens: 3, adults: 3 },
  },
  'wall-volley': {
    id: 'wall-volley',
    act: 'volley',
    clip: wallVolleyClip,
    cover: wallVolley,
    coverSmall: wallVolleySmall,
    moves: ['lean', 'volley'],
    turn: 3,
    fits: { little: 1, kids: 3, teens: 2, adults: 2 },
  },
  'dance-twin': {
    id: 'dance-twin',
    act: 'dance',
    clip: danceTwinClip,
    cover: danceTwin,
    coverSmall: danceTwinSmall,
    moves: ['dance'],
    turn: 1.5,
    fits: { little: 3, kids: 2, teens: 2, adults: 2 },
  },
  'brain-jump': {
    id: 'brain-jump',
    act: 'answer',
    clip: brainJumpClip,
    cover: brainJump,
    coverSmall: brainJumpSmall,
    moves: ['lean', 'raise'],
    turn: 3,
    fits: { little: 3, kids: 2, teens: 0, adults: 0 },
  },
};

export const placeIds = ['party', 'school', 'play-zone', 'mall'] as const;
export type PlaceId = (typeof placeIds)[number];
/** The games that suit each place, the best one first. */
export const placeGames: Readonly<Record<PlaceId, readonly GameId[]>> = {
  party: ['dance-twin', 'skybound', 'wall-volley', 'cricket'],
  school: ['brain-jump', 'wall-volley', 'dance-twin'],
  'play-zone': ['skybound', 'cricket', 'wall-volley', 'dance-twin'],
  mall: ['cricket', 'dance-twin', 'skybound'],
};
