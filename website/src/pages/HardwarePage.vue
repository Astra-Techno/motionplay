<script setup lang="ts">
/**
 * The three configurations: their floors to one scale, then each with its picture and the facts that
 * decide, then plans and parts side by side for the person who installs. Prices only on request.
 */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { configIds, hardware, plans, type ConfigId } from '../content/hardware';
import { home } from '../content/home';
import FloorPlan from '../parts/FloorPlan.vue';
import FloorScale from '../parts/pages/FloorScale.vue';
import PageEnquiry from '../parts/pages/PageEnquiry.vue';
import RelatedPages from '../parts/pages/RelatedPages.vue';
import PicView from '../parts/PicView.vue';
import SpecList from '../parts/SpecList.vue';
import { named, settings } from '../settings';
import { useSite } from '../site';

const { to, words } = useSite();
const t = words(hardware);
const h = words(home);
const asked = ref<ConfigId>();

/** Measures stay on one line. */
const whole = (s: string) => s.replace(/(\d) x (\d+) (?=\S)/g, '$1\u00a0x\u00a0$2\u00a0');
const short = (id: ConfigId) => id[0]!.toUpperCase() + id.slice(1);
/** Space, display, power and setup come from the home page, or from what the settings put there. */
const shown = computed(() =>
  h.value.hardware.of.map((c) => {
    const own = t.value.of[c.id];
    const given = (key: 'space' | 'screen' | 'power' | 'setup') =>
      whole(settings.packages[c.id]?.[key] || c[key]);
    return {
      id: c.id,
      alt: c.alt,
      status: c.status,
      tried: c.id === 'station',
      title: own.title,
      suited: own.suited,
      facts: [
        [h.value.hardware.rows.space, given('space')],
        [h.value.hardware.rows.screen, given('screen')],
        [h.value.hardware.rows.setup, given('setup')],
        [h.value.hardware.rows.power, given('power')],
        [t.value.rows.transport, own.transport],
      ] as const,
    };
  }),
);
/** What only the person who installs has to know. */
const inside = ['camera', 'processing', 'sound', 'light', 'installs'] as const;
const legend = computed(() => {
  const p = t.value.plan;
  return [p.screen, p.camera, p.player, p.floor, p.line, p.projector];
});
const print = () => window.print();
</script>

<template>
  <div class="page">
    <section class="sec first hero">
      <div class="wrap cols">
        <div class="c5 stack">
          <h1>{{ t.hero.title }}</h1>
          <p class="lead">{{ t.hero.lead }}</p>
          <a class="btn" href="#enquiry">{{ t.hero.go }}</a>
          <p class="small">
            {{ t.hero.home }}{{ ' '
            }}<RouterLink class="link" :to="to('/solutions/home/')">{{ t.hero.homeGo }}</RouterLink>
          </p>
        </div>
        <div class="end6 floors">
          <a v-for="id in configIds" :key="id" :href="`#${id}`" :style="{ flex: plans[id].wide }">
            <FloorScale
              :id="id"
              fit
              :label="`${short(id)}: ${plans[id].wide} x ${plans[id].deep}`"
            />
            <b>{{ short(id) }}</b>
            <span
              >{{ plans[id].wide }}&nbsp;x&nbsp;{{ plans[id].deep }}&nbsp;{{ t.plan.metre }}</span
            >
          </a>
          <p class="small">{{ t.hero.scale }}</p>
        </div>
      </div>
    </section>

    <section v-for="c in shown" :id="c.id" :key="c.id" class="one" :class="c.id">
      <PicView
        class="pic"
        :name="`config-${c.id}`"
        :alt="c.alt"
        :wide="1600"
        concept
        :sizes="c.id === 'arena' ? '(min-width: 1101px) 58vw, 100vw' : '100vw'"
        shape="4 / 3"
      />
      <div class="wrap says">
        <div class="stack top">
          <p class="name">{{ named(`{brand} ${short(c.id)}`) }}</p>
          <h2 v-reveal>{{ c.title }}</h2>
          <p class="quiet">{{ c.suited }}.</p>
        </div>
        <dl>
          <div v-for="[name, text] in c.facts" :key="name">
            <dt>{{ name }}</dt>
            <dd>{{ text }}</dd>
          </div>
        </dl>
        <div class="stack foot">
          <p class="status" :class="{ tried: c.tried }">{{ c.status }}</p>
          <a class="go" href="#enquiry" @click="asked = c.id">{{ h.hardware.quote }}</a>
        </div>
      </div>
    </section>

    <section class="sec on-white inside">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.inside.title }}</h2>
          <p class="end4 quiet low">{{ t.inside.lead }}</p>
        </div>
        <ol class="legend">
          <li v-for="l in legend" :key="l">{{ l }}</li>
        </ol>
        <div class="plans rail">
          <article v-for="id in configIds" :key="id">
            <h3>{{ short(id) }}</h3>
            <FloorPlan
              :plan="plans[id]"
              :metre="t.plan.metre"
              :label="`${t.plan.title}: ${short(id)}`"
            />
            <dl>
              <div v-for="key in inside" :key="key">
                <dt>{{ t.rows[key] }}</dt>
                <dd>{{ t.of[id][key] }}</dd>
              </div>
            </dl>
          </article>
        </div>
        <p class="small">{{ t.note }}</p>
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols">
        <h2 v-reveal class="c4 slim">{{ t.tested.title }}</h2>
        <SpecList class="end7" :rows="t.tested.list" />
      </div>
    </section>

    <section class="sec on-light check">
      <div class="wrap cols">
        <div class="c4 stack">
          <h2 v-reveal class="slim">{{ t.check.title }}</h2>
          <p class="quiet">{{ t.check.lead }}</p>
          <button class="btn line no-print" type="button" @click="print">
            {{ t.check.print }}
          </button>
        </div>
        <div class="end7 groups">
          <fieldset v-for="g in t.check.groups" :key="g.name">
            <legend>{{ g.name }}</legend>
            <label v-for="x in g.items" :key="x"><input type="checkbox" />{{ x }}</label>
          </fieldset>
        </div>
      </div>
    </section>

    <RelatedPages :links="t.related" />
    <PageEnquiry :title="t.form.title" :lead="t.form.lead" kind="quote" :setup="asked" />
  </div>
