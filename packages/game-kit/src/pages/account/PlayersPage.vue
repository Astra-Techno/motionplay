<script setup lang="ts">
/** Who is playing? The family's players with their pictures; adding, changing and removing them. */
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import AvatarPicture from '../../account/AvatarPicture.vue';
import { newId } from '../../account/keys';
import {
  AGE_GROUPS,
  AVATARS,
  LONGEST_NAME,
  freeAvatar,
  playerName,
  type AgeGroup,
  type Avatar,
  type Player,
} from '../../account/players';
import { useAccountPage } from '../../account/useAccountPage';
import { achievementNames, ageNames, avatarNames, inLang } from '../../account/words';
import { vFitScreen } from '../../composables/fitScreen';
import OptionRow from '../OptionRow.vue';

const { account, state, remote, lang, t, working, trouble, run } = useAccountPage(true);

const inRow = window.matchMedia('(orientation: portrait)').matches ? 3 : 6;
function rowsOf<T>(list: readonly T[], n: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
}
type Card = Player | 'guest' | 'add';
const achieved = (id: string): number => state.achieved[id]?.length ?? 0;
/** What the one who plays now has achieved, in words. */
const mine = computed(() => {
  const p = state.players.find((x) => x.id === state.playerId);
  const names = Object.entries(achievementNames)
    .filter(([code]) => p && state.achieved[p.id]?.some((a) => a.endsWith(` ${code}`)))
    .map(([, name]) => inLang(name, lang.value));
  return p && names.length ? `${t('achieved', { name: p.name })} ${names.join(', ')}` : '';
});
const full = computed(() => state.mostPlayers > 0 && state.players.length >= state.mostPlayers);
const editing = ref(false);
const cards = computed(() =>
  rowsOf<Card>(
    [
      ...state.players,
      ...(editing.value ? [] : (['guest'] as const)),
      ...(full.value ? [] : (['add'] as const)),
    ],
    inRow,
  ),
);
const isHere = (c: Card): boolean =>
  c === 'guest' ? state.playerId === null : c !== 'add' && c.id === state.playerId;

/** Where the ring of a remote begins: somebody to play as, else the first player to add. */
function isMain(c: Card): boolean {
  if (state.playerId !== null && !editing.value) return false; // then it is "To the games"
  return state.players.length ? c === state.players[0] : c === 'add';
}

