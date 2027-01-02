/** True while the microphone is open: the games step back, and nobody of ours speaks into it. */
import { ref } from 'vue';

export const earsOpen = ref(false);
