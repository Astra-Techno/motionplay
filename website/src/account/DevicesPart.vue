<script setup lang="ts">
/** Where the account is used. One can be renamed or signed out, or all others at once. */
import { computed, nextTick, ref } from 'vue';
import { day, useSite } from '../site';
import { AccountError, type Device } from './api';
import AskFirst from './AskFirst.vue';
import PartFailed from './PartFailed.vue';
import { client, thisDevice, useTask } from './session';
import { useLoad } from './useLoad';
import { accountWords, fill, problemIn } from './words';

const { lang, words } = useSite();
const t = words(accountWords);
const { got, failed, again } = useLoad(client.devices);
const { busy, problem, run } = useTask();
const part = ref<HTMLElement | null>(null);
const open = ref('');
const name = ref('');
const done = ref('');
const sorted = computed(() =>
  [...(got.value ?? [])].sort(
    (x, y) => Number(y.current) - Number(x.current) || y.lastSeenAt.localeCompare(x.lastSeenAt),
  ),
);
const kindOf = (d: Device) => t.value.devices.kinds[d.kind] ?? t.value.devices.kinds.other!;
/** One that came through Google has not said yet what it is; of this one we know it. */
const nameOf = (d: Device) => d.name || (d.current && thisDevice().name) || kindOf(d);
const fault = computed(() => (problem.value ? problemIn(t.value, problem.value) : ''));

const at = (place: string) =>
  nextTick(() => part.value?.querySelector<HTMLElement>(place)?.focus());
function rename(d: Device) {
  problem.value = null;
  done.value = '';
  open.value = d.id;
  name.value = nameOf(d);
  void at('#device-name');
}
function close(id: string) {
  open.value = '';
  void at(`[data-rename="${id}"]`);
}
async function save(d: Device) {
  const to = name.value.trim();
  if (!to || to === d.name) return close(d.id);
  const now = await run(() => client.renameDevice(d.id, to));
  if (!now) return void at('#device-name');
  got.value = (got.value ?? []).map((x) => (x.id === d.id ? { ...x, name: now.name ?? to } : x));
  done.value = t.value.saved;
  close(d.id);
}
async function drop(d: Device) {
  done.value = '';
  const ok = await run(async () => {
    try {
      await client.dropDevice(d.id);
    } catch (err) {
      if (!(err instanceof AccountError) || err.code !== 'not_found') throw err;
    }
    return true;
  });
  if (!ok) return;
  got.value = (got.value ?? []).filter((x) => x.id !== d.id);
  void at('[data-list]');
}
async function dropOthers() {
  done.value = '';
  if (!(await run(() => client.signOutOthers().then(() => true)))) return;
  done.value = t.value.devices.othersDone;
  await again();
}
</script>

<template>
  <p class="quiet">{{ t.devices.lead }}</p>
  <PartFailed v-if="!got" :failed="failed" @again="again" />
  <div v-else ref="part" class="devices" data-testid="devices">
    <ul class="rules" tabindex="-1" data-list :aria-label="t.devices.title">
      <li v-for="d in sorted" :key="d.id">
        <p>
          <b>{{ nameOf(d) }}</b>
          <span class="small">
            {{ kindOf(d) }}.
            <template v-if="d.current">{{ t.devices.here }}.</template>
            <template v-else>
              {{ fill(t.devices.last, { day: day(Date.parse(d.lastSeenAt), lang) }) }}.
              <template v-if="!d.signedIn">{{ t.devices.out }}.</template>
            </template>
          </span>
        </p>
        <form
          v-if="open === d.id"
          class="form"
          novalidate
          @submit.prevent="save(d)"
          @keydown.esc.stop="close(d.id)"
        >
          <div class="field">
            <label for="device-name">{{ t.devices.name }}</label>
            <input
              id="device-name"
              v-model="name"
              maxlength="60"
              autocomplete="off"
              :aria-invalid="Boolean(fault)"
              :aria-describedby="fault ? 'device-fault' : undefined"
            />
            <p v-if="fault" id="device-fault" class="fault" role="alert">{{ fault }}</p>
          </div>
          <div class="ways">
            <button class="btn" type="submit" :aria-disabled="busy">
              {{ busy ? t.saving : t.save }}
            </button>
            <button class="link quiet-link" type="button" @click="close(d.id)">
              {{ t.cancel }}
            </button>
          </div>
        </form>
        <div v-else class="ways">
          <button
            class="link quiet-link"
            type="button"
            :data-rename="d.id"
            :aria-label="`${t.devices.rename}: ${nameOf(d)}`"
            @click="rename(d)"
          >
            {{ t.devices.rename }}
          </button>
          <AskFirst
            v-if="!d.current"
            :name="`${t.devices.drop}: ${nameOf(d)}`"
            :question="fill(t.devices.sure, { name: nameOf(d) })"
            :yes="t.devices.yes"
            :busy="busy"
            @yes="drop(d)"
            >{{ t.devices.drop }}</AskFirst
          >
        </div>
      </li>
    </ul>
    <p v-if="fault && !open" class="fault" role="alert">{{ fault }}</p>
    <AskFirst
      v-if="sorted.some((d) => !d.current)"
      :name="t.devices.others"
      :question="t.devices.othersSure"
      :yes="t.devices.yes"
      :busy="busy"
      @yes="dropOthers"
    />
    <p class="small" role="status">{{ done }}</p>
  </div>
</template>

<style scoped>
.devices {
  display: grid;
  gap: 14px;
  justify-items: start;
}
.devices > ul {
  width: 100%;
}
b {
  display: block;
  font: 600 20px/1.3 var(--head);
  overflow-wrap: anywhere;
}
</style>
