<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { experiences } from '../content/experiences';
import { home } from '../content/home';
import { experienceIds, experiencePath, filmOf, posterOf, type ExperienceId } from '../experiences';
import { film, hasPicture, picture, uprightScreen } from '../media';
import { solutionIds, solutionPath } from '../nav';
import ConfigView from '../parts/ConfigView.vue';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import PicView from '../parts/PicView.vue';
import PoseFigure from '../parts/PoseFigure.vue';
import SpecList from '../parts/SpecList.vue';
import { inWords, named, settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
const t = words(home);
const e = words(experiences);

// The finished page has the wide film's picture; a phone changes to its own cut when it runs.
const tall = ref(false);
onMounted(() => (tall.value = matchMedia(uprightScreen).matches));
const heroFilm = computed(
  () =>
    (tall.value && film('hero-tall')) ||
    film('hero') ||
    // Its still stands alone until its film is there: another film would not go on from it.
    (picture('hero') ? undefined : filmOf('skybound')),
);
const heroPoster = computed(() => picture('hero', 1920) ?? posterOf('skybound'));

const industries = computed(() =>
  solutionIds.filter((id) => !settings.hiddenCategories.includes(id)),
);
/** With a scene for each, the industries are pictures; until then they are a list in large type. */
const scenes = computed(() => industries.value.every((id) => hasPicture(`scene-${id}`)));

// Not the one that the first screen may be showing.
const shown = ref<ExperienceId>('cricket');
/** On a phone the configurations are looked at one by one. */
const config = ref<'station' | 'arena' | 'mega'>('station');
</script>

<template>
  <div>
    <!-- 1 -->
    <section class="hero">
      <FilmView
        :src="heroFilm"
        :poster="heroPoster"
        :tall="picture('hero-tall', 900)"
        :alt="t.hero.alt"
        fill
        first
      />
      <div class="shade"></div>
      <p v-if="hasPicture('hero')" class="small mark">{{ ui.concept }}</p>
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
      <div class="wrap cols tracking">
        <div class="c7 track">
          <FilmView
            v-if="film('tracking')"
            :src="film('tracking')"
            :poster="picture('tracking', 1600)"
            :alt="t.tracking.alt"
            sizes="(min-width: 900px) 58vw, 100vw"
          />
          <div v-else class="figures" role="img" :aria-label="t.tracking.alt">
            <PoseFigure pose="raise" plain />
            <PoseFigure pose="raise" full />
          </div>
        </div>
        <div class="end4 points">
          <h2 v-reveal>{{ t.tracking.title }}</h2>
          <p>{{ t.tracking.lead }}</p>
          <dl class="rules">
            <div v-for="p in t.tracking.points" :key="p.name">
              <dt>{{ p.name }}</dt>
              <dd>{{ p.text }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <!-- 3 -->
    <section class="sec industries" :class="{ scenes }">
      <div class="wrap cols head">
        <h2 v-reveal class="c8">{{ t.industries.title }}</h2>
        <p class="lead end4">{{ t.industries.lead }}</p>
      </div>
      <div :class="{ wrap: !scenes }">
        <article v-for="(id, i) in industries" :key="id" :class="{ turned: i % 2 }">
          <PicView
            v-if="scenes"
            :name="`scene-${id}`"
            :alt="t.industries.of[id].alt"
            concept
            sizes="(min-width: 900px) 64vw, 100vw"
            shape="16 / 10"
          />
          <div class="says">
            <p class="who">{{ ui.solution[id].name }}</p>
            <h3>
              <RouterLink :to="to(solutionPath(id))">{{ t.industries.of[id].title }}</RouterLink>
            </h3>
            <p class="quiet">{{ t.industries.of[id].text }}</p>
          </div>
        </article>
        <p v-if="scenes" class="wrap small once">{{ ui.concept }}</p>
      </div>
    </section>

    <!-- 4 and 9: the experiences and their recordings are one place. -->
    <section id="demonstrations" class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.experiences.title }}</h2>
          <p class="end4 quiet">{{ t.experiences.lead }}</p>
        </div>
        <div class="stage">
          <FilmView
            :key="shown"
            class="screen"
            :src="filmOf(shown)"
            :poster="posterOf(shown)"
            :alt="ui.experience[shown].name"
            sizes="(min-width: 900px) 66vw, 100vw"
          />
          <div class="choose" role="group" :aria-label="t.experiences.choose">
            <button
              v-for="id in experienceIds"
              :key="id"
              type="button"
              :aria-pressed="shown === id"
              @click="shown = id"
            >
              {{ ui.experience[id].name }}
              <span>{{ e[id].category }}</span>
            </button>
          </div>
          <div class="about" aria-live="polite">
            <p>{{ e[shown].about }}</p>
            <dl class="small">
              <div>
                <dt>{{ t.experiences.how }}</dt>
                <dd>{{ e[shown].how }}</dd>
              </div>
              <div>
                <dt>{{ t.experiences.places }}</dt>
                <dd>{{ e[shown].places }}</dd>
              </div>
            </dl>
            <p class="ways">
              <RouterLink class="link" :to="to(experiencePath(shown))">{{
                t.experiences.see
              }}</RouterLink>
              <RouterLink class="link" :to="to('/experiences/')">{{
                t.experiences.all
              }}</RouterLink>
            </p>
          </div>
          <div class="live">
            <RouterLink class="btn" :to="to('/demos/dance/')">{{ t.experiences.live }}</RouterLink>
            <p class="small">{{ t.experiences.liveText }}</p>
          </div>
        </div>
        <ul v-if="settings.clips.length" class="clips">
          <li v-for="c in settings.clips" :key="c.file">
            <video :src="c.file" :poster="c.poster" controls playsinline preload="none"></video>
            <p class="small">{{ inWords(c.words, lang) }}</p>
          </li>
        </ul>
      </div>
    </section>

    <!-- 5 and 8 -->
    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <div class="c6 stack big">
            <h2 v-reveal>{{ t.business.title }}</h2>
            <p class="lead">{{ t.business.lead }}</p>
            <RouterLink class="btn" :to="to('/business/')">{{ t.business.go }}</RouterLink>
            <PicView
              class="operator"
              name="business"
              :alt="t.business.alt"
              concept
              sizes="(min-width: 900px) 48vw, 100vw"
              shape="16 / 9"
            />
          </div>
          <dl class="end5 rules models">
            <div v-for="b in t.business.list" :key="b.name">
              <dt>{{ b.name }}</dt>
              <dd>{{ b.text }}</dd>
            </div>
          </dl>
        </div>
        <div class="adds">
          <h3>{{ t.business.adds.title }}</h3>
          <dl>
            <div v-for="b in t.business.adds.list" :key="b.name">
              <dt>{{ b.name }}</dt>
              <dd>{{ b.text }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <!-- 6 -->
    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.hardware.title }}</h2>
          <p class="lead end4">{{ t.hardware.lead }}</p>
        </div>
        <div class="tabs" role="group" :aria-label="ui.menu.hardware">
          <button
            v-for="c in t.hardware.of"
            :key="c.id"
            type="button"
            :aria-pressed="config === c.id"
            @click="config = c.id"
          >
            {{ c.name.replace('{brand} ', '') }}
          </button>
        </div>
        <div class="configs">
          <article v-for="c in t.hardware.of" :key="c.id" :class="{ off: config !== c.id }">
            <ConfigView
              :id="c.id"
              :alt="c.alt"
              sizes="(min-width: 900px) 32vw, 100vw"
              shape="4 / 3"
              unmarked
            />
            <h3>{{ named(c.name) }}</h3>
            <p class="quiet">{{ c.text }}</p>
            <SpecList
              narrow
              :rows="[
                [t.hardware.rows.space, settings.packages[c.id]?.space || c.space],
                [t.hardware.rows.screen, settings.packages[c.id]?.screen || c.screen],
                [t.hardware.rows.setup, settings.packages[c.id]?.setup || c.setup],
                [t.hardware.rows.power, settings.packages[c.id]?.power || c.power],
                [t.hardware.rows.needs, settings.packages[c.id]?.needs || c.needs],
              ]"
            />
          </article>
        </div>
        <div class="under">
          <p class="small">
            <template v-if="hasPicture('config-station')">{{ ui.concept }}. </template
            >{{ named(t.hardware.note) }}
          </p>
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
  --top: linear-gradient(rgb(9 13 23 / 72%), transparent 150px);

  background:
    var(--top), linear-gradient(90deg, rgb(9 13 23 / 86%), rgb(9 13 23 / 45%) 48%, transparent 76%),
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
/* On a wide screen the words stand beside the player, not over them. */
@media (min-width: 901px) {
  .hero h1 {
    max-width: 43vw;
  }
  .hero :deep(:is(img, video)) {
    object-position: 82% 50%;
  }
}
.mark {
  position: absolute;
  right: 72px;
  bottom: 22px;
  color: #dbe3ee;
}
.hero .lead {
  max-width: 44ch;
  color: #dbe3ee;
}

