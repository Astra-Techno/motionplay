<script setup lang="ts">
/** The games over the whole screen, run by the visitor's body, by keys, or by touch. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { liveAct } from '../../body/live';
import { useCamera } from '../../body/useCamera';
import { experiences } from '../../content/experiences';
import { experiencePath, filmOf, posterOf, shownIds } from '../../experiences';
import { MovePage, type Wish } from '../../lib/movePage';
import { useSite } from '../site';
import CameraHelp from './CameraHelp.vue';
import DrawnPlayer from './DrawnPlayer.vue';
import WholeScreen from './WholeScreen.vue';

const props = defineProps<{ moves: boolean }>();
const emit = defineEmits<{ leave: [] }>();
const { t, ui, to, words } = useSite();
const about = words(experiences);
const router = useRouter();
const camera = useCamera();
const at = ref(0);
const opened = ref(false);
const hold = ref(0);
const side = ref<-1 | 0 | 1>(0);
/** Where the next picture comes from. */
const from = ref<'left' | 'right'>('right');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const page = new MovePage();
/** Each one is a film here, so a game without one is left out. */
const many = shownIds.length;
const id = computed(() => shownIds[at.value]!);
const watch = computed(() => camera.watch.value);
const live = () => (watch.value ? liveAct(watch.value.state) : null);
const hint = ref<keyof typeof t.value.camera.hint>('no_body');
let frame = 0;
let last = 0;

function act(wish: Wish) {
  if (wish === 'back') opened.value = false;
  else if (wish === 'open') opened.value = true;
  else {
    from.value = wish === 'next' ? 'right' : 'left';
    at.value = (at.value + (wish === 'next' ? 1 : many - 1)) % many;
  }
}
function run(now: number) {
  frame = requestAnimationFrame(run);
  const dt = last ? Math.min(0.2, (now - last) / 1000) : 0;
  last = now;
  const s = watch.value?.state;
  if (!s) return void (hold.value = side.value = 0);
  hint.value = s.hint;
  const wish = page.advance(dt, {
    here: s.hint === 'ok',
    aside: Math.abs(s.lean) * 1.6 > Math.abs(s.sideways) ? s.lean * 1.6 : s.sideways,
    hands: s.bothRaised ? 2 : s.raised ? 1 : 0,
  });
  hold.value = page.hold;
  side.value = page.side;
  if (wish) act(wish);
}
const keys: Readonly<Record<string, Wish>> = {
  ArrowRight: 'next',
  ArrowLeft: 'previous',
  ArrowUp: 'open',
  ArrowDown: 'back',
  Enter: 'open',
};
function key(e: KeyboardEvent) {
  const wish = keys[e.key];
  // Enter on a button presses that button.
  if (!wish || camera.trouble.value) return;
  if (e.key === 'Enter' && (e.target as HTMLElement).closest('button, a')) return;
  act(wish);
  e.preventDefault();
}
/** Escape goes back one step, the button leaves at once. */
const leave = (byKey: boolean) => (byKey && opened.value ? act('back') : emit('leave'));

// A finger does the same as a lean.
let touch: { x: number; y: number } | null = null;
const down = (e: PointerEvent) => (touch = { x: e.clientX, y: e.clientY });
function up(e: PointerEvent) {
  if (!touch) return;
  const dx = e.clientX - touch.x;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - touch.y))
    act(dx < 0 ? 'next' : 'previous');
  touch = null;
}
function read() {
  emit('leave');
  void router.push(to(experiencePath(id.value)));
}
function without() {
  camera.trouble.value = null;
}
onMounted(() => {
  document.addEventListener('keydown', key);
  frame = requestAnimationFrame(run);
  if (props.moves) void camera.start();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', key);
  cancelAnimationFrame(frame);
});
const tells = computed(() => {
  if (camera.state.value === 'starting') return t.value.camera.starting;
  if (!watch.value) return t.value.gestures.keys;
  if (hint.value !== 'ok') return t.value.camera.hint[hint.value];
  return opened.value ? t.value.gestures.both : t.value.gestures.lean;
});
</script>

