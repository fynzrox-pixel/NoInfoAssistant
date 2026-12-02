import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { parseBody, schemas } from '../../lib/validate';
import { badRequest } from '../../lib/errors';
import { listUserModels, executeChat } from './ai.service';
import type { ChatMessage } from './provider-adapters';

export async function registerAiRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/ai/models`, { preHandler: requireAuth }, async (req) => {
    const models = await listUserModels(req.user!.id);
    return { models, count: models.length };
  });

  app.post(`${p}/ai/complete`, { preHandler: requireAuth }, async (req, reply) => {
    const body = parseBody(schemas.message, req.body);
    const messages: ChatMessage[] = [{ role: 'user', content: body.content }];
    const result = await executeChat({
      user: req.user!, providerId: body.providerId, modelId: body.modelId, messages,
      params: {}, onToken: () => {},
    });
    return { content: result.text, provider: result.provider, model: result.model, usage: { tokensIn: result.tokensIn, tokensOut: result.tokensOut } };
  });

  app.post(`${p}/conversations/:id/chat`, { preHandler: requireAuth }, async (req, reply) => {
    const params = req.params as { id?: string };
    void params;
    const body = parseBody(schemas.message, req.body);
    const conversationId = (req.params as { id: string }).id;
    const { prisma } = await import('../../db/prisma');
    const conv = await prisma.conversation.findFirst({ where: { id: conversationId, userId: req.user!.id } });
    if (!conv) throw badRequest('Діалог не знайдено');

    const memoryParts = await buildMemoryContext(req.user!.id, conv.projectId ?? undefined);
    const history = await prisma.message.findMany({
      where: { conversationId }, orderBy: { createdAt: 'asc' }, take: 60,
    });
    const messages: ChatMessage[] = history.map(m => ({ role: m.role as ChatMessage['role'], content: m.content }));
    messages.push({ role: 'user', content: body.content });

    const systemPrompt = [
      'Ти NoInfoAssistant — розумний помічник від NoInfoTeam. Відповідай тією мовою, якою пише користувач, якщо його не попросили інакше.',
      modeInstructions(conv.mode),
      memoryParts,
    ].filter(Boolean).join('\n\n');

    if (body.stream) {
      reply.hijack();
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      const controller = new AbortController();
      req.raw.on('close', () => controller.abort());
      let full = '';
      // Persist the user message immediately so it survives provider errors.
      await prisma.message.create({
        data: {
          conversationId, role: 'user', content: body.content,
          attachments: JSON.stringify(body.attachments ?? []),
        },
      });
      try {
        const result = await executeChat({
          user: req.user!, providerId: body.providerId ?? conv.providerId ?? undefined,
          modelId: body.modelId ?? conv.modelId ?? undefined, messages,
          systemPrompt, signal: controller.signal,
          onToken: (delta) => {
            full += delta;
            reply.raw.write(`data: ${JSON.stringify({ type: 'delta', content: delta })}\n\n`);
          },
        });
        const assistant = await prisma.message.create({
          data: { conversationId, role: 'assistant', content: full, modelId: result.model, tokensOut: result.tokensOut, tokensIn: result.tokensIn },
        });
        await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
        reply.raw.write(`data: ${JSON.stringify({ type: 'done', message: assistant, provider: result.provider, model: result.model })}\n\n`);
      } catch (e) {
        const err = e as Error;
        if (err.name !== 'AbortError' && (e as { code?: string }).code !== 'ABORTED') {
          reply.raw.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
        }
      } finally {
        reply.raw.end();
      }
      return;
    }

    // Non-streaming path
    await prisma.message.create({ data: { conversationId, role: 'user', content: body.content, attachments: JSON.stringify(body.attachments ?? []) } });
    const result = await executeChat({
      user: req.user!, providerId: body.providerId ?? conv.providerId ?? undefined,
      modelId: body.modelId ?? conv.modelId ?? undefined, messages, systemPrompt,
    });
    const assistant = await prisma.message.create({
      data: { conversationId, role: 'assistant', content: result.text, modelId: result.model, tokensIn: result.tokensIn, tokensOut: result.tokensOut },
    });
    await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
    return { message: assistant, provider: result.provider, model: result.model };
  });
}

async function buildMemoryContext(userId: string, projectId?: string): Promise<string> {
  const { prisma } = await import('../../db/prisma');
  const memories = await prisma.memory.findMany({
    where: { userId, OR: [{ scope: 'user' }, { scope: 'fact' }, { scope: 'instruction' }, ...(projectId ? [{ scope: 'project' as const, projectId }] : [])] },
    take: 40,
  });
  if (!memories.length) return '';
  return 'Пам\'ять користувача (враховуй у відповідях):\n' + memories.map(m => `- [${m.scope}] ${m.key}: ${m.value}`).join('\n');
}

function modeInstructions(mode: string): string {
  const map: Record<string, string> = {
    standard: '',
    think: 'Режим «Think»: розв\'язуй складні задачі покроково, порівнюй варіанти, перевіряй результат. Показуй зрозуміле обґрунтування, але не розкривай приховані внутрішні міркування.',
    code: 'Режим «Code»: пиши якісний код з поясненнями, дотримуйся best practices, включай обробку помилок. Для кодів використовуй блоки з вказанням мови.',
    study: 'Режим «Study»: пояснюй просто, покроково, з прикладами. Створюй конспекти та перевіряй розуміння.',
    creative: 'Режим «Creative»: будь креативним, оригінальним, пропонуй неочікувані ідеї.',
    research: 'Режим «Research»: наводь лише перевірені факти, розрізняй підтверджені та непідтверджені дані, вказуй джерела, якщо вони є у контексті.',
  };
  return map[mode] ?? '';
}
