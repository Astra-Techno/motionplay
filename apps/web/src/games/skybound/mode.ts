import { computed, ref, watch } from 'vue';

export const modes = [
  { id: 'practice', name: 'Practice', detail: 'Coins only' },
  { id: 'easy', name: 'Easy', detail: 'Slow pace' },
  { id: 'full', name: 'Full', detail: 'Endless' },
  { id: 'party', name: 'Party', detail: '60 s rounds' },
] as const;

export const mode = ref<(typeof modes)[number]['id']>('full');
export const practice = computed(() => mode.value === 'practice');
export const easy = computed(() => mode.value === 'easy');
export const party = computed(() => mode.value === 'party');

/** Party mode stays on when the game is opened again, so the party screen comes back after a restart. */
const partyKey = 'skybound.party.on';
export function partyRemembered(): boolean {
  try {
    return localStorage.getItem(partyKey) === '1';
  } catch {
    return false;
  }
}
watch(party, (on) => {
  try {
    localStorage.setItem(partyKey, on ? '1' : '0');
  } catch {
    /* Without storage the party screen is chosen again after a restart. */
  }
});
