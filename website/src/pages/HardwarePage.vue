<script setup lang="ts">
/** The three configurations: footprint, picture, floor plan and parts, compared and checked. */
import { computed } from 'vue';
import { configIds, configInstead, hardware, plans, type ConfigId } from '../content/hardware';
import { home } from '../content/home';
import EnquirySection from '../parts/EnquirySection.vue';
import FloorPlan from '../parts/FloorPlan.vue';
import PageHero from '../parts/PageHero.vue';
import PicView from '../parts/PicView.vue';
import { named, settings } from '../settings';
import { useSite } from '../site';

const { words } = useSite();
const t = words(hardware);
const h = words(home);
const parts = ['camera', 'processing', 'sound', 'light', 'transport', 'installs'] as const;
const grounds = { station: 'on-white', arena: '', mega: 'on-deep' } as const;

/** Measures stay on one line. */
const whole = (s: string) => s.replace(/(\d) x (\d+) (?=\S)/g, '$1\u00a0x\u00a0$2\u00a0');
/** The figures of the home page, or what the settings put over them. */
const facts = computed(
  () =>
    Object.fromEntries(
      h.value.hardware.of.map((c) => [
        c.id,
        {
          name: named(c.name),
          alt: c.alt,
          ...Object.fromEntries(
            (['space', 'screen', 'power', 'setup', 'needs'] as const).map((key) => [
              key,
              whole(settings.packages[c.id]?.[key] || c[key]),
            ]),
          ),
        },
      ]),
    ) as Record<
      ConfigId,
      Record<'name' | 'alt' | 'space' | 'screen' | 'power' | 'setup' | 'needs', string>
    >,
);
const rows = computed(() => {
  const r = h.value.hardware.rows;
  const own = (['space', 'screen', 'power', 'setup', 'needs'] as const).map((key) => ({
    name: r[key],
    of: configIds.map((id) => facts.value[id][key]),
  }));
  const more = (['installs', 'suited', 'tried'] as const).map((key) => ({
    name: t.value.rows[key],
    of: configIds.map((id) => t.value.of[id][key]),
  }));
  return [...own, ...more];
});
const legend = (id: ConfigId) => {
  const p = t.value.plan;
  return [
    p.screen,
    p.camera,
    p.player,
    p.floor,
    p.line,
    ...(plans[id].projector ? [p.projector] : []),
  ];
};
const short = (id: ConfigId) => id[0]!.toUpperCase() + id.slice(1);
const print = () => window.print();
</script>

