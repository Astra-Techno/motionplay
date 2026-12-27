<script setup lang="ts">
/** The small pictures beside a question, drawn by us. */
import type { Colour, Shape, Thing } from './content';
import { piecesOf } from './drawings';
import { blob, corners, paints, shapeColours } from './paint';

defineProps<{ thing?: Thing; shape?: Shape; colour?: Colour }>();
const path = (shape: Shape) =>
  corners(shape, 36)
    .map(([x, y], i) => `${i ? 'L' : 'M'}${(x + 50).toFixed(1)} ${(y + 50).toFixed(1)}`)
    .join('') + 'Z';
</script>

<template>
  <svg class="thing" viewBox="0 0 100 100" aria-hidden="true">
    <g v-if="shape" stroke="#fffdf2" stroke-width="5" stroke-linejoin="round">
      <circle v-if="shape === 'circle'" cx="50" cy="50" r="36" :fill="shapeColours[shape]" />
      <path v-else :d="path(shape)" :fill="shapeColours[shape]" />
    </g>
    <path v-else-if="colour" :d="blob" :fill="paints[colour]" stroke="#3b241533" stroke-width="3" />
    <g v-else-if="thing" stroke-linecap="round" stroke-linejoin="round">
      <template v-for="(p, i) in piecesOf(thing)" :key="i">
        <path
          v-if="typeof p.at === 'string'"
          :d="p.at"
          :fill="p.fill ?? 'none'"
          :stroke="p.line"
          :stroke-width="p.wide"
        />
        <ellipse v-else :cx="p.at[0]" :cy="p.at[1]" :rx="p.at[2]" :ry="p.at[3]" :fill="p.fill" />
      </template>
    </g>
  </svg>
</template>
