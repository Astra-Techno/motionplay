<script setup lang="ts">
/** The company: what exists, what is next, what is not claimed, and who is looked for. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { about, aboutFilm } from '../content/about';
import { told } from '../content/company';
import { experienceIds, experiencePath, filmOf, posterOf } from '../experiences';
import EndCall from '../parts/EndCall.vue';
import PageHero from '../parts/PageHero.vue';
import SpecList from '../parts/SpecList.vue';
import { settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
const t = words(about);
const say = (text: string) => told(text, lang.value);
const rows = computed(() => t.value.facts.rows.map(([name, text]) => [name, say(text)] as const));
</script>

<template>
  <div>
    <PageHero
      class="top"
      :title="say(t.hero.title)"
      :lead="say(t.hero.lead)"
      :film="filmOf(aboutFilm)"
      :poster="posterOf(aboutFilm)"
      :alt="t.hero.alt"
    />

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="idea">{{ t.idea.title }}</h2>
        <div class="three">
          <p v-for="p in t.idea.text" :key="p">{{ say(p) }}</p>
        </div>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c5 stack who">
          <p class="quiet">{{ t.founder.role }}</p>
          <h2>{{ settings.company.founder }}</h2>
          <p class="lead">{{ t.founder.lead }}</p>
        </div>
        <div class="end6">
          <h3>{{ t.founder.title }}</h3>
          <dl class="built">
            <div v-for="p in t.founder.points" :key="p.name">
              <dt>{{ p.name }}</dt>
              <dd class="quiet">{{ say(p.text) }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section class="sec engine">
      <div class="wrap cols">
        <h2 v-reveal class="c7">{{ t.engine.title }}</h2>
        <p class="lead end4">{{ t.engine.lead }}</p>
      </div>
      <!-- Edge to edge without gaps in between: six modules of one thing. -->
      <ul>
        <li v-for="id in experienceIds" :key="id">
          <RouterLink :to="to(experiencePath(id))">
            <img
              :src="posterOf(id).src"
              :srcset="posterOf(id).set"
              sizes="(min-width: 900px) 40vw, 80vw"
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span>
              <b>{{ ui.experience[id].name }}</b>
              {{ ui.experience[id].line }}
            </span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.state.title }}</h2>
          <p class="lead end4 asof">{{ t.state.lead }}</p>
        </div>
        <div class="state">
          <div v-for="(part, i) in [t.state.now, t.state.next]" :key="part.title">
            <h3>{{ part.title }}</h3>
            <ul class="rules" :class="{ plan: i }">
              <li v-for="l in part.list" :key="l">{{ say(l) }}</li>
            </ul>
          </div>
        </div>
        <p class="small">{{ t.state.note }}</p>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <h2 v-reveal>{{ t.claims.title }}</h2>
        <dl class="claims">
          <div v-for="c in t.claims.list" :key="c.name">
            <dt>{{ c.name }}</dt>
            <dd class="quiet">{{ say(c.text) }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.looking.title }}</h2>
          <p class="lead">{{ t.looking.lead }}</p>
        </div>
        <ul class="end6 rules looking">
          <li v-for="l in t.looking.list" :key="l.name">
            <h3>
              <RouterLink :to="to(l.path)">{{ l.name }}</RouterLink>
            </h3>
            <p class="quiet">{{ l.text }}</p>
          </li>
        </ul>
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols">
        <h2 class="c5">{{ t.facts.title }}</h2>
        <SpecList class="end6" :rows="rows" />
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
.top :deep(h1) {
  font-size: clamp(40px, 5.6vw, 92px);
}
:lang(ta) .top :deep(h1) {
  font-size: clamp(31px, 4vw, 66px);
}

.idea {
  max-width: 13em;
  font-size: clamp(38px, 6vw, 100px);
  line-height: 1;
}
:lang(ta) .idea {
  max-width: 17em;
  font-size: clamp(30px, 4.3vw, 70px);
  line-height: 1.24;
}
.three {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px clamp(20px, 3.4vw, 64px);
  margin-top: clamp(40px, 5vw, 84px);
}

.who h2 {
  font-size: clamp(44px, 6vw, 100px);
}
:lang(ta) .who h2 {
  font-size: clamp(40px, 5.4vw, 88px);
}
.built {
  margin-top: 22px;
}
.built div {
  display: grid;
  gap: 6px;
  padding-block: 22px;
  border-top: 1px solid var(--line);
}
dt {
  font: 600 19px/1.35 var(--head);
}

.engine {
  padding-bottom: 0;
}
.engine ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: clamp(40px, 5vw, 80px);
}
.engine li {
  overflow: hidden;
}
.engine a {
  display: block;
  text-decoration: none;
}
.engine a:focus-visible {
  outline-offset: -3px;
}
.engine img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
.engine span {
  display: block;
  padding: 20px 16px 40px var(--gap);
  color: var(--mute);
  font-size: 15px;
  line-height: 1.45;
}
.engine b {
  display: block;
  color: var(--white);
  font: 600 clamp(17px, 1.3vw, 21px) / 1.3 var(--head);
}
.engine a:hover b {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}

.asof {
  align-self: end;
}
.state {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48px clamp(28px, 6vw, 112px);
  margin-block: clamp(40px, 5vw, 80px) 36px;
}
.state h3 {
  margin-bottom: 20px;
}
.state li {
  position: relative;
  padding-left: 34px;
}
/* Done: a full mark. Planned: an open one. */
.state li::before {
  position: absolute;
  top: 26px;
  left: 2px;
  width: 11px;
  height: 11px;
  border: 2px solid var(--blue);
  background: var(--blue);
  content: '';
}
.state .plan li::before {
  background: none;
}
.state .plan li {
  color: var(--mute);
}

.claims {
  margin-top: clamp(36px, 4.5vw, 72px);
}
.claims div {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 10px clamp(24px, 5vw, 96px);
  align-items: baseline;
  padding-block: clamp(22px, 2.2vw, 36px);
  border-top: 1px solid var(--line);
}
.claims div:last-child {
  border-bottom: 1px solid var(--line);
}
.claims dt {
  font-size: clamp(22px, 2.5vw, 40px);
  line-height: 1.16;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
:lang(ta) .claims dt {
  font-size: clamp(20px, 1.8vw, 29px);
  line-height: 1.35;
  letter-spacing: 0;
}

.looking li {
  display: grid;
  gap: 8px;
  padding-block: 26px;
}
.looking a {
  text-decoration: none;
}
.looking a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 6px;
}

@media (max-width: 900px) {
  .three,
  .state,
  .claims div {
    grid-template-columns: minmax(0, 1fr);
  }
  .engine ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .engine li:nth-child(even) span {
    padding-left: 14px;
  }
  .engine span {
    padding-bottom: 30px;
  }
  .who {
    margin-bottom: 20px;
  }
}
</style>
