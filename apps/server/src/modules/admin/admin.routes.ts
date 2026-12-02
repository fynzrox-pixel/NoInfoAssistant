import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAdmin } from '../auth/auth.middleware';
import { badRequest, notFound } from '../../lib/errors';
import { z } from 'zod';
import { parseBody } from '../../lib/validate';

export async function registerAdminRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;
  const admin = { preHandler: requireAdmin };

  app.get(`${p}/admin/dashboard`, admin, async () => {
    const [users, activeUsers, conversations, messages, requests, errors, usage, providers] = await Promise.all([
      prisma.user.count(),
      prisma.session.count({ where: { expiresAt: { gt: new Date() } } }),
      prisma.conversation.count(),
      prisma.message.count(),
      prisma.usageRecord.count(),
      prisma.usageRecord.count({ where: { success: false } }),
      prisma.usageRecord.groupBy({ by: ['modelId'], _count: { _all: true }, orderBy: { _count: { modelId: 'desc' } }, take: 10 }),
      prisma.apiProvider.findMany({ select: { type: true, enabled: true, lastChecked: true, lastError: true } }),
    ]);
    return {
      stats: { users, activeUsers, conversations, messages, requests, errors },
      modelUsage: usage,
      providers,
    };
  });

  app.get(`${p}/admin/users`, admin, async (req) => {
    const q = req.query as { search?: string; limit?: string; offset?: string };
    const limit = Math.min(Number(q.limit ?? 50), 100);
    const offset = Math.max(Number(q.offset ?? 0), 0);
    const where = q.search ? { OR: [{ email: { contains: q.search } }, { name: { contains: q.search } }] } : {};
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where, orderBy: { createdAt: 'desc' }, take: limit, skip: offset,
        select: { id: true, email: true, name: true, role: true, plan: true, isBanned: true, emailVerified: true, createdAt: true,
          _count: { select: { conversations: true, usages: true } } },
      }),
      prisma.user.count({ where }),
    ]);
    return { users, total };
  });

  app.get(`${p}/admin/users/:id`, admin, async (req) => {
    const { id } = req.params as { id: string };
    const user = await prisma.user.findUnique({
      where: { id },
      include: { sessions: { select: { id: true, createdAt: true, expiresAt: true, ip: true, userAgent: true } }, subscriptions: true, _count: { select: { conversations: true, files: true, memories: true } } },
    });
    if (!user) throw notFound('Користувача не знайдено');
    const { passwordHash: _p, ...safe } = user;
    return { user: safe };
  });

  app.patch(`${p}/admin/users/:id`, admin, async (req) => {
    const { id } = req.params as { id: string };
    const body = parseBody(z.object({
      role: z.enum(['USER', 'ADMIN']).optional(),
      plan: z.enum(['FREE', 'PRO', 'ULTIMATE']).optional(),
      isBanned: z.boolean().optional(),
      emailVerified: z.boolean().optional(),
    }), req.body);
    if (req.user!.id === id && (body.role === 'USER' || body.isBanned === true)) throw badRequest('Не можна знизити права або заблокувати власний адмін-акаунт');
    const user = await prisma.user.update({
      where: { id },
      data: { ...(body.role ? { role: body.role } : {}), ...(body.plan ? { plan: body.plan } : {}), ...(body.isBanned !== undefined ? { isBanned: body.isBanned } : {}), ...(body.emailVerified !== undefined ? { emailVerified: body.emailVerified } : {}) },
      select: { id: true, email: true, name: true, role: true, plan: true, isBanned: true },
    });
    await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'ADMIN_UPDATE_USER', details: JSON.stringify({ id, ...body }) } });
    return { user };
  });

  app.get(`${p}/admin/providers`, admin, async () => {
    const providers = await prisma.apiProvider.findMany({
      select: { id: true, type: true, name: true, enabled: true, isDefault: true, lastChecked: true, lastError: true, models: true, userId: true },
    });
    return { providers };
  });

  app.get(`${p}/admin/audit`, admin, async (req) => {
    const limit = Math.min(Number((req.query as { limit?: string }).limit ?? 100), 200);
    const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
    return { logs };
  });

  app.get(`${p}/admin/sessions`, admin, async () => {
    const sessions = await prisma.session.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, userId: true, ip: true, userAgent: true, createdAt: true, expiresAt: true } });
    return { sessions };
  });

  app.get(`${p}/admin/system`, admin, async () => ({
    environment: env.nodeEnv,
    database: 'Prisma (' + (env.databaseUrl.startsWith('file:') ? 'SQLite' : 'PostgreSQL') + ')',
    rateLimit: { max: env.rateLimitMax, windowMs: env.rateLimitWindowMs },
    searchConfigured: env.search.provider !== 'none' && Boolean(env.search.apiKey),
    imageConfigured: env.image.provider !== 'none' && Boolean(env.image.apiKey),
    googleConfigured: Boolean(env.google.clientId),
    version: '1.0.0',
  }));
}
