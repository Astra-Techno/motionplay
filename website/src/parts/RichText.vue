<script setup lang="ts">
/** Words with ways on: `[words](/path/)` is a link to a page of ours, `[1]` the number of a source below. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { guideWords } from '../content/guides/list';
import { useSite } from '../site';

const props = defineProps<{ text: string }>();
const { to, say, words } = useSite();
const w = words(guideWords);

const pieces = computed(() =>
  say(props.text)
    // A number stands close to its word.
    .replace(/ (?=\[\d+\])/g, '')
    .split(/(\[[^\]]+\]\(\/[^)\s]*\)|\[\d+\])/)
    .filter(Boolean)
    .map((piece) => {
      const link = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(piece);
      if (link) return { text: link[1]!, path: link[2]! };
      const source = /^\[(\d+)\]$/.exec(piece);
      return source ? { text: source[1]!, source: source[1]! } : { text: piece };
    }),
);
</script>

<template>
  <template v-for="(p, i) in pieces" :key="i">
    <RouterLink v-if="'path' in p" class="link" :to="to(p.path!)">{{ p.text }}</RouterLink>
    <sup v-else-if="'source' in p"
      ><a :href="`#source-${p.source}`" :aria-label="`${w.source} ${p.source}`">{{
        p.text
      }}</a></sup
    >
    <template v-else>{{ p.text }}</template>
  </template>
</template>

<style scoped>
/* Inside a line the link is a word among words. */
.link {
  display: inline;
  min-height: 0;
  padding: 0;
  font: inherit;
}
/* Small, and yet wide enough for a finger. */
sup {
  line-height: 0;
}
sup a {
  /* Inline, so that the number never stands on a line of its own; the padding takes up no room. */
  padding: 10px;
  margin-inline: -9px;
  font-size: 0.72em;
  line-height: 0;
}
</style>
