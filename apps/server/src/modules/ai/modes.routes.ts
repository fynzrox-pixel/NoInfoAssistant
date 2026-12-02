import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody, schemas } from '../../lib/validate';
import { notFound } from '../../lib/errors';

export const BUILT_IN_MODES = [
  { id: 'standard', name: 'Standard', description: 'Звичайне спілкування', icon: '💬' },
  { id: 'think', name: 'Think', description: 'Глибокий розбір складних задач', icon: '🧠' },
  { id: 'code', name: 'Code', description: 'Програмування та аналіз коду', icon: '💻' },
  { id: 'study', name: 'Study', description: 'Навчання та пояснення', icon: '📚' },
  { id: 'creative', name: 'Creative', description: 'Творчість та ідеї', icon: '✨' },
  { id: 'research', name: 'Research', description: 'Дослідження та факти', icon: '🔬' },
];

export async function registerModeRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;
  app.get(`${p}/modes`, { preHandler: requireAuth }, async (req) => {
    const custom = await prisma.customMode.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'asc' } });
    return { modes: [...BUILT_IN_MODES, ...custom.map(m => ({ id: m.id, name: m.name, description: m.description, icon: '⭐', custom: true }))] };
  });
  app.post(`${p}/modes`, { preHandler: requireAuth }, async (req, reply) => {
    const body = parseBody(schemas.customMode, req.body);
    const mode = await prisma.customMode.create({
      data: { userId: req.user!.id, name: body.name, description: body.description, instructions: body.instructions, providerId: body.providerId ?? null, modelId: body.modelId ?? null, parameters: JSON.stringify(body.parameters ?? {}) },
    });
    return reply.code(201).send({ mode });
  });
  app.delete(`${p}/modes/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const result = await prisma.customMode.deleteMany({ where: { id, userId: req.user!.id } });
    if (!result.count) throw notFound('Режим не знайдено');
    return { ok: true };
  });
}
