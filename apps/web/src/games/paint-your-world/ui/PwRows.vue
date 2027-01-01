<script setup lang="ts" generic="T">
/** Things of a grid in the rows a TV remote walks through; the grid itself lays them out. */
import { computed } from 'vue';
const props = defineProps<{ items: readonly T[]; columns: number }>();
defineSlots<{ default(p: { item: T }): unknown }>();
const rows = computed(() =>
  Array.from({ length: Math.ceil(props.items.length / props.columns) }, (_, i) =>
    props.items.slice(i * props.columns, (i + 1) * props.columns),
  ),
);
</script>
<template>
  <div v-for="(row, i) in rows" :key="i" class="row" data-row>
    <template v-for="(item, k) in row" :key="k"><slot :item="item"></slot></template>
  </div>
</template>
<style scoped>
.row {
  display: contents;
}
</style>
