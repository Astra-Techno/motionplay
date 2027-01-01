<script setup lang="ts">
/** A question over the desk. The remote stays inside it; Back or Escape closes it. */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { w } from './words';

defineProps<{ title: string; testid?: string }>();
const emit = defineEmits<{ close: [] }>();
const box = ref<HTMLElement | null>(null);
const before = document.activeElement;
function onKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  emit('close');
}
onMounted(() => {
  const first = box.value?.querySelector<HTMLElement>('[data-first]');
  (first ?? box.value?.querySelector<HTMLElement>('button, input'))?.focus({ preventScroll: true });
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  // The remote goes on where it was.
  if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
});
</script>

<template>
  <div class="ask-shade" data-remote-only @click.self="emit('close')">
    <section
      ref="box"
      class="ask"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      :data-testid="testid"
    >
      <header>
        <h2>{{ title }}</h2>
        <div data-row>
          <button type="button" data-testid="ask-close" @click="emit('close')">
            {{ w('Close') }}
          </button>
        </div>
      </header>
      <slot />
    </section>
  </div>
</template>
