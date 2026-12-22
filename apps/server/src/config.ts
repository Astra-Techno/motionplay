import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DEFAULT_ROOM_TTL_SECONDS } from '../../../packages/shared/src/index.js';
import { isPrivateIPv4 } from './security.js';

const here = path.dirname(fileURLToPath(import.meta.url));
/** apps/server/src -> repo root. */
export const REPO_ROOT = path.resolve(here, '../../..');

/**
 * https: own TLS certificate on the LAN. http: loopback only (development).
 * hosted: plain HTTP behind a hosting provider's HTTPS proxy (e.g. Railway), reached at PUBLIC_ORIGIN.
 */
export type ServerMode = 'https' | 'http' | 'hosted';

export interface Config {
  mode: ServerMode;
  /** Bind address. HTTP mode is always 127.0.0.1. */
  host: string;
  /** 0 picks an ephemeral port (tests). */
  port: number;
  /** Private IPv4 the phone connects to (HTTPS mode). */
  lanHost: string | undefined;
  /** Absolute paths, HTTPS mode only. */
  tlsCertPath: string | undefined;
  tlsKeyPath: string | undefined;
  /** Public https origin, hosted mode only (e.g. https://motionplay.up.railway.app). */
  publicOrigin: string | undefined;
  roomTtlSeconds: number;
  /** Absolute path of the built web app. */
  webDist: string;
  /**
   * HTTPS mode with LAN_HOST only: extra plain-HTTP port on the same LAN address, for a TV whose
   * browser cannot trust our certificate. The TV only displays; the phone camera stays on HTTPS.
   */
  tvHttpPort?: number | undefined;
  /** Human-readable notes to print at startup. */
  warnings: string[];
}

export class ConfigError extends Error {}

const emptyToUndefined = (v: unknown): unknown =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

const envSchema = z.object({
  TLS_CERT: z.preprocess(emptyToUndefined, z.string().optional()),
  TLS_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  LAN_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
  PUBLIC_ORIGIN: z.preprocess(emptyToUndefined, z.string().optional()),
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).max(65535).default(9443)),
  TV_HTTP_PORT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65535).optional(),
  ),
  ROOM_TTL_SECONDS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(86_400).default(DEFAULT_ROOM_TTL_SECONDS),
  ),
});

/** Tiny KEY=VALUE parser (no interpolation, no multiline). Comments start with `#`. */
export function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line
      .slice(0, eq)
      .trim()
      .replace(/^export\s+/, '');
    let value = line.slice(eq + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '');
    }
    out[key] = value;
  }
  return out;
}

function readDotEnv(repoRoot: string): Record<string, string> {
  try {
    return parseEnvFile(readFileSync(path.join(repoRoot, '.env'), 'utf8'));
  } catch {
    return {};
  }
}

export interface LoadConfigOptions {
  repoRoot?: string;
  /** Read `<repoRoot>/.env` (process env wins). Default true. */
  useDotEnv?: boolean;
}

/** Validates the environment into a Config. Throws ConfigError when it must refuse to start. */
export function loadConfig(
  env: Record<string, string | undefined> = process.env,
  options: LoadConfigOptions = {},
): Config {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const merged: Record<string, string | undefined> = {
    ...(options.useDotEnv === false ? {} : readDotEnv(repoRoot)),
    ...env,
  };
  const parsed = envSchema.safeParse(merged);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => i.path.join('.')))].join(', ');
    throw new ConfigError(
      `Invalid environment configuration (${fields}). Check the environment variables (see docs/phone-camera.md).`,
    );
  }
  const e = parsed.data;
  const warnings: string[] = [];
  const webDist = path.resolve(repoRoot, 'apps/web/dist');
  const base = { port: e.PORT, roomTtlSeconds: e.ROOM_TTL_SECONDS, webDist };
  const tvPortOk =
    e.TV_HTTP_PORT !== undefined &&
    e.PUBLIC_ORIGIN === undefined &&
    e.TLS_CERT !== undefined &&
    e.LAN_HOST !== undefined;
  if (e.TV_HTTP_PORT !== undefined && !tvPortOk) {
    warnings.push(
      'TV_HTTP_PORT is ignored: it needs LAN HTTPS mode (TLS_CERT, TLS_KEY, LAN_HOST).',
    );
  }

  if (e.PUBLIC_ORIGIN !== undefined) {
    if (e.TLS_CERT !== undefined || e.TLS_KEY !== undefined) {
      throw new ConfigError(
        'PUBLIC_ORIGIN is for running behind a hosting provider that handles HTTPS; do not set TLS_CERT/TLS_KEY with it.',
      );
    }
    const publicOrigin = parsePublicOrigin(e.PUBLIC_ORIGIN);
    if (e.LAN_HOST !== undefined) warnings.push('LAN_HOST is ignored when PUBLIC_ORIGIN is set.');
    return {
      ...base,
      mode: 'hosted',
      host: '0.0.0.0',
      lanHost: undefined,
      tlsCertPath: undefined,
      tlsKeyPath: undefined,
      publicOrigin,
      warnings,
    };
  }

  if (e.TLS_CERT !== undefined || e.TLS_KEY !== undefined) {
    if (e.TLS_CERT === undefined || e.TLS_KEY === undefined) {
      throw new ConfigError('TLS_CERT and TLS_KEY must both be set (or both unset).');
    }
    let host: string;
    if (e.LAN_HOST !== undefined) {
      if (!isPrivateIPv4(e.LAN_HOST)) {
        throw new ConfigError(
          'LAN_HOST must be a private IPv4 address (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16). Refusing to start.',
        );
      }
      host = e.LAN_HOST;
    } else {
      host = '0.0.0.0';
      warnings.push(
        'LAN_HOST is not set: binding HTTPS to all interfaces (0.0.0.0). Set LAN_HOST to your private LAN IP to restrict it.',
      );
    }
    return {
      ...base,
      mode: 'https',
      host,
      lanHost: e.LAN_HOST,
      tlsCertPath: path.resolve(repoRoot, e.TLS_CERT),
      tlsKeyPath: path.resolve(repoRoot, e.TLS_KEY),
      publicOrigin: undefined,
      tvHttpPort: tvPortOk ? e.TV_HTTP_PORT : undefined,
      warnings,
    };
  }

  if (e.LAN_HOST !== undefined) {
    warnings.push('LAN_HOST is ignored without TLS_CERT/TLS_KEY (HTTP mode is loopback only).');
  }
  warnings.push(
    'No TLS certificate configured: serving plain HTTP on 127.0.0.1 only. Phone pairing needs HTTPS; see docs/phone-camera.md.',
  );
  return {
    ...base,
    mode: 'http',
    host: '127.0.0.1',
    lanHost: undefined,
    tlsCertPath: undefined,
    tlsKeyPath: undefined,
    publicOrigin: undefined,
    warnings,
  };
}

/** PUBLIC_ORIGIN must be a bare https origin (no path, query or fragment) on a real host name. */
export function parsePublicOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError('PUBLIC_ORIGIN must be a URL like https://motionplay.up.railway.app.');
  }
  if (url.protocol !== 'https:') {
    throw new ConfigError('PUBLIC_ORIGIN must start with https:// (cameras need a secure page).');
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname !== '/' && url.pathname !== '')
  ) {
    throw new ConfigError(
      'PUBLIC_ORIGIN must be only the scheme and host, with no path, query or login.',
    );
  }
  return url.origin;
}
