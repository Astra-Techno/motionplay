<script setup lang="ts">
/** Where to read on, each way with words that say what is there. Belongs to the questions above it. */
import { RouterLink } from 'vue-router';
import { frameWords, type GuideLink, type PageLink } from '../../content/solution';
import { useSite } from '../../site';

defineProps<{
  links: readonly PageLink[];
  guides?: readonly GuideLink[];
  /** A section of its own, not the end of a light one above it. */
  alone?: boolean;
}>();
const { to, words } = useSite();
const w = words(frameWords);
</script>

<template>
  <nav class="sec on-light no-print" :class="{ alone }" :aria-label="w.related">
    <div class="wrap">
      <template v-if="guides?.length">
        <h2>{{ w.guides }}</h2>
        <ul class="guides">
          <li v-for="g in guides" :key="g.to">
            <RouterLink :to="to(g.to)">{{ g.title }}</RouterLink>
            <p v-if="g.line" class="quiet">{{ g.line }}</p>
          </li>
        </ul>
      </template>
      <h2>{{ w.related }}</h2>
      <ul>
        <li v-for="[path, name, line] in links" :key="path">
          <RouterLink :to="to(path)">{{ name }}</RouterLink>
          <p class="quiet">{{ line }}</p>
        </li>
      </ul>
    </div>
  </nav>
</template>

<style scoped>
nav:not(.alone) {
  padding-top: 0;
}
h2 {
  margin-bottom: 18px;
  font: 600 clamp(20px, 1.7vw, 26px) / 1.3 var(--head);
  letter-spacing: -0.01em;
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 205px), 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
.guides {
  margin-bottom: clamp(32px, 3.4vw, 56px);
}
/* The whole field leads there. */
li {
  position: relative;
  display: grid;
  gap: 4px;
  align-content: start;
  padding-block: 16px 20px;
  border-top: 2px solid currentcolor;
}
a {
  font: 600 18px/1.35 var(--head);
  text-decoration: none;
}
a::after {
  position: absolute;
  inset: 0;
  content: '';
}
li:hover a {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 5px;
}
p {
  font-size: 16px;
  line-height: 1.45;
}
@media (max-width: 620px) {
  li {
    padding-block: 14px;
    border-top: 1px solid var(--line);
  }
}
</style>
