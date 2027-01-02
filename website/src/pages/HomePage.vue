<script setup lang="ts">
/** The front page: first what it is and how to play today, then what schools, venues and partners can do with it. */
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import app from '../../contracts/app.json';
import { counted, gameOf, released, type Game } from '../catalogue';
import { guideWords } from '../content/guides/list';
import { home } from '../content/home';
import { guidePath, type GuideId } from '../guides';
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
import PoseFigure from '../parts/PoseFigure.vue';
import QuickEnquiry from '../parts/QuickEnquiry.vue';
import SpecList from '../parts/SpecList.vue';
import { inWords, named, settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang, say } = useSite();
const t = words(home);
const guideNames = words(guideWords);
const guidesHere: readonly GuideId[] = ['what-is-motion-gaming', 'android-tv-motion-gaming-setup'];
const newest = useAppVersion();
/** Words with the brand and the number of games in them. */
const full = (text: string) => named(counted(text, lang.value));

// The finished page has the wide film's picture; a phone changes to its own cut when it runs.
const tall = ref(false);
onMounted(() => (tall.value = matchMedia(uprightScreen).matches));
const heroFilm = computed(() => (tall.value && film('hero-tall')) || film('hero'));

/** The bodies on the blue ground, and the pictures of the three steps. */
const moves = ['raise', 'step', 'jump', 'smash', 'squat'] as const;
const steps = ['step-camera', 'step-points', 'step-gesture'] as const;

/** One game stands large, the others beneath it in rows of four; what does not fill a row stands first and wider. */
const large = gameOf('skybound');
const others = released.filter((g) => g.id !== large.id);
const wider = others.length % 4;
/** Recorded in the game itself. A game without a picture yet shows a drawn player, never a picture of something else. */
const shot = (g: Game) => picture(g.film ?? g.id, 1600);

