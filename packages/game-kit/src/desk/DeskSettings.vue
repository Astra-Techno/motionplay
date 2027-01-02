<script setup lang="ts">
/** What the owner decides. Every change is kept at once and stands in the trail. */
import { computed, ref } from 'vue';
import { changeExhibition, exhibition } from '../exhibition/store';
import { useAppInfo } from '../game/registry';
import { pictureToLogo } from '../pages/logo';
import OptionRow from '../pages/OptionRow.vue';
import { MOST_PACKAGES, upiIdOk, type StudioSettings } from '../venue/settings';
import type { SessionPackage } from '../venue/types';
import { voiceSettings } from '../voice/settings';
import KeptInput from './KeptInput.vue';
import OperatorPhone from '../venue/OperatorPhone.vue';
import DeskStaff from './DeskStaff.vue';
import { useDesk } from './useDesk';
import { rupees, toPaise, w } from './words';

const { settings, set, desk, access, say, state } = useDesk();
const games = useAppInfo().games;
const on = <K extends keyof StudioSettings>(key: K) =>
  computed({
    get: () => settings[key] as StudioSettings[K],
    set: (value) => set({ [key]: value } as Partial<StudioSettings>),
  });
const studioOn = on('on');
const queueOn = on('queueOn');
const leaderboardOn = on('leaderboardOn');
const dayChallengeOn = on('dayChallengeOn');
const aliasesOn = on('aliasesOn');
const visitCodesOn = on('visitCodesOn');
const childRecordings = on('childRecordings');
const operatorsSeeMoney = on('operatorsSeeMoney');
const discounts = on('discounts');
const musicVolume = on('musicVolume');
const quietMinutes = on('quietMinutes');
const forgetDays = on('forgetDays');
const moti = computed({
  get: () => voiceSettings.volume,
  set: (value) => void (voiceSettings.volume = value),
});
const talk = computed({
  get: () => voiceSettings.talk,
  set: (value) => void (voiceSettings.talk = value),
});
/** These two belong to the show on the big screen, and are kept with its settings. */
const shown = (key: 'freePlay' | 'showPrices') =>
  computed({ get: () => exhibition[key], set: (value) => changeExhibition({ [key]: value }) });
const freePlay = shown('freePlay');
const showPrices = shown('showPrices');
const YES_NO = [
  { value: true, label: w('Yes') },
  { value: false, label: w('No') },
];
// ---- Packages.
const packages = computed(() => settings.packages);
const edit = (id: string, change: Partial<SessionPackage>): void =>
  set({ packages: packages.value.map((p) => ({ ...p, ...(p.id === id ? change : {}) })) });
function price(p: SessionPackage, text: string): void {
  const paise = text === '' ? 0 : toPaise(text);
  if (paise === null) say(w('“{text}” is no amount in rupees.', { text }), true);
  else edit(p.id, { pricePaise: paise });
}
function minutes(p: SessionPackage, text: string): void {
  const n = text === '' ? null : Number(text);
  if (n !== null && !(Number.isInteger(n) && n >= 1 && n <= 600))
    say(w('Please write whole minutes, from 1 to 600, or nothing for no limit.'), true);
  else edit(p.id, { minutes: n });
}
function add(demo: boolean): void {
  const id = `p${Date.now().toString(36)}`;
  const name = demo ? w('Free demonstration') : w('New package');
  set({
    packages: [
      ...packages.value.map((p) => ({ ...p })),
      { id, name, minutes: demo ? 3 : 15, pricePaise: 0, demo, active: true },
    ],
  });
}

