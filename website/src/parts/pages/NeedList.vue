<script setup lang="ts">
/** What is difficult at such a place, large, and beside each thing what the games do about it. */
import { useSite } from '../../site';

defineProps<{ title: string; list: readonly (readonly [string, string])[] }>();
const { say } = useSite();
</script>

<template>
  <section class="sec on-light">
    <div class="wrap cols">
      <h2 v-reveal class="c4">{{ title }}</h2>
      <dl class="end7">
        <div v-for="[need, answer] in list" :key="need">
          <dt>{{ say(need) }}</dt>
          <dd class="quiet">{{ say(answer) }}</dd>
        </div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
h2 {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) h2 {
  font-size: clamp(25px, 2.3vw, 36px);
}
dl > div {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px clamp(16px, 2.4vw, 40px);
  padding-block: clamp(18px, 1.7vw, 28px);
  border-top: 1px solid var(--line);
}
dl > div:last-child {
  border-bottom: 1px solid var(--line);
}
dt {
  font: 600 clamp(19px, 1.5vw, 24px) / 1.28 var(--head);
  letter-spacing: -0.01em;
}
:lang(ta) dt {
  font-size: clamp(18px, 1.3vw, 21px);
  letter-spacing: 0;
  line-height: 1.4;
}
@media (max-width: 700px) {
  dl > div {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
