<script setup lang="ts">
/** What the guests see: the event, the ranking and a word of thanks. */
import { posterOf } from '../../experiences';
import type { Results } from '../../lib/party';
import { day, useSite } from '../site';

withDefaults(defineProps<{ results: Results; level?: 'h1' | 'h2' }>(), { level: 'h2' });
const { t, ui, lang } = useSite();
</script>

<template>
  <article class="results on-white" data-testid="party">
    <img
      :src="posterOf(results.game).src"
      :srcset="posterOf(results.game).set"
      sizes="(min-width: 900px) 60vw, 100vw"
      alt=""
      width="1280"
      height="720"
    />
    <header>
      <component :is="level">{{ results.title }}</component>
      <p class="quiet">
        <template v-if="results.date">{{ day(results.date, lang) }}. </template>{{ t.party.played }}
        {{ ui.experience[results.game].name }}
      </p>
    </header>
    <div class="paper">
      <div v-if="results.scores.length">
        <h3>{{ t.party.ranking }}</h3>
        <ol>
          <li v-for="(s, i) in results.scores" :key="i">
            <span>{{ i + 1 }}</span><b>{{ s.name }}</b
            ><em>{{ s.points }}</em>
          </li>
        </ol>
      </div>
      <div v-if="results.thanks || results.host" class="word">
        <blockquote v-if="results.thanks">{{ results.thanks }}</blockquote>
        <p v-if="results.host" class="quiet">{{ results.host }}</p>
      </div>
    </div>
  </article>
</template>

<style scoped>
.results {
  container-type: inline-size;
}
img {
  width: 100%;
  height: auto;
  aspect-ratio: 5 / 2;
  object-fit: cover;
}
header,
.paper {
  width: min(100% - 2 * clamp(20px, 6cqw, 90px), 1120px);
  margin-inline: auto;
}
header {
  display: grid;
  gap: 14px;
  padding-block: clamp(28px, 6cqw, 80px) clamp(24px, 4cqw, 52px);
}
header > :first-child {
  font-size: clamp(32px, 7.4cqw, 92px);
  line-height: 1.04;
  overflow-wrap: anywhere;
}
header > :first-child:lang(ta) {
  font-size: clamp(27px, 5.6cqw, 68px);
  line-height: 1.24;
}
.paper {
  display: grid;
  gap: clamp(32px, 6cqw, 90px);
  padding-bottom: clamp(36px, 7cqw, 110px);
}
ol {
  margin-top: 14px;
}
li {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: baseline;
  padding-block: 13px;
  border-top: 1px solid var(--line);
  font: 600 20px/1.3 var(--head);
}
li:first-child {
  border-top: 2px solid var(--text);
  font-size: 30px;
}
li span {
  color: var(--mute);
}
b {
  overflow-wrap: anywhere;
}
em {
  font-style: normal;
  font-variant-numeric: tabular-nums;
}
.word {
  display: grid;
  gap: 14px;
  align-content: start;
}
blockquote {
  margin: 0;
  font: 500 clamp(20px, 3cqw, 32px) / 1.4 var(--head);
  overflow-wrap: anywhere;
}
@container (min-width: 760px) {
  .paper {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  }
}
</style>
