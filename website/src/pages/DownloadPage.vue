<script setup lang="ts">
/** The Android app: what it is and is not, what it needs, how it gets onto a phone and a TV. */
import { computed, onBeforeUnmount, onMounted, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { download } from '../content/download';
import { madeOn, megabytes, useAppVersion } from '../lib/appVersion';
import { useDevice } from '../lib/useDevice';
import { accountPath, contactPath } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FaqList from '../parts/FaqList.vue';
import SmartGet from '../parts/SmartGet.vue';
import app from '../../contracts/app.json';
import { address, appName, named, settings } from '../settings';
import { useSite } from '../site';

const { lang, to, words } = useSite();
const t = words(download);
/** The device that is looking: on LG, Samsung and iPhone the Android file is not offered at all. */
const kind = useDevice();
const noAndroidFile = computed(
  () => kind.value === 'lg-webos' || kind.value === 'samsung-tizen' || kind.value === 'iphone',
);
const newest = useAppVersion();
/** Whoever loads a file should see where it comes from. A file of our own site has no other host. */
const host = computed(
  () =>
    /^https:\/\/([^/?#:]+)/.exec(settings.download.url)?.[1] ?? address().replace('https://', ''),
);
const facts = computed(() =>
  [
    [t.value.get.file, t.value.get.kind],
    [t.value.get.version, settings.download.version],
    [t.value.get.from, host.value],
    [t.value.get.short, settings.download.url === app.url ? app.short : ''],
  ].filter(([, text]) => text),
);

/** The structured data names the newest build as soon as the page does (seo/version.ts, loaded only then). */
let end: (() => void) | undefined;
let here = false;
onMounted(() => {
  here = true;
  watch(
    newest,
    async (b) => {
      if (!b?.version) return;
      const { keepVersion } = await import('../seo/version');
      end?.();
      if (here) end = keepVersion(b.version, b.size);
    },
    { immediate: true },
  );
});
onBeforeUnmount(() => {
  here = false;
  end?.();
});
</script>

<template>
  <div>
    <section class="sec first">
      <div class="wrap cols">
        <div class="c7 stack">
          <h1>{{ t.hero.title }}</h1>
          <p class="lead">{{ t.hero.lead }}</p>
        </div>
        <div class="end4 stack get">
          <template v-if="noAndroidFile && kind">
            <p>
              <b>{{ t.smart.paths[kind].title }}</b>
            </p>
            <p>{{ named(t.smart.paths[kind].text) }}</p>
            <a class="btn" href="#smart">{{ named(t.smart.title) }}</a>
          </template>
          <template v-else-if="settings.download.url">
            <a
              class="btn get"
              :href="settings.download.url"
              rel="noopener"
              data-testid="download"
              >{{ t.get.button }}</a
            >
            <!-- The line is there from the start, so that nothing moves when the answer comes. -->
            <p v-if="settings.download.url === app.url" class="which" data-testid="app-version">
              <b v-if="newest?.version">{{ t.get.version }} {{ newest.version }}</b>
              <span v-else class="small">{{ t.get.newest }}</span>
              <span v-if="newest" class="small"
                >{{ t.get.made }} {{ madeOn(newest.build, lang) }} ({{ t.get.clock }}),
                {{ megabytes(newest.size) }} MB</span
              >
            </p>
            <p v-if="settings.download.preview">
              <b>{{ t.get.preview }}</b>
            </p>
            <dl class="small">
              <div v-for="[name, text] in facts" :key="name">
                <dt>{{ name }}</dt>
                <dd>{{ text }}</dd>
              </div>
            </dl>
          </template>
          <template v-else>
            <p>{{ t.get.askText }}</p>
            <RouterLink class="btn" :to="to(contactPath('contact'))">{{ t.get.ask }}</RouterLink>
          </template>
        </div>
      </div>
    </section>

    <section id="smart" class="sec">
      <div class="wrap cols">
        <div class="c8">
          <SmartGet :kind="kind" />
        </div>
      </div>
    </section>

    <section id="install" class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.install.title }}</h2>
          <p class="quiet end4">{{ t.install.lead }}</p>
        </div>
        <div class="both">
          <div v-for="(d, on) in { tv: t.install.tv, phone: t.install.phone }" :key="on">
            <h3>{{ d.title }}</h3>
            <!-- Large, because somebody copies it with a remote. -->
            <p v-if="on === 'tv' && settings.download.url === app.url" class="typed">
              <span class="hide">{{ t.get.short }}: </span>{{ app.short }}
            </p>
            <a
              v-else-if="on === 'phone' && settings.download.url"
              class="btn line"
              :href="settings.download.url"
              rel="noopener"
              >{{ t.get.button }}</a
            >
            <ol class="steps">
              <li v-for="s in d.steps" :key="s">{{ named(s) }}</li>
            </ol>
          </div>
        </div>
        <p class="small">{{ t.install.note }}</p>
        <p v-if="appName() !== settings.brand.name" class="name" data-testid="app-name">
          {{ named(t.install.name) }}
        </p>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c6">
          <h2 v-reveal>{{ t.camera.title }}</h2>
          <ol class="steps connect">
            <li v-for="s in t.camera.steps" :key="s">{{ named(s) }}</li>
          </ol>
        </div>
        <div class="end5 signs">
          <h3>{{ t.camera.signsTitle }}</h3>
          <!-- In the colours of the phone's own screen, so that they are recognised there. -->
          <dl>
            <div v-for="([name, text], i) in t.camera.signs" :key="name" :class="`s${i}`">
              <dt lang="en">{{ name }}</dt>
              <dd>{{ text }}</dd>
            </div>
          </dl>
          <p class="small">{{ t.camera.without }}</p>
        </div>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <h2 v-reveal class="c4">{{ t.needs.title }}</h2>
        <dl class="end7 needs">
          <div v-for="[name, text] in t.needs.rows" :key="name">
            <dt>{{ name }}</dt>
            <dd class="quiet">{{ text }}</dd>
          </div>
        </dl>
        <div class="c4 stack safe">
          <h3>{{ t.safety.title }}</h3>
          <p class="quiet">{{ t.safety.text }}</p>
          <RouterLink class="link" :to="to('/safety/')">{{ t.safety.go }}</RouterLink>
          <RouterLink class="link" :to="to('/camera-privacy/')">{{ t.safety.privacy }}</RouterLink>
          <RouterLink class="link" :to="to('/terms/')">{{ t.safety.terms }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec on-white" data-testid="free">
      <div class="wrap cols">
        <div class="c4 stack">
          <h2 v-reveal>{{ t.free.title }}</h2>
          <p class="lead">{{ t.free.lead }}</p>
        </div>
        <div class="end7 stack">
          <dl class="needs free">
            <div
              v-for="[name, text] in [
                ...t.free.rows,
                ...(settings.accounts.on ? [t.free.account] : []),
              ]"
              :key="name"
            >
              <dt>{{ name }}</dt>
              <dd class="quiet">{{ text }}</dd>
            </div>
          </dl>
          <RouterLink v-if="settings.accounts.on" class="link" :to="to(accountPath)">{{
            t.free.go
          }}</RouterLink>
          <p class="small">{{ t.free.business }}</p>
        </div>
      </div>
    </section>

    <section v-if="settings.download.preview" class="sec">
      <div class="wrap cols">
        <div class="c6 stack">
          <h2 v-reveal>{{ t.status.title }}</h2>
          <p v-for="p in t.status.text" :key="p">{{ named(p) }}</p>
        </div>
        <div class="end5 open">
          <h3>{{ t.status.open }}</h3>
          <ul class="rules">
            <li v-for="l in t.status.list" :key="l">{{ l }}</li>
          </ul>
        </div>
      </div>
    </section>

    <FaqList :title="t.help.title" :list="t.help.list" />

    <EndCall :title="t.end.title" :lead="t.end.lead" />
  </div>
</template>

<style scoped>
h1 {
  font-size: clamp(40px, 5.2vw, 86px);
}
:lang(ta) h1 {
  font-size: clamp(31px, 3.7vw, 60px);
}
.get {
  gap: 14px;
  align-self: end;
}
/* As high with the version as without it. */
.which {
  display: grid;
  gap: 4px;
  align-content: start;
  min-height: 3.6em;
}
.which b {
  font: 600 22px/1.3 var(--head);
}
.get dl {
  width: 100%;
  max-width: 480px;
  margin-top: 10px;
}
.get dl div {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 16px;
  padding-block: 11px;
  border-top: 1px solid var(--line);
}
.get dd {
  color: var(--white);
  overflow-wrap: anywhere;
}
.both {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48px clamp(28px, 6vw, 112px);
  margin-block: clamp(28px, 4vw, 64px) 28px;
}
.typed,
.both .btn {
  margin-top: 18px;
}
.typed {
  display: inline-flex;
  align-items: center;
  min-height: 54px;
  padding: 8px 20px;
  border: 1px solid var(--line);
  border-radius: var(--round);
  color: var(--sky);
  font: 600 clamp(20px, 1.9vw, 30px) / 1.2 var(--head);
  letter-spacing: 0.01em;
}
.steps {
  margin-top: 20px;
  counter-reset: step;
}
.steps li {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  padding-block: 14px;
  border-top: 1px solid var(--line);
  counter-increment: step;
}
.steps li:last-child {
  border-bottom: 1px solid var(--line);
}
.steps li::before {
  color: var(--sky);
  font: 600 22px/1.25 var(--head);
  content: counter(step);
}
.connect {
  margin-top: clamp(24px, 3vw, 48px);
}
.connect li::before {
  color: var(--blue);
}

.signs {
  display: grid;
  gap: 18px;
  align-content: end;
}
.signs dl {
  display: grid;
  gap: 4px;
}
.signs dl div {
  display: grid;
  gap: 3px;
  padding: 13px 18px 15px;
  color: #fff;
}
.signs dt {
  font: 600 19px/1.3 var(--head);
}
.signs dd {
  font-size: 16px;
  line-height: 1.5;
}
.s0 {
  background: #137a33;
}
.s1 {
  background: #ffcf3f;
}
.signs .s1 {
  color: #1c1600;
}
.s2 {
  background: #c62828;
}

.open h3 {
  margin-bottom: 16px;
}
.open li {
  padding-block: 13px;
}
.needs div {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 9fr);
  gap: 4px clamp(14px, 2vw, 32px);
  align-items: baseline;
  padding-block: 15px;
  border-top: 1px solid var(--line);
}
.needs div:last-child {
  border-bottom: 1px solid var(--line);
}
.needs.free {
  grid-row: auto;
  width: 100%;
}
.needs dt {
  font: 600 17px/1.4 var(--head);
}

.safe {
  gap: 12px;
}
@media (min-width: 900px) {
  .needs {
    grid-row: 1 / span 2;
  }
  .safe {
    align-self: end;
  }
}
@media (max-width: 900px) {
  .both {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
}
</style>
