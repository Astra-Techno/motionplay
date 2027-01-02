<script setup lang="ts">
/** The question at the foot of the screen: may this visit be counted? Both answers weigh the same. */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import type { Local } from '../i18n';
import { useSite } from '../site';
import { asking, opener } from './base';
import { kept, refused } from './choice';
import { choose } from './start';

const text: Local<{
  title: string;
  ask: string;
  now: Record<'yes' | 'no', string>;
  signal: string;
  more: string;
  yes: string;
  no: string;
  close: string;
}> = {
  en: {
    title: 'May we count your visit?',
    ask: 'Google Analytics would tell us which pages help. No advertising, and nothing that you type.',
    now: { yes: 'At the moment you allow it.', no: 'At the moment nothing is counted.' },
    signal: 'Your browser asks websites not to follow you. So nothing is counted here.',
    more: 'Privacy policy',
    yes: 'Allow',
    no: 'No thanks',
    close: 'Close',
  },
  ta: {
    title: 'உங்கள் வருகையைக் கணக்கிடலாமா?',
    ask: 'எந்தப் பக்கங்கள் உதவுகின்றன என்பதை Google Analytics எங்களுக்குக் காட்டும். விளம்பரம் இல்லை; நீங்கள் எழுதும் எதுவும் அனுப்பப்படாது.',
    now: {
      yes: 'இப்போது அனுமதித்திருக்கிறீர்கள்.',
      no: 'இப்போது எதுவும் கணக்கிடப்படுவதில்லை.',
    },
    signal:
      'உங்களைப் பின்தொடர வேண்டாம் என்று உங்கள் உலாவி இணையதளங்களைக் கேட்கிறது. எனவே இங்கு எதுவும் கணக்கிடப்படுவதில்லை.',
    more: 'தனியுரிமைக் கொள்கை',
    yes: 'அனுமதிக்கிறேன்',
    no: 'வேண்டாம்',
    close: 'மூட',
  },
};
const { to, words } = useSite();
const t = words(text);
const said = kept();
const signal = refused();
const bar = ref<HTMLElement | null>(null);

/** Opened from the foot of the page: the focus goes along, and Escape leaves everything as it is. */
watch(
  opener,
  async (from) => {
    if (!from) return;
    look();
    await nextTick();
    bar.value?.focus();
  },
  { immediate: true, flush: 'post' },
);
function leave() {
  const from = opener.value;
  if (!from) return;
  opener.value = null;
  asking.value = false;
  from.focus({ preventScroll: true });
}
/**
 * It never comes up over a button of the page: where one stands in its place, on a small phone for
 * example, it waits until the visitor has read on.
 */
const clear = ref(false);
function look() {
  if (!bar.value || clear.value) return;
  const top = innerHeight - bar.value.offsetHeight;
  clear.value =
    Boolean(opener.value) ||
    scrollY > innerHeight * 0.75 ||
    ![...document.querySelectorAll('main .btn')].some((b) => {
      const at = b.getBoundingClientRect();
      return at.height > 0 && at.top < innerHeight && at.bottom > top;
    });
}
// The next page has its buttons elsewhere.
const route = useRoute();
watch(
  () => route.path,
  async () => {
    clear.value = false;
    await nextTick();
    requestAnimationFrame(look);
  },
);
/** The foot of the page and whatever has the focus stay in sight above the bar. */
let size: ResizeObserver | undefined;
const room = document.documentElement.style;
onMounted(() => {
  addEventListener('scroll', look, { passive: true });
  look();
  size = new ResizeObserver(() => {
    room.setProperty('--asked', `${bar.value?.offsetHeight ?? 0}px`);
  });
  size.observe(bar.value!);
  document.documentElement.classList.add('asked');
});
onBeforeUnmount(() => {
  size?.disconnect();
  removeEventListener('scroll', look);
  room.removeProperty('--asked');
  document.documentElement.classList.remove('asked');
});
</script>

<template>
  <section
    ref="bar"
    class="ask on-white no-print"
    :class="{ waits: !clear }"
    tabindex="-1"
    aria-labelledby="ask-title"
    data-testid="ask"
    @keydown.esc="leave"
  >
    <div class="wrap inside">
      <div>
        <h2 id="ask-title">{{ t.title }}</h2>
        <p>
          {{ signal ? t.signal : t.ask }}
          <template v-if="said && !signal">{{ t.now[said] }} </template>
          <RouterLink :to="to('/privacy/#statistics')">{{ t.more }}</RouterLink>
        </p>
      </div>
      <div v-if="signal" class="answers one">
        <button class="btn line" type="button" @click="leave">{{ t.close }}</button>
      </div>
      <div v-else class="answers">
        <button class="btn line" type="button" data-testid="ask-no" @click="choose('no')">
          {{ t.no }}
        </button>
        <button class="btn line" type="button" data-testid="ask-yes" @click="choose('yes')">
          {{ t.yes }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ask {
  position: fixed;
  inset: auto 0 0;
  z-index: 50;
  padding-block: 14px max(14px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--line-light);
  font-size: 15px;
  line-height: 1.45;
}
/* Out of sight and out of the keyboard's way, but as high as it will be. */
.waits {
  visibility: hidden;
}
.ask:focus {
  outline-offset: -4px;
}
.inside {
  display: flex;
  gap: 14px 48px;
  align-items: center;
  justify-content: space-between;
}
h2,
:lang(ta) h2 {
  margin-bottom: 2px;
  font: 600 16px/1.35 var(--body);
  letter-spacing: 0;
}
p {
  max-width: 92ch;
  text-wrap: wrap;
  color: var(--mute);
}
p a {
  color: var(--text);
  white-space: nowrap;
  text-underline-offset: 3px;
}
.answers {
  display: grid;
  flex: none;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.answers.one {
  grid-template-columns: auto;
}
.btn {
  min-height: 44px;
  padding: 9px 22px;
  font-size: 15px;
}
@media (max-width: 760px) {
  .ask {
    padding-top: 12px;
    font-size: 14px;
  }
  .inside {
    display: grid;
    gap: 10px;
    justify-content: stretch;
  }
}
</style>
<style>
html.asked {
  scroll-padding-bottom: calc(var(--asked, 0px) + 16px);
}
html.asked body {
  padding-bottom: var(--asked, 0px);
}
</style>
