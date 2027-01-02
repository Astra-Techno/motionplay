<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { experiences } from '../content/experiences';
import { home } from '../content/home';
import {
  coverOf,
  experiencePath,
  filmOf,
  played,
  posterOf,
  type ExperienceId,
} from '../experiences';
import { useAppVersion } from '../lib/appVersion';
import type { Model } from '../lib/calculator';
import { kinds, type Calculation, type Kind } from '../lib/enquiry';
import { film, hasPicture, picture, uprightScreen } from '../media';
import { contactPath, partnerPath, solutionIds, solutionPath } from '../nav';
import CompactCalculator from '../parts/CompactCalculator.vue';
import ConfigView from '../parts/ConfigView.vue';
import FilmView from '../parts/FilmView.vue';
import FloorLine from '../parts/FloorLine.vue';
import PhotoPanel from '../parts/PhotoPanel.vue';
import PicView from '../parts/PicView.vue';
import QuickEnquiry from '../parts/QuickEnquiry.vue';
import SpecList from '../parts/SpecList.vue';
import { inWords, named, settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
const t = words(home);
const e = words(experiences);
const newest = useAppVersion();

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

/**
 * Skybound stands large (cricket opens the page already), the others under it, each with its group. The studio's film
 * stands beside the live demonstration as long as that has no picture of its own: never twice.
 */
const live = hasPicture('live');
const others = computed(() =>
  (
    [
      ['cricket', t.value.experiences.groups.sports],
      ['wall-volley', t.value.experiences.groups.sports],
      ['brain-jump', t.value.experiences.groups.learning],
      ['dance-twin', t.value.experiences.groups.entertainment],
      ['dance-studio', t.value.experiences.groups.entertainment],
    ] as const satisfies readonly (readonly [ExperienceId, string])[]
  ).filter(([id]) => live || id !== 'dance-studio'),
);

/** On a phone the configurations are looked at one by one. */
const config = ref<'station' | 'arena' | 'mega'>('station');

/** The three offers beside the form at the end. */
const kind = ref<Kind>('demo');
/** What the visitor worked out goes along with the enquiry at the end of the page. */
const sums = ref<Calculation>();
const wanted = ref<string>();
const solution: Readonly<Record<Model, string>> = {
  'gaming-centre': 'operator',
  'event-rental': 'event-partner',
  'school-installation': 'schools',
  'mall-attraction': 'malls',
};
function worked(calculation: Calculation, model: Model) {
  sums.value = calculation;
  wanted.value = solution[model];
}
</script>

<template>
  <div>
    <!-- 1: what it is -->
    <section class="hero">
      <FilmView
        :src="heroFilm"
        :poster="heroPoster"
        :tall="picture('hero-tall', 900)"
        :alt="t.hero.alt"
        fill
        first
        :begin="0"
      />
      <div class="shade"></div>
      <p v-if="hasPicture('hero')" class="small mark">{{ ui.concept }}</p>
      <div class="wrap says">
        <h1>
          <span v-for="line in t.hero.title" :key="line">{{ line }} </span>
        </h1>
        <p class="lead">{{ t.hero.lead }}</p>
        <div class="row">
          <RouterLink class="btn" :to="to('/business/')">{{ t.hero.go }}</RouterLink>
          <RouterLink class="btn line" :to="to(contactPath('demo'))">{{ t.hero.demo }}</RouterLink>
          <RouterLink class="go watch" :to="{ path: to('/'), hash: '#in-action' }">{{
            named(t.hero.watch)
          }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- 2: for whom -->
    <section class="sec on-white">
      <div class="wrap">
        <div class="cols head">
          <h2 v-reveal class="c7">{{ t.industries.title }}</h2>
          <p class="lead end4">{{ t.industries.lead }}</p>
        </div>
        <div class="tiles">
          <PhotoPanel
            v-for="id in industries"
            :key="id"
            :image="`scene-${id}`"
            :alt="t.industries.of[id].alt"
            :title="ui.solution[id].name"
            :text="t.industries.of[id].title"
            :to="to(solutionPath(id))"
            :go="t.industries.see"
            shape="8 / 9"
          />
        </div>
        <p class="small once">{{ ui.concept }}</p>
      </div>
    </section>

    <!-- 3: a business of one's own -->
    <section class="business">
      <div class="opening">
        <img
          v-if="hasPicture('business')"
          :src="picture('business')!.src"
          :srcset="picture('business')!.set"
          sizes="100vw"
          :alt="t.business.alt"
          loading="lazy"
          decoding="async"
        />
        <div class="wrap">
          <h2 v-reveal>{{ t.business.title }}</h2>
          <p class="lead">{{ t.business.lead }}</p>
          <RouterLink class="btn" :to="to('/business/')">{{ t.business.go }}</RouterLink>
        </div>
        <p class="small mark">{{ ui.concept }}</p>
      </div>
      <div class="wrap models rail">
        <ul class="labels" aria-hidden="true">
          <li></li>
          <li v-for="r in t.business.rows" :key="r">{{ r }}</li>
        </ul>
        <article v-for="b in t.business.list" :key="b.page">
          <h3>{{ b.name }}</h3>
          <dl>
            <div v-for="(text, i) in b.of" :key="i">
              <dt>{{ t.business.rows[i] }}</dt>
              <dd>
                <RouterLink v-if="i === 4" class="link" :to="to(partnerPath(b.page))">{{
                  text
                }}</RouterLink>
                <template v-else>{{ text }}</template>
              </dd>
            </div>
          </dl>
        </article>
      </div>
      <div class="wrap week">
        <h3>{{ t.business.week.title }}</h3>
        <ol class="rail">
          <li v-for="[day, place, use] in t.business.week.days" :key="day">
            <span>{{ day }}</span>
            <b>{{ place }}</b>
            <span class="quiet">{{ use }}</span>
          </li>
        </ol>
        <p class="small">{{ t.business.week.note }}</p>
      </div>
    </section>

    <!-- 4: what it could bring in -->
    <section id="calculator" class="sec on-light">
      <div class="wrap">
        <div class="cols head">
          <h2 v-reveal class="c7">{{ t.calculator.title }}</h2>
          <p class="lead end4">{{ t.calculator.lead }}</p>
        </div>
        <CompactCalculator @changed="worked" />
      </div>
    </section>

    <!-- 5: what is played -->
    <section class="sec">
      <div class="wrap">
        <div class="cols head">
          <h2 v-reveal class="c8">{{ t.experiences.title }}</h2>
          <p class="lead end4">{{ played ? t.experiences.leadPlayed : t.experiences.lead }}</p>
        </div>
      </div>
      <div class="large">
        <FilmView
          :src="filmOf('skybound')"
          :poster="posterOf('skybound')"
          :alt="ui.experience.skybound.name"
          fill
        />
        <div class="wrap">
          <p class="group">{{ t.experiences.groups.adventure }}</p>
          <h3>{{ ui.experience.skybound.name }}</h3>
          <p>{{ t.experiences.large }}</p>
          <RouterLink class="go" :to="to(experiencePath('skybound'))">{{
            t.experiences.see
          }}</RouterLink>
        </div>
      </div>
      <div class="wrap">
        <ul class="gallery rail" :class="{ five: live }">
          <li v-for="[id, group] in others" :key="id">
            <RouterLink :to="to(experiencePath(id))">
              <img
                :src="coverOf(id).src"
                :srcset="coverOf(id).set"
                sizes="(min-width: 760px) 40vw, 82vw"
                alt=""
                loading="lazy"
                decoding="async"
              />
              <span class="group">{{ group }}</span>
              <h3>{{ ui.experience[id].name }}</h3>
              <span class="quiet">{{ e[id].about }}</span>
            </RouterLink>
          </li>
        </ul>
        <RouterLink class="go" :to="to('/experiences/')">{{ t.experiences.all }}</RouterLink>
      </div>
    </section>

    <!-- 6: what it stands on -->
    <section class="sec on-white">
      <div class="wrap">
        <div class="cols head">
          <h2 v-reveal class="c7">{{ t.hardware.title }}</h2>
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
            <p class="status" :class="c.id">{{ c.status }}</p>
            <SpecList
              narrow
              :rows="[
                [t.hardware.rows.screen, settings.packages[c.id]?.screen || c.screen],
                [t.hardware.rows.needs, settings.packages[c.id]?.needs || c.needs],
                [t.hardware.rows.space, settings.packages[c.id]?.space || c.space],
                [t.hardware.rows.carry, c.carry],
                [t.hardware.rows.suits, c.suits],
                [t.hardware.rows.setup, settings.packages[c.id]?.setup || c.setup],
              ]"
            />
          </article>
        </div>
        <div class="under">
          <div class="row">
            <RouterLink class="btn" :to="to(contactPath('quote'))">{{
              t.hardware.quote
            }}</RouterLink>
            <RouterLink class="go" :to="to('/hardware/')">{{ t.hardware.go }}</RouterLink>
          </div>
          <p class="small">
            <template v-if="hasPicture('config-station')">{{ ui.concept }}. </template
            >{{ t.hardware.note }}
          </p>
        </div>
      </div>
    </section>

    <!-- 7: how it works -->
    <section class="technology">
      <div class="seen">
        <FilmView
          :src="film('tracking')"
          :poster="picture('tracking', 1600)"
          :alt="t.technology.alt"
          fill
        />
        <div class="wrap">
          <h2 v-reveal>{{ t.technology.title }}</h2>
          <p class="lead">{{ t.technology.lead }}</p>
          <RouterLink class="go" :to="to('/technology/')">{{ t.technology.go }}</RouterLink>
        </div>
        <p class="small mark">{{ t.technology.caption }}</p>
      </div>
      <dl class="wrap points">
        <div v-for="p in t.technology.points" :key="p.name">
          <dt>{{ p.name }}</dt>
          <dd>{{ p.text }}</dd>
        </div>
      </dl>
    </section>

    <!-- 8: seeing it move -->
    <section id="in-action" class="sec on-light">
      <div class="wrap cols action">
        <div class="c7">
          <PicView
            v-if="live"
            name="live"
            :alt="t.action.picture"
            concept
            :wide="1600"
            sizes="(min-width: 900px) 58vw, 100vw"
            shape="16 / 9"
          />
          <FilmView
            v-else
            :src="film('dance-studio')"
            :poster="picture('dance-studio', 1600)"
            :alt="t.action.alt"
            sizes="(min-width: 900px) 58vw, 100vw"
          />
          <p v-if="!live" class="small once">{{ t.action.caption }}</p>
        </div>
        <div class="end5 stack">
          <h2 v-reveal>{{ named(t.action.title) }}</h2>
          <p class="lead">{{ t.action.lead }}</p>
          <RouterLink class="btn" :to="to('/demos/dance/')">{{ t.action.live }}</RouterLink>
          <p class="small">{{ t.action.liveText }}</p>
          <RouterLink class="link" :to="`${to('/experiences/')}#demos`">{{
            t.action.all
          }}</RouterLink>
          <p class="app">
            <RouterLink class="go" :to="to('/download/')" data-testid="home-app">{{
              t.action.app
            }}</RouterLink>
            <span v-if="newest?.version" class="small"
              >{{ t.action.version }} {{ newest.version }}</span
            >
            <span class="small free" data-testid="home-free">{{ t.action.free }}</span>
          </p>
        </div>
      </div>
      <!-- Films of real players, once there are some and they have agreed. -->
      <ul v-if="settings.clips.length" class="wrap clips">
        <li v-for="c in settings.clips" :key="c.file">
          <video :src="c.file" :poster="c.poster" controls playsinline preload="none"></video>
          <p class="small">{{ inWords(c.words, lang) }}</p>
        </li>
      </ul>
    </section>

    <!-- 9: together -->
    <section class="sec partners">
      <FloorLine />
      <div class="wrap cols">
        <div class="c6 stack big">
          <h2 v-reveal>{{ t.partners.title }}</h2>
          <p class="lead">{{ t.partners.lead }}</p>
          <RouterLink class="btn light" :to="to(contactPath('partnership'))">{{
            named(t.partners.go)
          }}</RouterLink>
        </div>
        <ul class="end5">
          <li v-for="p in t.partners.list" :key="p.id">
            <RouterLink :to="to(partnerPath(p.id))">
              <b class="go">{{ p.name }}</b>
              <span>{{ p.text }}</span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- 10: getting in touch -->
    <QuickEnquiry
      :title="named(t.end.title)"
      :lead="t.end.lead"
      :kind="kind"
      :calculator="sums"
      :solution="wanted"
    >
      <div class="about-it" role="group" :aria-label="ui.form.kind.label">
        <button
          v-for="k in kinds.slice(0, 3)"
          :key="k"
          type="button"
          :aria-pressed="kind === k"
          @click="kind = k"
        >
          {{ ui.form.kind[k] }}
        </button>
      </div>
    </QuickEnquiry>
  </div>
</template>

<style scoped>
h2 {
  /* Two sentences, two lines. */
  white-space: pre-line;
}
.head {
  align-items: end;
  padding-bottom: clamp(26px, 3.2vw, 52px);
}
.once {
  margin-top: 12px;
}
.mark {
  position: absolute;
  right: 72px;
  bottom: 18px;
  z-index: 1;
  color: #dbe3ee;
  font-size: 13px;
}

/* 1 */
.hero {
  position: relative;
  display: grid;
  align-items: end;
  min-height: min(100svh, 1100px);
  padding: calc(var(--bar) + 48px) 0 clamp(40px, 5.4vw, 88px);
}
/* The words stay readable whatever the film shows behind them. */
.shade {
  position: absolute;
  inset: 0;
  --top: linear-gradient(rgb(23 32 51 / 72%), transparent 150px);

  background:
    var(--top), var(--shade-side), linear-gradient(0deg, rgb(23 32 51 / 60%), transparent 40%);
  pointer-events: none;
}
.hero .says {
  position: relative;
  display: grid;
  gap: clamp(18px, 1.9vw, 30px);
}
.hero h1 {
  font-size: clamp(min(38px, 9.6vw), 5.1vw, 88px);
}
.hero h1 span {
  display: block;
}
:lang(ta) .hero h1 {
  font-size: clamp(24px, 3.4vw, 58px);
}
.hero .lead {
  max-width: 46ch;
  color: #dbe3ee;
}
.watch {
  margin-left: 10px;
}

/* 3 */
.business {
  background: var(--ink);
}
.opening {
  position: relative;
  display: grid;
  align-items: center;
  min-height: min(78vh, 820px);
  overflow: hidden;
}
.opening img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 100% 40%;
}
.opening::before {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(0deg, var(--ink), transparent 30%), var(--shade-side);
  content: '';
}
.opening .wrap {
  position: relative;
  z-index: 1;
  display: grid;
  gap: clamp(20px, 2vw, 32px);
  justify-items: start;
  padding-block: clamp(64px, 7vw, 120px);
}
.opening h2 {
  max-width: 9.5em;
  font-size: clamp(40px, 5.6vw, 96px);
  line-height: 1;
}
:lang(ta) .opening h2 {
  max-width: 11em;
  font-size: clamp(29px, 3.7vw, 60px);
  line-height: 1.24;
}
.opening .lead {
  max-width: 44ch;
  color: #dbe3ee;
}
.models {
  display: grid;
  grid-template-columns: minmax(110px, 2fr) repeat(3, minmax(0, 5fr));
  grid-template-rows: auto repeat(5, auto);
  gap: 0 clamp(16px, 2.4vw, 40px);
  padding-top: clamp(16px, 2vw, 32px);
}
.models > *,
.models dl {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 6;
}
.models dl {
  grid-row: span 5;
}
.models h3 {
  max-width: 13em;
  padding-bottom: 22px;
}
.models :is(dl > div, .labels li:not(:first-child)) {
  padding-block: 14px;
  border-top: 1px solid var(--line);
  line-height: 1.45;
}
.models :is(.labels li, dt) {
  color: var(--mute);
  font-size: 15px;
}
.models dt {
  position: absolute;
  clip-path: inset(50%);
}
.week {
  padding-block: clamp(44px, 5vw, 84px) var(--space);
}
.week ol {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0;
  margin-block: 22px 16px;
}
/* One line through the week, a mark at every stop. */
.week li {
  position: relative;
  display: grid;
  gap: 4px;
  align-content: start;
  padding: 26px 14px 0 0;
  border-top: 2px solid var(--blue);
}
.week li::before {
  position: absolute;
  top: -7px;
  left: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--sky);
  content: '';
}
.week li span:first-child {
  color: var(--sky);
  font-size: 15px;
  font-weight: 600;
}
.week b {
  font: 600 19px/1.25 var(--head);
}
.week .quiet {
  font-size: 15px;
  line-height: 1.4;
}

