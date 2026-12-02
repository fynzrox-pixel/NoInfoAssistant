import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/db/prisma';
import { hashToken, randomToken } from '../src/lib/crypto';

/**
 * A minimal OpenAI-compatible test server that emits real SSE tokens.
 * Used ONLY in automated tests to verify our streaming adapter + route wiring.
 * It is never exposed to application users and is not shipped in production.
 */
let upstream: http.Server;
let upstreamUrl = '';
let app: FastifyInstance;
let token = '';
let providerId = '';

beforeAll(async () => {
  upstream = http.createServer((req, res) => {
    if (req.url === '/models') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [{ id: 'test-model-1' }] }));
      return;
    }
    if (req.url === '/chat/completions' && req.method === 'POST') {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const chunks = ['Привіт', ', ', 'це ', 'реальний ', 'SSE-потік.'];
      let i = 0;
      const timer = setInterval(() => {
        if (i < chunks.length) {
          res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: chunks[i] } }] })}\n\n`);
          i++;
        } else {
          clearInterval(timer);
          res.write('data: [DONE]\n\n');
          res.end();
        }
      }, 5);
      req.on('close', () => clearInterval(timer));
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise<void>(resolve => upstream.listen(0, '127.0.0.1', resolve));
  upstreamUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;

  app = await buildApp({ logger: false });
  const passwordHash = await (await import('@node-rs/argon2')).hash('StreamTest123!');
  const user = await prisma.user.create({ data: { email: 'stream@noinfo.test', name: 'Stream', passwordHash } });
  const raw = randomToken(32);
  await prisma.session.create({ data: { userId: user.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 864e5) } });
  token = raw;
  const provider = await prisma.apiProvider.create({
    data: {
      userId: user.id, type: 'custom', name: 'Test SSE Provider', baseUrl: upstreamUrl,
      models: JSON.stringify(['test-model-1']), isDefault: true, enabled: true,
    },
  });
  providerId = provider.id;
});

afterAll(async () => {
  await new Promise<void>(resolve => upstream.close(() => resolve()));
  await app.close();
  await prisma.$disconnect();
});

describe('real AI streaming pipeline', () => {
  it('fetches models from a real HTTP API', async () => {
    const r = await app.inject({ method: 'GET', url: '/api/ai/models', headers: { authorization: `Bearer ${token}` } });
    expect(r.statusCode).toBe(200);
    expect(r.json().models.some((m: { label: string }) => m.label.includes('test-model-1'))).toBe(true);
  });

  it('streams tokens through /ai/complete (non-streaming aggregation)', async () => {
    const r = await app.inject({
      method: 'POST', url: '/api/ai/complete',
      headers: { authorization: `Bearer ${token}` },
      payload: { content: 'Привіт', modelId: `${providerId}::test-model-1` },
    });
    expect(r.statusCode).toBe(200);
    expect(r.json().content).toContain('реальний SSE-потік');
    expect(r.json().provider).toBe('Test SSE Provider');
  });

  it('streams SSE deltas through the conversation endpoint', async () => {
    const conv = await app.inject({
      method: 'POST', url: '/api/conversations', headers: { authorization: `Bearer ${token}` },
      payload: { title: 'SSE тест' },
    });
    const id = conv.json().conversation.id;
    const r = await app.inject({
      method: 'POST', url: `/api/conversations/${id}/chat`,
      headers: { authorization: `Bearer ${token}` },
      payload: { content: 'Пиши stream', stream: true },
    });
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toContain('text/event-stream');
    expect(r.body).toContain('"type":"delta"');
    expect(r.body).toContain('"type":"done"');
    expect(r.body).toContain('SSE-потік');

    const detail = await app.inject({ method: 'GET', url: `/api/conversations/${id}`, headers: { authorization: `Bearer ${token}` } });
    const messages = detail.json().conversation.messages;
    expect(messages.length).toBe(2);
    expect(messages[1].content).toContain('SSE-потік');
  });

  it('records usage for successful AI requests', async () => {
    const usage = await app.inject({ method: 'GET', url: '/api/subscriptions/usage', headers: { authorization: `Bearer ${token}` } });
    expect(usage.json().requests).toBeGreaterThanOrEqual(2);
  });
});