interface Form {
  /** Null: a new one. */
  id: string | null;
  /** Of a new one too: sent twice, it is still the same player. */
  sendAs: string;
  name: string;
  avatar: Avatar;
  age: AgeGroup | '';
}
const form = reactive<{ now: Form | null }>({ now: null });
const sure = ref(false);
function open(p: Player | null): void {
  sure.value = false;
  form.now = {
    id: p?.id ?? null,
    sendAs: p?.id ?? newId(),
    name: p?.name ?? '',
    avatar: p?.avatar ?? freeAvatar(state.players),
    age: p?.ageGroup ?? '',
  };
}
function wear(avatar: Avatar): void {
  if (form.now) form.now.avatar = avatar;
}
function back(): void {
  if (sure.value) sure.value = false;
  else form.now = null;
}
function pick(c: Card): void {
  if (c === 'add') open(null);
  else if (c === 'guest') account.choosePlayer(null);
  else if (editing.value) open(c);
  else account.choosePlayer(c.id);
}
const nameMissing = ref(false);
async function save(): Promise<void> {
  const f = form.now;
  if (!f) return;
  const name = playerName(f.name);
  nameMissing.value = name === '';
  if (!name) return;
  const fields = { name, avatar: f.avatar, ageGroup: f.age || null };
  const ok = await run(async () => {
    const r = await account.savePlayer(f.id, f.id ? fields : { id: f.sendAs, ...fields });
    // Somebody who adds the first player wants to play as them; the device's records are asked about first.
    if (r.id && !f.id && state.players.length === 1 && !state.question) account.choosePlayer(r.id);
    return r.error;
  });
  if (ok) form.now = null;
}
async function remove(): Promise<void> {
  const id = form.now?.id;
  if (!id) return;
  if (!sure.value) {
    sure.value = true;
    return;
  }
  if (await run(() => account.removePlayer(id))) form.now = null;
}
/** The records go to one player, who then plays. */
function give(id: string | null): void {
  account.answerQuestion(id);
  if (id) account.choosePlayer(id);
}
// Other buttons are there now: the ring finds the main one.
watch(
  () => [form.now === null, state.question, sure.value],
  () => void nextTick(() => remote.focusPrimary()),
);
const ages = computed(() => [
  { value: '' as AgeGroup | '', label: t('notTold') },
  ...AGE_GROUPS.map((a) => ({ value: a as AgeGroup | '', label: inLang(ageNames[a], lang.value) })),
]);
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page"
    :lang="lang"
    data-testid="players"
  >
    <header>
      <h1>
        {{
          form.now
            ? form.now.id
              ? t('changePlayer', { name: form.now.name })
              : t('addPlayer')
            : t('whoPlays')
        }}
      </h1>
      <div v-if="!form.now" class="tabs" data-row>
        <RouterLink to="/account" class="button" data-testid="to-account">
          {{ t('account') }}
        </RouterLink>
        <RouterLink
          to="/"
          class="done"
          data-row-here
          :data-primary="state.playerId && !state.question && !editing ? '' : undefined"
          data-testid="players-home"
        >
          {{ t('home') }}
        </RouterLink>
      </div>
    </header>

    <form v-if="form.now" class="list" novalidate @submit.prevent="save">
      <div class="line">
        <label class="name" for="player-name">{{ t('name') }}</label>
        <div class="value" data-row>
          <input
            id="player-name"
            v-model="form.now.name"
            type="text"
            autocomplete="off"
            :maxlength="LONGEST_NAME"
            enterkeyhint="done"
            :aria-invalid="nameMissing"
            data-primary
            data-testid="player-name"
          />
        </div>
      </div>
      <div class="line">
        <span class="name">{{ t('picture') }}</span>
        <div class="pictures">
          <div v-for="(row, i) in rowsOf(AVATARS, 6)" :key="i" class="picture-row" data-row>
            <button
              v-for="a in row"
              :key="a"
              type="button"
              class="picture"
              :aria-label="inLang(avatarNames[a], lang)"
              :aria-pressed="form.now.avatar === a"
              :data-testid="`avatar-${a}`"
              @click="wear(a)"
            >
              <AvatarPicture :avatar="a" />
            </button>
          </div>
        </div>
      </div>
      <OptionRow
        v-model="form.now.age"
        :label="t('age')"
        :note="t('ageNote')"
        testid="player-age"
        :options="ages"
      />
      <p v-if="trouble" class="trouble" role="alert">{{ trouble }}</p>
      <p v-if="sure" class="trouble" role="alert">
        {{ t('removeSure', { name: form.now.name }) }}
      </p>
      <div class="actions" data-row>
        <button
          v-if="!sure"
          type="submit"
          class="button main"
          :aria-disabled="working"
          data-testid="player-save"
        >
          {{ t('save') }}
        </button>
        <button
          type="button"
          class="button"
          :data-row-here="sure ? '' : undefined"
          data-testid="player-back"
          @click="back"
        >
          {{ t('back') }}
        </button>
        <button
          v-if="form.now.id"
          type="button"
          class="button"
          :class="{ danger: sure }"
          :aria-disabled="working"
          data-testid="player-remove"
          @click="remove"
        >
          {{ t('removePlayer') }}
        </button>
      </div>
    </form>

    <div v-else-if="state.question" class="list" data-testid="progress-question">
      <h2>{{ t('questionTitle') }}</h2>
      <p class="lead">{{ t('question') }}</p>
      <div
        v-for="(row, i) in rowsOf(state.players, inRow)"
        :key="i"
        class="cards"
        :style="{ '--n': inRow }"
        data-row
      >
        <button
          v-for="p in row"
          :key="p.id"
          type="button"
          class="card"
          :data-primary="p === state.players[0] ? '' : undefined"
          :data-testid="`give-${p.name}`"
          @click="give(p.id)"
        >
          <AvatarPicture :avatar="p.avatar" /><strong class="whole">{{ p.name }}</strong>
        </button>
      </div>
      <div class="actions" data-row>
        <button type="button" class="button" data-testid="give-guest" @click="give(null)">
          {{ t('questionGuest') }}
        </button>
      </div>
    </div>

    <div v-else class="list">
      <p v-if="!state.players.length" class="lead">{{ t('noPlayers') }}</p>
      <div v-for="(row, i) in cards" :key="i" class="cards" :style="{ '--n': inRow }" data-row>
        <button
          v-for="c in row"
          :key="typeof c === 'string' ? c : c.id"
          type="button"
          class="card"
          :class="{ here: !editing && isHere(c) }"
          :aria-pressed="typeof c !== 'string' || c === 'guest' ? isHere(c) : undefined"
          :data-primary="isMain(c) ? '' : undefined"
          :data-row-here="isHere(c) ? '' : undefined"
          :data-testid="
            c === 'guest' ? 'play-as-guest' : c === 'add' ? 'player-add' : `player-${c.name}`
          "
          @click="pick(c)"
        >
          <template v-if="c === 'add'">
            <svg class="plus" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="32" />
              <path d="M32 18V46M18 32H46" />
            </svg>
            <strong>{{ t('addPlayer') }}</strong>
          </template>
          <template v-else>
            <AvatarPicture :avatar="c === 'guest' ? null : c.avatar" />
            <strong class="whole">{{ c === 'guest' ? t('guest') : c.name }}</strong>
            <small v-if="!editing && isHere(c)">{{ t('playsNow') }}</small>
            <small
              v-if="c !== 'guest' && achieved(c.id)"
              role="img"
              :aria-label="t('achievements', { n: achieved(c.id) })"
              data-testid="achievements"
              >★ {{ achieved(c.id) }}</small
            >
          </template>
        </button>
      </div>
      <p v-if="mine && !editing" class="lead" data-testid="achieved">{{ mine }}</p>
      <p v-if="full" class="lead">{{ t('mostPlayers') }}</p>
      <div v-if="state.players.length" class="actions" data-row>
        <button
          type="button"
          class="button"
          :aria-pressed="editing"
          data-testid="players-edit"
          @click="editing = !editing"
        >
          {{ editing ? t('done') : t('editPlayers') }}
        </button>
      </div>
    </div>
    <footer>
      <p>{{ state.online === 'no' ? t('noServer') : t('playerNote') }}</p>
    </footer>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
