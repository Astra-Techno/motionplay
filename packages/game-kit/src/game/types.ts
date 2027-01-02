/** What a game is, and what the kit gives it. Games need nothing else. */
import type { Scene } from '@babylonjs/core/scene';
import type {
  BodyEvent,
  BodySide,
  BodyState,
  CalibrationReport,
  SessionPhase,
} from '@mp/motion-core';
import type { Stage } from '../stage/createStage';
import type { Studio } from '../studio/studio';
import type { PlayerRecordsInfo } from '../store/players';
import type { PlayLevel, PlayStyle } from '../player/style';
import type { GameGoals } from '../progress/types';
import type { Band } from './band';
import type { RoundResult } from './report';

export type GameCategory = 'gaming' | 'learning' | 'entertainment' | 'relaxation';
/** The menu's shelves that a game can stand on (`game/shelves.ts`). */
export type ShelfId =
  'quick' | 'sports' | 'adventure' | 'learning' | 'dance' | 'creativity' | 'relaxation' | 'family';

/** Shown in the menu. Kept apart from the game code, so the menu loads no game. */
export interface GameInfo {
  /** Keyboard-only fast retries for games with short, untimed runs. */
  readonly instantKeyboard?: boolean;
  /** Show this game's own title and input selection before requesting a camera. */
  readonly titleMenu?: boolean;
  /** Keep a fixed camera center for games with position-based steering. */
  readonly positionSteering?: boolean;
  /**
   * With a camera, show where the player stands in the picture during play and warn before they
   * leave it. `laneEdge` is where a side lane begins, in torso lengths from the standing spot.
   */
  readonly positionGuide?: { readonly laneEdge: number };
  /**
   * With a camera, a round that paused because the player left goes on by itself (after the 3-2-1)
   * once they are back in view; no raised hand needed. The game's overlay shows the pause.
   */
  readonly autoResume?: boolean;
  /**
   * The player bats with an imaginary or a real bat: two-handed swings arrive as `swing` moves, and standing
   * side-on, with one shoulder and hip hidden, does not count as leaving the picture.
   */
  readonly batting?: boolean;
  /**
   * The player dances and a character copies them: turning side-on, coming nearer and never standing
   * still do not count as leaving, and `player.skeleton` is there as soon as somebody is seen.
   */
  readonly dancing?: boolean;
  /**
   * Played with an audience in the camera picture: between rounds the player is whoever stands
   * clearly nearest the camera, and somebody who waves far behind them does not take over.
   */
  readonly crowd?: boolean;
  /**
   * The game has hand-controlled screens of its own and calm sessions instead of rounds: a raised
   * hand starts nothing, the game's overlay asks for the start (`@start`), and there is no 3-2-1.
   */
  readonly handMenu?: boolean;
  /**
   * False: arms crossed in front of the chest and held do not open the pause menu in this game,
   * because its players may stand like that on purpose (see docs/commercial-edition/GESTURE_NAVIGATION.md).
   */
  readonly pauseSign?: boolean;
  /**
   * The game makes its whole picture itself, with GLSL programs: it runs on WebGL2 everywhere, and
   * the kit adds no bloom, glow or colour pass on top. The same colours on every tier.
   */
  readonly ownPicture?: boolean;
  /** Start in the centre and protect a live round during a short occlusion. */
  readonly protectPlayer?: boolean;
  readonly title: string;
  /**
   * What else people call it, in any language and spelling, for "Moti, open …". The title counts
   * anyway; write the Tamil name, and the title as a Tamil speaker would write it.
   */
  readonly calledAlso?: readonly string[];
  /** What kind of game it is (default gaming). Without `shelves` it also picks the menu's shelf. */
  readonly category?: GameCategory;
  /** Every shelf of the menu it stands on. `quick`: a first round is over within a few minutes. */
  readonly shelves?: readonly ShelfId[];
  /** One short line: how to play. */
  readonly description: string;
  /** The same in Tamil: the menu shows it on a device whose language is Tamil. */
  readonly descriptionTa?: string;
  /** Menu position, lowest first (default 100). */
  readonly order?: number;
  /** Menu picture, 1920 x 1080: hero on the right, calm on the left where the title goes. */
  readonly cover?: string;
  /** The same picture, 640 x 360, for the menu card. */
  readonly coverSmall?: string;
  /** A few silent seconds of the real game, for the menu. Only a true recording; most have none. */
  readonly clip?: string;
  /**
   * What this game keeps about players, if anything: names, photos, limits, scores. Needed so that
   * "Forget all players" and the clean-up of old evenings reach it (see `store/players.ts`).
   */
  readonly players?: PlayerRecordsInfo;
  /** The shared words for how hard, as far as this game knows them (see `game.style`). */
  readonly levels?: readonly PlayLevel[];
  /**
   * What it can do without and still be the whole game: no jump, no squat, on a chair, at a calmer
   * pace. A studio leaves a game out for a visitor whose wish is not on this list.
   */
  readonly suits?: readonly ('noJump' | 'noSquat' | 'seated' | 'slower')[];
  /**
   * What a player can reach in it: a folder's `goals.ts`. A game without one works the same; only
   * personal bests are kept for it.
   */
  readonly goals?: () => Promise<GameGoals>;
  /** The menu opens with this game. */
  readonly featured?: boolean;
}

