<script lang="ts">
import type { RouteLocationNormalized } from 'vue-router';
import { guideTexts } from '../content/guides';
import type { GuideId } from '../guides';

/** The guide comes before its page is shown, so it never stands there empty. */
const load = async (to: RouteLocationNormalized) => {
  to.meta.guide = await guideTexts[to.params.id as GuideId]();
};
export default { beforeRouteEnter: load };
</script>

<script setup lang="ts">
/** One guide: the answer first, then its parts, what else people ask, where to go on, and the sources. */
import { computed } from 'vue';
import { onBeforeRouteUpdate, RouterLink, useRoute } from 'vue-router';
import type { GuideBlock, GuideText } from '../content/guides';
import { guideWords } from '../content/guides/list';
import { guide, guidePath } from '../guides';
import { aboutOf } from '../head';
import type { Local } from '../i18n';
import { shareImage } from '../media';
import EndCall from '../parts/EndCall.vue';
import PicView from '../parts/PicView.vue';
import RichText from '../parts/RichText.vue';
import { useStructured } from '../seo/collect';
import { article } from '../seo/schema';
import { day, useSite } from '../site';

const { to, words, say, lang } = useSite();
const route = useRoute();
onBeforeRouteUpdate((next) => load(next));
const id = route.params.id as GuideId;
const t = words(route.meta.guide as Local<GuideText>);
const w = words(guideWords);
const facts = guide(id);
const path = to(guidePath(id));
useStructured(
  article({
    path,
    lang: lang.value,
    title: say(t.value.title),
    about: aboutOf(path),
    image: shareImage(path),
    published: facts.published,
    modified: facts.reviewed,
    section: w.value.topics[facts.topic],
  }),
);

const isText = (b: GuideBlock): b is string => typeof b === 'string';
const contents = computed(() => [
  ...t.value.parts.map(({ id: at, title }) => ({ id: at, title })),
  ...(t.value.questions?.length ? [{ id: 'questions', title: w.value.questions }] : []),
  ...(t.value.sources?.length ? [{ id: 'sources', title: w.value.sources }] : []),
]);
const site = (url: string) => new URL(url).hostname.replace(/^www\./, '');
</script>

