<script setup lang="ts">
/** The strip under a game in a hall: the event, what a visitor does next, and today's best. */
import { computed, nextTick, ref, watch } from 'vue';
import type { SessionPhase } from '@mp/motion-core';
import { BRAND } from '../brand';
import { t } from '../i18n';
import type { DirectorView } from './director';
import { studio } from '../venue/store';
import { exhibition, inStudio } from './store';

const props = defineProps<{
  view: DirectorView;
  phase: SessionPhase;
  /** Somebody stands in the picture. */
  present: boolean;
  /** What the camera needs right now, or ''. */
  hint: string;
  held: boolean;
  best: readonly number[];
  place: number | null;
  /** What the last round brought. */
  score: number | null;
  scoreName: string;
  keyboard: boolean;
  /** The game is started from its own screens, with a hand. */
  handMenu?: boolean;
}>();
const emit = defineEmits<{ goOn: []; nextVisitor: [] }>();

const name = computed(
  () => (inStudio() && studio.studioName) || exhibition.eventName || BRAND.name,
);
const PLACES = ['show.place1', 'show.place2', 'show.place3'] as const;
const placeText = computed(() => {
  if (props.place === null) return '';
  const key = PLACES[props.place - 1];
  return key ? t(key) : t('show.placeN', { place: props.place });
});
const say = computed(() => {
  const { view, phase } = props;
  const playing = phase === 'playing' || phase === 'countdown';
  if (view.mode === 'goodbye') return t('show.thanksNext');
  if (view.resetIn !== null) return t('show.comeBack', { seconds: view.resetIn });
  if (view.closing) return playing || phase === 'paused' ? t('show.lastRound') : t('show.timeUp');
  if (phase === 'finished' && placeText.value) return placeText.value;
  if (playing) return '';
  if (props.present && props.hint) return props.hint;
  if (props.handMenu) return t(props.present ? 'show.moveHands' : 'show.liftHands');
  if (props.keyboard) return t('show.enter');
  return t(props.present ? 'show.hand' : 'show.step');
});

/** The organiser's screen covers the menu, so its own button has the remote at once. */
const goOnButton = ref<HTMLButtonElement | null>(null);
const takeFocus = (): void => void nextTick(() => goOnButton.value?.focus({ preventScroll: true }));
watch(
  () => props.held,
  (held) => held && takeFocus(),
  { immediate: true },
);
/** A tap beside the buttons takes the ring away; the next key of the remote must find it again. */
function onFocusOut(e: FocusEvent): void {
  if (props.held && !e.relatedTarget) takeFocus();
}
</script>

<template>
  <aside class="show-strip" data-testid="show-strip" :data-mode="view.mode">
    <div class="event">
      <img v-if="exhibition.logo" :src="exhibition.logo" alt="" />
      <strong data-testid="event-name">{{ name }}</strong>
    </div>
    <p class="say" role="status" data-testid="show-say">{{ say }}</p>
    <p v-if="exhibition.showBest && best.length" class="best" data-testid="show-best">
      {{ t('show.best') }} <b>{{ best[0] }}</b> <small>{{ scoreName }}</small>
    </p>
  </aside>
  <section v-if="view.mode === 'goodbye' && !held" class="goodbye" data-testid="goodbye">
    <h1>{{ t('show.thanks') }}</h1>
    <p v-if="score !== null" class="own" data-testid="own-score">
      {{ t('show.yourScore') }} <b>{{ score }}</b> <small>{{ scoreName }}</small>
    </p>
    <p v-if="placeText">{{ placeText }}</p>
    <ol v-if="exhibition.showBest && best.length" :aria-label="t('show.bestScores')">
      <li v-for="(b, i) in best" :key="i" :class="{ mine: place === i + 1 }">{{ b }}</li>
    </ol>
    <p>{{ t('show.next') }}</p>
  </section>
  <section
    v-if="held"
    class="goodbye held"
    role="alertdialog"
    :aria-label="t('show.held')"
    data-testid="show-held"
    @focusout="onFocusOut"
  >
    <h1>{{ t('show.held') }}</h1>
    <p>{{ t('show.heldNote') }}</p>
    <div class="held-buttons">
      <button
        ref="goOnButton"
        type="button"
        class="main"
        data-testid="held-go-on"
        @click="emit('goOn')"
      >
        {{ t('menu.goOn') }}
      </button>
      <button type="button" data-testid="held-next-visitor" @click="emit('nextVisitor')">
        {{ t('menu.nextVisitor') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.show-strip {
  position: fixed;
  inset: auto 0 0;
  z-index: 8;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 1.5vw;
  height: var(--show-strip);
  padding: 0 2.4vw;
  font: 700 min(3.2vh, 2vw) / 1.15 var(--text);
  color: var(--ink);
  background: #12103a;
}
.event {
  display: flex;
  align-items: center;
  gap: 0.6em;
  min-width: 0;
}
.event img {
  max-width: 18vw;
  max-height: calc(var(--show-strip) * 0.72);
}
.event strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.say {
  margin: 0;
  font-size: 1.12em;
  text-align: center;
  color: #ffd23f;
}
.best {
  margin: 0;
  text-align: right;
  white-space: nowrap;
}
.best b {
  font-family: var(--display);
  font-size: 1.3em;
}
.goodbye {
  position: absolute;
  inset: 0;
  z-index: 7;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 2.4vh;
  font: 700 min(4.4vh, 3vw) / 1.2 var(--text);
  text-align: center;
  background: rgb(8 6 32 / 0.84);
}
.goodbye h1 {
  margin: 0;
  font: 800 min(11vh, 6.4vw) / 1 var(--display);
}
.goodbye p {
  margin: 0;
}
.goodbye ol {
  display: flex;
  gap: 1.4vw;
  margin: 0;
  padding: 0;
  list-style-position: inside;
}
.goodbye li {
  padding: 0.3em 0.8em;
  background: rgb(255 255 255 / 0.12);
  border-radius: 0.6em;
}
.goodbye li.mine {
  color: #1c0b3d;
  background: #ffd23f;
}
.own b {
  font: 800 1.9em / 1 var(--display);
  color: #ffd23f;
}
.held {
  background: rgb(8 6 32 / 0.94);
}
.held-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2vw;
  margin-top: 2vh;
}
.held button {
  padding: 0.5em 1.4em 0.42em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.16);
  border: 0;
  border-radius: 999px;
}
.held button.main {
  color: #1c0b3d;
  background: #ffd23f;
}
.held button:focus-visible {
  outline: 4px solid #fff;
  outline-offset: 4px;
}
/* Held upright: two lines in the strip, and words as wide as the screen allows. */
@media (orientation: portrait) {
  .show-strip {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.2em 3vw;
    align-content: center;
    font-size: min(2vh, 3.9vw);
  }
  .show-strip .say {
    grid-row: 2;
    grid-column: 1 / -1;
  }
  .goodbye {
    font-size: min(2.8vh, 5vw);
  }
  .goodbye h1 {
    font-size: min(6vh, 9vw);
  }
  .goodbye ol {
    flex-wrap: wrap;
    justify-content: center;
    gap: 1vh 2vw;
  }
}
</style>
