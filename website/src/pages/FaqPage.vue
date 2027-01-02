<script setup lang="ts">
/**
 * All questions by topic. Every answer is in the finished page and opens without script; each question has an address
 * of its own. The search field shows once the page runs: it only hides what does not hold the words.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { answerOf, faq, faqPage, topicIds } from '../content/faq';
import EndCall from '../parts/EndCall.vue';
import { useStructured } from '../seo/collect';
import { questions } from '../seo/schema';
import { useSite } from '../site';

const { to, words, lang, say } = useSite();
const t = words(faqPage);
const route = useRoute();

const list = computed(() =>
  faq.map(({ id, topic, words: w }) => {
    const { q, a, more, link } = w[lang.value];
    return {
      id,
      topic,
      q: say(q),
      a: say(a),
      more: more && say(more),
      link,
      all: say(answerOf(w[lang.value])),
    };
  }),
);
useStructured({
  '@type': 'FAQPage',
  mainEntity: questions(list.value.map(({ q, all }) => ({ q, a: all }))),
});

const ready = ref(false);
const wish = ref('');
const plain = (s: string) => s.normalize('NFC').toLocaleLowerCase();
const shown = computed(() => {
  const parts = plain(wish.value).split(/\s+/).filter(Boolean);
  return new Set(
    list.value
      .filter((e) => {
        const text = plain(`${e.q} ${e.all}`);
        return parts.every((p) => text.includes(p));
      })
      .map((e) => e.id),
  );
});
const topics = computed(() =>
  topicIds.map((id) => {
    const of = list.value.filter((e) => e.topic === id);
    return { id, name: t.value.topics[id], of, some: of.some((e) => shown.value.has(e.id)) };
  }),
);
const count = computed(() => {
  const n = shown.value.size;
  return t.value.found[n > 1 ? 2 : n]!.replace('{n}', String(n));
});

/** A link that leads to one question opens its answer. */
async function open() {
  await nextTick();
  const e = route.hash && document.getElementById(route.hash.slice(1));
  if (e instanceof HTMLDetailsElement) e.open = true;
}
onMounted(() => {
  ready.value = true;
  void open();
});
watch(
  () => route.hash,
  () => {
    wish.value = '';
    void open();
  },
);
</script>

<template>
  <div>
    <section class="sec first head">
      <div class="wrap cols">
        <h1 class="c8">{{ say(t.title) }}</h1>
        <p class="end4 lead">{{ t.lead }}</p>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c4 side">
          <div class="find" :class="{ off: !ready }" role="search">
            <label for="faq-find">{{ t.find }}</label>
            <input
              id="faq-find"
              v-model="wish"
              type="search"
              autocomplete="off"
              :placeholder="t.hint"
            />
            <p class="small" role="status">{{ wish.trim() ? count : '' }}</p>
          </div>
          <nav :aria-label="t.jump">
            <h2>{{ t.jump }}</h2>
            <ol>
              <li v-for="g in topics" v-show="g.some" :key="g.id">
                <RouterLink :to="{ path: route.path, hash: '#' + g.id }">{{ g.name }}</RouterLink>
              </li>
            </ol>
          </nav>
        </div>

        <div class="end7 all">
          <section v-for="g in topics" v-show="g.some" :id="g.id" :key="g.id">
            <h2>{{ g.name }}</h2>
            <details
              v-for="e in g.of"
              v-show="shown.has(e.id)"
              :id="e.id"
              :key="e.id"
              :open="e.id === faq[0]!.id"
              data-testid="question"
            >
              <summary>
                <h3>{{ e.q }}</h3>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
              </summary>
              <div class="answer">
                <p class="first">{{ e.a }}</p>
                <p v-if="e.more">{{ e.more }}</p>
                <RouterLink v-if="e.link" class="link" :to="to(e.link.to)">{{
                  e.link.text
                }}</RouterLink>
              </div>
            </details>
          </section>
        </div>
      </div>
    </section>

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
.head {
  padding-bottom: clamp(40px, 4.4vw, 76px);
}
.head .lead {
  align-self: end;
}
.side {
  display: grid;
  gap: 34px;
  align-content: start;
}
.find {
  display: grid;
  gap: 8px;
}
/* Its place is kept, so that nothing moves when it comes. */
.off {
  visibility: hidden;
}
.find label,
nav h2 {
  font: 600 17px/1.4 var(--body);
  letter-spacing: 0;
}
.find input {
  width: 100%;
  min-height: 52px;
  padding: 12px 14px;
  border: 1px solid #7f8a9d;
  border-radius: var(--round);
  background: #fff;
  color: inherit;
  font: 400 16px/1.3 var(--body);
}
.find .small {
  min-height: 1.5em;
}
nav ol {
  margin-top: 10px;
}
nav a {
  display: block;
  padding-block: 9px;
  border-top: 1px solid var(--line);
  font-size: 16px;
  text-decoration: none;
}
nav a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 5px;
}
.all h2 {
  margin-bottom: 20px;
  font-size: clamp(27px, 2.5vw, 40px);
}
:lang(ta) .all h2 {
  font-size: clamp(23px, 1.9vw, 30px);
}
.all section + section {
  margin-top: clamp(48px, 4.8vw, 80px);
}
section[id],
details {
  scroll-margin-top: calc(var(--bar) + 16px);
}
details {
  border-top: 1px solid var(--line);
}
details:last-child {
  border-bottom: 1px solid var(--line);
}
summary {
  display: flex;
  gap: 24px;
  align-items: start;
  justify-content: space-between;
  padding-block: 19px;
  list-style: none;
  cursor: pointer;
}
summary::-webkit-details-marker {
  display: none;
}
h3 {
  font-size: clamp(18px, 1.4vw, 21px);
  line-height: 1.35;
}
:lang(ta) h3 {
  font-size: clamp(18px, 1.25vw, 20px);
  line-height: 1.45;
}
svg {
  flex: none;
  width: 22px;
  margin-top: 3px;
  fill: none;
  stroke: var(--blue);
  stroke-width: 2.2;
  transition: transform 0.2s;
}
[open] svg {
  transform: rotate(45deg);
}
.answer {
  display: grid;
  gap: 10px;
  justify-items: start;
  padding: 0 46px 26px 0;
  color: var(--mute);
}
.answer .first,
.answer .link {
  color: var(--text);
}
@media (min-width: 900px) {
  .side {
    position: sticky;
    top: calc(var(--bar) + 28px);
    align-self: start;
  }
}
/* On a phone the topics lie close together, two beside each other. */
@media (max-width: 899px) {
  nav ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 150px), 1fr));
    gap: 0 20px;
  }
  /* Tamil names are longer than half a small phone. */
  :lang(ta) nav ol {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
  }
  .answer {
    padding-right: 0;
  }
}
</style>