dt {
  font: 600 18px/1.35 var(--head);
}
dd {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}

.tracking {
  align-items: center;
}
.figures {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  background: var(--ink);
  color: var(--white);
}
.figures > :deep(svg) {
  box-sizing: border-box;
  height: clamp(280px, 40vw, 620px);
  padding: 9% 6%;
}
/* On the left what the camera sees, on the right what the software keeps of it. */
.figures > :deep(svg:first-child) {
  background: #55647b;
  color: var(--ink);
}
.figures > :deep(svg:last-child) {
  --dot: var(--sky);
}
.points {
  display: grid;
  gap: clamp(18px, 1.8vw, 28px);
}
.points h2 {
  font-size: clamp(33px, 3.5vw, 58px);
}
:lang(ta) .points h2 {
  font-size: clamp(27px, 2.5vw, 40px);
}
.points .rules > * {
  padding-block: 13px;
}

.industries .head {
  padding-bottom: clamp(28px, 4vw, 64px);
}
.industries article {
  border-top: 1px solid var(--line);
}
.industries article:last-child {
  border-bottom: 1px solid var(--line);
}
.industries .says {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 5fr) minmax(0, 4fr);
  gap: 10px clamp(16px, 2.4vw, 40px);
  align-items: baseline;
  padding-block: clamp(20px, 2.2vw, 34px);
}
.industries h3 {
  font-size: clamp(23px, 2.5vw, 40px);
  line-height: 1.12;
  letter-spacing: -0.02em;
}
:lang(ta) .industries h3 {
  font-size: clamp(20px, 1.9vw, 30px);
  line-height: 1.32;
  letter-spacing: 0;
}
.industries a {
  text-decoration: none;
}
.industries a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 3px;
  text-underline-offset: 7px;
}
.who {
  color: var(--sky);
  font-weight: 600;
}

