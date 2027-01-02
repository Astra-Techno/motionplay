<script setup lang="ts">
/** Settings of this device: camera, picture, sound, the tracking test and the exhibition mode. */
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { setTracking, trackingSettings } from '../calibration/settings';
import { useAppInfo } from '../game/registry';
import { readMuted, saveMuted } from '../game/sounds';
import { vFitScreen } from '../composables/fitScreen';
import { useCameraState } from '../composables/useCameraState';
import { useRemoteRows } from '../composables/useRemoteRows';
import { showTrackingTest, trackingTestShown } from '../composables/useTrackingTest';
import { accountsShown, lookForAccounts } from '../account/door';
import { exhibition } from '../exhibition/store';
import { labOpen } from '../lab/door';
import { chooseLanguage, chosenLanguage, language } from '../i18n';
import { handsSettings, setHands } from '../hands/settings';
import { remote as everywhere } from '../store/remote';
import { assistant, talkToMoti } from '../assistant/live';
import {
  setVoiceControl,
  switchVoice,
  voiceAllowed,
  voiceControl,
  voiceEngine,
  voiceOn,
} from '../assistant/settings';
import { getVoice } from '../input/voice';
import { isNativeApp } from '../input/nativeApp';
import { setupRoute } from '../input/cameraSource';
import {
  loadGraphicsMode,
  resolveGraphics,
  saveGraphicsMode,
  type GraphicsMode,
} from '../stage/graphics';
import { forgetPlayers } from '../store/players';
import { goalsOn, switchGoals } from '../progress/store';
import { askUpdate, useUpdate } from '../update/store';
import { updateNotice } from '../update/words';
import type { Talk } from '../voice/chatter';
import { licence, licenceKnown } from '../venue/licence';
import { studio } from '../venue/store';
import { describeLicence } from '../venue/licenceWords';
import { voiceSettings } from '../voice/settings';
import MenuBackdrop from './MenuBackdrop.vue';
import OptionRow from './OptionRow.vue';
import PhoneCameraPanel from './PhoneCameraPanel.vue';

const { games, version } = useAppInfo();
const inApp = isNativeApp();
const { words: camera, link, askForPhone } = useCameraState();
/** Only a TV waits for a phone; other devices have a camera of their own. */
const phoneCode = ref(false);
function showCode(): void {
  askForPhone();
  phoneCode.value = true;
}

const graphics = ref<GraphicsMode>(loadGraphicsMode());
watch(graphics, (mode) => saveGraphicsMode(mode));
const tvDetected = resolveGraphics('auto', navigator.userAgent).tvDetected;
const graphicsNote = computed(() => {
  switch (graphics.value) {
    case 'tv':
      return 'Fewer effects and a lower resolution, so the game stays smooth on a TV.';
    case 'full':
      return 'Every effect, all the time. It can stutter on a TV.';
    default:
      return tvDetected
        ? 'This looks like a TV, so games start with the smooth TV look.'
        : 'Full detail, and lighter by itself if a game slows down.';
  }
});
const sound = ref(!readMuted());
watch(sound, (on) => saveMuted(!on));
const test = computed({ get: () => trackingTestShown.value, set: showTrackingTest });

/** Every game's voice: Moti's language and how loud it is; off, the words are only shown. */
const motiVolume = computed({
  get: () => (voiceSettings.volume === 0 ? 0 : voiceSettings.volume < 0.8 ? 0.5 : 1),
  set: (v: number) => void (voiceSettings.volume = v),
});
/** One language for the words on the screen and for Moti, in every game. */
const chosen = computed({
  get: () => chosenLanguage.value ?? '',
  set: (to) => {
    if (to) chooseLanguage(to);
  },
});
const languageNote = computed(() =>
  chosenLanguage.value === null
    ? 'Not chosen yet: Moti speaks Tamil, and the screens are in English.'
    : chosenLanguage.value === 'ta'
      ? 'Moti and the messages. No Tamil reader has checked the messages yet; some titles are still in English.'
      : 'Moti and the messages, in every game.',
);
/** For every game at once; what has to be said is always said. */
const talk = computed({
  get: () => voiceSettings.talk,
  set: (v: Talk) => void (voiceSettings.talk = v),
});
const subtitles = computed({
  get: () => voiceSettings.subtitles,
  set: (v: boolean) => void (voiceSettings.subtitles = v),
});

