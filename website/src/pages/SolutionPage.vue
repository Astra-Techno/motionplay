<script setup lang="ts">
/** One industry: what stands in the way today, what we propose, what it takes and how to begin. */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { solutions, type SolutionText } from '../content/solution';
import { experiencePath, filmOf, posterOf } from '../experiences';
import type { Local } from '../i18n';
import { hasPicture } from '../media';
import type { SolutionId } from '../nav';
import EnquirySection from '../parts/EnquirySection.vue';
import FaqList from '../parts/FaqList.vue';
import FilmView from '../parts/FilmView.vue';
import PageHero from '../parts/PageHero.vue';
import ConfigView from '../parts/ConfigView.vue';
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
/** Only a game that looks real may be the largest thing on the page. */
const even = ['brain-jump', 'dance-twin', 'dance-studio'].includes(look.experiences[0]!);
</script>

<template>
  <div>
    <PageHero
      :title="named(t.hero.title)"
      :lead="named(t.hero.lead)"
      :image="`scene-${id}`"
      :alt="t.hero.alt"
    >
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
      <RouterLink v-if="id === 'home'" class="btn line" :to="to('/download/')">{{
        ui.menu.download
      }}</RouterLink>
    </PageHero>

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.problem.title }}</h2>
          <p class="end5">{{ t.problem.text }}</p>
        </div>
        <p class="answer">{{ named(t.problem.answer) }}</p>
        <dl class="points">
          <div v-for="p in t.problem.points" :key="p.name">
            <dt>{{ p.name }}</dt>
            <dd class="quiet">{{ named(p.text) }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap">
        <h2 v-reveal class="title">{{ t.experiences.title }}</h2>
        <div class="played" :class="{ even }">
          <article v-for="(e, i) in look.experiences" :key="e">
            <FilmView
              :src="filmOf(e)"
              :poster="posterOf(e)"
              :alt="ui.experience[e].name"
              :sizes="
                i || even ? '(min-width: 900px) 34vw, 45vw' : '(min-width: 900px) 62vw, 100vw'
              "
            />
            <div>
              <h3>
                <RouterLink :to="to(experiencePath(e))">{{ ui.experience[e].name }}</RouterLink>
              </h3>
              <p class="quiet">{{ t.experiences.why[i] }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols">
        <div class="end6 stack words">
          <h2 v-reveal>{{ t.setup.title }}</h2>
          <p class="lead">{{ named(t.setup.text) }}</p>
        </div>
        <div class="c5 plan" :class="{ drawn: !hasPicture(`config-${look.config}`) }">
          <ConfigView :id="look.config" :alt="t.setup.alt" sizes="(min-width: 900px) 40vw, 100vw" />
        </div>
        <div class="end6 stack">
          <SpecList class="full" :rows="t.setup.rows" />
          <RouterLink class="link" :to="to('/hardware/')">{{ ui.menu.hardware }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.model.title }}</h2>
          <p class="end5 quiet">{{ t.model.lead }}</p>
        </div>
        <dl class="ways">
          <div v-for="[name, text] in t.model.rows" :key="name">
            <dt>{{ name }}</dt>
            <dd class="quiet">{{ named(text) }}</dd>
          </div>
        </dl>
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
.answer {
  max-width: 34ch;
  margin-top: clamp(32px, 4vw, 64px);
  font: 600 clamp(22px, 2.3vw, 36px) / 1.25 var(--head);
  text-wrap: balance;
}
:lang(ta) .answer {
  max-width: 44ch;
  font-size: clamp(20px, 1.8vw, 28px);
  line-height: 1.4;
}
.points {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 clamp(20px, 2.4vw, 44px);
  margin-top: clamp(28px, 3.4vw, 56px);
}
.points div {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
dt {
  font: 600 20px/1.3 var(--head);
}
.title {
  max-width: 18em;
}
.played {
  display: grid;
  grid-template-columns: minmax(0, 13fr) minmax(0, 7fr);
  gap: clamp(28px, 3vw, 48px) clamp(16px, 2.4vw, 40px);
  margin-top: clamp(28px, 4vw, 64px);
}
article,
article > div:last-child {
  display: grid;
  gap: 10px;
  align-content: start;
}
article {
  gap: 20px;
}
/* The first one is what this page is about: it stands large beside the two others. */
article:first-child {
  grid-row: span 2;
}
.played a {
  text-decoration: none;
}
.played a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 6px;
}
.even {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.even article:first-child {
  grid-row: auto;
}
.full {
  width: 100%;
}
.ways {
  margin-top: clamp(28px, 3.4vw, 56px);
}
.ways div {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 6px clamp(16px, 2.4vw, 40px);
  align-items: baseline;
  padding-block: 22px;
  border-top: 1px solid var(--line);
}
.ways div:last-child {
  padding-bottom: 0;
}
.ways dt {
  font-size: clamp(20px, 1.9vw, 30px);
}
:lang(ta) .ways dt {
  font-size: clamp(20px, 1.6vw, 25px);
}
/* The numbers of the drawing are explained on the hardware page only. */
.drawn :deep(:is(.mark:not(.player), .player text)) {
  display: none;
}
/* The picture stays beside the words and the longer list of facts. */
@media (min-width: 900px) {
  .plan {
    position: sticky;
    top: calc(var(--bar) + 32px);
    grid-row: 1 / span 2;
    grid-column: 1 / span 5;
    align-self: start;
  }
  .words {
    grid-row: 1;
  }
}
@media (max-width: 1100px) {
  .points {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 28px;
  }
}
@media (max-width: 900px) {
  .played {
    grid-template-columns: minmax(0, 1fr);
  }
  /* The large one across the screen, the others small beside their words. */
  article:not(:first-child),
  .even article {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: 16px;
  }
}
@media (max-width: 700px) {
  .points {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 0;
  }
  .points div {
    gap: 4px;
    padding-block: 16px;
  }
  .points div:last-child {
    padding-bottom: 0;
  }
  article {
    gap: 14px;
  }
  article > div:last-child {
    gap: 6px;
  }
  article:not(:first-child) .film,
  .even .film {
    align-self: start;
    aspect-ratio: 1 !important;
  }
  /* The drawing would only repeat the measures of the list beneath it. */
  .drawn {
    display: none;
  }
  .ways div {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    padding-block: 16px;
  }
}
</style>
