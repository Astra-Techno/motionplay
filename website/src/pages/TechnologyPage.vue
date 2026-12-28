<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { technology } from '../content/technology';
import { experienceIds, experiencePath, filmOf, posterOf } from '../experiences';
import { film, picture } from '../media';
import { demoPath, solutionPath } from '../nav';
import DeviceDrawing from '../parts/DeviceDrawing.vue';
import EndCall from '../parts/EndCall.vue';
import FilmView from '../parts/FilmView.vue';
import MovePlate from '../parts/MovePlate.vue';
import PageHero from '../parts/PageHero.vue';
import PoseFigure from '../parts/PoseFigure.vue';
import SpecList from '../parts/SpecList.vue';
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
const states = computed(() => [t.value.state.now, t.value.state.planned]);
const counts = [11, 12, 10] as const;
const screen = posterOf('brain-jump');
</script>

<template>
  <div>
    <PageHero
      :title="t.hero.title"
      :lead="named(t.hero.lead)"
      :film="film('tracking') ?? filmOf('dance-twin')"
      :poster="picture('tracking', 1600) ?? posterOf('dance-twin')"
      :alt="t.hero.alt"
    />

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.path.title }}</h2>
          <p class="lead end4">{{ t.path.lead }}</p>
        </div>
        <div class="path">
          <ol>
            <li v-for="(s, i) in t.path.steps" :key="s.name">
              <div class="pane" :class="['seen', 'found', 'read', 'shown'][i]">
                <PoseFigure v-if="i === 0" pose="raise" plain />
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
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols">
        <div class="c5 figure"><PoseFigure pose="stand" full /></div>
        <div class="end7 stack big">
          <h2 v-reveal>{{ t.body.title }}</h2>
          <dl class="groups">
            <div v-for="(g, i) in t.body.groups" :key="g.name">
              <dt>
                <b>{{ counts[i] }}</b>{{ g.name }}
              </dt>
              <dd class="quiet">{{ g.text }}</dd>
            </div>
          </dl>
          <p v-for="p in t.body.text" :key="p">{{ p }}</p>
        </div>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.gestures.title }}</h2>
          <p class="lead end4">{{ t.gestures.lead }}</p>
        </div>
        <MovePlate
          class="moves"
          :steps="t.gestures.list"
          :poses="['raise', 'step', 'jump', 'squat', 'batSwing']"
        />
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.camera.title }}</h2>
          <p class="quiet">{{ t.camera.lead }}</p>
        </div>
        <div class="end6"><SpecList :rows="t.camera.rows" /></div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.devices.title }}</h2>
          <p class="lead end4">{{ t.devices.lead }}</p>
        </div>
        <div class="sets">
          <article v-for="d in t.devices.of" :key="d.id">
            <div class="drawn" :class="d.id">
              <div class="player"><PoseFigure pose="danceA" /></div>
              <div v-for="(w, i) in sets[d.id]" :key="i" :class="w">
                <DeviceDrawing :what="w">
                  <image
                    v-if="w === 'tv'"
                    :href="posterOf(d.id === 'tv' ? 'dance-twin' : 'cricket').src"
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
            <SpecList :rows="d.parts.map((p) => [p.name, p.text] as const)" />
          </article>
        </div>
        <p class="small wide">{{ t.devices.note }}</p>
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
        <div class="end6 stack">
          <p v-for="p in t.picture.text" :key="p">{{ p }}</p>
        </div>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ named(t.engine.title) }}</h2>
          <p class="lead end4">{{ t.engine.lead }}</p>
        </div>
        <div class="engine">
          <p class="small">{{ t.engine.own }}</p>
          <ul>
            <li v-for="id in experienceIds" :key="id">
              <RouterLink :to="to(experiencePath(id))">{{ ui.experience[id].name }}</RouterLink>
            </li>
          </ul>
          <dl>
            <div v-for="l in t.engine.layers" :key="l.name">
              <dt>{{ l.name }}</dt>
              <dd>{{ l.text }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section class="sec on-light built">
      <div class="wrap">
        <article v-for="b in t.built" :id="b.id" :key="b.id" class="cols">
          <h2 class="c5">{{ b.title }}</h2>
          <div class="end6 stack">
            <p>{{ b.text }}</p>
            <ul class="rules">
              <li v-for="x in b.points" :key="x">{{ x }}</li>
            </ul>
            <RouterLink class="link" :to="to(goes[b.id])">{{ b.go }}</RouterLink>
          </div>
        </article>
      </div>
    </section>

    <section id="privacy" class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.privacy.title }}</h2>
          <p class="lead end4">{{ t.privacy.lead }}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th v-for="h in t.privacy.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in t.privacy.rows" :key="r[0]">
              <th scope="row">{{ r[0] }}</th>
              <td :data-head="t.privacy.heads[1]">{{ r[1] }}</td>
              <td :data-head="t.privacy.heads[2]">{{ r[2] }}</td>
            </tr>
          </tbody>
        </table>
        <div class="more">
          <p class="small wide">{{ t.privacy.note }}</p>
          <RouterLink class="btn line" :to="to('/camera-privacy/')">{{ t.privacy.go }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.state.title }}</h2>
          <p class="lead end4">{{ named(t.state.lead) }}</p>
        </div>
        <div class="states">
          <div v-for="(s, i) in states" :key="s.name" :class="{ later: i }">
            <h3>{{ s.name }}</h3>
            <ul>
              <li v-for="x in s.points" :key="x">{{ x }}</li>
            </ul>
          </div>
        </div>
        <div class="cols cannot">
          <h3 class="c4">{{ t.state.limits.name }}</h3>
          <ul class="end7 rules">
            <li v-for="x in t.state.limits.points" :key="x">{{ x }}.</li>
          </ul>
        </div>
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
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
.shown img {
  width: 100%;
  height: 100%;
  object-fit: cover;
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

.figure {
  align-self: center;
}
.figure :deep(svg) {
  max-width: 560px;
  margin-inline: auto;
}
.groups {
  width: 100%;
}
.groups div {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  gap: 4px clamp(16px, 2.4vw, 40px);
  align-items: baseline;
  padding-block: 18px;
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
.moves {
  margin-top: clamp(36px, 4vw, 64px);
}

.sets {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 64px clamp(28px, 5vw, 96px);
  margin-top: clamp(40px, 5vw, 80px);
}
.sets article {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 4;
  gap: 14px;
}
.drawn {
  display: grid;
  align-items: end;
  padding-bottom: 1px;
  border-bottom: 2px solid var(--text);
}
.drawn.tv {
  grid-template-columns: 26fr 13fr 14fr 47fr;
}
.drawn.computer {
  grid-template-columns: 25fr 12fr 3fr 20fr 3fr 37fr;
}
.drawn .player {
  padding-right: 12%;
}
.sets h3 {
  margin-top: 14px;
}
.wide {
  max-width: 92ch;
}
.sets + .small {
  margin-top: 36px;
}

.beneath {
  padding-block: clamp(36px, 4vw, 64px) var(--space);
}

.engine {
  margin-top: clamp(40px, 5vw, 80px);
}
.engine ul {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 3px;
  margin-block: 12px 3px;
}
.engine li {
  display: grid;
}
.engine a {
  display: grid;
  align-items: end;
  min-height: 118px;
  padding: 16px;
  background: var(--white);
  color: var(--text);
  font: 600 clamp(17px, 1.35vw, 21px) / 1.2 var(--head);
  text-decoration: none;
}
.engine a:hover {
  background: #d9e6fb;
}
.engine dl {
  display: grid;
  gap: 3px;
}
.engine dl div {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: 4px clamp(16px, 2.4vw, 40px);
  align-items: baseline;
  padding: 19px 16px;
  background: #2b3950;
}
/* Darker towards the base. */
.engine dl div:nth-child(2) {
  background: #263349;
}
.engine dl div:nth-child(3) {
  background: #202c40;
}
.engine dl div:nth-child(4) {
  background: #1a2537;
}
.engine dl div:nth-child(5) {
  background: #141d2d;
}
.engine dl div:nth-child(6) {
  background: var(--ink);
}
.engine dt {
  font: 600 19px/1.3 var(--head);
}
.engine dd {
  color: #cbd5e3;
}

.built article + article {
  margin-top: clamp(56px, 6vw, 104px);
  padding-top: clamp(56px, 6vw, 104px);
  border-top: 1px solid var(--line);
}
.built h2 {
  font-size: clamp(29px, 3.1vw, 50px);
}
:lang(ta) .built h2 {
  font-size: clamp(24px, 2.4vw, 38px);
}
.built .rules {
  width: 100%;
}
.built .rules > * {
  padding-block: 13px;
}

table {
  width: 100%;
  margin-block: clamp(36px, 4vw, 64px) 28px;
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 40%;
  padding: 22px clamp(16px, 2.4vw, 40px) 22px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):first-child,
:is(th, td):last-child {
  width: 30%;
}
thead th {
  padding-block: 12px;
  border-bottom: 2px solid var(--text);
  font-size: 15px;
  font-weight: 600;
}
tbody th {
  font: 600 clamp(18px, 1.4vw, 22px) / 1.3 var(--head);
}
td {
  color: var(--mute);
}
.more {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 60px;
  align-items: center;
  justify-content: space-between;
}
.more p {
  flex: 1 1 420px;
}

.states {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48px clamp(16px, 2.4vw, 40px);
  margin-top: clamp(40px, 5vw, 80px);
}
.states div {
  padding-top: 22px;
  border-top: 6px solid var(--blue);
}
/* What does not exist yet has a broken line. */
.states .later {
  border-top: 6px dashed #55637a;
}
:is(.states, .cannot) h3 {
  margin-bottom: 12px;
  font-size: clamp(26px, 2.4vw, 38px);
}
:lang(ta) :is(.states, .cannot) h3 {
  font-size: clamp(22px, 2vw, 30px);
}
.states li {
  padding-block: 11px;
}
.states .later li {
  color: var(--mute);
}
.cannot {
  margin-top: clamp(56px, 6vw, 96px);
}

@media (max-width: 1000px) {
  .engine ul {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .engine a {
    min-height: 84px;
  }
  .sets {
    grid-template-columns: minmax(0, 1fr);
  }
  .sets article {
    display: grid;
    grid-template-rows: none;
    grid-row: auto;
  }
  .figure :deep(svg) {
    max-width: 320px;
  }
}
@media (max-width: 760px) {
  /* One below the other: the picture above the line, the points beneath it. */
  .path,
  .path ol,
  .path li {
    display: block;
  }
  .path ol {
    display: grid;
    grid-template-rows: none;
    grid-template-columns: minmax(0, 1fr);
    gap: 26px;
  }
  .path li {
    display: grid;
    grid-row: auto;
    grid-template-rows: auto 1fr;
    grid-template-columns: 116px minmax(0, 1fr);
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
  .span {
    margin-top: 28px;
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
  .engine dl div {
    grid-template-columns: minmax(0, 1fr);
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
  :is(th, td):is(:first-child, :last-child) {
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
@media (max-width: 420px) {
  .engine ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
