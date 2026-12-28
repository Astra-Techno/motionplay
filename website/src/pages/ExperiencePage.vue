<script setup lang="ts">
/** One experience: what is seen, how it is played, how it runs with a queue, and its limits. */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { experiences } from '../content/experiences';
import { experienceLooks, experiencePage, experiencePages } from '../content/experience-pages';
import { experienceIds, experiencePath, filmOf, posterOf, type ExperienceId } from '../experiences';
import { demoPath, solutionPath } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import MovePlate from '../parts/MovePlate.vue';
import SpecList from '../parts/SpecList.vue';
import { named } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
// The page is made anew for each address, so the id stays what it is.
const id = useRoute().params.id as ExperienceId;
const look = experienceLooks[id];
const p = words(experiencePage);
const all = words(experiencePages);
const t = computed(() => all.value[id]);
const short = words(experiences);

const at = experienceIds.indexOf(id);
const around = [
  experienceIds[(at + experienceIds.length - 1) % experienceIds.length]!,
  experienceIds[(at + 1) % experienceIds.length]!,
] as const;
</script>

<template>
  <div>
    <section class="hero">
      <FilmView :src="filmOf(id)" :poster="posterOf(id)" :alt="t.alt" fill first />
      <div class="shade"></div>
      <div class="wrap says">
        <h1>{{ ui.experience[id].name }}</h1>
        <p class="lead">{{ t.line }}</p>
      </div>
    </section>
    <section class="under">
      <div class="wrap">
        <dl class="facts">
          <div v-for="(f, i) in t.facts" :key="f">
            <dt>{{ p.facts[i] }}</dt>
            <dd>{{ f }}</dd>
          </div>
        </dl>
        <p class="small">{{ short[id].category }}. {{ ui.recorded }}.</p>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c8">{{ t.scene.title }}</h2>
        <div class="end7 told">
          <p v-for="s in t.scene.text" :key="s">{{ named(s) }}</p>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <h2 v-reveal class="short">{{ t.play.title }}</h2>
        <MovePlate class="moves" :steps="t.play.steps" :poses="look.poses" />
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.own.title }}</h2>
          <p class="lead end4">{{ named(t.own.lead) }}</p>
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

    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.flow.title }}</h2>
          <p class="lead end4">{{ named(t.flow.lead) }}</p>
        </div>
        <ol
          class="flow"
          :style="{ '--row': t.flow.moments.map((m) => (m.time ? '1.7fr' : '1fr')).join(' ') }"
        >
          <li v-for="m in t.flow.moments" :key="m.name" :class="{ timed: m.time }">
            <h3>
              {{ m.name }}<span v-if="m.time">{{ m.time }}</span>
            </h3>
            <p class="quiet">{{ named(m.text) }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c6 stack">
          <h2 v-reveal>{{ p.operator.title }}</h2>
          <p class="quiet">{{ p.operator.lead }}</p>
          <SpecList class="full" :rows="t.operator" />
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
        <div class="c4 stack big">
          <h2 v-reveal>{{ t.suits.title }}</h2>
          <div v-if="look.demo" class="stack try">
            <p class="quiet">{{ ui.demo[look.demo].line }}</p>
            <RouterLink class="btn line" :to="to(demoPath(look.demo))">{{ p.demo }}</RouterLink>
          </div>
        </div>
        <ul class="end7 rules">
          <li v-for="(s, i) in look.solutions" :key="s" class="place">
            <h3>
              <RouterLink :to="to(solutionPath(s))">{{ ui.solution[s].name }}</RouterLink>
            </h3>
            <p class="quiet">{{ named(t.suits.why[i]!) }}</p>
          </li>
        </ul>
      </div>
    </section>

    <nav class="around" :aria-label="ui.menu.experiences">
      <RouterLink v-for="(o, i) in around" :key="o" :to="to(experiencePath(o))">
        <img
          :src="posterOf(o).src"
          :srcset="posterOf(o).set"
          sizes="(min-width: 700px) 50vw, 100vw"
          alt=""
          loading="lazy"
          decoding="async"
        />
        <span>{{ i ? p.next : p.previous }}</span>
        <b>{{ ui.experience[o].name }}</b>
      </RouterLink>
    </nav>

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
    linear-gradient(0deg, rgb(9 13 23 / 92%), rgb(9 13 23 / 58%) 30%, transparent 62%),
    linear-gradient(180deg, rgb(9 13 23 / 88%) var(--bar), transparent calc(var(--bar) * 2.4));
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
.facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px clamp(20px, 3vw, 56px);
  margin-bottom: 28px;
}
.facts dt {
  margin-bottom: 6px;
  color: var(--mute);
  font-size: 15px;
}
.facts dd {
  font: 600 clamp(18px, 1.5vw, 23px) / 1.32 var(--head);
}

.told {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px clamp(20px, 3vw, 56px);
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

/* The round as a line: the part that is played is the thick one. */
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
  background: var(--deep);
  content: '';
}
.flow .timed {
  margin-top: -3px;
  padding-top: 27px;
  border-top: 8px solid var(--sky);
}
.flow .timed::before {
  top: -11px;
  border-color: var(--sky);
}
.flow h3 {
  margin-bottom: 8px;
}
.flow h3 span {
  display: block;
  color: var(--sky);
  font-size: clamp(27px, 2.6vw, 42px);
  line-height: 1.15;
}
:lang(ta) .flow h3 span {
  font-size: clamp(22px, 2vw, 32px);
}

.full {
  width: 100%;
  margin-top: 14px;
}
.limits {
  margin-top: 14px;
}
.limits li {
  padding-block: 18px;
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
.try {
  gap: 14px;
}

.around {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px;
}
.around a {
  position: relative;
  display: grid;
  align-content: end;
  min-height: clamp(240px, 27vw, 480px);
  padding: clamp(20px, 2.6vw, 44px) var(--gap);
  overflow: hidden;
  isolation: isolate;
  text-decoration: none;
}
.around img {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.around a::after {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(0deg, rgb(9 13 23 / 88%), rgb(9 13 23 / 30%) 60%);
  content: '';
  transition: opacity 0.2s;
}
.around a:hover::after {
  opacity: 0.8;
}
.around a:focus-visible {
  outline-offset: -6px;
}
.around b {
  font: 600 clamp(26px, 2.8vw, 46px) / 1.15 var(--head);
  letter-spacing: -0.025em;
}
.around a:hover b {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 3px;
  text-underline-offset: 8px;
}
@media (max-width: 1000px) {
  .facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .flow {
    grid-template-columns: minmax(0, 1fr);
  }
  .flow li,
  .flow .timed {
    margin: 0;
    padding: 0 0 34px 30px;
    border-top: 0;
    border-left: 2px solid #55637a;
  }
  .flow .timed {
    margin-left: -3px;
    border-left: 8px solid var(--sky);
    padding-left: 27px;
  }
  .flow li::before {
    top: 4px;
    left: -8px;
  }
  .flow .timed::before {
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
  .second {
    margin-top: 40px;
  }
  .says,
  .told,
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
    gap: 8px;
    padding-block: 20px;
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
  td::before {
    display: block;
    color: var(--text);
    font-size: 14px;
    font-weight: 600;
    content: attr(data-head);
  }
}
@media (max-width: 560px) {
  .around {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
