<script setup lang="ts">
/** Logo, menu and the two buttons. On a computer the two large entries open a panel beneath. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { experienceIds, experiencePath, posterOf, shown as seen } from '../experiences';
import { langs, languages } from '../i18n';
import { picture } from '../media';
import { remembered, signedInBefore } from '../account/before';
import {
  accountPath,
  contactPath,
  partnerIds,
  partnerPath,
  solutionIds,
  solutionPath,
  type PartnerId,
} from '../nav';
import { hasDrawnName, settings } from '../settings';
import { useSite } from '../site';
import BrandMark from './BrandMark.vue';

const { ui, to, as, lang } = useSite();
const route = useRoute();
type Panel = 'solutions' | 'experiences' | 'business';
const open = ref<Panel | null>(null);
const folded = ref(false);
const solid = ref(false);
const bar = ref<HTMLElement | null>(null);
const shown = ref<string>('');

const small = (name: string) => picture(name)?.small ?? picture(name)?.src;
/** Beside the entry that is pointed at. Pages may show other ones. */
const partnerImage: Readonly<Record<PartnerId, string>> = {
  'event-partner': 'scene-events',
  operator: 'scene-play-areas',
  distributor: 'config-arena',
  installation: 'config-mega',
  international: 'hero',
};
const panels = computed(() => ({
  solutions: {
    path: '/solutions/',
    title: ui.value.menu.solutions,
    items: solutionIds
      .filter((id) => !settings.hiddenCategories.includes(id))
      .map((id) => ({
        id,
        path: solutionPath(id),
        ...ui.value.solution[id],
        image: small(`scene-${id}`),
      })),
    more: [
      { path: '/solutions/', name: ui.value.menu.allSolutions },
      { path: '/hardware/', name: ui.value.menu.hardware },
    ],
  },
  experiences: {
    path: '/experiences/',
    title: ui.value.menu.experiences,
    items: experienceIds.map((id) => ({
      id,
      path: experiencePath(id),
      ...ui.value.experience[id],
      image: seen(id) ? (posterOf(id).small ?? posterOf(id).src) : undefined,
    })),
    more: [{ path: '/experiences/', name: ui.value.menu.allExperiences }],
  },
  business: {
    path: '/business/',
    title: ui.value.menu.business,
    items: [
      { id: 'start', path: '/business/', ...ui.value.menu.start, image: small('business') },
      ...partnerIds.map((id) => ({
        id,
        path: partnerPath(id),
        ...ui.value.partner[id],
        image: small(partnerImage[id]),
      })),
    ],
    more: [{ path: '/business/calculator/', name: ui.value.menu.calculator.name }],
  },
}));
/** There is no way to sign in until the server says that accounts are open. */
const account = computed(() =>
  settings.accounts.on ? ui.value.menu[signedInBefore.value ? 'account' : 'signIn'] : '',
);
const order: readonly Panel[] = ['solutions', 'experiences', 'business'];
/** Entries without a panel. */
const plain = ['technology', 'guides', 'about'] as const;
const now = computed(() => (open.value ? panels.value[open.value] : null));
const image = computed(
  () => (now.value?.items.find((i) => i.id === shown.value) ?? now.value?.items[0])?.image,
);

