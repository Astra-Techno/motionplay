<script setup lang="ts">
/** One game: what it is, how it is played, how it runs with a queue, its facts, limits and questions. */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { experiences } from '../content/experiences';
import { experienceLooks, experiencePage, experiencePages } from '../content/experience-pages';
import { gameOf } from '../catalogue';
import { factWords, gameFacts, playersOf } from '../content/game-facts';
import { filmOf, gameIdOf, posterOf, shown, type PlayedId } from '../experiences';
import { hasPicture } from '../media';
import { demoPath, solutionPath } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import GameFacts from '../parts/GameFacts.vue';
import GameMore from '../parts/GameMore.vue';
import MovePlate from '../parts/MovePlate.vue';
import PicView from '../parts/PicView.vue';
import { named } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
// The page is made anew for each address, so the id stays what it is.
const id = useRoute().params.id as PlayedId;
const look = experienceLooks[id];
const p = words(experiencePage);
const all = words(experiencePages);
const t = computed(() => all.value[id]);
const short = words(experiences);
const own = words(gameFacts);
const f = words(factWords);
const head = computed(() => [t.value.facts[0], playersOf(id, lang.value), t.value.facts[1]]);
/** Somebody has played it on a real TV and phone: only then a page may say where it works well. */
const tried = gameOf(gameIdOf(id)).tried === 'owner';
</script>

