/**
 * The games the menu offers: none that the studio, its licence or the account's server has closed. A
 * game that somebody can open themselves, by signing in or with a newer version, stays and says so.
 */
import { computed, shallowRef, watch, type ComputedRef } from 'vue';
import { accountsShown } from '../account/door';
import type { Account } from '../account/account';
import { inStudio } from '../exhibition/store';
import type { GameEntry } from '../game/types';
import { desk } from '../venue/controller';
import { licence, licenceKnown } from '../venue/licence';

/** null: nothing is closed from there. Pure. */
export function openGames<T extends Pick<GameEntry, 'id'>>(
  games: readonly T[],
  rules: {
    /** What the studio's desk chose; empty: all. */
    readonly studio: readonly string[] | null;
    readonly licence: 'all' | readonly string[] | null;
    readonly account: ((id: string) => boolean) | null;
  },
): readonly T[] {
  const { studio, licence: paid, account } = rules;
  return games.filter(
    ({ id }) =>
      (!studio?.length || studio.includes(id)) &&
      (!paid || paid === 'all' || paid.includes(id)) &&
      (!account || account(id)),
  );
}

const CAN_BE_OPENED: readonly string[] = ['allowed', 'sign_in_required', 'update_required'];

export function useOffered(games: readonly GameEntry[]): ComputedRef<readonly GameEntry[]> {
  const account = shallowRef<Account | null>(null);
  watch(
    accountsShown,
    async (shown) => {
      account.value = null;
      // Only where there are accounts is anything of them loaded.
      if (shown)
        account.value = (await (await import('../account/main')).openAccount())?.account ?? null;
    },
    { immediate: true },
  );
  return computed(() => {
    const a = account.value;
    void a?.state.decided; // it goes up whenever a game may have opened or closed
    const studio = inStudio();
    return openGames(games, {
      studio: studio ? desk().settings.games : null,
      licence: studio && licenceKnown() ? licence().games : null,
      account: a && accountsShown.value ? (id) => CAN_BE_OPENED.includes(a.mayPlay(id).code) : null,
    });
  });
}