function toggle(p: Panel) {
  open.value = open.value === p ? null : p;
  shown.value = '';
}
/** Arrow down goes into the panel. */
async function enter(p: Panel) {
  open.value = p;
  shown.value = '';
  await nextTick();
  bar.value?.querySelector<HTMLElement>('.panel a')?.focus();
}
function closeAll() {
  open.value = null;
  folded.value = false;
}
async function escape() {
  const from = open.value;
  if (from && !folded.value) {
    open.value = null;
    await nextTick();
    bar.value?.querySelector<HTMLElement>(`[data-panel="${from}"]`)?.focus();
  } else if (folded.value) {
    closeAll();
    await nextTick();
    bar.value?.querySelector<HTMLElement>('.burger')?.focus();
  }
}
const outside = (e: Event) => {
  if (!bar.value?.contains(e.target as Node) && !folded.value) open.value = null;
};
/** Safari leaves the focus where it was when a button is clicked: so the whole page listens. */
const keys = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && (open.value || folded.value)) void escape();
};
/** On a tablet that is turned the wide menu comes back, and the small one has nothing to close it. */
let burger: ResizeObserver | undefined;
const scrolled = () => (solid.value = scrollY > 24);
watch(() => route.fullPath, closeAll);
watch(folded, (on) => {
  document.documentElement.style.overflow = on ? 'hidden' : '';
  // The page behind it cannot be reached by keyboard meanwhile.
  for (const part of document.querySelectorAll<HTMLElement>('#app > main, #app > footer'))
    part.inert = on;
});
onMounted(() => {
  remembered();
  scrolled();
  addEventListener('scroll', scrolled, { passive: true });
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', keys);
  const button = bar.value!.querySelector<HTMLElement>('.burger')!;
  burger = new ResizeObserver(() => folded.value && !button.offsetWidth && closeAll());
  burger.observe(button);
});
onBeforeUnmount(() => {
  removeEventListener('scroll', scrolled);
  document.removeEventListener('pointerdown', outside);
  document.removeEventListener('keydown', keys);
  burger?.disconnect();
});
</script>

<template>
  <header
    ref="bar"
    :class="{ solid: solid || open || folded, accounts: account }"
    @click="($event.target as Element).closest('a') && closeAll()"
    @focusout="
      !folded && $event.relatedTarget && outside({ target: $event.relatedTarget } as never)
    "
  >
    <div class="wrap bar">
      <RouterLink class="brand" :to="to('/')" :aria-label="settings.brand.name">
        <BrandMark /><span v-if="!hasDrawnName()">{{ settings.brand.name }}</span>
      </RouterLink>

      <nav class="wide" :aria-label="ui.menu.label">
        <button
          v-for="p in order"
          :key="p"
          type="button"
          :data-panel="p"
          :aria-expanded="open === p"
          :class="{ here: route.path.includes(panels[p].path) }"
          @click="toggle(p)"
          @keydown.down.prevent="enter(p)"
        >
          {{ panels[p].title }}
        </button>
        <RouterLink v-for="p in plain" :key="p" :to="to(`/${p}/`)" active-class="here">{{
          ui.menu[p]
        }}</RouterLink>
      </nav>

      <div class="right">
        <RouterLink
          v-for="l in langs.filter((x) => x !== lang)"
          :key="l"
          class="language"
          :to="as(l)"
          :lang="l"
          :aria-label="languages[l].label"
          >{{ languages[l].label }}</RouterLink
        >
        <RouterLink class="download" :to="to('/download/')">{{ ui.menu.download }}</RouterLink>
        <RouterLink
          v-if="account"
          class="account"
          :to="to(accountPath)"
          :title="account"
          data-testid="sign-in"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6" />
          </svg>
          <span>{{ account }}</span>
        </RouterLink>
        <RouterLink class="btn demo" :to="to(contactPath('demo'))" data-testid="demo">{{
          ui.menu.demo
        }}</RouterLink>
        <button
          class="burger"
          type="button"
          :aria-expanded="folded"
          :aria-label="folded ? ui.menu.close : ui.menu.open"
          @click="folded = !folded"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path :d="folded ? 'M5 5l14 14M19 5L5 19' : 'M2 8h20M2 16h20'" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Computer: the panel beneath the bar. -->
    <div v-if="now && !folded" class="panel">
      <div class="wrap inside" :class="{ many: now.items.length > 6 }">
        <ul>
          <li v-for="i in now.items" :key="i.id">
            <RouterLink :to="to(i.path)" @pointerenter="shown = i.id" @focus="shown = i.id">
              <b>{{ i.name }}</b>
              <span>{{ i.line }}</span>
            </RouterLink>
          </li>
        </ul>
        <div class="side">
          <img v-if="image" :src="image" alt="" />
          <RouterLink v-for="m in now.more" :key="m.path" class="go" :to="to(m.path)">{{
            m.name
          }}</RouterLink>
        </div>
      </div>
    </div>

    <!-- Phone: everything one below the other. -->
    <nav v-if="folded" class="small-menu" :aria-label="ui.menu.label">
      <template v-for="p in order" :key="p">
        <button type="button" :aria-expanded="open === p" @click="toggle(p)">
          {{ panels[p].title }}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
        </button>
        <ul v-if="open === p">
          <li v-for="i in [...panels[p].items, ...panels[p].more]" :key="i.path">
            <RouterLink :to="to(i.path)">{{ i.name }}</RouterLink>
          </li>
        </ul>
      </template>
      <RouterLink v-for="p in plain" :key="p" :to="to(`/${p}/`)">{{ ui.menu[p] }}</RouterLink>
      <div class="foot">
        <RouterLink class="btn line" :to="to('/download/')">{{ ui.menu.download }}</RouterLink>
        <RouterLink
          v-if="account"
          class="btn line"
          :to="to(accountPath)"
          data-testid="sign-in-menu"
          >{{ account }}</RouterLink
        >
        <p class="tongues">
          <RouterLink
            v-for="l in langs"
            :key="l"
            :to="as(l)"
            :lang="l"
            :aria-current="l === lang"
            >{{ languages[l].label }}</RouterLink
          >
        </p>
      </div>
    </nav>
  </header>