const industries = computed(() =>
  solutionIds.filter((id) => !settings.hiddenCategories.includes(id)),
);
const live = hasPicture('live');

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
    <!-- 1: what it is, and the way to play -->
    <section class="hero">
      <FilmView
        :src="heroFilm"
        :poster="picture('hero', 1920)"
        :tall="picture('hero-tall', 900)"
        :alt="t.hero.alt"
        fill
        first
        :begin="0"
      />
      <div class="shade"></div>
      <p class="small mark">{{ ui.concept }}</p>
      <div class="wrap says">
        <h1>{{ t.hero.title }}</h1>
        <p class="shout">
          <span v-for="s in t.hero.shout" :key="s">{{ s + ' ' }}</span>
        </p>
        <p class="lead">{{ t.hero.lead }}</p>
        <div class="row">
          <RouterLink class="btn get" :to="to('/download/')" data-testid="home-get">{{
            t.hero.get
          }}</RouterLink>
          <RouterLink class="btn line" :to="to(contactPath('demo'))">{{ t.hero.demo }}</RouterLink>
        </div>
        <p class="row under-it">
          <span data-testid="home-free">{{ t.hero.free }}</span>
          <RouterLink class="go" :to="{ path: to('/'), hash: '#in-action' }">{{
            t.hero.first
          }}</RouterLink>
        </p>
      </div>
    </section>

    <!-- 2: the direct answer -->
    <section class="what on-cornflower">
      <div class="wrap">
        <h2>{{ named(t.what.title) }}</h2>
        <p class="answer">{{ named(t.what.answer) }}</p>
        <p class="today">{{ full(t.what.today) }}</p>
        <div class="moves" aria-hidden="true">
          <PoseFigure v-for="m in moves" :key="m" :pose="m" />
        </div>
      </div>
    </section>

    <!-- 3: how it works -->
    <section class="sec on-light">
      <div class="wrap">
        <h2 v-reveal class="alone">{{ t.steps.title }}</h2>
        <ol class="steps">
          <li v-for="(s, i) in t.steps.list" :key="s.name">
            <img
              v-if="picture(steps[i]!)"
              :src="picture(steps[i]!)!.src"
              :srcset="picture(steps[i]!, 1000)!.set"
              sizes="(min-width: 760px) 32vw, 40vw"
              :alt="s.alt"
              width="1000"
              height="1250"
              loading="lazy"
              decoding="async"
            />
            <div>
              <h3>
                <span>{{ i + 1 }}</span> {{ s.name }}
              </h3>
              <p class="quiet">{{ s.text }}</p>
            </div>
          </li>
        </ol>
        <div class="row on-from">
          <RouterLink class="go" :to="to('/technology/')">{{ t.steps.go }}</RouterLink>
          <RouterLink class="go" :to="to('/camera-privacy/')">{{ t.steps.camera }}</RouterLink>
        </div>
        <p class="small once">{{ t.steps.caption }}</p>
      </div>
    </section>

    <!-- 4: what you need, and how to get it -->
    <section class="ready">
      <div class="need on-cream">
        <h2 v-reveal>{{ t.need.title }}</h2>
        <p class="lead">{{ t.need.lead }}</p>
        <dl>
          <div v-for="r in t.need.rows" :key="r.name">
            <dt>{{ r.name }}</dt>
            <dd>{{ r.text }}</dd>
          </div>
        </dl>
        <p class="small">{{ t.need.note }}</p>
        <div class="row">
          <RouterLink class="go" :to="to('/download/')">{{ t.need.install }}</RouterLink>
          <RouterLink class="go" :to="to('/hardware/')">{{ t.need.hardware }}</RouterLink>
        </div>
      </div>
      <div class="free on-coral app">
        <h2 v-reveal>{{ t.free.title }}</h2>
        <p class="large-words">{{ full(t.free.text) }}</p>
        <p class="label">{{ t.free.tv }}</p>
        <p class="address" lang="en">{{ app.short }}</p>
        <p class="label">{{ t.free.phone }}</p>
        <RouterLink class="btn light" :to="to('/download/')" data-testid="home-app">{{
          t.free.get
        }}</RouterLink>
        <p v-if="newest?.version" class="label">{{ t.free.version }} {{ newest.version }}</p>
      </div>
    </section>

    <!-- 5: what is played -->
    <section id="games" class="sec games">
      <div class="wrap cols head">
        <h2 v-reveal class="c7">{{ full(t.games.title) }}</h2>
        <p class="lead end5">{{ t.games.lead }}</p>
      </div>
      <div class="large">
        <FilmView :src="film(large.film!)" :poster="shot(large)" :alt="large.name" fill />
        <div class="wrap">
          <p class="group">{{ t.experiences.groups[large.group] }}</p>
          <h3>{{ large.name }}</h3>
          <p>{{ t.games.large }}</p>
          <RouterLink class="btn light" :to="to(large.path)">{{ t.games.see }}</RouterLink>
        </div>
      </div>
      <div class="wrap">
        <ul class="gallery" :class="`wide${wider}`">
          <li v-for="g in others" :key="g.id">
            <RouterLink :to="to(g.path)">
              <img
                v-if="shot(g)"
                :src="shot(g)!.src"
                :srcset="shot(g)!.set"
                sizes="(min-width: 900px) 32vw, (min-width: 620px) 46vw, 42vw"
                alt=""
                width="1600"
                height="900"
                loading="lazy"
                decoding="async"
              />
              <span v-else class="drawn on-cornflower"><PoseFigure pose="smash" /></span>
              <span class="group">{{ t.experiences.groups[g.group] }}</span>
              <h3>{{ g.name }}</h3>
              <span class="quiet">{{ t.games.of[g.id as keyof typeof t.games.of] }}</span>
            </RouterLink>
          </li>
        </ul>
        <RouterLink class="go" :to="to('/experiences/')">{{ t.games.all }}</RouterLink>
        <p class="small once">{{ t.games.note }}</p>
      </div>
    </section>

    <!-- 6: trying it at once -->
    <section id="in-action" class="sec on-white">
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
          <h2 v-reveal>{{ t.action.title }}</h2>
          <p class="lead">{{ t.action.lead }}</p>
          <RouterLink class="btn" :to="to('/demos/dance/')">{{ t.action.live }}</RouterLink>
          <p class="small">{{ t.action.liveText }}</p>
          <RouterLink class="link" :to="`${to('/experiences/')}#demos`">{{
            t.action.all
          }}</RouterLink>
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

    <!-- 7: short answers -->
    <section class="sec on-light">
      <div class="wrap">
        <h2 v-reveal class="alone">{{ t.answers.title }}</h2>
        <div class="answers">
          <div v-for="a in t.answers.list" :key="a.q">
            <h3>{{ a.q }}</h3>
            <p class="quiet">{{ a.a }}</p>
            <RouterLink v-if="a.path" class="link" :to="to(a.path)">{{ a.go }}</RouterLink>
          </div>
        </div>
        <div class="row on-from">
          <RouterLink class="go" :to="to('/faq/')">{{ t.answers.all }}</RouterLink>
          <RouterLink v-for="g in guidesHere" :key="g" class="go" :to="to(guidePath(g))">{{
            say(guideNames.names[g].name)
          }}</RouterLink>
          <RouterLink class="go" :to="to('/guides/')">{{ say(guideNames.title) }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- 8: for whom else -->
    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols head">
          <h2 v-reveal class="c6">{{ t.industries.title }}</h2>
          <p class="lead end5">{{ t.industries.lead }}</p>
        </div>
        <div class="tiles rail">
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

    <!-- 9: a business of one's own -->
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

    <!-- 10: what it could bring in -->
    <section id="calculator" class="sec on-light">
      <div class="wrap">
        <div class="cols head">
          <h2 v-reveal class="c7">{{ t.calculator.title }}</h2>
          <p class="lead end4">{{ t.calculator.lead }}</p>
        </div>
        <CompactCalculator @changed="worked" />
      </div>
    </section>

    <!-- 11: what it stands on -->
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

    <!-- 12: together -->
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

    <!-- 13: getting in touch -->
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
.alone {
  padding-bottom: clamp(26px, 3.2vw, 52px);
}
.once {
  margin-top: 12px;
}
.on-from {
  gap: 10px 34px;
  margin-top: clamp(24px, 2.4vw, 40px);
}
.mark {
  position: absolute;
  right: 72px;
  bottom: 18px;
  z-index: 1;
  color: var(--soft);
  font-size: 13px;
}

/* 1 */
.hero {
  position: relative;
  display: grid;
  align-items: end;
  min-height: min(100svh, 1100px);
  padding: calc(var(--bar) + 48px) 0 clamp(40px, 5vw, 84px);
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
  z-index: 0;
  display: grid;
  gap: clamp(16px, 1.6vw, 26px);
}
.hero h1 {
  max-width: 7.6em;
  font-size: clamp(min(46px, 11.8vw), 6.8vw, 116px);
  line-height: 0.96;
}
:lang(ta) .hero h1 {
  max-width: 8em;
  font-size: clamp(min(36px, 9.4vw), 5vw, 84px);
  line-height: 1.16;
}
.shout {
  max-width: none;
  color: var(--cream);
  font: 500 clamp(22px, 2.3vw, 38px) / 1.2 var(--head);
  letter-spacing: -0.02em;
}
.shout span {
  display: inline-block;
  margin-right: 0.3em;
}
:lang(ta) .shout {
  max-width: 21em;
  font-size: clamp(19px, 1.7vw, 28px);
  line-height: 1.4;
  letter-spacing: 0;
}
.hero .lead {
  max-width: 46ch;
  color: var(--soft);
}
.under-it {
  gap: 6px 26px;
  max-width: 640px;
  color: var(--soft);
  font-size: 16px;
}
.under-it .go {
  color: var(--white);
}

/* 2. Every word here is large: white on this blue is 3.7. */
.what {
  padding-block: clamp(56px, 6vw, 104px) 0;
  overflow: hidden;
}
.what h2 {
  font-size: clamp(24px, 1.9vw, 30px);
  font-weight: 600;
  letter-spacing: -0.015em;
}
.answer {
  max-width: 25em;
  margin-block: 18px 22px;
  font: 500 clamp(29px, 3.7vw, 60px) / 1.12 var(--head);
  letter-spacing: -0.03em;
}
.today {
  max-width: 40em;
  font-size: 24px;
  line-height: 1.4;
}
:lang(ta) .what h2 {
  font-size: 24px;
  letter-spacing: 0;
}
:lang(ta) .answer {
  max-width: 31em;
  font-size: clamp(25px, 2.7vw, 44px);
  line-height: 1.36;
  letter-spacing: 0;
}
/* Five bodies: the edge of the section is their floor. */
.moves {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  align-items: end;
  margin-top: clamp(20px, 2vw, 36px);
}
.moves > * {
  max-width: 260px;
  margin: 0 auto -2.2%;
}

/* 3 */
.steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(16px, 2.4vw, 40px);
}
.steps li {
  display: grid;
  gap: 22px;
  align-content: start;
}
.steps img {
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  object-fit: cover;
  object-position: 50% 22%;
}
.steps h3 {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.5em;
  padding-bottom: 10px;
}
.steps h3 span {
  color: var(--blue);
}

