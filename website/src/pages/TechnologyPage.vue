<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { technology } from '../content/technology';
import { experienceIds, experiencePath, filmOf, posterOf } from '../experiences';
import { film, hasPicture, picture } from '../media';
import { demoPath, solutionPath } from '../nav';
import DeviceDrawing from '../parts/DeviceDrawing.vue';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import PageHero from '../parts/PageHero.vue';
import PoseFigure from '../parts/PoseFigure.vue';
import { named } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(technology);
const goes = {
  education: experiencePath('brain-jump'),
  exhibition: solutionPath('events'),
  twin: demoPath('dance'),
} as const;
/** What stands between the camera, the device that draws and the screen. */
const sets = {
  tv: ['phone', 'points', 'tv'],
  computer: ['webcam', 'cable', 'computer', 'lower', 'tv'],
} as const;
const counts = [11, 12, 10] as const;
const screen = posterOf('brain-jump');
/** The same player as the camera sees them, with the points, and the points alone; until all three
 * are there the steps are drawn. */
const stills = ['step-camera', 'step-points', 'step-gesture'].every(hasPicture)
  ? ['step-camera', 'step-points', 'step-gesture'].map((name) => picture(name, 1000))
  : [];
/** Player, points and game side by side; the tracking alone while that is not there. */
const whole = film('technology') !== undefined;
const seen = computed(() => picture(whole ? 'technology' : 'tracking', whole ? 1920 : 1600));
</script>

<template>
  <div>
    <PageHero
      :title="t.hero.title"
      :lead="named(t.hero.lead)"
      :film="seen && film(whole ? 'technology' : 'tracking')"
      :poster="seen"
      :alt="whole ? t.hero.whole : t.hero.alt"
      :note="whole ? t.hero.note : undefined"
      :shape="whole ? '2 / 1' : undefined"
    />

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="wide">{{ t.path.title }}</h2>
        <div class="path">
          <ol>
            <li v-for="(s, i) in t.path.steps" :key="s.name">
              <div class="pane" :class="['seen', 'found', 'read', 'shown'][i]">
                <img
                  v-if="stills[i]"
                  :src="stills[i]!.src"
                  :srcset="stills[i]!.set"
                  sizes="(min-width: 760px) 24vw, 46vw"
                  alt=""
                  loading="lazy"
                />
                <PoseFigure v-else-if="i === 0" pose="raise" plain />
                <PoseFigure v-else-if="i === 1" pose="raise" full />
                <PoseFigure v-else-if="i === 2" pose="raise" bare />
                <img
                  v-else
                  :src="screen.src"
                  :srcset="screen.set"
                  sizes="24vw"
                  alt=""
                  loading="lazy"
                />
              </div>
              <h3>{{ i + 1 }}. {{ s.name }}</h3>
              <p class="quiet">{{ s.text }}</p>
            </li>
          </ol>
          <p class="span first">{{ t.path.picture }}</p>
          <p class="span rest">{{ t.path.points }}</p>
        </div>
        <div id="privacy" class="private">
          <p>{{ t.privacy.text }}</p>
          <RouterLink class="link" :to="to('/camera-privacy/')">{{ t.privacy.go }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <h2 v-reveal class="wide">{{ t.body.title }}</h2>
        <div class="reads">
          <div>
            <h3>{{ t.body.tracking }}</h3>
            <dl class="groups">
              <div v-for="(g, i) in t.body.groups" :key="g.name">
                <dt>
                  <b>{{ counts[i] }}</b>{{ g.name }}
                </dt>
                <dd class="quiet">{{ g.text }}</dd>
              </div>
            </dl>
            <p>{{ t.body.measure }}</p>
          </div>
          <div>
            <h3>{{ t.body.gestures }}</h3>
            <dl class="pairs">
              <div v-for="g in t.body.list" :key="g.name">
                <dt>{{ g.name }}</dt>
                <dd class="quiet">{{ g.text }}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.camera.title }}</h2>
          <p class="quiet">{{ t.camera.lead }}</p>
        </div>
        <dl class="end6 pairs">
          <div v-for="[name, text] in t.camera.rows" :key="name">
            <dt>{{ name }}</dt>
            <dd class="quiet">{{ text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="wide">{{ t.devices.title }}</h2>
        <div class="sets">
          <article v-for="d in t.devices.of" :key="d.id">
            <div class="drawn" :class="d.id">
              <div v-for="(w, i) in sets[d.id]" :key="i" :class="w">
                <DeviceDrawing :what="w">
                  <image
                    v-if="w === 'tv'"
                    :href="posterOf(d.id === 'tv' ? 'wall-volley' : 'cricket').small"
                    x="8"
                    y="8"
                    width="234"
                    height="130"
                    preserveAspectRatio="xMidYMid slice"
                  />
                </DeviceDrawing>
              </div>
            </div>
            <h3>{{ d.name }}</h3>
            <p>{{ d.text }}</p>
          </article>
        </div>
        <p class="small">{{ t.devices.note }}</p>
      </div>
    </section>

    <section>
      <FilmView
        class="broad"
        :src="filmOf('skybound')"
        :poster="posterOf('skybound')"
        :alt="t.picture.alt"
        shape="21 / 9"
      />
      <div class="wrap cols beneath">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.picture.title }}</h2>
          <p class="small">{{ ui.recorded }}</p>
        </div>
        <p class="end6">{{ t.picture.text }}</p>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ named(t.engine.title) }}</h2>
          <p class="quiet">{{ t.engine.lead }}</p>
        </div>
        <div class="end6 engine">
          <p class="small">{{ t.engine.own }}</p>
          <ul>
            <li v-for="id in experienceIds" :key="id">
              <RouterLink :to="to(experiencePath(id))">{{ ui.experience[id].name }}</RouterLink>
            </li>
          </ul>
          <ol>
            <li v-for="l in t.engine.layers" :key="l">{{ l }}</li>
          </ol>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap built">
        <article v-for="b in t.built" :id="b.id" :key="b.id" class="stack">
          <h2>{{ b.name }}</h2>
          <p>{{ b.text }}</p>
          <RouterLink class="link" :to="to(goes[b.id])">{{ b.go }}</RouterLink>
        </article>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <h2 v-reveal class="wide">{{ t.state.title }}</h2>
        <div class="states">
          <div v-for="s in t.state.parts" :key="s.name">
            <h3>{{ s.name }}</h3>
            <ul>
              <li v-for="x in s.points" :key="x">{{ x }}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
