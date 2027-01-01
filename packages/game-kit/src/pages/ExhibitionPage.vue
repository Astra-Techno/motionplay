<script setup lang="ts">
/** The organiser's page: what the hall sees, how the turns go, and the day's numbers. */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { vFitScreen } from '../composables/fitScreen';
import { useCameraState } from '../composables/useCameraState';
import { useRemoteRows } from '../composables/useRemoteRows';
import { rotationOf, type ExhibitionSettings } from '../exhibition/settings';
import { changeExhibition, exhibition } from '../exhibition/store';
import { dayOf, loadTally } from '../exhibition/tally';
import { BRAND } from '../brand';
import { forgetPlayers } from '../store/players';
import { boardRows, boardsOf } from '../venue/boards';
import { groupClock } from '../venue/playClock';
import { useAppInfo } from '../game/registry';
import { shelvesOf } from '../game/shelves';
import { gameRoute, setupRoute } from '../input/cameraSource';
import { pictureToLogo } from './logo';
import MenuBackdrop from './MenuBackdrop.vue';
import OptionRow from './OptionRow.vue';

const router = useRouter();
const info = useAppInfo();
const games = shelvesOf(info.games).flatMap((s) => s.games);
const all = games.map((g) => g.id);
const { words: camera, quick } = useCameraState();
const tab = ref<'show' | 'numbers'>('show');
const trouble = ref('');

/** One setting as a model for a row of buttons. */
const setting = <K extends keyof ExhibitionSettings>(key: K) =>
  computed({
    get: () => exhibition[key] as ExhibitionSettings[K],
    set: (value) => keep({ [key]: value } as Partial<ExhibitionSettings>),
  });
function keep(change: Partial<ExhibitionSettings>): void {
  trouble.value = changeExhibition(change)
    ? ''
    : 'This works now, but the device has no room left to remember it.';
}
const demoSeconds = setting('demoSeconds');
const sessionMinutes = setting('sessionMinutes');
const resetSeconds = setting('resetSeconds');
const allowBat = setting('allowBat');
const showBest = setting('showBest');
const freePlay = setting('freePlay');
const showPrices = setting('showPrices');

const rotation = computed(() => rotationOf(exhibition, all));
function toggleGame(id: string): void {
  const now = rotation.value;
  const next = now.includes(id)
    ? now.filter((g) => g !== id)
    : all.filter((g) => now.includes(g) || g === id);
  if (next.length) keep({ games: next }); // one game always stays
}

function onName(e: Event): void {
  keep({ eventName: (e.target as HTMLInputElement).value.slice(0, 60) });
}
async function onLogo(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const made = await pictureToLogo(file);
  if ('logo' in made) keep({ logo: made.logo });
  else
    trouble.value =
      made.problem === 'too_big'
        ? 'This picture is too big to keep here. Try a smaller or simpler one.'
        : 'This picture could not be read. Try a PNG or JPG file.';
}

function begin(): void {
  groupClock().stop(); // whoever played last: a new show begins with a new group
  keep({ on: true });
  const first = rotation.value[0]!;
  void router.push(quick.value ? gameRoute(first, quick.value) : setupRoute(first));
}

function end(): void {
  groupClock().stop();
  keep({ on: false });
}

// ---- The day's numbers.
const days = shallowRef(loadTally());
const today = computed(() => days.value.find((d) => d.day === dayOf(Date.now())));
const rows = computed(() =>
  games.map((g) => {
    const t = today.value?.games[g.id];
    return {
      id: g.id,
      title: g.title,
      rounds: t?.rounds ?? 0,
      minutes: Math.round((t?.seconds ?? 0) / 60),
      best: boardsOf(g.id, 'day', Date.now()).flatMap((of) => {
        const top = boardRows(of, 'day', Date.now())[0];
        return top ? [top.score] : [];
      }),
    };
  }),
);
const earlier = computed(() =>
  days.value
    .filter((d) => d !== today.value)
    .slice(0, 5)
    .map((d) => ({
      day: d.day,
      groups: d.groups,
      rounds: Object.values(d.games).reduce((n, g) => n + g.rounds, 0),
    })),
);
/** Cleared only on a second press. */
const sure = ref(false);
function clear(): void {
  if (!sure.value) {
    sure.value = true;
    return;
  }
  // The games' own boards too: a hall that shows two different bests trusts neither.
  void forgetPlayers(info.games).then(() => (days.value = loadTally()));
  sure.value = false;
}

