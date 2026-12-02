import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/db/prisma';

let app: FastifyInstance;
let token = '';
let adminToken = '';
let userId = '';

interface InjectResponse {
  statusCode: number;
  body: string;
  headers: Record<string, unknown>;
  json<T = Record<string, any>>(): T;
}
async function inject(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, body?: unknown, authToken?: string): Promise<InjectResponse> {
  return app.inject({
    method,
    url,
    payload: body as never,
    headers: authToken ? { authorization: `Bearer ${authToken}` } : {},
  }) as unknown as Promise<InjectResponse>;
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'file:./test.db';
  app = await buildApp({ logger: false });
  // Create an admin directly in DB (server-side only) to test role enforcement.
  const argon = await import('@node-rs/argon2');
  const passwordHash = await argon.hash('AdminPass123!');
  const admin = await prisma.user.create({
    data: { email: 'admin@noinfo.test', name: 'Admin', passwordHash, role: 'ADMIN' },
  });
  const { hashToken, randomToken } = await import('../src/lib/crypto');
  const raw = randomToken(32);
  await prisma.session.create({ data: { userId: admin.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 864e5) } });
  adminToken = raw;
});

afterAll(async () => { await app.close(); await prisma.$disconnect(); });

describe('health & public endpoints', () => {
  it('returns health status', async () => {
    const r = await inject('GET', '/health');
    expect(r.statusCode).toBe(200);
    expect(r.json().product).toBe('NoInfoAssistant');
  });
  it('requires auth for protected routes', async () => {
    const r = await inject('GET', '/api/conversations');
    expect(r.statusCode).toBe(401);
  });
});

