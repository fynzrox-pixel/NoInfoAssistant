import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody, schemas } from '../../lib/validate';
import { notFound } from '../../lib/errors';
import { executeChat } from '../ai/ai.service';

const DEFAULT_AGENTS = [
  { name: 'Developer Agent', description: 'Експерт з програмування', avatar: '💻', systemPrompt: 'Ти Senior Full-Stack Developer. Пиши чистий, безпечний код, пояснюй архітектурні рішення, перевіряй помилки.', tools: ['code', 'files'] },
  { name: 'Research Agent', description: 'Дослідник та аналітик', avatar: '🔍', systemPrompt: 'Ти Research Analyst. Збирай і порівнюй факти, розрізняй підтверджені та непідтверджені дані, вказуй джерела.', tools: ['search'] },
  { name: 'Designer Agent', description: 'UI/UX дизайнер', avatar: '🎨', systemPrompt: 'Ти UI/UX Designer. Проєктуй зручні, доступні, естетичні інтерфейси. Описуй компоненти та дизайн-системи.', tools: [] },
  { name: 'Teacher Agent', description: 'Викладач', avatar: '📚', systemPrompt: 'Ти терплячий викладач. Пояснюй просто, з прикладами, перевіряй розуміння учня.', tools: [] },
  { name: 'Business Agent', description: 'Бізнес-консультант', avatar: '💼', systemPrompt: 'Ти бізнес-стратег. Аналізуй ринки, будуй бізнес-плани, оцінюй ризики.', tools: ['search'] },
  { name: 'Writer Agent', description: 'Письменник', avatar: '✍️', systemPrompt: 'Ти професійний письменник і копірайтер. Створюй оригінальні тексти, адаптуй під аудиторію.', tools: [] },
  { name: 'Analyst Agent', description: 'Аналітик даних', avatar: '📊', systemPrompt: 'Ти Data Analyst. Аналізуй дані, будуй таблиці, знаходи закономірності, пояснюй метрики.', tools: ['files'] },
];

export async function registerAgentRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/agents`, { preHandler: requireAuth }, async (req) => {
    let agents = await prisma.agent.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'asc' } });
    if (!agents.length) {
      await prisma.agent.createMany({
        data: DEFAULT_AGENTS.map(a => ({ ...a, userId: req.user!.id, tools: JSON.stringify(a.tools) })),
      });
      agents = await prisma.agent.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'asc' } });
    }
    return { agents };
  });

  app.post(`${p}/agents`, { preHandler: requireAuth }, async (req, reply) => {
    const body = parseBody(schemas.agent, req.body);
    const agent = await prisma.agent.create({
      data: {
        userId: req.user!.id, name: body.name, description: body.description,
        systemPrompt: body.systemPrompt, modelId: body.modelId ?? null, providerId: body.providerId ?? null,
        tools: JSON.stringify(body.tools ?? []), memoryEnabled: body.memoryEnabled ?? true,
        avatar: body.avatar ?? '🤖',
      },
    });
    return reply.code(201).send({ agent });
  });

  app.patch(`${p}/agents/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = parseBody(schemas.agent.partial(), req.body);
    const existing = await prisma.agent.findFirst({ where: { id, userId: req.user!.id } });
    if (!existing) throw notFound('Агента не знайдено');
    const agent = await prisma.agent.update({
      where: { id },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.systemPrompt ? { systemPrompt: body.systemPrompt } : {}),
        ...(body.modelId !== undefined ? { modelId: body.modelId } : {}),
        ...(body.providerId !== undefined ? { providerId: body.providerId } : {}),
        ...(body.tools ? { tools: JSON.stringify(body.tools) } : {}),
        ...(body.memoryEnabled !== undefined ? { memoryEnabled: body.memoryEnabled } : {}),
        ...(body.avatar ? { avatar: body.avatar } : {}),
      },
    });
    return { agent };
  });

  app.delete(`${p}/agents/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const result = await prisma.agent.deleteMany({ where: { id, userId: req.user!.id } });
    if (!result.count) throw notFound('Агента не знайдено');
    return { ok: true };
  });

  app.post(`${p}/agents/:id/chat`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = req.body as { message?: string; modelId?: string };
    if (!body?.message) throw new Error('Вкажіть повідомлення');
    const agent = await prisma.agent.findFirst({ where: { id, userId: req.user!.id } });
    if (!agent) throw notFound('Агента не знайдено');
    const result = await executeChat({
      user: req.user!, messages: [{ role: 'user', content: body.message }],
      modelId: body.modelId ?? agent.modelId ?? undefined,
      providerId: agent.providerId ?? undefined,
      systemPrompt: agent.systemPrompt,
    });
    return { reply: result.text, agent: agent.name, model: result.model };
  });
}
