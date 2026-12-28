<script setup lang="ts">
/**
 * The three configurations in one comparison: floor plan (and picture) at the head of each column,
 * every fact once beneath. On a phone one column shows at a time, chosen above it.
 */
import { computed, ref } from 'vue';
import { configIds, hardware, partKeys, plans, type ConfigId } from '../content/hardware';
import { home } from '../content/home';
import { hasPicture } from '../media';
import EnquirySection from '../parts/EnquirySection.vue';
import FloorPlan from '../parts/FloorPlan.vue';
import PageHero from '../parts/PageHero.vue';
import PicView from '../parts/PicView.vue';
import SpecList from '../parts/SpecList.vue';
import { named, settings } from '../settings';
import { useSite } from '../site';

const { words, ui } = useSite();
const t = words(hardware);
const h = words(home);
const shown = ref<ConfigId>('station');
const pictures = configIds.some((id) => hasPicture(`config-${id}`));

/** Measures stay on one line. */
const whole = (s: string) => s.replace(/(\d) x (\d+) (?=\S)/g, '$1\u00a0x\u00a0$2\u00a0');
const short = (id: ConfigId) => id[0]!.toUpperCase() + id.slice(1);
const alt = (id: ConfigId) => h.value.hardware.of.find((c) => c.id === id)!.alt;
/** Space, display, power and setup come from the home page, or from what the settings put there. */
const rows = computed(() => {
  const given = (key: 'space' | 'screen' | 'power' | 'setup') => ({
    name: h.value.hardware.rows[key],
    of: h.value.hardware.of.map((c) => {
      const text = settings.packages[c.id]?.[key] || c[key];
      return whole(key === 'setup' ? `${text}. ${t.value.of[c.id].installs}` : text);
    }),
  });
  const own = Object.fromEntries(
    partKeys.map((key) => [
      key,
      { name: t.value.rows[key], of: configIds.map((id) => t.value.of[id][key]) },
    ]),
  ) as Record<(typeof partKeys)[number], { name: string; of: string[] }>;
  return [
    own.suited,
    given('space'),
    given('screen'),
    own.camera,
    own.processing,
    own.sound,
    own.light,
    given('power'),
    given('setup'),
    own.transport,
  ];
});
const legend = computed(() => {
  const p = t.value.plan;
  return [p.screen, p.camera, p.player, p.floor, p.line, p.projector];
});
const print = () => window.print();
</script>

<template>
  <div class="page">
    <PageHero :title="t.hero.title" :lead="t.hero.lead">
      <a class="btn" href="#enquiry">{{ t.hero.go }}</a>
    </PageHero>

    <section class="sec on-white compare" :class="`is-${shown}`">
      <div class="wrap">
        <div class="choose" role="group" :aria-label="t.choose">
          <button
            v-for="id in configIds"
            :key="id"
            type="button"
            :aria-pressed="shown === id"
            @click="shown = id"
          >
            {{ short(id) }}
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <td>
                <h2>{{ t.plan.title }}</h2>
                <ol>
                  <li v-for="(l, i) in legend" :key="l" :class="{ projector: i === 5 }">
                    {{ l }}
                  </li>
                </ol>
                <p v-if="pictures" class="small">{{ ui.concept }}</p>
              </td>
              <th v-for="id in configIds" :key="id" scope="col" :class="id">
                <span class="name">{{ named(`{brand} ${short(id)}`) }}</span>
                <span class="quiet title">{{ t.of[id].title }}</span>
                <PicView
                  class="picture"
                  :name="`config-${id}`"
                  :alt="alt(id)"
                  :wide="1600"
                  sizes="(min-width: 900px) 27vw, 100vw"
                  shape="4 / 3"
                />
                <FloorPlan
                  :plan="plans[id]"
                  :metre="t.plan.metre"
                  :label="`${t.plan.title}: ${short(id)}`"
                />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.name">
              <th scope="row">{{ r.name }}</th>
              <td v-for="(text, i) in r.of" :key="i" :class="configIds[i]">{{ text }}</td>
            </tr>
          </tbody>
        </table>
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

    <EnquirySection :title="t.form.title" :lead="t.form.lead" kind="quote" />
  </div>
</template>

<style scoped>
.choose {
  display: none;
}
table {
  width: 100%;
  margin-bottom: 24px;
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 26%;
  padding: 18px clamp(16px, 2.4vw, 40px) 18px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):first-child {
  width: 22%;
}
thead :is(th, td) {
  padding-block: 0 28px;
  border-bottom: 2px solid var(--text);
  font-weight: 400;
}
thead td {
  vertical-align: bottom;
}
/* All drawings are as tall as the tallest one, so the screens stand on one line. */
@media (min-width: 1101px) {
  thead th :deep(svg) {
    aspect-ratio: 460 / 572;
  }
}
thead h2 {
  font-size: 19px;
  line-height: 1.3;
  letter-spacing: 0;
}
.name {
  display: block;
  font: 600 clamp(22px, 2.1vw, 34px) / 1.15 var(--head);
  letter-spacing: -0.02em;
}
.title {
  display: block;
  margin-block: 6px 20px;
}
.picture {
  margin-bottom: 20px;
}
thead ol {
  display: grid;
  gap: 8px;
  margin-top: 14px;
  color: var(--mute);
  font-size: 15px;
  line-height: 1.45;
  counter-reset: part;
}
thead li {
  display: grid;
  grid-template-columns: 1.4em minmax(0, 1fr);
  counter-increment: part;
}
thead li::before {
  color: var(--text);
  font-weight: 600;
  content: counter(part);
}
thead .small {
  margin-top: 16px;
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

/* One configuration at a time; the names above the table change it. */
@media (max-width: 1100px) {
  .choose {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-bottom: 28px;
  }
  .choose button {
    min-height: 52px;
    padding: 8px 4px;
    border: 0;
    border-bottom: 1px solid #9aa7b8;
    background: none;
    color: var(--mute);
    font: 600 19px/1.2 var(--head);
    cursor: pointer;
  }
  .choose [aria-pressed='true'] {
    border-bottom-color: var(--blue);
    box-shadow: inset 0 -2px var(--blue);
    color: var(--text);
  }
  .is-station :is(.arena, .mega),
  .is-arena :is(.station, .mega),
  .is-mega :is(.station, .arena),
  .compare:not(.is-arena) .projector {
    display: none !important;
  }
  table,
  thead,
  tbody {
    display: block;
  }
  tr {
    display: grid;
    grid-template-columns: minmax(0, 4fr) minmax(0, 9fr);
    gap: 14px;
    padding-block: 13px;
    border-bottom: 1px solid var(--line);
  }
  :is(th, td),
  :is(th, td):first-child,
  thead :is(th, td) {
    display: block;
    width: auto;
    padding: 0;
    border: 0;
  }
  tbody th {
    font-size: 16px;
    overflow-wrap: anywhere;
  }
  tbody td {
    line-height: 1.45;
  }
  thead tr {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    padding-block: 0 24px;
    border-bottom: 2px solid var(--text);
  }
  thead td {
    order: 1;
  }
  thead h2 {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  thead ol {
    margin: 0;
  }
  :lang(ta) tbody tr {
    grid-template-columns: minmax(0, 5fr) minmax(0, 9fr);
  }
  :lang(ta) tbody th {
    font-size: 15px;
  }
}
/* A tablet has room for the numbers beside the plan. */
@media (min-width: 700px) and (max-width: 1100px) {
  thead tr {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 48px;
    align-items: end;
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
