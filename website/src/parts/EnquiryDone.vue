<script setup lang="ts">
/** The enquiry is kept: its reference, and what can be done next. */
import { computed, onMounted, ref, watch } from 'vue';
import { reference, sentAs } from '../lib/useEnquiry';
import { whatsappLink } from '../lib/whatsapp';
import { useSite } from '../site';

defineEmits<{ again: []; more: [] }>();
const { ui } = useSite();
const f = computed(() => ui.value.form);
const box = ref<HTMLElement | null>(null);
onMounted(() => {
  box.value?.focus({ preventScroll: false });
  watch(reference, () => box.value?.focus());
});
const chat = computed(() => whatsappLink(`${f.value.whatsappText} ${reference.value}.`));
</script>

<template>
  <div ref="box" class="done stack" tabindex="-1" data-testid="enquiry-done">
    <h3>{{ sentAs === 'added' ? f.added : f.done }}</h3>
    <p>
      {{ f.reference }}<b data-testid="reference">{{ reference }}</b>
    </p>
    <p class="quiet">{{ sentAs === 'quick' ? f.nextQuick : f.next }}</p>
    <div class="row">
      <button
        v-if="sentAs === 'quick'"
        class="btn"
        type="button"
        data-testid="add-details"
        @click="$emit('more')"
      >
        {{ f.addDetails }}
      </button>
      <a
        v-if="chat"
        :class="sentAs === 'quick' ? 'btn line' : 'btn'"
        :href="chat"
        data-place="after-enquiry"
        target="_blank"
        rel="noopener"
        >{{ f.whatsapp }}</a
      >
      <button class="link" type="button" @click="$emit('again')">{{ f.again }}</button>
    </div>
  </div>
</template>

<style scoped>
.done {
  outline: 0;
}
.done b {
  display: block;
  margin-top: 4px;
  font: 600 clamp(28px, 3vw, 42px) / 1.2 var(--head);
  user-select: all;
}
</style>
