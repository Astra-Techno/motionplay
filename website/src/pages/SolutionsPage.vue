<script setup lang="ts">
/** All industries in one list: who it is for, the space, the configuration, and the way to the page. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { overview } from '../content/solutions-overview';
import { hasPicture } from '../media';
import { solutionIds, solutionPath } from '../nav';
import EndCall from '../parts/EndCall.vue';
import PicView from '../parts/PicView.vue';
import { settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(overview);

const ids = computed(() => solutionIds.filter((id) => !settings.hiddenCategories.includes(id)));
/** The list has a place for pictures only when there are some. */
const shown = computed(() => ids.value.some((id) => hasPicture(`scene-${id}`)));
const facts = ['space', 'config'] as const;
/** Measures stay on one line. */
const whole = (s: string) => s.replace(/(\d) (x|by) (\d+)/g, '$1\u00a0$2\u00a0$3');
</script>

<template>
  <div>
    <section class="sec first">
      <div class="wrap">
        <div class="cols">
          <h1 class="c8">{{ t.title }}</h1>
          <p class="lead end4">{{ t.lead }}</p>
        </div>

        <ol :class="{ shown }">
          <li v-for="id in ids" :key="id">
            <div class="who">
              <h2>
                <RouterLink :to="to(solutionPath(id))">{{ t.of[id].name }}</RouterLink>
              </h2>
              <p>{{ t.of[id].line }}</p>
            </div>
            <dl>
              <div v-for="f in facts" :key="f">
                <dt>{{ t.heads[f] }}</dt>
                <dd>{{ whole(t.of[id][f]) }}</dd>
              </div>
            </dl>
            <PicView
              v-if="shown"
              :name="`scene-${id}`"
              :alt="t.of[id].alt"
              sizes="(min-width: 900px) 22vw, 32vw"
              shape="4 / 3"
            />
            <svg v-else viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12h16M13 5l7 7-7 7" />
            </svg>
          </li>
        </ol>
        <div class="under">
          <p class="small">
            {{ t.note }}
            <template v-if="shown">{{ t.pictures }}</template>
          </p>
          <RouterLink class="link" :to="to('/hardware/')">{{ ui.menu.hardware }}</RouterLink>
        </div>
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
/* Less air than on other pages: the first names should stand on the first screen. */
.first {
  padding-top: calc(var(--bar) + clamp(40px, 4vw, 72px));
}
ol {
  margin-block: clamp(32px, 4vw, 64px) 28px;
}
li {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr) 32px;
  gap: 14px clamp(20px, 3vw, 56px);
  padding-block: clamp(20px, 2vw, 32px);
  border-top: 1px solid var(--line);
}
li:last-child {
  border-bottom: 1px solid var(--line);
}
.shown li {
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr) minmax(0, 3fr);
}
.who {
  display: grid;
  gap: 8px;
  align-content: start;
}
h2 {
  font-size: clamp(26px, 3.1vw, 50px);
}
:lang(ta) h2 {
  font-size: clamp(23px, 2.3vw, 36px);
}
li p,
dd {
  color: var(--mute);
  font-size: 16px;
  line-height: 1.5;
  text-wrap: pretty;
}
li p {
  max-width: 40ch;
}
a {
  text-decoration: none;
}
.link {
  text-decoration: underline;
}
/* The whole row leads there. */
li a::after {
  position: absolute;
  inset: 0;
  content: '';
}
dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px clamp(16px, 2.4vw, 40px);
  /* The first line of the facts beside the name. */
  padding-top: clamp(0px, 0.7vw, 11px);
}
dt {
  font-size: 15px;
  font-weight: 600;
}
svg {
  width: 28px;
  margin-top: clamp(2px, 0.7vw, 11px);
  fill: none;
  stroke: var(--sky);
  stroke-width: 2;
  transition: transform 0.2s;
}
li:hover svg {
  transform: translateX(4px);
}
.under {
  display: flex;
  flex-wrap: wrap;
  gap: 20px 60px;
  align-items: start;
  justify-content: space-between;
}
.under .small {
  max-width: 78ch;
}
@media (max-width: 900px) {
  /* Name and picture beside each other, the facts beneath. */
  li {
    grid-template-columns: minmax(0, 1fr) 28px;
  }
  .shown li {
    grid-template-columns: minmax(0, 1fr) clamp(96px, 28vw, 240px);
  }
  dl {
    grid-row: 2;
    grid-column: 1 / -1;
    padding: 0;
  }
}
</style>
