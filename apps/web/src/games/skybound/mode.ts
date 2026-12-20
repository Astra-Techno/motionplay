import { ref } from 'vue';

/** Chosen on the title or end screen; read by the game when a run starts. */
export const practice = ref(false);
/** Easy run: a few slow, well-spaced obstacles. Practice and easy are never on together. */
export const easy = ref(false);
