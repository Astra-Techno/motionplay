<script setup lang="ts">
/** Who may use the desk: names, roles and PINs. Only the owner sees this. */
import { ref } from 'vue';
import type { PinProblem } from '../venue/access';
import type { Role } from '../venue/types';
import DeskAsk from './DeskAsk.vue';
import PinPad from './PinPad.vue';
import { useDesk } from './useDesk';
import { w } from './words';

const { access, say } = useDesk();
interface Member {
  readonly id?: string;
  name: string;
  role: Role;
}
const member = ref<Member | null>(null);
const trouble = ref('');
const WORDS: Readonly<Record<PinProblem, string>> = {
  too_short: 'Please use 4 to 8 digits.',
  too_simple: 'That one is too easy to guess.',
  taken: 'Somebody else uses this PIN.',
  no_name: 'Please write a name first.',
  not_allowed: 'This is not possible: one owner must always stay.',
  not_kept: 'The device could not remember it.',
};
const open = (m: Member): void => {
  trouble.value = '';
  member.value = { ...m };
};
async function save(pin: string): Promise<void> {
  if (!member.value) return;
  const problem = await access.setPin(member.value, pin);
  if (problem) return void (trouble.value = w(WORDS[problem]));
  say(w('The PIN of {name} is set.', { name: member.value.name }));
  member.value = null;
}
const sure = ref('');
function remove(id: string): void {
  if (sure.value !== id) return void (sure.value = id);
  sure.value = '';
  const problem = access.remove(id);
  if (problem) say(w(WORDS[problem]), true);
}
</script>

<template>
  <ul class="rows" data-testid="staff">
    <li v-for="m in access.staff.value" :key="m.id">
      <span class="grow"
        ><b>{{ m.name }}</b
        ><small>{{ m.role === 'owner' ? w('Owner') : w('Operator') }}</small></span
      >
      <span class="chips" data-row>
        <button type="button" @click="open(m)">{{ w('New PIN') }}</button>
        <button type="button" @click="remove(m.id)">
          {{ sure === m.id ? w('Press again to remove') : w('Remove') }}
        </button>
      </span>
    </li>
  </ul>
  <div data-row>
    <button type="button" data-testid="staff-add" @click="open({ name: '', role: 'operator' })">
      {{ w('Add a member of staff') }}
    </button>
  </div>
  <DeskAsk
    v-if="member"
    :title="w('PIN for the desk')"
    testid="staff-dialog"
    @close="member = null"
  >
    <div class="staff-form">
      <div>
        <div class="field">
          <label class="label" for="staff-name">{{ w('Short name') }}</label>
          <div data-row>
            <input
              id="staff-name"
              v-model="member.name"
              type="text"
              maxlength="16"
              autocomplete="off"
              data-testid="staff-name"
            />
          </div>
        </div>
        <div class="chips" data-row role="group" :aria-label="w('Role')">
          <button
            type="button"
            :aria-pressed="member.role === 'operator'"
            @click="member.role = 'operator'"
          >
            {{ w('Operator') }}
          </button>
          <button
            type="button"
            :aria-pressed="member.role === 'owner'"
            @click="member.role = 'owner'"
          >
            {{ w('Owner') }}
          </button>
        </div>
        <p class="small">
          {{
            w(
              'An operator runs sessions and the queue and confirms payments. An owner sees and sets everything.',
            )
          }}
        </p>
        <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p>
      </div>
      <PinPad :label="w('PIN: 4 to 8 digits')" :button="w('Save')" @pin="save" />
    </div>
  </DeskAsk>
</template>

<style scoped>
.staff-form {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
  justify-content: center;
}
.staff-form > div:first-child {
  display: grid;
  flex: 1 1 16rem;
  gap: 0.8rem;
  align-content: center;
}
</style>