.wide {
  max-width: 18em;
}
/* The picture turns into points after the second pane; the bars beneath say where. */
.path {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 clamp(14px, 1.6vw, 28px);
  margin-top: clamp(40px, 5vw, 80px);
}
.path ol,
.path li {
  display: grid;
  grid-template-rows: subgrid;
}
.path ol {
  grid-template-columns: subgrid;
  grid-row: 1 / span 4;
  grid-column: 1 / -1;
}
.path li {
  grid-row: 1 / span 4;
  align-content: start;
}
.pane {
  position: relative;
  display: grid;
  aspect-ratio: 4 / 5;
  place-items: end center;
  overflow: hidden;
  background: var(--ink);
  color: #fff;
}
.pane :deep(svg) {
  --dot: var(--sky);
  width: 82%;
  margin-bottom: 9%;
}
.seen {
  background: #5d6b80;
  color: #101827;
}
.seen :deep(.plain) {
  opacity: 0.9;
}
.pane > img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.shown img {
  object-position: 66% 50%;
}
.span {
  grid-row: 2;
  z-index: 1;
  align-self: start;
  max-width: none;
  margin-top: 14px;
  padding-top: 10px;
  border-top: 6px solid #5d6b80;
  font-weight: 600;
  line-height: 1.4;
}
.first {
  grid-column: 1;
}
.rest {
  grid-column: 2 / -1;
  border-color: var(--blue);
}
.path h3 {
  grid-row: 3;
  margin-top: 26px;
}
.path li > p {
  grid-row: 4;
  margin-top: 8px;
}

.groups {
  width: 100%;
}
.groups div {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 7fr);
  gap: 4px clamp(16px, 2vw, 32px);
  align-items: baseline;
  padding-block: 14px;
  border-top: 1px solid var(--line);
}
.groups div:last-child {
  border-bottom: 1px solid var(--line);
}
.groups dt {
  display: grid;
  grid-template-columns: 2.1em minmax(0, 1fr);
  align-items: baseline;
  font: 600 clamp(20px, 1.6vw, 25px) / 1.25 var(--head);
}
.groups b {
  color: var(--sky);
  font-weight: 500;
  font-size: 1.6em;
}
.private {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 60px;
  align-items: baseline;
  justify-content: space-between;
  margin-top: clamp(32px, 4vw, 64px);
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.private p {
  flex: 1 1 420px;
  max-width: 78ch;
}

.reads {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 40px clamp(28px, 5vw, 96px);
  margin-top: clamp(36px, 4vw, 64px);
}
.reads h3 {
  margin-bottom: 18px;
}
.reads dl + p {
  margin-top: 22px;
}
.pairs div {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 8fr);
  gap: 4px clamp(14px, 2vw, 32px);
  align-items: baseline;
  padding-block: 14px;
  border-top: 1px solid var(--line);
}
.pairs div:last-child {
  border-bottom: 1px solid var(--line);
}
.pairs dt {
  font: 600 18px/1.35 var(--head);
}

