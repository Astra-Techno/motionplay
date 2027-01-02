<script setup lang="ts">
/** Events: the occasion, the hours of one evening, the guest's own clip, hire by the day. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { offerWords } from '../../content/solution';
import { events } from '../../content/solutions/events';
import { experiencePath, filmOf, posterOf } from '../../experiences';
import { demoPath } from '../../nav';
import { useSite } from '../../site';
import FaqList from '../FaqList.vue';
import FilmView from '../FilmView.vue';
import AlsoGames from './AlsoGames.vue';
import FactGrid from './FactGrid.vue';
import GameFilm from './GameFilm.vue';
import NeedList from './NeedList.vue';
import OfferList from './OfferList.vue';
import PageEnquiry from './PageEnquiry.vue';
import RelatedPages from './RelatedPages.vue';
import RunPart from './RunPart.vue';
import SceneHero from './SceneHero.vue';

const { ui, to, words } = useSite();
const t = words(events);
const o = words(offerWords);

const hours = computed(() => {
  const { from, till } = t.value.evening;
  return Array.from({ length: till - from + 1 }, (_, i) => from + i);
});
/** Half hours are the columns. */
const at = (hour: number) => (hour - t.value.evening.from) * 2 + 1;
const clock = (hour: number) => `${Math.floor(hour)}:${hour % 1 ? '30' : '00'}`;
const whole = (s: string) => s.replace(/(\d) x (\d) /g, '$1\u00a0x\u00a0$2\u00a0');
</script>

<template>
  <div>
    <SceneHero v-bind="t.hero" image="scene-events" keep="50% 52%">
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </SceneHero>
    <NeedList v-bind="t.needs" />

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal>{{ t.kinds.title }}</h2>
        <ul class="kinds">
          <li v-for="k in t.kinds.of" :key="k.name">
            <h3>{{ k.name }}</h3>
            <p>{{ k.text }}</p>
            <p class="play">
              <template v-for="(e, i) in k.play" :key="e"
                ><template v-if="i">, </template
                ><RouterLink :to="to(experiencePath(e))">{{
                  ui.experience[e].name
                }}</RouterLink></template
              >
            </p>
            <p class="size">{{ whole(k.size) }}</p>
          </li>
        </ul>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.evening.title }}</h2>
          <p class="end5 quiet">{{ t.evening.text }}</p>
        </div>
        <div class="evening" :style="{ '--half': (t.evening.till - t.evening.from) * 2 }">
          <ol class="hours" aria-hidden="true">
            <li v-for="h in hours.slice(0, -1)" :key="h">{{ clock(h) }}</li>
          </ol>
          <div v-for="r in t.evening.rows" :key="r.name" class="line">
            <h3>{{ r.name }}</h3>
            <ul>
              <li
                v-for="[from, till, name, how] in r.parts"
                :key="from"
                :class="how"
                :style="{ '--from': at(from), '--till': at(till) }"
              >
                <span>{{ clock(from) }}</span>{{ name }}
              </li>
            </ul>
          </div>
        </div>
        <p class="small">
          {{ t.evening.note }}{{ ' '
          }}<RouterLink class="link" :to="to(demoPath('planner'))">{{ t.evening.go }}</RouterLink>
        </p>
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols mid">
        <FilmView
          class="c7"
          :src="filmOf('dance-studio')"
          :poster="posterOf('dance-studio')"
          :alt="t.clip.alt"
          sizes="(min-width: 900px) 56vw, 100vw"
          shape="4 / 3"
        />
        <div class="end5 stack">
          <h2 v-reveal>{{ t.clip.title }}</h2>
          <p class="quiet">{{ t.clip.text }}</p>
          <dl class="clip">
            <div v-for="[name, text] in t.clip.points" :key="name">
              <dt>{{ name }}</dt>
              <dd class="quiet">{{ text }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <h2 v-reveal>{{ t.contest.title }}</h2>
        <div class="contest">
          <GameFilm id="cricket" :text="t.contest.cricket" />
          <GameFilm id="skybound" :text="t.contest.run" />
        </div>
        <AlsoGames :list="t.also" />
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="offers-title">{{ t.offers.title }}</h2>
        <OfferList :rows="t.offers.rows" :note="o.note" :go="o.go" />
        <h3 class="hall">{{ t.hall.title }}</h3>
        <FactGrid :rows="t.hall.rows" />
      </div>
    </section>

    <RunPart v-bind="t.run" />

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <RelatedPages :links="t.related" :guides="t.guides" />
    <PageEnquiry v-bind="t.form" kind="demo" category="event_planner" solution="events" />
  </div>
</template>

<style scoped>
.kinds {
  margin-top: clamp(26px, 3vw, 48px);
}
.kinds li {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 5fr) minmax(0, 3fr) minmax(0, 2fr);
  gap: 6px clamp(16px, 2.4vw, 40px);
  align-items: baseline;
  padding-block: clamp(20px, 2vw, 32px);
  border-top: 1px solid var(--line);
}
.kinds li:last-child {
  border-bottom: 1px solid var(--line);
}
.kinds h3 {
  font-size: clamp(26px, 3vw, 48px);
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 1.05;
}
:lang(ta) .kinds h3 {
  font-size: clamp(22px, 2vw, 32px);
  letter-spacing: 0;
  line-height: 1.25;
}
.play,
.size {
  color: var(--mute);
  font-size: 16px;
}
.play a {
  text-decoration-color: var(--line);
  text-underline-offset: 5px;
}
.play a:hover {
  text-decoration-color: var(--blue);
}