/* 4: two grounds side by side, to both edges of the screen. */
.ready {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
}
.ready > * {
  --edge: max(var(--gap), calc((100vw - var(--wide)) / 2));

  display: grid;
  align-content: start;
  justify-items: start;
  padding-block: var(--space);
}
.need {
  gap: 18px;
  padding-inline: var(--edge) clamp(28px, 4.6vw, 88px);
}
.need dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 clamp(20px, 2.8vw, 48px);
  width: 100%;
  margin-block: 12px 8px;
}
.need dl > div {
  padding-block: 18px 22px;
  border-top: 2px solid var(--text);
}
.need dt {
  font: 600 clamp(22px, 1.9vw, 30px) / 1.2 var(--head);
  letter-spacing: -0.015em;
}
:lang(ta) .need dt {
  font-size: clamp(19px, 1.5vw, 24px);
  line-height: 1.35;
  letter-spacing: 0;
}
.need dd {
  margin-top: 6px;
  font-size: 16px;
  line-height: 1.5;
}
.need .row {
  gap: 8px 30px;
}
/* White on coral is 3.8: nothing under 24 px, or 19 px bold. */
.free {
  gap: 14px;
  padding-inline: clamp(28px, 3.4vw, 64px) var(--edge);
}
.free .large-words {
  margin-bottom: clamp(10px, 1.6vw, 28px);
  font-size: 24px;
  line-height: 1.35;
}
.free .label {
  margin-top: 10px;
  font: 700 19px/1.35 var(--body);
}
/* As in the address line of a browser. */
.address {
  width: 100%;
  max-width: 460px;
  padding: 12px 20px;
  border-radius: var(--round);
  background: #fff;
  color: var(--ink);
  font: 600 clamp(22px, 2.3vw, 36px) / 1.3 var(--head);
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}

