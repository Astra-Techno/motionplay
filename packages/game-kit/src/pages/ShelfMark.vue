<script setup lang="ts">
/** A small drawing for each shelf, for whoever does not read yet. Its name stands beside it. */
import type { AnyShelf } from '../game/shelves';

defineProps<{ id: AnyShelf }>();
const LINES: Readonly<Record<AnyShelf, string>> = {
  quick: 'M13 3L5 14h6l-1 7 9-12h-7z',
  recent: 'M12 4a8 8 0 1 1-7.4 5M4 4v5h5M12 8v4.5l3 2',
  challenges: 'M6 21V4h11l-2.5 4L17 12H6',
  sports: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M4.5 9.5c5 .5 9 4 10 10M12 4c-.5 5 2.5 9 8 9.5',
  adventure: 'M3 19l6.5-11 4 6.5L16 11l5 8zM16 5.5h.01',
  learning:
    'M12 7c-2-1.6-5-2-8-1.5V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5.5C17 5 14 5.4 12 7zM12 7v12.5',
  dance:
    'M9 18a2.5 2.5 0 1 1-2.5-2.5A2.5 2.5 0 0 1 9 18V5.5l10-2V16a2.5 2.5 0 1 1-2.5-2.5A2.5 2.5 0 0 1 19 16',
  creativity: 'M4 20c0-3 1.5-5 4-5 1.8 0 3 1.2 3 3 0 2-2 2-7 2zM10 14.5L19 4.5l1.5 1.5-9 10',
  relaxation:
    'M12 20c-5 0-8-3-8.5-8 3 0 5.5 1 7 3-.8-3.5-.2-7 1.5-10 1.7 3 2.3 6.5 1.5 10 1.5-2 4-3 7-3-.5 5-3.5 8-8.5 8z',
  family:
    'M8 10.5A3 3 0 1 0 8 4.5a3 3 0 0 0 0 6zM3 20c0-4 2-6.5 5-6.5s5 2.5 5 6.5M16.5 12.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM15 15.3c3.3-1 6 1 6 4.7',
};
</script>

<template>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="LINES[id]" /></svg>
</template>

<style scoped>
svg {
  flex: none;
  width: 1.5em;
  height: 1.5em;
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
