import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody, schemas } from '../../lib/validate';
import { notFound } from '../../lib/errors';

export async function registerProjectRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/projects`, { preHandler: requireAuth }, async (req) => {
    const projects = await prisma.project.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { conversations: true, files: true, memories: true } } },
    });
    return { projects };
  });

  app.post(`${p}/projects`, { preHandler: requireAuth }, async (req, reply) => {
    const body = parseBody(schemas.project, req.body);
    const project = await prisma.project.create({
      data: {
        userId: req.user!.id, name: body.name, description: body.description,
        instructions: body.instructions, color: body.color ?? '#8B5CF6',
      },
    });
    return reply.code(201).send({ project });
  });

  app.get(`${p}/projects/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const project = await prisma.project.findFirst({
      where: { id, userId: req.user!.id },
      include: { conversations: true, files: true, memories: true },
    });
    if (!project) throw notFound('Проєкт не знайдено');
    return { project };
  });

  app.patch(`${p}/projects/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = parseBody(schemas.project.partial(), req.body);
    const existing = await prisma.project.findFirst({ where: { id, userId: req.user!.id } });
    if (!existing) throw notFound('Проєкт не знайдено');
    const project = await prisma.project.update({ where: { id }, data: body });
    return { project };
  });

  app.delete(`${p}/projects/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const result = await prisma.project.deleteMany({ where: { id, userId: req.user!.id } });
    if (!result.count) throw notFound('Проєкт не знайдено');
    return { ok: true };
  });
}