/* 5 */
.group {
  color: var(--sky);
  font-size: 15px;
  font-weight: 600;
}
.large {
  position: relative;
  display: grid;
  align-items: end;
  height: min(46vw, 78vh);
  overflow: hidden;
}
.large::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(23 32 51 / 82%), rgb(23 32 51 / 40%) 34%, transparent 58%);
  content: '';
  pointer-events: none;
}
.large .wrap {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 14px;
  justify-items: start;
  padding-block: clamp(24px, 3.4vw, 60px);
}
.large h3 {
  font-size: clamp(32px, 4vw, 64px);
  font-weight: 500;
  letter-spacing: -0.03em;
}
.large p:not(.group) {
  max-width: 34ch;
  font-size: clamp(17px, 1.3vw, 20px);
}
.large :deep(video) {
  object-position: 50% 60%;
}
.large :deep(button) {
  z-index: 3;
}
.gallery {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: clamp(28px, 3vw, 48px) clamp(10px, 1.1vw, 18px);
  margin-block: clamp(10px, 1.1vw, 18px) 36px;
}
.gallery li {
  grid-column: span 3;
}
.five li:nth-child(n + 3) {
  grid-column: span 2;
}
.gallery a {
  display: grid;
  gap: 6px;
  text-decoration: none;
}
.gallery img {
  width: 100%;
  aspect-ratio: 16 / 9;
  margin-bottom: 10px;
  object-fit: cover;
}
.gallery a:hover h3 {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
.gallery .quiet {
  max-width: 46ch;
  font-size: 16px;
  line-height: 1.5;
}

/* 6 */
.tabs {
  display: none;
}
.configs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
.configs article {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 5;
  gap: 10px;
}
.configs :deep(figure) {
  margin-bottom: 12px;
}
.status {
  display: flex;
  gap: 10px;
  align-items: baseline;
  padding-bottom: 8px;
  font-size: 15px;
  font-weight: 600;
}
/* Filled: tried. Open: planned. */
.status::before {
  flex: none;
  width: 10px;
  height: 10px;
  border: 2px solid var(--blue);
  border-radius: 50%;
  content: '';
}
.status.station::before {
  background: var(--blue);
}
.configs :deep(dl div) {
  grid-template-columns: 104px minmax(0, 1fr);
  padding-block: 10px;
}
:lang(ta) .configs :deep(dl div) {
  grid-template-columns: 128px minmax(0, 1fr);
}
.configs :deep(dt) {
  color: var(--mute);
  font: 500 15px/1.4 var(--body);
}
.configs :deep(dd) {
  color: var(--text);
  font-size: 16px;
}
.under {
  display: grid;
  gap: 20px;
  margin-top: clamp(28px, 3vw, 44px);
}
.under .go {
  margin-left: 10px;
}

/* 7 */
.seen {
  position: relative;
  display: grid;
  align-items: center;
  min-height: min(52vw, 88vh);
  overflow: hidden;
}
.seen::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, var(--ink), transparent 22%), var(--shade-side);
  content: '';
  pointer-events: none;
}
.seen .wrap {
  position: relative;
  z-index: 1;
  display: grid;
  gap: clamp(18px, 1.9vw, 30px);
  justify-items: start;
  padding-block: 64px;
}
.seen h2 {
  max-width: 8em;
  font-size: clamp(36px, 5vw, 84px);
}
:lang(ta) .seen h2 {
  max-width: 9em;
  font-size: clamp(29px, 3.7vw, 58px);
}
.seen .lead {
  max-width: 38ch;
  color: #dbe3ee;
}
.seen :deep(button) {
  z-index: 3;
}
.points {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
  padding-block: 12px var(--space);
}
.points > div {
  display: grid;
  gap: 4px;
  align-content: start;
  padding-block: 22px;
  border-top: 1px solid var(--line);
}
.points dt {
  font: 600 20px/1.3 var(--head);
}
.points dd {
  max-width: 40ch;
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}

