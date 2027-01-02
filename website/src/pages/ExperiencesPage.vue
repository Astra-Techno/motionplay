<script setup lang="ts">
/**
 * All games in their groups, each with its film, then side by side in one table. Which games there are, and their
 * languages and players, comes from catalogue.ts. The live demonstrations stand at the end: the way through the page
 * leads to an enquiry.
 */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { counted, gameOf, type GroupId } from '../catalogue';
import { experiences } from '../content/experiences';
import { experiencesPage } from '../content/experiences-page';
import { factWords } from '../content/game-facts';
import {
  experienceIds,
  experiencePath,
  filmOf,
  gameIdOf,
  posterOf,
  shown,
  type ExperienceId,
} from '../experiences';
import { langs } from '../i18n';
import { demoPath, type DemoId } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
const t = words(experiencesPage);
const e = words(experiences);
const f = words(factWords);

/** `whole`: across the screen, words on its foot. `beside`: the film left, `other`: right. `wide`: words above. */
type Shape = 'whole' | 'beside' | 'other' | 'wide' | 'page' | 'pair';
const shapes: Readonly<Record<ExperienceId, Shape>> = {
  cricket: 'whole',
  'wall-volley': 'beside',
  'ring-rivals': 'other',
  skybound: 'wide',
  'motion-warriors': 'beside',
  'brain-jump': 'page',
  'dance-twin': 'pair',
  'dance-studio': 'pair',
  'paint-your-world': 'wide',
};
const order: readonly GroupId[] = ['sports', 'adventure', 'learning', 'entertainment', 'art'];
const groups = order.map((id) => ({
  id,
  of: experienceIds.filter((g) => gameOf(gameIdOf(g)).group === id),
}));
const sizes: Readonly<Record<Shape, string>> = {
  whole: '100vw',
  beside: '(min-width: 1000px) 60vw, 100vw',
  other: '(min-width: 1000px) 60vw, 100vw',
  wide: '100vw',
  page: '(min-width: 1000px) 50vw, 100vw',
  pair: '(min-width: 800px) 50vw, 100vw',
};
/** Column by column, as it stands in the table and, on a phone, beneath each name. */
const columns = computed(() => {
  const { heads, players, screen, seated } = t.value.table;
  return [heads[0], heads[1], players, screen, seated, heads[2]];
});
const rows = computed(() =>
  experienceIds.map((id) => {
    const { one, turns, yes, no, rows: all } = t.value.table;
    const game = gameOf(gameIdOf(id));
    const [round, moves, places] = all[id];
    return {
      id,
      cells: [
        round,
        moves,
        game.turns ? turns : one,
        langs
          .filter((l) => game.screen.includes(l))
          .map((l) => t.value.table.names[l])
          .join(', '),
        game.seated ? yes : no,
        places,
      ],
    };
  }),
);
/** Those with the camera first. */
const demos: readonly DemoId[] = [
  'dance',
  'gestures',
  'challenge',
  'class',
  'room',
  'planner',
  'party-page',
];
</script>

