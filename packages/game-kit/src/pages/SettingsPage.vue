<script setup lang="ts">
/** Settings of this device: camera, picture, sound, the tracking test and the exhibition mode. */
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppInfo } from '../game/registry';
import { readMuted, saveMuted } from '../game/sounds';
import { vFitScreen } from '../composables/fitScreen';
import { useCameraState } from '../composables/useCameraState';
import { useRemoteRows } from '../composables/useRemoteRows';
import { showTrackingTest, trackingTestShown } from '../composables/useTrackingTest';
import { accountsShown, lookForAccounts } from '../account/door';
import { exhibition } from '../exhibition/store';
import { isNativeApp } from '../input/nativeApp';
import { setupRoute } from '../input/cameraSource';
import {
  loadGraphicsMode,
  resolveGraphics,
  saveGraphicsMode,
  type GraphicsMode,
} from '../stage/graphics';
import { askUpdate, useUpdate } from '../update/store';
import { updateNotice } from '../update/words';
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
const motiLanguage = computed({
  get: () => voiceSettings.language,
  set: (v) => void (voiceSettings.language = v),
});
const subtitles = computed({
  get: () => voiceSettings.subtitles,
  set: (v: boolean) => void (voiceSettings.subtitles = v),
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

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, {
  active: () => !phoneCode.value,
  enterPresses: () => true,
});
onMounted(() => {
  remote.focusPrimary();
  askUpdate('look');
  void lookForAccounts();
});
</script>

<template>
  <main ref="root" v-fit-screen class="settings-page menu-page" data-testid="settings">
    <MenuBackdrop />
    <header data-row>
      <h1>Settings</h1>
      <RouterLink class="done" to="/" data-testid="settings-done" data-primary>Done</RouterLink>
    </header>
    <div class="list">
      <div class="line">
        <span class="name">Camera</span>
        <div class="value" data-row>
          <span data-testid="settings-camera">{{ camera.text }}</span>
          <button v-if="link" type="button" data-testid="show-code" @click="showCode">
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
        v-model="motiLanguage"
        label="Moti speaks"
        testid="moti-language"
        :options="[
          { value: 'ta', label: 'தமிழ்', testid: 'moti-ta' },
          { value: 'en', label: 'English', testid: 'moti-en' },
        ]"
      />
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
        v-model="subtitles"
        label="Show Moti's words"
        testid="subtitles"
        :options="ON_OFF"
      />
      <OptionRow
        v-model="test"
        label="Tracking test numbers"
        testid="tracking-setting"
        note="Shows how fast the camera, the body model and the picture are, over every game."
        :options="ON_OFF"
      />
      <div class="line">
        <span class="name">Exhibition</span>
        <div class="value" data-row>
          <span>{{ exhibition.on ? 'On' : 'Off' }}</span>
          <RouterLink to="/exhibition">Set it up</RouterLink>
        </div>
      </div>
      <div v-if="accountsShown" class="line" data-testid="settings-account">
        <span class="name">Account</span>
        <div class="value" data-row>
          <RouterLink to="/account">Account and players</RouterLink>
          <RouterLink to="/account/privacy">Privacy</RouterLink>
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
    </div>
    <footer>
      <p>Camera pictures stay on this device. No video is sent anywhere.</p>
      <p v-if="version" data-testid="version">Version {{ version }}</p>
    </footer>
    <PhoneCameraPanel v-if="phoneCode" :link="link" closable @close="phoneCode = false" />
  </main>
</template>

<style scoped src="./settings.css"></style>