function code(text: string): void {
  const next = text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  if (next) set({ stationCode: next });
}
function upi(id: string): void {
  if (id && !upiIdOk(id)) say(w('This is no UPI id. It looks like name@bank.'), true);
  else set({ upiId: id });
}
function limit(text: string): void {
  const paise = text === '' ? 0 : toPaise(text);
  if (paise === null) say(w('That is no amount in rupees.'), true);
  else set({ refundLimitPaise: paise });
}
async function onLogo(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const made = await pictureToLogo(file);
  if ('logo' in made) changeExhibition({ logo: made.logo });
  else say(w('This picture could not be used. Try a smaller PNG or JPG.'), true);
}
const offered = (id: string): boolean => !settings.games.length || settings.games.includes(id);
function toggleGame(id: string): void {
  const all = games.map((g) => g.id);
  const next = all.filter((g) => (g === id ? !offered(g) : offered(g)));
  if (!next.length) return say(w('One game has to stay.'), true);
  set({ games: next.length === all.length ? [] : next });
}

// ---- Forgetting.
const sure = ref(false);
async function forget(): Promise<void> {
  if (!sure.value) return void (sure.value = true);
  sure.value = false;
  await desk.forget(Date.now() + 86_400_000, true, access.who.value);
  say(w('Every name, greeting and visit code is deleted. The numbers stay.'));
}
const visitCode = ref('');
async function forgetOne(): Promise<void> {
  const one = visitCode.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const known =
    state.value.firstVisits?.has(one) ||
    [...state.value.sessions.values()].some((s) => s.visitCode === one);
  if (!one || !known) return say(w('This code is not known here.'), true);
  await desk.forgetVisitCode(one, access.who.value);
  visitCode.value = '';
  say(w('Everything kept under this code is deleted.'));
}
</script>

