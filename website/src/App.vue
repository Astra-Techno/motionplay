<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import SiteFooter from './parts/SiteFooter.vue';
import SiteHeader from './parts/SiteHeader.vue';
import { plain } from './router';
import { useSite } from './site';

const { ui } = useSite();
const route = useRoute();
const main = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  async () => {
    await nextTick();
    // Whoever listens to the page hears where they are now.
    main.value?.focus({ preventScroll: true });
  },
);
</script>

<template>
  <a class="skip btn" href="#main" @click.prevent="main?.focus()">{{ ui.skip }}</a>
  <SiteHeader />
  <main id="main" ref="main" tabindex="-1">
    <RouterView v-slot="{ Component }">
      <component :is="Component" :key="plain(route.path)" />
    </RouterView>
  </main>
  <SiteFooter />
</template>

<style scoped>
.skip {
  position: fixed;
  top: -80px;
  left: 12px;
  z-index: 100;
  width: auto;
}
.skip:focus {
  top: 10px;
}
main {
  outline: 0;
}
</style>