<template>
  <div class="guide">
    <section class="sec first head">
      <div class="wrap cols">
        <div class="c7 stack">
          <p class="topic">
            <RouterLink :to="to('/guides/')">{{ say(w.title) }}</RouterLink>
          </p>
          <h1>{{ say(t.title) }}</h1>
          <p class="small">
            {{ say(w.by) }}. {{ w.reviewed }}
            <time :datetime="facts.reviewed">{{ day(facts.reviewed, lang) }}</time>
          </p>
        </div>
        <PicView
          class="end4"
          :name="facts.image"
          :alt="t.alt"
          :concept="t.concept"
          shape="4 / 3"
          sizes="(max-width: 900px) 92vw, 34vw"
          first
        />
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="end7 answer" data-testid="answer">
          <h2>{{ w.inShort }}</h2>
          <p v-for="a in t.answer" :key="a"><RichText :text="a" /></p>
        </div>
        <nav class="c4 no-print" :aria-label="w.contents">
          <div class="held">
            <h2>{{ w.contents }}</h2>
            <ol>
              <li v-for="c in contents" :key="c.id">
                <RouterLink :to="{ path: route.path, hash: '#' + c.id }">{{
                  say(c.title)
                }}</RouterLink>
              </li>
            </ol>
          </div>
        </nav>

        <article class="end7 text">
          <section v-for="p in t.parts" :id="p.id" :key="p.id">
            <h2>{{ say(p.title) }}</h2>
            <template v-for="(b, i) in p.text" :key="i">
              <p v-if="isText(b)"><RichText :text="b" /></p>
              <h3 v-else-if="'head' in b">{{ say(b.head) }}</h3>
              <ul v-else-if="'list' in b" class="list">
                <li v-for="l in b.list" :key="l"><RichText :text="l" /></li>
              </ul>
              <ol v-else-if="'steps' in b" class="steps">
                <li v-for="l in b.steps" :key="l"><RichText :text="l" /></li>
              </ol>
              <div
                v-else-if="'table' in b"
                class="table"
                :class="{ wide: b.table.head.length > 3 }"
              >
                <table>
                  <caption>
                    {{
                      say(b.table.caption)
                    }}
                  </caption>
                  <thead>
                    <tr>
                      <th v-for="h in b.table.head" :key="h" scope="col">{{ say(h) }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(r, n) in b.table.rows" :key="n">
                      <template v-for="(c, k) in r" :key="k">
                        <th v-if="!k" scope="row"><RichText :text="c" /></th>
                        <td v-else :data-head="say(b.table.head[k]!)"><RichText :text="c" /></td>
                      </template>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-else-if="'note' in b" class="note"><RichText :text="b.note" /></p>
              <div v-else-if="'picture' in b" class="shown">
                <PicView
                  :name="b.picture.name"
                  :alt="say(b.picture.alt)"
                  :concept="b.picture.concept"
                  shape="16 / 9"
                  sizes="(max-width: 900px) 92vw, 760px"
                />
                <p v-if="b.picture.caption" class="small">{{ say(b.picture.caption) }}</p>
              </div>
              <p v-else>
                <RouterLink class="btn" :to="to(b.go)">{{ say(b.text) }}</RouterLink>
              </p>
            </template>
          </section>

          <section v-if="t.questions?.length" id="questions">
            <h2>{{ w.questions }}</h2>
            <template v-for="q in t.questions" :key="q.q">
              <h3>{{ say(q.q) }}</h3>
              <p><RichText :text="q.a" /></p>
            </template>
          </section>

          <section v-if="t.sources?.length" id="sources">
            <h2>{{ w.sources }}</h2>
            <ol class="steps sources">
              <li v-for="(s, n) in t.sources" :id="`source-${n + 1}`" :key="s.url">
                <a :href="s.url" rel="noopener">{{ s.name }}</a>
                <span class="small"> {{ site(s.url) }}, {{ w.read }} {{ day(s.read, lang) }}</span>
              </li>
            </ol>
          </section>

          <p class="small how">
            {{ say(w.how) }}
            <RouterLink :to="to('/contact/?kind=contact')">{{ say('{brand}') }}</RouterLink>
          </p>
        </article>
      </div>
    </section>

    <nav class="sec on-light no-print" :aria-label="w.next">
      <div class="wrap">
        <h2 class="on">{{ w.next }}</h2>
        <ul class="next">
          <li v-for="[at, name, line] in t.next" :key="at">
            <RouterLink :to="to(at)">{{ say(name) }}</RouterLink>
            <p class="quiet">{{ say(line) }}</p>
          </li>
        </ul>
      </div>
    </nav>
    <EndCall :title="w.end.title" :lead="say(w.end.lead)" />
  </div>
</template>

<style scoped>
.head {
  padding-bottom: clamp(48px, 5vw, 84px);
}
.head h1 {
  font-size: clamp(36px, 4.4vw, 70px);
}
:lang(ta) .head h1 {
  font-size: clamp(27px, 3.2vw, 50px);
}
.head figure {
  align-self: center;
}
.topic a {
  display: inline-block;
  padding-block: 4px;
  color: var(--sky);
  font-weight: 600;
}

.held {
  position: sticky;
  top: calc(var(--bar) + 32px);
  max-height: calc(100vh - var(--bar) - 64px);
  overflow-y: auto;
}
.held h2 {
  padding-bottom: 14px;
  font: 600 19px/1.3 var(--head);
  letter-spacing: 0;
}
nav li a {
  text-decoration: none;
}
nav li a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 5px;
}
.held a {
  display: block;
  padding-block: 9px;
  border-top: 1px solid var(--line);
  color: var(--mute);
  font-size: 16px;
  line-height: 1.4;
}
.held a:hover {
  color: var(--text);
}

