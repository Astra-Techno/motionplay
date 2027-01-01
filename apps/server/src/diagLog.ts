/**
 * Opt-in diagnostics log for owner device tests. Enabled only when the server is started with
 * DIAG_LOG=<file path> (relative to the repo root). Browsers POST small JSON records (numbers and states only — never video,
 * images, tokens, SDP or ICE); each record is appended as one JSON line with the server time, and
 * without the sender's address. The file has a largest size.
 */
import { appendFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import express, { type Express } from 'express';
import { z } from 'zod';
import { REPO_ROOT } from './config.js';

const MAX_RECORDS_PER_POST = 20;
const MAX_POSTS_PER_SECOND_PER_IP = 8;
/** The file stops growing here: a forgotten test server must not fill its disk. */
export const MAX_LOG_BYTES = 50 * 1024 * 1024;

const value = z.union([z.string().max(300), z.number(), z.boolean(), z.null()]);
const record = z.object({
  role: z.enum(['desktop', 'phone']),
  session: z.string().min(1).max(40),
  page: z.string().max(60),
  kind: z.string().max(40),
  t: z.number(),
  data: z.record(z.string().max(60), value).refine((o) => Object.keys(o).length <= 120),
});
const body = z.object({ records: z.array(record).max(MAX_RECORDS_PER_POST) });

/** Strips anything that looks like a pairing token, SDP or ICE candidate from a string. */
export function scrub(text: string): string {
  return text
    .replace(/token=[^\s&"']+/gi, 'token=[redacted]')
    .replace(/a=candidate:[^\r\n"]*/gi, '[ice redacted]')
    .replace(/v=0\r?\n[\s\S]*/g, '[sdp redacted]');
}

export function installDiagLog(
  app: Express,
  filePath: string | undefined,
  now = Date.now,
  maxBytes = MAX_LOG_BYTES,
): void {
  const enabled = Boolean(filePath);
  app.get('/api/diag', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ enabled });
  });
  if (!filePath) return;
  const file = path.resolve(REPO_ROOT, filePath);
  let ready: Promise<unknown> | null = null;
  const hits = new Map<string, { second: number; count: number }>();

  app.post('/api/diag', express.json({ limit: '64kb' }), (req, res) => {
    const ip = req.ip ?? 'unknown';
    const second = Math.floor(now() / 1000);
    const h = hits.get(ip);
    if (h && h.second === second && h.count >= MAX_POSTS_PER_SECOND_PER_IP) {
      res.status(429).end();
      return;
    }
    hits.set(ip, { second, count: h && h.second === second ? h.count + 1 : 1 });
    const parsed = body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).end();
      return;
    }
    const at = new Date(now()).toISOString();
    const lines = parsed.data.records.map((r) => scrub(JSON.stringify({ at, ...r }))).join('\n');
    ready ??= mkdir(path.dirname(file), { recursive: true });
    void ready
      .then(async () => {
        const size = await stat(file).then(
          (s) => s.size,
          () => 0, // not there yet
        );
        if (size + lines.length < maxBytes) await appendFile(file, lines + '\n');
      })
      .catch((err: unknown) => console.error('diag log write failed', err));
    res.status(204).end();
  });
}
