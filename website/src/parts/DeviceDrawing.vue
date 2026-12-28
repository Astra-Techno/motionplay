<script setup lang="ts">
/** A device in outline, standing on the floor line of a drawing. The words stand beneath it. */
defineProps<{ what: 'phone' | 'webcam' | 'tv' | 'computer' | 'points' | 'cable' | 'lower' }>();
</script>

<template>
  <svg v-if="what === 'phone'" viewBox="0 0 90 170" aria-hidden="true">
    <path class="thin" d="M45 76v66M45 118 22 168M45 118l23 50M45 118v50" />
    <rect x="5" y="28" width="80" height="46" rx="7" />
    <circle class="eye" cx="17" cy="51" r="4.5" />
  </svg>
  <svg v-else-if="what === 'webcam'" viewBox="0 0 90 170" aria-hidden="true">
    <path class="thin" d="M45 74v68M45 118 22 168M45 118l23 50M45 118v50" />
    <rect x="14" y="36" width="62" height="38" rx="19" />
    <path class="cable" d="M76 55h14" />
    <circle class="eye" cx="45" cy="55" r="8" />
  </svg>
  <svg v-else-if="what === 'tv'" viewBox="0 0 250 170" aria-hidden="true">
    <path class="thin" d="M125 142v26M84 168h82" />
    <rect x="4" y="4" width="242" height="138" rx="4" />
    <slot />
  </svg>
  <svg v-else-if="what === 'computer'" viewBox="0 0 150 170" aria-hidden="true">
    <path class="thin" d="M8 122h134M22 122v46M128 122v46" />
    <rect x="34" y="60" width="82" height="52" rx="4" />
    <path d="M24 120h102" />
    <path class="cable" d="M0 55h18v31h16M116 86h34" />
  </svg>
  <svg
    v-else-if="what === 'points'"
    viewBox="0 0 100 170"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path class="dots" d="M6 51H92" />
  </svg>
  <svg v-else viewBox="0 0 24 170" aria-hidden="true">
    <path class="cable" :d="what === 'cable' ? 'M0 55H24' : 'M0 86H24'" />
  </svg>
</template>

<style scoped>
svg {
  width: 100%;
  height: auto;
}
:is(path, rect) {
  fill: none;
  stroke: currentcolor;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.thin {
  opacity: 0.45;
}
.eye {
  fill: var(--blue);
}
.dots {
  stroke: var(--blue);
  stroke-width: 8;
  stroke-dasharray: 0.1 16;
}
.cable {
  stroke: var(--blue);
}
</style>
