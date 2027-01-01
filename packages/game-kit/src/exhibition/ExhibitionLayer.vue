<script setup lang="ts">
/** The strip under a game in a hall: the event, what a visitor does next, and today's best. */
import { computed } from 'vue';
import type { SessionPhase } from '@mp/motion-core';
import type { DirectorView } from './director';
import { exhibition } from './store';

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
  scoreName: string;
  keyboard: boolean;
  /** The game is started from its own screens, with a hand. */
  handMenu?: boolean;
}>();

const PLACE = ['', 'Best of the day!', 'Second best today!', 'Third best today!'];
const placeText = computed(() =>
  props.place === null ? '' : (PLACE[props.place] ?? `Number ${props.place} today!`),
);
const say = computed(() => {
  if (props.view.mode === 'goodbye') return 'Thank you for playing! Next player, please.';
  if (props.view.resetIn !== null) return `Come back within ${props.view.resetIn} seconds`;
  if (props.phase === 'finished' && placeText.value) return placeText.value;
  if (props.phase === 'playing' || props.phase === 'countdown') return '';
  if (props.present && props.hint) return props.hint;
  if (props.handMenu)
    return props.present
      ? 'Move your hands to begin'
      : 'Step in front of the camera and lift your hands';
  if (props.keyboard) return 'Press Enter to play';
  return props.present
    ? 'Raise one hand high to play'
    : 'Step in front of the camera and raise one hand';
});
</script>

<template>
  <aside class="show-strip" data-testid="show-strip" :data-mode="view.mode">
    <div class="event">
      <img v-if="exhibition.logo" :src="exhibition.logo" alt="" />
      <strong data-testid="event-name">{{ exhibition.eventName || 'MotionPlay' }}</strong>
    </div>
    <p class="say" role="status" data-testid="show-say">{{ say }}</p>
    <p v-if="exhibition.showBest && best.length" class="best" data-testid="show-best">
      Today’s best <b>{{ best[0] }}</b> <small>{{ scoreName }}</small>
    </p>
  </aside>
  <section v-if="view.mode === 'goodbye' && !held" class="goodbye" data-testid="goodbye">
    <h1>Thank you for playing!</h1>
    <p v-if="placeText">{{ placeText }}</p>
    <ol v-if="exhibition.showBest && best.length" aria-label="Today’s best scores">
      <li v-for="(b, i) in best" :key="i" :class="{ mine: place === i + 1 }">{{ b }}</li>
    </ol>
    <p>Next player, please step in.</p>
  </section>
  <section v-if="held" class="goodbye held" role="alert" data-testid="show-held">
    <h1>One moment, please</h1>
    <p>The game is paused.</p>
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
.held {
  background: rgb(8 6 32 / 0.94);
}
</style>
