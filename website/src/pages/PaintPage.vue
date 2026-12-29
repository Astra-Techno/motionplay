<script setup lang="ts">
/** Paint Your World: in testing, so it has a page of its own beside the six experiences. */
import { RouterLink } from 'vue-router';
import coverUrl from '@games/paint-your-world/cover.jpg';
import { paint, paintFilms, paintPlaces } from '../content/paint';
import { film, picture } from '../media';
import { solutionPath } from '../nav';
import FilmView from '../parts/FilmView.vue';
import PicView from '../parts/PicView.vue';
import QuickEnquiry from '../parts/QuickEnquiry.vue';
import SpecList from '../parts/SpecList.vue';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(paint);
const scenes = ['paint-pond', 'paint-sea', 'paint-rain'];
const poster = (name: string) => picture(name, 1280) ?? { src: coverUrl };
</script>

<template>
  <div>
    <section class="hero">
      <FilmView
        :src="film('paint-world')"
        :poster="poster('paint-world')"
        :alt="t.alt"
        :begin="0"
        fill
        first
      />
      <div class="shade"></div>
      <div class="wrap says">
        <h1>{{ t.name }}</h1>
        <div class="stack">
          <p class="lead">{{ t.line }}</p>
          <a class="btn" href="#enquiry">{{ t.ask }}</a>
        </div>
      </div>
    </section>
    <section class="under">
      <div class="wrap">
        <p class="small">{{ t.simulated }}</p>
        <dl class="facts">
          <div class="status">
            <dt>{{ t.status.name }}</dt>
            <dd>{{ t.status.text }}</dd>
          </div>
          <div v-for="[name, text] in t.facts" :key="name">
            <dt>{{ name }}</dt>
            <dd>{{ text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <h2 v-reveal class="c6">{{ t.idea.title }}</h2>
        <p class="lead end6">{{ t.idea.text }}</p>
      </div>
    </section>

    <section class="sec modes">
      <div class="wrap cols">
        <h2 v-reveal class="c7">{{ t.modes.title }}</h2>
        <p class="quiet end4 low">{{ t.modes.lead }}</p>
      </div>
      <ol class="wrap">
        <li v-for="(m, i) in t.modes.all" :key="m.name">
          <FilmView
            :src="film(paintFilms[i]!)"
            :poster="poster(paintFilms[i]!)"
            :alt="m.alt"
            :begin="0"
            :sizes="i ? '(min-width: 800px) 48vw, 100vw' : '(min-width: 1000px) 66vw, 100vw'"
          />
          <div>
            <h3>{{ m.name }}</h3>
            <p class="quiet">{{ m.text }}</p>
          </div>
        </li>
      </ol>
      <div class="wrap">
        <p class="small made">{{ t.simulated }}</p>
      </div>
    </section>

    <section class="scenes" :aria-label="t.scenes.name">
      <PicView
        v-for="(alt, i) in t.scenes.alts"
        :key="alt"
        :name="scenes[i]!"
        :alt="alt"
        :wide="1280"
        shape="16 / 9"
        sizes="(min-width: 760px) 33vw, 80vw"
      />
      <p class="small">{{ t.scenes.name }}</p>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.turn.title }}</h2>
          <ol class="steps">
            <li v-for="[name, text] in t.turn.steps" :key="name">
              <h3>{{ name }}</h3>
              <p class="quiet">{{ text }}</p>
            </li>
          </ol>
        </div>
        <PicView
          class="end7 tools"
          name="paint-tools"
          :alt="t.turn.alt"
          :wide="1280"
          shape="16 / 9"
          sizes="(min-width: 900px) 55vw, 100vw"
        />
      </div>
    </section>

    <section class="event">
      <PicView
        name="paint-event"
        :alt="t.event.alt"
        :wide="1280"
        shape="16 / 9"
        sizes="(min-width: 1000px) 58vw, 100vw"
      />
      <div class="stack">
        <h2 v-reveal>{{ t.event.title }}</h2>
        <p>{{ t.event.text }}</p>
        <ul class="rules">
          <li v-for="p in t.event.points" :key="p">{{ p }}</li>
        </ul>
      </div>
    </section>
    <section class="sec on-deep show">
      <div class="wrap cols">
        <h2 v-reveal class="c5">{{ t.event.show[0] }}</h2>
        <p class="lead end6">{{ t.event.show[1] }}</p>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.place.title }}</h2>
          <p class="quiet">{{ t.place.lead }}</p>
        </div>
        <SpecList class="end7" :rows="t.place.rows" />
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.everyone.title }}</h2>
          <p class="quiet end4 low">{{ t.everyone.lead }}</p>
        </div>
        <dl class="everyone">
          <div v-for="[name, text] in t.everyone.rows" :key="name">
            <dt>{{ name }}</dt>
            <dd class="quiet">{{ text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.uses.title }}</h2>
          <p class="quiet">{{ t.uses.lead }}</p>
        </div>
        <ul class="end7 rules uses">
          <li v-for="(s, i) in paintPlaces" :key="s">
            <h3>
              <RouterLink :to="to(solutionPath(s))">{{ ui.solution[s].name }}</RouterLink>
            </h3>
            <p class="quiet">{{ t.uses.texts[i] }}</p>
          </li>
          <li v-for="[name, text] in t.uses.more" :key="name">
            <h3>{{ name }}</h3>
            <p class="quiet">{{ text }}</p>
          </li>
        </ul>
      </div>
    </section>

    <QuickEnquiry :title="t.end.title" :lead="t.end.lead" kind="demo" :message="t.end.message" />
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  display: grid;
  align-items: end;
  min-height: min(88svh, 1000px);
  padding: calc(var(--bar) + 60px) 0 clamp(36px, 4.4vw, 72px);
  isolation: isolate;
}
.shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(0deg, rgb(9 13 23 / 92%), rgb(9 13 23 / 58%) 26%, transparent 56%),
    linear-gradient(180deg, rgb(9 13 23 / 88%) var(--bar), transparent calc(var(--bar) * 2.4));
  pointer-events: none;
}
.says {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  gap: 18px clamp(24px, 5vw, 96px);
  align-items: end;
}
.says .lead {
  padding-right: 48px;
  color: #e4eaf3;
}
.under {
  padding-block: 18px clamp(36px, 4vw, 64px);
}
.facts {
  display: grid;
  grid-template-columns: minmax(0, 2.1fr) repeat(4, minmax(0, 1fr));
  gap: 22px clamp(20px, 2.6vw, 48px);
  margin-top: clamp(24px, 3vw, 44px);
}
.facts dt {
  margin-bottom: 6px;
  color: var(--mute);
  font-size: 15px;
}
.facts dd {
  font: 600 clamp(18px, 1.4vw, 22px) / 1.32 var(--head);
}
.facts .status dt {
  color: #fff;
  font: 600 clamp(18px, 1.4vw, 22px) / 1.32 var(--head);
}
.facts .status dd {
  color: var(--mute);
  font: inherit;
}
.low {
  align-self: end;
}

