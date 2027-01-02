/** The goals for a page: the games' goals once they are there, the player's book, and today. */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useCameraState } from '../composables/useCameraState';
import type { GameEntry } from '../game/types';
import { gameRoute, setupRoute } from '../input/cameraSource';
import { offerState, spanOf } from './book';
import type { Offer } from './challenges';
import type { Span } from './days';
import { loadGoals, offersNow } from './live';
import { bookOf } from './store';
import type { GoalGame } from './types';

/** A page that stays open over midnight shows the new day soon. */
const LOOK_MS = 60_000;

export interface OfferCard {
  readonly offer: Offer;
  readonly done: boolean;
  readonly got: number;
  readonly of: number;
  readonly title: string;
  readonly cover: string | undefined;
  /** Where OK leads; null for one that any game does. */
  readonly to: string | null;
}

/** `games`: only those that are offered here. */
export function useGoals(games: () => readonly GameEntry[]) {
  const list = shallowRef<readonly GoalGame[] | null>(null);
  const now = ref(Date.now());
  const look = (): void => void (now.value = Date.now());
  let timer: ReturnType<typeof setInterval> | null = null;
  let gone = false;
  onMounted(async () => {
    timer = setInterval(look, LOOK_MS);
    document.addEventListener('visibilitychange', look);
    const all = await loadGoals(games());
    if (!gone) list.value = all;
  });
  onBeforeUnmount(() => {
    gone = true;
    if (timer) clearInterval(timer);
    document.removeEventListener('visibilitychange', look);
  });
  const { quick } = useCameraState();
  /** Straight into the game when its camera is known; else the camera is chosen first. */
  const playRoute = (id: string): string =>
    games().find((g) => g.id === id)?.titleMenu
      ? `/play/${id}`
      : quick.value
        ? gameRoute(id, quick.value)
        : setupRoute(id);
  const offers = computed(() => (list.value ? offersNow(list.value, now.value) : null));
  function cards(span: Span): readonly OfferCard[] {
    const s = spanOf(bookOf(), span, now.value);
    return (offers.value?.[span] ?? []).map((offer) => {
      const game = games().find((g) => g.id === offer.game);
      return {
        offer,
        ...offerState(s, offer),
        title: game?.title ?? '',
        cover: game?.coverSmall ?? game?.cover,
        to: game ? playRoute(game.id) : null,
      };
    });
  }
  return {
    /** Null until they are here. */
    list,
    today: computed(() => cards('day')),
    week: computed(() => cards('week')),
    playRoute,
  };
}
