import express from 'express';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import {
  HEARTBEAT_TIMEOUT_MS,
  MAX_MESSAGE_BYTES,
  SIGNALING_PATH,
  encodeMessage,
  parseClientMessage,
  type ErrorCode,
  type SocketRole,
} from '../../../packages/shared/src/index.js';
import { ConfigError, loadConfig, type Config } from './config.js';
import { RoomManager, type Outgoing, type Peer } from './rooms.js';
import { installDiagLog } from './diagLog.js';
import {
  accountsOrigin,
  ConnectionLimiter,
  MAX_CONNECTIONS_PER_IP,
  RATE_LIMIT_DEFAULTS,
  TRACK_RATE_LIMIT_DEFAULTS,
  TokenBucket,
  clientIp,
  computeAllowedOrigins,
  isOriginAllowed,
  redact,
  securityHeaders,
  type RateLimitOptions,
} from './security.js';

/**
 * The address of the account server that the web build was made with. A build for tests has its own
 * (VITE_ACCOUNTS_API) and says so in a file beside its pages; all others took config/accounts.json.
 */
function accountsConfig(webDist: string): string {
  const own = path.join(webDist, 'accounts-address.json');
  try {
    if (existsSync(own)) return readFileSync(own, 'utf8');
    return readFileSync(new URL('../../../config/accounts.json', import.meta.url), 'utf8');
  } catch {
    return '';
  }
}

export interface ServerOptions {
  /** Receives one structured line per event. Default: console.log. */
  logLine?: (line: string) => void;
  /** Silent-socket timeout. Default HEARTBEAT_TIMEOUT_MS. */
  heartbeatTimeoutMs?: number;
  /** How often rooms and heartbeats are swept. Default 1000. */
  sweepIntervalMs?: number;
  rateLimit?: Partial<RateLimitOptions>;
  /** Budget for `track` messages (phone-side tracking), apart from everything else. */
  trackRateLimit?: Partial<Pick<RateLimitOptions, 'refillPerSecond' | 'burst'>>;
  maxConnectionsPerIp?: number;
  /** How long a room waits for its host, and a dropped phone keeps its place (see RoomManager). */
  hostGraceMs?: number;
  phoneHoldMs?: number;
  /** Override the web build directory (tests). */
  webDist?: string;
  /** Opt-in diagnostics log file (owner device tests). Default: env DIAG_LOG. */
  diagLogPath?: string;
}

export interface RunningServer {
  port: number;
  /** The TV's plain-HTTP port, when TV_HTTP_PORT is set. */
  tvPort: number | null;
  close(): Promise<void>;
}

interface Connection extends Peer {
  ws: WebSocket;
  lastSeen: number;
  bucket: TokenBucket;
  /** `track` messages only. */
  trackBucket: TokenBucket;
  /** Ceiling on all messages, checked before parsing. */
  totalBucket: TokenBucket;
  violations: number;
  onTimeout: () => void;
}