export interface GameEntry extends GameInfo {
  /** Folder name; also the address: `/play/<id>`. */
  readonly id: string;
  load(): Promise<GameDefinition>;
}

export interface GameDefinition {
  readonly overlay?: import('vue').Component;
  /** Compact, edge-aligned status with controls tucked away during play. */
  readonly compactHud?: boolean;
  /** Round length. Leave out when the game decides the end itself with `game.finish()`. */
  readonly roundSeconds?: number;
  /** Word after the score, optionally selected by count. Default "points". */
  readonly scoreName?: string | ((score: number) => string);
  /** Puts the start, pause and result card on the left, so the hero stays visible. */
  readonly cardOnLeft?: boolean;
  /** Builds the scene once. May return a clean-up function; scene objects are removed by the kit. */
  setup(game: Game): void | (() => void) | Promise<void | (() => void)>;
}

/** Of a game with more or fewer levels than three: the nearest. */
export type RoundLevel = 'easy' | 'normal' | 'hard';

/** Sounds every game has. */
export type SoundName = 'good' | 'smash' | 'hit' | 'warn' | 'win' | 'tick' | 'go';

/** Where a sound comes from: a file's address, or the bytes of a WAV made in code. */
export type SoundFile = string | Uint8Array;

export interface PlayOptions {
  /** 1 = as recorded. */
  readonly volume?: number;
  /** Speed and pitch, 1 = as recorded. A little random change keeps repeated sounds fresh. */
  readonly rate?: number;
  /** -1 left .. 1 right. */
  readonly pan?: number;
  /** Seconds until it starts (at most half a second), to meet the next beat of the music. */
  readonly delay?: number;
}

export interface PanelRow {
  readonly key: string;
  readonly label: string;
  readonly value: string | number;
}

/** Another person plays from now on. Ids are made up for this session, like "p2". */
export interface PlayerChange {
  readonly id: string;
  /** Who played before; null for the first player the camera found. */
  readonly previous: string | null;
}

