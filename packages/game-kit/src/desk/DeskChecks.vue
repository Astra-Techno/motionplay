<script setup lang="ts">
/** Is everything well, who did what, and copies of it all. */
import { computed, ref, shallowRef, watch } from 'vue';
import { lastDiagnostics } from '../diag/collector';
import { dayOf } from '../exhibition/tally';
import { chargesCsv, roundsCsv, sessionsCsv } from '../venue/csv';
import { stationName } from '../venue/settings';
import { exportDays, importDays } from '../venue/transfer';
import type { DeskEvent } from '../venue/types';
import { spanOf, type Period } from './period';
import PeriodPick from './PeriodPick.vue';
import { canSaveFiles, saveText } from './save';
import { eventWords } from './trail';
import { useDesk } from './useDesk';
import { dateOf, timeOf, w } from './words';

const { desk, state, settings, now, owner, seesMoney, access, say, view } = useDesk();
const period = ref<Period>({ kind: 'day', at: now.value });
const day = computed(() => dayOf(period.value.at));

// ---- The trail, a day at a time.
const trail = shallowRef<readonly DeskEvent[]>([]);
const reading = ref(false);
const many = ref(40);
watch(
  [day, state],
  async ([d]) => {
    reading.value = true;
    try {
      const got = await desk.trail(d);
      if (d === day.value) trail.value = [...got].reverse();
    } catch (error) {
      console.error('[desk] trail', error);
      say(w('The record could not be read.'), true);
    } finally {
      reading.value = false;
    }
  },
  { immediate: true },
);

const STORAGE = {
  native: 'In the app’s own storage, written to the disk before every answer.',
  indexeddb:
    'In this browser’s database. Clearing the browser’s data deletes it: save a copy often.',
  memory: 'NOWHERE. This browser keeps nothing; everything is lost when the page closes.',
} as const;
const roomLeft = computed(() => {
  const r = desk.room.value;
  if (!r) return w('not known');
  return w('{n} % used of {most} MB', {
    n: Math.round((100 * r.used) / r.most),
    most: Math.round(r.most / 1048576),
  });
});
const whole = ref('');
async function check(): Promise<void> {
  whole.value = w('Looking…');
  const bad = await desk.verify();
  whole.value =
    bad === null
      ? w('The record is whole: every entry follows from the one before.')
      : w('Entry {n} does not follow from the one before. Keep a copy and ask for help.', {
          n: bad,
        });
}

// ---- Files.
const name = (id: string): string => stationName(settings, id);
const label = (): string => (period.value.kind === 'day' ? day.value : day.value.slice(0, 7));
async function keep(file: string, content: string, mime: string): Promise<void> {
  const saved = await saveText(file, content, mime);
  if (saved.ok) say(w('{file} is saved ({where}).', { file, where: saved.where ?? '' }));
  else
    say(
      canSaveFiles()
        ? w('{file} could not be saved.', { file })
        : w('This version of the app can’t save files yet. Update the app, or use a browser.'),
      true,
    );
}
const TABLES = { sessions: sessionsCsv, payments: chargesCsv, rounds: roundsCsv } as const;
async function table(kind: keyof typeof TABLES): Promise<void> {
  const span = spanOf(period.value);
  const file = `${kind}-${label()}.csv`;
  await desk.reach(span);
  await keep(file, TABLES[kind](state.value, span, name), 'text/csv;charset=utf-8');
}
async function copy(): Promise<void> {
  const { from, to } = spanOf(period.value);
  const file = await exportDays(desk, from, to);
  await keep(file.name, file.text, 'application/json');
}
async function add(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const text = await file.text();
  input.value = '';
  const answer = await importDays(desk, text, access.who.value);
  if (!answer.ok)
    say(
      answer.why === 'not_saved'
        ? w(
            'The file could not be taken in completely. Nothing is counted twice: please try it again.',
          )
        : w('This is not a copy made by the desk.'),
      true,
    );
  else if (answer.events)
    say(w('{n} entries of {station} were added.', { n: answer.events, station: answer.station }));
  else say(w('Everything in this file was here already.'));
}
const live = (): void => {
  const d = lastDiagnostics();
  if (d) void keep('diagnostics.json', JSON.stringify(d, null, 2), 'application/json');
  else
    say(
      w('Open a game in this window first: its numbers stay until the next game or a restart.'),
      true,
    );
};
</script>

<template>
  <section class="panel" data-testid="checks-device">
    <h2>{{ w('This station') }}</h2>
    <dl class="pairs">
      <div>
        <dt>{{ w('The desk’s record') }}</dt>
        <dd>{{ desk.storage() ? w(STORAGE[desk.storage()!]) : w('can’t be read') }}</dd>
      </div>
      <div>
        <dt>{{ w('Room for the record') }}</dt>
        <dd data-testid="checks-room">{{ roomLeft }}</dd>
      </div>
      <div>
        <dt>{{ w('App') }}</dt>
        <dd>{{ view.station.app || w('test version') }}</dd>
      </div>
      <div v-if="view.warnings.length">
        <dt>{{ w('Look at this') }}</dt>
        <dd>{{ view.warnings.join(' · ') }}</dd>
      </div>
    </dl>
    <p v-if="whole" role="status" data-testid="checks-whole">{{ whole }}</p>
    <div class="chips" data-row>
      <button type="button" data-testid="checks-verify" @click="check">
        {{ w('Check the record') }}
      </button>
      <button type="button" @click="live">{{ w('Save the game’s numbers') }}</button>
    </div>
  </section>

  <PeriodPick v-model="period" />
  <section v-if="seesMoney" class="panel" data-testid="checks-files">
    <h2>{{ w('Files') }}</h2>
    <p class="small">{{ w('For the day or month chosen above. Tables open in Excel.') }}</p>
    <div class="chips" data-row>
      <button type="button" data-testid="csv-sessions" @click="table('sessions')">
        {{ w('Sessions table') }}
      </button>
      <button type="button" data-testid="csv-payments" @click="table('payments')">
        {{ w('Payments table') }}
      </button>
      <button type="button" data-testid="csv-rounds" @click="table('rounds')">
        {{ w('Rounds table') }}
      </button>
    </div>
    <template v-if="owner">
      <p class="small">
        {{
          w(
            'A copy can be added on another computer, to see several stations together. It holds no names of players.',
          )
        }}
      </p>
      <div class="chips" data-row>
        <button type="button" data-testid="copy-save" @click="copy">{{ w('Save a copy') }}</button>
        <label class="file">
          <span>{{ w('Add another station’s copy') }}</span>
          <input
            type="file"
            accept="application/json,.json"
            :aria-label="w('Add another station’s copy')"
            data-testid="copy-add"
            @change="add"
          />
        </label>
      </div>
    </template>
  </section>

  <section class="panel" data-testid="checks-trail">
    <h2>{{ w('Who did what on {day}', { day: dateOf(period.at) }) }}</h2>
    <p v-if="!trail.length">
      {{ reading ? w('Reading…') : w('Nothing is written down for this day.') }}
    </p>
    <ol class="trail">
      <li v-for="e in trail.slice(0, many)" :key="e.id">
        <time>{{ timeOf(e.at) }}</time>
        <span>{{ eventWords(e, state, seesMoney) }}</span>
        <small>{{
          e.by.split(':')[1] ?? (e.by === 'visitor' ? w('somebody without a PIN') : w('by itself'))
        }}</small>
      </li>
    </ol>
    <div v-if="trail.length > many" data-row>
      <button type="button" @click="many += 100">
        {{ w('Show more ({n})', { n: trail.length - many }) }}
      </button>
    </div>
  </section>
</template>
