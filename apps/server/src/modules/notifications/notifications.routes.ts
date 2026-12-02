import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody } from '../../lib/validate';
import { z } from 'zod';
import { notFound } from '../../lib/errors';

export async function registerNotificationRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/notifications`, { preHandler: requireAuth }, async (req) => {
    const items = await prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 100 });
    const unread = items.filter(n => !n.isRead).length;
    return { notifications: items, unread };
  });

  app.patch(`${p}/notifications/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = parseBody(z.object({ isRead: z.boolean() }), req.body);
    const existing = await prisma.notification.findFirst({ where: { id, userId: req.user!.id } });
    if (!existing) throw notFound('Сповіщення не знайдено');
    const notification = await prisma.notification.update({ where: { id }, data: { isRead: body.isRead } });
    return { notification };
  });

  app.post(`${p}/notifications/read-all`, { preHandler: requireAuth }, async (req) => {
    await prisma.notification.updateMany({ where: { userId: req.user!.id, isRead: false }, data: { isRead: true } });
    return { ok: true };
  });

  app.delete(`${p}/notifications/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    await prisma.notification.deleteMany({ where: { id, userId: req.user!.id } });
    return { ok: true };
  });
}
