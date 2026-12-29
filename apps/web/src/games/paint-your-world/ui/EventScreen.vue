<script setup lang="ts">
/** The organiser sets up an event. Everything counts at once and stays on this device. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { eventThemes, minuteChoices, staySeconds } from '../exhibition/eventConfig';
import {
  changeEvent,
  dropFile,
  event,
  openEvent,
  removeEvent,
  useFile,
  type FileName,
} from '../exhibition/event';
import { themeOf } from '../celebration/themes';
import { act, view } from '../state';
import { nameOf, t, type WordKey } from '../words';
import { paintPreview } from './eventPreview';
import PwAsk from './PwAsk.vue';
import PwChoice from './PwChoice.vue';
import PwIcon from './PwIcon.vue';

const tabs = ['eventWords', 'eventLook', 'eventTimes'] as const;
const tab = ref<(typeof tabs)[number]>('eventWords');
const removing = ref(false);
/** The stage itself, with nothing over it. */
const looking = ref(false);

const fields = [
  ['name', 'eventName', 'eventNameHint', 60],
  ['welcome', 'eventWelcome', 'eventWelcomeHint', 90],
  ['guests', 'eventGuests', 'eventGuestsHint', 800],
  ['company', 'eventCompany', 'eventCompanyHint', 60],
] as const;
type Field = (typeof fields)[number][0];
const textOf = (f: Field): string => (f === 'guests' ? event.guests.join(', ') : event[f]);
const write = (f: Field, e: Event): void => {
  const { value } = e.target as HTMLInputElement;
  changeEvent({ [f]: f === 'guests' ? value.split(',') : value });
};

const swatches = ['#ff5f9e', '#e23a56', '#ff8a3c', '#ffc24a', '#3fc98a', '#2fc6d6', '#3a8bff', '#8f6bff', '#f4f1ea']; // prettier-ignore
const colourOf = (i: 0 | 1): string => event.colours?.[i] ?? '';
function paint(i: 0 | 1, colour: string): void {
  const now = event.colours ?? [colour, colour];
  changeEvent({ colours: i === 0 ? [colour, now[1]] : [now[0], colour] });
}

const problems = { type: 'fileType', big: 'fileBig', broken: 'fileBroken', storage: 'fileStorage' } as const; // prettier-ignore
const troubleOf = (f: FileName): string => {
  const p = event.problem[f];
  return p ? t(p === 'type' && f === 'song' ? 'songType' : problems[p]) : '';
};
const files: readonly (readonly [Exclude<FileName, 'song'>, WordKey])[] = [
  ['logo', 'eventLogo'],
  ['background', 'eventBackground'],
];
const pickers = ref<Partial<Record<FileName, HTMLInputElement>>>({});
function take(f: FileName, e: Event): void {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) void useFile(f, file);
}
const onOff = computed(() => [[true, t('on')] as const, [false, t('off')] as const]);
const minutes = computed(() =>
  minuteChoices.map((n) => [n, n ? t('minutesShort', { n }) : t('noEnd')] as const),
);

const small = ref<HTMLCanvasElement | null>(null);
const draw = (): void => void (small.value && paintPreview(small.value));
onMounted(() => void openEvent().then(draw));
onMounted(draw);
watch(() => [event.revision, tab.value] as const, draw);

const start = (): void => act.startEvent();
const end = (): void => act.endEvent();
const back = (): void => act.go(event.on ? 'welcome' : 'settings');
async function remove(): Promise<void> {
  removing.value = false;
  if (event.on) act.endEvent();
  await removeEvent();
  draw();
}
const endLook = (e: Event): void => {
  if (!looking.value) return;
  e.preventDefault();
  e.stopPropagation();
  looking.value = false;
};
onMounted(() => window.addEventListener('keydown', endLook, true));
onBeforeUnmount(() => window.removeEventListener('keydown', endLook, true));
</script>

