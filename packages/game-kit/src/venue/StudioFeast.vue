<script setup lang="ts">
/**
 * A small feast behind the words: paper that sinks slowly, never a flash. With calm effects, and
 * where the device asks for less motion, it hangs still.
 */
const props = defineProps<{ calm?: boolean; quiet?: boolean }>();
const COLOURS = ['#ffd23f', '#19d9ff', '#ff8fb8', '#7be0a5', '#f4f6ff'];
/** Spread by the golden ratio: even, without looking like a grid. */
const bits = Array.from({ length: props.quiet ? 14 : 34 }, (_, i) => {
  const x = (i * 61.8034) % 100;
  return {
    left: `${x}%`,
    top: `${(i * 38.2) % 92}%`,
    background: COLOURS[i % COLOURS.length],
    '--turn': `${(i * 47) % 180}deg`,
    '--slow': `${11 + ((i * 3) % 8)}s`,
    '--late': `${-((i * 1.7) % 14)}s`,
  };
});
</script>

<template>
  <div
    data-fit-ignore
    class="feast"
    :class="{ still: calm }"
    aria-hidden="true"
    data-testid="celebration"
  >
    <i v-for="(style, i) in bits" :key="i" :style="style"></i>
  </div>
</template>

<style scoped>
.feast {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}
.feast i {
  position: absolute;
  width: 1.1vw;
  height: 1.8vw;
  border-radius: 0.25vw;
  opacity: 0.5;
  transform: rotate(var(--turn));
  animation: sink var(--slow) linear var(--late) infinite;
}
.still i {
  animation: none;
  opacity: 0.35;
}
@keyframes sink {
  from {
    transform: translateY(-110vh) rotate(var(--turn));
  }
  to {
    transform: translateY(110vh) rotate(calc(var(--turn) + 120deg));
  }
}
@media (prefers-reduced-motion: reduce) {
  .feast i {
    animation: none;
    opacity: 0.35;
  }
}
</style>
