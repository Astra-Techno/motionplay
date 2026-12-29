<script setup lang="ts">
/** How this studio works for this person. Everything counts at once and stays on this device. */
import { computed, ref } from 'vue';
import type { Activation } from '../core/gestures';
import { act, settings, view, type MotiMood } from '../state';
import { t, type WordKey } from '../words';
import { findReachAgain, flow, leave, tourAgain } from './flow';
import PwChoice from './PwChoice.vue';
import PwIcon from './PwIcon.vue';

const tabs = computed(() =>
  (['painting', 'comfort', 'look', 'sound'] as const).filter((x) => flow.camera || x !== 'comfort'),
);
const tab = ref<'painting' | 'comfort' | 'look' | 'sound'>('painting');

const ways: readonly (readonly [Activation, WordKey, WordKey])[] = [
  ['continuous', 'continuous', 'continuousLine'],
  ['gesture', 'gesture', 'gestureLine'],
  ['one-hand', 'oneHanded', 'oneHandedLine'],
];
const moods: readonly (readonly [MotiMood, WordKey])[] = [
  ['friendly', 'friendly'],
  ['funny', 'funny'],
  ['calm', 'calmMood'],
  ['silent', 'silent'],
];
const onOff = computed(() => [[true, t('on')] as const, [false, t('off')] as const]);
const volumes = computed(() =>
  [0, 0.35, 0.6, 1].map((v) => [v, v === 0 ? t('off') : `${Math.round(v * 100)}%`] as const),
);
/** The nearest of the offered steps, whatever is stored. */
const near = (v: number, list: readonly number[]): number =>
  list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const speeds = [0.75, 1, 1.35] as const;
const dwells = [600, 900, 1500] as const;
const three = (list: readonly number[], keys: readonly [WordKey, WordKey, WordKey]) =>
  list.map((v, i) => [v, t(keys[i]!)] as const);

const picker = ref<HTMLInputElement | null>(null);
function song(e: Event): void {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) act.useOwnSong(file);
}
const later = ref(false);
const tour = (): void => void (later.value = !tourAgain());
</script>

