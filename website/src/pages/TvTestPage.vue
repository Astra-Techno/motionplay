<script setup lang="ts">
/**
 * The TV capability self-test: what this browser can do, in words big enough to read from the
 * sofa, with a report the visitor can copy and send back. It only looks — the camera is never
 * opened, and nothing leaves the device.
 */
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { download } from '../content/download';
import {
  assessTv,
  chromiumVersion,
  detectDevice,
  formatReport,
  type TvReport,
} from '../lib/device';
import { appPath } from '../nav';
import { useSite } from '../site';

const { to, words } = useSite();
const t = words(download);
const report = ref<TvReport | null>(null);
const copied = ref<'yes' | 'no' | null>(null);

function graphics(): { webgl2: boolean; renderer: string } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return { webgl2: false, renderer: '' };
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(
      gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '',
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { webgl2: true, renderer };
  } catch {
    return { webgl2: false, renderer: '' };
  }
}

function storageWorks(): boolean {
  try {
    const key = 'movenwow-tv-test';
    localStorage.setItem(key, '1');
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

onMounted(() => {
  const w = window as unknown as Record<string, unknown>;
  const { webgl2, renderer } = graphics();
  report.value = {
    device: detectDevice(navigator.userAgent, {
      screenWidth: window.screen?.width,
      maxTouchPoints: navigator.maxTouchPoints,
      platform: navigator.platform,
      hasWebOS: 'webOS' in w || 'PalmSystem' in w,
      hasTizen: 'tizen' in w || 'webapis' in w,
    }),
    userAgent: navigator.userAgent,
    screen: `${window.screen?.width ?? '?'} x ${window.screen?.height ?? '?'}`,
    window: `${window.innerWidth} x ${window.innerHeight} (pixel ratio ${window.devicePixelRatio || 1})`,
    chromium: chromiumVersion(navigator.userAgent),
    webgl2,
    renderer,
    webgpu: 'gpu' in navigator,
    camera: Boolean(navigator.mediaDevices?.getUserMedia),
    storage: storageWorks(),
    language: navigator.language || '',
    online: navigator.onLine,
  };
});

const verdict = computed(() =>
  report.value ? assessTv(report.value.chromium, report.value.webgl2) : null,
);
const text = computed(() => (report.value ? formatReport(report.value) : ''));
const yesNo = (v: boolean) => (v ? t.value.tvtest.yes : t.value.tvtest.no);
const rows = computed(() => {
  const r = report.value;
  if (!r) return [];
  const l = t.value.tvtest.labels;
  return [
    [l.device, t.value.smart.paths[r.device].name],
    [
      l.verdict,
      verdict.value === 'pass'
        ? t.value.tvtest.pass
        : verdict.value === 'fail'
          ? t.value.tvtest.fail
          : t.value.tvtest.unsure,
    ],
    [l.chromium, r.chromium === null ? t.value.tvtest.unknown : String(r.chromium)],
    [l.webgl2, yesNo(r.webgl2)],
    [l.renderer, r.renderer || t.value.tvtest.unknown],
    [l.webgpu, yesNo(r.webgpu)],
    [l.camera, yesNo(r.camera)],
    [l.storage, yesNo(r.storage)],
    [l.screen, r.screen],
    [l.window, r.window],
    [l.language, r.language || t.value.tvtest.unknown],
    [l.online, yesNo(r.online)],
    [l.userAgent, r.userAgent],
  ] as const;
});

async function copy() {
  copied.value = null;
  try {
    await navigator.clipboard.writeText(text.value);
    copied.value = 'yes';
  } catch {
    // Older TV browsers have no clipboard API: select the text so it can be copied by hand.
    const area = document.querySelector<HTMLTextAreaElement>('[data-testid=tv-report]');
    area?.select();
    copied.value = document.execCommand?.('copy') ? 'yes' : 'no';
  }
}
</script>

<template>
  <div>
    <section class="sec first">
      <div class="wrap">
        <div class="c10 stack big">
          <h1>{{ t.tvtest.title }}</h1>
          <p class="lead">{{ t.tvtest.lead }}</p>
          <p v-if="!report" class="quiet">{{ t.tvtest.checking }}</p>
          <template v-else>
            <p class="verdict" :class="verdict" data-testid="tv-verdict">
              {{
                verdict === 'pass'
                  ? t.tvtest.pass
                  : verdict === 'fail'
                    ? t.tvtest.fail
                    : t.tvtest.unsure
              }}
            </p>
            <dl class="rows" data-testid="tv-rows">
              <div v-for="[name, value] in rows" :key="name">
                <dt>{{ name }}</dt>
                <dd>{{ value }}</dd>
              </div>
            </dl>
            <p class="quiet">{{ t.tvtest.floor }}</p>
            <h2 class="report-title">{{ t.tvtest.report }}</h2>
            <textarea
              data-testid="tv-report"
              readonly
              rows="14"
              :value="text"
              :aria-label="t.tvtest.report"
            />
            <div class="actions">
              <button type="button" class="btn" data-testid="tv-copy" @click="copy">
                {{ t.tvtest.copy }}
              </button>
              <RouterLink class="btn line" :to="to(appPath)">{{ t.tvtest.back }}</RouterLink>
            </div>
            <p v-if="copied === 'yes'" role="status">{{ t.tvtest.copied }}</p>
            <p v-else-if="copied === 'no'" role="status">{{ t.tvtest.copyFail }}</p>
            <p class="quiet">{{ t.tvtest.send }}</p>
          </template>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Read from the sofa, driven with a remote: big words, big targets, a clear focus ring. */
.big {
  font-size: clamp(20px, 2vw, 28px);
  line-height: 1.5;
}
h1 {
  font-size: clamp(44px, 6vw, 96px);
}
.verdict {
  padding: 20px 24px;
  font: 600 clamp(26px, 3.4vw, 44px)/1.25 var(--head);
  border: 3px solid var(--line);
}
.verdict.pass {
  border-color: #2e9e57;
  background: rgb(46 158 87 / 16%);
}
.verdict.fail {
  border-color: var(--bad);
  background: rgb(198 40 40 / 16%);
}
.verdict.unknown {
  border-color: #d9a400;
  background: rgb(217 164 0 / 14%);
}
.rows {
  margin: 0;
}
.rows div {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 6px 28px;
  padding-block: 14px;
  border-top: 1px solid var(--line);
}
.rows div:last-child {
  border-bottom: 1px solid var(--line);
}
.rows dt {
  font-weight: 600;
}
.rows dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.report-title {
  font-size: clamp(28px, 3.4vw, 44px);
}
textarea {
  width: 100%;
  padding: 18px;
  border: 1px solid var(--line);
  border-radius: var(--round);
  background: var(--deep);
  color: var(--white);
  font:
    400 clamp(16px, 1.5vw, 20px)/1.55 ui-monospace,
    monospace;
}
.actions {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}
.actions .btn {
  min-height: 64px;
  padding: 18px 34px;
  font-size: 20px;
}
button:focus-visible,
a:focus-visible,
textarea:focus-visible {
  outline: 4px solid var(--sky);
  outline-offset: 3px;
}
@media (max-width: 700px) {
  .rows div {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