<style scoped>
.list {
  width: 100%;
}
/* Names stand near what they name, also on a wide TV. */
form.list {
  width: min(100%, 68rem);
}
h2 {
  margin: 0;
  font-size: 1.25em;
}
/* Places of the same width across the whole page, so that a name has as much room as there is. */
.cards {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 15rem));
  gap: clamp(0.5rem, 1.6vw, 2rem);
}
.card {
  display: grid;
  gap: 0.45em;
  justify-items: center;
  align-content: start;
  min-width: 0;
  padding: 0.6em 0.1em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 1rem;
  outline: calc(var(--ring, 3px) + 1px) solid transparent;
  outline-offset: 2px;
}
.card svg {
  width: clamp(3.6rem, 9vw, 10rem);
  height: auto;
  border-radius: 50%;
}
.card.here svg {
  outline: 5px solid #ffd23f;
  outline-offset: 4px;
}
.card strong {
  max-width: 100%;
  overflow-wrap: break-word;
  line-height: 1.3;
}
/* A name is never broken inside the word; one that is longer than its place ends with dots. */
.card .whole {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card small {
  color: #ffd23f;
}
.plus circle {
  fill: rgb(255 255 255 / 0.14);
}
.plus path {
  fill: none;
  stroke: #fff;
  stroke-width: 5;
  stroke-linecap: round;
}
.pictures,
.picture-row {
  display: grid;
  gap: 0.5rem;
}
.picture-row {
  grid-template-columns: repeat(6, clamp(2.4rem, 5.2vw, 5.4rem));
}
.picture {
  padding: 0.15rem;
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
.card:focus-visible,
.picture:focus-visible {
  outline-color: #fff;
}
@media (orientation: portrait) and (max-width: 40rem) {
  .card {
    font-size: min(1em, 4.1vw);
  }
  .card svg {
    width: min(4.8rem, 100% - 1rem);
  }
  .picture-row {
    grid-template-columns: repeat(6, minmax(0, 3.4rem));
  }
}
@media (max-height: 32rem) {
  .card svg {
    width: 3.4rem;
  }
}
</style>
