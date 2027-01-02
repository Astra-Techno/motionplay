<script setup lang="ts">
/** From the installation to daily use in four steps, and plainly beneath them what it cannot do. */
import { frameWords } from '../../content/solution';
import { useSite } from '../../site';

defineProps<{
  title: string;
  steps: readonly (readonly [string, string])[];
  limits: readonly string[];
}>();
const { words, say } = useSite();
const w = words(frameWords);
</script>

<template>
  <section class="sec">
    <div class="wrap">
      <h2 v-reveal>{{ title }}</h2>
      <ol>
        <li v-for="[name, text] in steps" :key="name">
          <h3>{{ name }}</h3>
          <p class="quiet">{{ say(text) }}</p>
        </li>
      </ol>
      <div class="cols limits">
        <h3 class="c4">{{ w.limits }}</h3>
        <ul class="end7 rules">
          <li v-for="l in limits" :key="l">{{ say(l) }}</li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
h2 {
  max-width: 18em;
  font-size: clamp(30px, 3.5vw, 56px);
}
:lang(ta) h2 {
  max-width: 20em;
  font-size: clamp(25px, 2.5vw, 40px);
}
ol {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 28px clamp(16px, 2.4vw, 40px);
  margin-top: clamp(28px, 3.4vw, 56px);
}
ol li {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-top: 18px;
  border-top: 3px solid var(--cornflower);
}
ol p {
  font-size: 16px;
  line-height: 1.5;
}
.limits {
  margin-top: clamp(48px, 5.4vw, 92px);
}
.limits li {
  padding-block: 14px;
}
@media (max-width: 1100px) {
  ol {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 620px) {
  ol {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }
  ol li {
    gap: 4px;
    padding: 0 0 0 18px;
    border-top: 0;
    border-left: 3px solid var(--cornflower);
  }
}
</style>
