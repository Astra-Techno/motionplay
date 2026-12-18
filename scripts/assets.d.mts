// Types for scripts/assets.mjs, so TypeScript code (vite.config.ts, tests) can import it.

export interface AssetFileEntry {
  sha256: string;
  bytes: number;
}

export interface AssetManifest {
  tasksVisionVersion: string;
  license?: string;
  sources?: { wasm?: string; models?: Record<string, string> };
  files: Record<string, AssetFileEntry>;
}

export const REPO_ROOT: string;
export const MANIFEST_PATH: string;
export const PUBLIC_DIR: string;
export const TASKS_VISION_DIR: string;

export function sha256Of(file: string): Promise<string>;
export function fileEntry(file: string): Promise<AssetFileEntry>;
export function readManifest(manifestPath?: string): Promise<AssetManifest | null>;
export function checkAssets(options: {
  publicDir?: string;
  manifest: AssetManifest;
}): Promise<string[]>;
export function installAssets(options: {
  publicDir?: string;
  manifest: AssetManifest;
  tasksVisionDir?: string;
  installedVersion: string | undefined;
  fetchImpl?: (url: string, init?: { redirect?: 'follow' }) => Promise<Response>;
  log?: (line: string) => void;
}): Promise<string[]>;