<template>
  <section class="panel" data-testid="settings-mode">
    <OptionRow
      v-model="studioOn"
      :label="w('Studio mode')"
      testid="studio-on"
      :note="
        w(
          'While it is on, visitors see only the games. Home, settings and this desk ask for a PIN. Hold the top left corner of the screen for 3 seconds to come back here.',
        )
      "
      :options="[
        { value: true, label: w('On') },
        { value: false, label: w('Off') },
      ]"
    />
  </section>

  <section class="panel" data-testid="settings-packages">
    <h2>{{ w('Packages and prices') }}</h2>
    <p class="small">
      {{
        w(
          'A package without a price can’t be sold. Your prices, in rupees, with every tax in them.',
        )
      }}
    </p>
    <ul class="rows packages">
      <li v-for="p in packages" :key="p.id" :data-testid="`edit-${p.id}`">
        <div class="package" data-row>
          <KeptInput
            maxlength="40"
            :value="p.name"
            :aria-label="w('Name of the package')"
            :keep="(t) => edit(p.id, { name: t || p.name })"
          />
          <label>
            <KeptInput
              inputmode="numeric"
              maxlength="3"
              :value="p.minutes ?? ''"
              :placeholder="w('no limit')"
              :aria-label="w('Minutes of {name}', { name: p.name })"
              :keep="(t) => minutes(p, t)"
            />{{ w('min') }}
          </label>
          <span v-if="p.demo" class="free">{{ w('free') }}</span>
          <label v-else>
            ₹<KeptInput
              inputmode="decimal"
              maxlength="9"
              :value="p.pricePaise ? p.pricePaise / 100 : ''"
              :placeholder="w('price')"
              :aria-label="w('Price of {name} in rupees', { name: p.name })"
              :data-testid="`price-${p.id}`"
              :keep="(t) => price(p, t)"
            />
          </label>
          <button type="button" :aria-pressed="p.active" @click="edit(p.id, { active: !p.active })">
            {{ p.active ? w('Offered') : w('Hidden') }}
          </button>
        </div>
      </li>
    </ul>
    <div class="chips" data-row>
      <button
        type="button"
        :disabled="packages.length >= MOST_PACKAGES"
        data-testid="package-add"
        @click="add(false)"
      >
        {{ w('Add a package') }}
      </button>
      <button type="button" :disabled="packages.length >= MOST_PACKAGES" @click="add(true)">
        {{ w('Add a demonstration') }}
      </button>
    </div>
  </section>

  <section class="panel">
    <h2>{{ w('The studio') }}</h2>
    <div class="grid">
      <label class="field"
        ><span class="label">{{ w('Name of the studio') }}</span>
        <span data-row
          ><KeptInput
            maxlength="60"
            :value="settings.studioName"
            data-testid="studio-name"
            :keep="(t) => set({ studioName: t })"
        /></span>
      </label>
      <label class="field"
        ><span class="label">{{ w('Name of this station') }}</span>
        <span data-row
          ><KeptInput
            maxlength="30"
            :value="settings.stationName"
            data-testid="station-name"
            :keep="(t) => set({ stationName: t || settings.stationName })"
        /></span>
      </label>
      <label class="field"
        ><span class="label">{{ w('Letters in front of its receipts') }}</span>
        <span data-row
          ><KeptInput
            maxlength="6"
            :value="settings.stationCode"
            :disabled="state.lastReceipt > 0"
            data-testid="station-code"
            :keep="code"
        /></span>
        <small>{{
          state.lastReceipt > 0
            ? w('Fixed since the first receipt.')
            : w(
                'Each station needs its own, such as S1 and S2. It can’t be changed after the first receipt.',
              )
        }}</small>
      </label>
      <label class="field"
        ><span class="label">{{ w('UPI id of the studio') }}</span>
        <span data-row
          ><KeptInput
            maxlength="100"
            placeholder="name@bank"
            :value="settings.upiId"
            data-testid="upi-id"
            :keep="upi"
        /></span>
      </label>
      <label class="field"
        ><span class="label">{{ w('Lines on top of the receipt (address, phone)') }}</span>
        <span data-row>
          <KeptInput
            lines
            maxlength="300"
            :value="settings.receiptHeader"
            :keep="(t) => set({ receiptHeader: t })"
          />
        </span>
      </label>
      <label class="field"
        ><span class="label">{{ w('GST number, if you have one') }}</span>
        <span data-row
          ><KeptInput
            maxlength="20"
            :value="settings.gstNumber"
            :keep="(t) => set({ gstNumber: t })"
        /></span>
      </label>
      <div class="field">
        <span class="label">{{ w('Logo') }}</span>
        <div class="chips" data-row>
          <label class="file">
            <img v-if="exhibition.logo" :src="exhibition.logo" :alt="w('Logo')" />
            <span v-else>{{ w('Choose a picture') }}</span>
            <input type="file" accept="image/*" :aria-label="w('Logo')" @change="onLogo" />
          </label>
          <button v-if="exhibition.logo" type="button" @click="changeExhibition({ logo: null })">
            {{ w('Remove') }}
          </button>
        </div>
      </div>
    </div>
  </section>

  <section class="panel">
    <h2>{{ w('Who may do what') }}</h2>
    <DeskStaff />
    <OptionRow
      v-model="discounts"
      :label="w('Discounts and free sessions')"
      testid="discounts"
      :options="[
        { value: 'owner', label: w('Owner only') },
        { value: 'everyone', label: w('All staff') },
        { value: 'nobody', label: w('Nobody') },
      ]"
    />
    <label class="field"
      ><span class="label">{{ w('An operator may give back, of one payment, at most') }}</span>
      <span class="chips" data-row
        >₹
        <KeptInput
          inputmode="decimal"
          maxlength="9"
          :value="settings.refundLimitPaise / 100"
          data-testid="refund-limit"
          :keep="limit"
      /></span>
      <small>{{
        settings.refundLimitPaise
          ? w('Above {amount} only the owner.', { amount: rupees(settings.refundLimitPaise) })
          : w('0: only the owner gives money back.')
      }}</small>
    </label>
    <OptionRow
      v-model="operatorsSeeMoney"
      :label="w('Operators see the totals')"
      testid="operators-money"
      :options="YES_NO"
    />
    <OptionRow
      v-model="quietMinutes"
      :label="w('Sign out after')"
      :options="[2, 5, 10, 20].map((n) => ({ value: n, label: w('{n} min', { n }) }))"
    />
  </section>

  <section class="panel">
    <h2>{{ w('Games and sound') }}</h2>
    <div class="chips" data-row role="group" :aria-label="w('Games offered')">
      <button
        v-for="g in games"
        :key="g.id"
        type="button"
        :aria-pressed="offered(g.id)"
        :data-testid="`offer-${g.id}`"
        @click="toggleGame(g.id)"
      >
        {{ g.title }}
      </button>
    </div>
    <OptionRow
      v-model="musicVolume"
      :label="w('Music and sounds')"
      :options="[
        { value: 1, label: w('Loud') },
        { value: 0.5, label: w('Medium') },
        { value: 0.2, label: w('Soft') },
        { value: 0, label: w('Off') },
      ]"
    />
    <OptionRow
      v-model="moti"
      :label="w('Moti’s voice')"
      :options="[
        { value: 1, label: w('Loud') },
        { value: 0.5, label: w('Soft') },
        { value: 0, label: w('Off') },
      ]"
    />
    <OptionRow
      v-model="talk"
      :label="w('Moti talks')"
      testid="desk-talk"
      :note="w('Warnings, the end of the time and the thank-you are always said.')"
      :options="[
        { value: 'much', label: w('Much') },
        { value: 'normal', label: w('Normal') },
        { value: 'little', label: w('Little') },
        { value: 'off', label: w('Only what must be') },
      ]"
    />
    <OptionRow
      v-model="freePlay"
      :label="w('Free play while nobody has a session')"
      testid="desk-free-play"
      :note="w('Anybody may try a game for a few minutes. It is never counted as a session.')"
      :options="YES_NO"
    />
    <OptionRow
      v-model="showPrices"
      :label="w('Prices on the big screen')"
      testid="desk-show-prices"
      :options="YES_NO"
    />
    <OptionRow v-model="queueOn" :label="w('Queue')" :options="YES_NO" />
    <OptionRow v-model="leaderboardOn" :label="w('Score lists on the screen')" :options="YES_NO" />
    <OptionRow
      v-model="dayChallengeOn"
      testid="desk-day-challenge"
      :label="w('Challenge of the day on the screen')"
      :options="YES_NO"
    />
  </section>

  <OperatorPhone />

  <section class="panel" data-testid="settings-privacy">
    <h2>{{ w('Privacy') }}</h2>
    <OptionRow
      v-model="aliasesOn"
      :label="w('Made-up names')"
      :note="w('Ask players for a made-up name, never their real one.')"
      :options="YES_NO"
    />
    <OptionRow
      v-model="forgetDays"
      :label="w('Delete names after')"
      :options="[
        { value: 1, label: w('1 day') },
        { value: 7, label: w('7 days') },
        { value: 30, label: w('30 days') },
        { value: 90, label: w('90 days') },
      ]"
    />
    <OptionRow
      v-model="visitCodesOn"
      :label="w('Visit codes')"
      testid="visit-codes"
      :note="w('A code that finds a player’s earlier visits. Only after their own yes.')"
      :options="YES_NO"
    />
    <div v-if="visitCodesOn" class="chips" data-row>
      <input
        v-model="visitCode"
        type="text"
        maxlength="8"
        autocomplete="off"
        :placeholder="w('Visit code')"
        :aria-label="w('Visit code')"
      />
      <button type="button" @click="forgetOne">{{ w('Forget this player') }}</button>
    </div>
    <OptionRow
      v-model="childRecordings"
      :label="w('Recordings of children')"
      :note="w('Leave this off unless you ask a parent every time, before you record.')"
      :options="YES_NO"
    />
    <div data-row>
      <button type="button" class="danger" data-testid="forget-all" @click="forget">
        {{ sure ? w('Press again: every name and code, for good') : w('Delete all names now') }}
      </button>
    </div>
  </section>
</template>
