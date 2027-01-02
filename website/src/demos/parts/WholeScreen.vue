<script setup lang="ts">
/**
 * A running demonstration over the whole screen. The browser's own dialog keeps the page behind it
 * out of reach and gives the focus back to the button that opened it.
 */
import { onBeforeUnmount, onMounted, onUpdated, ref } from 'vue';
import { useSite } from '../site';

defineProps<{ label: string }>();
/** `byKey`: Escape, or the back gesture of a phone. */
const emit = defineEmits<{ leave: [byKey: boolean] }>();
const { t } = useSite();
const box = ref<HTMLDialogElement | null>(null);
let open = false;
onMounted(() => {
  box.value!.showModal();
  open = true;
  box.value!.focus();
  document.documentElement.style.overflow = 'hidden';
});
// A pressed button that is gone afterwards must not take the focus with it.
onUpdated(() => {
  if (open && !box.value?.contains(document.activeElement)) box.value?.focus();
});
onBeforeUnmount(() => {
  open = false;
  document.documentElement.style.overflow = '';
  box.value?.close();
});
/** The browser may close it without asking, for example on a second Escape. */
const closed = () => open && emit('leave', false);
</script>

<template>
  <dialog
    ref="box"
    class="over"
    :aria-label="label"
    tabindex="-1"
    @cancel.prevent="emit('leave', true)"
    @close="closed"
  >
    <slot />
    <button class="shut" type="button" data-testid="leave" @click="emit('leave', false)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      {{ t.close }}
    </button>
  </dialog>
</template>

<style scoped>
.over {
  outline: 0;
  user-select: none;
  -webkit-user-select: none;
}
.over::backdrop {
  background: var(--ink);
}
.shut {
  position: absolute;
  top: max(14px, env(safe-area-inset-top));
  right: max(14px, env(safe-area-inset-right));
  z-index: 9;
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 48px;
  padding: 10px 18px 10px 14px;
  border: 1px solid rgb(255 255 255 / 34%);
  border-radius: var(--round);
  background: rgb(23 32 51 / 82%);
  color: #fff;
  font: 600 16px/1.2 var(--body);
  cursor: pointer;
}
.shut:hover {
  border-color: #fff;
}
svg {
  width: 20px;
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.2;
}
</style>
