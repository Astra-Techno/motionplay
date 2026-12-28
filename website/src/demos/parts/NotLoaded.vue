<script setup lang="ts">
/** In place of a demonstration whose files did not arrive. */
import { useSite } from '../site';

const { t } = useSite();
const again = () => location.reload();
</script>

<template>
  <div class="gone on-deep" role="alert" data-testid="not-loaded">
    <p>{{ t.shared.notLoaded }}</p>
    <button class="btn" type="button" @click="again">{{ t.shared.reload }}</button>
  </div>
</template>

<style scoped>
.gone {
  position: fixed;
  inset: auto 0 0;
  z-index: 70;
  display: flex;
  flex-wrap: wrap;
  gap: 16px 32px;
  align-items: center;
  justify-content: center;
  padding: 24px var(--side, 20px);
  background: var(--deep);
  color: #fff;
}
</style>