<template>
  <div>
    <section class="sec first head">
      <div class="wrap cols">
        <h1 class="c7">{{ counted(t.hero.title, lang) }}</h1>
        <div class="end4 stack low">
          <p class="lead">{{ t.hero.lead }}</p>
          <RouterLink class="btn" :to="to('/download/')">{{ f.play }}</RouterLink>
        </div>
        <nav class="ways" :aria-label="ui.menu.experiences">
          <a v-for="g in groups" :key="g.id" :href="`#${g.id}`">{{ t.groups[g.id] }}</a>
          <a href="#compare">{{ t.table.title }}</a>
        </nav>
      </div>
    </section>

    <section v-for="g in groups" :id="g.id" :key="g.id" class="group" :class="g.id">
      <article
        v-for="id in g.of"
        :key="id"
        class="one"
        :class="[shapes[id], { bare: !shown(id) }]"
        :data-game="id"
      >
        <div v-if="shown(id)" class="film-of">
          <FilmView
            :src="filmOf(id)"
            :poster="posterOf(id)"
            :alt="ui.experience[id].name"
            :shape="shapes[id] === 'wide' ? '21 / 9' : '16 / 9'"
            :sizes="sizes[shapes[id]]"
            :begin="id === 'paint-your-world' ? 0 : undefined"
            :first="id === 'cricket'"
          />
        </div>
        <div class="says">
          <div class="title">
            <p v-if="id === g.of[0]" class="kind">{{ t.groups[g.id] }}</p>
            <p v-else-if="id === 'dance-studio'" class="kind">{{ t.mode }}</p>
            <h2>
              <RouterLink :to="to(experiencePath(id))">{{ ui.experience[id].name }}</RouterLink>
            </h2>
          </div>
          <div class="stack words">
            <p class="about">{{ id === 'cricket' ? t.cricket : e[id].about }}</p>
            <p class="quiet">{{ t.table.rows[id][3] }}.</p>
            <RouterLink class="go" :to="to(experiencePath(id))"
              >{{ t.more }}<span class="hide">: {{ ui.experience[id].name }}</span></RouterLink
            >
          </div>
        </div>
      </article>
    </section>

    <section id="compare" class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c6">{{ t.table.title }}</h2>
          <p class="quiet end5 low">{{ t.table.lead }}</p>
        </div>
        <table data-testid="compare">
          <thead>
            <tr>
              <th scope="col">{{ t.table.game }}</th>
              <th v-for="c in columns" :key="c" scope="col">{{ c }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.id">
              <th scope="row">
                <RouterLink :to="to(experiencePath(r.id))">{{
                  ui.experience[r.id].name
                }}</RouterLink>
                <span v-if="r.id === 'dance-studio'">{{ t.mode }}</span>
              </th>
              <td v-for="(c, i) in r.cells" :key="i" :data-head="columns[i]">{{ c }}</td>
            </tr>
          </tbody>
        </table>
        <p class="small note-of">{{ t.table.note }}</p>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c6">{{ t.show.title }}</h2>
        <div class="end5 stack">
          <p>{{ t.show.text }}</p>
          <RouterLink class="link" :to="{ path: to('/technology/'), hash: '#exhibition' }">{{
            t.show.go
          }}</RouterLink>
        </div>
      </div>
    </section>

    <section id="demos" class="sec">
      <div class="wrap cols">
        <div class="c4 stack">
          <h2 v-reveal>{{ t.demos.title }}</h2>
          <p>{{ t.demos.lead }}</p>
          <RouterLink class="link" :to="to('/camera-privacy/')">{{ ui.foot.camera }}</RouterLink>
        </div>
        <ul class="end7 demos">
          <li v-for="d in demos" :key="d">
            <RouterLink :to="to(demoPath(d))">
              <b>{{ ui.demo[d].name }}</b>
              <span>{{ ui.demo[d].line }}</span>
              <span class="need">{{ t.demos.needs[d] }}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7" /></svg>
            </RouterLink>
          </li>
        </ul>
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
.head {
  padding-bottom: clamp(32px, 3.4vw, 56px);
}
.low {
  align-self: end;
}
.ways {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
  margin-top: clamp(8px, 2vw, 36px);
}
.ways a {
  padding-top: 16px;
  border-top: 1px solid var(--line);
  font: 500 clamp(17px, 1.4vw, 23px) / 1.3 var(--head);
  text-decoration: none;
}
.ways a:hover {
  border-top-color: var(--sky);
}

/* What all of them have in common: the name and the words. */
.kind {
  margin-bottom: 14px;
  color: var(--sky);
  font: 500 clamp(18px, 1.4vw, 23px) / 1.3 var(--head);
}
.one h2 {
  font-size: clamp(38px, 5.2vw, 92px);
}
.one h2 a {
  text-decoration: none;
}
.one h2 a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 4px;
  text-underline-offset: 10px;
}
.about {
  font-size: clamp(18px, 1.45vw, 22px);
  line-height: 1.5;
}
.words {
  gap: 16px;
}
.words .go {
  margin-top: 6px;
}
/* Every game on one line; on a narrow screen each has its facts beneath its name. */
table {
  width: 100%;
  margin-top: clamp(32px, 3.4vw, 56px);
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  padding: 18px clamp(12px, 1.5vw, 26px) 18px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
thead th {
  padding-block: 10px;
  border-bottom: 2px solid var(--text);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
}
tbody th {
  width: 16%;
  font: 600 clamp(17px, 1.3vw, 21px) / 1.3 var(--head);
}
tbody th a {
  display: inline-block;
  padding-block: 3px;
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}
tbody th a:hover {
  text-underline-offset: 8px;
}
tbody th span {
  display: block;
  margin-top: 6px;
  color: var(--mute);
  font: 400 15px/1.4 var(--body);
}
td {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}
.note-of {
  max-width: 86ch;
  margin-top: 24px;
}

/* Cricket: the stadium across the whole screen. */
.whole {
  display: grid;
  background: var(--ink);
}
.whole .film-of {
  position: relative;
  grid-row: 1;
  grid-column: 1;
}
.whole .says {
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  grid-row: 2;
  grid-column: 1;
  gap: clamp(24px, 2.6vw, 44px) clamp(32px, 5vw, 96px);
  align-items: end;
  align-self: end;
  width: min(100% - 2 * var(--gap), var(--wide));
  margin-inline: auto;
  padding-bottom: clamp(36px, 4vw, 72px);
}
.whole h2 {
  font-size: clamp(56px, 6.6vw, 124px);
  line-height: 1;
}

/* The film to the edge of the screen, the words beside it. */
.beside {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 3fr);
  background: var(--deep);
}
.beside .says {
  display: grid;
  gap: 26px;
  align-content: center;
  padding: clamp(32px, 3.6vw, 68px);
  padding-right: max(var(--gap), calc((100vw - var(--wide)) / 2));
}
.other {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 5fr);
}
.other .film-of {
  order: 2;
}
.other .says {
  display: grid;
  gap: 26px;
  align-content: center;
  padding: clamp(32px, 3.6vw, 68px);
  padding-left: max(var(--gap), calc((100vw - var(--wide)) / 2));
}
/* No film of it yet: its words alone, in the same two columns as where there is one. */
.one.bare {
  display: block;
}
.one.bare .says {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: clamp(20px, 2.6vw, 44px) clamp(32px, 5vw, 96px);
  align-items: end;
  width: min(100% - 2 * var(--gap), var(--wide));
  margin-inline: auto;
  padding: var(--space) 0;
}
:is(.beside, .other, .page, .pair) h2 {
  font-size: clamp(34px, 3.8vw, 64px);
}
/* The words above, the picture beneath them from edge to edge. */
.wide {
  display: grid;
  padding-top: var(--space);
}
.wide .film-of {
  order: 2;
}
.wide .says {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: clamp(28px, 3vw, 52px) clamp(32px, 5vw, 96px);
  align-items: end;
  width: min(100% - 2 * var(--gap), var(--wide));
  margin: 0 auto clamp(32px, 3.4vw, 56px);
}