<template>
  <WholeScreen
    class="move"
    :label="t.gestures.title"
    data-testid="move-mode"
    :data-game="id"
    :data-open="opened"
    @leave="leave"
    @pointerdown="down"
    @pointerup="up"
    @pointercancel="touch = null"
  >
    <Transition :name="from">
      <div :key="id" class="film" :class="{ opened }">
        <video
          :src="calm ? undefined : filmOf(id)"
          :poster="posterOf(id).src"
          muted
          autoplay
          loop
          playsinline
          disablepictureinpicture
          aria-hidden="true"
          tabindex="-1"
        ></video>
      </div>
    </Transition>
    <div class="shade" :class="{ opened }"></div>

    <div class="text" :class="{ opened }">
      <div aria-live="polite">
        <p class="count">{{ at + 1 }} / {{ many }}</p>
        <h2>{{ ui.experience[id].name }}</h2>
        <p class="lead">{{ opened ? about[id].about : ui.experience[id].line }}</p>
      </div>
      <template v-if="opened">
        <dl class="rules">
          <div>
            <dt>{{ t.gestures.play }}</dt>
            <dd>{{ about[id].how }}</dd>
          </div>
          <div>
            <dt>{{ t.gestures.places }}</dt>
            <dd>{{ about[id].places }}</dd>
          </div>
        </dl>
        <div class="row">
          <button class="btn" type="button" @click="read">{{ t.gestures.page }}</button>
          <button class="btn line" type="button" @click="act('back')">{{ t.gestures.back }}</button>
        </div>
      </template>
      <button v-else class="btn" type="button" @click="act('open')">{{ t.gestures.open }}</button>
    </div>

    <div class="foot">
      <div class="me">
        <DrawnPlayer :live="watch ? live : undefined" :act="opened ? 'both' : 'lean'" />
      </div>
      <div class="tells">
        <p role="status">{{ tells }}</p>
        <i class="hold" :class="{ on: hold > 0 }"
          ><b :style="{ transform: `scaleX(${hold})` }"></b
        ></i>
      </div>
      <div class="turn">
        <button
          type="button"
          :class="{ lit: side < 0 }"
          :aria-label="t.gestures.previous"
          @click="act('previous')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4M11 5l-7 7 7 7" /></svg>
        </button>
        <button
          type="button"
          :class="{ lit: side > 0 }"
          :aria-label="t.gestures.next"
          @click="act('next')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7" /></svg>
        </button>
      </div>
    </div>
    <CameraHelp
      v-if="camera.trouble.value"
      :trouble="camera.trouble.value"
      :without="t.gestures.without"
      @retry="camera.start()"
      @without="without"
    />
  </WholeScreen>
</template>

<style scoped>
.move {
  touch-action: pan-y;
}
.film {
  position: absolute;
  inset: 0;
  transition:
    transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1),
    opacity 0.5s;
}
.film video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.film.opened {
  transform: scale(1.04);
}
:is(.right-enter-from, .left-leave-to) {
  opacity: 0;
  transform: translateX(9%);
}
:is(.left-enter-from, .right-leave-to) {
  opacity: 0;
  transform: translateX(-9%);
}
.shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    78deg,
    rgb(23 32 51 / 92%) 8%,
    rgb(23 32 51 / 62%) 36%,
    rgb(23 32 51 / 0%) 68%
  );
}
.shade::after {
  position: absolute;
  inset: auto 0 0;
  height: 150px;
  background: rgb(23 32 51 / 86%);
  content: '';
}
.shade.opened {
  background: rgb(23 32 51 / 86%);
}
.text {
  position: absolute;
  bottom: 190px;
  left: var(--gap);
  z-index: 3;
  display: grid;
  gap: 26px;
  justify-items: start;
  width: min(680px, 100% - 2 * var(--gap));
}
.text h2 {
  font-size: clamp(38px, 6vw, 92px);
}
:lang(ta) .text h2 {
  font-size: clamp(36px, 5.6vw, 84px);
}
.text .lead {
  margin-top: 14px;
  color: #e6ebf3;
}
.count {
  margin-bottom: 12px;
  font-weight: 600;
}
.text :is(dl, .row) {
  width: 100%;
}
dt {
  color: var(--mute);
  font-size: 15px;
}
.foot {
  position: absolute;
  inset: auto 0 0;
  z-index: 4;
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr) auto;
  gap: 24px;
  align-items: center;
  height: 150px;
  padding-inline: var(--gap);
}
.me {
  height: 126px;
}
.tells {
  display: grid;
  gap: 12px;
  font: 600 clamp(17px, 1.5vw, 23px) / 1.35 var(--head);
}
.hold {
  width: min(100%, 320px);
  height: 6px;
  background: rgb(255 255 255 / 16%);
  opacity: 0;
}
.hold.on {
  opacity: 1;
}
.hold b {
  display: block;
  height: 100%;
  background: var(--sky);
  transform-origin: left;
}
.turn {
  display: flex;
  gap: 10px;
}
.turn button {
  width: 60px;
  height: 60px;
  padding: 16px;
  border: 1px solid rgb(255 255 255 / 42%);
  border-radius: var(--round);
  background: transparent;
  color: #fff;
  cursor: pointer;
}
.turn button:hover {
  border-color: #fff;
}
.turn .lit {
  border-color: #fff;
  background: #fff;
  color: var(--ink);
}
svg {
  fill: none;
}
.turn svg {
  stroke: currentcolor;
  stroke-width: 2.2;
}
@media (max-width: 760px) {
  .film {
    inset: 0 0 auto;
    aspect-ratio: 4 / 5;
    max-height: 62dvh;
  }
  .shade {
    background: linear-gradient(rgb(23 32 51 / 20%) 24%, var(--ink) 56dvh);
  }
  .text {
    bottom: 170px;
    gap: 20px;
  }
  .foot {
    grid-template-columns: 62px minmax(0, 1fr) auto;
    gap: 14px;
    height: 132px;
  }
  .me {
    height: 84px;
  }
  .turn button {
    width: 52px;
    height: 52px;
    padding: 13px;
  }
  .tells {
    font-size: 16px;
  }
}
/* A phone held sideways. */
@media (max-height: 520px) {
  .text {
    bottom: 100px;
    gap: 12px;
  }
  .text h2 {
    font-size: 34px;
  }
  .text dl {
    display: none;
  }
  .foot,
  .shade::after {
    height: 88px;
  }
  .me {
    height: 78px;
  }
}
</style>
