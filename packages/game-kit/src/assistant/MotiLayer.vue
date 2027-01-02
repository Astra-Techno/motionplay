<script setup lang="ts">
/**
 * Moti while he listens: a card over every page, only as long as it takes. The microphone is open
 * exactly while the coral dot is lit. Everything that is asked can be pressed as well as said.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { noteUse } from '../store/uses';
import { dispatchCommand } from '../commands';
import { useAppInfo } from '../game/registry';
import { inWords, language } from '../i18n';
import { getVoice } from '../input/voice';
import { playStyle } from '../player/style';
import { getActiveConnection, subscribeActiveConnection } from '../transport/activeConnection';
import { earsOpen } from '../voice/ears';
import { hushAll } from '../voice/hush';
import { stopClips } from '../voice/clip';
import { localeOf } from '../voice/lines';
import { voiceSettings } from '../voice/settings';
import { createAssistant, type AssistantView } from './assistant';
import { hearPhone } from './companion';
import { assistant, talkToMoti } from './live';
import { createMatcher } from './matcher';
import { voiceControl, voiceEngine } from './settings';
import type { Meaning } from './vocabulary';
import { assistantWords, commandNames } from './words';

const { games } = useAppInfo();
const voice = getVoice();
const matcher = createMatcher(
  games.map((g) => ({ id: g.id, names: [g.title, ...(g.calledAlso ?? [])] })),
);
const spoken = () => voiceControl.lang ?? language.value;
const view = reactive<AssistantView>({
  stage: 'off',
  ears: false,
  heard: '',
  words: null,
  trouble: false,
  options: [],
});
watch(
  () => view.ears,
  (open) => (earsOpen.value = open),
  { flush: 'sync' },
);
const mine = createAssistant({
  view,
  language: spoken,
  canListen: voice.canListen,
  listen: (ms) => voice.listen({ lang: localeOf[spoken()], ms }),
  trouble: () => voice.trouble?.() ?? null,
  async say(words) {
    const lang = localeOf[language.value];
    if (!voiceControl.aloud || voiceSettings.volume === 0 || !voice.canSpeakIn(lang)) return;
    await voice.say(inWords(words), lang);
  },
  stop() {
    hushAll();
    stopClips();
    voice.cancel();
  },
  match: matcher.match,
  yesOrNo: matcher.yesOrNo,
  dispatch: dispatchCommand,
  now: () => performance.now(),
  wait: (ms) => new Promise((done) => setTimeout(done, ms)),
  count(result, command, ms, from) {
    noteUse('voice_used', {
      result,
      ...(command ? { command } : {}),
      lang: spoken(),
      engine: from === 'companion' ? 'phone' : voiceEngine(),
      ...(ms === null ? {} : { ms: Math.min(60_000, ms) }),
    });
  },
});

const optionName = (m: Meaning): string =>
  games.find((g) => g.id === m.context.game)?.title ?? inWords(commandNames[m.command]);
const calm = computed(() => playStyle.calmEffects);

/** A question takes the remote: OK on "No" loses nothing. */
const card = ref<HTMLElement | null>(null);
let before: HTMLElement | null = null;
watch(
  () => view.stage,
  (stage, was) => {
    if (stage === 'choosing' || stage === 'confirming') {
      if (was !== 'choosing' && was !== 'confirming')
        before = document.activeElement as HTMLElement | null;
      void nextTick(() =>
        card.value?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }),
      );
    } else if (before) {
      if (before.isConnected) before.focus({ preventScroll: true });
      before = null;
    }
  },
);
function key(e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const typing = (e.target as HTMLElement | null)?.closest?.('input, textarea, select');
  if (e.code === 'KeyV' && !typing) {
    e.preventDefault();
    e.stopPropagation();
    return talkToMoti();
  }
  if (view.stage === 'off') return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    return mine.stop();
  }
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
  const buttons = [...(card.value?.querySelectorAll<HTMLElement>('.answers button') ?? [])];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  if (!step || at < 0) return;
  e.preventDefault();
  e.stopPropagation();
  buttons[Math.max(0, Math.min(buttons.length - 1, at + step))]?.focus({ preventScroll: true });
}
const hidden = (): void => void (document.hidden && mine.stop());
const phone = hearPhone({
  follow: subscribeActiveConnection,
  now: getActiveConnection,
  games: games.map((g) => g.id),
  assistant: mine,
});
watch(spoken, (lang) => phone.speaks(lang), { immediate: true });
onMounted(() => {
  assistant.value = mine;
  window.addEventListener('keydown', key, { capture: true });
  document.addEventListener('visibilitychange', hidden);
});
onBeforeUnmount(() => {
  phone.stop();
  mine.stop();
  earsOpen.value = false;
  if (assistant.value === mine) assistant.value = null;
  window.removeEventListener('keydown', key, { capture: true });
  document.removeEventListener('visibilitychange', hidden);
});
</script>

