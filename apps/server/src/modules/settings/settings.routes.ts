import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseJson } from '../../lib/errors';
import { z } from 'zod';
import { parseBody } from '../../lib/validate';

const DEFAULTS = {
  language: 'uk',
  theme: 'dark',
  mode: 'standard',
  defaultModelId: '',
  temperature: 0.7,
  maxTokens: 2048,
  memoryEnabled: true,
  voice: { language: 'uk-UA', rate: 1, voice: 'default', autoSpeak: false },
  notifications: { system: true, errors: true, tasks: true, limits: true },
  interface: { compact: false, showSuggestions: true },
};

export async function registerSettingsRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/settings`, { preHandler: requireAuth }, async (req) => {
    const setting = await prisma.userSetting.findUnique({ where: { userId: req.user!.id } });
    const stored = parseJson<Record<string, unknown>>(setting?.settings, {});
    return { settings: { ...DEFAULTS, ...stored } };
  });

  app.patch(`${p}/settings`, { preHandler: requireAuth }, async (req) => {
    const body = parseBody(z.object({}).passthrough(), req.body ?? {});
    const setting = await prisma.userSetting.findUnique({ where: { userId: req.user!.id } });
    const stored = parseJson<Record<string, unknown>>(setting?.settings, {});
    const merged = { ...stored, ...body };
    await prisma.userSetting.upsert({
      where: { userId: req.user!.id },
      create: { userId: req.user!.id, settings: JSON.stringify(merged) },
      update: { settings: JSON.stringify(merged) },
    });
    return { settings: { ...DEFAULTS, ...merged } };
  });

  app.get(`${p}/settings/sessions`, { preHandler: requireAuth }, async (req) => {
    const sessions = await prisma.session.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, userAgent: true, ip: true, createdAt: true, expiresAt: true },
    });
    return { sessions };
  });

  app.delete(`${p}/settings/sessions/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    await prisma.session.deleteMany({ where: { id, userId: req.user!.id } });
    return { ok: true };
  });

  app.get(`${p}/settings/about`, async () => ({
    product: 'NoInfoAssistant',
    shortName: 'NoInfo AI',
    version: '1.0.0',
    developer: 'NoInfoTeam',
    slogan: 'Your Intelligence. Your Assistant. Your World.',
  }));
}
