<script setup lang="ts">
/** All targets of the week at once, as somebody who stands in the middle would reach for them. */
import { computed } from 'vue';
import { starsOf } from '../../lib/week';
import { useSite } from '../site';
const props = defineProps<{ week: number }>();
const { t } = useSite();
const stars = computed(() => starsOf(props.week));
</script>

<template>
  <figure>
    <svg viewBox="-1.12 -1.06 2.24 1.34" role="img" :aria-label="t.week.map(stars.length)">
      <path
        v-for="r in [0.4, 0.7, 1]"
        :key="r"
        class="arc"
        :d="`M${-r} 0A${r} ${r} 0 0 1 ${r} 0`"
      />
      <path class="arc" d="M-1.12 0H1.12" />
      <g v-for="s in stars" :key="s.id" :transform="`translate(${s.x} ${-s.y})`">
        <path
          v-if="s.kind === 'chilli'"
          class="cross"
          d="M-.024-.024l.048.048M.024-.024l-.048.048"
        />
        <circle
          v-else
          :r="s.kind === 'gold' ? 0.052 : 0.032"
          :class="s.kind === 'gold' ? 'gold' : s.hand"
        />
      </g>
    </svg>
    <figcaption class="small">{{ t.week.map(stars.length) }}</figcaption>
  </figure>
</template>

<style scoped>
figure {
  display: grid;
  gap: 16px;
}
svg {
  width: 100%;
  overflow: visible;
}
.arc,
.cross {
  fill: none;
  stroke: rgb(148 163 184 / 34%);
  stroke-width: 0.004;
}
circle {
  fill: #fff;
}
.gold,
.left {
  fill: var(--sky);
}
.right {
  fill: var(--ink);
  stroke: #fff;
  stroke-width: 0.01;
}
.cross {
  stroke: #fff;
  stroke-width: 0.014;
}
</style>
