import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

function loadDotEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'apps/server/.env'),
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../../.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx < 0) continue;
      const key = line.slice(0, idx).trim();
      let value = line.slice(idx + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}
loadDotEnv();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value || (fallback === undefined && value.startsWith('replace_with'))) {
    throw new Error(`Missing or invalid required environment variable: ${name}`);
  }
  return value;
}

function bytes32(value: string | undefined, name: string): Buffer {
  if (!value || value.startsWith('replace_with')) {
    // Deterministic dev fallback so the app can boot without secrets.
    // Production MUST set real secrets (checked at startup via NODE_ENV).
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`${name} must be a real 32-byte hex key in production`);
    }
    return crypto.createHash('sha256').update(`noinfo-dev-${name}`).digest();
  }
  const buf = Buffer.from(value, 'hex');
  if (buf.length !== 32) throw new Error(`${name} must be 32 bytes of hex`);
  return buf;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '0.0.0.0',
  apiPrefix: process.env.API_PREFIX ?? '/api',
  serveWeb: process.env.SERVE_WEB === 'true',
  webDist: process.env.WEB_DIST ?? '',
  databaseUrl: required('DATABASE_URL', 'file:./dev.db'),
  jwtSecret: bytes32(process.env.JWT_SECRET, 'JWT_SECRET'),
  encryptionKey: bytes32(process.env.ENCRYPTION_KEY, 'ENCRYPTION_KEY'),
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map(s => s.trim()).filter(Boolean),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 120),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60000),
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? './uploads'),
  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB ?? 25),
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    callbackUrl: process.env.GOOGLE_CALLBACK_URL ?? 'http://localhost:3001/api/auth/google/callback',
  },
  search: {
    provider: process.env.SEARCH_PROVIDER ?? 'none',
    apiKey: process.env.SEARCH_API_KEY ?? '',
  },
  image: {
    provider: process.env.IMAGE_PROVIDER ?? 'none',
    apiKey: process.env.IMAGE_API_KEY ?? '',
  },
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434',
  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.SMTP_FROM ?? 'NoInfoAssistant <no-reply@noinfo.local>',
  },
};

export const LIMITS: Record<string, { requests: number; tokens: number; files: number; memory: number }> = {
  FREE: { requests: 50, tokens: 100_000, files: 5, memory: 25 },
  PRO: { requests: 500, tokens: 1_000_000, files: 50, memory: 250 },
  ULTIMATE: { requests: 5000, tokens: 10_000_000, files: 500, memory: 2500 },
};
