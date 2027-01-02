<script setup lang="ts">
/** A word to us, and our answers. For a sofa: everything but the words themselves is a choice. */
import { computed, nextTick, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { errorWords } from '../account/words';
import { useAccountPage } from '../account/useAccountPage';
import { vFitScreen } from '../composables/fitScreen';
import {
  CATEGORIES,
  KINDS,
  LIMITS,
  inbox,
  type Category,
  type Kind,
  type MyMessage,
  type Sent,
} from '../feedback/box';
import { deviceFacts, lastGame } from '../feedback/lately';
import { f, type FeedbackWord } from '../feedback/words';
import { useAppInfo } from '../game/registry';
import OptionRow from './OptionRow.vue';

const { account, state, transport, box, lang, remote } = useAccountPage(false);
const { games } = useAppInfo();
const say = (key: FeedbackWord): string => f(key, lang.value);

const tab = ref<'write' | 'mine'>('write');
/** A child rates in the menu; words are for grown-ups. */
const child = account.childPlays();

const kind = ref<Kind>('problem');
const category = ref<Category>('general');
const game = ref(lastGame() ?? '');
const words = ref('');
const withFacts = ref(false);
const wantsAnswer = ref(false);
const facts = computed(() =>
  Object.entries(deviceFacts())
    .map(([k, v]) => `${k} ${String(v)}`)
    .join(', '),
);
const busy = ref(false);
const sent = ref<Sent | null>(null);
const missing = ref(false);
const yesNo = computed(() => [
  { value: true, label: say('yes') },
  { value: false, label: say('no') },
]);

async function send(): Promise<void> {
  if (busy.value) return;
  missing.value = !words.value.trim();
  if (missing.value) return;
  busy.value = true;
  sent.value = await box.send({
    kind: kind.value,
    category: category.value,
    game: game.value,
    words: words.value,
    answer: wantsAnswer.value && state.signedIn,
    ...(withFacts.value ? { details: deviceFacts() } : {}),
  });
  busy.value = false;
  if (sent.value !== 'refused') words.value = '';
  void nextTick(() => remote.focusPrimary());
}

// ---- Signed in: what was asked, and answered.
const box2 = inbox(transport);
const items = ref<readonly MyMessage[] | null>(null);
const unread = ref(0);
const open = ref<MyMessage | null>(null);
const reply = ref('');
const trouble = ref('');
const failed = (e: string): void => void (trouble.value = errorWords(e, lang.value));
async function load(): Promise<void> {
  if (!state.signedIn) return;
  const all = await box2.all();
  if (typeof all === 'string') return failed(all);
  items.value = all.items;
  unread.value = all.unread;
}
watch(() => state.signedIn, load, { immediate: true });
async function show(id: string): Promise<void> {
  const one = await box2.one(id);
  if (typeof one === 'string') return failed(one);
  open.value = one;
  reply.value = '';
  trouble.value = '';
  void load();
}
async function change(work: Promise<MyMessage | string>): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  const now = await work;
  busy.value = false;
  if (typeof now === 'string') return failed(now);
  open.value = now;
  reply.value = '';
  void load();
}
const day = (at: string): string =>
  new Date(at).toLocaleDateString(lang.value === 'ta' ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
  });
