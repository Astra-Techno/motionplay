<script setup lang="ts">
/** The picture of the game chosen in the menu, dimmed, behind the menu's other pages. */
import { computed } from 'vue';
import { useAppInfo } from '../game/registry';
import { wornColour } from '../progress/store';
const { games } = useAppInfo();
/** The player's own menu colour, if they chose one (progress/extras.ts). */
const tint = computed(() => wornColour('menu'));
let id: string | null = null;
try {
  id = sessionStorage.getItem('motionplay.menuGame.v1');
} catch {
  /* storage blocked */
}
const cover = (games.find((g) => g.id === id) ?? games[0])?.cover;
</script>

<template>
  <img v-if="cover" class="menu-backdrop" :src="cover" alt="" data-fit-ignore />
  <div
    class="menu-shade full deep"
    :style="tint ? { background: `${tint}d9` } : undefined"
    aria-hidden="true"
    data-fit-ignore
  ></div>
</template>

<style scoped>
.deep {
  background: rgb(8 6 32 / 0.8);
}
</style>