describe('authentication', () => {
  it('registers a user with Argon2id hash', async () => {
    const r = await inject('POST', '/api/auth/register', { email: 'user@noinfo.test', password: 'StrongPass123!', name: 'Тест Користувач' });
    expect(r.statusCode).toBe(201);
    const json = r.json();
    token = json.sessionToken;
    userId = json.user.id;
    expect(json.user.email).toBe('user@noinfo.test');
    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    expect(dbUser?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(dbUser?.passwordHash).not.toContain('StrongPass123!');
  });

  it('rejects duplicate registration', async () => {
    const r = await inject('POST', '/api/auth/register', { email: 'user@noinfo.test', password: 'StrongPass123!', name: 'Інший' });
    expect(r.statusCode).toBe(409);
  });

  it('logs in and returns session', async () => {
    const r = await inject('POST', '/api/auth/login', { email: 'user@noinfo.test', password: 'StrongPass123!' });
    expect(r.statusCode).toBe(200);
    expect(r.json().sessionToken).toBeTruthy();
  });

  it('rejects wrong password', async () => {
    const r = await inject('POST', '/api/auth/login', { email: 'user@noinfo.test', password: 'wrong-password' });
    expect(r.statusCode).toBe(401);
  });

  it('validates input', async () => {
    const r = await inject('POST', '/api/auth/register', { email: 'not-an-email', password: 'x', name: '' });
    expect(r.statusCode).toBe(400);
  });

  it('returns current user', async () => {
    const r = await inject('GET', '/api/auth/me', undefined, token);
    expect(r.statusCode).toBe(200);
    expect(r.json().user.id).toBe(userId);
  });
});

describe('conversations & messages', () => {
  let conversationId = '';
  it('creates, lists, renames and deletes a conversation', async () => {
    const create = await inject('POST', '/api/conversations', { title: 'Тестовий чат', mode: 'code' }, token);
    expect(create.statusCode).toBe(201);
    conversationId = create.json().conversation.id;
    const list = await inject('GET', '/api/conversations', undefined, token);
    expect(list.json().conversations.some((c: { id: string }) => c.id === conversationId)).toBe(true);
    const patch = await inject('PATCH', `/api/conversations/${conversationId}`, { title: 'Нова назва', isFavorite: true }, token);
    expect(patch.json().conversation.title).toBe('Нова назва');
    const get = await inject('GET', `/api/conversations/${conversationId}`, undefined, token);
    expect(get.statusCode).toBe(200);
  });

  it('isolates conversations between users', async () => {
    const r = await inject('GET', `/api/conversations/${conversationId}`, undefined, adminToken);
    expect(r.statusCode).toBe(404);
  });

  it('reports honestly when no AI provider is configured', async () => {
    const r = await inject('POST', '/api/ai/complete', { content: 'Привіт' }, token);
    expect(r.statusCode).toBeGreaterThanOrEqual(400);
    const json = r.json();
    expect(json.code === 'NO_PROVIDER' || json.code === 'NO_API_KEY').toBe(true);
    expect(json.error).not.toContain('Привіт, я ШІ');
  });

  it('exports conversation as markdown', async () => {
    const r = await inject('GET', `/api/conversations/${conversationId}/export?format=md`, undefined, token);
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain('Нова назва');
  });

  it('deletes the conversation', async () => {
    const r = await inject('DELETE', `/api/conversations/${conversationId}`, undefined, token);
    expect(r.statusCode).toBe(200);
  });
});

describe('memory, providers, tools, settings', () => {
  it('performs full memory CRUD', async () => {
    const create = await inject('POST', '/api/memory', { scope: 'fact', key: 'Мова', value: 'Українська' }, token);
    expect(create.statusCode).toBe(201);
    const id = create.json().memory.id;
    const list = await inject('GET', '/api/memory?scope=fact', undefined, token);
    expect(list.json().memories.some((m: { id: string }) => m.id === id)).toBe(true);
    const patch = await inject('PATCH', `/api/memory/${id}`, { value: 'Англійська' }, token);
    expect(patch.json().memory.value).toBe('Англійська');
    const del = await inject('DELETE', `/api/memory/${id}`, undefined, token);
    expect(del.statusCode).toBe(200);
  });

  it('stores provider API keys encrypted and never returns them', async () => {
    const create = await inject('POST', '/api/providers', { type: 'openai', name: 'Test OpenAI', apiKey: 'sk-test-secret-key-123' }, token);
    expect(create.statusCode).toBe(201);
    const id = create.json().provider.id;
    const list = await inject('GET', '/api/providers', undefined, token);
    const p = list.json().providers.find((x: { id: string }) => x.id === id);
    expect(p.hasApiKey).toBe(true);
    expect(JSON.stringify(list.body)).not.toContain('sk-test-secret-key-123');
    await inject('DELETE', `/api/providers/${id}`, undefined, token);
  });

  it('uploads a real XLSX and extracts spreadsheet text', async () => {
    const XLSX = require('xlsx') as {
      utils: { aoa_to_sheet(rows: unknown[][]): unknown; book_new(): unknown; book_append_sheet(wb: unknown, ws: unknown, name: string): void };
      write(wb: unknown, opts: { type: string; bookType: string }): Buffer;
    };
    const ws = XLSX.utils.aoa_to_sheet([['Імя', 'Вік'], ['Анна', 30]]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Лист1');
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const boundary = 'noinfo-test-boundary';
    const payload = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="test.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`),
      buffer,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const r = await app.inject({
      method: 'POST', url: '/api/files/upload',
      headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    expect(r.statusCode).toBe(201);
    const fileId = r.json().file.id as string;
    const text = await inject('GET', `/api/files/${fileId}/text`, undefined, token);
    expect(text.json().text).toContain('Анна');
    expect(text.json().text).toContain('=== Лист1 ===');
  });

  it('lists 12 AI tools', async () => {
    const r = await inject('GET', '/api/tools', undefined, token);
    expect(r.json().tools).toHaveLength(12);
  });

  it('updates and reads user settings', async () => {
    const r = await inject('PATCH', '/api/settings', { language: 'en', temperature: 0.3 }, token);
    expect(r.json().settings.language).toBe('en');
    expect(r.json().settings.memoryEnabled).toBe(true);
  });

  it('reports web search as not configured instead of fabricating results', async () => {
    const status = await inject('GET', '/api/search/status', undefined, token);
    expect(status.json().configured).toBe(false);
    const r = await inject('POST', '/api/search/web', { query: 'test' }, token);
    expect(r.statusCode).toBe(503);
  });

  it('reports image generation as not configured', async () => {
    const r = await inject('POST', '/api/images/generate', { prompt: 'test' }, token);
    expect(r.statusCode).toBe(503);
  });
});

describe('admin role enforcement', () => {
  it('blocks regular users from admin endpoints', async () => {
    const r = await inject('GET', '/api/admin/dashboard', undefined, token);
    expect(r.statusCode).toBe(403);
  });
  it('allows admin and returns dashboard stats', async () => {
    const r = await inject('GET', '/api/admin/dashboard', undefined, adminToken);
    expect(r.statusCode).toBe(200);
    expect(r.json().stats.users).toBeGreaterThanOrEqual(2);
  });
  it('allows admin to list users and change roles server-side', async () => {
    const list = await inject('GET', '/api/admin/users', undefined, adminToken);
    expect(list.statusCode).toBe(200);
    const patch = await inject('PATCH', `/api/admin/users/${userId}`, { plan: 'PRO' }, adminToken);
    expect(patch.json().user.plan).toBe('PRO');
  });
  it('does not allow privilege escalation through user profile patch', async () => {
    const r = await inject('PATCH', '/api/users/me', { role: 'ADMIN', plan: 'ULTIMATE' }, token);
    expect(r.statusCode).toBe(200);
    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    expect(dbUser?.role).toBe('USER');
    expect(dbUser?.plan).toBe('PRO');
  });
});
