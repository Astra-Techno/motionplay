<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <main class="page" data-testid="not-found">
    <h1 class="title small">Oops, nothing here</h1>
    <RouterLink class="big-button" to="/" data-testid="home-link">Back to Home</RouterLink>
  </main>
</template>
