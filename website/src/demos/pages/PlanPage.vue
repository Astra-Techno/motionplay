<script setup lang="ts">
import PlannerForm from '../parts/PlannerForm.vue';
import { useSite } from '../site';
const { t } = useSite();
</script>

<template>
  <section class="on-lime">
    <div class="wrap page-top stack">
      <h1>{{ t.plan.title }}</h1>
      <p class="lead">{{ t.plan.lead }}</p>
    </div>
    <div class="wrap end"><PlannerForm /></div>
  </section>
</template>

<style scoped>
.end {
  padding-bottom: clamp(56px, 8vw, 110px);
}
</style>