<template>
  <Transition name="moti">
    <section
      v-if="view.stage !== 'off'"
      ref="card"
      class="moti-card"
      :class="{ calm, trouble: view.trouble }"
      :lang="language"
      :data-stage="view.stage"
      :data-ears="view.ears"
      :aria-modal="view.stage === 'choosing' || view.stage === 'confirming' || undefined"
      role="status"
      aria-live="polite"
      data-testid="moti-card"
    >
      <div class="face" aria-hidden="true">
        <svg viewBox="0 0 80 80">
          <circle class="ring" cx="40" cy="40" r="37" />
          <circle class="head" cx="40" cy="40" r="30" />
          <ellipse class="eye" cx="30" cy="36" rx="4.2" ry="6" />
          <ellipse class="eye" cx="50" cy="36" rx="4.2" ry="6" />
          <path class="mouth" d="M28 48q12 11 24 0" />
        </svg>
      </div>
      <div class="said">
        <p v-if="view.ears" class="mic" data-testid="mic-open">
          <i aria-hidden="true"></i>{{ inWords(assistantWords.listening) }}
        </p>
        <p v-if="view.heard" class="heard" data-testid="moti-heard">“{{ view.heard }}”</p>
        <p v-if="view.words && view.stage !== 'listening'" class="words" data-testid="moti-words">
          {{ inWords(view.words) }}
        </p>
        <p v-if="view.stage === 'listening'" class="hint">{{ inWords(assistantWords.hint) }}</p>
      </div>
      <div v-if="view.stage === 'confirming'" class="answers">
        <button type="button" data-testid="moti-yes" @click="mine.press(true)">
          {{ inWords(assistantWords.yes) }}
        </button>
        <button type="button" data-first data-testid="moti-no" @click="mine.press(false)">
          {{ inWords(assistantWords.no) }}
        </button>
      </div>
      <div v-else-if="view.stage === 'choosing'" class="answers">
        <button
          v-for="(m, i) in view.options"
          :key="i"
          type="button"
          :data-first="i === 0 || undefined"
          :data-testid="`moti-option-${i}`"
          @click="mine.press(m)"
        >
          {{ optionName(m) }}
        </button>
      </div>
      <button
        v-else
        type="button"
        class="close"
        :aria-label="inWords(assistantWords.close)"
        data-testid="moti-close"
        @click="mine.stop()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
      </button>
    </section>
  </Transition>
</template>

<style scoped>
.moti-card {
  --blue: #5b7cfa;
  --coral: #e94b4b;
  --butter: #ffe7a3;
  --navy: #172033;
  --white: #fafaf7;
  position: fixed;
  bottom: calc(max(3vh, env(safe-area-inset-bottom)) + var(--app-buttons, 0px));
  left: 50%;
  /* Under the cursor of the hands (90), over every page and its questions. */
  z-index: 80;
  display: flex;
  gap: clamp(0.7rem, 1.6vw, 1.8rem);
  align-items: center;
  width: max-content;
  max-width: min(92vw, 62rem);
  padding: clamp(0.6rem, 1.3vw, 1.3rem) clamp(0.8rem, 1.8vw, 1.9rem);
  font: 700 clamp(1rem, 1.9vw, 2.1rem) / 1.3 var(--text);
  color: var(--white);
  background: var(--navy);
  border: 2px solid rgb(250 250 247 / 0.16);
  border-radius: 1.4em;
  box-shadow: 0 1rem 3rem rgb(0 0 0 / 0.45);
  transform: translateX(-50%);
}
p {
  margin: 0;
}
.face {
  flex: none;
  width: clamp(2.8rem, 5vw, 5.5rem);
}
.face svg {
  display: block;
  overflow: visible;
}
.head {
  fill: var(--butter);
}
.eye {
  fill: var(--navy);
}
.mouth {
  fill: none;
  stroke: var(--navy);
  stroke-width: 4;
  stroke-linecap: round;
}
.trouble .mouth {
  d: path('M30 51q10 -5 20 0');
}
.ring {
  fill: none;
  stroke: var(--blue);
  stroke-width: 4;
  transform-origin: 40px 40px;
}
[data-ears='true'] .ring {
  stroke: var(--coral);
  animation: breathe 1.6s ease-in-out infinite;
}
.calm .ring {
  animation: none !important;
}
@keyframes breathe {
  50% {
    transform: scale(1.1);
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-ears='true'] .ring {
    animation: none;
  }
}
.said {
  min-width: 0;
}
.mic {
  display: flex;
  gap: 0.5em;
  align-items: center;
}
.mic i {
  width: 0.7em;
  height: 0.7em;
  background: var(--coral);
  border-radius: 50%;
}
.heard {
  color: var(--butter);
}
.hint {
  font-size: max(0.72em, var(--least, 1rem));
  font-weight: 600;
  color: rgb(250 250 247 / 0.82);
}
.answers {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 0.6em;
}
.answers button,
.close {
  font: inherit;
  color: var(--white);
  cursor: pointer;
  background: #33415f;
  border: 0;
  border-radius: 999px;
  outline: 4px solid transparent;
  outline-offset: 3px;
}
.answers button {
  min-width: 4.6em;
  padding: 0.55em 1.1em 0.5em;
}
.answers button:focus-visible,
.close:focus-visible {
  outline-color: #fff;
}
.close {
  flex: none;
  width: 2.5em;
  height: 2.5em;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
}
.close svg {
  width: 45%;
  fill: none;
  stroke: currentcolor;
  stroke-width: 3;
  stroke-linecap: round;
}
.moti-enter-active,
.moti-leave-active {
  transition: opacity 0.16s ease;
}
.moti-enter-from,
.moti-leave-to {
  opacity: 0;
}
@media (max-width: 40rem) {
  .moti-card {
    flex-wrap: wrap;
    width: 94vw;
  }
  .said {
    flex: 1;
  }
  .answers {
    flex: 1 0 100%;
  }
  .answers button {
    flex: 1;
  }
}
</style>
