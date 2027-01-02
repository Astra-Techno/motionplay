/**
 * How somebody wants to play, in words every game shares: how hard, and what their body should not
 * have to do. Each game turns the words into its own numbers.
 *
 * At home the choice is remembered on this device. In a hall it belongs to one visitor: it lives in
 * memory only, starts from nothing and is gone when the next visitor comes.
 */
import '../zodConfig';
import { readonly, watch } from 'vue';
import { z } from 'zod';
import { createStore, defaultStore, type Store } from '../store/local';
import { exhibition } from '../exhibition/store';
import { onPlayerReset } from './store';

export const PLAY_LEVELS = ['easy', 'normal', 'advanced', 'adaptive'] as const;
/** `adaptive` follows how it goes: harder after good moments, easier after bad ones. */
export type PlayLevel = (typeof PLAY_LEVELS)[number];

export interface PlayStyle {
  /** null: nobody chose, so every game starts as it does by itself. */
  level: PlayLevel | null;
  /** Nothing that needs a jump. */
  noJump: boolean;
  /** Nothing that needs a squat. */
  noSquat: boolean;
  /** Played on a chair: no jump, no squat and no steps to the side. */
  seated: boolean;
  /** A calmer pace. */
  slower: boolean;
  biggerTargets: boolean;
  /** More time for the right moment. */
  longerWindows: boolean;
  /** The hand they play with; `auto` lets the game see. */
  hand: 'left' | 'right' | 'auto';
  /** No shaking, flashing or sudden zoom. */
  calmEffects: boolean;
}

export const STYLE_KEY = 'motionplay.playStyle.v1';
export const defaultStyle: Readonly<PlayStyle> = Object.freeze({
  level: null,
  noJump: false,
  noSquat: false,
  seated: false,
  slower: false,
  biggerTargets: false,
  longerWindows: false,
  hand: 'auto',
  calmEffects: false,
});

const no = z.boolean().catch(false);
/** Also for the wishes that are kept with a player (`profiles/`). */
export const styleSchema = z.object({
  level: z.enum(PLAY_LEVELS).nullable().catch(null),
  noJump: no,
  noSquat: no,
  seated: no,
  slower: no,
  biggerTargets: no,
  longerWindows: no,
  hand: z.enum(['left', 'right', 'auto']).catch('auto'),
  calmEffects: no,
});

/** For a test, or for the one shared style below. `visitors`: this device is in a hall now. */
export function createPlayStyle(visitors: () => boolean, store: Store | null = defaultStore()) {
  const kept = createStore<PlayStyle>(STYLE_KEY, styleSchema, { ...defaultStyle }, store);
  const fresh = (): void => {
    if (visitors()) Object.assign(kept.state, defaultStyle);
    else kept.reload();
  };
  fresh();
  return {
    state: kept.state,
    /** False when it works now but could not be remembered; true for a visitor. */
    change(change: Partial<PlayStyle>): boolean {
      if (!visitors()) return kept.set(change);
      Object.assign(kept.state, change);
      return true;
    },
    /** The hall opens or closes, or its next visitor comes. */
    fresh,
  };
}

const shared = createPlayStyle(() => exhibition.on);
watch(() => exhibition.on, shared.fresh, { flush: 'sync' });
onPlayerReset(() => {
  if (exhibition.on) shared.fresh();
});

/** Reactive. A game reads it as `game.style`. */
export const playStyle = readonly(shared.state) as Readonly<PlayStyle>;
export const changeStyle = shared.change;
