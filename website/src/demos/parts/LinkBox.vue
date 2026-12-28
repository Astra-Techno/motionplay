<script setup lang="ts">
/* global __PRIVATE__ */
/** Copies a page's link. While the site has no address there is no link to copy, and it says so. */
import { onBeforeUnmount, ref, watch } from 'vue';
import { copyText } from '../../lib/save';
import { here, useSite } from '../site';

const props = defineProps<{ path: string; packed: string; label: string }>();
const { t, to } = useSite();
const said = ref(false);
const shown = ref('');
const none = __PRIVATE__;
let timer: ReturnType<typeof setTimeout> | undefined;
async function copy() {
  const link = `${here()}${to(props.path)}#${props.packed}`;
  said.value = await copyText(link);
  shown.value = said.value ? '' : link;
  clearTimeout(timer);
  timer = setTimeout(() => (said.value = false), 2600);
}
// A link that is shown must be the one of what is typed now.
watch(
  () => props.packed,
  () => (shown.value = ''),
);
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="stack">
    <p v-if="none" class="small">{{ t.shared.noAddress }}</p>
    <button v-else class="btn" type="button" data-testid="copy" @click="copy">
      {{ said ? t.shared.copied : label }}
    </button>
    <label v-if="shown"
      >{{ t.shared.byHand
      }}<input
        :value="shown"
        readonly
        data-testid="link"
        @focus="($event.target as HTMLInputElement).select()"
    /></label>
    <span class="hide" role="status">{{ said ? t.shared.copied : '' }}</span>
  </div>
</template>

<style scoped>
label {
  width: 100%;
}
</style>