<template>
  <div>
    <section class="hero" :class="{ bare: !shown(id) }">
      <FilmView v-if="shown(id)" :src="filmOf(id)" :poster="posterOf(id)" :alt="t.alt" fill first />
      <div v-if="shown(id)" class="shade"></div>
      <div class="wrap says">
        <h1>{{ ui.experience[id].name }}</h1>
        <p class="lead">{{ t.line }}</p>
      </div>
    </section>
    <section class="under">
      <div class="wrap">
        <div class="cols direct">
          <p class="c7 answer">{{ own[id].answer }}</p>
          <div class="end4 stack ways">
            <RouterLink class="btn" :to="to('/download/')" data-testid="play-free">{{
              f.play
            }}</RouterLink>
            <RouterLink v-if="look.demo" class="link" :to="to(demoPath(look.demo))">{{
              p.demo
            }}</RouterLink>
          </div>
        </div>
        <dl class="facts">
          <div v-for="(x, i) in head" :key="p.facts[i]">
            <dt>{{ p.facts[i] }}</dt>
            <dd>{{ x }}</dd>
          </div>
        </dl>
        <p v-if="shown(id)" class="small">{{ short[id].category }}. {{ ui.recorded }}.</p>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c6">{{ t.scene.title }}</h2>
          <p class="end6">{{ named(t.scene.text) }}</p>
        </div>
        <MovePlate class="moves" :steps="t.steps" :poses="look.poses" />
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.own.title }}</h2>
          <p v-if="t.own.lead" class="quiet end4">{{ named(t.own.lead) }}</p>
        </div>
        <table v-if="t.own.kind === 'table'">
          <thead>
            <tr>
              <th v-for="h in t.own.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in t.own.rows" :key="r[0]">
              <th scope="row">{{ r[0] }}</th>
              <td :data-head="t.own.heads[1]">{{ r[1] }}</td>
              <td :data-head="t.own.heads[2]">{{ r[2] }}</td>
            </tr>
          </tbody>
        </table>
        <dl v-else-if="t.own.kind === 'counts'" class="counts">
          <div v-for="[n, name, text] in t.own.rows" :key="name">
            <dt>
              <b>{{ n }}</b>{{ name }}
            </dt>
            <dd class="quiet">{{ text }}</dd>
          </div>
        </dl>
        <div v-else class="sides">
          <div v-for="s in t.own.sides" :key="s.name">
            <h3>{{ s.name }}</h3>
            <ul class="rules">
              <li v-for="x in s.points" :key="x">{{ x }}</li>
            </ul>
          </div>
        </div>
        <p v-if="t.own.note" class="small after">{{ named(t.own.note) }}</p>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <h2 v-reveal class="short">{{ t.flow.title }}</h2>
        <ol
          class="flow"
          :style="{ '--row': t.flow.moments.map((m) => (m.main ? '1.5fr' : '1fr')).join(' ') }"
        >
          <li v-for="m in t.flow.moments" :key="m.name" :class="{ main: m.main }">
            <h3>{{ m.name }}</h3>
            <p class="quiet">{{ named(m.text) }}</p>
          </li>
        </ol>
      </div>
    </section>

    <GameFacts :id="id" />

    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c6 stack">
          <h2 v-reveal>{{ p.operator.title }}</h2>
          <p class="quiet">{{ p.operator.lead }}</p>
          <dl class="settings">
            <div v-for="[name, text] in t.operator" :key="name">
              <dt>{{ name }}</dt>
              <dd class="quiet">{{ text }}</dd>
            </div>
          </dl>
        </div>
        <div class="end5 stack second">
          <h2 v-reveal>{{ p.limits }}</h2>
          <ul class="limits">
            <li v-for="l in t.limits" :key="l">{{ named(l) }}</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols">
        <div class="c5 stack played">
          <h2 v-reveal>{{ tried ? p.suits : p.proposed }}</h2>
          <PicView
            v-if="hasPicture(`play-${id}`)"
            :name="`play-${id}`"
            :alt="p.played.replace('{name}', ui.experience[id].name)"
            concept
            :wide="1600"
            sizes="(min-width: 900px) 40vw, 100vw"
            shape="8 / 5"
          />
        </div>
        <ul class="end7 rules">
          <li v-for="(s, i) in look.solutions" :key="s" class="place">
            <h3>
              <RouterLink :to="to(solutionPath(s))">{{ ui.solution[s].name }}</RouterLink>
            </h3>
            <p class="quiet">{{ named(t.suits[i]!) }}</p>
          </li>
        </ul>
      </div>
    </section>

    <GameMore :id="id" />

    <EndCall :title="t.end.title" :lead="t.end.lead" :solution="look.solutions[0]" />
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  display: grid;
  align-items: end;
  min-height: min(84svh, 980px);
  padding: calc(var(--bar) + 60px) 0 clamp(36px, 4.4vw, 72px);
  isolation: isolate;
}
/* Under the film's own button, which has to stay visible. */
.shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(0deg, rgb(23 32 51 / 92%), rgb(23 32 51 / 58%) 30%, transparent 62%),
    linear-gradient(180deg, rgb(23 32 51 / 88%) var(--bar), transparent calc(var(--bar) * 2.4));
  pointer-events: none;
}
.says {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  gap: 18px clamp(24px, 5vw, 96px);
  align-items: end;
}
.says .lead {
  padding-right: 48px;
  color: #e4eaf3;
}
.under {
  padding-block: clamp(28px, 3vw, 48px) clamp(36px, 4vw, 64px);
}
.bare {
  min-height: 0;
}
.direct {
  align-items: start;
}
.answer {
  max-width: 46em;
  font-size: clamp(19px, 1.6vw, 25px);
  line-height: 1.5;
}
.ways {
  justify-items: start;
}
.facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px clamp(20px, 3vw, 56px);
  margin-block: clamp(28px, 3.4vw, 56px) 24px;
}
.facts dt {
  margin-bottom: 6px;
  color: var(--mute);
  font-size: 15px;
}
.facts dd {
  font: 600 clamp(18px, 1.5vw, 23px) / 1.32 var(--head);
}

.short {
  max-width: 16em;
}
.moves {
  margin-top: clamp(36px, 4vw, 64px);
}

table {
  width: 100%;
  margin-top: clamp(36px, 4vw, 64px);
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 39%;
  padding: 22px clamp(16px, 2.4vw, 40px) 22px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):first-child {
  width: 22%;
}
thead th {
  padding-block: 12px;
  border-bottom: 2px solid var(--text);
  font-size: 15px;
  font-weight: 600;
}
tbody th {
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}
td {
  color: var(--mute);
}
.after {
  max-width: 80ch;
  margin-top: 24px;
}
.counts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 clamp(24px, 5vw, 96px);
  margin-top: clamp(36px, 4vw, 64px);
}
.counts div {
  display: grid;
  gap: 2px;
  padding-block: 18px;
  border-top: 1px solid var(--line);
}
.counts dt {
  display: grid;
  grid-template-columns: 2.3em minmax(0, 1fr);
  align-items: baseline;
  font: 600 clamp(19px, 1.5vw, 24px) / 1.25 var(--head);
}
.counts b {
  color: var(--blue);
  font-size: 1.7em;
  font-weight: 500;
  grid-column: 1;
  width: 1.36em;
}
.counts dd {
  padding-left: calc(2.3 * clamp(19px, 1.5vw, 24px));
}
.sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 40px clamp(24px, 5vw, 96px);
  margin-top: clamp(36px, 4vw, 64px);
}
.sides h3 {
  margin-bottom: 18px;
}
.sides div:last-child {
  color: var(--mute);
}

