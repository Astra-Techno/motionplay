<script setup lang="ts">
/** Every screen of the studio over the canvas; hands, fingers and a TV remote all reach them. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRemoteRows } from '@mp/game-kit';
import { act, settings, view, type Screen } from './state';
import EventScreen from './ui/EventScreen.vue';
import FinishScreen from './ui/FinishScreen.vue';
import GalleryScreen from './ui/GalleryScreen.vue';
import HandMarks from './ui/HandMarks.vue';
import MenuView from './ui/MenuView.vue';
import ModesScreen from './ui/ModesScreen.vue';
import ReachScreen from './ui/ReachScreen.vue';
import SettingsScreen from './ui/SettingsScreen.vue';
import ShowLayer from './ui/ShowLayer.vue';
import StudioView from './ui/StudioView.vue';
import SymmetryGuides from './ui/SymmetryGuides.vue';
import TourScreen from './ui/TourScreen.vue';
import WelcomeScreen from './ui/WelcomeScreen.vue';
import { flow } from './ui/flow';
import { followSaver } from './ui/saver';
import './ui/pw.css';

const props = defineProps<{ phase: string; source: string }>();
const emit = defineEmits<{ start: []; leave: []; preview: [el: HTMLElement | null] }>();

flow.camera = props.source === 'webcam' || props.source === 'phone';
followSaver();

const root = ref<HTMLElement | null>(null);
const hands = ref<InstanceType<typeof HandMarks> | null>(null);
/** Where Moti's words stand in nobody's way. */
const talks: readonly Screen[] = ['welcome', 'create', 'tutorial', 'finish'];
const paints = computed(() => view.screen === 'create' || view.screen === 'tutorial');

// The kit's round runs while somebody paints: it guards the camera, the sleep of the screen and
// the hall's organiser. This experience itself has no clock.
watch(
  () => [paints.value, props.phase] as const,
  ([on, phase]) => {
    if (on && (phase === 'ready' || phase === 'finished')) emit('start');
  },
  { immediate: true },
);

const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
const onKey = (e: KeyboardEvent): void => {
  if (e.key.startsWith('Arrow')) flow.remote = true;
};
const onPointer = (): void => void (flow.remote = false);
onMounted(() => {
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', onPointer, true);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true);
  window.removeEventListener('pointerdown', onPointer, true);
});
/** What fades away can't be chosen any more, by nobody. */
function retire(el: Element): void {
  (el as HTMLElement).inert = true;
  for (const b of el.querySelectorAll('[data-row], [data-primary], [data-hand]'))
    for (const name of ['data-row', 'data-primary', 'data-hand']) b.removeAttribute(name);
}
// A new screen under a resting hand must not choose anything by itself.
watch(
  () => [view.screen, view.panel] as const,
  ([screen, panel], [before, was]) => {
    hands.value?.rest(screen === before && was && panel ? 350 : 700);
    if (flow.remote && (screen !== before || !was !== !panel))
      void nextTick(() => remote.focusPrimary());
  },
);
</script>

<template>
  <div
    ref="root"
    class="pw"
    :class="{
      calm: settings.calmMotion,
      contrast: settings.contrast,
      fewer: settings.fewerEffects,
    }"
    :lang="settings.language"
    :data-screen="view.screen"
  >
    <SymmetryGuides v-if="paints" />
    <Transition name="pw-fade" @before-leave="retire">
      <WelcomeScreen v-if="view.screen === 'welcome'" @leave="emit('leave')" />
      <ModesScreen v-else-if="view.screen === 'modes'" />
      <ReachScreen v-else-if="view.screen === 'reach'" @preview="(el) => emit('preview', el)" />
      <FinishScreen v-else-if="view.screen === 'finish'" @ready="hands?.rest(500)" />
      <GalleryScreen v-else-if="view.screen === 'gallery'" />
      <SettingsScreen v-else-if="view.screen === 'settings'" />
      <EventScreen v-else-if="view.screen === 'event'" />
    </Transition>
    <template v-if="paints">
      <Transition name="pw-fade" @before-leave="retire">
        <MenuView v-if="view.panel" @leave="emit('leave')" />
      </Transition>
      <StudioView />
      <TourScreen v-if="view.screen === 'tutorial'" />
    </template>
    <ShowLayer v-if="view.show.on" />
    <Transition name="pw-fade">
      <p
        v-if="view.moti && !view.panel && talks.includes(view.screen)"
        class="moti"
        data-testid="pw-moti-line"
      >
        <i aria-hidden="true"></i>{{ view.moti }}
      </p>
    </Transition>
    <HandMarks ref="hands" :root="root" :hidden="view.film.state === 'making'" />
    <button hidden type="button" data-testid="pw-close-menu" @click="act.closeMenu()"></button>
  </div>
</template>

<style scoped>
.moti {
  position: absolute;
  bottom: calc(var(--edge) * 1.3);
  left: calc(var(--edge) * 1.3);
  display: flex;
  align-items: center;
  gap: 0.7em;
  max-width: 34%;
  text-shadow: 0 1px 10px rgb(0 0 0 / 0.9);
}
.moti i {
  flex: none;
  width: 1.5em;
  height: 1.5em;
  background: radial-gradient(circle at 36% 32%, #fff, #ffe6a8 32%, #e9a23b 74%);
  border-radius: 50%;
  box-shadow: 0 0 1.1em rgb(255 200 100 / 0.75);
}
[data-screen='welcome'] .moti,
[data-screen='finish'] .moti {
  top: calc(var(--edge) * 1.4 + var(--u) * 3.4);
  right: calc(var(--edge) * 1.3);
  bottom: auto;
  left: auto;
}
@media (orientation: portrait) {
  .moti {
    top: calc(var(--edge) * 1.3);
    bottom: auto;
    max-width: 68%;
  }
}
</style>
