<script setup lang="ts">
/** The Android app: what it is and is not, what it needs, how it gets onto a phone and a TV. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { download } from '../content/download';
import { contactPath } from '../nav';
import EndCall from '../parts/EndCall.vue';
import FaqList from '../parts/FaqList.vue';
import PicView from '../parts/PicView.vue';
import SpecList from '../parts/SpecList.vue';
import { address, named, settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(download);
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
  ].filter(([, text]) => text),
);
</script>

<template>
  <div>
    <section class="sec first">
      <div class="wrap cols">
        <div class="c6 stack big">
          <h1>{{ t.hero.title }}</h1>
          <p class="lead">{{ t.hero.lead }}</p>
          <div v-if="settings.download.url" class="stack get">
            <a class="btn" :href="settings.download.url" rel="noopener" data-testid="download">{{
              t.get.button
            }}</a>
            <p v-if="settings.download.preview">
              <b>{{ t.get.preview }}</b>
            </p>
            <dl class="small">
              <div v-for="[name, text] in facts" :key="name">
                <dt>{{ name }}</dt>
                <dd>{{ text }}</dd>
              </div>
            </dl>
          </div>
          <div v-else class="stack get">
            <p>{{ t.get.askText }}</p>
            <RouterLink class="btn" :to="to(contactPath('contact'))">{{ t.get.ask }}</RouterLink>
          </div>
        </div>
        <PicView
          class="end6 seen"
          name="config-station"
          instead="wall-volley"
          :alt="t.hero.alt"
          :wide="1600"
          concept
          first
          sizes="(min-width: 900px) 48vw, 100vw"
          shape="4 / 3"
        />
      </div>
    </section>

    <section v-if="settings.download.preview" class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c6">{{ t.status.title }}</h2>
        <div class="end5 stack">
          <p v-for="p in t.status.text" :key="p">{{ named(p) }}</p>
        </div>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <h2 v-reveal class="c5">{{ t.needs.title }}</h2>
        <SpecList class="end7" :rows="t.needs.rows" />
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.install.title }}</h2>
          <p class="lead end4">{{ t.install.lead }}</p>
        </div>
        <div class="both">
          <div v-for="d in [t.install.phone, t.install.tv]" :key="d.title">
            <h3>{{ d.title }}</h3>
            <ol class="steps">
              <li v-for="s in d.steps" :key="s">{{ named(s) }}</li>
            </ol>
          </div>
        </div>
        <p class="small">{{ t.install.note }}</p>
      </div>
    </section>

    <section class="sec on-light">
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

    <section v-if="settings.download.preview" class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.open.title }}</h2>
          <p class="lead end4">{{ t.open.lead }}</p>
        </div>
        <ul class="open">
          <li v-for="l in t.open.list" :key="l">{{ l }}</li>
        </ul>
      </div>
    </section>

    <FaqList :title="t.help.title" :list="t.help.list" />

    <section class="sec">
      <div class="wrap cols">
        <div class="c7 stack">
          <h2 v-reveal>{{ t.safety.title }}</h2>
          <p class="lead">{{ t.safety.text }}</p>
        </div>
        <ul class="end4 rules read">
          <li>
            <RouterLink :to="to('/safety/')">{{ t.safety.go }}</RouterLink>
          </li>
          <li>
            <RouterLink :to="to('/camera-privacy/')">{{ t.safety.privacy }}</RouterLink>
          </li>
          <li>
            <RouterLink :to="to('/terms/')">{{ t.safety.terms }}</RouterLink>
          </li>
          <li>
            <RouterLink :to="to('/experiences/#demos')">{{ ui.foot.demos }}</RouterLink>
          </li>
        </ul>
      </div>
    </section>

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
  width: 100%;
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
.seen {
  align-self: center;
}

.both {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48px clamp(28px, 6vw, 112px);
  margin-block: clamp(40px, 5vw, 80px) 36px;
}
.steps {
  margin-top: 22px;
  counter-reset: step;
}
.steps li {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  padding-block: 18px;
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
  margin-top: clamp(32px, 3.5vw, 56px);
}
.connect li::before {
  color: var(--blue);
}

.signs {
  display: grid;
  gap: 24px;
  align-content: end;
}
.signs dl {
  display: grid;
  gap: 4px;
}
.signs dl div {
  display: grid;
  gap: 6px;
  padding: 18px 22px 20px;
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
  background: #2f5bd0;
}
.s1 {
  background: #137a33;
}
.s2 {
  background: #ffcf3f;
}
.signs .s2 {
  color: #1c1600;
}
.s3 {
  background: #c62828;
}

.open {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 clamp(28px, 6vw, 112px);
  margin-top: clamp(36px, 4.5vw, 72px);
}
.open li {
  padding-block: 22px;
  border-top: 1px solid var(--line);
  font-size: clamp(17px, 1.3vw, 20px);
  line-height: 1.5;
}

.read {
  align-self: end;
}
.read li {
  padding: 0;
}
.read a {
  display: block;
  padding-block: 18px;
  font: 600 18px/1.35 var(--head);
  text-decoration: none;
}
.read a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 6px;
}
@media (max-width: 900px) {
  .both,
  .open {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