</template>

<style scoped>
/* The floors stand on one line at the back, as wide as they really are to each other. */
.hero .cols {
  align-items: end;
}
.hero h1 {
  font-size: clamp(38px, 4.3vw, 74px);
}
:lang(ta) .hero h1 {
  font-size: clamp(30px, 3.1vw, 50px);
}
.floors {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 20px clamp(14px, 1.8vw, 32px);
  align-items: end;
}
.floors a {
  display: grid;
  gap: 2px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}
.floors b {
  margin-top: 14px;
  font: 500 clamp(18px, 1.7vw, 28px) / 1.2 var(--head);
}
.floors a:hover b {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 6px;
}
.floors span {
  color: var(--mute);
  font-size: 16px;
}
.floors .small {
  flex: 1 0 100%;
  max-width: none;
}

/* Each configuration on a screen of its own; the pictures are lit on one side and dark on the other. */
.one {
  position: relative;
  display: grid;
  overflow: hidden;
}
.one > * {
  grid-area: 1 / 1;
}
.one .says {
  position: relative;
  z-index: 1;
}
.name {
  color: var(--sky);
  font: 500 19px/1.3 var(--head);
}
.one h2 {
  font-size: clamp(34px, 4.4vw, 76px);
}
:lang(ta) .one h2 {
  font-size: clamp(27px, 3vw, 48px);
}
.top {
  gap: 14px;
}
.one dl div {
  display: grid;
  gap: 2px;
  align-content: start;
  padding-block: 14px;
  border-top: 1px solid var(--line);
}
.one dt {
  color: var(--mute);
  font-size: 15px;
  line-height: 1.4;
}
.one dd {
  font: 500 clamp(17px, 1.25vw, 20px) / 1.4 var(--head);
}
.foot {
  gap: 20px;
}
/* Tried: a full mark. Proposed: an open one. */
.status {
  position: relative;
  padding-left: 26px;
  color: var(--mute);
  font-size: 16px;
}
.status::before {
  position: absolute;
  top: 0.42em;
  left: 0;
  width: 11px;
  height: 11px;
  border: 2px solid var(--sky);
  content: '';
}
.tried::before {
  background: var(--sky);
}
.pic :deep(figcaption) {
  position: absolute;
  bottom: 18px;
  left: var(--gap);
  z-index: 1;
  margin-left: -8px;
  padding: 3px 8px;
  background: rgb(10 16 28 / 66%);
  color: #e2e8f0;
}
@media (min-width: 1101px) {
  .station .pic :deep(img),
  .mega .pic :deep(img) {
    height: 100%;
    max-height: none;
    aspect-ratio: auto !important;
    object-position: 0 45%;
  }
  .station {
    min-height: min(56vw, 960px);
    background: #0a101c;
  }
  .station .pic,
  .mega .pic {
    position: absolute;
    inset: 0;
  }
  /* The set moves to the left, clear of the words. */
  .station .pic {
    right: 39vw;
  }
  .station .pic :deep(img) {
    object-position: 66% 45%;
  }
  .station .says {
    display: grid;
    gap: 26px;
    align-content: center;
    padding-block: var(--space);
    padding-left: calc(62vw - max(var(--gap), (100vw - var(--wide)) / 2));
  }
  .station .pic::after {
    position: absolute;
    inset: 0;
    background: linear-gradient(270deg, #0a101c, transparent 24%);
    content: '';
  }

  .arena {
    grid-template-columns: minmax(0, 1fr) 57vw;
    background: var(--paper);
    color: var(--text);
    --line: var(--line-light);
    --mute: var(--mute-light);
  }
  .arena .pic {
    position: relative;
    grid-column: 2;
  }
  .arena .pic :deep(img) {
    height: 100%;
    aspect-ratio: auto !important;
    object-position: 45% 50%;
  }
  .arena .says {
    display: grid;
    grid-column: 1;
    gap: 26px;
    align-content: center;
    width: auto;
    margin: 0;
    padding: var(--space) clamp(28px, 3.4vw, 64px) var(--space)
      max(var(--gap), calc((100vw - var(--wide)) / 2));
  }
  .arena .name {
    color: var(--blue);
  }
  .arena .status::before {
    border-color: var(--blue);
  }
  .arena .pic :deep(figcaption) {
    left: 24px;
    color: #cbd5e1;
  }

  .mega {
    background: #0a101c;
  }
  .mega .pic {
    bottom: auto;
    height: min(62vw, 1000px);
  }
  .mega .pic :deep(img) {
    object-position: 50% 30%;
  }
  .mega .pic::after {
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, #0a101c 2%, rgb(23 32 51 / 72%) 16%, transparent 40%);
    content: '';
  }
  .mega .says {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 40px 48px;
    align-items: end;
    padding-block: min(50vw, 800px) clamp(48px, 5vw, 88px);
  }
  .mega dl {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    grid-row: 2;
    grid-column: 1 / -1;
    gap: 0 clamp(16px, 2vw, 36px);
  }
  .mega .foot {
    max-width: 24em;
  }
  .mega .pic :deep(figcaption) {
    top: 24px;
    bottom: auto;
    color: #cbd5e1;
  }
}
@media (max-width: 1100px) {
  .one {
    background: #0a101c;
  }
  .one > .says {
    display: grid;
    grid-row: 2;
    gap: 22px;
    padding-block: 28px 56px;
  }
  .pic {
    position: relative;
  }
  .pic :deep(figcaption) {
    top: 14px;
    max-width: calc(100% - 2 * var(--gap) + 8px);
    bottom: auto;
    color: #cbd5e1;
  }
  .mega .pic :deep(figcaption) {
    right: var(--gap);
    left: auto;
  }
  .arena {
    background: var(--deep);
  }
}
@media (min-width: 620px) and (max-width: 1100px) {
  .one dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 28px;
  }
  .pic :deep(img) {
    aspect-ratio: 16 / 9 !important;
  }
}
@media (max-width: 619px) {
  .one dl div {
    grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
    gap: 14px;
    align-items: baseline;
    padding-block: 11px;
  }
  .one dd {
    font-size: 16px;
  }
}

