<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { experiences } from '../content/experiences';
import { home } from '../content/home';
import { experienceIds, experiencePath, filmOf, posterOf, type ExperienceId } from '../experiences';
import { film, picture } from '../media';
import { solutionIds, solutionPath, type SolutionId } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import PicView from '../parts/PicView.vue';
import SpecList from '../parts/SpecList.vue';
import { inWords, named, settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
const t = words(home);
const e = words(experiences);

// The finished page has the wide film's picture; a phone changes to its own cut when it runs.
const tall = ref(false);
onMounted(() => (tall.value = matchMedia('(max-width: 760px)').matches));
const heroFilm = computed(
  () => (tall.value && film('hero-tall')) || film('hero') || filmOf('skybound'),
);
const heroPoster = computed(
  () => (tall.value && picture('hero-tall', 900)) || picture('hero', 1920) || posterOf('skybound'),
);

const instead: Readonly<Record<SolutionId, ExperienceId>> = {
  // The realistic ones: at this size they carry the page until the scenes are there.
  schools: 'wall-volley',
  'play-areas': 'skybound',
  malls: 'cricket',
  events: 'wall-volley',
  corporate: 'cricket',
  home: 'skybound',
};
const industries = computed(() =>
  solutionIds.filter((id) => !settings.hiddenCategories.includes(id)),
);
const shown = ref<ExperienceId>('cricket');
const configInstead = { station: 'wall-volley', arena: 'cricket', mega: 'skybound' } as const;
</script>

<template>
  <div>
    <!-- 1 -->
    <section class="hero">
      <FilmView :src="heroFilm" :poster="heroPoster" :alt="t.hero.alt" fill first />
      <div class="shade"></div>
      <div class="wrap says">
        <h1>{{ t.hero.title }}</h1>
        <p class="lead">{{ t.hero.lead }}</p>
        <div class="row">
          <RouterLink class="btn" :to="to('/solutions/')">{{ t.hero.go }}</RouterLink>
          <RouterLink class="btn line" :to="{ path: to('/'), hash: '#demonstrations' }">{{
            named(t.hero.watch)
          }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- 2 -->
    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c7 stack big">
          <h2 v-reveal>{{ t.tracking.title }}</h2>
          <FilmView
            class="track"
            :src="film('tracking') ?? filmOf('wall-volley')"
            :poster="picture('tracking', 1600) ?? posterOf('wall-volley')"
            :alt="t.tracking.alt"
            sizes="(min-width: 900px) 58vw, 100vw"
          />
        </div>
        <div class="end4 points">
          <p class="lead">{{ t.tracking.lead }}</p>
          <dl>
            <div v-for="p in t.tracking.points" :key="p.name">
              <dt>{{ p.name }}</dt>
              <dd>{{ p.text }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <!-- 3 -->
    <section class="sec industries">
      <div class="wrap cols head">
        <h2 v-reveal class="c8">{{ t.industries.title }}</h2>
        <p class="lead end4">{{ t.industries.lead }}</p>
      </div>
      <article v-for="(id, i) in industries" :key="id" :class="{ turned: i % 2 }">
        <PicView
          :name="`scene-${id}`"
          :instead="instead[id]"
          :alt="t.industries.of[id].alt"
          concept
          sizes="(min-width: 900px) 64vw, 100vw"
          shape="16 / 10"
        />
        <div class="says stack">
          <p class="who">{{ ui.solution[id].name }}</p>
          <h3>{{ t.industries.of[id].title }}</h3>
          <p class="quiet">{{ t.industries.of[id].text }}</p>
          <RouterLink class="link" :to="to(solutionPath(id))"
            >{{ t.industries.see
            }}<span class="hide">: {{ ui.solution[id].name }}</span></RouterLink
          >
        </div>
      </article>
    </section>

    <!-- 4 -->
    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.experiences.title }}</h2>
          <p class="lead end4">{{ t.experiences.lead }}</p>
        </div>
        <ul class="covers">
          <li v-for="id in experienceIds" :key="id">
            <FilmView
              :src="filmOf(id)"
              :poster="posterOf(id)"
              :alt="ui.experience[id].name"
              sizes="(min-width: 900px) 55vw, 100vw"
            />
            <h3>
              <RouterLink :to="to(experiencePath(id))">{{ ui.experience[id].name }}</RouterLink>
            </h3>
            <p class="small">{{ e[id].category }}</p>
            <p>{{ e[id].about }}</p>
            <dl class="small">
              <div>
                <dt>{{ t.experiences.how }}</dt>
                <dd>{{ e[id].how }}</dd>
              </div>
              <div>
                <dt>{{ t.experiences.places }}</dt>
                <dd>{{ e[id].places }}</dd>
              </div>
            </dl>
          </li>
        </ul>
        <RouterLink class="btn line" :to="to('/experiences/')">{{ t.experiences.all }}</RouterLink>
      </div>
    </section>

    <!-- 5 -->
    <section class="sec on-light">
      <div class="wrap cols">
        <h2 v-reveal class="c8">{{ t.business.title }}</h2>
        <div class="c5 stack big">
          <p class="lead">{{ t.business.lead }}</p>
          <RouterLink class="btn" :to="to('/business/')">{{ t.business.go }}</RouterLink>
          <PicView
            name="business"
            :alt="t.business.alt"
            concept
            sizes="(min-width: 900px) 40vw, 100vw"
            shape="4 / 3"
          />
        </div>
        <ol class="end6 rules ways">
          <li v-for="b in t.business.list" :key="b.name">
            <h3>{{ b.name }}</h3>
            <p class="quiet">{{ b.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- 6 -->
    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.hardware.title }}</h2>
          <p class="lead end4">{{ t.hardware.lead }}</p>
        </div>
        <div class="configs">
          <article v-for="c in t.hardware.of" :key="c.id">
            <PicView
              :name="`config-${c.id}`"
              :instead="configInstead[c.id]"
              :alt="c.alt"
              :wide="1600"
              concept
              sizes="(min-width: 900px) 32vw, 100vw"
              shape="4 / 3"
            />
            <h3>{{ named(c.name) }}</h3>
            <p class="quiet">{{ c.text }}</p>
            <SpecList
              narrow
              :rows="[
                [t.hardware.rows.space, c.space],
                [t.hardware.rows.screen, c.screen],
                [t.hardware.rows.setup, c.setup],
                [t.hardware.rows.power, c.power],
                [t.hardware.rows.needs, c.needs],
              ]"
            />
          </article>
        </div>
        <div class="under">
          <p class="small">{{ named(t.hardware.note) }}</p>
          <RouterLink class="btn line" :to="to('/hardware/')">{{ t.hardware.go }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- 7 -->
    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="short">{{ t.steps.title }}</h2>
        <ol class="steps">
          <li v-for="(s, i) in t.steps.list" :key="s.name">
            <span aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ named(s.name) }}</h3>
            <p class="quiet">{{ s.text }}</p>
          </li>
        </ol>
        <p class="small">{{ t.steps.note }}</p>
      </div>
    </section>

    <!-- 8 -->
    <section class="sec on-deep">
      <div class="wrap cols">
        <h2 v-reveal class="c5">{{ t.benefits.title }}</h2>
        <dl class="end6 benefits">
          <div v-for="b in t.benefits.list" :key="b.name">
            <dt>{{ b.name }}</dt>
            <dd class="quiet">{{ b.text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <!-- 9 -->
    <section id="demonstrations" class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.proof.title }}</h2>
          <p class="lead end4">{{ t.proof.lead }}</p>
        </div>
        <div class="stage">
          <FilmView
            :key="shown"
            :src="filmOf(shown)"
            :poster="posterOf(shown)"
            :alt="ui.experience[shown].name"
            sizes="(min-width: 900px) 72vw, 100vw"
          />
          <div class="choose" role="group" :aria-label="t.proof.choose">
            <button
              v-for="id in experienceIds"
              :key="id"
              type="button"
              :aria-pressed="shown === id"
              @click="shown = id"
            >
              {{ ui.experience[id].name }}
            </button>
          </div>
        </div>
        <ul v-if="settings.clips.length" class="clips">
          <li v-for="c in settings.clips" :key="c.file">
            <video :src="c.file" :poster="c.poster" controls playsinline preload="none"></video>
            <p class="small">{{ inWords(c.words, lang) }}</p>
          </li>
        </ul>
        <div class="under">
          <p class="small">{{ t.proof.honest }}</p>
          <div class="stack live">
            <RouterLink class="btn" :to="to('/demos/dance/')">{{ t.proof.live }}</RouterLink>
            <p class="small">{{ t.proof.liveText }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 10 -->
    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  display: grid;
  align-items: end;
  min-height: min(100svh, 1100px);
  padding: calc(var(--bar) + 60px) 0 clamp(40px, 6vw, 96px);
}
/* The words stay readable whatever the film shows behind them. */
.shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(90deg, rgb(9 13 23 / 86%), rgb(9 13 23 / 45%) 48%, transparent 76%),
    linear-gradient(0deg, rgb(9 13 23 / 70%), transparent 45%);
  pointer-events: none;
}
.hero .says {
  position: relative;
  display: grid;
  gap: clamp(20px, 2vw, 32px);
}
.hero h1 {
  max-width: 11.5em;
}
.hero .lead {
  max-width: 44ch;
  color: #dbe3ee;
}

