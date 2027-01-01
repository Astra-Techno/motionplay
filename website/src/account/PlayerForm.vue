<script setup lang="ts">
/**
 * A new player, or one that is changed. Nothing here says who somebody is. The server can also keep a
 * language, a difficulty and aids; they are not asked for as long as no game reads them.
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useSite } from '../site';
import { ageGroups, avatars, type AccountError, type Player, type PlayerAnswers } from './api';
import { accountWords, problemIn } from './words';

const props = defineProps<{ player?: Player; busy: boolean; problem: AccountError | null }>();
const emit = defineEmits<{ save: [answers: PlayerAnswers]; cancel: [] }>();
const t = useSite().words(accountWords);
const p = props.player;
const a = reactive<PlayerAnswers>({
  name: p?.name ?? '',
  avatar: p?.avatar ?? 'fox',
  ageGroup: p?.ageGroup ?? null,
});
const nick = ref<HTMLInputElement | null>(null);
const empty = ref(false);
const fault = computed(() =>
  empty.value ? t.value.problem.required! : props.problem ? problemIn(t.value, props.problem) : '',
);
const focus = () => nick.value?.focus();
onMounted(focus);
watch(fault, (f) => f && void nextTick(focus));

function save() {
  const name = a.name.trim();
  empty.value = !name;
  if (name) emit('save', { ...a, name });
}
</script>

<template>
  <form
    class="form player"
    novalidate
    data-testid="player-form"
    @submit.prevent="save"
    @keydown.esc.stop="emit('cancel')"
  >
    <div class="field">
      <label for="player-name">{{ t.players.nick }}</label>
      <input
        id="player-name"
        ref="nick"
        v-model="a.name"
        autocomplete="off"
        maxlength="20"
        required
        :aria-invalid="Boolean(fault)"
        :aria-describedby="fault ? 'player-fault player-name-note' : 'player-name-note'"
        @input="empty = false"
      />
      <p v-if="fault" id="player-fault" class="fault" role="alert">{{ fault }}</p>
      <p id="player-name-note" class="small">{{ t.players.nickNote }}</p>
    </div>
    <div class="field">
      <label for="player-avatar">{{ t.players.avatar }}</label>
      <select id="player-avatar" v-model="a.avatar">
        <option v-for="x in avatars" :key="x" :value="x">{{ t.players.avatars[x] }}</option>
      </select>
    </div>
    <div class="field">
      <label for="player-age">{{ t.players.age }}</label>
      <select id="player-age" v-model="a.ageGroup" aria-describedby="player-age-note">
        <option :value="null">{{ t.players.notSaid }}</option>
        <option v-for="g in ageGroups" :key="g" :value="g">{{ t.players.ages[g] }}</option>
      </select>
      <p id="player-age-note" class="small">{{ t.players.ageNote }}</p>
    </div>
    <div class="ways">
      <button class="btn" type="submit" :aria-disabled="busy">
        {{ busy ? t.saving : t.save }}
      </button>
      <button class="link quiet-link" type="button" @click="emit('cancel')">{{ t.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.player {
  padding-block: 12px;
}
</style>
