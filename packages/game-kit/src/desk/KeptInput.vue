<script setup lang="ts">
/**
 * A line of a setting. It is kept when somebody has finished writing (Enter, or going on to the
 * next one), and nothing that changes meanwhile elsewhere takes away what they are writing. `keep`
 * answers false when it is no good; then the last good value comes back.
 */
import { ref, watch } from 'vue';

defineOptions({ inheritAttrs: false });
const props = defineProps<{
  value: string | number;
  keep: (text: string) => boolean | void;
  lines?: boolean;
}>();
const draft = ref(String(props.value));
const writing = ref(false);
watch(
  () => props.value,
  (value) => {
    if (!writing.value) draft.value = String(value);
  },
);
function done(): void {
  writing.value = false;
  const text = draft.value.trim();
  if (text !== String(props.value)) props.keep(text);
  // What is kept may be written in another way than what was typed.
  draft.value = String(props.value);
}
</script>

<template>
  <textarea
    v-if="lines"
    v-model="draft"
    rows="2"
    v-bind="$attrs"
    @focus="writing = true"
    @blur="done"
  ></textarea>
  <input
    v-else
    v-model="draft"
    type="text"
    autocomplete="off"
    v-bind="$attrs"
    @focus="writing = true"
    @blur="done"
    @keydown.enter="done"
  />
</template>
