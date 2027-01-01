<script setup lang="ts">
/**
 * The logo from the settings, or ours: with the name drawn in (media/logo.svg), or only the ribbon
 * (media/logo-mark.svg) when the settings give another name, which then stands beside it as text.
 */
import { hasDrawnName, settings } from '../settings';
import logo from '../../media/logo.svg';
import mark from '../../media/logo-mark.svg';
</script>

<template>
  <img v-if="settings.brand.logo" :src="settings.brand.logo" alt="" height="30" />
  <img
    v-else-if="hasDrawnName()"
    class="named"
    :src="logo"
    :alt="settings.brand.name"
    width="152"
    height="27"
  />
  <img v-else :src="mark" alt="" width="39" height="30" />
</template>

<style scoped>
img {
  flex: none;
  width: auto;
  height: 30px;
}
img.named {
  height: 27px;
}
</style>
