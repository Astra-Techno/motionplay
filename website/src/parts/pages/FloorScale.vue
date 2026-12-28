<script setup lang="ts">
/** The floor of one configuration as a line, all of them to the same scale, with a person on it. */
import { plans, type ConfigId } from '../../content/hardware';

/** `fit`: only the floor itself, for a row whose columns are as wide as the floors. */
defineProps<{ id: ConfigId; label: string; fit?: boolean }>();
/** Pixels of the drawing for one metre; the largest floor is 8 by 8. */
const m = 40;
const most = 8;
</script>

<template>
  <svg
    :viewBox="
      fit
        ? `0 ${(most - plans[id].deep) * m - 4} ${plans[id].wide * m} ${plans[id].deep * m + 8}`
        : `0 0 ${most * m} ${most * m + 4}`
    "
    role="img"
    :aria-label="label"
  >
    <rect
      :x="2"
      :y="(most - plans[id].deep) * m + 2"
      :width="plans[id].wide * m - 4"
      :height="plans[id].deep * m - 4"
    />
    <path
      :d="`M${(plans[id].wide / 2 - plans[id].screen / 2) * m} ${(most - plans[id].deep) * m + 2}h${plans[id].screen * m}`"
    />
    <circle
      :cx="(plans[id].wide / 2) * m"
      :cy="(most - plans[id].deep + plans[id].player) * m"
      r="9"
    />
  </svg>
</template>

<style scoped>
svg {
  width: 100%;
  height: auto;
}
rect {
  fill: rgb(56 189 248 / 7%);
  stroke: currentcolor;
  stroke-opacity: 0.45;
  stroke-width: 2;
}
path {
  stroke: var(--blue);
  stroke-width: 9;
}
circle {
  fill: currentcolor;
}
</style>
