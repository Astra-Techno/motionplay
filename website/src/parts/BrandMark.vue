<script setup lang="ts">
/** The logo from the settings, or the drawn mark: a leaping player (media/logo-mark.svg). */
import { settings } from '../settings';
</script>

<template>
  <img v-if="settings.brand.logo" :src="settings.brand.logo" alt="" height="30" />
  <svg v-else viewBox="6 8 54 48" aria-hidden="true">
    <path d="M12 50C24 50 30 41 34 31S43 14 54 14" />
    <path class="lead" d="M34 31C38 40 44 46 54 48" />
    <circle cx="22" cy="20" r="6.5" />
  </svg>
</template>

<style scoped>
svg {
  flex: none;
  width: 30px;
  height: 30px;
}
img {
  width: auto;
  height: 30px;
}
path {
  fill: none;
  stroke: currentcolor;
  stroke-width: 7;
  stroke-linecap: round;
}
.lead {
  stroke: var(--sky);
}
circle {
  fill: var(--sky);
}
</style>
