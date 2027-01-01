<script setup lang="ts">
/** Everything that is kept about the customer, as one file. */
import { ref } from 'vue';
import { givePicture } from '../lib/save';
import { useSite } from '../site';
import { client, useTask } from './session';
import { accountWords, problemIn } from './words';

const t = useSite().words(accountWords);
const { busy, problem, run } = useTask();
const done = ref(false);
async function get() {
  done.value = false;
  const all = await run(client.everything);
  if (!all) return;
  const file = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
  done.value = await givePicture(
    file,
    `${t.value.data.file}-${new Date().toISOString().slice(0, 10)}.json`,
  );
}
</script>

<template>
  <p>{{ t.data.text }}</p>
  <button class="btn line" type="button" :aria-disabled="busy" data-testid="export" @click="get">
    {{ busy ? t.data.getting : t.data.get }}
  </button>
  <p v-if="problem" class="fault" role="alert">{{ problemIn(t, problem) }}</p>
  <p class="small" role="status">{{ done ? t.data.done : '' }}</p>
</template>