<template>
  <section class="pw-screen setup" data-testid="pw-event-screen">
    <div v-if="looking" class="looking" data-testid="pw-event-look" @pointerdown="endLook"></div>
    <template v-else>
      <div class="wall"></div>
      <header>
        <div class="pw-row" data-row>
          <button
            type="button"
            class="pw-round"
            data-hand
            data-testid="pw-back"
            :aria-label="t('back')"
            @click="back"
          >
            <!-- prettier-ignore -->
            <PwIcon name="back" />
          </button>
          <h1 class="pw-title">{{ t('eventSetup') }}</h1>
          <div class="tabs" role="tablist">
            <button
              v-for="(x, i) in tabs"
              :key="x"
              type="button"
              role="tab"
              data-hand
              :data-primary="i === 0 || undefined"
              :data-row-here="tab === x || undefined"
              :aria-selected="tab === x"
              :data-testid="`pw-tab-${x}`"
              @click="tab = x"
            >
              {{ t(x) }}
            </button>
          </div>
        </div>
      </header>

      <div class="list">
        <template v-if="tab === 'eventWords'">
          <label v-for="[f, name, hint, most] in fields" :key="f" class="field" data-row>
            <span>{{ t(name) }}</span>
            <input
              type="text"
              autocomplete="off"
              spellcheck="false"
              :maxlength="most"
              :value="textOf(f)"
              :placeholder="t(hint)"
              :data-testid="`pw-event-${f}`"
              @change="write(f, $event)"
            />
          </label>
          <PwChoice
            v-if="event.guests.length > 1"
            :name="t('guestsShow')"
            :value="event.guestsTogether"
            testid="pw-event-together"
            :answers="[
              [false, t('guestsTurn')],
              [true, t('guestsTogether')],
            ]"
            @pick="changeEvent({ guestsTogether: $event })"
          />
        </template>

        <template v-else-if="tab === 'eventLook'">
          <div class="line">
            <span>{{ t('eventTheme') }}</span>
            <div class="themes" role="radiogroup" :aria-label="t('eventTheme')" data-row>
              <button
                v-for="id in eventThemes"
                :key="id"
                type="button"
                role="radio"
                class="pw-btn"
                data-hand
                :aria-checked="event.theme === id"
                :data-row-here="event.theme === id || undefined"
                :data-testid="`pw-event-theme-${id}`"
                @click="changeEvent({ theme: id })"
              >
                {{ nameOf(themeOf(id).name) }}
              </button>
            </div>
          </div>
          <div class="line">
            <span>{{ t('eventColours') }}</span>
            <div class="colours">
              <div
                v-for="i in [0, 1] as const"
                :key="i"
                class="swatches"
                role="radiogroup"
                data-row
              >
                <button
                  v-for="c in swatches"
                  :key="c"
                  type="button"
                  role="radio"
                  class="swatch"
                  data-hand
                  :aria-label="c"
                  :aria-checked="colourOf(i) === c"
                  :data-row-here="colourOf(i) === c || undefined"
                  :style="{ '--c': c }"
                  :data-testid="`pw-event-colour-${i}-${c.slice(1)}`"
                  @click="paint(i, c)"
                ></button>
                <label class="swatch own" :style="{ '--c': colourOf(i) || '#777' }">
                  <input
                    type="color"
                    :aria-label="t('ownColour')"
                    :value="colourOf(i) || '#ffc24a'"
                    @change="paint(i, ($event.target as HTMLInputElement).value)"
                  />
                </label>
              </div>
              <div v-if="event.colours" data-row>
                <button
                  type="button"
                  class="pw-btn quiet"
                  data-hand
                  data-testid="pw-event-colours-off"
                  @click="changeEvent({ colours: null })"
                >
                  <!-- prettier-ignore -->
                  {{ t('themeColours') }}
                </button>
              </div>
            </div>
          </div>
          <div v-for="[f, name] in files" :key="f" class="line">
            <span
              >{{ t(name)
              }}<small v-if="troubleOf(f)" class="pw-small bad" role="status">{{
                troubleOf(f)
              }}</small></span
            >
            <div class="pw-row" data-row>
              <input
                :ref="(el) => void (pickers[f] = el as HTMLInputElement)"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                :data-testid="`pw-event-file-${f}`"
                @change="take(f, $event)"
              />
              <button type="button" class="pw-btn" data-hand @click="pickers[f]?.click()">
                {{ t('choosePicture') }}
              </button>
              <button
                v-if="event[f]"
                type="button"
                class="pw-btn quiet"
                data-hand
                :data-testid="`pw-event-drop-${f}`"
                @click="dropFile(f)"
              >
                <!-- prettier-ignore -->
                {{ t('removePicture') }}
              </button>
            </div>
          </div>
        </template>

        <template v-else>
          <PwChoice
            :name="t('eventMinutes')"
            :value="event.minutes"
            testid="pw-event-minutes"
            :answers="minutes"
            @pick="changeEvent({ minutes: $event })"
          />
          <PwChoice
            :name="t('eventStay')"
            :value="event.stay"
            testid="pw-event-stay"
            :answers="staySeconds.map((n) => [n, t('seconds', { n })] as const)"
            @pick="changeEvent({ stay: $event })"
          />
          <PwChoice
            :name="t('eventSaving')"
            :value="event.saving"
            testid="pw-event-saving"
            :answers="onOff"
            @pick="changeEvent({ saving: $event })"
          />
          <PwChoice
            :name="t('eventBranding')"
            :value="event.branding"
            testid="pw-event-branding"
            :answers="onOff"
            @pick="changeEvent({ branding: $event })"
          />
          <div class="line">
            <span
              >{{ t('eventMusic')
              }}<small class="pw-small" role="status">{{
                troubleOf('song') || event.song || t('songLine')
              }}</small></span
            >
            <div class="pw-row" data-row>
              <input
                :ref="(el) => void (pickers.song = el as HTMLInputElement)"
                type="file"
                accept="audio/*,video/*"
                hidden
                data-testid="pw-event-file-song"
                @change="take('song', $event)"
              />
              <button type="button" class="pw-btn" data-hand @click="pickers.song?.click()">
                {{ t('songPick') }}
              </button>
              <button
                v-if="event.song"
                type="button"
                class="pw-btn quiet"
                data-hand
                @click="dropFile('song')"
              >
                <!-- prettier-ignore -->
                {{ t('removePicture') }}
              </button>
            </div>
          </div>
        </template>
      </div>

      <aside>
        <div class="frame"><canvas ref="small" width="640" height="360"></canvas></div>
        <div class="doors">
          <div data-row>
            <button
              type="button"
              class="pw-btn gold"
              data-hand
              data-testid="pw-event-start"
              @click="event.on ? end() : start()"
            >
              <PwIcon :name="event.on ? 'stop' : 'play'" />{{
                t(event.on ? 'endEvent' : 'startEvent')
              }}
            </button>
          </div>
          <div data-row>
            <button
              type="button"
              class="pw-btn"
              data-hand
              data-testid="pw-event-full"
              @click="looking = true"
            >
              <!-- prettier-ignore -->
              <PwIcon name="scene"/>{{ t('lookAtIt') }}
            </button>
          </div>
        </div>
        <p v-if="event.counts.sessions" class="pw-small" data-testid="pw-event-counts">
          {{
            t('eventCounts', {
              sessions: event.counts.sessions,
              pictures: event.counts.pictures,
              minutes: Math.round(event.counts.seconds / 60),
            })
          }}
        </p>
        <p class="pw-small">{{ t('eventPrivate') }}</p>
        <div data-row>
          <button
            type="button"
            class="pw-btn quiet far"
            data-hand
            data-testid="pw-event-remove"
            @click="removing = true"
          >
            <!-- prettier-ignore -->
            <PwIcon name="clear"/>{{ t('removeEvent') }}
          </button>
        </div>
      </aside>
      <PwAsk
        v-if="removing"
        title="removeEventTitle"
        line="removeEventLine"
        :answers="[
          { id: 'keep-event', label: 'keepIt', safe: true, run: () => (removing = false) },
          { id: 'remove-event', label: 'removeNow', run: () => void remove() },
        ]"
      />
    </template>
    <p v-if="view.note" hidden>{{ view.note }}</p>
  </section>
