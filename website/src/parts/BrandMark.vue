<script setup lang="ts">
/** The logo from the settings, or the drawn mark: a figure in motion, three points joined. */
import { settings } from '../settings';
</script>

<template>
  <img v-if="settings.brand.logo" :src="settings.brand.logo" alt="" height="30" />
  <svg v-else viewBox="0 0 32 32" aria-hidden="true">
    <path d="M5 26 12 9l6 11 9-14" />
    <circle cx="5" cy="26" r="3" />
    <circle cx="12" cy="9" r="3" />
    <circle cx="18" cy="20" r="3" />
    <circle class="lead" cx="27" cy="6" r="3.6" />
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
  stroke-width: 2.2;
}
circle {
  fill: currentcolor;
}
.lead {
  fill: var(--sky);
}
</style>
