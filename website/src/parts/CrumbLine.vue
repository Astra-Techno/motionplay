<script setup lang="ts">
/** Where this page stands, above the foot: the pages begin with their picture, and nothing stands before it. */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { crumbsOf } from '../crumbs';
import { useSite } from '../site';

const route = useRoute();
const { ui } = useSite();
const list = computed(() => (route.name === 'missing' ? [] : crumbsOf(route.path)));
</script>

<template>
  <nav v-if="list.length > 1" class="wrap" :aria-label="ui.foot.crumbs">
    <ol>
      <li v-for="(c, i) in list" :key="c.path">
        <span v-if="i === list.length - 1" aria-current="page">{{ c.name }}</span>
        <RouterLink v-else :to="c.path">{{ c.name }}</RouterLink>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
ol {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 0;
  padding-bottom: 28px;
  color: var(--mute);
}
li:not(:last-child)::after {
  margin-inline: 12px;
  color: var(--line);
  content: '/';
}
a {
  display: inline-block;
  padding-block: 4px;
  text-decoration: none;
}
a:hover {
  color: var(--white);
  text-decoration: underline;
  text-underline-offset: 5px;
}
[aria-current] {
  color: var(--white);
}
</style>
