<script setup lang="ts">
/**
 * The desk's part for the operator's phone: the switch, the code to scan and the phones that are
 * paired. The desk's page shows it to the owner (`useConsole`, venue/console.ts).
 */
import { computed } from 'vue';
import { useQrDataUrl } from '../composables/useQrDataUrl';
import type { ConsoleBridge } from './consoleBridge';

const { bridge, allowed } = defineProps<{ bridge: ConsoleBridge; allowed: boolean }>();
const s = bridge.status;
const qr = useQrDataUrl(() => s.url, 420);
/** Without the secret: for a phone whose camera reads no codes there is no other way in. */
const address = computed(() => (s.url ? new URL(s.url).host : ''));
const since = (at: number): string =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function words(p: ConsoleBridge['status']['phones'][number]): string {
  const who = bridge.who(p.id);
  return ` since ${since(p.since)}${who ? `, ${who.name} signed in` : ''}`;
}
</script>

<template>
  <section class="console" data-testid="console-panel">
    <header>
      <h2>Operator’s phone</h2>
      <button
        v-if="s.state === 'off'"
        type="button"
        :aria-disabled="!allowed"
        data-testid="console-on"
        @click="bridge.on()"
      >
        Switch on
      </button>
      <button v-else type="button" data-testid="console-off" @click="bridge.off()">
        Switch off
      </button>
    </header>
    <p v-if="!allowed && s.state === 'off'">The operator’s phone is not in this licence.</p>
    <p v-else-if="s.state === 'off'">
      Run this screen from a phone in the same Wi-Fi: start, pause, more time, the queue, and stop
      everything. Use it only in a Wi-Fi of your own, not in one for guests.
    </p>
    <p v-else-if="s.state === 'no_network'" role="alert">
      This TV is in no Wi-Fi or network now, so no phone can reach it.
    </p>
    <div v-else class="pair">
      <img v-if="qr" :src="qr" alt="Code to pair a phone" data-testid="console-qr" />
      <div>
        <p>Scan this with the phone’s camera. The code is good for one phone, and ten minutes.</p>
        <p class="small">
          This TV: <code>{{ address }}</code>
        </p>
      </div>
    </div>
    <ul v-if="s.state !== 'off' && s.phones.length" aria-label="Paired phones">
      <li v-for="p in s.phones" :key="p.id">
        <span>
          <b>{{ p.name }}</b>{{ words(p) }}
        </span>
        <button type="button" :aria-label="`End ${p.name}`" @click="bridge.end(p.id)">End</button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.console {
  display: grid;
  gap: 0.8em;
  max-width: 44rem;
}
header,
li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6em 1em;
}
h2 {
  margin: 0;
  font: 800 1.3em / 1.1 var(--display);
}
p {
  margin: 0;
}
.small {
  margin-top: 0.6em;
  font-size: 0.85em;
  opacity: 0.85;
}
.pair {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.2em;
}
.pair div {
  flex: 1 1 14em;
}
img {
  width: clamp(10rem, 26vh, 20rem);
  border-radius: 0.6rem;
}
ul {
  display: grid;
  gap: 0.5em;
  margin: 0;
  padding: 0;
  list-style: none;
}
button {
  padding: 0.4em 1.1em 0.35em;
  font: inherit;
  font-weight: 700;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.14);
  border: 0;
  border-radius: 999px;
  outline: 3px solid transparent;
  outline-offset: 3px;
}
button:focus-visible {
  outline-color: #fff;
}
button[aria-disabled='true'] {
  opacity: 0.5;
}
</style>
