import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody, schemas } from '../../lib/validate';
import { notFound, parseJson } from '../../lib/errors';
import { executeChat } from '../ai/ai.service';
import type { ChatMessage } from '../ai/provider-adapters';
import { z } from 'zod';

export async function registerConversationRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/conversations`, { preHandler: requireAuth }, async (req) => {
    const q = req.query as { search?: string; archived?: string; favorite?: string; projectId?: string; limit?: string; offset?: string };
    const limit = Math.min(Number(q.limit ?? 50), 100);
    const offset = Math.max(Number(q.offset ?? 0), 0);
    const where: Record<string, unknown> = { userId: req.user!.id };
    if (q.archived !== undefined) where.isArchived = q.archived === 'true';
    else where.isArchived = false;
    if (q.favorite === 'true') where.isFavorite = true;
    if (q.projectId) where.projectId = q.projectId;
    if (q.search) {
      where.OR = [
        { title: { contains: q.search } },
        { messages: { some: { content: { contains: q.search } } } },
      ];
    }
    const [items, total] = await Promise.all([
      prisma.conversation.findMany({
        where: where as never, orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
        take: limit, skip: offset, include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
      }),
      prisma.conversation.count({ where: where as never }),
    ]);
    return { conversations: items.map(c => ({ ...c, lastMessage: c.messages[0] ?? null, messages: undefined })), total, limit, offset };
  });

  app.post(`${p}/conversations`, { preHandler: requireAuth }, async (req, reply) => {
    const body = parseBody(schemas.conversation, req.body ?? {});
    const conv = await prisma.conversation.create({
      data: {
        userId: req.user!.id,
        title: body.title ?? 'Новий чат',
        mode: body.mode ?? 'standard',
        modelId: body.modelId ?? null,
        providerId: body.providerId ?? null,
        projectId: body.projectId ?? null,
        agentId: body.agentId ?? null,
      },
    });
    return reply.code(201).send({ conversation: conv });
  });

  app.get(`${p}/conversations/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const conv = await prisma.conversation.findFirst({
      where: { id, userId: req.user!.id }, include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conv) throw notFound('Діалог не знайдено');
    return { conversation: { ...conv, messages: conv.messages.map(m => ({ ...m, attachments: parseJson(m.attachments, []) })) } };
  });

  app.patch(`${p}/conversations/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = parseBody(schemas.conversation.partial().extend({
      isFavorite: z.boolean().optional(),
      isPinned: z.boolean().optional(),
      isArchived: z.boolean().optional(),
    }), req.body ?? {});
    const conv = await prisma.conversation.findFirst({ where: { id, userId: req.user!.id } });
    if (!conv) throw notFound('Діалог не знайдено');
    const updated = await prisma.conversation.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.mode !== undefined ? { mode: body.mode } : {}),
        ...(body.modelId !== undefined ? { modelId: body.modelId } : {}),
        ...(body.providerId !== undefined ? { providerId: body.providerId } : {}),
        ...(body.isFavorite !== undefined ? { isFavorite: body.isFavorite } : {}),
        ...(body.isPinned !== undefined ? { isPinned: body.isPinned } : {}),
        ...(body.isArchived !== undefined ? { isArchived: body.isArchived } : {}),
      },
    });
    return { conversation: updated };
  });

  app.delete(`${p}/conversations/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const result = await prisma.conversation.deleteMany({ where: { id, userId: req.user!.id } });
    if (!result.count) throw notFound('Діалог не знайдено');
    return { ok: true };
  });

  app.post(`${p}/conversations/:id/rename-auto`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const conv = await prisma.conversation.findFirst({ where: { id, userId: req.user!.id }, include: { messages: { orderBy: { createdAt: 'asc' }, take: 2 } } });
    if (!conv) throw notFound('Діалог не знайдено');
    const first = conv.messages.find(m => m.role === 'user');
    const title = first ? first.content.slice(0, 60).replace(/\s+/g, ' ').trim() : 'Новий чат';
    const updated = await prisma.conversation.update({ where: { id }, data: { title: title || 'Новий чат' } });
    return { conversation: updated };
  });

  app.get(`${p}/conversations/:id/export`, { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const format = (req.query as { format?: string }).format ?? 'md';
    const conv = await prisma.conversation.findFirst({ where: { id, userId: req.user!.id }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
    if (!conv) throw notFound('Діалог не знайдено');
    if (format === 'json') return { conversation: conv };
    const lines = conv.messages.map(m => `## ${m.role === 'user' ? 'Користувач' : 'NoInfoAssistant'} — ${m.createdAt.toISOString()}\n\n${m.content}`);
    const safeName = encodeURIComponent(conv.title.replace(/[^\p{L}\p{N} _-]/gu, '_').slice(0, 80));
    if (format === 'txt') {
      reply.header('Content-Type', 'text/plain; charset=utf-8');
      reply.header('Content-Disposition', `attachment; filename="conversation.txt"; filename*=UTF-8''${safeName}.txt`);
      return `${conv.title}\n\n${lines.join('\n\n---\n\n')}`;
    }
    reply.header('Content-Type', 'text/markdown; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="conversation.md"; filename*=UTF-8''${safeName}.md`);
    return `# ${conv.title}\n\n${lines.join('\n\n---\n\n')}`;
  });

  app.post(`${p}/conversations/:id/regenerate`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const conv = await prisma.conversation.findFirst({ where: { id, userId: req.user!.id }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
    if (!conv) throw notFound('Діалог не знайдено');
    const lastUser = [...conv.messages].reverse().find(m => m.role === 'user');
    if (!lastUser) throw notFound('Немає повідомлення для регенерації');
    await prisma.message.deleteMany({ where: { conversationId: id, createdAt: { gt: lastUser.createdAt } } });
    const history: ChatMessage[] = conv.messages.filter(m => m.createdAt <= lastUser.createdAt).map(m => ({ role: m.role as ChatMessage['role'], content: m.content }));
    const systemPrompt = 'Ти NoInfoAssistant. Відповідай тією мовою, якою пише користувач.';
    const result = await executeChat({ user: req.user!, messages: history, modelId: conv.modelId ?? undefined, providerId: conv.providerId ?? undefined, systemPrompt });
    const assistant = await prisma.message.create({
      data: { conversationId: id, role: 'assistant', content: result.text, modelId: result.model, tokensIn: result.tokensIn, tokensOut: result.tokensOut },
    });
    return { message: assistant };
  });

  app.post(`${p}/conversations/:id/continue`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const conv = await prisma.conversation.findFirst({ where: { id, userId: req.user!.id }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
    if (!conv) throw notFound('Діалог не знайдено');
    const history: ChatMessage[] = conv.messages.map(m => ({ role: m.role as ChatMessage['role'], content: m.content }));
    history.push({ role: 'user', content: 'Продовжи попередню відповідь.' });
    const result = await executeChat({ user: req.user!, messages: history, modelId: conv.modelId ?? undefined, providerId: conv.providerId ?? undefined });
    const assistant = await prisma.message.create({ data: { conversationId: id, role: 'assistant', content: result.text, modelId: result.model } });
    return { message: assistant };
  });

  app.patch(`${p}/messages/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = parseBody(z.object({
      content: z.string().min(1).max(100000),
      rating: z.number().int().min(1).max(5).nullable().optional(),
      isPinned: z.boolean().optional(),
    }), req.body);
    const msg = await prisma.message.findFirst({ where: { id }, include: { conversation: true } });
    if (!msg || msg.conversation.userId !== req.user!.id) throw notFound('Повідомлення не знайдено');
    const updated = await prisma.message.update({
      where: { id },
      data: { ...(body.content ? { content: body.content } : {}), ...(body.rating !== undefined ? { rating: body.rating } : {}), ...(body.isPinned !== undefined ? { isPinned: body.isPinned } : {}) },
    });
    return { message: updated };
  });

  app.delete(`${p}/messages/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const msg = await prisma.message.findFirst({ where: { id }, include: { conversation: true } });
    if (!msg || msg.conversation.userId !== req.user!.id) throw notFound('Повідомлення не знайдено');
    await prisma.message.delete({ where: { id } });
    return { ok: true };
  });

  app.get(`${p}/search`, { preHandler: requireAuth }, async (req) => {
    const q = (req.query as { q?: string }).q ?? '';
    if (!q.trim()) return { conversations: [], messages: [] };
    const conversations = await prisma.conversation.findMany({
      where: { userId: req.user!.id, OR: [{ title: { contains: q } }, { messages: { some: { content: { contains: q } } } }] },
      take: 30, orderBy: { updatedAt: 'desc' },
    });
    const messages = await prisma.message.findMany({
      where: { content: { contains: q }, conversation: { userId: req.user!.id } },
      take: 50, orderBy: { createdAt: 'desc' },
    });
    return { conversations, messages };
  });
}