/* The hours lie side by side; the set and the programme beneath each other. */
.evening {
  display: grid;
  gap: 14px;
  margin-block: clamp(30px, 3.6vw, 60px) 24px;
}
.hours,
.line ul {
  display: grid;
  grid-template-columns: repeat(var(--half), minmax(0, 1fr));
  gap: 0 4px;
}
.hours li {
  grid-column: span 2;
  padding-left: 8px;
  border-left: 1px solid var(--line);
  color: var(--mute);
  font-size: 15px;
}
.line h3 {
  margin-block: 14px 10px;
  font-size: 19px;
}
.line li {
  display: grid;
  grid-column: var(--from) / var(--till);
  gap: 2px;
  align-content: end;
  min-height: 92px;
  padding: 12px;
  background: rgb(148 163 184 / 16%);
  color: #dbe3ee;
  font-size: 15px;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.line .on {
  background: var(--blue-dark);
  color: #fff;
  font-weight: 600;
}
.line .work {
  background: none;
  box-shadow: inset 0 0 0 1px rgb(148 163 184 / 45%);
}
.line span {
  display: none;
}
.mid {
  align-items: center;
}
.clip {
  width: 100%;
}
.clip div {
  display: grid;
  gap: 4px;
  padding-block: 16px;
  border-top: 1px solid var(--line);
}
.clip dt {
  font: 600 20px/1.3 var(--head);
}
.clip dd {
  font-size: 16px;
  line-height: 1.5;
}
.contest {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  gap: clamp(20px, 2.4vw, 40px);
  margin-top: clamp(26px, 3vw, 48px);
}
.offers-title {
  margin-bottom: clamp(24px, 3vw, 44px);
}
.hall {
  margin-block: clamp(44px, 5vw, 80px) 18px;
}
@media (max-width: 1240px) {
  .line li {
    padding: 10px 6px;
    font-size: 14px;
  }
}
@media (max-width: 900px) {
  .kinds li {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .kinds h3 {
    grid-column: 1;
  }
  .kinds p:not(.size) {
    grid-column: 1 / -1;
  }
  .size {
    grid-row: 1;
    grid-column: 2;
  }
  .hours {
    display: none;
  }
  .line ul {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
  .line li {
    grid-template-columns: 64px minmax(0, 1fr);
    grid-column: 1;
    align-content: center;
    min-height: 48px;
    padding-block: 10px;
    font-size: 16px;
  }
  .line span {
    display: inline;
    opacity: 0.8;
  }
  .line .on span {
    opacity: 1;
  }
  .contest {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
}
</style>
