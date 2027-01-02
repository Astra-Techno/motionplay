/**
 * What a visitor's body should not have to do, set for one session: by the staff or on the players'
 * own choice of games. It goes with the session: a reload or another game keeps it, the next
 * visitor starts from nothing. Nothing about a person is kept, only which switches are on.
 */
import '../zodConfig';
import { reactive, readonly } from 'vue';
import { z } from 'zod';
import type { GameInfo } from '../game/types';
import { changeStyle, type PlayStyle } from '../player/style';
import { defaultStore, readStored, repaired, writeStored, type Store } from '../store/storage';

export const COMFORTS = ['calmEffects', 'noJump', 'noSquat', 'seated', 'slower'] as const;
export type Comfort = (typeof COMFORTS)[number];
export type Comforts = Pick<PlayStyle, Comfort>;

export const COMFORT_KEY = 'motionplay.studioComfort.v1';
const none: Comforts = Object.freeze({
  calmEffects: false,
  noJump: false,
  noSquat: false,
  seated: false,
  slower: false,
});
const no = z.boolean().catch(false);
const schema = z.object({
  session: z.string().max(80).catch(''),
  calmEffects: no,
  noJump: no,
  noSquat: no,
  seated: no,
  slower: no,
});

/** For a test, or for the one shared below. */
export function createComfort(
  apply: (change: Comforts) => void,
  store: Store | null = defaultStore(),
) {
  const state = reactive<Comforts>({ ...none });
  let session = '';
  const put = (): void => apply({ ...state });
  return {
    state: readonly(state) as Readonly<Comforts>,
    /** This session's wishes are the ones that count now; again after the play style was reset. */
    take(id: string): void {
      if (id !== session) {
        const kept = repaired(schema, readStored(COMFORT_KEY, store) ?? {}, {
          session: '',
          ...none,
        });
        const { session: whose, ...was } = kept;
        session = id;
        Object.assign(state, whose === id ? was : none);
      }
      put();
    },
    change(change: Partial<Comforts>): void {
      Object.assign(state, change);
      if (session) writeStored(COMFORT_KEY, { session, ...state }, store);
      put();
    },
    /** The session is over. */
    leave(): void {
      session = '';
      Object.assign(state, none);
      writeStored(COMFORT_KEY, { session: '', ...none }, store);
      put();
    },
  };
}

const shared = createComfort((wishes) => void changeStyle(wishes));
/** Reactive: what the session at this station asks for. */
export const comfort = shared.state;
/** For the staff's page too: it works at once, and the next round of the game goes by it. */
export const changeComfort = shared.change;
export const takeComfort = shared.take;
export const leaveComfort = shared.leave;

/**
 * Whether the game can be played in full with these wishes. Calmer effects every game gets from the
 * kit; anything else it has to promise itself (`GameInfo.suits`).
 */
export function suitsWishes(
  game: Pick<GameInfo, 'suits'>,
  wishes: Pick<Comforts, 'noJump' | 'noSquat' | 'seated' | 'slower'>,
): boolean {
  return (['noJump', 'noSquat', 'seated', 'slower'] as const).every(
    (w) => !wishes[w] || game.suits?.includes(w) === true,
  );
}
