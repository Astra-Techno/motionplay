<script setup lang="ts">
/** The company: where it is made, why, by whom, on what it is built, what stands and where it goes. */
import { RouterLink } from 'vue-router';
import { about, aboutFilm } from '../content/about';
import { told } from '../content/company';
import { filmOf, posterOf } from '../experiences';
import { hasPicture } from '../media';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import PicView from '../parts/PicView.vue';
import { settings } from '../settings';
import { useSite } from '../site';

const { to, words, lang } = useSite();
const t = words(about);
const say = (text: string) => told(text, lang.value);
/** A photo of the founder takes its place here as soon as media/founder.webp is there. */
const photo = hasPicture('founder');
</script>

<template>
  <div>
    <section class="sec first hero">
      <div class="wrap">
        <h1>
          <span v-for="line in t.hero.title.split('\n')" :key="line">{{ line }} </span>
        </h1>
        <p class="lead">{{ say(t.hero.lead) }}</p>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c5">{{ t.idea.title }}</h2>
        <div class="end6 stack">
          <p v-for="(p, i) in t.idea.text" :key="p" :class="{ lead: !i }">{{ say(p) }}</p>
        </div>
      </div>
    </section>

    <section class="founder on-light" :class="{ photo }">
      <PicView
        v-if="photo"
        name="founder"
        :alt="say(t.founder.alt)"
        shape="4 / 5"
        sizes="(min-width: 900px) 42vw, 100vw"
      />
      <div class="wrap">
        <p class="quiet">{{ t.founder.role }}</p>
        <h2>{{ settings.company.founder }}</h2>
        <div class="stack">
          <p class="lead">{{ say(t.founder.lead) }}</p>
          <RouterLink class="go" :to="to('/contact/')">{{ say(t.founder.go) }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="engine">
      <FilmView
        :src="filmOf(aboutFilm)"
        :poster="posterOf(aboutFilm)"
        :alt="t.engine.alt"
        shape="16 / 9"
        sizes="100vw"
      />
      <div class="wrap cols">
        <h2 v-reveal class="c7">{{ t.engine.title }}</h2>
        <p class="lead end4 low">{{ t.engine.lead }}</p>
        <dl>
          <div v-for="p in t.engine.points" :key="p.name">
            <dt>{{ p.name }}</dt>
            <dd>{{ p.text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal>{{ t.road.title }}</h2>
        <ol class="road">
          <li v-for="s in t.road.steps" :key="s.when">
            <p class="when">{{ s.when }}</p>
            <h3>{{ s.title }}</h3>
            <ul>
              <li v-for="l in s.list" :key="l">{{ l }}</li>
            </ul>
          </li>
        </ol>
        <p class="small">{{ t.road.note }}</p>
      </div>
    </section>

    <section class="sec outward">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.outward.title }}</h2>
          <p class="lead end4 low">{{ t.outward.lead }}</p>
        </div>
        <ol>
          <li v-for="o in t.outward.list" :key="o.name">
            <h3>{{ o.name }}</h3>
            <div class="stack">
              <p>{{ say(o.text) }}</p>
              <RouterLink class="go" :to="to(o.path)">{{ o.go }}</RouterLink>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
/* No picture: there is no real one of the place yet, so the words are the picture. */
.hero {
  padding-bottom: clamp(56px, 7vw, 120px);
}
.hero h1 {
  font-size: clamp(44px, 9vw, 152px);
  line-height: 0.95;
}
:lang(ta) .hero h1 {
  font-size: clamp(33px, 6vw, 108px);
  line-height: 1.2;
}
.hero h1 span {
  display: block;
}
.hero h1 span + span {
  color: var(--mute);
}
.hero .lead {
  margin: clamp(28px, 4vw, 68px) 0 0 auto;
  width: min(100%, 34em);
}
.low {
  align-self: end;
}

/* The name as large as the page allows, with room for a photo beside it. */
.founder {
  display: grid;
  align-items: center;
}
.founder .wrap {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 4fr);
  gap: 10px clamp(24px, 5vw, 96px);
  align-items: end;
  padding-block: clamp(56px, 6vw, 104px);
}
.founder .quiet {
  grid-column: 1 / -1;
}
.founder h2 {
  font-size: clamp(54px, 12vw, 192px);
  line-height: 0.86;
  letter-spacing: -0.055em;
  overflow-wrap: anywhere;
}
.founder .stack {
  padding-bottom: 0.6vw;
}
.photo {
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
}
.photo .wrap {
  grid-template-columns: minmax(0, 1fr);
  width: auto;
  margin: 0;
  padding-inline: clamp(28px, 5vw, 96px) var(--gap);
}
.photo h2 {
  font-size: clamp(54px, 8vw, 150px);
}

