<script setup lang="ts">
/**
 * Who is playing? The players of this device, for a remote, a finger and a hand: a press on a player
 * starts their turn. A new one needs a picture and nothing else: a funny name is there already.
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import AvatarPicture from '../account/AvatarPicture.vue';
import { AVATARS, type Avatar } from '../account/players';
import { avatarNames, inLang } from '../account/words';
import { vFitScreen } from '../composables/fitScreen';
import { useRemoteRows } from '../composables/useRemoteRows';
import { language } from '../i18n';
import OptionRow from '../pages/OptionRow.vue';
import type { PlayStyle } from '../player/style';
import { forgetGoals } from '../progress/store';
import { cleanName, nameLength } from '../players/names';
import StyleRows from './StyleRows.vue';
import TickRow from './TickRow.vue';
import {
  AGES,
  GUEST_ID,
  MOST_PLAYERS,
  freeAvatar,
  sameStyle,
  startStyle,
  suggestsCalm,
  type Age,
  type Profile,
  type SoundWish,
} from './core';
import { choosePlayer, currentPlayer, profiles } from './store';
import { ageName, easierName, funnyName, isFunny, levelName, w } from './words';

const router = useRouter();
const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
onMounted(() => remote.focusPrimary());

const upright = window.matchMedia('(orientation: portrait)').matches;
function rowsOf<T>(list: readonly T[], n: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
}

// ---- The list.
type Card = Profile | 'guest' | 'add';
const list = computed(() => profiles.list);
const full = computed(() => list.value.length >= MOST_PLAYERS);
const editing = ref(false);
const perRow = upright ? 3 : 5;
const cards = computed(() =>
  rowsOf<Card>(
    [
      ...list.value,
      ...(editing.value ? [] : (['guest'] as const)),
      ...(full.value || editing.value ? [] : (['add'] as const)),
    ],
    perRow,
  ),
);
const idOf = (c: Card): string => (c === 'guest' ? GUEST_ID : c === 'add' ? '' : c.id);
const isHere = (c: Card): boolean => idOf(c) === currentPlayer.id;
function pick(c: Card): void {
  if (c === 'add') open(null);
  else if (editing.value && c !== 'guest') open(c);
  else if (choosePlayer(idOf(c))) void router.push('/');
}

// ---- One player.
interface Form {
  /** null: a new one. */
  id: string | null;
  name: string;
  avatar: Avatar;
  age: Age | null;
  style: PlayStyle;
  sound: SoundWish;
}
const form = reactive<{ now: Form | null }>({ now: null });
const page = ref<'who' | 'how'>('who');
const typing = ref(false);
const sure = ref(false);
const others = computed(() => list.value.filter((p) => p.id !== form.now?.id).map((p) => p.name));
function open(p: Profile | null): void {
  sure.value = typing.value = false;
  page.value = 'who';
  const avatar = p?.avatar ?? freeAvatar(list.value, AVATARS);
  form.now = p
    ? { id: p.id, name: p.name, avatar, age: p.age, ...profiles.wishes(p.id) }
    : {
        id: null,
        name: funnyName(
          avatar,
          list.value.map((x) => x.name),
        ),
        avatar,
        age: null,
        style: startStyle(null),
        sound: { on: true, voice: 1 },
      };
}
function wear(avatar: Avatar): void {
  const f = form.now;
  if (!f) return;
  // A name that nobody wrote goes with its picture.
  if (isFunny(f.name)) f.name = funnyName(avatar, others.value);
  f.avatar = avatar;
}
function another(): void {
  const f = form.now;
  if (!f) return;
  typing.value = false;
  f.name = funnyName(f.avatar, others.value, f.name);
}
const field = ref<HTMLInputElement | null>(null);
function write(): void {
  typing.value = true;
  void nextTick(() => field.value?.select());
}
const age = computed({
  get: () => form.now?.age ?? '',
  set(to) {
    const f = form.now;
    if (!f) return;
    // Wishes that somebody changed by hand stay; a mere start makes room for the new one.
    if (sameStyle(f.style, startStyle(f.age))) f.style = startStyle(to || null);
    f.age = to || null;
  },
});
const ages = computed(() => [
  ...AGES.map((a) => ({ value: a as Age | '', label: ageName(a), testid: `age-${a}` })),
  { value: '' as const, label: ageName(null), testid: 'age-none' },
]);
const CALM = ['noJump', 'noSquat', 'seated'] as const;
const start = computed(() => (form.now?.age ? levelName(form.now.style.level) : ''));
function restyle(patch: Partial<PlayStyle>): void {
  if (form.now) Object.assign(form.now.style, patch);
}
const sound = computed({
  get: () => form.now?.sound.on ?? true,
  set: (on) => form.now && (form.now.sound = { ...form.now.sound, on }),
});
const voice = computed({
  get: () => {
    const v = form.now?.sound.voice ?? 1;
    return v === 0 ? 0 : v < 0.8 ? 0.5 : 1;
  },
  set: (to) => form.now && (form.now.sound = { ...form.now.sound, voice: to }),
});

