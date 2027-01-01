<script setup lang="ts">
import { event } from '../exhibition/event';
import { act, settings, view, type Language } from '../state';
import { t } from '../words';
import { flow, visit } from './flow';
import PwIcon from './PwIcon.vue';

defineEmits<{ leave: [] }>();
const languages: readonly (readonly [Language, string])[] = [
  ['en', 'English'],
  ['ta', 'தமிழ்'],
];
</script>

<template>
  <section class="pw-screen welcome" :class="{ event: event.on }" data-testid="pw-welcome">
    <div class="shade"></div>
    <header>
      <div data-row class="pw-row">
        <button
          v-if="!event.on"
          type="button"
          class="pw-round"
          data-hand
          data-testid="pw-home"
          :aria-label="t('home')"
          @click="$emit('leave')"
        >
          <PwIcon name="home" />
        </button>
      </div>
      <div data-row class="pw-row corner">
        <div class="languages" role="radiogroup" :aria-label="t('language')">
          <button
            v-for="[id, name] in languages"
            :key="id"
            type="button"
            role="radio"
            data-hand
            :lang="id"
            :aria-checked="settings.language === id"
            :data-testid="`pw-lang-${id}`"
            @click="settings.language = id"
          >
            {{ name }}
          </button>
        </div>
        <button
          v-if="!view.show.on"
          type="button"
          class="pw-round"
          data-hand
          data-testid="pw-gallery"
          :aria-label="t('gallery')"
          @click="visit('gallery')"
        >
          <PwIcon name="gallery" />
        </button>
        <button
          v-if="!view.show.on"
          type="button"
          class="pw-round"
          data-hand
          data-testid="pw-settings"
          :aria-label="t('settings')"
          @click="visit('settings')"
        >
          <PwIcon name="settings" />
        </button>
      </div>
    </header>
    <div class="words">
      <h1 v-if="!event.on">{{ t('title') }}</h1>
      <p>{{ t(!event.on ? 'tagline' : flow.camera ? 'liftToBegin' : 'touchToBegin') }}</p>
      <div data-row>
        <button
          type="button"
          class="pw-btn gold start"
          data-hand
          data-primary
          data-testid="pw-start"
          @click="event.on ? act.begin('celebration') : act.go('modes')"
        >
          {{ t('start') }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Only as dark as the words need; the painting goes on under them. */
.shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(4 5 10 / 0.72), rgb(4 5 10 / 0.34) 42%, transparent 64%);
}
header {
  position: absolute;
  inset: var(--edge) var(--edge) auto;
  display: flex;
  justify-content: space-between;
}
.corner {
  align-items: center;
}
.languages {
  display: flex;
  margin-right: 0.4em;
  background: rgb(12 13 18 / 0.55);
  border: 1px solid var(--line);
  border-radius: 99em;
}
.languages button {
  min-height: calc(var(--u) * 2.9);
  padding: 0 1.15em;
  color: var(--dim);
  border-radius: 99em;
}
.languages button[aria-checked='true'] {
  color: var(--ink);
  background: rgb(255 255 255 / 0.13);
}
.words {
  position: absolute;
  left: calc(var(--edge) * 2.4);
  bottom: calc(var(--edge) * 3);
  max-width: 56vw;
}
.words h1 {
  max-width: 6.2em;
  font-size: calc(var(--u) * 5.3);
  font-weight: 300;
  line-height: 0.98;
  letter-spacing: -0.045em;
  /* A fine light goes over the letters now and then. */
  color: transparent;
  background: linear-gradient(
      100deg,
      rgb(244 241 234 / 0.9) 42%,
      #fff 48%,
      #ffe9b4 50%,
      #fff 52%,
      rgb(244 241 234 / 0.9) 58%
    )
    0 0 / 320% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  animation: sweep 9s ease-in-out infinite;
}
@keyframes sweep {
  0% {
    background-position: 100% 0;
  }
  45%,
  100% {
    background-position: 0 0;
  }
}
:lang(ta) .words h1 {
  max-width: 9em;
  padding-top: 0.12em;
  font-size: calc(var(--u) * 3.7);
  font-weight: 400;
  line-height: 1.3;
}
.words p {
  margin: calc(var(--u) * 1.1) 0 calc(var(--u) * 1.9);
  font-size: calc(var(--u) * 1.22);
  color: rgb(244 241 234 / 0.86);
}
.start {
  min-height: calc(var(--u) * 3.7);
  padding: 0 2em;
  font-size: calc(var(--u) * 1.18);
}
/* The event's own name stands in the picture: only the way in is said here. */
.event .shade {
  background: linear-gradient(0deg, rgb(4 5 10 / 0.66), transparent 34%);
}
.event .words {
  right: 0;
  bottom: calc(var(--edge) * 1.7);
  left: 0;
  display: grid;
  justify-items: center;
  max-width: none;
  text-align: center;
}
.event .words p {
  margin: 0 0 calc(var(--u) * 0.9);
  font-size: calc(var(--u) * 1.5);
  text-shadow: 0 1px 14px rgb(0 0 0 / 0.8);
}
@media (orientation: portrait) {
  .shade {
    background: linear-gradient(0deg, rgb(4 5 10 / 0.86), rgb(4 5 10 / 0.5) 36%, transparent 62%);
  }
  .words {
    left: calc(var(--edge) * 1.2);
    right: calc(var(--edge) * 1.2);
    max-width: none;
  }
  .words h1 {
    font-size: calc(var(--u) * 4.1);
  }
  :lang(ta) .words h1 {
    font-size: calc(var(--u) * 2.9);
  }
}
@media (max-height: 480px) {
  .words {
    bottom: calc(var(--edge) * 1.6);
  }
}
</style>
