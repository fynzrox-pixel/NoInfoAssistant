import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody, schemas } from '../../lib/validate';
import { encryptSecret } from '../../lib/crypto';
import { notFound, parseJson } from '../../lib/errors';
import { PROVIDER_DEFAULTS, fetchProviderModels, type ProviderConfig } from '../ai/provider-adapters';

export async function registerProviderRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/providers`, { preHandler: requireAuth }, async (req) => {
    const rows = await prisma.apiProvider.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'asc' } });
    return { providers: rows.map(r => ({
      ...r,
      apiKey: undefined,
      apiKeyEncrypted: undefined,
      hasApiKey: Boolean(r.apiKeyEncrypted || envKeyFor(r.type)),
      models: parseJson<string[]>(r.models, []),
      parameters: parseJson<Record<string, unknown>>(r.parameters, {}),
    })) };
  });

  app.post(`${p}/providers`, { preHandler: requireAuth }, async (req, reply) => {
    const body = parseBody(schemas.provider, req.body);
    if (body.isDefault) await prisma.apiProvider.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } });
    const row = await prisma.apiProvider.create({
      data: {
        userId: req.user!.id,
        type: body.type,
        name: body.name,
        baseUrl: body.baseUrl ?? (PROVIDER_DEFAULTS[body.type].baseUrl || null),
        apiKeyEncrypted: body.apiKey ? encryptSecret(body.apiKey) : null,
        models: JSON.stringify(body.models ?? PROVIDER_DEFAULTS[body.type].models),
        enabled: body.enabled ?? true,
        isDefault: body.isDefault ?? false,
        parameters: JSON.stringify(body.parameters ?? {}),
      },
    });
    return reply.code(201).send({ provider: sanitize(row) });
  });

  app.patch(`${p}/providers/:id`, { preHandler: requireAuth }, async (req) => {
    const params = req.params as { id: string };
    const body = parseBody(schemas.provider.partial(), req.body);
    const existing = await prisma.apiProvider.findFirst({ where: { id: params.id, userId: req.user!.id } });
    if (!existing) throw notFound('Провайдера не знайдено');
    if (body.isDefault) await prisma.apiProvider.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } });
    const row = await prisma.apiProvider.update({
      where: { id: params.id },
      data: {
        ...(body.type ? { type: body.type } : {}),
        ...(body.name ? { name: body.name } : {}),
        ...(body.baseUrl !== undefined ? { baseUrl: body.baseUrl } : {}),
        ...(body.apiKey ? { apiKeyEncrypted: encryptSecret(body.apiKey) } : {}),
        ...(body.models ? { models: JSON.stringify(body.models) } : {}),
        ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
        ...(body.isDefault !== undefined ? { isDefault: body.isDefault } : {}),
        ...(body.parameters ? { parameters: JSON.stringify(body.parameters) } : {}),
      },
    });
    return { provider: sanitize(row) };
  });

  app.delete(`${p}/providers/:id`, { preHandler: requireAuth }, async (req) => {
    const params = req.params as { id: string };
    const result = await prisma.apiProvider.deleteMany({ where: { id: params.id, userId: req.user!.id } });
    if (!result.count) throw notFound('Провайдера не знайдено');
    return { ok: true };
  });

  app.post(`${p}/providers/:id/test`, { preHandler: requireAuth }, async (req) => {
    const params = req.params as { id: string };
    const row = await prisma.apiProvider.findFirst({ where: { id: params.id, userId: req.user!.id } });
    if (!row) throw notFound('Провайдера не знайдено');
    const cfg: ProviderConfig = {
      id: row.id, type: row.type as ProviderConfig['type'], name: row.name, baseUrl: row.baseUrl,
      apiKey: row.apiKeyEncrypted ? decrypt(row.apiKeyEncrypted) : envKeyFor(row.type),
      models: [], parameters: {},
    };
    const models = await fetchProviderModels(cfg);
    await prisma.apiProvider.update({
      where: { id: row.id },
      data: { models: JSON.stringify(models), lastChecked: new Date(), lastError: null },
    });
    return { ok: true, models };
  });
}

function envKeyFor(type: string): string | undefined {
  const map: Record<string, string | undefined> = {
    openai: process.env.OPENAI_API_KEY,
    anthropic: process.env.ANTHROPIC_API_KEY,
    gemini: process.env.GOOGLE_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
  };
  return map[type];
}
function decrypt(payload: string): string {
  // Lazy import to avoid circular deps
  const { decryptSecret } = require('../../lib/crypto');
  return decryptSecret(payload);
}
function sanitize(row: { id: string }) {
  return { ...row, apiKeyEncrypted: undefined };
}
