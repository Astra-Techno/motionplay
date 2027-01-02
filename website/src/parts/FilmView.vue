<script setup lang="ts">
/**
 * A silent film that plays while it is on the screen. It loads only when it comes near, never with
 * reduced motion or a data saver, and can always be stopped. The first one of a page waits until the
 * page itself is there.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { uprightScreen, type Picture } from '../media';
import { useSite } from '../site';

const props = withDefaults(
  defineProps<{
    src?: string;
    poster?: Picture;
    alt: string;
    shape?: string;
    first?: boolean;
    sizes?: string;
    /** Fills its parent, which has a place of its own. */
    fill?: boolean;
    /** Another picture for narrow upright screens (`uprightScreen`). */
    tall?: Picture;
    /** Seconds. A film's end melts into its first pictures; it begins after them, on a clean one. */
    begin?: number;
  }>(),
  {
    src: undefined,
    poster: undefined,
    shape: '16 / 9',
    sizes: '100vw',
    tall: undefined,
    begin: 0.65,
  },
);
const { ui } = useSite();
const box = ref<HTMLElement | null>(null);
const video = ref<HTMLVideoElement | null>(null);
const load = ref(false);
const playing = ref(false);
const moving = ref(false);
let near = false;
let stopped = false;
let watcher: IntersectionObserver | null = null;

function go() {
  if (near && !stopped) void video.value?.play().catch(() => undefined);
  else video.value?.pause();
}
function toggle() {
  load.value = true;
  stopped = playing.value;
  near = true;
  requestAnimationFrame(go);
}
onMounted(async () => {
  if (props.first && document.readyState !== 'complete')
    await new Promise((there) => addEventListener('load', there, { once: true }));
  if (!box.value) return;
  const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  stopped = Boolean(saver) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  watcher = new IntersectionObserver(
    ([e]) => {
      near = e!.isIntersecting;
      if (near && !stopped) load.value = true;
      requestAnimationFrame(go);
    },
    { threshold: 0.25 },
  );
  watcher.observe(box.value);
});
watch(
  () => props.src,
  () => {
    moving.value = false;
    requestAnimationFrame(go);
  },
);
onBeforeUnmount(() => watcher?.disconnect());
</script>

<template>
  <div ref="box" class="film" :class="{ fill }" :style="fill ? undefined : { aspectRatio: shape }">
    <picture v-if="poster">
      <source v-if="tall" :media="uprightScreen" :srcset="tall.src" />
      <img
        :src="poster.src"
        :srcset="poster.set"
        :sizes="sizes"
        :alt="alt"
        :loading="first ? 'eager' : 'lazy'"
        :fetchpriority="first ? 'high' : undefined"
        decoding="async"
    /></picture>
    <video
      v-if="src"
      ref="video"
      :src="load ? src : undefined"
      :class="{ on: moving }"
      muted
      loop
      playsinline
      preload="none"
      disablepictureinpicture
      aria-hidden="true"
      tabindex="-1"
      @play="playing = true"
      @pause="playing = false"
      @loadedmetadata="($event.target as HTMLVideoElement).currentTime = begin"
      @timeupdate="moving ||= ($event.target as HTMLVideoElement).currentTime > begin + 0.2"
    ></video>
    <button
      v-if="src"
      type="button"
      :aria-label="playing ? ui.film.pause : ui.film.play"
      @click="toggle"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path :d="playing ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z'" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.film {
  position: relative;
  overflow: hidden;
  background: var(--deep);
}
.fill {
  position: absolute;
  inset: 0;
}
:is(img, video) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
video {
  opacity: 0;
  transition: opacity 0.4s;
}
.on {
  opacity: 1;
}
button {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 2;
  width: 44px;
  height: 44px;
  padding: 11px;
  border: 0;
  border-radius: var(--round);
  background: rgb(23 32 51 / 72%);
  color: #fff;
  cursor: pointer;
}
button:hover {
  background: var(--ink);
}
svg {
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.4;
  stroke-linejoin: round;
}
</style>
