<script setup lang="ts">
/** How hard, what makes it easier, and the playing hand: the same rows for the menu and a player. */
import { computed } from 'vue';
import OptionRow from '../pages/OptionRow.vue';
import { PLAY_LEVELS, type PlayStyle } from '../player/style';
import { EASIER, type Easier } from './core';
import TickRow from './TickRow.vue';
import { easierName, levelName, levelNote, w } from './words';

const props = defineProps<{ wishes: Readonly<PlayStyle> }>();
const emit = defineEmits<{ change: [patch: Partial<PlayStyle>] }>();

const level = computed({
  get: () => props.wishes.level ?? '',
  set: (v) => emit('change', { level: v === '' ? null : v }),
});
const levels = computed(() => [
  { value: '' as const, label: levelName(null), testid: 'level-none' },
  ...PLAY_LEVELS.map((v) => ({ value: v, label: levelName(v), testid: `level-${v}` })),
]);
const hand = computed({
  get: () => props.wishes.hand,
  set: (v) => emit('change', { hand: v }),
});
const ticks = computed(() => EASIER.map((value) => ({ value, label: easierName(value) })));
const on = computed(() => EASIER.filter((e) => props.wishes[e]));
const tick = (e: Easier): void => emit('change', { [e]: !props.wishes[e] });
</script>

<template>
  <OptionRow
    v-model="level"
    :label="w('howHard')"
    :note="levelNote(wishes.level)"
    testid="level"
    :options="levels"
  />
  <TickRow :label="w('easier')" :options="ticks" :on="on" testid="easier" @tick="tick" />
  <OptionRow
    v-model="hand"
    :label="w('hand')"
    testid="hand"
    :options="[
      { value: 'auto' as const, label: w('either') },
      { value: 'left' as const, label: w('left') },
      { value: 'right' as const, label: w('right') },
    ]"
  />
</template>
