import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody, schemas } from '../../lib/validate';
import { notFound } from '../../lib/errors';

export async function registerMemoryRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/memory`, { preHandler: requireAuth }, async (req) => {
    const q = req.query as { scope?: string; projectId?: string };
    const where: Record<string, unknown> = { userId: req.user!.id };
    if (q.scope) where.scope = q.scope;
    if (q.projectId) where.projectId = q.projectId;
    const items = await prisma.memory.findMany({ where: where as never, orderBy: { updatedAt: 'desc' } });
    return { memories: items };
  });

  app.post(`${p}/memory`, { preHandler: requireAuth }, async (req, reply) => {
    const body = parseBody(schemas.memory, req.body);
    const item = await prisma.memory.create({
      data: { userId: req.user!.id, scope: body.scope, key: body.key, value: body.value, projectId: body.projectId ?? null },
    });
    return reply.code(201).send({ memory: item });
  });

  app.patch(`${p}/memory/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = parseBody(schemas.memory.partial(), req.body);
    const existing = await prisma.memory.findFirst({ where: { id, userId: req.user!.id } });
    if (!existing) throw notFound('Запис пам\'яті не знайдено');
    const item = await prisma.memory.update({
      where: { id },
      data: { ...(body.key ? { key: body.key } : {}), ...(body.value ? { value: body.value } : {}), ...(body.scope ? { scope: body.scope } : {}) },
    });
    return { memory: item };
  });

  app.delete(`${p}/memory/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const result = await prisma.memory.deleteMany({ where: { id, userId: req.user!.id } });
    if (!result.count) throw notFound('Запис пам\'яті не знайдено');
    return { ok: true };
  });

  app.delete(`${p}/memory`, { preHandler: requireAuth }, async (req) => {
    await prisma.memory.deleteMany({ where: { userId: req.user!.id } });
    return { ok: true };
  });
}