/* The film dissolves into the page; the four layers stand on it. */
.engine {
  position: relative;
  background: var(--ink);
}
.engine .wrap {
  position: relative;
  padding-bottom: var(--space);
}
.engine dl {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
.engine dl div {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
dt {
  font: 500 clamp(19px, 1.4vw, 23px) / 1.3 var(--head);
}
dd {
  color: #b6c2d3;
  font-size: 16px;
  line-height: 1.5;
}
@media (min-width: 761px) {
  .engine .film {
    aspect-ratio: auto !important;
    height: min(56vw, 860px);
  }
  .engine .wrap {
    z-index: 1;
    margin-top: -15vw;
  }
  .engine .film :deep(button) {
    top: 24px;
    right: 24px;
    bottom: auto;
  }
  .engine .film::after {
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, var(--ink) 4%, rgb(23 32 51 / 74%) 26%, transparent 56%);
    content: '';
  }
}

/* A line through time: full where something stands, open where it is planned. */
.road {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-block: clamp(40px, 4.6vw, 80px) 32px;
}
.road > li {
  position: relative;
  display: grid;
  gap: 10px;
  align-content: start;
  padding: 30px clamp(16px, 2.2vw, 40px) 0 0;
  border-top: 2px solid var(--line);
}
.road > li:first-child {
  border-top-color: var(--blue);
}
.road > li::before {
  position: absolute;
  top: -9px;
  left: 0;
  width: 16px;
  height: 16px;
  border: 2px solid var(--blue);
  border-radius: 50%;
  background: var(--white);
  content: '';
}
.road > li:first-child::before {
  background: var(--blue);
}
.when {
  color: var(--blue);
  font: 600 17px/1.4 var(--head);
}
.road ul {
  display: grid;
  gap: 10px;
  margin-top: 4px;
  color: var(--mute);
  font-size: 16px;
  line-height: 1.45;
}

/* Three circles, from near to far. */
.outward ol {
  margin-top: clamp(32px, 4vw, 64px);
}
.outward li {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 16px clamp(24px, 5vw, 96px);
  align-items: center;
  padding-block: clamp(24px, 2.6vw, 44px);
  border-top: 1px solid var(--line);
}
.outward li:last-child {
  border-bottom: 1px solid var(--line);
}
.outward h3 {
  font-weight: 500;
  font-size: clamp(34px, 5.4vw, 96px);
  line-height: 1.02;
  letter-spacing: -0.04em;
}
:lang(ta) .outward h3 {
  font-size: clamp(28px, 3.8vw, 64px);
  line-height: 1.25;
  letter-spacing: 0;
}
.outward .stack {
  gap: 14px;
}

@media (max-width: 1000px) {
  .engine dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 28px;
  }
}
@media (max-width: 760px) {
  .engine .wrap {
    padding-top: 32px;
  }
  .founder .wrap,
  .photo,
  .outward li {
    grid-template-columns: minmax(0, 1fr);
  }
  .founder .stack {
    margin-top: 14px;
  }
  .photo .wrap {
    padding-inline: var(--gap);
  }
  .road {
    grid-template-columns: minmax(0, 1fr);
  }
  /* The line runs down the side. */
  .road > li {
    padding: 0 0 30px 30px;
    border-top: 0;
    border-left: 2px solid var(--line);
  }
  .road > li:first-child {
    border-left-color: var(--blue);
  }
  .road > li::before {
    top: 4px;
    left: -9px;
  }
  .road > li:last-child {
    padding-bottom: 0;
  }
}
@media (max-width: 520px) {
  .engine dl {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 20px;
  }
}
</style>
