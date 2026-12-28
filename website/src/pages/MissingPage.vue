<script setup lang="ts">
import { RouterLink } from 'vue-router';
import DrawnPlayer from '../parts/DrawnPlayer.vue';
import { useSite } from '../site';
const { t, to } = useSite();
</script>

<template>
  <div class="wrap page-top missing">
    <div class="who"><DrawnPlayer act="run" /></div>
    <div class="stack">
      <h1>{{ t.missing.title }}</h1>
      <RouterLink class="button" :to="to('/')">{{ t.missing.back }}</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.missing {
  display: flex;
  flex-wrap: wrap;
  gap: 32px 64px;
  align-items: center;
  min-height: 82svh;
}
.who {
  flex: 0 1 260px;
}
.missing .stack {
  flex: 1 1 320px;
}
</style>
