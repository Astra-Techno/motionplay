<script setup lang="ts">
/** One industry: its own view, which the router brought along (content/solution.ts). */
import type { Component } from 'vue';
import { useRoute } from 'vue-router';

// The page is made anew for each address, so the view stays what it is.
const view = useRoute().meta.text as Component;
</script>

<template>
  <component :is="view" />
</template>
