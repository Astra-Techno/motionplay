<script setup lang="ts">
import { nextTick, provide, ref, watch } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import { site } from '../site.config';
import BookSheet from './parts/BookSheet.vue';
import BrandMark from './parts/BrandMark.vue';
import { BOOK, useSite, type Booking } from './site';

const { t, to, other, lang } = useSite();
const route = useRoute();
const menu = ref(false);
const sheet = ref<InstanceType<typeof BookSheet> | null>(null);
const book = (known?: Booking) => {
  menu.value = false;
  sheet.value?.open(known);
};
provide(BOOK, book);

const main = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  async () => {
    menu.value = false;
    await nextTick();
    // Whoever listens to the page hears where they are now.
    main.value?.focus({ preventScroll: true });
  },
);
</script>

<template>
  <a class="skip" href="#main" @click.prevent="main?.focus()">{{ t.menu.skip }}</a>
  <header>
    <div class="wrap bar">
      <RouterLink class="brand" :to="to('/')" :aria-label="site.name + ', ' + t.menu.home">
        <BrandMark /><span>{{ site.name }}</span>
      </RouterLink>
      <nav :class="{ open: menu }" :aria-label="t.menu.open">
        <RouterLink :to="{ path: to('/'), hash: '#games' }" @click="menu = false">{{
          t.menu.games
        }}</RouterLink>
        <RouterLink :to="{ path: to('/'), hash: '#places' }" @click="menu = false">{{
          t.menu.places
        }}</RouterLink>
        <RouterLink :to="to('/plan')">{{ t.menu.plan }}</RouterLink>
        <RouterLink :to="to('/week')">{{ t.menu.week }}</RouterLink>
        <RouterLink :to="to('/teachers')">{{ t.menu.teachers }}</RouterLink>
        <RouterLink class="only-small" :to="to('/room')">{{ t.menu.room }}</RouterLink>
        <RouterLink class="only-small" :to="to('/party')">{{ t.menu.party }}</RouterLink>
      </nav>
      <RouterLink
        class="language"
        :to="other"
        :lang="lang === 'en' ? 'ta' : 'en'"
        :aria-label="t.menu.otherLabel"
        >{{ t.menu.other }}</RouterLink
      >
      <button class="button book" type="button" data-testid="book" @click="book()">
        {{ t.menu.book }}
      </button>
      <button
        class="burger"
        type="button"
        :aria-expanded="menu"
        :aria-label="menu ? t.menu.close : t.menu.open"
        @click="menu = !menu"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path :d="menu ? 'M5 5l14 14M19 5L5 19' : 'M3 7h18M3 17h18'" />
        </svg>
      </button>
    </div>
  </header>

  <main id="main" ref="main" tabindex="-1">
    <RouterView v-slot="{ Component }">
      <component :is="Component" :key="route.path.replace(/^\/ta(?=\/)/, '')" />
    </RouterView>
  </main>

  <footer>
    <div class="wrap foot">
      <div class="stack">
        <RouterLink class="brand" :to="to('/')"
          ><BrandMark /><span>{{ site.name }}</span></RouterLink
        >
        <p class="small">{{ t.foot.from }} {{ lang === 'ta' ? site.homeTamil : site.home }}</p>
        <p class="small">{{ t.foot.camera }} {{ t.foot.seen }}</p>
      </div>
      <nav class="more" :aria-label="t.menu.open">
        <RouterLink :to="to('/plan')">{{ t.menu.plan }}</RouterLink>
        <RouterLink :to="to('/room')">{{ t.menu.room }}</RouterLink>
        <RouterLink :to="to('/week')">{{ t.menu.week }}</RouterLink>
        <RouterLink :to="to('/party')">{{ t.menu.party }}</RouterLink>
        <RouterLink :to="to('/teachers')">{{ t.menu.teachers }}</RouterLink>
        <RouterLink :to="to('/privacy')">{{ t.menu.privacy }}</RouterLink>
      </nav>
    </div>
  </footer>
  <BookSheet ref="sheet" />
</template>

<style scoped>
.skip {
  position: fixed;
  top: -60px;
  left: 12px;
  z-index: 80;
  padding: 12px 18px;
  border-radius: 999px;
  background: var(--lime);
  color: var(--midnight);
  font-weight: 700;
}
.skip:focus {
  top: 10px;
}
header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 40;
  background: rgb(8 11 22 / 88%);
}
.bar {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 64px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-right: auto;
  font: 700 21px/1 var(--head);
  letter-spacing: -0.02em;
  text-decoration: none;
}
nav a {
  text-decoration: none;
}
header nav {
  display: flex;
  gap: clamp(14px, 2vw, 28px);
  font-size: 16px;
  font-weight: 500;
}
header nav a {
  padding-block: 12px;
}
header nav a:hover,
header nav a.router-link-exact-active:not([href*='#']) {
  color: var(--lime);
}
.only-small {
  display: none;
}
.language {
  padding: 10px 8px;
  font-weight: 600;
  font-size: 16px;
  text-decoration: none;
}
.language:hover {
  color: var(--lime);
}
.book {
  min-height: 44px;
  padding: 8px 20px;
  font-size: 16px;
  white-space: nowrap;
}
.burger {
  display: none;
  width: 44px;
  height: 44px;
  padding: 9px;
  border: 0;
  background: none;
  color: var(--white);
}
.burger svg {
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.4;
  stroke-linecap: round;
}
main {
  outline: 0;
}
footer {
  background: #05070f;
  padding-block: 48px 64px;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  gap: 32px 80px;
  justify-content: space-between;
}
.foot .stack {
  flex: 1 1 300px;
  max-width: 460px;
}
.more {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, auto));
  gap: 4px 40px;
}
.more a {
  padding-block: 9px;
}
.more a:hover {
  color: var(--lime);
}
@media (max-width: 1020px) {
  .bar {
    gap: 6px;
  }
  .burger {
    display: block;
  }
  header nav {
    position: absolute;
    inset: 64px 0 auto;
    display: none;
    gap: 0;
    padding: 8px var(--gap) 28px;
    background: var(--midnight);
    font: 700 23px/1.2 var(--head);
  }
  header nav.open {
    display: grid;
  }
  header nav a {
    padding-block: 13px;
  }
  .only-small {
    display: block;
  }
}
@media (max-width: 380px) {
  .brand {
    font-size: 18px;
    gap: 7px;
  }
  .book {
    padding-inline: 15px;
  }
}
</style>