/* Free Paint large with its words beside it, the other four in pairs. */
.modes ol {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(40px, 4.4vw, 80px) clamp(24px, 3vw, 56px);
  margin-top: clamp(36px, 4vw, 64px);
}
.modes li {
  display: grid;
  gap: 20px;
  align-content: start;
}
.modes li > div:last-child {
  display: grid;
  gap: 8px;
  max-width: 62ch;
}
.modes li:first-child {
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  grid-column: 1 / -1;
  gap: clamp(24px, 3vw, 56px);
  align-items: end;
}
.modes h3 {
  font-size: clamp(24px, 2.2vw, 36px);
}
.made {
  margin-top: 28px;
}

.scenes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.scenes p {
  grid-column: 1 / -1;
  padding: 14px var(--gap) clamp(40px, 5vw, 80px);
}
.tools {
  align-self: center;
}
.steps {
  display: grid;
  gap: 22px;
  width: 100%;
  margin-top: 12px;
  counter-reset: step;
}
.steps li {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-top: 20px;
  border-top: 1px solid var(--line);
  counter-increment: step;
}
.steps h3::before {
  color: var(--blue);
  content: counter(step) '  ';
  white-space: pre;
}

.event {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  align-items: center;
}
.event > .stack {
  padding: clamp(32px, 4vw, 72px) max(var(--gap), calc((100vw - var(--wide)) / 2))
    clamp(32px, 4vw, 72px) clamp(28px, 4vw, 72px);
}
.event h2 {
  font-size: clamp(30px, 3vw, 50px);
}
.event .rules {
  width: 100%;
}
.event .rules > * {
  padding-block: 13px;
}
.show .lead {
  max-width: 60ch;
}

.everyone {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(26px, 3vw, 48px) clamp(24px, 4vw, 72px);
  margin-top: clamp(36px, 4vw, 64px);
}
.everyone div {
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
.everyone dt {
  margin-bottom: 6px;
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}

.uses li {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 6px clamp(16px, 2.4vw, 40px);
}
.uses a {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
.uses a:hover {
  text-underline-offset: 9px;
}

@media (max-width: 1100px) {
  .facts {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .facts .status {
    grid-column: 1 / -1;
  }
}
@media (max-width: 1000px) {
  .modes li:first-child,
  .event {
    grid-template-columns: minmax(0, 1fr);
  }
  .modes li:first-child {
    gap: 20px;
  }
  .event > .stack {
    padding: 28px var(--gap) 48px;
  }
}
@media (max-width: 900px) {
  /* Too narrow to lay words over the film without hiding what is painted. */
  .hero {
    min-height: 0;
    padding: var(--bar) 0 0;
  }
  .hero > .film {
    position: relative;
    aspect-ratio: 4 / 3;
  }
  .shade {
    display: none;
  }
  .says {
    grid-template-columns: minmax(0, 1fr);
    padding-top: 30px;
  }
  .says .lead {
    padding: 0;
  }
  .everyone {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 760px) {
  .facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .scenes {
    grid-template-columns: repeat(3, 82%);
    overflow-x: auto;
    scroll-snap-type: x mandatory;
  }
  .scenes figure {
    scroll-snap-align: center;
  }
  .scenes p {
    position: sticky;
    left: 0;
    grid-column: 1;
    padding-bottom: 44px;
  }
  .modes ol,
  .everyone,
  .uses li {
    grid-template-columns: minmax(0, 1fr);
  }
  .everyone {
    gap: 0;
  }
  .everyone div {
    padding-block: 14px;
  }
}
</style>
