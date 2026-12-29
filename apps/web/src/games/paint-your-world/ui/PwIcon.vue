<script setup lang="ts">
import { icons, type IconName } from './icons';
defineProps<{ name: IconName }>();
</script>
<template>
  <svg class="pw-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="icons[name]" /></svg>
</template>
