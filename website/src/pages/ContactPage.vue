<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { contact } from '../content/contact';
import { kinds, type Kind } from '../lib/enquiry';
import { whatsappLink } from '../lib/whatsapp';
import EnquiryForm from '../parts/EnquiryForm.vue';
import { inWords, settings } from '../settings';
import { useSite } from '../site';

const { words, lang } = useSite();
const t = words(contact);
const route = useRoute();
// What the visitor pressed comes in the address; the finished page does not know it.
const kind = ref<Kind>('demo');
const solution = ref('');
function read() {
  const k = route.query.kind;
  kind.value = kinds.find((x) => x === k) ?? 'demo';
  solution.value = typeof route.query.solution === 'string' ? route.query.solution : '';
}
onMounted(() => {
  read();
  watch(() => route.query, read);
});
</script>

<template>
  <section class="sec first">
    <div class="wrap cols">
      <div class="c5 stack big">
        <h1>{{ t.title }}</h1>
        <p class="lead">{{ t.lead }}</p>
        <ol class="next">
          <li v-for="s in t.next" :key="s">{{ s }}</li>
        </ol>
        <p v-if="settings.contact.email || settings.contact.phone" class="stack direct">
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
          <a
            v-if="settings.contact.whatsapp"
            class="link"
            :href="whatsappLink(t.hello)"
            rel="noopener"
            >WhatsApp</a
          >
        </p>
        <p class="small">{{ inWords(settings.company.place, lang) }}</p>
      </div>
      <div class="end7 paper on-white">
        <EnquiryForm :kind="kind" :solution="solution || undefined" />
      </div>
    </div>
  </section>
</template>

<style scoped>
h1 {
  font-size: clamp(38px, 4.8vw, 76px);
}
:lang(ta) h1 {
  font-size: clamp(30px, 3.4vw, 52px);
}
.paper {
  padding: clamp(24px, 4vw, 64px);
}
.next {
  display: grid;
  counter-reset: step;
  width: 100%;
}
.next li {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr);
  padding-block: 15px;
  border-top: 1px solid var(--line);
  counter-increment: step;
}
.next li::before {
  color: var(--sky);
  font: 600 18px/1.5 var(--head);
  content: counter(step);
}
.direct {
  gap: 8px;
}
@media (max-width: 620px) {
  .paper {
    margin-inline: calc(-1 * var(--gap));
    padding: 36px var(--gap);
  }
}
</style>