/* The turn as a line: the part that is played is the thick one. */
.flow {
  display: grid;
  grid-template-columns: var(--row);
  margin-top: clamp(44px, 5vw, 80px);
}
.flow li {
  position: relative;
  padding: 30px clamp(16px, 2vw, 36px) 0 0;
  border-top: 2px solid #55637a;
}
.flow li::before {
  position: absolute;
  top: -8px;
  left: 0;
  width: 14px;
  height: 14px;
  border: 2px solid #55637a;
  border-radius: 50%;
  background: var(--ink);
  content: '';
}
.flow .main {
  margin-top: -3px;
  padding-top: 27px;
  border-top: 8px solid var(--sky);
}
.flow .main::before {
  top: -11px;
  border-color: var(--sky);
}
.flow h3 {
  margin-bottom: 8px;
}
.settings {
  width: 100%;
  margin-top: 8px;
}
.settings div {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 8fr);
  gap: 4px clamp(14px, 2vw, 32px);
  align-items: baseline;
  padding-block: 15px;
  border-top: 1px solid var(--line);
}
.settings div:last-child {
  border-bottom: 1px solid var(--line);
}
.settings dt {
  font: 600 17px/1.4 var(--head);
}
.limits {
  margin-top: 8px;
}
.limits li {
  padding-block: 15px;
  border-top: 1px solid var(--line);
}
.limits li:last-child {
  border-bottom: 1px solid var(--line);
}

.place {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 6px clamp(16px, 2.4vw, 40px);
}
.place a {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
.place a:hover {
  text-underline-offset: 9px;
}
@media (max-width: 1000px) {
  .flow {
    grid-template-columns: minmax(0, 1fr);
  }
  .flow li,
  .flow .main {
    margin: 0;
    padding: 0 0 26px 30px;
    border-top: 0;
    border-left: 2px solid #55637a;
  }
  .flow .main {
    margin-left: -3px;
    border-left: 8px solid var(--sky);
    padding-left: 27px;
  }
  .flow li::before {
    top: 4px;
    left: -8px;
  }
  .flow .main::before {
    left: -11px;
  }
  .flow li:last-child {
    border-color: transparent;
    padding-bottom: 0;
  }
}
@media (max-width: 900px) {
  /* Too narrow to lay words over the film without hiding what is played. */
  .hero {
    min-height: 0;
    padding: var(--bar) 0 0;
  }
  .bare {
    padding-top: calc(var(--bar) + 24px);
  }
  .hero > .film {
    position: relative;
    aspect-ratio: 4 / 3;
  }
  .shade {
    display: none;
  }
  .says {
    grid-template-columns: minmax(0, 1fr);
    padding-top: 30px;
  }
}
@media (max-width: 760px) {
  .moves :deep(li) {
    grid-template-columns: 88px minmax(0, 1fr);
    padding-block: 14px;
  }
  .limits li,
  .settings div,
  .place {
    padding-block: 12px;
  }
  .sides .rules > * {
    padding-block: 11px;
  }
  .counts div {
    padding-block: 11px;
  }
  .counts dd {
    font-size: 16px;
    line-height: 1.45;
  }
  .facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .facts div:last-child {
    grid-column: 1 / -1;
  }
  .facts dt {
    margin-bottom: 2px;
  }
  .second {
    margin-top: 28px;
  }
  .says,
  .counts,
  .sides,
  .place {
    grid-template-columns: minmax(0, 1fr);
  }
  .says .lead {
    padding: 0;
  }
  thead {
    display: none;
  }
  tr {
    display: grid;
    gap: 4px;
    padding-block: 16px;
    border-top: 1px solid var(--line);
  }
  tbody tr:last-child {
    border-bottom: 1px solid var(--line);
  }
  :is(th, td),
  :is(th, td):first-child {
    width: auto;
    padding: 0;
    border: 0;
  }
  /* The first line says what happens, so only the second one needs its name. */
  td:last-child {
    color: var(--text);
    font-size: 16px;
  }
  td:last-child::before {
    font-weight: 600;
    content: attr(data-head) ': ';
  }
}
</style>
