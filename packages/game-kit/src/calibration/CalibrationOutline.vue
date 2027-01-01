<script setup lang="ts">
/**
 * A figure whose parts fill as the camera finds them. Sizes itself to the box it is in, so that it can
 * lie over a game's own camera preview.
 */
import type { CalibrationReport } from '@mp/motion-core';
defineProps<{ report: CalibrationReport }>();
</script>

<template>
  <svg
    class="cal-outline"
    :class="{ done: report.ready, seated: report.seated }"
    viewBox="0 0 120 200"
    aria-hidden="true"
    data-testid="calibration-outline"
  >
    <!-- The player's right is on the right, as in a mirror. Each part: its outline, and its filling. -->
    <template v-for="[part, shape] in report.seated ? SEATED : STANDING" :key="part">
      <path class="edge" :d="shape" />
      <path class="fill" :class="part" :d="shape" :style="{ opacity: report.parts[part] }" />
    </template>
    <!-- The short measurement, as a ring at the feet: nobody has to watch it. -->
    <path class="ring" d="M20 190h80" />
    <path
      class="ring on"
      d="M20 190h80"
      pathLength="1"
      :style="{ strokeDashoffset: 1 - report.progress }"
    />
  </svg>
</template>

<script lang="ts">
import type { BodyPart } from '@mp/motion-core';
type Shapes = readonly (readonly [BodyPart, string])[];
const upper: Shapes = [
  ['head', 'M60 8a14 14 0 1 0 .01 0z'],
  ['torso', 'M42 42h36l-5 54H47z'],
  ['leftArm', 'M38 44l-16 30 -4 30'],
  ['rightArm', 'M82 44l16 30 4 30'],
];
const STANDING: Shapes = [
  ...upper,
  ['leftLeg', 'M50 102l-3 38 -3 38'],
  ['rightLeg', 'M70 102l3 38 3 38'],
];
const SEATED: Shapes = [
  ...upper,
  ['leftLeg', 'M50 102l-16 18 0 44'],
  ['rightLeg', 'M70 102l16 18 0 44'],
];
</script>

<style scoped>
.cal-outline {
  display: block;
  width: 100%;
  height: 100%;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.edge {
  stroke: rgba(6, 16, 31, 0.75);
  stroke-width: 15;
}
.edge + .fill {
  stroke: #ffd23c;
  stroke-width: 9;
  transition: opacity 0.2s linear;
}
.fill.head,
.fill.torso {
  fill: #ffd23c;
}
.done .fill {
  stroke: #4ee08a;
}
.done .fill.head,
.done .fill.torso {
  fill: #4ee08a;
}
.ring {
  stroke: rgba(6, 16, 31, 0.75);
  stroke-width: 9;
}
.ring.on {
  stroke: #fff;
  stroke-width: 5;
  stroke-dasharray: 1;
  transition: stroke-dashoffset 0.12s linear;
}
@media (prefers-reduced-motion: reduce) {
  .fill,
  .ring.on {
    transition: none;
  }
}
</style>
