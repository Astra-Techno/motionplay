<script setup lang="ts">
/** Four answers, and WhatsApp opens with the message written. */
import { computed, reactive, ref } from 'vue';
import { site } from '../../site.config';
import { placeIds } from '../games';
import { message, testMode, whatsappLink } from '../lib/whatsapp';
import { day, useSite, type Booking } from '../site';

const { t, lang } = useSite();
const box = ref<HTMLDialogElement | null>(null);
const form = reactive({ what: '', date: '', where: '', people: '', plan: '' });
const today = ref('');

function open(known: Booking = {}) {
  const now = new Date();
  today.value = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
  if (known.what) form.what = known.what;
  if (known.people) form.people = String(known.people);
  form.plan = known.plan ?? '';
  box.value?.showModal();
}
defineExpose({ open });

const text = computed(() => {
  const m = t.value.book.message;
  const say = (name: string, value: string) => value.trim() && `${name}: ${value.trim()}`;
  return message(
    m.hello(site.name),
    say(m.what, form.what),
    say(m.date, form.date && day(form.date, lang.value)),
    say(m.where, form.where),
    say(m.people, String(form.people)),
    form.plan && `${m.plan}:\n${form.plan}`,
    m.ask,
  );
});
</script>

<template>
  <dialog ref="box" class="on-light" aria-labelledby="book-title" @click.self="box?.close()">
    <form class="sheet" method="dialog" @submit.prevent>
      <div class="top">
        <h2 id="book-title">{{ t.book.title }}</h2>
        <button class="shut" type="button" :aria-label="t.book.close" @click="box?.close()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
      </div>
      <p>{{ t.book.lead }}</p>
      <div class="grid">
        <label>
          {{ t.book.what }}
          <select v-model="form.what">
            <option value=""></option>
            <option v-for="p in placeIds" :key="p">{{ t.place[p].book }}</option>
          </select>
        </label>
        <label>{{ t.book.date }}<input v-model="form.date" type="date" :min="today" /></label>
        <label
          >{{ t.book.where
          }}<input v-model="form.where" maxlength="60" autocomplete="address-level2"
        /></label>
        <label
          >{{ t.book.people
          }}<input v-model="form.people" type="number" inputmode="numeric" min="1" max="999"
        /></label>
      </div>
      <figure>
        <figcaption>{{ t.book.preview }}</figcaption>
        <blockquote data-testid="message">{{ text }}</blockquote>
      </figure>
      <p v-if="testMode" class="note" data-testid="test-mode">{{ t.book.test }}</p>
      <a class="button" :href="whatsappLink(text)" target="_blank" rel="noopener">{{
        t.book.open
      }}</a>
      <p v-if="site.email" class="small">
        {{ t.book.email }} <a :href="'mailto:' + site.email">{{ site.email }}</a>
      </p>
    </form>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(600px, 100%);
  max-width: none;
  max-height: 100dvh;
  padding: 0;
  border: 0;
  border-radius: 22px;
}
dialog::backdrop {
  background: rgb(5 7 15 / 74%);
}
.sheet {
  display: grid;
  gap: 16px;
  padding: clamp(20px, 4vw, 34px);
}
.top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.shut {
  flex: none;
  width: 44px;
  height: 44px;
  margin: -6px -8px 0 0;
  padding: 10px;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}
.shut svg {
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.4;
  stroke-linecap: round;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
figure {
  margin: 0;
  display: grid;
  gap: 6px;
  font-size: 15px;
}
figcaption {
  font-weight: 600;
}
blockquote {
  margin: 0;
  padding: 12px 16px;
  border-radius: 4px 16px 16px;
  background: #d5f5c6;
  white-space: pre-line;
  overflow-wrap: anywhere;
  max-height: 210px;
  overflow-y: auto;
}
@media (max-width: 560px) {
  dialog {
    margin: auto 0 0;
    border-radius: 22px 22px 0 0;
  }
  .grid {
    gap: 12px;
  }
}
</style>
