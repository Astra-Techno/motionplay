<script setup lang="ts">
/** The two things a customer may agree to. Both are off until they do. */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useSite } from '../site';
import type { Customer } from './api';
import { changed, client, useTask } from './session';
import { accountWords, problemIn } from './words';

const props = defineProps<{ customer: Customer }>();
const { to, words } = useSite();
const t = words(accountWords);
const { busy, problem, run } = useTask();
const saved = ref(false);
const rows = computed(
  () =>
    [
      ['analytics', t.value.privacy.usage, t.value.privacy.usageNote],
      ['marketing', t.value.privacy.news, t.value.privacy.newsNote],
    ] as const,
);
/** Kept at once. When that fails, the tick goes back to what the server has. */
async function choose(what: 'analytics' | 'marketing', e: Event) {
  const box = e.target as HTMLInputElement;
  saved.value = false;
  const now = await run(() => client.change({ [what]: box.checked }));
  if (now) {
    changed(now);
    saved.value = true;
  } else box.checked = props.customer[what] === true;
}
</script>

<template>
  <div data-testid="privacy" class="choices">
    <div v-for="[what, name, note] in rows" :key="what">
      <label class="tick">
        <input
          type="checkbox"
          :name="what"
          :checked="customer[what] === true"
          :aria-describedby="`privacy-${what}`"
          @change="choose(what, $event)"
        />{{ name }}
      </label>
      <p :id="`privacy-${what}`" class="small">{{ note }}</p>
    </div>
    <p v-if="problem" class="fault" role="alert">{{ problemIn(t, problem) }}</p>
    <p class="small" role="status">{{ saved ? t.saved : '' }}</p>
    <RouterLink class="link" :to="`${to('/privacy/')}#accounts`">{{ t.privacy.more }}</RouterLink>
  </div>
</template>

<style scoped>
.choices {
  display: grid;
  gap: 16px;
  justify-items: start;
}
.choices .small {
  padding-left: 34px;
}
.choices > [role='status'] {
  padding-left: 0;
}
</style>
