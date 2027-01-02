<script setup lang="ts">
/**
 * The first screen of an industry or business page: the place itself across the whole screen, the
 * words on its foot, and beneath it the few facts that decide whether to read on. On a phone the
 * picture stands above the words.
 */
import { computed } from 'vue';
import { picture } from '../../media';
import { named } from '../../settings';
import { useSite } from '../../site';

const props = defineProps<{
  title: string;
  lead: string;
  /** By its name in media/: always a concept picture here. */
  image: string;
  alt: string;
  /** Which part of the picture must stay, as in `object-position`. */
  keep?: string;
  /** A figure or a few words, and what they stand for. */
  facts?: readonly (readonly [string, string])[];
}>();
const { ui } = useSite();
const shown = computed(() => picture(props.image));
/** Measures stay on one line. */
const whole = (s: string) => named(s).replace(/(\d) x (\d+)/g, '$1\u00a0x\u00a0$2');
</script>

<template>
  <section class="scene">
    <div class="pic">
      <img
        v-if="shown"
        :src="shown.src"
        :srcset="shown.set"
        sizes="100vw"
        :alt="alt"
        loading="eager"
        fetchpriority="high"
        decoding="async"
        :style="{ objectPosition: keep ?? '50% 40%' }"
      />
    </div>
    <div class="wrap says">
      <h1>{{ named(title) }}</h1>
      <div class="side">
        <p class="lead">{{ named(lead) }}</p>
        <div class="row"><slot /></div>
      </div>
    </div>
    <div class="wrap foot">
      <dl v-if="facts" :style="{ '--n': facts.length }">
        <div v-for="[figure, name] in facts" :key="name">
          <dt>{{ whole(figure) }}</dt>
          <dd>{{ whole(name) }}</dd>
        </div>
      </dl>
      <p v-if="shown" class="concept">{{ ui.concept }}</p>
    </div>
  </section>
</template>

<style scoped>
.scene {
  display: grid;
  grid-template-rows: clamp(560px, 82svh, 940px) auto;
  background: var(--ink);
}
.scene > * {
  grid-column: 1;
}
.pic {
  position: relative;
  grid-row: 1;
  overflow: hidden;
}
img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* From below for the words, from above for the menu. */
.pic::after {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(180deg, rgb(23 32 51 / 78%), rgb(23 32 51 / 56%) 70px, transparent 190px),
    linear-gradient(
      0deg,
      var(--ink) 0%,
      rgb(23 32 51 / 90%) 24%,
      rgb(23 32 51 / 60%) 40%,
      transparent 66%
    );
  content: '';
}
.says {
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 4fr);
  grid-row: 1;
  gap: 24px clamp(32px, 6vw, 110px);
  align-items: end;
  align-self: end;
  padding-bottom: clamp(24px, 2.6vw, 44px);
}
h1 {
  max-width: 13em;
  font-size: clamp(38px, 5vw, 78px);
}
:lang(ta) h1 {
  max-width: 15em;
  font-size: clamp(30px, 3.7vw, 60px);
}
.side {
  display: grid;
  gap: 22px;
}
.lead {
  color: #dbe3ee;
}
.foot {
  grid-row: 2;
  padding-bottom: clamp(28px, 3vw, 48px);
}
dl {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
dl div {
  display: grid;
  gap: 4px;
  align-content: start;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
dt {
  overflow-wrap: anywhere;
  font: 500 clamp(22px, 2vw, 32px) / 1.15 var(--head);
  letter-spacing: -0.02em;
}
:lang(ta) dt {
  font-size: clamp(19px, 1.5vw, 24px);
  letter-spacing: 0;
  line-height: 1.35;
}
dd {
  max-width: 32ch;
  color: var(--mute);
  font-size: 16px;
  line-height: 1.45;
}
.concept {
  margin-top: 18px;
  color: var(--mute);
  font-size: 14px;
}
@media (max-width: 1100px) {
  .scene {
    grid-template-rows: auto auto auto;
  }
  .pic {
    height: auto;
    aspect-ratio: 5 / 4;
  }
  .pic::after {
    background:
      linear-gradient(180deg, rgb(23 32 51 / 72%), transparent 110px),
      linear-gradient(0deg, var(--ink) 0%, transparent 30%);
  }
  .says {
    grid-row: 2;
    grid-template-columns: minmax(0, 1fr);
    margin-top: -22px;
  }
  .foot {
    grid-row: 3;
  }
}
@media (min-width: 621px) and (max-width: 1100px) {
  .pic {
    aspect-ratio: 16 / 9;
  }
}
@media (max-width: 760px) {
  dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 18px;
  }
}
@media (max-width: 620px) {
  dt {
    font-size: 20px;
  }
  dd {
    font-size: 15px;
  }
}
</style>