.low {
  align-self: end;
}
.legend {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px clamp(20px, 3vw, 56px);
  margin-block: clamp(28px, 3vw, 48px);
  color: var(--mute);
  font-size: 16px;
  line-height: 1.45;
  counter-reset: part;
}
.legend li {
  display: grid;
  grid-template-columns: 1.4em minmax(0, 1fr);
  counter-increment: part;
}
.legend li::before {
  color: var(--text);
  font-weight: 600;
  content: counter(part);
}
/* Every row of the three stands on one line: the plans too, whatever their depth. */
.plans {
  margin-bottom: 24px;
}
.plans article {
  display: grid;
  align-content: start;
}
.plans h3 {
  padding-bottom: 14px;
  border-bottom: 2px solid var(--text);
}
.plans :deep(svg) {
  width: 100%;
  margin-block: 24px;
  aspect-ratio: 460 / 572;
}
.plans dl div {
  display: grid;
  gap: 3px;
  align-content: start;
  padding-block: 14px;
  border-top: 1px solid var(--line);
}
.plans dt {
  font: 600 16px/1.4 var(--head);
}
.plans dd {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}
@media (min-width: 761px) {
  .plans {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0 clamp(24px, 3.4vw, 64px);
  }
  .plans article,
  .plans dl {
    display: grid;
    grid-template-rows: subgrid;
    grid-row: span 7;
  }
  .plans dl {
    grid-row: span 5;
  }
}
@media (max-width: 760px) {
  .legend {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .plans {
    grid-template-columns: none;
  }
}

/* A narrow column: long words have to fit. */
.slim {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) .slim {
  font-size: clamp(25px, 2.3vw, 36px);
}
.groups {
  display: grid;
  gap: 28px;
}
legend {
  padding: 0 0 10px;
  font: 600 clamp(20px, 1.7vw, 26px) / 1.25 var(--head);
}
.groups label {
  display: flex;
  gap: 16px;
  align-items: start;
  padding-block: 12px;
  border-top: 1px solid var(--line);
  font-size: 17px;
  font-weight: 400;
  line-height: 1.4;
  cursor: pointer;
}
/* Only the list goes on paper. */
@media print {
  :global(.skip) {
    display: none;
  }
  /* Headings that were not scrolled to yet still wait to come in. */
  .page :deep(.wait) {
    opacity: 1;
    transform: none;
  }
  .page > :not(.check) {
    display: none;
  }
  .check {
    padding-block: 0;
    background: #fff;
    font-size: 13px;
  }
}
</style>
