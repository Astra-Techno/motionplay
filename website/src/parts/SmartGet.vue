<script setup lang="ts">
/**
 * The one install path for the device that is looking. Android gets the download button, LG and
 * Samsung get their store instructions (nothing can be installed from those browsers, and the
 * page says so), an iPhone and a computer get told where the app does go. Until the browser has
 * said which device it is, no path is promised.
 */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { download } from '../content/download';
import type { DeviceKind } from '../lib/device';
import { tvTestPath } from '../nav';
import { named, settings } from '../settings';
import { useSite } from '../site';

const props = defineProps<{ kind: DeviceKind | null }>();
const { to, words } = useSite();
const t = words(download);
const path = computed(() => (props.kind ? t.value.smart.paths[props.kind] : null));
const android = computed(
  () => props.kind === 'android-tv' || props.kind === 'android-phone' || props.kind === 'pc-other',
);
const qr = computed(
  () => props.kind === 'lg-webos' || props.kind === 'samsung-tizen' || props.kind === 'pc-other',
);
const others = computed(() =>
  (Object.keys(t.value.smart.paths) as DeviceKind[]).filter((k) => k !== props.kind),
);

/**
 * A drawn placeholder where the QR code for the phone will stand. It is a pattern, not a code:
 * the caption says so, and the address beside it is the real way in. Deterministic, no library.
 */
const cells = (() => {
  const n = 21;
  let seed = 0x6d6f7665; // "move"
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const inFinder = (x: number, y: number) => {
    const fx = x >= n - 7 ? x - (n - 7) : x;
    const fy = y >= n - 7 ? y - (n - 7) : y;
    const edge = fx === 0 || fx === 6 || fy === 0 || fy === 6;
    const core = fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4;
    return edge || core;
  };
  return Array.from({ length: n * n }, (_, i) => {
    const x = i % n;
    const y = Math.floor(i / n);
    return finder(x, y) ? inFinder(x, y) : next() > 0.52;
  });
})();
</script>

<template>
  <div class="smart" data-testid="smart-get" :data-device="kind ?? 'unknown'">
    <h2>{{ named(t.smart.title) }}</h2>
    <p v-if="!path" class="quiet">{{ t.smart.checking }}</p>
    <template v-else>
      <p class="looks">
        {{ t.smart.looksLike }} <b>{{ path.name }}</b>.
      </p>
      <h3>{{ path.title }}</h3>
      <p class="quiet">{{ named(path.text) }}</p>
      <a
        v-if="android && settings.download.url"
        class="btn get"
        :href="settings.download.url"
        rel="noopener"
        data-testid="smart-download"
        >{{ t.get.button }}</a
      >
      <p v-if="android && settings.download.preview" class="small">
        <b>{{ t.get.preview }}</b>
      </p>
      <ol class="steps">
        <li v-for="s in path.steps" :key="s">{{ named(s) }}</li>
      </ol>
      <div v-if="qr" class="qr-row">
        <div class="qr" aria-hidden="true">
          <span v-for="(on, i) in cells" :key="i" :class="{ on }" />
        </div>
        <p>
          {{ t.smart.qrCaption }}<br />
          <b class="address">{{ t.smart.typeIt }}</b>
        </p>
      </div>
      <details class="other">
        <summary>{{ t.smart.other }}</summary>
        <dl>
          <div v-for="k in others" :key="k">
            <dt>{{ t.smart.paths[k].name }}</dt>
            <dd>{{ t.smart.paths[k].title }}</dd>
          </div>
        </dl>
      </details>
    </template>
    <div class="test">
      <h3>{{ t.smart.testTitle }}</h3>
      <p class="quiet">{{ t.smart.testText }}</p>
      <RouterLink class="btn line" :to="to(tvTestPath)" data-testid="tv-test-link">{{
        t.smart.testGo
      }}</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.smart {
  display: grid;
  gap: 14px;
  font-size: clamp(18px, 1.4vw, 21px);
  line-height: 1.55;
}
.looks b {
  color: var(--sky);
}
.smart .btn {
  justify-self: start;
}
.steps {
  counter-reset: step;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.steps li {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  padding-block: 13px;
  border-top: 1px solid var(--line);
  counter-increment: step;
}
.steps li:last-child {
  border-bottom: 1px solid var(--line);
}
.steps li::before {
  color: var(--sky);
  font: 600 24px/1.25 var(--head);
  content: counter(step);
}
.qr-row {
  display: flex;
  gap: 22px;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 8px;
}
/* The placeholder pattern. White ground, as a real code would have, so its place is unmistakable. */
.qr {
  display: grid;
  grid-template-columns: repeat(21, 1fr);
  width: clamp(150px, 18vw, 210px);
  aspect-ratio: 1;
  padding: 10px;
  background: #fff;
  flex: none;
}
.qr span.on {
  background: #090d17;
}
.address {
  font: 600 clamp(26px, 3vw, 40px)/1.2 var(--head);
  letter-spacing: -0.01em;
}
.other summary {
  cursor: pointer;
  padding-block: 8px;
  font-weight: 600;
}
.other dl {
  margin: 0;
}
.other dl div {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 16px;
  padding-block: 9px;
  border-top: 1px solid var(--line);
}
.other dd {
  margin: 0;
  color: var(--mute);
}
.test {
  display: grid;
  gap: 10px;
  margin-top: 18px;
  padding-top: 22px;
  border-top: 1px solid var(--line);
}
.test .btn {
  justify-self: start;
}
a:focus-visible,
summary:focus-visible {
  outline: 3px solid var(--sky);
  outline-offset: 3px;
}
</style>
