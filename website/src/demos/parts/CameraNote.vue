<script setup lang="ts">
/** What a visitor should know before the camera is started; it stands beside the button. */
import { RouterLink } from 'vue-router';
import { useSite } from '../site';
defineProps<{ mb: number }>();
const { t, ui, to } = useSite();
</script>

<template>
  <div>
    <h2>{{ t.camera.before }}</h2>
    <ul class="rules">
      <li>{{ t.camera.picture }}</li>
      <li>{{ t.camera.place }}</li>
      <li>{{ t.camera.size(mb) }}</li>
    </ul>
    <RouterLink class="link" :to="to('/camera-privacy/')">{{ ui.foot.camera }}</RouterLink>
  </div>
</template>

<style scoped>
div {
  width: 100%;
}
h2 {
  margin-bottom: 14px;
  font-size: clamp(20px, 1.6vw, 24px);
  line-height: 1.25;
}
.link {
  display: inline-block;
  margin-top: 14px;
}
li {
  padding-block: 12px;
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}
</style>
