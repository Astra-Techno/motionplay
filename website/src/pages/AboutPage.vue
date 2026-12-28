<script setup lang="ts">
/** The company: what exists, what is next, what is not claimed, and who is looked for. */
import { RouterLink } from 'vue-router';
import { about, aboutFilm } from '../content/about';
import { told } from '../content/company';
import { filmOf, posterOf } from '../experiences';
import EndCall from '../parts/EndCall.vue';
import PageHero from '../parts/PageHero.vue';
import { settings } from '../settings';
import { useSite } from '../site';

const { to, words, lang } = useSite();
const t = words(about);
const say = (text: string) => told(text, lang.value);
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
      <div class="wrap cols">
        <h2 v-reveal class="c6">{{ t.idea.title }}</h2>
        <div class="end6 stack">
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

    <section class="sec on-light">
      <div class="wrap">
        <h2 v-reveal class="where">{{ t.state.title }}</h2>
        <div class="state">
          <div v-for="(part, i) in [t.state.now, t.state.next]" :key="part.title">
            <h3>{{ part.title }}</h3>
            <ul class="rules" :class="{ plan: i }">
              <li v-for="l in part.list" :key="l">{{ say(l) }}</li>
            </ul>
            <p v-if="i" class="small">{{ t.state.note }}</p>
          </div>
        </div>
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

.where {
  max-width: 16em;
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
  padding-block: 16px;
  border-top: 1px solid var(--line);
}
dt {
  font: 600 19px/1.35 var(--head);
}

.state {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48px clamp(28px, 6vw, 112px);
  margin-top: clamp(32px, 4vw, 64px);
}
.state h3 {
  margin-bottom: 16px;
}
.state .small {
  margin-top: 18px;
}
.state li {
  position: relative;
  padding-block: 14px;
  padding-left: 34px;
}
/* Done: a full mark. Planned: an open one. */
.state li::before {
  position: absolute;
  top: 22px;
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
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(24px, 4vw, 72px);
  margin-top: clamp(28px, 3.6vw, 56px);
}
.claims div {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 2;
  gap: 10px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.claims dt {
  font-size: clamp(21px, 1.7vw, 27px);
  line-height: 1.24;
  letter-spacing: -0.015em;
}
:lang(ta) .claims dt {
  font-size: clamp(20px, 1.5vw, 24px);
  line-height: 1.35;
  letter-spacing: 0;
}

.looking li {
  display: grid;
  gap: 5px;
  padding-block: 18px;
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
  .state,
  .claims {
    grid-template-columns: minmax(0, 1fr);
  }
  .state {
    gap: 32px;
  }
  .claims div {
    grid-template-rows: none;
    gap: 6px;
    padding-block: 18px;
  }
}
</style>
