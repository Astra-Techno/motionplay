<script setup lang="ts">
/** Questions and answers; they open without script. */
import { RouterLink } from 'vue-router';
import type { Asked } from '../content/faq';
import { useSite } from '../site';

defineProps<{ title: string; list: readonly Asked[] }>();
const { to, say } = useSite();
</script>

<template>
  <section class="sec on-light">
    <div class="wrap cols">
      <h2 class="c4">{{ title }}</h2>
      <div class="end7 all">
        <details v-for="i in list" :key="i.q">
          <summary>
            {{ say(i.q) }}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
          </summary>
          <div class="answer">
            <p>{{ say(i.a) }}</p>
            <p v-if="i.more">{{ say(i.more) }}</p>
            <RouterLink v-if="i.link" class="link" :to="to(i.link.to)">{{
              say(i.link.text)
            }}</RouterLink>
          </div>
        </details>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* A narrow column: long words, above all Tamil ones, have to fit. */
h2 {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) h2 {
  font-size: clamp(25px, 2.3vw, 36px);
}
details {
  border-top: 1px solid var(--line);
}
details:last-child {
  border-bottom: 1px solid var(--line);
}
summary {
  display: flex;
  gap: 24px;
  align-items: start;
  justify-content: space-between;
  padding-block: 22px;
  font: 600 clamp(18px, 1.5vw, 22px) / 1.35 var(--head);
  list-style: none;
  cursor: pointer;
}
summary::-webkit-details-marker {
  display: none;
}
svg {
  flex: none;
  width: 24px;
  margin-top: 2px;
  fill: none;
  stroke: var(--blue);
  stroke-width: 2.2;
  transition: transform 0.2s;
}
[open] svg {
  transform: rotate(45deg);
}
.answer {
  display: grid;
  gap: 12px;
  justify-items: start;
  padding: 0 48px 26px 0;
}
</style>