/* With the scenes: pictures to the edge of the screen, turn by turn on the left and the right. */
.scenes {
  padding-bottom: 0;
}
.scenes article {
  display: grid;
  grid-template-columns: minmax(0, 16fr) minmax(0, 9fr);
}
.scenes article.turned {
  grid-template-columns: minmax(0, 9fr) minmax(0, 16fr);
}
.scenes article.turned :deep(figure) {
  order: 2;
}
.scenes :deep(figure) {
  position: relative;
}
.scenes :deep(img) {
  height: 100%;
}
.scenes :deep(figcaption) {
  position: absolute;
  inset: auto 0 0;
  padding: 26px 14px 10px;
  background: linear-gradient(0deg, rgb(9 13 23 / 82%), transparent);
  color: #dbe3ee;
}
.scenes .says {
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  align-content: center;
  padding: clamp(32px, 4.5vw, 84px);
}
.once {
  display: none;
}

.stage {
  display: grid;
  grid-template-columns: minmax(0, 17fr) minmax(0, 7fr);
  gap: clamp(20px, 2.2vw, 36px) clamp(16px, 2.4vw, 40px);
  margin-top: clamp(32px, 4vw, 64px);
}
.choose {
  display: grid;
  grid-auto-rows: 1fr;
}
.choose button {
  display: grid;
  gap: 2px;
  align-content: center;
  padding: 10px 0;
  border: 0;
  border-top: 1px solid var(--line);
  background: none;
  color: var(--mute);
  font: 600 clamp(17px, 1.6vw, 25px) / 1.25 var(--head);
  text-align: left;
  cursor: pointer;
}
.choose span {
  font: 400 15px/1.35 var(--body);
}
.choose button:hover {
  color: var(--white);
}
.choose [aria-pressed='true'] {
  border-top: 2px solid var(--sky);
  color: var(--white);
}
.about {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px clamp(16px, 2.4vw, 40px);
  align-content: start;
}
.about dl {
  display: grid;
  gap: 8px;
  align-content: start;
}
.about dt {
  color: var(--white);
  font: 600 15px/1.4 var(--body);
}
.about dd {
  font-size: 15px;
}
.ways {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  gap: 8px 32px;
  max-width: none;
}
.live {
  display: grid;
  gap: 10px;
  align-content: start;
  justify-items: start;
}
.clips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 24px;
  margin-top: 48px;
}

