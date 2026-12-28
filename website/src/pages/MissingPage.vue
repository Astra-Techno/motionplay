<script setup lang="ts">
import { RouterLink } from 'vue-router';
import PageHero from '../parts/PageHero.vue';
import { useSite } from '../site';
const { ui, to } = useSite();
</script>

<template>
  <PageHero :title="ui.missing.title" :lead="ui.missing.text">
    <RouterLink class="btn" :to="to('/')">{{ ui.missing.back }}</RouterLink>
  </PageHero>
</template>
