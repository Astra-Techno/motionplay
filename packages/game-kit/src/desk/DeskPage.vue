<script setup lang="ts">
/**
 * The studio's desk: what an operator needs during the day, behind a PIN. Made for a TV with its
 * remote, a tablet and a phone alike. One question at a time lies over it (`DeskAsk`).
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useCameraState } from '../composables/useCameraState';
import { useRemoteRows } from '../composables/useRemoteRows';
import { useAppInfo } from '../game/registry';
import { gameRoute, setupRoute } from '../input/cameraSource';
import { filling } from '../venue/backend';
import { accessReady, visitorsOnly } from '../venue/lock';
import DeskChecks from './DeskChecks.vue';
import DeskDoor from './DeskDoor.vue';
import DeskMoney from './DeskMoney.vue';
import DeskNow from './DeskNow.vue';
import DeskNumbers from './DeskNumbers.vue';
import DeskQueue from './DeskQueue.vue';
import DeskSettings from './DeskSettings.vue';
import { provideDesk } from './useDesk';
import { clock, w } from './words';

const route = useRoute();
const router = useRouter();
const tools = provideDesk();
const { desk, access, view, said, seesMoney, owner } = tools;
const games = useAppInfo().games;
const { quick } = useCameraState();
const open = ref(false);
void Promise.all([desk.ready, accessReady()]).then(() => (open.value = true));

type Tab = 'now' | 'queue' | 'money' | 'numbers' | 'checks' | 'settings';
const tab = ref<Tab>('now');
const tabs = computed(() =>
  (
    [
      ['now', 'Now', true],
      ['queue', 'Queue', true],
      ['money', 'Money', true],
      ['numbers', 'Numbers', seesMoney.value],
      ['checks', 'Checks', true],
      ['settings', 'Settings', owner.value],
    ] as const
  ).filter((t) => t[2]),
);
const body = ref<HTMLElement | null>(null);
watch(tab, () => {
  said.value = null;
  body.value?.scrollTo(0, 0);
});

/** Only a place in this app. */
const inside = (value: unknown): string | null =>
  typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : null;
const back = computed(() => inside(route.query['back']));
function entered(): void {
  // A browser that runs out of room throws away what nobody asked it to keep.
  if (desk.storage() === 'indexeddb')
    void (navigator.storage as StorageManager | undefined)?.persist?.().catch(() => undefined);
  const next = inside(route.query['next']);
  if (next && !next.startsWith('/desk')) void router.replace(next);
  else void nextTick(() => remote.focusPrimary());
}
// Somebody else signs in later: they begin at the first page.
watch(access.who, (who) => !who && (tab.value = 'now'));

/** The game of this station: the one asked for, the one they came from, or the first one offered. */
const asked = ref('');
const game = computed(() => {
  const offered = view.value.games.map((g) => g.id);
  const from = /^\/play\/([a-z0-9-]+)/.exec(back.value ?? '')?.[1] ?? '';
  return (
    [asked.value, from, offered[0] ?? games[0]?.id ?? ''].find((g) => offered.includes(g)) ?? ''
  );
});
function play(): void {
  if (!game.value) return;
  const same = back.value?.startsWith(`/play/${game.value}?`) ? back.value : null;
  void router.push(
    same ?? (quick.value ? gameRoute(game.value, quick.value) : setupRoute(game.value)),
  );
}

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
onMounted(() => remote.focusPrimary());
watch(open, () => void nextTick(() => remote.focusPrimary()));
/** The remote moves the ring without moving the page: this brings it into the picture. */
function onFocus(e: FocusEvent): void {
  const at = e.target;
  // The two ends of a question are always in the picture.
  if (at instanceof HTMLElement && !at.closest('.ask > header, .ask > footer'))
    at.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const TROUBLE = {
  not_saved:
    'NOT SAVED. The last entry could not be written to this device. Write it on paper, free some storage, and try again.',
  memory_only:
    'This browser keeps nothing. Everything here is lost when the page closes. Use the app, or a normal browser window.',
  broken:
    'The desk’s record can’t be read. Nothing can be written now. Start the app again; if it stays, ask for help before you clear anything.',
} as const;
</script>

<template>
  <main ref="root" class="desk" data-testid="desk" @focusin="onFocus">
    <p v-if="!open" class="desk-wait" role="status">{{ w('Opening the desk…') }}</p>
    <DeskDoor v-else-if="!access.who.value" class="desk-body" @open="entered">
      <template #back>
        <RouterLink v-if="back" class="button main" :to="back" data-testid="door-back">{{
          w('Back to the game')
        }}</RouterLink>
        <button
          v-else-if="visitorsOnly && game"
          type="button"
          class="main"
          data-testid="door-play"
          @click="play"
        >
          {{ w('To the game') }}
        </button>
        <RouterLink v-else-if="!visitorsOnly" class="button" to="/">{{ w('Home') }}</RouterLink>
      </template>
    </DeskDoor>
    <template v-else>
      <header class="desk-top">
        <div class="who">
          <b>{{ view.station.name }}</b>
          <small>{{ access.who.value.name }}</small>
        </div>
        <p v-if="view.session && tab !== 'now'" class="mini">
          {{ view.session.alias || w('Player') }}
          <b>{{ clock(view.session.remainingMs ?? view.session.playedMs) }}</b>
        </p>
        <div class="chips" data-row>
          <RouterLink v-if="back" class="button" :to="back" data-testid="desk-back">{{
            w('Back to the game')
          }}</RouterLink>
          <RouterLink class="button" to="/" data-testid="desk-home">{{ w('Home') }}</RouterLink>
          <button type="button" data-testid="desk-lock" @click="access.signOut()">
            {{ w('Lock') }}
          </button>
        </div>
      </header>
      <nav :aria-label="w('Pages of the desk')" data-row>
        <button
          v-for="[id, name] in tabs"
          :key="id"
          type="button"
          :aria-current="tab === id ? 'page' : undefined"
          :data-row-here="tab === id ? '' : undefined"
          :data-testid="`tab-${id}`"
          @click="tab = id"
        >
          {{ w(name) }}<sup v-if="id === 'queue' && view.queue.length">{{ view.queue.length }}</sup>
        </button>
      </nav>
      <div ref="body" class="desk-body" :data-tab="tab">
        <p v-if="filling(desk.room.value)" class="desk-note bad" data-testid="desk-filling">
          {{
            w(
              'The room for the desk’s record is nearly used up. Save a copy of every month (Checks, Files) and ask for help soon.',
            )
          }}
        </p>
        <p v-if="desk.trouble.value" class="desk-note bad" role="alert" data-testid="desk-trouble">
          {{ w(TROUBLE[desk.trouble.value]) }}
        </p>
        <p v-if="access.stopped.value" class="desk-note" role="alert">
          {{
            w('Somebody had asked for a new owner PIN on this device. Your sign-in has ended that.')
          }}
        </p>
        <p
          v-if="said"
          class="desk-note"
          :class="said.bad ? 'bad' : 'good'"
          role="status"
          data-testid="desk-said"
        >
          {{ said.text }}
        </p>
        <DeskNow
          v-if="tab === 'now'"
          :game="game"
          @play="play"
          @game="(id) => (asked = id)"
          @settings="tab = 'settings'"
        />
        <DeskQueue v-else-if="tab === 'queue'" @started="tab = 'now'" />
        <DeskMoney v-else-if="tab === 'money'" />
        <DeskNumbers v-else-if="tab === 'numbers'" />
        <DeskChecks v-else-if="tab === 'checks'" />
        <DeskSettings v-else />
      </div>
    </template>
  </main>
</template>

<style src="./desk.css"></style>