export interface Game {
  readonly cameraControls?: boolean;
  /** Babylon.js scene: 16 x 9 units, origin in the middle, +y up. */
  readonly scene: Scene;
  /** Scene plus glow, shadows and quality. */
  readonly stage: Stage;
  readonly score: number;
  /** 'ready' | 'countdown' | 'playing' | 'paused' | 'finished'. */
  readonly phase: SessionPhase;
  /** Session clock, independent of the smaller animation step cap. */
  readonly remainingMs: number;
  /**
   * How well the screen and the camera keep up right now, for a test's own record; null until the
   * camera runs. `modelMs`: how long the phone or the computer takes to read one picture.
   */
  readonly health?: {
    readonly fps: number;
    readonly readingsPerSecond: number;
    readonly modelMs: number;
  } | null;
  /**
   * The player right now; all values 0 / false while nobody is seen. `player.seated`: they sit, so
   * nothing may need a jump, a squat or a step from them (a raised hand, arms and leaning work).
   * `player.drawn` has the joints for drawing hands or a figure, `player.joints` those for scoring.
   */
  readonly player: BodyState;
  /**
   * What the camera makes of the player (see `calibrationReport.ts` in motion-core): how far they
   * move with ease, how much room the camera's picture leaves them, whether they sit. Null before the
   * camera runs and with the keyboard. The usual moves fit themselves to the player already.
   */
  readonly calibration?: CalibrationReport | null;
  /** A new round begins (at 3-2-1): put everything back to the start. */
  onRoundStart(callback: () => void): void;
  /** Every frame while playing, never while paused. `dtMs` is at most 100. */
  onFrame(callback: (dtMs: number, player: BodyState) => void): void;
  /** Every move while playing: dodge, jump, duck, punch, kick. */
  onMove(callback: (move: BodyEvent) => void): void;
  onRoundEnd(callback: () => void): void;
  /**
   * The camera follows somebody new: never during a round, and not when the same player comes back.
   * For what belongs to one person, like their best score or how hard it is for them.
   */
  onPlayerChange(callback: (change: PlayerChange) => void): void;
  /** Every move and every frame, also between rounds: for effects only, never for scoring. */
  onAnyMove(callback: (move: BodyEvent) => void): void;
  onAnyFrame(callback: (dtMs: number, player: BodyState) => void): void;
  addScore(points: number): void;
  /** Games with `batting`: the hand the player bats with; null lets their stance decide. */
  setBattingSide(side: BodySide | null): void;
  /**
   * How they want to play: how hard, and what their body should not have to do. Reactive. Read it
   * when a round starts; each game maps the words to its own numbers, and scores of different
   * levels never share a best list.
   */
  readonly style: Readonly<PlayStyle>;
  /**
   * What the round came to, once, when it is over (in `onRoundEnd`). Numbers only, nothing about
   * who played. A round that is taken away while it runs is reported by the kit as `left`.
   */
  report(result: RoundResult): void;
  /** Ends the round now; also ends a paused round (for example when the player walked away). */
  finish(): void;
  /**
   * For a game that guides its visitors itself, with its own sessions and its own goodbye: the
   * times that count in a hall instead of the organiser's, and `next()` when its visitor is done.
   * A round is then ready for somebody else; while the organiser holds everything, nothing happens.
   */
  readonly hall?: {
    setRules(rules: { readonly sessionMinutes?: number; readonly resetSeconds?: number }): void;
    next(): void;
  };
  /** The player switched the sound off; a game's own voice must stay quiet too. */
  readonly muted: boolean;
  /** Random number 0..1; use this instead of Math.random so rounds can be repeated in tests. */
  random(): number;
  /** Big words over the game, for example "JUMP!". Replaces the last ones. */
  showMessage(text: string, ms?: number): void;
  /** A built-in sound, or one added with `loadSounds`. */
  playSound(name: SoundName | (string & {}), options?: PlayOptions): void;
  /**
   * Adds own sounds: name to file URL, or to the bytes of a sound made in code. No need to wait
   * for it. Hand over bytes, never a `blob:` or `data:` address: our server forbids fetching those.
   */
  loadSounds(files: Readonly<Record<string, SoundFile>>): Promise<void>;
  /** Music that loops; the kit makes it quieter between rounds. No need to wait for it. */
  setMusic(url: string): Promise<void>;
  /** For a game with its own music slider: 0..1, for all music at once. */
  setMusicVolume(volume: number): void;
  /** Music from single beats, which can grow while it plays (see `band.ts`). */
  readonly band: Band;
  /** Free play, an own song, the camera's picture behind the figures and a clip of it. */
  readonly studio: Studio;
  /**
   * How hard this round is, for a game that has levels: say it in `onRoundStart`. Nobody sees it; it
   * goes into the family's own list of rounds and, after a yes, into the figures. Null: no level.
   */
  setLevel(level: RoundLevel | null): void;
  /** Small table at the top right; `highlight` is the key of the row to mark. */
  setPanel(rows: readonly PanelRow[], highlight?: string): void;
}

/** Checks the shape of a game while you write it. */
export const defineGame = (game: GameDefinition): GameDefinition => game;
export const defineInfo = (info: GameInfo): GameInfo => info;
