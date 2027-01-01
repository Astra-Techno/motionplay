/** Where the browser tests of the accounts run everything. Each address is another origin, as on the internet. */
export const ports = { app: 4180, site: 4280, google: 4290, ready: 4299 };
/** The app, in a build that knows where this account server is. */
export const APP = `http://localhost:${ports.app}`;
/** The website with the account server and the dashboard, as the hosting would show them. */
export const SITE = `http://localhost:${ports.site}`;
export const API = `${SITE}/api/v1`;
/** The Google that only pretends. */
export const GOOGLE = `http://localhost:${ports.google}`;
/** Everything that a run writes; git does not see it. */
export const OUT = new URL('../../reports/accounts/', import.meta.url);
/** The app's test build. Never in apps/web/dist: nobody can take it for the real one. */
export const APP_DIST = new URL('dist/', OUT);