.operator {
  width: 100%;
}
/* Three roles, set large: the last one ends level with the picture beside them. */
.models {
  align-self: end;
}
.models > * {
  display: grid;
  gap: 8px;
  padding-block: clamp(22px, 2.4vw, 40px);
}
.models > :last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.models dt {
  font-size: clamp(26px, 2.5vw, 44px);
  line-height: 1.12;
  letter-spacing: -0.02em;
}
:lang(ta) .models dt {
  font-size: clamp(23px, 2vw, 34px);
  line-height: 1.3;
  letter-spacing: 0;
}
.adds {
  display: grid;
  gap: 24px;
  margin-top: clamp(44px, 5vw, 88px);
}
.adds dl {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
.adds dl div {
  display: grid;
  gap: 6px;
  align-content: start;
  padding-top: 16px;
  border-top: 2px solid var(--blue);
}

.tabs {
  display: none;
}
.configs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 48px clamp(16px, 2.4vw, 40px);
  margin-top: clamp(28px, 4vw, 64px);
}
.configs article {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 4;
  gap: 14px;
}
.configs :deep(figure) {
  margin-bottom: 10px;
}
/* The numbers are explained on the page of the configurations; here the plan speaks for itself. */
.configs :deep(.mark:not(.player)),
.configs :deep(.mark text) {
  display: none;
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
  gap: 24px 60px;
  align-items: start;
  justify-content: space-between;
  margin-top: clamp(28px, 3vw, 48px);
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
  gap: 28px clamp(16px, 2.4vw, 40px);
  margin-top: clamp(32px, 4vw, 64px);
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
  font: 500 clamp(44px, 6vw, 104px) / 1 var(--head);
  letter-spacing: -0.04em;
}

@media (max-width: 1100px) {
  .adds dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 24px;
  }
}
@media (max-width: 899px) {
  .sec {
    padding-block: clamp(56px, 8vw, 88px);
  }
  .industries.scenes {
    padding-bottom: 32px;
  }
  .industries .says {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .stage {
    grid-template-columns: minmax(0, 1fr);
  }
  .choose {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 20px;
  }
  .choose button {
    align-content: start;
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
    margin-top: 28px;
  }
  .tabs button {
    min-height: 48px;
    padding: 10px 0;
    border: 0;
    border-bottom: 2px solid var(--line);
    background: none;
    color: var(--mute);
    font: 600 19px/1.3 var(--head);
    text-align: left;
    cursor: pointer;
  }
  .tabs [aria-pressed='true'] {
    border-color: var(--sky);
    color: var(--white);
  }
  .configs {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 20px;
  }
  .configs article {
    grid-template-rows: none;
    grid-row: auto;
    gap: 8px;
  }
  .configs .off {
    display: none;
  }
  .configs :deep(svg) {
    max-height: 300px;
  }
  .configs :deep(dl div) {
    grid-template-columns: minmax(0, 3fr) minmax(0, 5fr);
    padding-block: 9px;
  }
  .steps {
    grid-template-columns: minmax(0, 1fr);
  }
  .steps li {
    grid-template-columns: 52px minmax(0, 1fr);
    gap: 4px 12px;
    padding-top: 16px;
  }
  .steps span {
    grid-row: span 2;
  }
}
@media (max-width: 899px) {
  /* The first scene large, the others small beside their words: short, and still pictures. */
  .scenes article,
  .scenes article.turned {
    grid-template-columns: 38vw minmax(0, 1fr);
    width: min(100% - 2 * var(--gap), var(--wide));
    margin-inline: auto;
  }
  /* Tamil words are long. */
  .scenes article:lang(ta) {
    grid-template-columns: 30vw minmax(0, 1fr);
  }
  .scenes article:first-child {
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
    border-top: 0;
  }
  .scenes article.turned :deep(figure) {
    order: 0;
  }
  .scenes article:not(:first-child) {
    padding-block: 18px;
  }
  .scenes :deep(figcaption) {
    display: none;
  }
  .scenes article:not(:first-child) :deep(img) {
    height: auto;
    aspect-ratio: 1 !important;
  }
  .scenes .says {
    gap: 6px;
    padding: 0 0 0 18px;
  }
  .scenes article:first-child .says {
    padding: 20px var(--gap);
  }
  .once {
    display: block;
    max-width: none;
    margin-top: 16px;
  }
}
/* As `uprightScreen` in media.ts. */
@media (max-width: 760px), (max-width: 900px) and (orientation: portrait) {
  .hero {
    min-height: 100svh;
    padding-bottom: 52px;
  }
  .shade {
    background:
      var(--top),
      linear-gradient(0deg, rgb(9 13 23 / 94%) 22%, rgb(9 13 23 / 66%) 56%, rgb(9 13 23 / 12%) 84%);
  }
  .hero :deep(button) {
    top: calc(var(--bar) + 8px);
    bottom: auto;
  }
  .mark {
    right: var(--gap);
    bottom: 14px;
    left: var(--gap);
    max-width: none;
    font-size: 12px;
    text-align: right;
  }
}
@media (max-width: 760px) {
  .choose {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .about {
    grid-template-columns: minmax(0, 1fr);
  }
  .live {
    justify-items: stretch;
  }
  .adds dl {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 14px;
  }
  .adds dl div {
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
}
</style>