const kindName = (k: string): string => (k in KIND_WORDS ? say(k as FeedbackWord) : k);
const KIND_WORDS = { problem: 1, idea: 1, game_idea: 1, help: 1, rating: 1 };
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page"
    :lang="lang"
    data-testid="feedback-page"
  >
    <header data-row>
      <h1>{{ say('title') }}</h1>
      <div class="tabs">
        <button
          v-for="id in ['write', 'mine'] as const"
          :key="id"
          type="button"
          class="tab"
          :aria-pressed="tab === id"
          :data-testid="`feedback-tab-${id}`"
          @click="tab = id"
        >
          {{ say(id) }}<b v-if="id === 'mine' && unread"> ({{ unread }})</b>
        </button>
      </div>
      <RouterLink class="done" to="/" data-primary data-testid="feedback-done">
        {{ say('back') }}
      </RouterLink>
    </header>

    <div v-if="tab === 'write'" class="list">
      <p v-if="child" class="lead" data-testid="feedback-child">{{ say('childOnly') }}</p>
      <template v-else-if="sent && sent !== 'refused'">
        <p class="lead" role="status" data-testid="feedback-sent">{{ say(sent) }}</p>
        <div class="actions" data-row>
          <button type="button" class="button" data-testid="feedback-another" @click="sent = null">
            {{ say('another') }}
          </button>
        </div>
      </template>
      <template v-else>
        <OptionRow
          v-model="kind"
          :label="say('what')"
          testid="feedback-kind"
          :options="KINDS.map((k) => ({ value: k, label: say(k), testid: `kind-${k}` }))"
        />
        <OptionRow
          v-if="kind !== 'game_idea'"
          v-model="category"
          :label="say('about')"
          testid="feedback-category"
          :options="CATEGORIES.map((c) => ({ value: c, label: say(c), testid: `about-${c}` }))"
        />
        <OptionRow
          v-if="kind !== 'game_idea'"
          v-model="game"
          :label="say('game')"
          testid="feedback-game"
          :options="[
            { value: '', label: say('noGame') },
            ...games.map((g) => ({ value: g.id, label: g.title })),
          ]"
        />
        <div class="line">
          <label class="name" for="feedback-words">{{ say('yourWords') }}</label>
          <div class="value" data-row>
            <input
              id="feedback-words"
              v-model="words"
              type="text"
              class="long"
              autocomplete="off"
              :maxlength="LIMITS.words"
              :aria-invalid="missing"
              data-testid="feedback-words"
            />
          </div>
          <p class="note">{{ say('wordsNote') }}</p>
        </div>
        <OptionRow
          v-model="withFacts"
          :label="say('facts')"
          testid="feedback-facts"
          :note="`${say('factsNote')} ${facts}`"
          :options="yesNo"
        />
        <OptionRow
          v-if="state.signedIn"
          v-model="wantsAnswer"
          :label="say('answer')"
          testid="feedback-answer"
          :note="say('answerNote')"
          :options="yesNo"
        />
        <p v-else class="note">{{ say('answerNeeds') }}</p>
        <div class="actions" data-row>
          <button
            type="button"
            class="button main"
            :aria-disabled="busy"
            data-testid="feedback-send"
            @click="send"
          >
            {{ say(busy ? 'sending' : 'send') }}
          </button>
          <p v-if="missing || sent === 'refused'" class="trouble" role="alert">
            {{ say(missing ? 'empty' : 'refused') }}
          </p>
        </div>
      </template>
    </div>

    <div v-else-if="!state.signedIn" class="list">
      <p class="lead">{{ say('signInFirst') }}</p>
      <div class="actions" data-row>
        <RouterLink class="button main" to="/account/sign-in">{{ say('signIn') }}</RouterLink>
      </div>
    </div>
    <div v-else-if="open" class="list" data-testid="feedback-thread">
      <p class="lead">
        <strong>{{ kindName(open.kind) }}</strong> · {{ say(`st_${open.state}`) }} ·
        {{ day(open.at) }}
      </p>
      <p class="lead mineword">{{ open.words }}</p>
      <p v-for="(a, i) in open.answers ?? []" :key="i" class="lead" :class="a.by">
        <small>{{ say(a.by === 'team' ? 'we' : 'you') }} · {{ day(a.at) }}</small>
        {{ a.words }}
      </p>
      <div class="line">
        <label class="name" for="feedback-reply">{{ say('reply') }}</label>
        <div class="value" data-row>
          <input
            id="feedback-reply"
            v-model="reply"
            type="text"
            class="long"
            autocomplete="off"
            :maxlength="LIMITS.words"
            data-testid="feedback-reply"
          />
          <button
            type="button"
            :aria-disabled="busy || !reply.trim()"
            data-testid="feedback-reply-send"
            @click="reply.trim() && change(box2.reply(open.id, reply))"
          >
            {{ say('send') }}
          </button>
        </div>
      </div>
      <div class="actions" data-row>
        <button type="button" class="button" data-testid="feedback-list" @click="open = null">
          {{ say('mine') }}
        </button>
        <button
          v-if="open.state !== 'closed'"
          type="button"
          class="button"
          :aria-disabled="busy"
          data-testid="feedback-close"
          @click="change(box2.close(open.id))"
        >
          {{ say('close') }}
        </button>
      </div>
      <p v-if="trouble" class="trouble" role="alert">{{ trouble }}</p>
    </div>
    <div v-else class="list" data-testid="feedback-mine">
      <p v-if="trouble" class="trouble" role="alert">{{ trouble }}</p>
      <p v-else-if="items && !items.length" class="lead">{{ say('none') }}</p>
      <button
        v-for="m in items ?? []"
        :key="m.id"
        type="button"
        class="message"
        data-row
        :data-testid="`message-${m.id}`"
        @click="show(m.id)"
      >
        <span>{{ m.words || kindName(m.kind) }}</span>
        <small
          ><b v-if="m.unread">{{ say('new') }}</b> {{ say(`st_${m.state}`) }} ·
          {{ day(m.at) }}</small
        >
      </button>
    </div>
  </main>
</template>

<style scoped src="./settings.css"></style>
<style scoped src="./account/account.css"></style>
<style scoped>
/* One message stands under its heading, not in the middle of a television. */
.list {
  align-content: start;
}
@media (min-width: 60rem) {
  header {
    flex-wrap: nowrap;
  }
  header h1 {
    font-size: 1.75em;
  }
  header .done,
  header .tab {
    white-space: nowrap;
  }
}
.value input.long {
  flex: 1 1 20em;
  max-width: 38em;
}
.team {
  padding: 0.7em 1em;
  background: rgb(91 124 250 / 0.28);
  border-radius: 0.8em;
}
.lead small {
  display: block;
  opacity: 0.85;
}
.mineword {
  overflow-wrap: anywhere;
}
.message {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 1.2rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.7em 1.1em;
  font: inherit;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  background: rgb(8 6 32 / 0.55);
  border: 0;
  border-radius: 0.9em;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.message:focus-visible {
  outline-color: #fff;
}
.message span {
  display: -webkit-box;
  flex: 1 1 18em;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.message b {
  color: #ffd23f;
}
</style>