.track {
  width: 100%;
}
.points {
  display: grid;
  gap: 32px;
  align-content: end;
}
.points .lead {
  color: var(--text);
}
dt {
  font: 600 18px/1.35 var(--head);
}
.points dl div {
  padding-block: 15px;
  border-top: 1px solid var(--line);
}
.points dd {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}

.industries {
  padding-bottom: 0;
}
.industries .head {
  padding-bottom: clamp(44px, 5vw, 88px);
}
article.turned :deep(figure) {
  order: 2;
}
.industries article {
  display: grid;
  grid-template-columns: minmax(0, 16fr) minmax(0, 9fr);
  align-items: stretch;
  border-top: 1px solid var(--line);
}
.industries article.turned {
  grid-template-columns: minmax(0, 9fr) minmax(0, 16fr);
}
.industries :deep(figure) {
  position: relative;
}
.industries :deep(img) {
  height: 100%;
}
.industries :deep(figcaption),
.configs :deep(figcaption) {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 26px 14px 10px;
  background: linear-gradient(0deg, rgb(9 13 23 / 82%), transparent);
  color: #dbe3ee;
}
.industries .says {
  align-content: center;
  gap: 18px;
  padding: clamp(32px, 4.5vw, 84px);
}
.industries .says h3 {
  font-size: clamp(27px, 2.7vw, 44px);
  line-height: 1.08;
  letter-spacing: -0.025em;
}
:lang(ta) .industries .says h3 {
  font-size: clamp(23px, 2vw, 33px);
  line-height: 1.3;
  letter-spacing: 0;
}
.who {
  color: var(--sky);
  font-weight: 600;
}

