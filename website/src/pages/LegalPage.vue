<script lang="ts">
import type { RouteLocationNormalized } from 'vue-router';
import { legalTexts, type LegalId } from '../content/legal';

/** The document comes before its page is shown, so it never stands there empty. */
const load = async (to: RouteLocationNormalized) => {
  to.meta.document = await legalTexts[to.params.id as LegalId]();
};
export default { beforeRouteEnter: load };
</script>

<script setup lang="ts">
/** Privacy, camera, terms, safety: a page that is read, printed and filed. */
import { computed, ref } from 'vue';
import { onBeforeRouteUpdate, RouterLink, useRoute } from 'vue-router';
import { askAgain, counting } from '../analytics/base';
import { told } from '../content/company';
import {
  legalDate,
  legalIds,
  legalWords,
  type Block,
  type Counted,
  type LegalText,
} from '../content/legal';
import type { Local } from '../i18n';
import { copyText } from '../lib/save';
import SafeFloor from '../parts/SafeFloor.vue';
import PictureWay from '../parts/PictureWay.vue';
import { settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
// The page is made anew for each address, so the id and the text stay what they are.
const route = useRoute();
// From one document to the next the router only calls this one. A function of its own for each page,
// because the page that goes takes its own away after the next one has come.
onBeforeRouteUpdate((next) => load(next));
const id = route.params.id as LegalId;
const t = words(route.meta.document as Local<LegalText>);
const w = words(legalWords);
const date = words(legalDate);
const say = (text: string) => told(text, lang.value);
const names = {
  privacy: 'privacy',
  'camera-privacy': 'camera',
  terms: 'terms',
  safety: 'safety',
} as const;
const others = legalIds.filter((x) => x !== id);

/** What holds today: with or without visitor statistics. */
const holds = (x: string | { readonly counted?: boolean }) =>
  typeof x === 'string' || x.counted === undefined || x.counted === counting.value;
const short = computed(() =>
  t.value.short.filter(holds).map((s: string | Counted) => (typeof s === 'string' ? s : s.say)),
);
const parts = computed(() => t.value.parts.filter(holds));
const isText = (b: Block): b is string => typeof b === 'string';
const copied = ref<Record<string, boolean>>({});
async function copy(title: string, text: readonly string[]) {
  copied.value = { [title]: await copyText(text.map(say).join('\n\n')) };
}
const print = () => window.print();
</script>

<template>
  <div class="document">
    <section class="sec first head">
      <div class="wrap cols">
        <div class="c8 stack">
          <h1>{{ t.title }}</h1>
          <p class="lead">{{ say(t.lead) }}</p>
        </div>
        <div class="end4 stack side">
          <!-- Goes away with `legalReviewed` in site.config.ts, when a lawyer has read all four. -->
          <p v-if="!settings.legalReviewed" class="note" data-testid="draft">{{ w.draft }}</p>
          <p class="small">{{ w.date }} {{ date }}</p>
          <button class="link no-print" type="button" @click="print">{{ w.print }}</button>
        </div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <nav class="c4 no-print" :aria-label="w.contents">
          <details open>
            <summary>{{ w.contents }}</summary>
            <ol>
              <li v-for="p in parts" :key="p.id">
                <RouterLink :to="{ path: route.path, hash: '#' + p.id }">{{ p.title }}</RouterLink>
              </li>
            </ol>
          </details>
        </nav>

        <div class="end7 text">
          <div class="short">
            <h2>{{ w.short }}</h2>
            <ul>
              <li v-for="s in short" :key="s">{{ say(s) }}</li>
            </ul>
          </div>

          <section v-for="p in parts" :id="p.id" :key="p.id">
            <h2>{{ p.title }}</h2>
            <template v-for="(b, i) in p.text" :key="i">
              <p v-if="isText(b)">{{ say(b) }}</p>
              <h3 v-else-if="'head' in b">{{ b.head }}</h3>
              <ul v-else-if="'list' in b" class="list">
                <li v-for="l in b.list" :key="l">{{ say(l) }}</li>
              </ul>
              <ol v-else-if="'steps' in b" class="list steps">
                <li v-for="l in b.steps" :key="l">{{ say(l) }}</li>
              </ol>
              <ul v-else-if="'check' in b" class="check">
                <li v-for="l in b.check" :key="l">{{ say(l) }}</li>
              </ul>
              <dl v-else-if="'rows' in b">
                <div v-for="[name, text] in b.rows" :key="name">
                  <dt>{{ name }}</dt>
                  <dd>{{ say(text) }}</dd>
                </div>
              </dl>
              <div v-else-if="'ready' in b" class="ready">
                <h3>{{ b.ready.title }}</h3>
                <p v-for="l in b.ready.text" :key="l">{{ say(l) }}</p>
                <button
                  class="link no-print"
                  type="button"
                  @click="copy(b.ready.title, b.ready.text)"
                >
                  {{ w.copy }}
                </button>
                <span class="small" role="status">{{
                  b.ready.title in copied ? (copied[b.ready.title] ? w.copied : w.notCopied) : ''
                }}</span>
              </div>
              <template v-else-if="'counted' in b">
                <p v-if="holds(b)">{{ say(b.say) }}</p>
              </template>
              <p v-else-if="'choice' in b" class="no-print">
                <button class="link" type="button" @click="askAgain">{{ b.choice }}</button>
              </p>
              <p v-else-if="'go' in b">
                <RouterLink v-if="!b.account || settings.accounts.on" class="link" :to="to(b.go)">{{
                  b.text
                }}</RouterLink>
              </p>
              <p v-else-if="'reach' in b" class="reach">
                <a
                  v-if="settings.contact.email"
                  class="link"
                  :href="`mailto:${settings.contact.email}`"
                  >{{ settings.contact.email }}</a
                >
                <a
                  v-if="settings.contact.phone"
                  class="link"
                  :href="`tel:${settings.contact.phone.replace(/[^+\d]/g, '')}`"
                  >{{ settings.contact.phone }}</a
                >
                <RouterLink class="link" :to="to('/contact/?kind=contact')">{{
                  w.write
                }}</RouterLink>
              </p>
              <PictureWay v-else-if="b.drawing === 'picture'" :alt="b.alt" :legend="b.legend" />
              <SafeFloor v-else :alt="b.alt" :legend="b.legend" />
            </template>
          </section>
        </div>
      </div>
    </section>

    <section class="sec no-print">
      <div class="wrap cols">
        <h2 class="c5">{{ w.others }}</h2>
        <ul class="end6 rules others">
          <li v-for="o in others" :key="o">
            <RouterLink :to="to(`/${o}/`)">{{ ui.foot[names[o]] }}</RouterLink>
          </li>
          <li>
            <RouterLink :to="to('/contact/')">{{ ui.foot.contact }}</RouterLink>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.head {
  padding-bottom: clamp(48px, 5vw, 84px);
}
.head h1 {
  font-size: clamp(40px, 5.2vw, 84px);
}
:lang(ta) .head h1 {
  font-size: clamp(27px, 3.9vw, 62px);
}
.side {
  align-self: end;
  gap: 14px;
}

nav details {
  position: sticky;
  top: calc(var(--bar) + 32px);
  max-height: calc(100vh - var(--bar) - 64px);
  overflow-y: auto;
}
summary {
  padding-bottom: 14px;
  font: 600 19px/1.3 var(--head);
  cursor: pointer;
}
nav a {
  display: block;
  padding-block: 9px;
  border-top: 1px solid var(--line);
  color: var(--mute);
  font-size: 16px;
  line-height: 1.4;
  text-decoration: none;
}
nav a:hover {
  color: var(--text);
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 5px;
}

.text {
  max-width: 760px;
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
.text > section {
  margin-top: clamp(52px, 5vw, 80px);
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
.text > section > figure {
  margin-bottom: 36px;
}
.short {
  padding-bottom: clamp(36px, 4vw, 56px);
  border-bottom: 2px solid var(--text);
}
.short li {
  padding-block: 12px;
  border-top: 1px solid var(--line);
  font-weight: 500;
  line-height: 1.5;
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
  counter-increment: step;
}
.steps li::before {
  top: 6px;
  border: 0;
  color: var(--blue);
  font-family: var(--head);
  font-weight: 600;
  content: counter(step);
}
.check li {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  gap: 16px;
  max-width: none;
  padding-block: 13px;
  border-top: 1px solid var(--line);
  line-height: 1.5;
}
.check li:last-child {
  border-bottom: 1px solid var(--line);
}
.check li::before {
  width: 20px;
  height: 20px;
  margin-top: 3px;
  border: 2px solid #5b687b;
  content: '';
}
dl div {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 9fr);
  gap: 4px 28px;
  padding-block: 15px;
  border-top: 1px solid var(--line);
  line-height: 1.55;
}
dl div:last-child {
  border-bottom: 1px solid var(--line);
}
dt {
  font: 600 17px/1.5 var(--head);
}
dd {
  color: #374151;
  font-size: 17px;
}
.ready {
  display: grid;
  gap: 12px;
  justify-items: start;
  margin-block: 28px !important;
  padding: clamp(22px, 3vw, 36px);
  background: var(--paper);
  border-left: 4px solid var(--blue);
}
.ready h3 {
  margin: 0;
}
.reach {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 28px;
}
.others li {
  padding: 0;
}
.others a {
  display: block;
  padding-block: 20px;
  font: 600 clamp(20px, 1.7vw, 27px) / 1.3 var(--head);
  text-decoration: none;
}
.others a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 7px;
}
@media (min-width: 900px) {
  /* Beside the text there is nothing to fold away. */
  summary {
    list-style: none;
    pointer-events: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
}
@media (max-width: 620px) {
  .text {
    font-size: 17px;
  }
  dl div {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media print {
  :global(.skip) {
    display: none;
  }
  .document {
    color: #000;
    font-size: 10.5pt;
    line-height: 1.45;
    --mute: #333;
  }
  .sec,
  .head {
    padding: 0 0 6mm;
  }
  .wrap {
    width: 100%;
  }
  .cols {
    display: block;
  }
  .head h1 {
    font-size: 26pt;
  }
  .side {
    margin-top: 4mm;
  }
  .note {
    padding: 2mm 3mm;
    border: 1px solid #000;
    background: none;
    color: #000;
  }
  .text {
    max-width: none;
    font-size: 10.5pt;
    line-height: 1.45;
  }
  .text h2 {
    margin-bottom: 2mm;
    font-size: 15pt;
  }
  .text h3 {
    margin-top: 4mm;
    font-size: 12pt;
  }
  :is(h2, h3) {
    break-after: avoid;
  }
  :is(li, dl div, .ready, figure) {
    break-inside: avoid;
  }
  .text > section {
    margin-top: 7mm;
  }
  .check li {
    padding-block: 2mm;
  }
  dd {
    color: #000;
    font-size: 10.5pt;
  }
}
</style>
