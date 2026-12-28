<script setup lang="ts">
/** One industry: what stands in the way today, what we propose, what it takes and how to begin. */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { solutions, type SolutionText } from '../content/solution';
import { experiencePath, filmOf, posterOf } from '../experiences';
import type { Local } from '../i18n';
import type { SolutionId } from '../nav';
import EnquirySection from '../parts/EnquirySection.vue';
import FaqList from '../parts/FaqList.vue';
import FilmView from '../parts/FilmView.vue';
import PageHero from '../parts/PageHero.vue';
import PicView from '../parts/PicView.vue';
import SpecList from '../parts/SpecList.vue';
import { named } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
// The page is made anew for each address, so the id and the texts (router.ts) stay what they are.
const route = useRoute();
const id = route.params.id as SolutionId;
const look = solutions[id];
const t = words(route.meta.text as Local<SolutionText>);
const kind = computed(() => (id === 'home' ? 'contact' : 'demo'));
const instead = { station: 'wall-volley', arena: 'cricket', mega: 'skybound' } as const;
</script>

<template>
  <div>
    <PageHero
      :title="named(t.hero.title)"
      :lead="named(t.hero.lead)"
      :image="`scene-${id}`"
      :instead="look.experiences[0]"
      :alt="t.hero.alt"
    >
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
      <RouterLink v-if="id === 'home'" class="btn line" :to="to('/download/')">{{
        ui.menu.download
      }}</RouterLink>
    </PageHero>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c7">{{ t.problem.title }}</h2>
        <div class="end5 stack">
          <p v-for="p in t.problem.text" :key="p">{{ named(p) }}</p>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.answer.title }}</h2>
          <p class="lead end4">{{ named(t.answer.lead) }}</p>
        </div>
        <dl class="points">
          <div v-for="p in t.answer.points" :key="p.name">
            <dt>{{ p.name }}</dt>
            <dd class="quiet">{{ named(p.text) }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.experiences.title }}</h2>
          <p class="lead end4">{{ t.experiences.lead }}</p>
        </div>
        <div class="played">
          <article v-for="(e, i) in look.experiences" :key="e">
            <FilmView
              :src="filmOf(e)"
              :poster="posterOf(e)"
              :alt="ui.experience[e].name"
              :sizes="i ? '(min-width: 900px) 34vw, 100vw' : '(min-width: 900px) 62vw, 100vw'"
            />
            <h3>
              <RouterLink :to="to(experiencePath(e))">{{ ui.experience[e].name }}</RouterLink>
            </h3>
            <p class="quiet">{{ t.experiences.why[i] }}</p>
          </article>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols">
        <div class="c6 stays">
          <PicView
            :name="`config-${look.config}`"
            :instead="instead[look.config]"
            :alt="t.setup.alt"
            :wide="1600"
            concept
            sizes="(min-width: 900px) 48vw, 100vw"
            shape="4 / 3"
          />
        </div>
        <div class="end5 stack">
          <h2 v-reveal>{{ t.setup.title }}</h2>
          <p class="lead">{{ named(t.setup.text) }}</p>
          <SpecList class="full" :rows="t.setup.rows" />
          <RouterLink class="link" :to="to('/hardware/')">{{ ui.menu.hardware }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap cols">
        <h2 v-reveal class="c5">{{ t.running.title }}</h2>
        <dl class="end6 rules">
          <div v-for="p in t.running.points" :key="p.name" class="line">
            <dt>{{ p.name }}</dt>
            <dd class="quiet">{{ named(p.text) }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.model.title }}</h2>
          <p class="lead end4">{{ t.model.lead }}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th v-for="h in t.model.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in t.model.rows" :key="r[0]">
              <th scope="row">{{ r[0] }}</th>
              <td :data-head="t.model.heads[1]">{{ r[1] }}</td>
              <td :data-head="t.model.heads[2]">{{ r[2] }}</td>
            </tr>
          </tbody>
        </table>
        <p class="small">{{ named(t.model.note) }}</p>
      </div>
    </section>

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <EnquirySection
      :title="t.form.title"
      :lead="t.form.lead"
      :kind="kind"
      :category="look.category"
      :solution="id"
    />
  </div>
</template>

<style scoped>
.points {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(20px, 3vw, 56px);
  margin-top: clamp(40px, 5vw, 80px);
}
.points div {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-block: 24px 32px;
  border-top: 1px solid var(--line);
}
dt {
  font: 600 20px/1.3 var(--head);
}
.played {
  display: grid;
  grid-template-columns: minmax(0, 13fr) minmax(0, 7fr);
  gap: clamp(36px, 4vw, 64px) clamp(16px, 2.4vw, 40px);
  margin-top: clamp(40px, 5vw, 80px);
}
.played article {
  display: grid;
  gap: 10px;
  align-content: start;
}
/* The first one is what this page is about: it stands large beside the two others. */
.played article:first-child {
  grid-row: span 2;
}
.played h3 {
  margin-top: 12px;
}
.played a {
  text-decoration: none;
}
.played a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 6px;
}
.played article:first-child h3 {
  font-size: clamp(27px, 2.7vw, 44px);
}
.full {
  width: 100%;
}
.line {
  display: grid;
  gap: 6px;
}
table {
  width: 100%;
  margin-block: clamp(36px, 4vw, 64px) 24px;
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 36%;
  padding: 22px clamp(16px, 2.4vw, 40px) 22px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):first-child {
  width: 28%;
}
thead th {
  padding-block: 12px;
  border-bottom: 2px solid var(--text);
  font-size: 15px;
  font-weight: 600;
}
tbody th {
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}
td {
  color: var(--mute);
}
/* The picture stays beside the longer list of facts. */
@media (min-width: 900px) {
  .stays {
    position: sticky;
    top: calc(var(--bar) + 32px);
    align-self: start;
  }
}
@media (max-width: 900px) {
  .points {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .played {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 700px) {
  .points {
    grid-template-columns: minmax(0, 1fr);
  }
  thead {
    display: none;
  }
  tr {
    display: grid;
    gap: 6px;
    padding-block: 20px;
    border-top: 1px solid var(--line);
  }
  :is(th, td),
  :is(th, td):first-child {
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
</style>
