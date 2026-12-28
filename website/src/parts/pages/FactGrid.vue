<script setup lang="ts">
/** Practical facts in two or three close columns: read by whoever plans the room. */
import { named } from '../../settings';

defineProps<{ rows: readonly (readonly [string, string])[]; two?: boolean }>();
const whole = (s: string) => named(s).replace(/(\d) x (\d+) (?=\S)/g, '$1\u00a0x\u00a0$2\u00a0');
</script>

<template>
  <dl :class="{ two }">
    <div v-for="[name, text] in rows" :key="name">
      <dt>{{ name }}</dt>
      <dd>{{ whole(text) }}</dd>
    </div>
  </dl>
</template>

<style scoped>
dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(20px, 3vw, 56px);
}
.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
div {
  display: grid;
  gap: 4px;
  align-content: start;
  padding-block: 16px 20px;
  border-top: 1px solid var(--line);
}
dt {
  font: 600 18px/1.35 var(--head);
}
dd {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}
@media (max-width: 1100px) {
  dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 620px) {
  dl,
  .two {
    grid-template-columns: minmax(0, 1fr);
  }
  div {
    padding-block: 13px 15px;
  }
}
</style>