/* Brain Jump: a page of a book rather than a stage. */
.learning {
  background: var(--paper);
  color: var(--text);
  --line: var(--line-light);
  --mute: var(--mute-light);
}
.learning .kind {
  color: var(--blue);
}
.page {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  gap: clamp(28px, 5vw, 96px);
  align-items: center;
  width: min(100% - 2 * var(--gap), var(--wide));
  margin-inline: auto;
  padding-block: var(--space);
}
.page .film-of {
  order: 2;
}
.page .says {
  display: grid;
  gap: 26px;
}

/* The game and its studio side by side. */
.entertainment {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.pair {
  display: grid;
  grid-template-rows: auto 1fr;
}
.pair .says {
  display: grid;
  grid-template-rows: auto 1fr;
  gap: 22px;
  padding: clamp(26px, 2.8vw, 52px) clamp(24px, 3vw, 56px) clamp(48px, 5vw, 88px) var(--gap);
}
.pair + .pair .says {
  padding-inline: clamp(24px, 3vw, 56px) var(--gap);
}
.pair .title {
  display: grid;
  align-content: end;
}
/* Both begin and end on the same lines. */
@media (min-width: 800px) {
  .pair {
    grid-template-rows: subgrid;
    grid-row: span 3;
  }
  .pair .says {
    grid-template-rows: subgrid;
    grid-row: span 2;
  }
}

.demos li:last-child {
  border-bottom: 1px solid var(--line);
}
.demos a {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr) 24px;
  gap: 4px clamp(16px, 2.4vw, 40px);
  align-items: center;
  padding-block: 20px;
  border-top: 1px solid var(--line);
  text-decoration: none;
}
.demos b {
  font: 600 clamp(20px, 1.6vw, 25px) / 1.3 var(--head);
}
.demos a:hover b {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
.demos span {
  grid-column: 1;
  color: var(--mute);
}
.demos .need {
  grid-row: 1 / span 2;
  grid-column: 2;
  color: #cbd5e1;
  font-size: 16px;
  line-height: 1.45;
}
.demos svg {
  grid-row: 1 / span 2;
  grid-column: 3;
  fill: none;
  stroke: var(--sky);
  stroke-width: 2.2;
  transition: transform 0.2s;
}
.demos a:hover svg {
  transform: translateX(5px);
}

@media (min-width: 1001px) {
  /* The batter plays above the words, never behind them. */
  .whole .says {
    grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
    margin-top: -5vw;
  }
  /* The button stays clear of the words. */
  .whole .film-of :deep(button) {
    top: 24px;
    right: 24px;
    bottom: auto;
  }
  .whole .film-of::after {
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, var(--ink) 0%, rgb(23 32 51 / 62%) 12%, transparent 30%);
    content: '';
  }
  /* As tall as the words, whatever their length. */
  :is(.beside, .other) .film-of {
    display: grid;
  }
  :is(.beside, .other) .film {
    aspect-ratio: auto !important;
    min-height: 40vw;
  }
}
@media (min-width: 1001px) and (max-width: 1240px) {
  .whole .says {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  }
}
@media (max-width: 1000px) {
  .whole .says {
    padding-top: 26px;
  }
  .whole h2 {
    font-size: clamp(50px, 9vw, 90px);
  }
  :is(.beside, .other, .page) {
    grid-template-columns: minmax(0, 1fr);
  }
  :is(.page, .other) .film-of {
    order: 0;
  }
  :is(.beside, .other) .says {
    padding: 28px var(--gap) 48px;
  }
}
@media (max-width: 1000px) {
  thead {
    display: none;
  }
  :is(table, tbody, tr, th, td) {
    display: block;
    width: auto;
  }
  tr {
    padding-block: 18px;
    border-top: 1px solid var(--line);
  }
  tbody tr:last-child {
    border-bottom: 1px solid var(--line);
  }
  tbody :is(th, td) {
    width: auto;
    padding: 0;
    border: 0;
  }
  td {
    display: grid;
    grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
    gap: 14px;
    margin-top: 8px;
    color: var(--text);
  }
  td::before {
    color: var(--mute);
    content: attr(data-head);
  }
}
@media (max-width: 799px) {
  .entertainment {
    grid-template-columns: minmax(0, 1fr);
  }
  .pair .says,
  .pair + .pair .says {
    padding-inline: var(--gap);
  }
}
@media (max-width: 700px) {
  .ways {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 12px;
  }
  .whole .film,
  .wide .film {
    aspect-ratio: 4 / 3 !important;
  }
  :is(.whole, .wide) .says {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .one.bare .says {
    grid-template-columns: minmax(0, 1fr);
    padding-block: 48px;
  }
  .demos a {
    grid-template-columns: minmax(0, 1fr) 24px;
  }
  .demos :is(span, .need) {
    grid-row: auto;
    grid-column: 1;
  }
  .demos svg {
    grid-row: 1;
    grid-column: 2;
  }
}
</style>
