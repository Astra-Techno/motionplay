<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { vFitScreen } from '../composables/fitScreen';
import MenuBackdrop from './MenuBackdrop.vue';
import { t } from '../i18n';
import { sw } from './setupWords';

/** One way out, and a remote's OK takes it. */
const home = ref<{ $el: HTMLElement } | null>(null);
onMounted(() => home.value?.$el.focus());
</script>

<template>
  <main v-fit-screen class="page menu-page" data-testid="not-found">
    <MenuBackdrop />
    <h1 class="title small">{{ sw('Oops, nothing here') }}</h1>
    <RouterLink ref="home" class="big-button" to="/" data-testid="home-link">{{
      t('menu.home')
    }}</RouterLink>
  </main>
</template>
