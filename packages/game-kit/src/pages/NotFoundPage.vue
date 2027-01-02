<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { vFitScreen } from '../composables/fitScreen';
import { sw } from './setupWords';
</script>

<template>
  <main v-fit-screen class="page" data-testid="not-found">
    <h1 class="title small">{{ sw('Oops, nothing here') }}</h1>
    <RouterLink class="big-button" to="/" data-testid="home-link">{{
      sw('Back to Home')
    }}</RouterLink>
  </main>
</template>