const seconds = (n: number) => ({ value: n, label: n ? `${n} s` : 'Never' });
const minutes = (n: number) => ({ value: n, label: n ? `${n} min` : 'No limit' });
const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
onMounted(() => remote.focusPrimary());
</script>

<template>
  <main ref="root" v-fit-screen class="settings-page menu-page" data-testid="exhibition">
    <MenuBackdrop />
    <header data-row>
      <h1>Exhibition</h1>
      <div class="tabs">
        <button
          type="button"
          class="tab"
          :aria-pressed="tab === 'show'"
          data-testid="tab-show"
          @click="tab = 'show'"
        >
          The show
        </button>
        <button
          type="button"
          class="tab"
          :aria-pressed="tab === 'numbers'"
          data-testid="tab-numbers"
          @click="tab = 'numbers'"
        >
          Today’s numbers
        </button>
        <RouterLink class="tab" to="/desk" data-testid="exhibition-desk">Studio desk</RouterLink>
        <RouterLink class="tab" to="/" data-testid="exhibition-home">Home</RouterLink>
      </div>
    </header>

    <div v-if="tab === 'show'" class="list">
      <div class="line">
        <label class="name" for="event-name">Event name</label>
        <div class="value" data-row>
          <input
            id="event-name"
            type="text"
            maxlength="60"
            autocomplete="off"
            :placeholder="BRAND.name"
            :value="exhibition.eventName"
            data-testid="event-name-input"
            @input="onName"
          />
          <label class="file" for="event-logo">
            <img v-if="exhibition.logo" :src="exhibition.logo" alt="Event logo" />
            <span v-else>Add a logo</span>
            <input id="event-logo" type="file" accept="image/*" @change="onLogo" />
          </label>
          <button v-if="exhibition.logo" type="button" @click="keep({ logo: null })">
            Remove logo
          </button>
        </div>
      </div>
      <div class="line">
        <span class="name">Games in turn</span>
        <div class="value" data-row role="group" aria-label="Games in turn">
          <button
            v-for="g in games"
            :key="g.id"
            type="button"
            :aria-pressed="rotation.includes(g.id)"
            :data-testid="`rotate-${g.id}`"
            @click="toggleGame(g.id)"
          >
            {{ g.title }}
          </button>
        </div>
      </div>
      <OptionRow
        v-model="demoSeconds"
        label="Next game when nobody plays"
        :options="[30, 45, 60, 120, 0].map(seconds)"
      />
      <OptionRow
        v-model="sessionMinutes"
        label="Time for each group"
        note="Only time really played counts, also over several games. A round is never cut: when it has ended and its result was shown, the next group is asked in."
        :options="[2, 3, 5, 10, 0].map(minutes)"
      />
      <OptionRow
        v-model="resetSeconds"
        label="Player walked away"
        :options="[8, 12, 20, 30].map((n) => ({ value: n, label: `after ${n} s` }))"
      />
      <OptionRow
        v-model="allowBat"
        label="Real bat in cricket"
        testid="allow-bat"
        :note="
          allowBat
            ? 'Light bats only, a strap on the hand, and 2 metres kept clear on every side.'
            : 'Visitors swing with empty hands, so nobody in the hall can be hit.'
        "
        :options="[
          { value: false, label: 'No' },
          { value: true, label: 'Yes' },
        ]"
      />
      <OptionRow
        v-model="showBest"
        label="Today’s best scores"
        :options="[
          { value: true, label: 'Show' },
          { value: false, label: 'Hide' },
        ]"
      />
      <template v-if="exhibition.mode === 'studio'">
        <OptionRow
          v-model="freePlay"
          label="Free play"
          testid="free-play"
          note="In the studio: anybody may try a game while nobody has a session, for the time of a group."
          :options="[
            { value: false, label: 'No' },
            { value: true, label: 'Yes' },
          ]"
        />
        <OptionRow
          v-model="showPrices"
          label="Prices on the big screen"
          testid="show-prices"
          :options="[
            { value: false, label: 'Hide' },
            { value: true, label: 'Show' },
          ]"
        />
      </template>
    </div>

    <div v-else class="list numbers" data-testid="numbers">
      <p>
        <b>{{ today?.groups ?? 0 }}</b> groups and
        <b>{{ rows.reduce((n, r) => n + r.rounds, 0) }}</b> rounds today
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Game</th>
            <th scope="col">Rounds</th>
            <th scope="col">Minutes</th>
            <th scope="col">Best of each way to play</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id">
            <th scope="row">{{ r.title }}</th>
            <td>{{ r.rounds }}</td>
            <td>{{ r.minutes }}</td>
            <td>{{ r.best.join(', ') || 'None yet' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-for="d in earlier" :key="d.day" class="earlier">
        {{ d.day }}: {{ d.groups }} groups, {{ d.rounds }} rounds
      </p>
      <div class="value" data-row>
        <button type="button" data-testid="clear-numbers" @click="clear">
          {{
            sure ? 'Press again: every number and every board of the games' : 'Clear the numbers'
          }}
        </button>
      </div>
    </div>

    <footer>
      <p v-if="trouble" role="alert">{{ trouble }}</p>
      <p v-else>Only numbers are kept, on this device: no names, no pictures.</p>
      <div class="value" data-row>
        <span data-testid="exhibition-camera">{{ camera.text }}</span>
        <button v-if="exhibition.on" type="button" data-testid="exhibition-stop" @click="end">
          Switch exhibition off
        </button>
        <button
          type="button"
          class="done"
          data-testid="exhibition-start"
          data-primary
          data-row-here
          @click="begin"
        >
          Start the show
        </button>
      </div>
    </footer>
  </main>
</template>

<style scoped src="./settings.css"></style>
<style scoped>
.list {
  gap: clamp(0.5rem, 1.5vh, 1.2rem);
  width: min(100%, 72rem);
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.tab {
  padding: 0.35em 1em 0.3em;
  font: inherit;
  color: var(--ink);
  text-decoration: none;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 999px;
  outline: 3px solid transparent;
  outline-offset: 3px;
}
[aria-pressed='true'].tab {
  background: rgb(255 255 255 / 0.18);
}
.value button[aria-pressed='true'] {
  color: #1c0b3d;
  background: #ffd23f;
}
.value button.done {
  font-family: var(--display);
  color: #1c0b3d;
  background: #ffd23f;
}
input[type='text'] {
  min-width: 0;
  width: 14em;
  padding: 0.35em 0.8em;
  font: inherit;
  color: #14123a;
  background: #fff;
  border: 0;
  border-radius: 0.6em;
}
.file {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 0.35em 1em 0.3em;
  cursor: pointer;
  background: rgb(255 255 255 / 0.12);
  border-radius: 999px;
}
.file input {
  position: absolute;
  inset: 0;
  width: 100%;
  cursor: pointer;
  opacity: 0;
}
.file:focus-within,
input[type='text']:focus-visible,
.tab:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 3px;
}
.file img {
  max-width: 6em;
  max-height: 1.6em;
}
footer {
  align-items: center;
  font-size: inherit;
  opacity: 1;
}
footer p {
  font-size: 0.8em;
  opacity: 0.85;
}
table {
  border-collapse: collapse;
  text-align: left;
}
th,
td {
  padding: 0.3em 1em 0.3em 0;
}
thead th {
  opacity: 0.75;
}
.numbers p {
  margin: 0;
}
.earlier {
  font-size: 0.85em;
  opacity: 0.85;
}
@media (max-height: 32rem) {
  .settings-page {
    font-size: 0.85rem;
  }
}
</style>