<template>
  <div class="page">
    <PageHero class="top" :title="t.hero.title" :lead="t.hero.lead">
      <div class="row">
        <a class="btn" href="#enquiry">{{ t.hero.go }}</a>
        <a class="btn line" href="#compare">{{ t.hero.compare }}</a>
      </div>
    </PageHero>
    <figure class="wrap prints">
      <div>
        <a
          v-for="id in configIds"
          :key="id"
          :href="`#${id}-plan`"
          :style="{ flexGrow: plans[id].wide }"
        >
          <svg :viewBox="`0 0 ${plans[id].wide * 100} ${plans[id].deep * 100}`" aria-hidden="true">
            <rect class="space" :width="plans[id].wide * 100" :height="plans[id].deep * 100" />
            <rect
              class="screen"
              :x="(plans[id].wide - plans[id].screen) * 50"
              :width="plans[id].screen * 100"
              height="16"
            />
            <circle :cx="plans[id].wide * 50" :cy="plans[id].player * 100" r="24" />
          </svg>
          <b>{{ short(id) }}</b>
          <span>{{ plans[id].wide }} x {{ plans[id].deep }} {{ t.plan.metre }}</span>
        </a>
      </div>
      <figcaption class="small">{{ t.scale }}</figcaption>
    </figure>

    <section
      v-for="id in configIds"
      :id="`${id}-plan`"
      :key="id"
      class="sec config"
      :class="[grounds[id], id]"
    >
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ facts[id].name }}</h2>
          <div class="end4 stack">
            <h3>{{ t.of[id].title }}</h3>
            <p class="quiet">{{ t.of[id].lead }}</p>
          </div>
        </div>
        <div class="shows">
          <PicView
            class="picture"
            :name="`config-${id}`"
            :instead="configInstead[id]"
            :alt="facts[id].alt"
            :wide="1600"
            concept
            :sizes="id === 'mega' ? '100vw' : '(min-width: 900px) 56vw, 100vw'"
            :shape="id === 'mega' ? '16 / 9' : '4 / 3'"
          />
          <div class="plan">
            <h4>{{ t.plan.title }}</h4>
            <FloorPlan
              :plan="plans[id]"
              :metre="t.plan.metre"
              :label="`${t.plan.title}: ${facts[id].name}`"
            />
            <ol>
              <li v-for="l in legend(id)" :key="l">{{ l }}</li>
            </ol>
          </div>
          <dl class="parts">
            <div v-for="p in parts" :key="p">
              <dt>{{ t.rows[p] }}</dt>
              <dd>{{ t.of[id][p] }}</dd>
            </div>
          </dl>
        </div>
        <!-- Said once: it holds for all three. -->
        <p v-if="id === 'station'" class="small">{{ t.plan.note }}</p>
      </div>
    </section>

    <section id="compare" class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.compare.title }}</h2>
          <p class="lead end4">{{ t.compare.lead }}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t.compare.point }}</th>
              <th v-for="id in configIds" :key="id" scope="col">{{ facts[id].name }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.name">
              <th scope="row">{{ r.name }}</th>
              <td v-for="(text, i) in r.of" :key="i" :data-head="short(configIds[i]!)">
                {{ text }}
              </td>
            </tr>
          </tbody>
        </table>
        <p class="small">{{ named(h.hardware.note) }}</p>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.tested.title }}</h2>
          <p class="lead end4">{{ t.tested.lead }}</p>
        </div>
        <div class="tested">
          <div
            v-for="(side, i) in [t.tested.yes, t.tested.no]"
            :key="side.name"
            :class="{ open: i }"
          >
            <h3>{{ side.name }}</h3>
            <ul class="rules">
              <li v-for="x in side.list" :key="x">{{ x }}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="sec on-light check">
      <div class="wrap cols">
        <div class="c4 stack">
          <h2 v-reveal>{{ t.check.title }}</h2>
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

    <EnquirySection :title="t.form.title" :lead="t.form.lead" kind="quote" />
  </div>
</template>

<style scoped>
/* The three floors at one scale: each is as wide as its metres. */
.prints {
  padding-bottom: clamp(64px, 7vw, 120px);
}
.prints > div {
  display: flex;
  gap: clamp(20px, 5vw, 96px);
  align-items: end;
}
.prints a {
  flex-basis: 0;
  text-decoration: none;
}
.prints svg {
  width: 100%;
  height: auto;
  margin-bottom: 18px;
  overflow: visible;
}
.prints :is(b, span) {
  display: block;
}
.prints b {
  font: 600 clamp(16px, 2vw, 32px) / 1.2 var(--head);
}
.prints span {
  color: var(--mute);
  font-size: clamp(14px, 1.2vw, 17px);
}
.prints figcaption {
  margin-top: 28px;
}
.space {
  fill: rgb(148 163 184 / 9%);
  stroke: var(--mute);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
  transition: fill 0.2s;
}
a:hover .space {
  fill: rgb(148 163 184 / 20%);
}
.screen {
  fill: var(--blue);
}
circle {
  fill: var(--white);
}

