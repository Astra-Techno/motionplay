<script setup lang="ts">
/** The devices of this account: give one a name people know, or sign one out from here. */
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue';
import { RouterLink } from 'vue-router';
import type { Device } from '../../account/account';
import { useAccountPage } from '../../account/useAccountPage';
import { vFitScreen } from '../../composables/fitScreen';
import MenuBackdrop from '../MenuBackdrop.vue';

const { account, root, remote, lang, t, working, trouble, run } = useAccountPage(true);
const devices = shallowRef<readonly Device[] | null>(null);
const loading = ref(true);
async function load(): Promise<void> {
  loading.value = true;
  devices.value = await account.devices();
  loading.value = false;
}
onMounted(load);

/** The one that gets a new name, and the one that a second press signs out. */
const naming = ref('');
const name = ref('');
const sure = ref('');
function rename(d: Device): void {
  sure.value = '';
  naming.value = d.id;
  name.value = d.name;
  void nextTick(() =>
    root.value?.querySelector<HTMLElement>('[data-testid="device-name"]')?.focus(),
  );
}
async function save(): Promise<void> {
  const to = name.value.trim();
  if (!to || !(await run(() => account.renameDevice(naming.value, to)))) return;
  naming.value = '';
  await load();
  remote.focusPrimary();
}
async function signOut(d: Device): Promise<void> {
  if (sure.value !== d.id) {
    sure.value = d.id;
    return;
  }
  sure.value = '';
  if (d.current) await run(() => account.signOut(false));
  else if (await run(() => account.dropDevice(d.id))) await load();
}
const day = computed(
  () => new Intl.DateTimeFormat(lang.value === 'ta' ? 'ta-IN' : 'en-IN', { dateStyle: 'medium' }),
);
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page"
    :lang="lang"
    data-testid="devices"
  >
    <MenuBackdrop />
    <header data-row>
      <h1>{{ t('devices') }}</h1>
      <RouterLink to="/account" class="done" data-primary data-testid="devices-done">
        {{ t('back') }}
      </RouterLink>
    </header>
    <div class="list">
      <p v-if="!loading && devices === null" class="trouble" role="alert">{{ t('noDevices') }}</p>
      <div v-for="d in devices ?? []" :key="d.id" class="line device" data-testid="device">
        <form v-if="naming === d.id" class="value" data-row @submit.prevent="save">
          <input
            v-model="name"
            type="text"
            maxlength="60"
            autocomplete="off"
            enterkeyhint="done"
            :aria-label="t('deviceName')"
            data-testid="device-name"
          />
          <button type="submit" :aria-disabled="working" data-testid="device-save">
            {{ t('save') }}
          </button>
          <button type="button" @click="naming = ''">{{ t('back') }}</button>
        </form>
        <template v-else>
          <p class="what">
            <strong>{{ d.name || d.os || '?' }}</strong>
            <small>
              {{
                d.current
                  ? t('thisDevice')
                  : !d.signedIn
                    ? t('outAlready')
                    : d.lastSeenAt
                      ? t('lastSeen', { day: day.format(d.lastSeenAt) })
                      : ''
              }}
            </small>
          </p>
          <div class="value" data-row>
            <button type="button" data-testid="device-rename" @click="rename(d)">
              {{ t('rename') }}
            </button>
            <button
              type="button"
              :class="{ sure: sure === d.id }"
              :aria-disabled="working"
              data-testid="device-out"
              @click="signOut(d)"
            >
              {{ sure === d.id ? `${t('signOutDevice')}?` : t('signOutDevice') }}
            </button>
          </div>
        </template>
      </div>
      <p v-if="trouble" class="trouble" role="alert">{{ trouble }}</p>
    </div>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
<style scoped>
.list {
  width: min(100%, 64rem);
}
.device {
  grid-template-columns: minmax(8rem, 1fr) auto;
}
.device form {
  grid-column: 1 / -1;
}
.what {
  display: grid;
  margin: 0;
  line-height: 1.2;
}
.what strong {
  overflow-wrap: anywhere;
}
.what small {
  opacity: 0.85;
}
.value button.sure {
  color: #2a0410;
  background: #ff9aa6;
}
@media (max-width: 30rem) {
  .device {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
