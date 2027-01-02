<script setup lang="ts">
/** Another phone scanned the code while one is the camera, or was a moment ago: who may stay? */
import { LINK_WORDS } from '../input/cameraTrouble';
import { inWords } from '../i18n';
import { sw } from './setupWords';
defineEmits<{ allow: []; refuse: [] }>();
</script>

<template>
  <section class="join-ask" data-hands="off" data-testid="join-ask" role="status">
    <p>{{ inWords(LINK_WORDS.anotherPhone) }}</p>
    <div class="join-buttons">
      <!-- "No" comes first, so that a hasty OK on a remote changes nothing. -->
      <button class="small-button" type="button" data-testid="join-refuse" @click="$emit('refuse')">
        {{ sw('No, keep ours') }}
      </button>
      <button class="small-button" type="button" data-testid="join-allow" @click="$emit('allow')">
        {{ sw('Allow') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.join-ask {
  position: fixed;
  z-index: 30;
  right: max(1rem, env(safe-area-inset-right));
  bottom: max(1rem, env(safe-area-inset-bottom));
  max-width: min(26rem, 90vw);
  padding: 1rem 1.25rem;
  color: #fff;
  text-align: center;
  background: rgb(12 10 40 / 0.92);
  border: 2px solid rgb(255 255 255 / 0.35);
  border-radius: 1.25rem;
}
.join-ask p {
  margin: 0 0 0.5rem;
  font-size: max(1.15rem, 3vmin);
  font-weight: 700;
}
.join-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  justify-content: center;
}
</style>
