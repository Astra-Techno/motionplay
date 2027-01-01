<script setup lang="ts">
/** The players of the family: list, add, change, delete. */
import { computed, nextTick, ref } from 'vue';
import { useSite } from '../site';
import { AccountError, type Player, type PlayerAnswers } from './api';
import AskFirst from './AskFirst.vue';
import PartFailed from './PartFailed.vue';
import PlayerForm from './PlayerForm.vue';
import { client, useTask } from './session';
import { useLoad } from './useLoad';
import { accountWords, fill, problemIn } from './words';

const t = useSite().words(accountWords);
const { got, failed, again } = useLoad(client.players);
const { busy, problem, run } = useTask();
const list = ref<HTMLElement | null>(null);
/** The id of the one that is open; `new` for one that does not exist yet. */
const open = ref('');
/** Of the new one, made once: whoever presses twice still gets one player. */
let fresh = '';
const full = computed(() => {
  const g = got.value;
  return Boolean(g && g.most > 0 && g.items.length >= g.most);
});
const age = (p: Player) => (p.ageGroup ? t.value.players.ages[p.ageGroup] : '');

function show(id: string) {
  problem.value = null;
  if (id === 'new') fresh = crypto.randomUUID();
  open.value = id;
}
/** The form goes away, and the focus back to the button that opened it. */
async function close(id = open.value) {
  open.value = '';
  await nextTick();
  list.value?.querySelector<HTMLElement>(`[data-open="${id}"]`)?.focus();
}
async function save(a: PlayerAnswers) {
  const id = open.value;
  const isNew = id === 'new';
  const p = await run(() => (isNew ? client.addPlayer(fresh, a) : client.changePlayer(id, a)));
  if (!p || !got.value) return;
  const rest = got.value.items;
  got.value.items = isNew
    ? [...rest.filter((x) => x.id !== p.id), p]
    : rest.map((x) => (x.id === p.id ? p : x));
  await close(isNew && full.value ? p.id : id);
}
async function drop(p: Player) {
  const done = await run(async () => {
    try {
      await client.dropPlayer(p.id);
    } catch (err) {
      // Another device was faster: gone is gone.
      if (!(err instanceof AccountError) || err.code !== 'not_found') throw err;
    }
    return true;
  });
  if (!done || !got.value) return;
  got.value.items = got.value.items.filter((x) => x.id !== p.id);
  await close('new');
}
</script>

<template>
  <p class="quiet">{{ t.players.lead }}</p>
  <PartFailed v-if="!got" :failed="failed" @again="again" />
  <div v-else ref="list" class="players" data-testid="players">
    <p v-if="!got.items.length && open !== 'new'">{{ t.players.none }}</p>
    <ul v-else class="rules">
      <li v-for="p in got.items" :key="p.id">
        <PlayerForm
          v-if="open === p.id"
          :player="p"
          :busy="busy"
          :problem="problem"
          @save="save"
          @cancel="close()"
        />
        <template v-else>
          <p>
            <b>{{ p.name }}</b>
            <span class="small">
              {{ [t.players.avatars[p.avatar], age(p)].filter(Boolean).join(', ') }}</span
            >
          </p>
          <div class="ways">
            <button
              class="link quiet-link"
              type="button"
              :data-open="p.id"
              :aria-label="`${t.players.change}: ${p.name}`"
              @click="show(p.id)"
            >
              {{ t.players.change }}
            </button>
            <AskFirst
              :name="`${t.players.remove}: ${p.name}`"
              :question="fill(t.players.sure, { name: p.name })"
              :yes="t.players.yes"
              :busy="busy"
              @yes="drop(p)"
              >{{ t.players.remove }}</AskFirst
            >
          </div>
        </template>
      </li>
    </ul>
    <p v-if="problem && !open" class="fault" role="alert">{{ problemIn(t, problem) }}</p>
    <PlayerForm
      v-if="open === 'new'"
      :busy="busy"
      :problem="problem"
      @save="save"
      @cancel="close()"
    />
    <p v-else-if="full" class="small">{{ t.players.full }}</p>
    <button v-else class="btn line" type="button" data-open="new" @click="show('new')">
      {{ t.players.add }}
    </button>
  </div>
</template>

<style scoped>
.players {
  display: grid;
  gap: 18px;
  justify-items: start;
}
.players > ul {
  width: 100%;
}
b {
  display: block;
  font: 600 20px/1.3 var(--head);
}
</style>
