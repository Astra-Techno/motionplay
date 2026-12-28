<script setup lang="ts">
/** The end of a page without a form of its own: three ways to begin. */
import { RouterLink } from 'vue-router';
import { contactPath } from '../nav';
import { useSite } from '../site';
import FloorLine from './FloorLine.vue';

defineProps<{ title: string; lead?: string; solution?: string }>();
const { ui, to } = useSite();
const ways = ['demo', 'partnership', 'contact'] as const;
</script>

<template>
  <section class="sec call">
    <FloorLine />
    <div class="wrap cols">
      <div class="c7 stack">
        <h2>{{ title }}</h2>
        <p v-if="lead">{{ lead }}</p>
      </div>
      <ul class="end4">
        <li v-for="w in ways" :key="w">
          <RouterLink :to="to(contactPath(w, solution))">
            {{ w === 'contact' ? ui.foot.contact : ui.form.kind[w] }}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7" /></svg>
          </RouterLink>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.call {
  position: relative;
  overflow: hidden;
  background: var(--blue);
  color: #fff;
}
.call .wrap {
  position: relative;
}
.call p {
  font-size: clamp(18px, 1.45vw, 22px);
}
ul {
  align-self: end;
}
a {
  display: flex;
  gap: 20px;
  align-items: center;
  justify-content: space-between;
  padding-block: 22px;
  border-top: 1px solid rgb(255 255 255 / 45%);
  font: 600 clamp(19px, 1.5vw, 24px) / 1.3 var(--head);
  text-decoration: none;
}
li:last-child a {
  border-bottom: 1px solid rgb(255 255 255 / 45%);
}
svg {
  flex: none;
  width: 26px;
  fill: none;
  stroke: currentcolor;
  stroke-width: 2;
  transition: transform 0.2s;
}
a:hover svg {
  transform: translateX(6px);
}
.call :focus-visible {
  outline-color: #fff;
}
</style>
