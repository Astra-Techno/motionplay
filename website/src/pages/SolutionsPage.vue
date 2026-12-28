<script setup lang="ts">
/** All industries: a large index that leads to the right page, then the six side by side. */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { overview, type OverviewRow } from '../content/solutions-overview';
import type { ExperienceId } from '../experiences';
import { picture } from '../media';
import { contactPath, solutionIds, solutionPath, type SolutionId } from '../nav';
import EndCall from '../parts/EndCall.vue';
import PicView from '../parts/PicView.vue';
import { settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(overview);

const instead: Readonly<Record<SolutionId, ExperienceId>> = {
  schools: 'brain-jump',
  'play-areas': 'skybound',
  malls: 'cricket',
  events: 'dance-twin',
  corporate: 'wall-volley',
  home: 'dance-studio',
};
const ids = computed(() => solutionIds.filter((id) => !settings.hiddenCategories.includes(id)));
/** Whose picture stands beside the index: the last one that was pointed at or reached by keyboard. */
const chosen = ref<SolutionId>();
const shown = computed(() => chosen.value ?? ids.value[0]);
const concept = computed(() => ids.value.some((id) => picture(`scene-${id}`)));

type Column = Exclude<keyof OverviewRow, 'name' | 'line' | 'alt'>;
const columns: readonly Column[] = ['plays', 'space', 'config', 'together', 'first'];
/** Families start with the app, everybody else with a few words to us. */
const start = (id: SolutionId) => (id === 'home' ? '/download/' : contactPath('demo', id));
/** Measures stay on one line. */
const whole = (s: string) => s.replace(/(\d) (x|by) (\d+)/g, '$1\u00a0$2\u00a0$3');
</script>

<template>
  <div>
    <section class="sec first top">
      <div class="wrap cols">
        <h1 class="c8">{{ t.title }}</h1>
        <p class="lead end4">{{ t.lead }}</p>
      </div>

      <div class="index">
        <ol>
          <li
            v-for="id in ids"
            :key="id"
            :class="{ on: id === shown }"
            @pointerenter="chosen = id"
            @focusin="chosen = id"
          >
            <h2>
              <RouterLink :to="to(solutionPath(id))">{{ t.of[id].name }}</RouterLink>
            </h2>
            <p>{{ t.of[id].line }}</p>
            <PicView
              class="small-pic"
              :name="`scene-${id}`"
              :instead="instead[id]"
              alt=""
              sizes="(min-width: 600px) 240px, 110px"
              shape="auto"
            />
          </li>
        </ol>
        <div class="stage">
          <PicView
            v-for="id in ids"
            :key="id"
            :class="{ on: id === shown }"
            :name="`scene-${id}`"
            :instead="instead[id]"
            :alt="t.of[id].alt"
            sizes="50vw"
            shape="auto"
          />
        </div>
      </div>
      <p v-if="concept" class="wrap small about">{{ t.pictures }}</p>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.table.title }}</h2>
          <p class="lead end5">{{ t.table.lead }}</p>
        </div>
        <!-- The roles keep it a table where narrow screens lay the rows out as blocks. -->
        <table role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">{{ t.table.heads.place }}</th>
              <th v-for="c in columns" :key="c" role="columnheader" scope="col">
                {{ t.table.heads[c] }}
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            <tr v-for="id in ids" :key="id" role="row">
              <th role="rowheader" scope="row">
                <RouterLink :to="to(solutionPath(id))">{{ t.of[id].name }}</RouterLink>
              </th>
              <td v-for="c in columns" :key="c" role="cell" :class="c">
                <span class="head">{{ t.table.heads[c] }}</span>
                <RouterLink v-if="c === 'first'" class="link" :to="to(start(id))">{{
                  t.of[id].first
                }}</RouterLink>
                <template v-else>{{ whole(t.of[id][c]) }}</template>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="under">
          <p class="small">{{ t.table.note }}</p>
          <RouterLink class="link" :to="to('/hardware/')">{{ ui.menu.hardware }}</RouterLink>
        </div>
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
/* Less air than on other pages: the first names should stand on the first screen. */
.top {
  padding-top: calc(var(--bar) + clamp(40px, 4vw, 72px));
  padding-bottom: 0;
}
.index {
  margin-top: clamp(36px, 4vw, 64px);
}
/* On a touch screen nothing can be pointed at: each line has its own picture. */
.index ol {
  width: min(100% - 2 * var(--gap), var(--wide));
  margin-inline: auto;
}
.stage {
  display: none;
}
li {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(88px, 27vw, 260px);
  grid-template-rows: auto 1fr;
  gap: 8px clamp(16px, 4vw, 48px);
  padding-block: 20px;
  border-top: 1px solid var(--line);
}
li h2 {
  font-size: clamp(27px, 4.2vw, 40px);
  line-height: 1.1;
}
:lang(ta) li h2 {
  font-size: clamp(22px, 3.2vw, 32px);
  line-height: 1.3;
}
li p {
  max-width: 46ch;
  color: var(--mute);
  font-size: 16px;
  line-height: 1.45;
}
li a {
  text-decoration: none;
}
/* The whole line leads there. */
li a::after {
  position: absolute;
  inset: 0;
  content: '';
}
.small-pic {
  grid-area: 1 / 2 / span 2;
}
.small-pic :deep(img) {
  height: 100%;
  min-height: 96px;
  max-height: 170px;
}
.about {
  padding-block: 18px 28px;
}