.sets {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 40px clamp(28px, 5vw, 96px);
  margin-top: clamp(40px, 5vw, 80px);
}
.sets article {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 3;
  gap: 12px;
}
.drawn {
  display: grid;
  align-items: end;
  padding-bottom: 1px;
  border-bottom: 2px solid var(--text);
}
.drawn.tv {
  grid-template-columns: 17fr 21fr 62fr;
}
.drawn.computer {
  grid-template-columns: 16fr 5fr 24fr 5fr 50fr;
}
.sets h3 {
  margin-top: 14px;
}
.sets + .small {
  margin-top: 36px;
}

.beneath {
  padding-block: clamp(36px, 4vw, 64px) var(--space);
}

.engine ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px;
  margin-block: 12px 3px;
}
.engine ul li {
  display: grid;
}
.engine a {
  display: grid;
  align-items: end;
  min-height: 84px;
  padding: 16px;
  background: var(--white);
  color: var(--text);
  font: 600 clamp(17px, 1.35vw, 21px) / 1.2 var(--head);
  text-decoration: none;
}
.engine a:hover {
  background: #d9e6fb;
}
.engine ol {
  display: grid;
  gap: 3px;
}
.engine ol li {
  padding: 13px 16px;
  background: #2b3950;
  font: 600 17px/1.35 var(--head);
}
/* Darker towards the base. */
.engine ol li:nth-child(2) {
  background: #263349;
}
.engine ol li:nth-child(3) {
  background: #202c40;
}
.engine ol li:nth-child(4) {
  background: #1a2537;
}
.engine ol li:nth-child(5) {
  background: #141d2d;
}
.engine ol li:nth-child(6) {
  background: var(--ink);
}

.built {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(24px, 4vw, 72px);
}
.built article {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 3;
  gap: 16px;
}
.built h2 {
  font-size: clamp(26px, 2.4vw, 38px);
}
:lang(ta) .built h2 {
  font-size: clamp(23px, 2vw, 32px);
}
.states {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 40px clamp(20px, 2.4vw, 44px);
  margin-top: clamp(36px, 4vw, 64px);
}
.states div {
  padding-top: 20px;
  border-top: 6px solid var(--blue);
}
/* What is proposed has a broken line in blue, what is planned one in grey, a limit a quiet one. */
.states div:nth-child(2) {
  border-top-style: dashed;
}
.states div:nth-child(3) {
  border-top: 6px dashed #55637a;
}
.states div:nth-child(4) {
  border-top-color: #55637a;
}
.states h3 {
  margin-bottom: 10px;
}
.states li {
  padding-block: 9px;
}
.states div + div li {
  color: var(--mute);
}

@media (max-width: 1200px) {
  .states {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 1000px) {
  .sets {
    grid-template-columns: minmax(0, 1fr);
  }
  .sets article {
    display: grid;
    grid-template-rows: none;
    grid-row: auto;
  }
  .reads,
  .built {
    grid-template-columns: minmax(0, 1fr);
  }
  .built article {
    display: grid;
    grid-template-rows: none;
    grid-row: auto;
    gap: 12px;
  }
  .built article + article {
    margin-top: 32px;
    padding-top: 32px;
    border-top: 1px solid var(--line);
  }
}
@media (max-width: 760px) {
  /* One below the other: the picture above the line, the points beneath it. */
  .path {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .path ol {
    display: contents;
  }
  .path li {
    order: 3;
    grid-row: auto;
    grid-template-rows: auto 1fr;
    grid-template-columns: 92px minmax(0, 1fr);
    gap: 0 20px;
  }
  .pane {
    grid-row: span 2;
  }
  .path h3,
  .path li > p {
    grid-row: auto;
    margin-top: 0;
  }
  .path li > p {
    margin-top: 6px;
  }
  .path li:first-child {
    order: 0;
  }
  .span {
    align-self: stretch;
    order: 1;
    margin-top: 0;
  }
  .rest {
    order: 2;
  }
  .groups div,
  .states {
    grid-template-columns: minmax(0, 1fr);
  }
  .groups dd {
    padding-left: calc(2.1 * 20px);
  }
  .broad {
    aspect-ratio: 4 / 3 !important;
  }
  .pairs div {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  }
  .pairs dt {
    font-size: 17px;
  }
}
@media (max-width: 420px) {
  .engine ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .engine a {
    min-height: 60px;
  }
}
</style>
