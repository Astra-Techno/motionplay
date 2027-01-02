<script setup lang="ts">
/**
 * All experiences in four groups, each with its film and the facts that decide where it fits. The
 * live demonstrations stand at the end: the way through the page leads to an enquiry.
 */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { experiences } from '../content/experiences';
import { experiencesPage } from '../content/experiences-page';
import { home } from '../content/home';
import { paint } from '../content/paint';
import { experiencePath, filmOf, posterOf, type ExperienceId } from '../experiences';
import { film, picture } from '../media';
import { demoPath, paintPath, type DemoId } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(experiencesPage);
const e = words(experiences);
const h = words(home);
const p = words(paint);

/** `whole`: across the screen, words on its foot. `wide`: words above, film beneath. */
type Shape = 'whole' | 'beside' | 'wide' | 'page' | 'pair';
const groups: readonly {
  id: 'sports' | 'adventure' | 'learning' | 'entertainment';
  of: readonly (readonly [ExperienceId, Shape])[];
}[] = [
  {
    id: 'sports',
    of: [
      ['cricket', 'whole'],
      ['wall-volley', 'beside'],
    ],
  },
  { id: 'adventure', of: [['skybound', 'wide']] },
  { id: 'learning', of: [['brain-jump', 'page']] },
  {
    id: 'entertainment',
    of: [
      ['dance-studio', 'pair'],
      ['dance-twin', 'pair'],
    ],
  },
];
const sizes: Readonly<Record<Shape, string>> = {
  whole: '100vw',
  beside: '(min-width: 1000px) 60vw, 100vw',
  wide: '100vw',
  page: '(min-width: 1000px) 50vw, 100vw',
  pair: '(min-width: 800px) 50vw, 100vw',
};
const names = computed(() => h.value.experiences.groups);
const facts = (id: ExperienceId) =>
  t.value.table.heads.map((name, i) => [name, t.value.table.rows[id][i]!] as const);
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
        <h1 class="c7">{{ t.hero.title }}</h1>
        <p class="lead end4 low">{{ t.hero.lead }}</p>
        <nav class="ways" :aria-label="ui.menu.experiences">
          <a v-for="g in groups" :key="g.id" :href="`#${g.id}`">{{ names[g.id] }}</a>
        </nav>
      </div>
    </section>

    <section v-for="g in groups" :id="g.id" :key="g.id" class="group" :class="g.id">
      <article v-for="[id, shape] in g.of" :key="id" class="one" :class="shape">
        <div class="film-of">
          <FilmView
            :src="filmOf(id)"
            :poster="posterOf(id)"
            :alt="ui.experience[id].name"
            :shape="shape === 'wide' ? '21 / 9' : '16 / 9'"
            :sizes="sizes[shape]"
            :first="id === 'cricket'"
          />
        </div>
        <div class="says">
          <div class="title">
            <p v-if="id === g.of[0]![0]" class="kind">{{ names[g.id] }}</p>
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
          <dl>
            <div v-for="[name, text] in facts(id)" :key="name">
              <dt>{{ name }}</dt>
              <dd>{{ text }}</dd>
            </div>
          </dl>
        </div>
      </article>
    </section>

    <section id="testing" class="group">
      <article class="one wide">
        <div class="film-of">
          <FilmView
            :src="film('paint-world')"
            :poster="picture('paint-world', 1280)"
            :alt="p.alt"
            :begin="0"
            shape="21 / 9"
          />
        </div>
        <div class="says">
          <div class="title">
            <p class="kind">{{ p.overview.kind }}</p>
            <h2>
              <RouterLink :to="to(paintPath)">{{ p.name }}</RouterLink>
            </h2>
          </div>
          <div class="stack words">
            <p class="about">{{ p.overview.text }}</p>
            <RouterLink class="go" :to="to(paintPath)">{{ p.overview.go }}</RouterLink>
          </div>
        </div>
      </article>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c6">{{ t.show.title }}</h2>
        <div class="end5 stack">
          <p>{{ t.show.text }}</p>
          <RouterLink class="link" :to="{ path: to('/technology/'), hash: '#exhibition' }">{{
            t.show.go
          }}</RouterLink>
          <p class="small">{{ t.table.note }}</p>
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
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
  margin-top: clamp(8px, 2vw, 36px);
}
.ways a {
  padding-top: 16px;
  border-top: 1px solid var(--line);
  font: 500 clamp(18px, 1.7vw, 28px) / 1.3 var(--head);
  text-decoration: none;
}
.ways a:hover {
  border-top-color: var(--sky);
}

/* What all six have in common: the name, the words, three facts. */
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
dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
dl div {
  display: grid;
  gap: 4px;
  align-content: start;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
dt {
  color: var(--mute);
  font-size: 15px;
  line-height: 1.4;
}
dd {
  font: 500 clamp(16px, 1.2vw, 19px) / 1.4 var(--head);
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
.whole dl {
  grid-column: 1 / -1;
}
.whole h2 {
  font-size: clamp(56px, 6.6vw, 124px);
  line-height: 1;
}

/* Wall Volley: the film to the edge of the screen, the words beside it. */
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
:is(.beside, .page, .pair) h2 {
  font-size: clamp(34px, 3.8vw, 64px);
}
:is(.beside, .page) dl {
  grid-template-columns: minmax(0, 1fr);
}
:is(.beside, .page) dl div {
  grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
  gap: 16px;
  align-items: baseline;
  padding-block: 11px;
}

/* Skybound: the words above, the bridge beneath them from edge to edge. */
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
.wide dl {
  grid-column: 1 / -1;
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

/* The two dances side by side, the one with a clip to take home first. */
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
  grid-template-rows: auto 1fr auto;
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
    grid-row: span 4;
  }
  .pair .says {
    grid-template-rows: subgrid;
    grid-row: span 3;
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
  .beside .film-of {
    display: grid;
  }
  .beside .film {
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
  :is(.beside, .page) {
    grid-template-columns: minmax(0, 1fr);
  }
  .page .film-of {
    order: 0;
  }
  .beside .says {
    padding: 28px var(--gap) 48px;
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
    row-gap: 14px;
  }
  .whole .film,
  .wide .film {
    aspect-ratio: 4 / 3 !important;
  }
  :is(.whole, .wide) .says {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .one dl {
    grid-template-columns: minmax(0, 1fr);
  }
  .one dl div {
    grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
    gap: 14px;
    align-items: baseline;
    padding-block: 10px;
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
