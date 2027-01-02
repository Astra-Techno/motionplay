<script setup lang="ts">
/** All guides, by what the reader wants to do. */
import { RouterLink } from 'vue-router';
import { guideWords } from '../content/guides/list';
import { guide, guideIds, guidePath, guideTopics } from '../guides';
import EndCall from '../parts/EndCall.vue';
import PicView from '../parts/PicView.vue';
import { faqPath } from '../nav';
import { useStructured } from '../seo/collect';
import { itemList } from '../seo/schema';
import { useSite } from '../site';

const { ui, to, words, say } = useSite();
const w = words(guideWords);
const topics = guideTopics.map((t) => ({ t, ids: guideIds.filter((id) => guide(id).topic === t) }));
useStructured(
  itemList(
    to('/guides/'),
    say(w.value.title),
    guideIds.map((id) => ({ path: to(guidePath(id)), name: w.value.names[id].name })),
  ),
);
</script>

<template>
  <div>
    <section class="sec first">
      <div class="wrap cols">
        <div class="c8 stack">
          <h1>{{ say(w.title) }}</h1>
          <p class="lead">{{ say(w.lead) }}</p>
        </div>
        <p class="end4 faq">
          <RouterLink class="go" :to="to(faqPath)">{{ ui.foot.questions }}</RouterLink>
        </p>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <section v-for="{ t, ids } in topics" :key="t" class="cols topic">
          <h2 class="c4">{{ w.topics[t] }}</h2>
          <ul class="end7">
            <li v-for="id in ids" :key="id">
              <div>
                <h3>
                  <RouterLink :to="to(guidePath(id))">{{ say(w.names[id].name) }}</RouterLink>
                </h3>
                <p class="quiet">{{ say(w.names[id].line) }}</p>
              </div>
              <PicView :name="guide(id).image" alt="" shape="16 / 10" sizes="220px" />
            </li>
          </ul>
        </section>
      </div>
    </section>
    <EndCall :title="w.end.title" :lead="say(w.end.lead)" />
  </div>
</template>

<style scoped>
.faq {
  align-self: end;
}
.topic {
  padding-block: clamp(28px, 3.4vw, 56px);
  border-top: 2px solid var(--text);
}
.topic:first-child {
  padding-top: clamp(20px, 2vw, 32px);
}
.topic:last-child {
  padding-bottom: 0;
}
h2 {
  font-size: clamp(26px, 2.5vw, 38px);
}
:lang(ta) h2 {
  font-size: clamp(22px, 1.9vw, 30px);
}
/* The whole field leads there. */
li {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(104px, 14vw, 220px);
  gap: clamp(16px, 2vw, 32px);
  align-items: center;
  padding-block: 18px;
  border-top: 1px solid var(--line);
}
li:first-child {
  padding-top: 0;
  border-top: 0;
}
h3 {
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}
h3 a {
  text-decoration: none;
}
h3 a::after {
  position: absolute;
  inset: 0;
  content: '';
}
li:hover a {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 5px;
}
li p {
  margin-top: 6px;
  font-size: 17px;
  line-height: 1.5;
}
</style>
