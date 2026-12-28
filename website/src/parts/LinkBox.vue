<script setup lang="ts">
/* global __PRIVATE__ */
/** Copies a page's link. While the site has no address there is no link to copy, and it says so. */
import { ref } from 'vue';
import { site } from '../../site.config';
import { copyText } from '../lib/save';
import { useSite } from '../site';

const props = defineProps<{ path: string; packed: string; label: string }>();
const { t, to } = useSite();
const said = ref(false);
const shown = ref('');
const none = __PRIVATE__;
async function copy() {
  const link = `${site.address || location.origin}${to(props.path)}#${props.packed}`;
  said.value = await copyText(link);
  shown.value = said.value ? '' : link;
  setTimeout(() => (said.value = false), 2600);
}
</script>

<template>
  <div class="stack">
    <p v-if="none" class="small">{{ t.party.noAddress }}</p>
    <button v-else class="button" type="button" data-testid="copy" @click="copy">
      {{ said ? t.party.copied : label }}
    </button>
    <input
      v-if="shown"
      :value="shown"
      readonly
      :aria-label="label"
      @focus="($event.target as HTMLInputElement).select()"
    />
  </div>
</template>