// ---- Voice control: off until somebody says yes here, next to what it means.
const voice = getVoice();
const canListen = ref(voice.canListen());
const listens = computed({
  get: () => voiceControl.on,
  set: (on: boolean) => switchVoice(on, language.value),
});
const listenNote = computed(() =>
  !canListen.value
    ? 'This device cannot listen by itself. A phone that is your camera gets a button “Talk to Moti”, and sends the game only which command it was.'
    : voiceEngine() === 'app'
      ? "Moti listens only after you press “Talk to Moti”, or cross your arms in a round, and only for a few seconds. This device's own speech recognition writes down what was said; without an offline language it may use its maker's service. We get no sound and no words."
      : "Moti listens only after you press “Talk to Moti” (or V), or cross your arms in a round, and only for a few seconds. Your browser's speech recognition writes down what was said; most browsers send the sound to their maker for that. We get no sound and no words.",
);
const listenLang = computed({
  get: () => voiceControl.lang ?? language.value,
  set: (lang) => setVoiceControl({ lang }),
});
const aloud = computed({
  get: () => voiceControl.aloud,
  set: (v: boolean) => setVoiceControl({ aloud: v }),
});

const goals = computed({ get: goalsOn, set: switchGoals });

const profile = computed({
  get: () => trackingSettings.profile,
  set: (to) => void setTracking({ profile: to }),
});
const PROFILE_NOTES = {
  auto: 'Balanced, and lighter by itself on a device that is too slow.',
  balanced: 'Quick and calm enough for every game.',
  low_latency: 'The quickest answer to a move. The figure may tremble a little.',
  high_accuracy: 'Fewer moves by mistake, a little later. For good light and a fast device.',
  low_device: 'Fewer and smaller pictures, so that a slow device keeps up.',
} as const;
/** The cursor for a hand in the air, in every game and on the menu. */
const hands = computed({
  get: () => handsSettings.on,
  set: (on: boolean) => void setHands({ on }),
});
const posture = computed({
  get: () => trackingSettings.posture,
  set: (to) => void setTracking({ posture: to }),
});

const ON_OFF = [
  { value: true, label: 'On' },
  { value: false, label: 'Off' },
] as const;

/** The Android app only: a browser always has the newest version. */
const update = useUpdate();
const app = computed(() => {
  const m = update.value;
  if (!m || m.state === 'off') return null;
  if (m.newer)
    return {
      text: 'A new version is ready',
      button: m.state === 'getting' ? updateNotice(m)! : 'Update',
    };
  if (m.test) return { text: 'This is a test app', button: 'Get the main app' };
  return {
    text: m.problem || m.state !== 'none' ? '' : 'The newest version',
    button: 'Look for a new version',
  };
});

/** Only in a version that knows licences. */
const licenceLine = computed(() =>
  licenceKnown() ? describeLicence(licence(), Date.now()).line : null,
);

/** Names, photos, body limits and scores of everybody who played here; only on a second press. */
const forget = ref<'ask' | 'sure' | 'done'>('ask');
async function forgetAll(): Promise<void> {
  if (forget.value !== 'sure') {
    forget.value = 'sure';
    return;
  }
  await forgetPlayers(games);
  forget.value = 'done';
}
const FORGET = {
  ask: 'Forget all players',
  sure: 'Press again to forget everybody',
  done: 'Everybody is forgotten',
} as const;

/** Short pages: one long list would be too small to read on a phone. */
const TABS = [
  ['general', 'General'],
  ['moti', 'Moti'],
  ['players', 'Players'],
] as const;
const tab = ref<(typeof TABS)[number][0]>('general');

const route = useRoute();
const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, {
  active: () => !phoneCode.value,
  enterPresses: () => true,
});
onMounted(() => {
  // From a game or the camera chip: straight to the camera's own row, where it has a button.
  const row = route.hash === '#camera' ? root.value?.querySelector('#camera') : null;
  const control = row?.querySelector<HTMLElement>('button, a[href]');
  if (control) control.focus({ preventScroll: true });
  else remote.focusPrimary();
  askUpdate('look');
  // The app says a moment after the start whether the device can listen.
  setTimeout(() => (canListen.value = voice.canListen()), 800);
  // What the owner switched for everybody, also for whoever opens this page first.
  void lookForAccounts().then(async (there) => {
    if (there) await (await import('../account/main')).openAccount();
  });
});
</script>

