import { computed, ref } from 'vue';

export const modes = [
  { id: 'practice', name: 'Practice', detail: 'Coins only' },
  { id: 'easy', name: 'Easy', detail: 'Slow pace' },
  { id: 'full', name: 'Full', detail: 'Endless' },
] as const;

export const mode = ref<(typeof modes)[number]['id']>('full');
export const practice = computed(() => mode.value === 'practice');
export const easy = computed(() => mode.value === 'easy');