</template>

<style scoped>
.wall {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 84% 24%, rgb(233 196 106 / 0.07), transparent 42%),
    rgb(9 10 14 / 0.975);
  pointer-events: auto;
}
.looking {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  cursor: pointer;
}
header {
  position: absolute;
  inset: var(--edge) var(--edge) auto;
}
header .pw-row {
  align-items: center;
  gap: calc(var(--u) * 1);
}
header .tabs {
  margin-left: auto;
}
.list,
aside {
  position: absolute;
  top: calc(var(--edge) * 1.9 + var(--u) * 3);
  bottom: var(--edge);
  pointer-events: auto;
  overflow-y: auto;
}
.list {
  left: calc(var(--edge) * 1.6);
  width: 60%;
  padding-right: calc(var(--u) * 0.4);
}
aside {
  right: calc(var(--edge) * 1.2);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: calc(var(--u) * 0.75);
  width: 31.5%;
  text-align: center;
}
.frame {
  overflow: hidden;
  flex: none;
  aspect-ratio: 16 / 9;
  border: 1px solid rgb(255 255 255 / 0.16);
  border-radius: calc(var(--u) * 0.8);
  box-shadow: 0 calc(var(--u) * 0.8) calc(var(--u) * 2.6) rgb(0 0 0 / 0.55);
}
.frame canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.doors {
  display: grid;
  gap: calc(var(--u) * 0.5);
}
.pw aside .pw-btn {
  width: 100%;
}
.pw aside .far {
  color: var(--dim);
}
.field,
.line {
  display: grid;
  grid-template-columns: minmax(0, 0.5fr) minmax(0, 1fr);
  align-items: center;
  gap: calc(var(--u) * 0.5) calc(var(--u) * 1.2);
  min-height: calc(var(--u) * 4.3);
  padding: calc(var(--u) * 0.45) 0;
  border-bottom: 1px solid var(--faint);
}
.field span,
.line > span {
  font-weight: 550;
}
.line small {
  display: block;
  font-weight: 450;
}
.line .bad {
  color: var(--gold);
}
.field input {
  width: 100%;
  min-height: calc(var(--u) * 2.9);
  padding: 0.4em 1.1em;
  color: var(--ink);
  font: inherit;
  background: var(--raised);
  border: 1px solid var(--line);
  border-radius: calc(var(--u) * 0.9);
  pointer-events: auto;
  user-select: text;
  -webkit-user-select: text;
}
.field input::placeholder {
  color: rgb(244 241 234 / 0.34);
}
.field input:focus {
  border-color: var(--gold);
  outline: none;
}
.themes {
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--u) * 0.36);
}
.pw .themes .pw-btn {
  min-height: calc(var(--u) * 2.3);
  padding: 0.25em 0.95em;
}
.colours {
  display: grid;
  justify-items: start;
  gap: calc(var(--u) * 0.45);
}
.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--u) * 0.34);
}
.pw .swatch {
  position: relative;
  width: calc(var(--u) * 1.85);
  height: calc(var(--u) * 1.85);
  background: var(--c);
  border: calc(var(--u) * 0.2) solid rgb(9 10 14);
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--line);
}
.pw .swatch[aria-checked='true'] {
  box-shadow: 0 0 0 calc(var(--u) * 0.16) var(--gold);
}
.pw .own {
  overflow: hidden;
  background: conic-gradient(#ff5f7a, #ffc24a, #4fd6a0, #3a8bff, #b06bff, #ff5f7a);
  pointer-events: auto;
  cursor: pointer;
}
.own::after {
  content: '';
  position: absolute;
  inset: 26%;
  background: var(--c);
  border-radius: 50%;
}
.own input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
@media (orientation: portrait) {
  header .tabs {
    width: 100%;
    margin: 0;
  }
  header .tabs button {
    flex: 1;
    padding: 0 0.4em;
    text-align: center;
  }
  aside {
    top: calc(var(--edge) * 2 + var(--u) * 6.4);
    right: var(--edge);
    bottom: auto;
    left: var(--edge);
    width: auto;
    max-height: 46%;
  }
  .frame {
    width: 62%;
    margin: 0 auto;
  }
  .list {
    top: calc(var(--edge) * 2 + var(--u) * 6.8 + 46%);
    right: var(--edge);
    left: var(--edge);
    width: auto;
  }
  .doors {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-height: 480px) {
  .list,
  aside {
    top: calc(var(--edge) * 1.4 + var(--u) * 3);
  }
}
</style>
