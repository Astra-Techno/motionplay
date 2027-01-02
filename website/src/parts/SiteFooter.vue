<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { askAgain, counting, isApart } from '../analytics/base';
import { langs, languages } from '../i18n';
import {
  accountPath,
  deletePath,
  faqPath,
  guidesPath,
  partnerIds,
  partnerPath,
  solutionIds,
  solutionPath,
} from '../nav';
import { companyName, hasDrawnName, inWords, settings } from '../settings';
import { useSite } from '../site';
import BrandMark from './BrandMark.vue';
import CrumbLine from './CrumbLine.vue';

const { ui, to, as, lang } = useSite();
const route = useRoute();
const columns = computed(() => [
  {
    title: ui.value.foot.solutions,
    links: solutionIds
      .filter((id) => !settings.hiddenCategories.includes(id))
      .map((id) => [solutionPath(id), ui.value.solution[id].name]),
  },
  {
    title: ui.value.foot.business,
    links: [
      ['/business/', ui.value.menu.start.name],
      ...partnerIds.map((id) => [partnerPath(id), ui.value.partner[id].name]),
      ['/business/calculator/', ui.value.menu.calculator.name],
    ],
  },
  {
    title: ui.value.foot.product,
    links: [
      ['/experiences/', ui.value.menu.experiences],
      ['/technology/', ui.value.menu.technology],
      ['/hardware/', ui.value.menu.hardware],
      ['/experiences/#demos', ui.value.foot.demos],
      ['/download/', ui.value.menu.download],
      ...(settings.accounts.on
        ? [
            [accountPath, ui.value.menu.account],
            [deletePath, ui.value.foot.deletion],
          ]
        : []),
    ],
  },
  {
    title: ui.value.foot.company,
    links: [
      ['/about/', ui.value.menu.about],
      ['/contact/', ui.value.foot.contact],
      [guidesPath, ui.value.menu.guides],
      [faqPath, ui.value.foot.questions],
      ['/privacy/', ui.value.foot.privacy],
      ['/camera-privacy/', ui.value.foot.camera],
      ['/terms/', ui.value.foot.terms],
      ['/safety/', ui.value.foot.safety],
    ],
  },
]);
const social = computed(() => Object.entries(settings.social).filter(([, link]) => link));
const socialNames: Record<string, string> = {
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  instagram: 'Instagram',
  facebook: 'Facebook',
  x: 'X',
};
</script>

<template>
  <footer>
    <CrumbLine />
    <div class="wrap">
      <div class="top">
        <div class="who">
          <RouterLink class="brand" :to="to('/')" :aria-label="settings.brand.name">
            <BrandMark /><span v-if="!hasDrawnName()">{{ settings.brand.name }}</span>
          </RouterLink>
          <p>{{ inWords(settings.brand.tagline, lang) }}</p>
          <p v-if="settings.contact.email">
            <a :href="`mailto:${settings.contact.email}`">{{ settings.contact.email }}</a>
          </p>
          <p v-if="settings.contact.phone">
            <a :href="`tel:${settings.contact.phone.replace(/[^+\d]/g, '')}`">{{
              settings.contact.phone
            }}</a>
          </p>
        </div>
        <nav v-for="c in columns" :key="c.title" :aria-label="c.title">
          <h2>{{ c.title }}</h2>
          <ul>
            <li v-for="[path, name] in c.links" :key="path">
              <RouterLink :to="to(path!)">{{ name }}</RouterLink>
            </li>
          </ul>
        </nav>
      </div>
      <div class="end">
        <p>
          © 2026–2027 {{ companyName() }}. {{ ui.foot.rights }} {{ ui.foot.made }}
          {{ inWords(settings.company.place, lang) }}.
        </p>
        <p class="ways">
          <button
            v-if="counting && !isApart(route.path)"
            type="button"
            data-testid="statistics"
            @click="askAgain"
          >
            {{ ui.foot.statistics }}
          </button>
          <a v-for="[id, link] in social" :key="id" :href="link" rel="noopener">{{
            socialNames[id] ?? id
          }}</a>
          <RouterLink
            v-for="l in langs"
            :key="l"
            :to="as(l)"
            :lang="l"
            :aria-current="l === lang"
            >{{ languages[l].label }}</RouterLink
          >
        </p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
footer {
  padding-block: clamp(40px, 4.4vw, 72px) 36px;
  border-top: 1px solid var(--line);
  background: var(--ink);
  font-size: 15px;
  line-height: 1.5;
}
.top {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) repeat(4, minmax(0, 1fr));
  gap: 48px clamp(24px, 3vw, 56px);
}
.who {
  display: grid;
  gap: 8px;
  align-content: start;
  max-width: 300px;
  color: var(--mute);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--white);
  font: 600 21px/1 var(--head);
  letter-spacing: -0.02em;
  text-decoration: none;
}
h2 {
  margin-bottom: 14px;
  font: 600 16px/1.3 var(--body);
  letter-spacing: 0;
}
:lang(ta) h2 {
  font-size: 16px;
  line-height: 1.4;
}
nav a {
  display: inline-block;
  padding-block: 6px;
  color: var(--mute);
  text-decoration: none;
}
:is(.ways, .who) a,
.ways button {
  display: inline-block;
  padding-block: 4px;
}
.ways button {
  padding-inline: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.who .brand {
  display: inline-flex;
}
:is(nav, .ways, .who) a:hover,
.ways button:hover {
  color: var(--white);
  text-decoration: underline;
  text-underline-offset: 5px;
}
.end {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 40px;
  justify-content: space-between;
  margin-top: clamp(48px, 5vw, 80px);
  padding-top: 24px;
  border-top: 1px solid var(--line);
  color: var(--mute);
}
.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  align-items: baseline;
}
.ways a {
  text-decoration: none;
}
.ways [aria-current='true'] {
  color: var(--white);
}
@media (max-width: 980px) {
  .top {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .who {
    grid-column: 1 / -1;
  }
}
@media (max-width: 420px) {
  .top {
    column-gap: 18px;
  }
}
</style>