</template>

<style scoped>
header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 60;
  color: var(--white);
  transition: background-color 0.25s;
}
.solid {
  background: var(--ink);
}
.bar {
  display: flex;
  align-items: center;
  gap: clamp(16px, 2.4vw, 44px);
  height: var(--bar);
}
.brand {
  display: inline-flex;
  flex: none;
  align-items: center;
  min-height: 44px;
  gap: 10px;
  font: 600 21px/1 var(--head);
  letter-spacing: -0.02em;
  text-decoration: none;
}
.wide {
  display: flex;
  flex: none;
  align-items: center;
  gap: clamp(14px, 1.6vw, 32px);
}
.wide :is(a, button) {
  position: relative;
  padding: 12px 0;
  border: 0;
  background: none;
  color: inherit;
  font: 500 16px/1.25 var(--body);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.wide :is(a, button)::after {
  position: absolute;
  inset: auto 0 6px;
  height: 2px;
  background: var(--sky);
  content: '';
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.2s;
}
.wide :is(a:hover, button:hover, .here, [aria-expanded='true'])::after {
  transform: none;
}
.right {
  display: flex;
  flex: none;
  align-items: center;
  gap: clamp(12px, 1.4vw, 24px);
  margin-left: auto;
}
.right > a:not(.btn) {
  padding-block: 12px;
  font-size: 16px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}
.right > a:not(.btn):hover {
  text-decoration: underline;
  text-underline-offset: 6px;
}
/* The word where there is room, the sign alone where there is not. */
.right > .account {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding-block: 0;
}
.account svg {
  flex: none;
  width: 22px;
}
.demo {
  width: auto;
  min-height: 44px;
  padding: 9px 20px;
  white-space: nowrap;
}
.burger {
  display: none;
  width: 44px;
  height: 44px;
  padding: 9px;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}
svg {
  fill: none;
  stroke: currentcolor;
  stroke-width: 2;
}
.panel {
  position: absolute;
  inset: var(--bar) 0 auto;
  max-height: calc(100dvh - var(--bar));
  overflow-y: auto;
  border-top: 1px solid var(--line);
  background: var(--ink);
}
.inside {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: clamp(28px, 5vw, 96px);
  padding-block: 32px 44px;
}
.panel ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: clamp(28px, 3vw, 56px);
  align-content: start;
}
.panel li:nth-child(-n + 2) a {
  border-top-color: transparent;
}
/* More than six: three beside each other, so that the panel stays as low as the others. */
.many {
  grid-template-columns: minmax(0, 9fr) minmax(0, 4fr);
  gap: clamp(28px, 3.4vw, 64px);
}
.many ul {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: clamp(20px, 2vw, 40px);
}
.panel .many li:nth-child(3) a {
  border-top-color: transparent;
}
.panel li a {
  display: grid;
  gap: 4px;
  align-content: start;
  height: 100%;
  padding-block: 20px;
  border-top: 1px solid var(--line);
  text-decoration: none;
}
.panel b {
  font: 500 22px/1.25 var(--head);
  letter-spacing: -0.015em;
  text-decoration: underline 2px transparent;
  text-underline-offset: 6px;
  transition: text-decoration-color 0.18s;
}
.panel li a:is(:hover, :focus-visible, [aria-current='page']) b {
  text-decoration-color: var(--sky);
}
:lang(ta) .panel b {
  font-size: 19px;
  letter-spacing: 0;
}
.panel li span {
  color: var(--mute);
  font-size: 15px;
  line-height: 1.45;
}
.side {
  display: grid;
  gap: 14px;
  align-content: start;
  justify-items: start;
}
.side img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  margin-bottom: 6px;
}
.small-menu {
  display: grid;
  align-content: start;
  height: calc(100dvh - var(--bar));
  padding: 8px var(--gap) 40px;
  overflow-y: auto;
  background: var(--ink);
}
.small-menu > :is(a, button) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 17px 0;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: inherit;
  font: 600 23px/1.25 var(--head);
  text-align: left;
  text-decoration: none;
}
.small-menu button svg {
  flex: none;
  width: 24px;
  transition: transform 0.2s;
}
.small-menu [aria-expanded='true'] svg {
  transform: rotate(180deg);
}
.small-menu ul {
  padding: 8px 0 14px 16px;
  border-bottom: 1px solid var(--line);
}
.small-menu li a {
  display: block;
  padding-block: 11px;
  font-size: 18px;
  text-decoration: none;
}
.tongues {
  display: flex;
  gap: 24px;
  padding-top: 12px;
}
.tongues a {
  padding-block: 10px;
  color: var(--mute);
  text-decoration: none;
}
.tongues [aria-current='true'] {
  color: var(--white);
}
.foot {
  display: grid;
  gap: 12px;
  padding-top: 28px;
}
@media (max-width: 1420px) {
  .download {
    display: none;
  }
}
/* Tamil words are longer: less air between them, and the sign alone for the account at every width. */
:lang(ta) .wide {
  gap: 18px;
}
:lang(ta) .wide :is(a, button) {
  font-size: 15px;
}
@media (max-width: 1760px) {
  :lang(ta) .download {
    display: none;
  }
}
@media (max-width: 420px) {
  :lang(ta) .demo {
    padding-inline: 9px;
    font-size: 13px;
  }
}
@media (max-width: 1230px) {
  .wide,
  .panel {
    display: none;
  }
  .burger {
    display: block;
    margin-right: -9px;
  }
  .download {
    display: block;
  }
}
@media (min-width: 1231px) {
  :lang(ta) .bar {
    gap: 28px;
  }
}
@media (max-width: 1430px) {
  :lang(ta) :is(.wide, .panel) {
    display: none;
  }
  :lang(ta) .burger {
    display: block;
    margin-right: -9px;
  }
}
/* With the account in the bar its other parts make room a little earlier. */
@media (max-width: 900px), (min-width: 1311px) and (max-width: 1480px) {
  .account span {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
:lang(ta) .account span {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (min-width: 1311px) and (max-width: 1560px) {
  .accounts .download {
    display: none;
  }
}
@media (max-width: 1310px) {
  .accounts :is(.wide, .panel) {
    display: none;
  }
  .accounts .burger {
    display: block;
    margin-right: -9px;
  }
}
@media (max-width: 1510px) {
  :lang(ta) .accounts :is(.wide, .panel) {
    display: none;
  }
  :lang(ta) .accounts .burger {
    display: block;
    margin-right: -9px;
  }
}
@media (max-width: 660px) {
  /* In the menu, where there is room. */
  .right > .account {
    display: none;
  }
}
@media (max-width: 760px) {
  .download {
    display: none;
  }
}
@media (max-width: 480px) {
  /* In the menu, where there is room. */
  .right > .language {
    display: none;
  }
}
/* The Tamil button is a third wider than the English one. */
@media (max-width: 600px) {
  :lang(ta) .right > .language {
    display: none;
  }
}
@media (max-width: 420px) {
  .bar {
    gap: 8px;
  }
  .right {
    gap: 6px;
  }
  .brand {
    gap: 7px;
    font-size: 18px;
  }
  .brand img {
    height: 22px;
  }
  .demo {
    padding-inline: 12px;
    font-size: 15px;
  }
}
</style>