.covers {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: clamp(48px, 5.5vw, 96px) clamp(16px, 2.4vw, 40px);
  margin-block: clamp(44px, 5vw, 88px);
}
.covers li {
  display: grid;
  gap: 8px;
  align-content: start;
  grid-column: 1 / -1;
}
.covers a {
  text-decoration: none;
}
.covers h3 {
  margin-top: 20px;
  font-size: clamp(26px, 2.4vw, 38px);
}
.covers a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 3px;
  text-underline-offset: 7px;
}
.covers dl {
  display: grid;
  gap: 4px;
  margin-top: 6px;
}
.covers dl div {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
}
.covers dt {
  color: var(--white);
  font: 600 15px/1.5 var(--body);
}
@media (min-width: 900px) {
  .covers li:nth-child(4n + 1),
  .covers li:nth-child(4n) {
    grid-column: span 7;
  }
  .covers li:nth-child(4n + 2),
  .covers li:nth-child(4n + 3) {
    grid-column: span 5;
    align-self: end;
  }
}

.ways {
  align-self: start;
}
.ways li {
  display: grid;
  gap: 4px;
}

.configs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 48px clamp(16px, 2.4vw, 40px);
  margin-top: clamp(44px, 5vw, 88px);
}
.configs article {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 4;
  gap: 14px;
}
.configs :deep(figure) {
  position: relative;
  margin-bottom: 10px;
}
.configs :deep(dl div) {
  padding-block: 12px;
}
.configs :deep(dt) {
  color: var(--mute);
  font: 500 15px/1.4 var(--body);
}
.configs :deep(dd) {
  color: var(--white);
}
.under {
  display: flex;
  flex-wrap: wrap;
  gap: 28px 60px;
  align-items: start;
  justify-content: space-between;
  margin-top: clamp(32px, 3.5vw, 56px);
}
.under > .small {
  max-width: 70ch;
}

.short {
  max-width: 15em;
}
.steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 40px clamp(16px, 2.4vw, 40px);
  margin-block: clamp(44px, 5vw, 80px) 32px;
}
.steps li {
  display: grid;
  gap: 12px;
  align-content: start;
  padding-top: 20px;
  border-top: 2px solid var(--blue);
}
.steps span {
  color: var(--blue);
  font: 500 clamp(56px, 6vw, 104px) / 1 var(--head);
  letter-spacing: -0.04em;
}

.benefits {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 clamp(20px, 3vw, 56px);
}
.benefits div {
  display: grid;
  gap: 6px;
  align-content: start;
  padding-block: 22px;
  border-top: 1px solid var(--line);
}

.stage {
  display: grid;
  grid-template-columns: minmax(0, 9fr) minmax(0, 3fr);
  gap: clamp(16px, 2.4vw, 40px);
  margin-top: clamp(44px, 5vw, 88px);
}
.choose {
  display: grid;
  align-content: end;
}
.choose button {
  padding: 15px 0;
  border: 0;
  border-top: 1px solid var(--line);
  background: none;
  color: var(--mute);
  font: 600 clamp(18px, 1.4vw, 22px) / 1.3 var(--head);
  text-align: left;
  cursor: pointer;
}
.choose button:hover {
  color: var(--white);
}
.choose [aria-pressed='true'] {
  border-top: 2px solid var(--sky);
  color: var(--white);
}
.live {
  gap: 10px;
}
.clips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 24px;
  margin-top: 40px;
}

@media (max-width: 900px) {
  .industries article,
  .industries article.turned {
    grid-template-columns: minmax(0, 1fr);
  }
  article.turned :deep(figure) {
    order: 0;
  }
  .industries .says {
    padding: 30px var(--gap) 56px;
  }
  .configs,
  .steps,
  .stage {
    grid-template-columns: minmax(0, 1fr);
  }
  .configs article {
    display: grid;
    grid-template-rows: none;
    grid-row: auto;
  }
  .choose {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 20px;
  }
}
@media (max-width: 760px) {
  .hero {
    min-height: 100svh;
  }
  .shade {
    background: linear-gradient(
      0deg,
      rgb(9 13 23 / 94%) 22%,
      rgb(9 13 23 / 66%) 56%,
      rgb(9 13 23 / 12%) 84%
    );
  }
  .hero :deep(button) {
    top: calc(var(--bar) + 8px);
    bottom: auto;
  }
  .benefits {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
