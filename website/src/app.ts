import { createSSRApp, type App as VueApp } from 'vue';
import type { Router } from 'vue-router';
import App from './App.vue';
import { createSiteRouter } from './router';

export function createSite(memory: boolean): { app: VueApp; router: Router } {
  const app = createSSRApp(App);
  const router = createSiteRouter(memory);
  app.use(router);
  return { app, router };
}
