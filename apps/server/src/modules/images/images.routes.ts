import type { FastifyInstance } from 'fastify';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { badRequest, AppError } from '../../lib/errors';
import { executeChat } from '../ai/ai.service';

export async function registerImageRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/images/status`, { preHandler: requireAuth }, async () => ({
    configured: env.image.provider !== 'none' && Boolean(env.image.apiKey),
    provider: env.image.provider,
    message: env.image.provider === 'none' ? 'Генератор зображень не налаштовано: вкажіть IMAGE_PROVIDER та IMAGE_API_KEY.' : null,
  }));

  /** Real image analysis via vision-capable chat model (requires image URL/data support of chosen model). */
  app.post(`${p}/images/analyze`, { preHandler: requireAuth }, async (req) => {
    const body = req.body as { imageBase64?: string; mimeType?: string; question?: string; modelId?: string };
    if (!body?.imageBase64) throw badRequest('Надайте зображення у base64');
    if (body.imageBase64.length > 12 * 1024 * 1024) throw badRequest('Зображення занадто велике');
    const question = body.question || 'Опиши це зображення детально. Розпізнай текст, якщо є.';
    // OpenAI-compatible vision content parts. Provider must support vision.
    const content = [
      { type: 'text', text: question },
      { type: 'image_url', image_url: { url: `data:${body.mimeType || 'image/png'};base64,${body.imageBase64}` } },
    ];
    const { streamChat } = await import('../ai/provider-adapters');
    const { getProviderConfig, checkLimits, recordUsage } = await import('../ai/ai.service');
    await checkLimits(req.user!);
    const cfg = await getProviderConfig(req.user!.id, body.modelId?.split('::')[0]);
    if (!cfg) throw new AppError(400, 'AI-провайдер не налаштовано', 'NO_PROVIDER');
    let text = '';
    try {
      const result = await streamChat(cfg, body.modelId?.split('::')[1] || cfg.models[0], [{ role: 'user', content }], {}, (d) => { text += d; });
      await recordUsage(req.user!.id, { type: 'image', modelId: cfg.models[0], providerId: cfg.id, tokensIn: 0, tokensOut: Math.ceil(text.length / 4), success: true });
    } catch (e) {
      throw new AppError(400, `Модель може не підтримувати аналіз зображень: ${(e as Error).message}`, 'VISION_ERROR');
    }
    return { analysis: text };
  });

  /** Real generation via OpenAI-compatible images API (e.g. OpenAI / OpenRouter with image model). */
  app.post(`${p}/images/generate`, { preHandler: requireAuth }, async (req, reply) => {
    const body = req.body as { prompt?: string; size?: string; quality?: string; count?: number; model?: string };
    if (!body?.prompt?.trim()) throw badRequest('Вкажіть опис зображення');
    if (env.image.provider === 'none' || !env.image.apiKey) {
      return reply.code(503).send({
        error: 'Генерація зображень не налаштована. Вкажіть IMAGE_PROVIDER=openai та IMAGE_API_KEY у .env. Штучні зображення не генеруються.',
        code: 'IMAGE_NOT_CONFIGURED',
      });
    }
    const count = Math.min(Math.max(body.count ?? 1, 1), 4);
    const base = env.image.provider === 'openai' ? 'https://api.openai.com/v1' : 'https://openrouter.ai/api/v1';
    const response = await fetch(`${base}/images/generations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.image.apiKey}` },
      body: JSON.stringify({ model: body.model ?? 'gpt-image-1', prompt: body.prompt, size: body.size ?? '1024x1024', quality: body.quality ?? 'standard', n: count }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) {
      const err = await response.text().catch(() => '');
      return reply.code(502).send({ error: `Помилка API генерації (${response.status}): ${err.slice(0, 400)}` });
    }
    const json = await response.json() as { data?: Array<{ url?: string; b64_json?: string }> };
    const images: string[] = [];
    const dir = path.join(env.uploadDir, 'generated');
    fs.mkdirSync(dir, { recursive: true });
    for (const item of json.data ?? []) {
      if (item.b64_json) {
        const name = `${crypto.randomUUID()}.png`;
        fs.writeFileSync(path.join(dir, name), Buffer.from(item.b64_json, 'base64'));
        images.push(`/api/images/file/${name}`);
      } else if (item.url) images.push(item.url);
    }
    const record = await prisma.imageGeneration.create({
      data: { userId: req.user!.id, prompt: body.prompt, provider: env.image.provider, model: body.model ?? 'gpt-image-1', size: body.size, quality: body.quality, imageUrl: JSON.stringify(images), status: 'completed' },
    });
    return { generation: record, images };
  });

  app.get(`${p}/images/history`, { preHandler: requireAuth }, async (req) => {
    const items = await prisma.imageGeneration.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 50 });
    return { history: items.map(i => ({ ...i, images: JSON.parse(i.imageUrl ?? '[]') })) };
  });

  app.get(`${p}/images/file/:name`, { preHandler: requireAuth }, async (req, reply) => {
    const name = path.basename((req.params as { name: string }).name);
    const file = path.join(env.uploadDir, 'generated', name);
    if (!fs.existsSync(file)) throw badRequest('Файл не знайдено');
    reply.header('Content-Type', 'image/png');
    return reply.send(fs.createReadStream(file));
  });

  app.delete(`${p}/images/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    await prisma.imageGeneration.deleteMany({ where: { id, userId: req.user!.id } });
    return { ok: true };
  });
}
