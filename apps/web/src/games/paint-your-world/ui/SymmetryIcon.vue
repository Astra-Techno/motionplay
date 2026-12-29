<script setup lang="ts">
import { copiesOf } from '../core/symmetry';
import type { SymmetryKind } from '../core/types';
import { symmetryStroke } from './names';
defineProps<{ kind: SymmetryKind }>();
</script>
<template>
  <svg class="symmetry" viewBox="-34 -34 68 68" aria-hidden="true">
    <path
      v-for="(c, i) in copiesOf(kind)"
      :key="i"
      :d="symmetryStroke[kind]"
      :transform="`matrix(${c.a} ${c.b} ${c.c} ${c.d} 0 0)`"
    />
  </svg>
</template>
<style scoped>
.symmetry {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
