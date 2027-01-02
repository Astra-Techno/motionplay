/**
 * The account's players, in the words of this folder. Loaded only where somebody may sign in. It
 * only reads: what is changed here about a player stays on this device.
 */
import { watch } from 'vue';
import { openAccount } from '../account/main';
import type { Player } from '../account/players';
import { forgetGoals } from '../progress/store';
import { accountAge, accountStyle } from './core';
import type { ForeignPlayer, Profiles } from './store';

export const fromAccount = (p: Player): ForeignPlayer => ({
  id: p.id,
  name: p.name,
  avatar: p.avatar,
  age: accountAge(p.ageGroup),
  style: accountStyle(p),
});

let following = false;
export async function followAccount(to: Profiles): Promise<void> {
  const here = await openAccount();
  if (!here || following) return;
  following = true;
  const { account } = here;
  const { state } = account;
  let known: readonly string[] = [];
  watch(
    () => [state.signedIn, state.playerId, JSON.stringify(state.players)] as const,
    () => {
      const now = state.players.map((p) => p.id);
      // A player taken out of the family, or the whole account deleted: their goals go as well. After
      // a plain sign-out they wait, under a number without a name, for the next sign-in.
      if (state.signedIn || state.signedOutWhy === 'deleted')
        for (const id of known) if (!now.includes(id)) forgetGoals(id);
      if (state.signedIn) known = now;
      to.use(
        state.signedIn
          ? {
              players: state.players.map(fromAccount),
              playerId: state.playerId,
              choose: (id) => account.choosePlayer(id),
            }
          : null,
      );
    },
    { immediate: true, flush: 'sync' },
  );
}