.arena {
  --plan-ground: var(--ink);
}
.mega {
  --plan-ground: var(--deep);
}
.shows {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: clamp(36px, 4vw, 64px) clamp(16px, 2.4vw, 40px);
  align-items: start;
  margin-top: clamp(40px, 5vw, 80px);
}
.picture {
  grid-column: 1 / span 7;
}
.plan {
  grid-column: 9 / -1;
}
.parts {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(20px, 3vw, 56px);
}
.parts div {
  display: grid;
  gap: 6px;
  align-content: start;
  padding-block: 20px 28px;
  border-top: 1px solid var(--line);
}
dt {
  font: 600 18px/1.35 var(--head);
}
.parts dd {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
}
/* The second one the other way round; the third across the whole width. */
.arena .picture {
  grid-column: 6 / -1;
}
.arena .plan {
  grid-column: 1 / span 4;
  grid-row: 1;
}
.mega .picture {
  grid-column: 1 / -1;
}
.mega .plan {
  grid-column: 1 / span 5;
}
.mega .parts {
  grid-column: 7 / -1;
  grid-template-columns: minmax(0, 1fr);
}
.mega .parts div {
  grid-template-columns: minmax(0, 2fr) minmax(0, 5fr);
  gap: 24px;
  padding-block: 20px;
}
.plan h4 {
  margin-bottom: 18px;
}
.plan ol {
  display: grid;
  gap: 8px;
  margin-top: 18px;
  color: var(--mute);
  font-size: 15px;
  line-height: 1.45;
  counter-reset: part;
}
.plan li {
  display: grid;
  grid-template-columns: 1.4em minmax(0, 1fr);
  counter-increment: part;
}
.plan li::before {
  color: var(--text);
  font-weight: 600;
  content: counter(part);
}
:is(.arena, .mega) .plan li::before {
  color: var(--white);
}

.shows + .small {
  margin-top: 28px;
}
table {
  width: 100%;
  margin-block: clamp(40px, 5vw, 80px) 24px;
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 27.5%;
  padding: 20px clamp(16px, 2.4vw, 40px) 20px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):first-child {
  width: 17.5%;
}
thead th {
  padding-block: 0 16px;
  border-bottom: 2px solid var(--text);
  font: 600 clamp(20px, 1.8vw, 28px) / 1.2 var(--head);
}
thead th:first-child {
  color: var(--mute);
  font: 500 15px/1.4 var(--body);
  vertical-align: bottom;
}

.tested {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48px clamp(24px, 6vw, 112px);
  margin-top: clamp(40px, 5vw, 80px);
}
.tested .rules {
  margin-top: 22px;
}
.tested .rules > :first-child {
  border-top: 2px solid var(--sky);
}
.tested .open .rules > :first-child {
  border-top: 2px dashed var(--mute);
}
.open li {
  color: var(--mute);
}

.groups {
  display: grid;
  gap: 36px;
}
legend {
  padding: 0 0 12px;
  font: 600 clamp(20px, 1.7vw, 26px) / 1.25 var(--head);
}
.groups label {
  display: flex;
  gap: 16px;
  align-items: start;
  padding-block: 15px;
  border-top: 1px solid var(--line);
  font-size: 17px;
  font-weight: 400;
  line-height: 1.4;
  cursor: pointer;
}

@media (max-width: 1200px) {
  .mega .parts div {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
}
@media (max-width: 1100px) {
  .plan,
  .arena .plan {
    grid-column-end: span 5;
  }
  .plan {
    grid-column: 8 / -1;
  }
  .arena .plan {
    grid-column: 1 / span 5;
  }
  .picture {
    grid-column: 1 / span 6;
  }
  .arena .picture {
    grid-column: 7 / -1;
  }
}
@media (max-width: 899px) {
  .shows > *,
  .shows > :is(.picture, .plan, .parts) {
    grid-row: auto;
    grid-column: 1 / -1 !important;
  }
  .parts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 760px) {
  .parts,
  .tested {
    grid-template-columns: minmax(0, 1fr);
  }
  .mega .parts div {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  thead {
    display: none;
  }
  tr {
    display: grid;
    gap: 10px;
    padding-block: 22px;
    border-top: 1px solid var(--line);
  }
  :is(th, td),
  :is(th, td):first-child {
    width: auto;
    padding: 0;
    border: 0;
  }
  tbody th {
    font: 600 20px/1.3 var(--head);
  }
  td {
    display: grid;
    grid-template-columns: 76px minmax(0, 1fr);
    gap: 14px;
  }
  td::before {
    color: var(--mute);
    font-size: 15px;
    line-height: 1.8;
    content: attr(data-head);
  }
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
