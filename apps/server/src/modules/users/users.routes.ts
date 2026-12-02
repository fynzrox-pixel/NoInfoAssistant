import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { toSafeUser } from '../auth/auth.service';
import { parseJson } from '../../lib/errors';
import { z } from 'zod';
import { parseBody } from '../../lib/validate';

export async function registerUserRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/users/me`, { preHandler: requireAuth }, async (req) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { subscriptions: true, _count: { select: { conversations: true, files: true, memories: true } } },
    });
    return { user: user ? toSafeUser(user) : null, stats: user?._count };
  });

  app.patch(`${p}/users/me`, { preHandler: requireAuth }, async (req) => {
    const body = parseBody(z.object({
      name: z.string().min(2).max(80).optional(),
      avatarUrl: z.string().max(500).optional(),
      preferences: z.record(z.unknown()).optional(),
    }), req.body);
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl } : {}),
        ...(body.preferences ? { preferences: JSON.stringify(body.preferences) } : {}),
      },
    });
    return { user: toSafeUser(user) };
  });

  app.get(`${p}/users/me/export`, { preHandler: requireAuth }, async (req) => {
    const userId = req.user!.id;
    const [user, conversations, memories, files, projects, agents] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.conversation.findMany({ where: { userId }, include: { messages: true } }),
      prisma.memory.findMany({ where: { userId } }),
      prisma.fileAsset.findMany({ where: { userId } }),
      prisma.project.findMany({ where: { userId } }),
      prisma.agent.findMany({ where: { userId } }),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      product: 'NoInfoAssistant',
      user: user ? toSafeUser(user) : null,
      preferences: parseJson<Record<string, unknown>>(user?.preferences, {}),
      conversations, memories, files, projects, agents,
    };
  });

  app.delete(`${p}/users/me`, { preHandler: requireAuth }, async (req, reply) => {
    await prisma.user.delete({ where: { id: req.user!.id } });
    reply.clearCookie('noinfo_session', { path: '/' });
    reply.clearCookie('noinfo_refresh', { path: '/' });
    return { ok: true };
  });
}
