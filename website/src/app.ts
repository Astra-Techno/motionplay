import { createSSRApp, type App as VueApp } from 'vue';
import type { Router } from 'vue-router';
import App from './App.vue';
import { reveal } from './parts/reveal';
import { createSiteRouter } from './router';

export function createSite(memory: boolean): { app: VueApp; router: Router } {
  const app = createSSRApp(App);
  const router = createSiteRouter(memory);
  app.use(router);
  app.directive('reveal', reveal);
  return { app, router };
}
