<script setup lang="ts">
/** Who waits. Made-up names only; a place without a name is fine. */
import { computed, ref } from 'vue';
import type { QueueEntry } from '../venue/types';
import { suggestAliases } from './aliases';
import DeskStart from './DeskStart.vue';
import { useDesk } from './useDesk';
import { timeOf, w } from './words';

const emit = defineEmits<{ started: [] }>();
const { settings, view, run, busy } = useDesk();
const alias = ref('');
const packageId = ref<string | null>(null);
const round = ref(0);
const ideas = computed(
  () => (
    void round.value,
    suggestAliases(
      3,
      view.value.queue.map((q) => q.alias),
      Math.random,
    )
  ),
);
const nameOf = (id: string | null): string =>
  settings.packages.find((p) => p.id === id)?.name ?? w('not chosen yet');
async function add(): Promise<void> {
  const name = alias.value;
  if (!(await run({ do: 'queue_add', alias: name, packageId: packageId.value }))) return;
  alias.value = '';
  round.value++;
}
function move(at: number, by: number): void {
  const q = view.value.queue;
  const to = at + by;
  const before = by < 0 ? q[to] : q[to + 1];
  void run({ do: 'queue_move', entryId: q[at]!.id, before: before?.id ?? null });
}
const starting = ref<QueueEntry | null>(null);
</script>

<template>
  <div v-if="!settings.queueOn" class="panel">
    <p>{{ w('The queue is switched off in the settings.') }}</p>
  </div>
  <template v-else>
    <section class="panel">
      <h2>{{ w('Add to the queue') }}</h2>
      <div v-if="settings.aliasesOn" class="chips" data-row>
        <input
          v-model="alias"
          type="text"
          maxlength="16"
          autocomplete="off"
          :aria-label="w('Made-up name')"
          :placeholder="w('Made-up name, or none')"
          data-testid="queue-alias"
          @keydown.enter.prevent="add"
        />
        <button
          v-for="i in ideas"
          :key="i"
          type="button"
          :aria-pressed="alias === i"
          @click="alias = i"
        >
          {{ i }}
        </button>
      </div>
      <div class="chips" data-row role="group" :aria-label="w('Package')">
        <button
          v-for="p in view.packages"
          :key="p.id"
          type="button"
          :aria-pressed="packageId === p.id"
          @click="packageId = packageId === p.id ? null : p.id"
        >
          {{ p.name }}
        </button>
      </div>
      <div data-row>
        <button
          type="button"
          class="main"
          data-primary
          data-testid="queue-add"
          :disabled="busy"
          @click="add"
        >
          {{ w('Add') }}
        </button>
      </div>
    </section>
    <section class="panel" data-testid="queue-list">
      <h2>{{ w('Waiting: {n}', { n: view.queue.length }) }}</h2>
      <p v-if="!view.queue.length">{{ w('Nobody waits.') }}</p>
      <ol class="rows">
        <li v-for="(q, i) in view.queue" :key="q.id">
          <span class="grow">
            <b>{{ i + 1 }}. {{ q.alias || w('Player') }}</b>
            <small
              >{{ nameOf(q.packageId) }} · {{ w('since {time}', { time: timeOf(q.at) }) }}</small
            >
          </span>
          <span class="chips" data-row>
            <button
              type="button"
              :class="{ main: i === 0 }"
              :disabled="busy || view.session !== null || view.emergency"
              :data-testid="`queue-start-${i}`"
              @click="starting = q"
            >
              {{ w('Start') }}
            </button>
            <button
              type="button"
              :aria-label="w('Move up')"
              :disabled="busy || i === 0"
              @click="move(i, -1)"
            >
              ↑
            </button>
            <button
              type="button"
              :aria-label="w('Move down')"
              :disabled="busy || i === view.queue.length - 1"
              @click="move(i, 1)"
            >
              ↓
            </button>
            <button
              type="button"
              :disabled="busy"
              :data-testid="`queue-remove-${i}`"
              @click="run({ do: 'queue_remove', entryId: q.id, reason: 'left' })"
            >
              {{ w('Remove') }}
            </button>
          </span>
        </li>
      </ol>
      <p v-if="view.session && view.queue.length" class="small">
        {{ w('The next one can start when the session now has ended.') }}
      </p>
    </section>
    <DeskStart
      v-if="starting"
      :queued="starting"
      @close="starting = null"
      @started="((starting = null), emit('started'))"
    />
  </template>
</template>
