<script setup lang="ts">
import { useSite } from '../site';
const { t } = useSite();
</script>

<template>
  <article class="on-light">
    <div class="wrap page-top">
      <h1>{{ t.privacy.title }}</h1>
    </div>
    <dl class="wrap">
      <template v-for="p in t.privacy.parts" :key="p.title">
        <dt>{{ p.title }}</dt>
        <dd>{{ p.text }}</dd>
      </template>
    </dl>
  </article>
</template>

<style scoped>
dl {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: 28px 40px;
  margin-block: 0;
  padding-bottom: 100px;
}
dt {
  font: 700 22px/1.25 var(--head);
}
dd {
  margin: 0;
  max-width: 60ch;
}
@media (max-width: 760px) {
  dl {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  dd {
    margin-bottom: 22px;
  }
}
</style>
