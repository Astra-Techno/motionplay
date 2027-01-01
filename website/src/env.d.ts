/// <reference types="vite/client" />
/** True in the copy that only the owner sees. */
declare const __PRIVATE__: boolean;
/** Only in the owner's copy, which has no server: the app's build on the day it was made. */
declare const __APP_BUILD__: { build: number; size: number; version: string | null } | null;
/** Settings that the build was given; an empty object otherwise. */
declare const __SETTINGS__: unknown;