.text {
  max-width: 760px;
  min-width: 0;
  font-size: 18px;
  line-height: 1.65;
}
.text h2 {
  margin-bottom: 22px;
  font-size: clamp(27px, 2.5vw, 38px);
  line-height: 1.14;
  letter-spacing: -0.02em;
}
:lang(ta) .text h2 {
  font-size: clamp(23px, 1.9vw, 30px);
  line-height: 1.35;
  letter-spacing: 0;
}
.text h3 {
  margin-top: 34px;
  font-size: 20px;
  line-height: 1.35;
}
.text p,
.text li {
  max-width: 68ch;
}
.text > section:not(:first-child) {
  margin-top: clamp(52px, 5vw, 80px);
}
.text > section {
  scroll-margin-top: calc(var(--bar) + 24px);
}
.text > section > * + *:not(h3) {
  margin-top: 16px;
}
.text > section > h3 + *:not(h3) {
  margin-top: 8px;
}
.text > section > h2 + * {
  margin-top: 0;
}
/* Beside the contents on a wide screen; on a phone the answer, then the contents, then the rest. */
@media (min-width: 901px) {
  nav.c4 {
    grid-row: 1 / span 2;
    grid-column: 1 / span 4;
  }
}
.answer {
  max-width: 760px;
  padding: clamp(22px, 3vw, 36px);
  background: var(--cream);
}
.answer h2 {
  margin-bottom: 10px;
  font: 600 17px/1.3 var(--body);
  letter-spacing: 0;
}
.answer p {
  font-size: clamp(19px, 1.5vw, 22px);
  font-weight: 500;
  line-height: 1.5;
}
.answer p + p {
  margin-top: 12px;
}
.list li {
  position: relative;
  padding: 6px 0 6px 30px;
}
.list li::before {
  position: absolute;
  top: 1.18em;
  left: 4px;
  /* A border and no background: browsers leave backgrounds out on paper. */
  border: 3px solid var(--blue);
  content: '';
}
.steps {
  counter-reset: step;
}
.steps li {
  position: relative;
  padding: 8px 0 8px 36px;
  counter-increment: step;
}
.steps li::before {
  position: absolute;
  top: 8px;
  left: 2px;
  color: var(--blue);
  font-family: var(--head);
  font-weight: 600;
  content: counter(step);
}
.sources li {
  overflow-wrap: anywhere;
  scroll-margin-top: calc(var(--bar) + 24px);
}
.sources .small {
  display: block;
}
.note {
  padding: 16px 20px;
  border-left: 4px solid var(--coral);
  background: var(--paper);
}
.table {
  container-type: inline-size;
  margin-block: 26px !important;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 16px;
  line-height: 1.45;
}
caption {
  padding-bottom: 12px;
  font: 600 17px/1.4 var(--head);
  text-align: left;
}
th,
td {
  overflow-wrap: anywhere;
  padding: 12px 14px 12px 0;
  border-top: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
}
thead th {
  border-top: 0;
  border-bottom: 2px solid var(--text);
  font-weight: 600;
}
tbody th {
  overflow-wrap: break-word;
  font-weight: 600;
}
tbody tr:last-child > * {
  border-bottom: 1px solid var(--line);
}
.shown {
  margin-block: 30px !important;
}
.how {
  margin-top: clamp(40px, 4vw, 64px);
  padding-top: 18px;
  border-top: 1px solid var(--line);
}

h2.on {
  margin-bottom: 18px;
  font: 600 clamp(20px, 1.7vw, 26px) / 1.3 var(--head);
  letter-spacing: -0.01em;
}
.next {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 205px), 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
}
/* The whole field leads there. */
.next li {
  position: relative;
  display: grid;
  gap: 4px;
  align-content: start;
  padding-block: 16px 20px;
  border-top: 2px solid currentcolor;
}
.next a {
  font: 600 18px/1.35 var(--head);
}
.next a::after {
  position: absolute;
  inset: 0;
  content: '';
}
.next p {
  font-size: 16px;
  line-height: 1.45;
}
/* Where the columns would be too narrow every row is a small list, with the name of each column before its words. */
@container (max-width: 520px) {
  table,
  tbody,
  tr,
  tbody th,
  td,
  caption {
    display: block;
  }
  thead {
    display: none;
  }
  tbody tr {
    padding-block: 14px;
    border-top: 1px solid var(--line);
  }
  tbody tr:last-child {
    border-bottom: 1px solid var(--line);
  }
  tbody tr > *,
  tbody tr:last-child > * {
    padding: 4px 0;
    border: 0;
  }
  tbody th {
    font: 600 18px/1.4 var(--head);
  }
  td::before {
    display: block;
    color: var(--mute);
    font-size: 15px;
    content: attr(data-head);
  }
}
@container (max-width: 700px) {
  .wide table,
  .wide tbody,
  .wide tr,
  .wide tbody th,
  .wide td,
  .wide caption {
    display: block;
  }
  .wide thead {
    display: none;
  }
  .wide tbody tr {
    padding-block: 14px;
    border-top: 1px solid var(--line);
  }
  .wide tbody tr:last-child {
    border-bottom: 1px solid var(--line);
  }
  .wide tbody tr > *,
  .wide tbody tr:last-child > * {
    padding: 4px 0;
    border: 0;
  }
  .wide tbody th {
    font: 600 18px/1.4 var(--head);
  }
  .wide td::before {
    display: block;
    color: var(--mute);
    font-size: 15px;
    content: attr(data-head);
  }
}
@media (max-width: 900px) {
  .held {
    position: static;
    max-height: none;
  }
}
</style>
