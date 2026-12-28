<script setup lang="ts">
/** What a visitor should know before the camera is started; it stands beside the button. */
import { RouterLink } from 'vue-router';
import { useSite } from '../site';
defineProps<{ mb: number }>();
const { t, ui, to } = useSite();
</script>

<template>
  <div>
    <h3>{{ t.camera.before }}</h3>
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
h3 {
  margin-bottom: 14px;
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
