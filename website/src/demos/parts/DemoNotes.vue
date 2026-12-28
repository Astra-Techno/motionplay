<script setup lang="ts">
/** Beneath every tool: what it shows a business, and what stays on the visitor's device. */
import { RouterLink } from 'vue-router';
import { useSite } from '../site';
import type { Around } from '../words/en';
defineProps<{ around: Pick<Around, 'shows' | 'stays'>; camera?: boolean }>();
const { ui, to } = useSite();
</script>

<template>
  <section class="sec on-white">
    <div class="wrap">
      <div class="cols">
        <h2 v-reveal class="c5">{{ around.shows.title }}</h2>
        <dl class="end6 rules">
          <div v-for="s in around.shows.list" :key="s.name">
            <dt>{{ s.name }}</dt>
            <dd class="quiet">{{ s.text }}</dd>
          </div>
        </dl>
      </div>
      <div class="cols stays">
        <h3 class="c5">{{ around.stays.title }}</h3>
        <div class="end6 stack">
          <p v-for="s in around.stays.text" :key="s">{{ s }}</p>
          <RouterLink v-if="camera" class="link" :to="to('/camera-privacy/')">{{
            ui.foot.camera
          }}</RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
dt {
  margin-bottom: 6px;
  font: 600 20px/1.3 var(--head);
}
.stays {
  margin-top: clamp(48px, 6vw, 96px);
}
</style>
