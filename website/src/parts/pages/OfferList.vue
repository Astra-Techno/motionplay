<script setup lang="ts">
/**
 * What can be ordered: the name large, one sentence, side by side. That these are proposals and what
 * stands ready today is said once, beneath.
 */
import { RouterLink } from 'vue-router';
import { named } from '../../settings';
import { useSite } from '../../site';

defineProps<{ rows: readonly (readonly [string, string])[]; note: string; go: string }>();
const { to } = useSite();
</script>

<template>
  <div>
    <ul>
      <li v-for="[name, text] in rows" :key="name">
        <h3>{{ name }}</h3>
        <p class="quiet">{{ named(text) }}</p>
      </li>
    </ul>
    <p class="small">
      {{ note }}{{ ' '
      }}<RouterLink class="link" :to="{ path: to('/business/'), hash: '#availability' }">{{
        go
      }}</RouterLink>
    </p>
  </div>
</template>

<style scoped>
ul {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
li {
  display: grid;
  gap: 10px;
  align-content: start;
  padding-block: 22px 26px;
  border-top: 2px solid currentcolor;
}
.small {
  max-width: none;
  margin-top: 8px;
}
/* Four stand two and two, never three and one. */
@media (min-width: 621px) and (max-width: 1240px) {
  ul:has(> :nth-child(4)) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 620px) {
  li {
    padding-block: 18px;
    border-top: 1px solid var(--line);
  }
}
</style>
