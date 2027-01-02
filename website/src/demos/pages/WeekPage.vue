<script setup lang="ts">
/** Thirty seconds that are the same for everybody, and the ten best of the week. */
import { computed, nextTick, onMounted, ref } from 'vue';
import { track } from '../../analytics/base';
import {
  enter,
  EntryError,
  loadTop,
  longestName,
  nickname,
  type How,
  type Round,
  type Top,
} from '../../lib/top10';
import { twistOf, weekEnds, weekOf } from '../../lib/week';
import EndCall from '../../parts/EndCall.vue';
import PageHero from '../../parts/PageHero.vue';
import CameraNote from '../parts/CameraNote.vue';
import { later } from '../parts/later';
import ShareSheet from '../parts/ShareSheet.vue';
import WeekMap from '../parts/WeekMap.vue';
import { useSite } from '../site';
const WeekGame = later(() => import('../parts/WeekGame.vue'));

const { t } = useSite();
// The page is built on another day than it is read: the week is known only in the browser.
const now = ref(0);
const week = computed(() => weekOf(now.value));
const twist = computed(() => t.value.week.twist[twistOf(week.value)]);
const days = computed(() => Math.ceil((weekEnds(week.value) - now.value) / 86_400_000));

const playing = ref<{ moves: boolean } | null>(null);
const result = ref<Round | null>(null);
const how = ref<How>('moves');
const top = ref<Top | null>(null);
const name = ref('');
const fault = ref<EntryError['fault'] | null>(null);
const state = ref<'write' | 'sending' | 'entered'>('write');
const sheet = ref<InstanceType<typeof ShareSheet> | null>(null);
const after = ref<HTMLElement | null>(null);

async function load(which: How) {
  how.value = which;
  const got = await loadTop(week.value, which);
  if (how.value === which) top.value = got;
}
function play(moves: boolean) {
  now.value = Date.now(); // the page may have been open since last week
  result.value = null;
  playing.value = { moves };
  track('demo_start', { demo: 'challenge' });
}
async function done(round: Promise<Round>) {
  playing.value = null;
  fault.value = null;
  state.value = 'write';
  track('demo_complete', { demo: 'challenge' });
  result.value = await round;
  void load(result.value.how);
  await nextTick();
  after.value?.scrollIntoView({ block: 'center' });
  after.value?.focus({ preventScroll: true });
}
async function join() {
  const round = result.value;
  if (!round || state.value === 'sending') return;
  state.value = 'sending';
  fault.value = null;
  try {
    top.value = await enter(round, name.value);
    how.value = round.how;
    state.value = 'entered';
  } catch (err) {
    fault.value = err instanceof EntryError ? err.fault : 'offline';
    state.value = 'write';
  }
}
const save = () =>
  result.value &&
  void sheet.value?.open({
    cover: 'skybound',
    title: t.value.week.title,
    points: String(result.value.points),
    line: t.value.week.line,
    under: twist.value.name,
    name: nickname(name.value),
  });
onMounted(() => {
  now.value = Date.now();
  void load('moves');
});
</script>

<template>
  <div>
    <PageHero :title="t.week.title" :lead="t.week.lead">
      <button class="btn" type="button" data-testid="week-moves" @click="play(true)">
        {{ t.week.start }}
      </button>
      <button class="btn line" type="button" data-testid="week-taps" @click="play(false)">
        {{ t.week.without }}
      </button>
    </PageHero>

    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c4 stack big">
          <div v-if="now" class="stack">
            <div class="this">
              <p>{{ t.week.this }}</p>
              <p class="quiet">{{ t.week.ends(days) }}</p>
            </div>
            <h2>{{ twist.name }}</h2>
            <p class="lead">{{ twist.rule }}</p>
          </div>
          <CameraNote :mb="21" />
        </div>
        <WeekMap v-if="now" class="end7 map" :week="week" />
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap cols">
        <div
          v-if="result"
          ref="after"
          class="c5 stack big mine"
          tabindex="-1"
          data-testid="week-result"
        >
          <div>
            <p class="quiet">{{ t.week.result }}</p>
            <h2>{{ t.week.points(result.points) }}</h2>
          </div>
          <p v-if="!result.points">{{ t.week.none }}</p>
          <p v-else-if="state === 'entered'" class="note" role="status">{{ t.week.entered }}</p>
          <form v-else class="stack" @submit.prevent="join">
            <label for="nickname">{{ t.week.name }}</label>
            <input
              id="nickname"
              v-model="name"
              :maxlength="longestName"
              required
              autocomplete="off"
              :aria-invalid="fault === 'name'"
              aria-describedby="nickname-hint"
              data-testid="nickname"
            />
            <p id="nickname-hint" class="small">{{ t.week.nameHint }}</p>
            <p v-if="fault" class="note" role="alert" data-testid="week-fault">
              {{ t.week.fault[fault] }}
            </p>
            <button class="btn" type="submit" :disabled="state === 'sending'">
              {{ t.week.enter }}
            </button>
          </form>
          <div class="row">
            <button class="btn line" type="button" @click="play(result.how === 'moves')">
              {{ t.week.again }}
            </button>
            <button v-if="result.points" class="link" type="button" @click="save">
              {{ t.week.save }}
            </button>
          </div>
        </div>
        <h2 v-else class="c5">{{ t.week.top }}</h2>
        <div class="end6 stack big">
          <h3 v-if="result">{{ t.week.top }}</h3>
          <div class="which" role="group" :aria-label="t.week.top">
            <button
              v-for="h in ['moves', 'taps'] as const"
              :key="h"
              type="button"
              :aria-pressed="how === h"
              @click="load(h)"
            >
              {{ t.week.by[h] }}
            </button>
          </div>
          <ol v-if="top?.list.length" data-testid="top">
            <li v-for="(e, i) in top.list" :key="i">
              <span>{{ i + 1 }}</span><b>{{ e.name }}</b
              ><em>{{ e.points }}</em>
            </li>
          </ol>
          <p v-else class="none">{{ t.week.empty }}</p>
          <p v-if="top && !top.shared" class="small" data-testid="own-list">{{ t.week.own }}</p>
        </div>
      </div>
    </section>

    <EndCall :title="t.week.end.title" :lead="t.week.end.lead" solution="malls" />
    <ShareSheet ref="sheet" />
    <WeekGame
      v-if="playing"
      :week="week"
      :moves="playing.moves"
      @leave="playing = null"
      @done="done"
    />
  </div>
</template>

<style scoped>
.this {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 24px;
  font-weight: 600;
}
.map {
  align-self: end;
}
.mine {
  outline: 0;
}
.mine h2 {
  margin-top: 6px;
  font-size: clamp(44px, 6vw, 92px);
}
form.stack {
  gap: 12px;
  width: min(100%, 420px);
}
.which {
  display: flex;
  gap: 28px;
  width: 100%;
  border-bottom: 1px solid var(--line);
}
.which button {
  min-height: 48px;
  margin-bottom: -1px;
  padding: 8px 0;
  border: 0;
  border-bottom: 3px solid transparent;
  background: none;
  color: var(--mute);
  font: 600 17px/1.3 var(--body);
  cursor: pointer;
}
.which [aria-pressed='true'] {
  border-color: var(--blue);
  color: var(--text);
}
ol {
  width: 100%;
}
li {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: baseline;
  padding-block: 14px;
  border-bottom: 1px solid var(--line);
  font: 600 clamp(19px, 1.5vw, 24px) / 1.3 var(--head);
}
li span {
  color: var(--mute);
}
em {
  font-style: normal;
  font-variant-numeric: tabular-nums;
}
.none {
  padding-block: 14px 40px;
}
</style>