@media (min-width: 900px) and (hover: hover) {
  .index {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: clamp(32px, 4vw, 72px);
    /* The picture runs to the right edge of the screen, the names start where the title does. */
    margin-left: max(var(--gap), (100% - var(--wide)) / 2);
  }
  .index ol {
    width: auto;
    margin: 0;
  }
  li {
    display: block;
    padding-block: clamp(16px, 1.5vw, 24px);
  }
  li h2 {
    color: var(--mute);
    font-size: clamp(36px, 3.7vw, 60px);
    line-height: 1.08;
    transition: color 0.2s;
  }
  :lang(ta) li h2 {
    font-size: clamp(27px, 2.5vw, 40px);
    line-height: 1.3;
  }
  li p {
    max-width: none;
    margin-top: 6px;
  }
  li:last-child {
    padding-bottom: clamp(36px, 3.5vw, 56px);
  }
  li.on h2 {
    color: var(--white);
  }
  li.on::before {
    position: absolute;
    top: -1px;
    left: 0;
    width: 100%;
    height: 2px;
    background: var(--sky);
    content: '';
  }
  .small-pic {
    display: none;
  }
  .stage {
    position: relative;
    display: block;
  }
  .stage > * {
    position: absolute;
    inset: 0;
    visibility: hidden;
    opacity: 0;
    transition:
      opacity 0.35s,
      visibility 0.35s;
  }
  .stage > .on {
    visibility: visible;
    opacity: 1;
  }
  .stage :deep(img) {
    height: 100%;
  }
  .about {
    text-align: right;
    max-width: none;
  }
}

table {
  width: 100%;
  margin-block: clamp(40px, 4.5vw, 72px) 28px;
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 16.4%;
  padding: 24px clamp(14px, 1.8vw, 32px) 24px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):last-child {
  padding-right: 0;
}
thead th {
  padding-block: 12px;
  border-bottom: 2px solid var(--text);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  vertical-align: bottom;
}
tbody th {
  font: 600 clamp(20px, 1.6vw, 25px) / 1.25 var(--head);
}
tbody th a {
  text-decoration: none;
}
tbody th a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
td {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}
td.config {
  color: var(--text);
}
td .link {
  color: var(--text);
}
.head {
  display: none;
}
.under {
  display: flex;
  flex-wrap: wrap;
  gap: 20px 60px;
  align-items: start;
  justify-content: space-between;
}
.under .small {
  max-width: 78ch;
}

@media (max-width: 1180px) {
  /* Each value carries its own head here. */
  thead {
    display: none;
  }
  :is(table, tbody) {
    display: block;
  }
  tbody tr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 22px clamp(18px, 3vw, 36px);
    padding-block: 28px;
    border-top: 1px solid var(--line);
  }
  tbody tr:first-child {
    border-top: 2px solid var(--text);
  }
  tbody tr:last-child {
    border-bottom: 1px solid var(--line);
  }
  tbody :is(th, td) {
    width: auto;
    padding: 0;
    border: 0;
  }
  tbody th {
    font-size: 24px;
  }
  .head {
    display: block;
    color: var(--text);
    font-size: 14px;
    font-weight: 600;
  }
  td.config {
    color: var(--mute);
  }
}
@media (max-width: 700px) {
  tbody tr {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
}
</style>
