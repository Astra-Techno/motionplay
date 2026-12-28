<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { experiences } from '../content/experiences';
import { experiencesPage } from '../content/experiences-page';
import { experienceIds, experiencePath, filmOf, posterOf, type ExperienceId } from '../experiences';
import { demoPath, type DemoId } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(experiencesPage);
const e = words(experiences);
/** How each one stands on the page: across the screen, beside its words, or half the width. */
const shapes: Readonly<Record<ExperienceId, 'whole' | 'left' | 'right' | 'half' | 'plain'>> = {
  skybound: 'whole',
  'wall-volley': 'left',
  cricket: 'right',
  'brain-jump': 'half',
  'dance-twin': 'half',
  'dance-studio': 'plain',
};
const sizes = {
  whole: '100vw',
  left: '(min-width: 1000px) 62vw, 100vw',
  right: '(min-width: 1000px) 62vw, 100vw',
  half: '(min-width: 700px) 50vw, 100vw',
} as const;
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
        <h1 class="c8">{{ t.hero.title }}</h1>
        <p class="lead end4 low">{{ t.hero.lead }}</p>
      </div>
    </section>

    <div class="six">
      <article v-for="id in experienceIds" :key="id" class="one" :class="shapes[id]">
        <FilmView
          v-if="shapes[id] !== 'plain'"
          :src="filmOf(id)"
          :poster="posterOf(id)"
          :alt="ui.experience[id].name"
          :shape="id === 'skybound' ? '21 / 9' : '16 / 9'"
          :sizes="sizes[shapes[id] as keyof typeof sizes]"
          :first="id === 'skybound'"
        />
        <div class="says">
          <div class="stack name">
            <h2>
              <RouterLink :to="to(experiencePath(id))">{{ ui.experience[id].name }}</RouterLink>
            </h2>
            <p class="quiet">{{ e[id].category }}</p>
          </div>
          <div class="stack">
            <p class="about">{{ e[id].about }}</p>
            <RouterLink class="link" :to="to(experiencePath(id))"
              >{{ t.more }}<span class="hide">: {{ ui.experience[id].name }}</span></RouterLink
            >
          </div>
        </div>
      </article>
    </div>

    <section class="sec on-light">
      <div class="wrap">
        <h2 v-reveal>{{ t.table.title }}</h2>
        <table>
          <thead>
            <tr>
              <th v-for="h in t.table.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="id in experienceIds" :key="id">
              <th scope="row">{{ ui.experience[id].name }}</th>
              <td v-for="(c, i) in t.table.rows[id]" :key="i" :data-head="t.table.heads[i + 1]">
                {{ c }}
              </td>
            </tr>
          </tbody>
        </table>
        <p class="small after">{{ t.table.note }}</p>
      </div>
    </section>

    <section class="sec on-deep">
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

    <section id="demos" class="sec on-white">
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
  padding-bottom: clamp(44px, 5vw, 84px);
}
.low {
  align-self: end;
}

/* The six: across the whole screen with the words beneath, or two thirds with the words beside. */
.says {
  display: grid;
  gap: 26px clamp(20px, 3vw, 56px);
  align-content: center;
}
.name {
  gap: 8px;
}
.one h2 {
  font-size: clamp(36px, 4.6vw, 76px);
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
.whole .says {
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  width: min(100% - 2 * var(--gap), var(--wide));
  margin-inline: auto;
  padding-block: clamp(26px, 3.2vw, 56px) clamp(44px, 5vw, 88px);
}
:is(.left, .right) {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 3fr);
  background: var(--deep);
}
.right {
  grid-template-columns: minmax(0, 3fr) minmax(0, 5fr);
}
/* In line with the words above and below it. */
.right .says {
  padding-left: max(var(--gap), (100vw - var(--wide)) / 2);
}
.right .film {
  order: 2;
}
/* On a wide screen the film is as tall as the words, whatever their length. */
@media (min-width: 1001px) {
  :is(.left, .right) .film {
    aspect-ratio: auto !important;
    min-height: 36vw;
  }
}
:is(.left, .right) .says {
  padding: clamp(32px, 3.6vw, 68px);
}
:is(.left, .right) h2 {
  font-size: clamp(32px, 3.3vw, 56px);
}
.right {
  background: var(--ink);
}
.whole + .left {
  border-top: 1px solid var(--line);
}
/* The two that are drawn for families and schools stand side by side. */
.six {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.one {
  grid-column: 1 / -1;
}
.half {
  grid-column: auto;
  background: var(--deep);
}
.half .says {
  gap: 18px;
  padding: clamp(26px, 2.8vw, 52px) clamp(24px, 3.6vw, 68px) clamp(36px, 4vw, 72px) var(--gap);
}
.half h2 {
  font-size: clamp(32px, 3.3vw, 56px);
}
/* The same stage as the one before, so it needs no second film. */
.plain .says {
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  width: min(100% - 2 * var(--gap), var(--wide));
  margin-inline: auto;
  padding-block: clamp(44px, 5vw, 88px);
}
.plain h2 {
  font-size: clamp(32px, 3.3vw, 56px);
}

table {
  width: 100%;
  margin-top: clamp(36px, 4vw, 64px);
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 20%;
  padding: 20px clamp(12px, 1.6vw, 28px) 20px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
thead th {
  padding-block: 12px;
  border-bottom: 2px solid var(--text);
  font-size: 15px;
  font-weight: 600;
}
tbody th {
  font: 600 clamp(18px, 1.4vw, 22px) / 1.3 var(--head);
}
td {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}
.after {
  max-width: 86ch;
  margin-top: 24px;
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
  color: var(--text);
  font-size: 16px;
  line-height: 1.45;
}
.demos svg {
  grid-row: 1 / span 2;
  grid-column: 3;
  fill: none;
  stroke: var(--blue);
  stroke-width: 2.2;
  transition: transform 0.2s;
}
.demos a:hover svg {
  transform: translateX(5px);
}

@media (max-width: 1000px) {
  thead {
    display: none;
  }
  tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 20px;
    padding-block: 20px;
    border-top: 1px solid var(--line);
  }
  tbody tr:last-child {
    border-bottom: 1px solid var(--line);
  }
  :is(th, td) {
    width: auto;
    padding: 0;
    border: 0;
  }
  tbody th {
    grid-column: 1 / -1;
  }
  td::before {
    display: block;
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
    content: attr(data-head);
  }
  :is(.left, .right) {
    grid-template-columns: minmax(0, 1fr);
  }
  .right .film {
    order: 0;
  }
  :is(.left, .right) .says {
    padding: 26px var(--gap) 44px;
  }
}
@media (max-width: 700px) {
  .whole .film {
    aspect-ratio: 4 / 3 !important;
  }
  :is(.whole, .plain) .says {
    grid-template-columns: minmax(0, 1fr);
  }
  .says {
    gap: 14px;
  }
  .stack {
    gap: 14px;
  }
  .name {
    gap: 4px;
  }
  .half {
    grid-column: 1 / -1;
  }
  .half .says {
    padding-inline: var(--gap);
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