/* 9 */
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
  color: var(--soft);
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
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: clamp(28px, 2.8vw, 44px) clamp(10px, 1.1vw, 18px);
  margin-block: clamp(16px, 1.6vw, 26px) 30px;
}
.gallery li {
  grid-column: span 3;
}
.wide3 li:nth-child(-n + 3) {
  grid-column: span 4;
}
.wide2 li:nth-child(-n + 2),
.wide1 li:nth-child(-n + 2) {
  grid-column: span 6;
}
.wide1 li:nth-child(n + 3):nth-child(-n + 5) {
  grid-column: span 4;
}
.gallery a {
  display: grid;
  gap: 6px;
  text-decoration: none;
}
.gallery :is(img, .drawn) {
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  margin-bottom: 10px;
  object-fit: cover;
}
.drawn {
  display: grid;
  place-items: end center;
  overflow: hidden;
}
.drawn > * {
  width: 46%;
  margin-bottom: -4%;
}
.gallery a:hover h3 {
  text-decoration: underline;
  text-decoration-color: var(--sky);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
.gallery .quiet {
  max-width: 46ch;
  font-size: 16px;
  line-height: 1.5;
}

/* 11 */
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

/* 6 */
.action {
  align-items: center;
}
.clips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 24px;
  margin-top: 48px;
}

/* 7 */
.answers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
.answers > div {
  display: grid;
  gap: 10px;
  align-content: start;
  justify-items: start;
  padding-block: 24px 32px;
  border-top: 2px solid var(--text);
}
.answers p {
  max-width: 44ch;
}

/* 12 */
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

/* 13 */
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
  .ready {
    grid-template-columns: minmax(0, 1fr);
  }
  .ready > * {
    padding-inline: var(--gap);
  }
  .answers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .gallery li:nth-child(n) {
    grid-column: span 6;
  }
  .gallery li:first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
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
    background: var(--top);
  }
  /* The ground of the words grows with them: Tamil ones need more room. */
  .hero .says::before {
    position: absolute;
    inset: -120px calc(-1 * var(--gap)) -50px;
    z-index: -1;
    background: linear-gradient(
      0deg,
      rgb(23 32 51 / 96%) 40%,
      rgb(23 32 51 / 86%) calc(100% - 190px),
      transparent
    );
    content: '';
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
  /* The picture above, the words under it. */
  .opening {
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
}
@media (max-width: 760px) {
  .rail.models,
  .week .rail {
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
  .moves {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .moves > :nth-child(n + 4) {
    display: none;
  }
  .steps {
    grid-template-columns: minmax(0, 1fr);
  }
  .steps li {
    grid-template-columns: 28vw minmax(0, 1fr);
    gap: 18px;
  }
  .steps img {
    aspect-ratio: 4 / 5;
  }
  .gallery .quiet {
    font-size: 15px;
  }
  .under .go {
    margin-left: 0;
  }
}
@media (max-width: 560px) {
  .need dl,
  .answers {
    grid-template-columns: minmax(0, 1fr);
  }
  .need dl > div {
    padding-block: 14px 16px;
  }
  .answers > div {
    padding-block: 18px 22px;
  }
}
</style>