<template>
  <section class="pw-screen settings" data-testid="pw-settings-screen">
    <div class="wall"></div>
    <header>
      <div class="pw-row" data-row>
        <button
          type="button"
          class="pw-round"
          data-hand
          data-testid="pw-back"
          :aria-label="t('back')"
          @click="leave"
        >
          <PwIcon name="back" />
        </button>
        <h1 class="pw-title">{{ t('settings') }}</h1>
        <div class="tabs" role="tablist">
          <button
            v-for="(x, i) in tabs"
            :key="x"
            type="button"
            role="tab"
            data-hand
            :data-primary="i === 0 || undefined"
            :data-row-here="tab === x || undefined"
            :aria-selected="tab === x"
            :data-testid="`pw-tab-${x}`"
            @click="tab = x"
          >
            {{ t(x) }}
          </button>
        </div>
      </div>
    </header>
    <div class="list">
      <template v-if="tab === 'painting'">
        <PwChoice
          :name="t('language')"
          :value="settings.language"
          testid="pw-language"
          :answers="[
            ['en', 'English'],
            ['ta', 'தமிழ்'],
          ]"
          @pick="settings.language = $event"
        />
        <div v-if="flow.camera && !settings.single" class="ways" role="radiogroup" data-row>
          <button
            v-for="[id, name, line] in ways"
            :key="id"
            type="button"
            role="radio"
            class="way"
            data-hand
            :data-row-here="settings.activation === id || undefined"
            :aria-checked="settings.activation === id"
            :data-testid="`pw-way-${id}`"
            @click="settings.activation = id"
          >
            <strong>{{ t(name) }}</strong>
            <span class="pw-small">{{ t(line) }}</span>
          </button>
        </div>
        <PwChoice
          v-if="flow.camera"
          :name="t('hands')"
          :value="settings.single ? 'single' : settings.both ? 'both' : 'one'"
          testid="pw-hands"
          :answers="[
            ['both', t('bothHands')],
            ['one', t('oneHand')],
            ['single', t('single')],
          ]"
          @pick="
            settings.single = $event === 'single';
            settings.both = $event === 'both';
          "
        />
        <PwChoice
          :name="t('hand')"
          :value="settings.hand"
          testid="pw-hand"
          :answers="[
            ['left', t('left')],
            ['right', t('right')],
          ]"
          @pick="settings.hand = $event"
        />
        <div class="more" data-row>
          <button type="button" class="pw-btn" data-hand data-testid="pw-tour" @click="tour">
            <PwIcon name="tour" />{{ t('tour') }}
          </button>
          <button
            v-if="flow.from === 'welcome'"
            type="button"
            class="pw-btn"
            data-hand
            data-testid="pw-event-setup"
            @click="act.go('event')"
          >
            <PwIcon name="event" />{{ t('eventSetup') }}
          </button>
          <span v-if="later" class="pw-small" role="status">{{ t('tourLater') }}</span>
        </div>
      </template>
      <template v-else-if="tab === 'comfort'">
        <PwChoice
          :name="t('sit')"
          :value="settings.seated"
          testid="pw-seated"
          :answers="[
            [false, t('standing')],
            [true, t('seated')],
          ]"
          @pick="settings.seated = $event"
        />
        <PwChoice
          :name="t('range')"
          :value="settings.reach ? '' : settings.range"
          testid="pw-range"
          :answers="[
            ['small', t('small')],
            ['normal', t('normal')],
            ['wide', t('wide')],
          ]"
          @pick="
            settings.reach = null;
            if ($event) settings.range = $event;
          "
        />
        <PwChoice
          :name="t('speed')"
          :value="near(settings.sensitivity, speeds)"
          testid="pw-speed"
          :answers="three(speeds, ['slow', 'normal', 'fast'])"
          @pick="settings.sensitivity = $event"
        />
        <PwChoice
          :name="t('dwell')"
          :value="near(settings.dwell, dwells)"
          testid="pw-dwell"
          :answers="three(dwells, ['fast', 'normal', 'slow'])"
          @pick="settings.dwell = $event"
        />
        <div class="more" data-row>
          <button
            type="button"
            class="pw-btn"
            data-hand
            data-testid="pw-find-reach"
            @click="findReachAgain"
          >
            <PwIcon name="hand" />{{ t('findReach') }}
          </button>
        </div>
      </template>
      <template v-else-if="tab === 'look'">
        <PwChoice
          :name="t('calm')"
          :value="settings.calmMotion"
          testid="pw-calm"
          :answers="onOff"
          @pick="settings.calmMotion = $event"
        />
        <PwChoice
          :name="t('fewer')"
          :value="settings.fewerEffects"
          testid="pw-fewer"
          :answers="onOff"
          @pick="settings.fewerEffects = $event"
        />
        <PwChoice
          :name="t('contrast')"
          :value="settings.contrast"
          testid="pw-contrast"
          :answers="onOff"
          @pick="settings.contrast = $event"
        />
        <PwChoice
          v-if="flow.camera"
          :name="t('outline')"
          :line="t('outlineLine')"
          :value="settings.outline"
          testid="pw-outline"
          :answers="onOff"
          @pick="settings.outline = $event"
        />
      </template>
      <template v-else>
        <PwChoice
          :name="t('music')"
          :value="near(settings.music, [0, 0.35, 0.6, 1])"
          testid="pw-music"
          :answers="volumes"
          @pick="settings.music = $event"
        />
        <PwChoice
          :name="t('sounds')"
          :value="near(settings.sounds, [0, 0.35, 0.6, 1])"
          testid="pw-sounds"
          :answers="volumes"
          @pick="settings.sounds = $event"
        />
        <PwChoice
          :name="t('moti')"
          :line="t('motiLine')"
          :value="settings.moti"
          testid="pw-moti"
          :answers="moods.map(([id, key]) => [id, t(key)] as const)"
          @pick="settings.moti = $event"
        />
        <div class="more" data-row>
          <input ref="picker" type="file" accept="audio/*,video/*" hidden @change="song" />
          <button
            type="button"
            class="pw-btn"
            data-hand
            data-testid="pw-song"
            :disabled="view.song.loading"
            @click="view.song.name ? act.stopOwnSong() : picker?.click()"
          >
            <PwIcon :name="view.song.name ? 'stop' : 'play'" />
            {{ t(view.song.name ? 'songStop' : 'songPick') }}
          </button>
          <span class="pw-small" role="status">
            {{ view.song.problem ? t('songProblem') : view.song.name || t('songLine') }}
          </span>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.wall {
  position: absolute;
  inset: 0;
  background: rgb(9 10 14 / 0.93);
  pointer-events: auto;
}
header {
  position: absolute;
  inset: var(--edge) var(--edge) auto;
}
header .pw-row {
  align-items: center;
  gap: calc(var(--u) * 1);
}
header .tabs {
  margin-left: auto;
}
.list {
  position: absolute;
  top: calc(var(--edge) * 1.8 + var(--u) * 3);
  right: calc(var(--edge) + var(--u) * 5);
  bottom: var(--edge);
  left: calc(var(--edge) + var(--u) * 5);
  display: flex;
  flex-direction: column;
  justify-content: safe center;
  overflow-y: auto;
  pointer-events: auto;
}
.ways {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: calc(var(--u) * 0.6);
  padding: calc(var(--u) * 0.8) 0;
}
.pw .way {
  padding: calc(var(--u) * 0.8) calc(var(--u) * 0.9);
  background: var(--raised);
  border: 1px solid var(--line);
}
.way strong,
.way span {
  display: block;
}
.way strong {
  margin-bottom: 0.25em;
  font-weight: 600;
}
.pw .way[aria-checked='true'] {
  background: var(--gold-soft);
  border-color: var(--gold);
}
.pw .way[aria-checked='true'] strong {
  color: var(--gold);
}
.more {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(var(--u) * 0.9);
  padding-top: calc(var(--u) * 1);
}
@media (orientation: portrait) {
  .list {
    top: calc(var(--edge) * 2 + var(--u) * 6.4);
    right: var(--edge);
    left: var(--edge);
    justify-content: flex-start;
  }
  header .tabs {
    width: 100%;
    margin: 0;
  }
  header .tabs button {
    flex: 1;
    padding: 0 0.4em;
    text-align: center;
  }
  .ways {
    grid-template-columns: 1fr;
  }
}
@media (max-height: 480px) {
  .list {
    top: calc(var(--edge) * 1.4 + var(--u) * 3);
    justify-content: flex-start;
  }
}
</style>