<template>
  <main ref="root" v-fit-screen class="settings-page menu-page" data-testid="settings">
    <MenuBackdrop />
    <header data-row>
      <h1>Settings</h1>
      <div class="tabs">
        <button
          v-for="[id, name] in TABS"
          :key="id"
          type="button"
          class="tab"
          :aria-pressed="tab === id"
          :data-testid="`settings-tab-${id}`"
          @click="tab = id"
        >
          {{ name }}
        </button>
      </div>
      <RouterLink class="done" to="/" data-testid="settings-done" data-primary>Done</RouterLink>
    </header>
    <div class="list">
      <template v-if="tab === 'general'">
        <div id="camera" class="line" :class="{ asked: route.hash === '#camera' }">
          <span class="name">Camera</span>
          <div class="value" data-row>
            <span data-testid="settings-camera">{{ camera.text }}</span>
            <button
              v-if="link"
              type="button"
              data-hands="off"
              data-testid="show-code"
              @click="showCode"
            >
              {{ link.state === 'connected' ? 'Use another phone' : 'Connect a phone' }}
            </button>
            <RouterLink v-else-if="!inApp && games[0]" :to="setupRoute(games[0].id, true)">
              Choose a camera
            </RouterLink>
          </div>
        </div>
        <OptionRow
          v-model="graphics"
          label="Picture"
          testid="graphics"
          :note="graphicsNote"
          :options="[
            { value: 'auto', label: 'Auto', testid: 'graphics-auto' },
            { value: 'tv', label: 'TV (smooth)', testid: 'graphics-tv' },
            { value: 'full', label: 'Full detail', testid: 'graphics-full' },
          ]"
        />
        <OptionRow v-model="sound" label="Sound" testid="sound" :options="ON_OFF" />
        <OptionRow
          v-model="chosen"
          label="Language"
          testid="language"
          :note="languageNote"
          :options="[
            { value: 'ta', label: 'தமிழ்', testid: 'language-ta' },
            { value: 'en', label: 'English', testid: 'language-en' },
          ]"
        />
        <div class="line">
          <span class="name">Exhibition</span>
          <div class="value" data-row>
            <span>{{ exhibition.on ? 'On' : 'Off' }}</span>
            <RouterLink to="/exhibition">Set it up</RouterLink>
            <RouterLink to="/desk" data-testid="settings-desk">Studio desk</RouterLink>
          </div>
        </div>
        <div v-if="licenceLine" class="line" data-testid="licence-row">
          <span class="name">Licence</span>
          <div class="value" data-row>
            <span>{{ licenceLine }}</span>
            <RouterLink to="/licence" data-testid="settings-licence">Look</RouterLink>
          </div>
        </div>
        <div v-if="accountsShown" class="line" data-testid="settings-account">
          <span class="name">Account</span>
          <div class="value" data-row>
            <RouterLink to="/account">Account and players</RouterLink>
            <RouterLink to="/account/privacy">Privacy</RouterLink>
          </div>
        </div>
        <div v-if="everywhere.feedback && !exhibition.on" class="line">
          <span class="name">Help</span>
          <div class="value" data-row>
            <RouterLink to="/feedback" data-testid="settings-feedback"
              >Help and feedback</RouterLink
            >
          </div>
        </div>
        <div v-if="app" class="line" data-testid="app-update">
          <span class="name">App</span>
          <div class="value" data-row>
            <span v-if="app.text">{{ app.text }}</span>
            <RouterLink to="/update" :class="{ new: update?.newer }" data-testid="settings-update">
              {{ app.button }}
            </RouterLink>
          </div>
        </div>
      </template>
      <template v-else-if="tab === 'moti'">
        <OptionRow
          v-model="motiVolume"
          label="Moti's voice"
          testid="moti-volume"
          :options="[
            { value: 1, label: 'Loud' },
            { value: 0.5, label: 'Soft' },
            { value: 0, label: 'Off' },
          ]"
        />
        <OptionRow
          v-model="talk"
          label="Moti talks"
          testid="moti-talk"
          note="In every game. Warnings, the end of the time and the thank-you are always said."
          :options="[
            { value: 'much', label: 'Much' },
            { value: 'normal', label: 'Normal' },
            { value: 'little', label: 'Little' },
            { value: 'off', label: 'Only what must be' },
          ]"
        />
        <OptionRow
          v-model="subtitles"
          label="Show Moti's words"
          testid="subtitles"
          :options="ON_OFF"
        />
        <template v-if="voiceAllowed">
          <OptionRow
            v-model="listens"
            label="Voice control"
            testid="voice-control"
            :note="listenNote"
            :options="ON_OFF"
          />
          <template v-if="voiceOn">
            <OptionRow
              v-model="listenLang"
              label="You speak"
              testid="voice-language"
              note="English words in a Tamil sentence are fine in both."
              :options="[
                { value: 'ta', label: 'தமிழ்', testid: 'voice-ta' },
                { value: 'en', label: 'English', testid: 'voice-en' },
              ]"
            />
            <OptionRow
              v-model="aloud"
              label="Moti answers aloud"
              testid="voice-aloud"
              :options="ON_OFF"
            />
            <div class="line">
              <span class="name">Try it</span>
              <div class="value" data-row>
                <button
                  type="button"
                  data-testid="voice-try"
                  :disabled="!assistant"
                  @click="talkToMoti"
                >
                  Talk to Moti
                </button>
                <span
                  >Say “Volume up” or “உதவி”. The device asks for the microphone the first
                  time.</span
                >
              </div>
            </div>
          </template>
        </template>
        <OptionRow
          v-model="goals"
          label="Goals and challenges"
          testid="goals-setting"
          note="Small goals, a few challenges for the day, personal bests. On this device only. Off: nothing is counted."
          :options="ON_OFF"
        />
      </template>
      <template v-else>
        <OptionRow
          v-model="profile"
          label="Camera tracking"
          testid="tracking-profile"
          :note="PROFILE_NOTES[profile]"
          :options="[
            { value: 'auto', label: 'Automatic' },
            { value: 'balanced', label: 'Balanced' },
            { value: 'low_latency', label: 'Low delay' },
            { value: 'high_accuracy', label: 'Accurate' },
            { value: 'low_device', label: 'Light' },
          ]"
        />
        <OptionRow
          v-model="posture"
          label="Players"
          testid="posture"
          note="Automatic sees whether somebody sits. Seated players need smaller moves, and no jump or squat."
          :options="[
            { value: 'auto', label: 'Automatic' },
            { value: 'standing', label: 'Standing' },
            { value: 'seated', label: 'Seated' },
          ]"
        />
        <OptionRow
          v-model="hands"
          label="Choose with a hand"
          testid="hands-setting"
          note="On a game's screens, rest a hand on a button; crossed arms pause a round. The remote always works too."
          :options="ON_OFF"
        />
        <OptionRow
          v-model="test"
          label="Tracking test numbers"
          testid="tracking-setting"
          note="For whoever runs the evening: how fast the camera, the body model and the picture are, over every game."
          :options="ON_OFF"
        />
        <div v-if="test && labOpen()" class="line">
          <span class="name">Test for two players</span>
          <div class="value" data-row>
            <RouterLink to="/lab/two" data-testid="settings-lab-two">Open the test</RouterLink>
            <span class="small">Measures the camera with two people. Not a game.</span>
          </div>
        </div>
        <div class="line">
          <span class="name">Saved players</span>
          <div class="value" data-row>
            <button type="button" data-hands="off" data-testid="forget-players" @click="forgetAll">
              {{ FORGET[forget] }}
            </button>
            <span class="small"
              >Names, photos, body limits, goals and every score list, in all games.{{
                studio.on ? ' The names of a studio are deleted at its desk, under Privacy.' : ''
              }}</span
            >
          </div>
        </div>
      </template>
    </div>
    <footer>
      <p>
        Camera pictures stay on your own devices. A phone that cannot follow your moves itself sends
        its video to the game screen, and nowhere else.
      </p>
      <p v-if="version" data-testid="version">Version {{ version }}</p>
    </footer>
    <PhoneCameraPanel v-if="phoneCode" :link="link" closable @close="phoneCode = false" />
  </main>
</template>

<style scoped src="./settings.css"></style>
<style scoped>
.small {
  font-size: max(0.82em, 2.6vmin);
}
/* Asked for the camera: its row is marked, also where it has no button of its own. */
.asked .name {
  color: #ffd23f;
}
.list {
  gap: clamp(0.5rem, 1.6vh, 1.5rem);
}
</style>