/* 8 */
.action {
  align-items: center;
}
/* The app, beneath what runs in the browser. */
.action .app {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  align-items: baseline;
  width: 100%;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.action .free {
  width: 100%;
}
.clips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 24px;
  margin-top: 48px;
}

/* 9 */
.partners {
  position: relative;
  overflow: hidden;
  background: var(--blue);
}
.partners .wrap {
  position: relative;
}
.partners .lead {
  color: #fff;
}
.partners li a {
  display: grid;
  gap: 2px;
  padding-block: 17px;
  border-top: 1px solid rgb(255 255 255 / 40%);
  text-decoration: none;
}
.partners li:last-child a {
  border-bottom: 1px solid rgb(255 255 255 / 40%);
}
.partners b {
  justify-content: space-between;
  font: 500 clamp(21px, 1.75vw, 28px) / 1.3 var(--head);
}
.partners li span {
  color: #fff;
  font-size: 16px;
}
.partners :focus-visible {
  outline-color: #fff;
}

/* 10 */
.about-it {
  display: grid;
  width: 100%;
  max-width: 340px;
  margin-top: 6px;
}
.about-it button {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 52px;
  padding: 12px 0;
  border: 0;
  border-top: 1px solid var(--line);
  background: none;
  color: var(--mute);
  font: 600 17px/1.3 var(--body);
  text-align: left;
  cursor: pointer;
}
.about-it button::before {
  width: 12px;
  height: 12px;
  border: 2px solid #9aa7b8;
  border-radius: 50%;
  content: '';
}
.about-it button:hover,
.about-it [aria-pressed='true'] {
  color: var(--text);
}
.about-it [aria-pressed='true']::before {
  border-color: var(--blue);
  background: var(--blue);
}