function save(): void {
  const f = form.now;
  if (!f) return;
  const { id, avatar } = f;
  const name = cleanName(f.name) || funnyName(avatar, others.value);
  const what = { name, avatar, age: f.age, style: { ...f.style }, sound: { ...f.sound } };
  if (id) {
    profiles.change(id, what);
    form.now = null;
    return;
  }
  const made = profiles.add(what);
  form.now = null;
  // Whoever adds a player wants to play as them.
  if (made && choosePlayer(made)) void router.push('/');
}
function back(): void {
  if (sure.value) sure.value = false;
  else if (typing.value) typing.value = false;
  else form.now = null;
}
function remove(): void {
  const id = form.now?.id;
  if (!id) return;
  if (!sure.value) {
    sure.value = true;
    return;
  }
  profiles.remove(id);
  forgetGoals(id);
  form.now = null;
  if (!list.value.length) editing.value = false;
}
// Other buttons are there now: the ring finds the main one.
watch(
  () => [form.now === null, sure.value],
  () => void nextTick(() => remote.focusPrimary()),
);
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page players-page menu-page"
    data-testid="who-plays"
    @keydown.escape="back"
  >
    <template v-if="!form.now">
      <header data-row>
        <h1>{{ w('title') }}</h1>
        <div class="tabs">
          <button
            v-if="list.length"
            type="button"
            class="quiet"
            :aria-pressed="editing"
            data-testid="players-edit"
            @click="editing = !editing"
          >
            {{ w(editing ? 'editDone' : 'edit') }}
          </button>
          <RouterLink to="/" class="done" data-row-here data-testid="players-home">
            {{ w('toGames') }}
          </RouterLink>
        </div>
      </header>
      <div class="list people" :class="{ many: cards.length > 1 }">
        <div v-for="(row, i) in cards" :key="i" class="cards" data-row>
          <button
            v-for="c in row"
            :key="idOf(c)"
            type="button"
            class="card"
            :class="{ here: !editing && isHere(c) }"
            :data-primary="(editing ? i === 0 && c === row[0] : isHere(c)) ? '' : undefined"
            :data-row-here="isHere(c) ? '' : undefined"
            :data-testid="
              c === 'guest' ? 'play-as-guest' : c === 'add' ? 'player-add' : `player-${c.name}`
            "
            @click="pick(c)"
          >
            <svg v-if="c === 'add'" class="plus" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="31" />
              <path d="M32 19V45M19 32H45" />
            </svg>
            <AvatarPicture v-else :avatar="c === 'guest' ? null : c.avatar" />
            <strong>{{ c === 'guest' ? w('guest') : c === 'add' ? w('add') : c.name }}</strong>
            <small v-if="!editing && isHere(c)">{{ w('playsNow') }}</small>
          </button>
        </div>
        <p v-if="full" class="lead">{{ w('full') }}</p>
      </div>
      <footer>
        <p>{{ w('note') }}</p>
      </footer>
    </template>

    <template v-else>
      <header data-row>
        <AvatarPicture class="face" :avatar="form.now.avatar" />
        <h1 class="named">{{ form.now.name }}</h1>
        <div v-if="form.now.id" class="tabs">
          <button
            type="button"
            class="tab"
            :aria-pressed="page === 'who'"
            data-testid="player-who"
            @click="page = 'who'"
          >
            {{ w('picture') }}
          </button>
          <button
            type="button"
            class="tab"
            :aria-pressed="page === 'how'"
            data-testid="player-how"
            @click="page = 'how'"
          >
            {{ w('howHard') }}
          </button>
        </div>
      </header>
      <form class="list" novalidate @submit.prevent="save">
        <template v-if="page === 'who'">
          <div class="line">
            <span class="name">{{ w('picture') }}</span>
            <div class="pictures">
              <div v-for="(row, i) in rowsOf(AVATARS, 6)" :key="i" class="picture-row" data-row>
                <button
                  v-for="a in row"
                  :key="a"
                  type="button"
                  class="picture"
                  :aria-label="inLang(avatarNames[a], language)"
                  :aria-pressed="form.now.avatar === a"
                  :data-row-here="form.now.avatar === a ? '' : undefined"
                  :data-testid="`avatar-${a}`"
                  @click="wear(a)"
                >
                  <AvatarPicture :avatar="a" />
                </button>
              </div>
            </div>
          </div>
          <div class="line">
            <label class="name" for="nickname">{{ w('nickname') }}</label>
            <div class="value" data-row>
              <input
                v-if="typing"
                id="nickname"
                ref="field"
                v-model="form.now.name"
                type="text"
                autocomplete="off"
                :maxlength="nameLength"
                enterkeyhint="done"
                data-testid="nickname"
              />
              <span v-else class="nick" data-testid="nickname-now">{{ form.now.name }}</span>
              <button type="button" data-testid="another-name" @click="another">
                {{ w('another') }}
              </button>
              <button v-if="!typing" type="button" data-testid="write-name" @click="write">
                {{ w('write') }}
              </button>
            </div>
            <p class="small">{{ w('nicknameNote') }}</p>
          </div>
          <OptionRow
            v-model="age"
            :label="w('age')"
            :note="start ? `${w('ageNote')} (${start})` : w('ageNote')"
            testid="age"
            :options="ages"
          />
          <template v-if="suggestsCalm(form.now.age)">
            <p class="small lone">{{ w('seniorsNote') }}</p>
            <TickRow
              :label="w('easier')"
              :options="CALM.map((value) => ({ value, label: easierName(value) }))"
              :on="CALM.filter((c) => form.now?.style[c])"
              testid="calm"
              @tick="(c) => restyle({ [c]: !form.now?.style[c] })"
            />
          </template>
        </template>
        <template v-else>
          <StyleRows :wishes="form.now.style" @change="restyle" />
          <OptionRow
            v-model="sound"
            :label="w('sound')"
            testid="player-sound"
            :options="[
              { value: true, label: w('on') },
              { value: false, label: w('off') },
            ]"
          />
          <OptionRow
            v-model="voice"
            :label="w('voice')"
            testid="player-voice"
            :options="[
              { value: 1, label: w('loud') },
              { value: 0.5, label: w('soft') },
              { value: 0, label: w('off') },
            ]"
          />
        </template>
        <p v-if="sure" class="sure" role="alert">{{ w('removeSure') }}</p>
        <div class="actions" data-row>
          <button
            v-if="!sure"
            type="submit"
            class="done"
            data-primary
            data-row-here
            data-testid="player-save"
          >
            {{ w('save') }}
          </button>
          <button
            type="button"
            class="quiet"
            :data-primary="sure ? '' : undefined"
            data-testid="player-back"
            @click="back"
          >
            {{ w('back') }}
          </button>
          <button
            v-if="form.now.id"
            type="button"
            class="quiet"
            :class="{ danger: sure }"
            data-testid="player-remove"
            @click="remove"
          >
            {{ w('remove') }}
          </button>
        </div>
      </form>
    </template>
  </main>
