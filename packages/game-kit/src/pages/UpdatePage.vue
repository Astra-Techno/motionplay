<script setup lang="ts">
/**
 * The Android app's own update: one big button, made for a TV remote. The app downloads and checks
 * the file; Android itself asks before anything is installed.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { vFitScreen } from '../composables/fitScreen';
import { useRemoteRows } from '../composables/useRemoteRows';
import { isNativeApp } from '../input/nativeApp';
import { askUpdate, useUpdate } from '../update/store';
import { describeUpdate } from '../update/words';
import MenuBackdrop from './MenuBackdrop.vue';

const router = useRouter();
const update = useUpdate();
const words = computed(() => describeUpdate(update.value));
/** The player said yes here: when the download is done, Android's installer opens by itself. */
const wanted = ref(false);

function press(): void {
  const ask = words.value.button.ask;
  if (!ask) return; // a second press of OK on the remote does nothing
  wanted.value = ask === 'get';
  askUpdate(ask);
}
function other(): void {
  wanted.value = false;
  if (update.value?.state === 'getting') askUpdate('stop');
  else void router.push('/');
}
watch(update, (m) => {
  if (!wanted.value || !m) return;
  if (m.state === 'ready' && !m.problem) {
    wanted.value = false;
    askUpdate('install');
  } else if (m.problem) wanted.value = false;
});

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
onMounted(() => {
  if (!isNativeApp()) {
    void router.replace('/'); // a web page is always the newest
    return;
  }
  askUpdate('look');
  remote.focusPrimary();
});
</script>

<template>
  <main ref="root" v-fit-screen class="update menu-page" data-testid="update">
    <MenuBackdrop />
    <section aria-live="polite">
      <h1 data-testid="update-title">{{ words.title }}</h1>
      <p class="text" data-testid="update-text">{{ words.text }}</p>
      <div
        v-if="words.progress !== undefined"
        class="bar"
        role="progressbar"
        :aria-valuenow="Math.round(words.progress * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
        data-testid="update-progress"
      >
        <i :style="{ transform: `scaleX(${words.progress})` }"></i>
      </div>
      <p v-if="words.trouble" class="trouble" role="alert" data-testid="update-trouble">
        {{ words.trouble }}
      </p>
    </section>
    <div class="actions" data-row>
      <button
        type="button"
        class="go"
        :aria-disabled="!words.button.ask"
        data-primary
        data-row-here
        data-testid="update-go"
        @click="press"
      >
        {{ words.button.label }}
      </button>
      <button type="button" data-testid="update-other" @click="other">
        {{ update?.state === 'getting' ? 'Stop' : 'Back to the games' }}
      </button>
    </div>
  </main>
</template>

<style scoped>
.update {
  display: grid;
  align-content: center;
  gap: clamp(1rem, 4vh, 3rem);
  height: 100%;
  overflow: hidden;
  padding: max(clamp(1rem, 3.6vh, 2.8rem), env(safe-area-inset-top))
    max(6vw, env(safe-area-inset-right))
    calc(max(clamp(0.8rem, 2vh, 1.6rem), env(safe-area-inset-bottom)) + var(--app-buttons, 0px))
    max(6vw, env(safe-area-inset-left));
  font: 700 clamp(1.05rem, 1.9vw, 2.5rem) / 1.35 var(--text);
}
h1 {
  margin: 0;
  font: 800 clamp(2rem, 5.2vw, 7rem) / 1 var(--display);
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.text {
  max-width: 34em;
  min-height: 2.7em; /* the button stays where it is while the words change */
  margin: 0.9em 0 0;
  text-wrap: pretty;
}
.trouble {
  max-width: 34em;
  margin: 0.8em 0 0;
  color: #ffd23f;
}
.bar {
  max-width: 34em;
  height: 0.8em;
  margin-top: 0.6em;
  overflow: hidden;
  background: rgb(255 255 255 / 0.18);
  border-radius: 999px;
}
.bar i {
  display: block;
  height: 100%;
  background: #ffd23f;
  transform-origin: 0 50%;
  transition: transform 0.25s linear;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem 1.2rem;
}
button {
  padding: 0.5em 1.3em 0.45em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.14);
  border: 0;
  border-radius: 999px;
  outline: 4px solid transparent;
  outline-offset: 5px;
}
.go {
  font: 800 1.25em / 1.2 var(--display);
  color: #1c0b3d;
  background: #ffd23f;
}
.go[aria-disabled='true'] {
  color: var(--ink);
  cursor: default;
  background: rgb(255 255 255 / 0.14);
}
button:focus-visible {
  outline-color: #fff;
}
@media (max-height: 32rem) {
  .update {
    font-size: 0.95rem;
  }
  h1 {
    font-size: 1.7rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bar i {
    transition: none;
  }
}
</style>