@media (max-width: 1100px) {
  .week b {
    font-size: 17px;
    overflow-wrap: anywhere;
  }
}
@media (max-width: 899px) {
  .models .labels {
    display: none;
  }
  .models {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .models dt {
    position: static;
    clip-path: none;
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
    margin-bottom: 20px;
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
    border-color: var(--blue);
    color: var(--text);
  }
  .configs {
    grid-template-columns: minmax(0, 1fr);
  }
  .configs article {
    grid-template-rows: none;
    grid-row: auto;
    gap: 8px;
  }
  .configs .off {
    display: none;
  }
  .action > :first-child {
    order: 2;
  }
  /* The result goes to the edges and ends the section. */
  #calculator {
    padding-bottom: 0;
  }
  .large {
    height: auto;
    margin-bottom: 26px;
  }
  .large::after {
    display: none;
  }
  .large :deep(.film) {
    position: relative;
    aspect-ratio: 16 / 10;
  }
  .large .wrap {
    gap: 8px;
    padding-block: 16px 0;
  }
}
/* As `uprightScreen` in media.ts. */
@media (max-width: 760px), (max-width: 900px) and (orientation: portrait) {
  .hero {
    min-height: 100svh;
    padding-bottom: 50px;
  }
  .shade {
    background:
      var(--top),
      linear-gradient(
        0deg,
        rgb(23 32 51 / 96%) 26%,
        rgb(23 32 51 / 70%) 54%,
        rgb(23 32 51 / 8%) 82%
      );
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
  .watch {
    margin: 4px 0 0;
  }
  /* The picture above, the words under it. */
  .opening,
  .seen {
    display: block;
    min-height: 0;
  }
  .opening img {
    position: static;
    height: auto;
    aspect-ratio: 4 / 3;
  }
  .opening::before {
    inset: 0 0 auto;
    height: 75vw;
    background: linear-gradient(0deg, var(--ink), transparent 46%);
  }
  .opening .wrap {
    margin-top: -56px;
    padding-block: 0 40px;
  }
  .opening .mark {
    display: none;
  }
  .seen :deep(.film) {
    position: relative;
    aspect-ratio: 4 / 3;
  }
  .seen::after {
    inset: 0 0 auto;
    height: 75vw;
    background: linear-gradient(0deg, var(--ink), transparent 36%);
  }
  .seen .wrap {
    margin-top: -28px;
    padding-block: 0 20px;
  }
  .seen .mark {
    position: static;
    margin: 0 var(--gap) 20px;
    text-align: left;
  }
}
@media (max-width: 760px) {
  .rail.models,
  .week .rail,
  .gallery.rail {
    grid-template-columns: none;
    gap: 0 16px;
  }
  .models {
    width: auto;
    margin-inline: 0;
    padding-top: 0;
  }
  .models h3 {
    padding-bottom: 14px;
  }
  .models :is(dl > div) {
    padding-block: 10px;
  }
  .week .rail {
    grid-auto-columns: 138px;
    gap: 0;
    padding-top: 7px;
  }
  .gallery li:nth-child(n) {
    grid-column: auto;
  }
  .points {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .points > div {
    padding-block: 14px;
  }
  .points dt {
    font-size: 18px;
  }
  .points dd {
    font-size: 15px;
  }
  .under .go {
    margin-left: 0;
  }
}
</style>