</template>

<style scoped src="../pages/settings.css"></style>
<style scoped>
.players-page {
  /* A quiet ground: a game's picture has words of its own. */
  background:
    radial-gradient(80% 75% at 85% 0, #2c2f78 0, transparent 70%),
    radial-gradient(80% 75% at 8% 100%, #57224f 0, transparent 70%), #110e30;
}
header {
  flex-wrap: wrap;
}
.named {
  flex: 1 1 min(14rem, 60vw);
  min-width: 0;
  overflow: hidden;
  line-height: 1.45; /* Tamil letters reach lower */
  text-overflow: ellipsis;
  white-space: nowrap;
}
.face {
  font-size: clamp(3rem, 6vw, 7rem);
}
.list {
  --line-columns: minmax(6.5rem, 0.24fr) 1fr;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(0.7rem, 2.8vh, 2.2rem);
  width: 100%;
}
.cards {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: clamp(0.5rem, 1.4vw, 1.8rem);
}
.card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.4em;
  justify-items: center;
  align-content: start;
  min-width: 0;
  padding: 0.9em 0.5em 0.8em;
  font: inherit;
  font-size: clamp(1rem, 1.75vw, 2.1rem);
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.07);
  border: 0;
  border-radius: 1.4rem;
  outline: calc(var(--ring, 3px) + 1px) solid transparent;
  outline-offset: 3px;
}
.card svg {
  width: clamp(3.4rem, min(11vw, var(--face, 24vh)), 14rem);
  height: auto;
}
.many {
  --face: 15vh;
}
.card.here {
  background: rgb(255 210 63 / 0.2);
}
.card strong {
  max-width: 100%;
  line-height: 1.25;
  text-align: center;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
.card small {
  font-size: max(0.75em, var(--least));
  line-height: 1.15;
  color: #ffd23f;
  text-align: center;
}
.plus {
  fill: none;
  stroke: #fff;
  stroke-width: 4;
  stroke-linecap: round;
}
.plus circle {
  stroke-width: 2;
  stroke-dasharray: 7 6;
  opacity: 0.7;
}
.pictures,
.picture-row {
  display: grid;
  gap: 0.5rem;
}
.picture-row {
  grid-template-columns: repeat(6, clamp(2.5rem, min(5.6vw, 10vh), 6rem));
}
.picture {
  padding: 0.2rem;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 50%;
  outline: calc(var(--ring, 3px) + 1px) solid transparent;
  outline-offset: 1px;
}
.picture svg {
  width: 100%;
  height: auto;
}
.picture[aria-pressed='true'] {
  background: #ffd23f;
}
.nick {
  min-width: 8em;
  color: #ffd23f;
}
.value > .nick {
  opacity: 1;
}
input {
  width: 12em;
  padding: 0.35em 0.8em 0.3em;
  font: inherit;
  color: #1c0b3d;
  background: #fff;
  border: 0;
  border-radius: 0.6em;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
input:focus-visible {
  outline-color: #ffd23f;
}
.small {
  grid-column: var(--note-column, 2);
  margin: 0;
  font-size: max(0.82em, var(--least));
  line-height: 1.3;
  opacity: 0.85;
}
footer,
.list :deep(.option-note) {
  font-size: max(0.82em, var(--least));
}
.lone {
  grid-column: 1;
}
.lone,
.lead,
.sure {
  margin: 0;
}
.sure {
  color: #ffd23f;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
}
.quiet,
.tabs .done,
.actions .done {
  padding: 0.5em 1.4em 0.45em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.12);
  border: 0;
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.tabs .done,
.actions .done {
  color: #1c0b3d;
  background: #ffd23f;
}
.quiet[aria-pressed='true'] {
  color: #1c0b3d;
  background: #ffd23f;
}
.danger {
  color: #2a0410;
  background: #ff9aa6;
}
.card:focus-visible,
.picture:focus-visible,
.quiet:focus-visible,
.actions .done:focus-visible {
  outline-color: #fff;
}
@media (orientation: portrait) {
  .list {
    --line-columns: minmax(0, 1fr);
    --note-column: 1;
  }
  .cards {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .card {
    font-size: clamp(0.95rem, 2.6vw, 1.9rem);
  }
}
</style>