export function createServer(
  config: Config,
  options: ServerOptions = {},
): { start(): Promise<RunningServer> } {
  const logLine = options.logLine ?? ((line: string) => console.log(line));
  const log = (
    event: string,
    fields: { roomId?: string | undefined; role?: SocketRole | undefined } = {},
  ): void => {
    const entry: Record<string, string> = { event };
    if (fields.roomId) entry['roomId'] = fields.roomId;
    if (fields.role) entry['role'] = fields.role;
    logLine(redact(JSON.stringify(entry)));
  };
  const heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? HEARTBEAT_TIMEOUT_MS;
  const sweepIntervalMs = options.sweepIntervalMs ?? 1000;
  const rate: RateLimitOptions = { ...RATE_LIMIT_DEFAULTS, ...options.rateLimit };
  const trackRate = { ...TRACK_RATE_LIMIT_DEFAULTS, ...options.trackRateLimit };
  const webDist = options.webDist ?? config.webDist;
  const now = (): number => performance.now();

  async function start(): Promise<RunningServer> {
    const server: http.Server =
      config.mode === 'https' && config.tlsCertPath && config.tlsKeyPath
        ? https.createServer({
            cert: readFileSync(config.tlsCertPath),
            key: readFileSync(config.tlsKeyPath),
          })
        : http.createServer();

    const listen = (s: http.Server, p: number): Promise<number> =>
      new Promise<number>((resolve, reject) => {
        s.once('error', reject);
        s.listen(p, config.host, () => {
          s.off('error', reject);
          const a = s.address();
          resolve(typeof a === 'object' && a ? a.port : p);
        });
      });
    const port = await listen(server, config.port);
    // Optional plain-HTTP twin for a TV that cannot trust our certificate (see Config.tvHttpPort).
    const tvServer = config.tvHttpPort !== undefined ? http.createServer() : null;
    const tvPort = tvServer ? await listen(tvServer, config.tvHttpPort ?? 0) : null;
    const servers = tvServer ? [server, tvServer] : [server];
    const allowedOrigins = new Set(
      computeAllowedOrigins({
        mode: config.mode,
        port,
        lanHost: config.lanHost,
        publicOrigin: config.publicOrigin,
      }),
    );
    if (tvPort !== null && config.lanHost) allowedOrigins.add(`http://${config.lanHost}:${tvPort}`);

    // --- HTTP app -----------------------------------------------------------
    const app = express();
    app.disable('x-powered-by');
    app.use(securityHeaders(allowedOrigins, accountsOrigin(accountsConfig(webDist))));
    app.get('/healthz', (_req, res) => {
      res.json({ ok: true });
    });
    // Where a phone can reach this server: the desktop may be on https://localhost, which a phone cannot use.
    app.get('/api/pairing-origin', (_req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json({
        origin:
          config.mode === 'hosted'
            ? (config.publicOrigin ?? null)
            : config.mode === 'https' && config.lanHost
              ? `https://${config.lanHost}:${port}`
              : null,
      });
    });
    installDiagLog(app, options.diagLogPath ?? (process.env['DIAG_LOG'] || undefined));
    app.use(express.static(webDist, { index: 'index.html' }));
    // SPA fallback: GET/HEAD only, and only for extensionless paths (never for missing files or the socket path).
    const indexHtml = path.join(webDist, 'index.html');
    app.use((req, res, next) => {
      if (
        (req.method !== 'GET' && req.method !== 'HEAD') ||
        path.extname(req.path) !== '' ||
        req.path === SIGNALING_PATH
      ) {
        next();
        return;
      }
      if (!existsSync(indexHtml)) {
        next();
        return;
      }
      res.sendFile(indexHtml);
    });
    for (const s of servers) s.on('request', app);

    // --- Signaling ----------------------------------------------------------
    const manager = new RoomManager({
      ttlSeconds: config.roomTtlSeconds,
      now,
      log,
      ...(options.hostGraceMs === undefined ? {} : { hostGraceMs: options.hostGraceMs }),
      ...(options.phoneHoldMs === undefined ? {} : { phoneHoldMs: options.phoneHoldMs }),
    });
    const limiter = new ConnectionLimiter(options.maxConnectionsPerIp ?? MAX_CONNECTIONS_PER_IP);
    const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
    const connections = new Set<Connection>();

    const reject = (socket: Duplex, status: string): void => {
      socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      socket.destroy();
    };

    const onUpgrade = (req: http.IncomingMessage, socket: Duplex, head: Buffer): void => {
      const pathname = (req.url ?? '').split('?')[0];
      if (pathname !== SIGNALING_PATH) return reject(socket, '404 Not Found');
      if (!isOriginAllowed(req.headers.origin, allowedOrigins)) {
        log('upgrade_rejected_origin');
        return reject(socket, '403 Forbidden');
      }
      const ip = clientIp(config.mode, req.headers, req.socket.remoteAddress);
      if (!limiter.tryAcquire(ip)) {
        log('upgrade_rejected_cap');
        return reject(socket, '429 Too Many Requests');
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, ip);
      });
    };
    for (const s of servers) s.on('upgrade', onUpgrade);

    wss.on('connection', (ws: WebSocket, ip: string) => {
      const conn: Connection = {
        ws,
        role: 'unassigned',
        roomId: undefined,
        lastSeen: now(),
        bucket: new TokenBucket(rate.refillPerSecond, rate.burst, now),
        trackBucket: new TokenBucket(trackRate.refillPerSecond, trackRate.burst, now),
        totalBucket: new TokenBucket(
          rate.refillPerSecond + trackRate.refillPerSecond,
          rate.burst + trackRate.burst,
          now,
        ),
        violations: 0,
        onTimeout: () => undefined,
        send(message: Outgoing) {
          if (ws.readyState === ws.OPEN)
            ws.send(encodeMessage(message as Parameters<typeof encodeMessage>[0]));
        },
        close() {
          if (ws.readyState === ws.CLOSED) return;
          ws.close(1000);
          setTimeout(() => ws.terminate(), 2000).unref();
        },
      };
      connections.add(conn);
      let released = false;
      const cleanup = (reason: 'disconnected' | 'timeout' = 'disconnected'): void => {
        manager.disconnect(conn, reason);
        connections.delete(conn);
        if (!released) {
          released = true;
          limiter.release(ip);
        }
      };

      const sendError = (code: ErrorCode, message: string, fatal: boolean): void => {
        conn.send({ type: 'error', code, message, fatal });
        if (fatal) conn.close();
      };

      const limited = (): void => {
        conn.violations += 1;
        const fatal = conn.violations >= rate.maxViolations;
        if (conn.violations === 1 || fatal)
          log('rate_limited', { roomId: conn.roomId, role: conn.role });
        sendError('rate_limited', 'too many messages', fatal);
      };

      ws.on('message', (data: RawData, isBinary: boolean) => {
        conn.lastSeen = now();
        try {
          if (!conn.totalBucket.take() || (isBinary && !conn.bucket.take())) {
            limited();
            return;
          }
          if (isBinary) {
            sendError('bad_message', 'binary frames are not supported', false);
            return;
          }
          const text = (
            Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as Buffer)
          ).toString('utf8');
          const parsed = parseClientMessage(text);
          if (parsed.ok && parsed.message.type === 'track') {
            // A stream of results: one over budget is dropped quietly (the next replaces it).
            if (conn.trackBucket.take()) manager.handle(conn, parsed.message);
            return;
          }
          if (!conn.bucket.take()) {
            limited();
            return;
          }
          if (!parsed.ok) {
            sendError(parsed.code, parsed.detail, false);
            return;
          }
          const msg = parsed.message;
          if (msg.type === 'ping') {
            conn.send(
              msg.nonce === undefined ? { type: 'pong' } : { type: 'pong', nonce: msg.nonce },
            );
            return;
          }
          manager.handle(conn, msg);
        } catch {
          log('internal_error', { roomId: conn.roomId, role: conn.role });
          sendError('internal_error', 'internal error', false);
        }
      });
      ws.on('pong', () => {
        conn.lastSeen = now();
      });
      ws.on('error', () => {
        log('ws_error', { roomId: conn.roomId, role: conn.role });
      });
      ws.on('close', () => cleanup());
      conn.onTimeout = () => {
        log('heartbeat_timeout', { roomId: conn.roomId, role: conn.role });
        cleanup('timeout');
        ws.terminate();
      };
    });

    const sweepTimer = setInterval(() => {
      manager.sweep();
      const t = now();
      for (const conn of [...connections]) {
        if (t - conn.lastSeen > heartbeatTimeoutMs) conn.onTimeout();
      }
    }, sweepIntervalMs);
    sweepTimer.unref();

    async function close(): Promise<void> {
      clearInterval(sweepTimer);
      manager.closeAll();
      for (const conn of connections) conn.ws.terminate();
      wss.close();
      await Promise.all(
        servers.map(
          (s) =>
            new Promise<void>((resolve) => {
              s.close(() => resolve());
              s.closeAllConnections();
            }),
        ),
      );
    }

    return { port, tvPort, close };
  }

  return { start };
}

async function main(): Promise<void> {
  let config: Config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(err instanceof ConfigError ? err.message : 'Failed to load configuration.');
    process.exit(1);
  }
  for (const w of config.warnings) console.warn(`[config] ${w}`);
  const running = await createServer(config).start();
  const scheme = config.mode === 'https' ? 'https' : 'http';
  console.log(
    `MotionPlay server listening on ${scheme}://${config.lanHost ?? config.host}:${running.port} (${config.mode.toUpperCase()} mode)`,
  );
  if (config.publicOrigin) console.log(`Public address: ${config.publicOrigin}`);
  if (running.tvPort !== null)
    console.log(
      `TV address (plain HTTP, display only): http://${config.lanHost}:${running.tvPort}`,
    );
  let closing = false;
  const shutdown = (signal: string): void => {
    if (closing) return;
    closing = true;
    console.log(`Received ${signal}, shutting down`);
    void running.close().then(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  main().catch((err: unknown) => {
    console.error('Server failed to start:', err instanceof Error ? err.message : 'unknown error');
    process.exit(1);
  });
}
