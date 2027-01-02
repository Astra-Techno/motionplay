<script setup lang="ts">
/**
 * All industries by their names, large, with one picture beside them that changes with the name
 * under the pointer. Where there is no pointer each name has its picture above it.
 */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { overview } from '../content/solutions-overview';
import { picture } from '../media';
import { solutionIds, solutionPath } from '../nav';
import EndCall from '../parts/EndCall.vue';
import RelatedPages from '../parts/pages/RelatedPages.vue';
import { settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, say } = useSite();
const t = words(overview);

const ids = computed(() => solutionIds.filter((id) => !settings.hiddenCategories.includes(id)));
const shown = ref(ids.value[0]);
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
          <p class="lead end4 low">{{ say(t.lead) }}</p>
        </div>

        <div class="list">
          <ol>
            <li
              v-for="id in ids"
              :key="id"
              :class="{ on: shown === id }"
              @pointerenter="shown = id"
              @focusin="shown = id"
            >
              <div class="pic">
                <img
                  v-if="picture(`scene-${id}`)"
                  :src="picture(`scene-${id}`)!.src"
                  :srcset="picture(`scene-${id}`)!.set"
                  sizes="100vw"
                  :alt="t.of[id].alt"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <h2>
                <RouterLink :to="to(solutionPath(id))">{{ t.of[id].name }}</RouterLink>
              </h2>
              <p>{{ t.of[id].line }}</p>
              <dl>
                <div v-for="f in facts" :key="f">
                  <dt>{{ t.heads[f] }}</dt>
                  <dd>{{ whole(t.of[id][f]) }}</dd>
                </div>
              </dl>
            </li>
          </ol>
          <aside>
            <div class="stage">
              <template v-for="id in ids" :key="id">
                <img
                  v-if="picture(`scene-${id}`)"
                  :class="{ on: shown === id }"
                  :src="picture(`scene-${id}`)!.src"
                  :srcset="picture(`scene-${id}`)!.set"
                  sizes="46vw"
                  :alt="shown === id ? t.of[id].alt : ''"
                  loading="lazy"
                  decoding="async"
                />
              </template>
            </div>
            <dl v-if="shown">
              <div v-for="f in facts" :key="f">
                <dt>{{ t.heads[f] }}</dt>
                <dd>{{ whole(t.of[shown][f]) }}</dd>
              </div>
            </dl>
          </aside>
        </div>
        <div class="under">
          <p class="small">{{ t.note }} {{ t.pictures }}</p>
          <RouterLink class="go" :to="to('/hardware/')">{{ ui.menu.hardware }}</RouterLink>
        </div>
      </div>
    </section>

    <RelatedPages alone :links="t.related" />
    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
.low {
  align-self: end;
}
.list {
  margin-block: clamp(32px, 4vw, 64px) 28px;
}
li {
  position: relative;
  display: grid;
  gap: 8px;
  border-top: 1px solid var(--line);
}
li:last-child {
  border-bottom: 1px solid var(--line);
}
h2 {
  font-size: clamp(34px, 4.3vw, 76px);
}
:lang(ta) h2 {
  font-size: clamp(27px, 3vw, 48px);
}
li p {
  max-width: 48ch;
  color: #cbd5e1;
  font-size: 16px;
  line-height: 1.5;
}
/* The whole row leads there. */
li a {
  text-decoration: none;
}
li a::after {
  position: absolute;
  inset: 0;
  content: '';
}
dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px clamp(16px, 2.4vw, 40px);
}
dt {
  color: var(--mute);
  font-size: 15px;
}
dd {
  font: 500 17px/1.4 var(--head);
}
img {
  width: 100%;
  height: 100%;
  object-fit: cover;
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
@media (min-width: 1000px) {
  .list {
    display: grid;
    grid-template-columns: minmax(0, 6fr) minmax(0, 7fr);
    gap: clamp(32px, 5vw, 96px);
  }
  li {
    padding-block: clamp(18px, 1.7vw, 30px);
  }
  /* The name in question stands out, the others step back. */
  li,
  li p {
    color: var(--mute);
  }
  li.on {
    color: var(--white);
  }
  li.on p {
    color: #cbd5e1;
  }
  li :is(.pic, dl) {
    display: none;
  }
  /* The picture stays while the names pass by. */
  aside {
    position: sticky;
    top: calc(var(--bar) + 24px);
    display: grid;
    gap: 22px;
    align-self: start;
  }
  .stage {
    position: relative;
    aspect-ratio: 1.02;
    max-height: calc(100svh - var(--bar) - 170px);
    background: var(--deep);
  }
  .stage img {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 0.5s;
  }
  .stage .on {
    opacity: 1;
  }
}
@media (max-width: 999px) {
  aside {
    display: none;
  }
  li {
    gap: 12px;
    padding-bottom: 26px;
    border: 0 !important;
  }
  li + li {
    margin-top: 30px;
  }
  .pic {
    overflow: hidden;
    aspect-ratio: 16 / 9;
  }
  li dl {
    margin-top: 6px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
}
</style>
